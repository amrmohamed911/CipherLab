"""One consented public HTTP HEAD inspection. No proxy, cookies, body or user headers."""
import io
import ipaddress
import queue
import re
import socket
import ssl
import threading
from http.client import parse_headers
from time import monotonic
from urllib.parse import urljoin, urlsplit

HEADERS = ("strict-transport-security", "content-security-policy", "x-frame-options",
           "x-content-type-options", "referrer-policy", "permissions-policy")
SLOTS = threading.BoundedSemaphore(2)
TIME_LIMIT = 8
MAX_HEADERS = 32768
TRANSITION = tuple(ipaddress.ip_network(s) for s in
                   ("64:ff9b::/96", "64:ff9b:1::/48", "2001::/32", "2002::/16", "::/96"))


def public(address):
    ip = ipaddress.ip_address(address)
    return (ip.is_global and not ip.is_multicast and not ip.is_reserved
            and not ip.is_loopback and not ip.is_link_local
            and not (ip.version == 6 and (ip.ipv4_mapped or ip.is_site_local
                                          or any(ip in net for net in TRANSITION))))


def target(url):
    if (not isinstance(url, str) or len(url) > 2048 or not url.isascii()
            or re.search(r"[\x00-\x20\x7f\\]", url)):
        raise ValueError("blocked")
    parts = urlsplit(url)
    host = parts.hostname
    port = {"https": 443, "http": 80}.get(parts.scheme)
    if (not port or not host or len(host) > 253 or "%" in parts.netloc or "@" in parts.netloc
            or parts.port not in (None, port) or parts.netloc.endswith(":")):
        raise ValueError("blocked")
    try:
        literal = ipaddress.ip_address(host)
    except ValueError:
        labels = host.split(".")
        if (len(labels) < 2 or not labels[-1].isalpha() or labels[-1] in
                ("localhost", "internal", "local", "home", "lan", "arpa", "onion")
                or any(not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", s) for s in labels)):
            raise ValueError("blocked") from None
        lookup = host + "."  # Avoid local DNS search suffixes.
    else:
        if not public(literal):
            raise ValueError("blocked")
        lookup = host
    answers = socket.getaddrinfo(lookup, port, type=socket.SOCK_STREAM, proto=socket.IPPROTO_TCP)
    if not answers or any(a[0] not in (socket.AF_INET, socket.AF_INET6)
                          or not public(a[4][0]) or a[4][1] != port for a in answers):
        raise ValueError("blocked")
    return parts, host, port, answers[0]


def remaining(deadline):
    seconds = deadline - monotonic()
    if seconds <= 0:
        raise TimeoutError
    return min(4, seconds)


def inspect_once(url, deadline):
    parts, host, port, (family, kind, proto, _, address) = target(url)
    tls = None
    conn = socket.socket(family, kind, proto)
    try:
        conn.settimeout(remaining(deadline))
        conn.connect(address)  # Already resolved numeric endpoint, no second DNS lookup.
        if port == 443:
            conn.settimeout(remaining(deadline))
            conn = ssl.create_default_context().wrap_socket(conn, server_hostname=host)
            cert = conn.getpeercert()

            def name(key):
                return ", ".join(f"{k}={v}" for rdn in cert[key] for k, v in rdn)[:2048]

            tls = {"subject": name("subject"), "issuer": name("issuer"),
                   "notBefore": cert["notBefore"], "notAfter": cert["notAfter"], "protocol": conn.version()}
        authority = f"[{host}]" if ":" in host else host
        path = parts.path or "/"
        if not path.startswith("/") or path.startswith("//"):
            raise ValueError("blocked")
        conn.settimeout(remaining(deadline))
        conn.sendall(f"HEAD {path} HTTP/1.1\r\nHost: {authority}\r\nConnection: close\r\n\r\n".encode("ascii"))
        data = bytearray()
        while b"\r\n\r\n" not in data:
            conn.settimeout(remaining(deadline))
            chunk = conn.recv(min(4096, MAX_HEADERS - len(data)))
            if not chunk:
                raise ValueError("headers")
            data.extend(chunk)
        lines = io.BytesIO(data.partition(b"\r\n\r\n")[0] + b"\r\n\r\n")
        status = lines.readline().split()
        if len(status) < 2 or status[0] not in (b"HTTP/1.1", b"HTTP/1.0") or not re.fullmatch(b"[1-5][0-9]{2}", status[1]):
            raise ValueError("headers")
        headers = parse_headers(lines)
        if headers.defects or len(headers.get_all("Location", [])) > 1:
            raise ValueError("headers")
        return int(status[1]), headers, tls
    finally:
        conn.close()


def inspect_chain(url, deadline):
    for hop in range(4):
        status, headers, tls = inspect_once(url, deadline)
        if status not in (301, 302, 303, 307, 308):
            return {"url": url.split("?")[0].split("#")[0], "status": status,
                    "headers": {key: headers.get(key, "")[:4096] for key in HEADERS}, "tls": tls}
        location = headers.get("Location")
        if not location or hop >= 3:
            raise ValueError("redirect")
        dest = urljoin(url, location)
        if urlsplit(url).scheme == "https" and urlsplit(dest).scheme != "https":
            raise ValueError("redirect")
        url = dest
    raise ValueError("redirect")


def check(url):
    if not isinstance(url, str) or len(url) > 2048 or re.search(r"[\x00-\x20\x7f\\]", url):
        raise ValueError("blocked")
    origin = urlsplit(url)
    if origin.path not in ("", "/") or origin.query or origin.fragment:
        raise ValueError("origin")
    if not SLOTS.acquire(blocking=False):
        raise ValueError("busy")
    result = queue.Queue(1)
    deadline = monotonic() + TIME_LIMIT

    def worker():
        try:
            result.put(inspect_chain(url, deadline))
        except Exception:
            result.put(None)
        finally:
            SLOTS.release()

    # A slow system resolver cannot block the request thread indefinitely.
    threading.Thread(target=worker, daemon=True).start()
    try:
        value = result.get(timeout=TIME_LIMIT)
    except queue.Empty:
        raise ValueError("timeout") from None
    if value is None:
        raise ValueError("blocked")
    return value
