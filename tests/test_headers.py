"""Controlled transports only. No test accesses a real external or internal service."""
import socket
import time
import unittest
from unittest.mock import patch

import headers_check as lab
import algorithms


def record(ip):
    return socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, 80)


class Headers(unittest.TestCase):
    def test_blocked_before_connect(self):
        with patch.object(lab.socket, "socket") as client:
            for host in ("127.0.0.1", "10.0.0.1", "172.17.0.1", "192.168.0.1", "169.254.169.254",
                         "[::1]", "[fd00::123]", "[fe80::1]", "[::ffff:192.168.1.1]",
                         "[64:ff9b::7f00:1]", "localhost", "0x7f000001", "127.1",
                         "public.example@127.0.0.1", "example.com:8000", "224.0.0.1"):
                with self.subTest(host=host), self.assertRaises(ValueError):
                    lab.inspect_once("http://"+host, time.monotonic()+2)
            for url in ("file:///a", "ftp://example.org", "http://x.org/\r\nx", "http://abc.org\\@127.0.0.1/"):
                with self.assertRaises(ValueError):
                    lab.target(url)
            client.assert_not_called()
        with self.assertRaisesRegex(ValueError, "consent"):
            algorithms.process_request("/api/headers", {"url":"http://127.0.0.1"}, None)

    @patch("headers_check.socket.socket")
    @patch("headers_check.socket.getaddrinfo")
    def test_all_answers_and_pinning(self, resolve, client):
        resolve.return_value = [record("1.1.1.1"), record("10.0.0.1")]
        with self.assertRaises(ValueError):
            lab.check("http://example.org/")
        client.assert_not_called()
        resolve.reset_mock()
        resolve.side_effect = [[record("1.1.1.1")], [record("10.0.0.1")]]
        conn = client.return_value
        conn.recv.return_value = b"HTTP/1.1 200 OK\r\nX-Frame-Options: DENY\r\nSet-Cookie: no\r\n\r\n"
        with self.assertRaisesRegex(ValueError, "origin"):
            lab.check("http://example.org/?private")
        result = lab.check("http://example.org/")
        self.assertEqual(result["headers"]["x-frame-options"], "DENY")
        self.assertNotIn("set-cookie", result["headers"])
        self.assertNotIn(b"private", conn.sendall.call_args.args[0])
        self.assertEqual(resolve.call_count, 1)
        conn.connect.assert_called_once_with(("1.1.1.1", 80))

    @patch("headers_check.socket.socket")
    @patch("headers_check.socket.getaddrinfo", return_value=[record("1.1.1.1")])
    def test_redirects_limits(self, resolve, client):
        conn = client.return_value
        conn.recv.return_value = b"HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1/\r\n\r\n"
        with self.assertRaises(ValueError):
            lab.check("http://example.org")
        conn.connect.assert_called_once_with(("1.1.1.1", 80))
        conn.reset_mock()
        conn.recv.return_value = b"HTTP/1.1 302 Found\r\nLocation: /next\r\n\r\n"
        with self.assertRaises(ValueError):
            lab.check("http://example.org")
        self.assertEqual(conn.connect.call_count, 4)
        conn.recv.side_effect = lambda n: b"x"*n
        with self.assertRaises(ValueError):
            lab.check("http://example.org")

    def test_deadline(self):
        with patch.object(lab, "TIME_LIMIT", 0.01), patch.object(lab, "inspect_chain", side_effect=lambda *a: time.sleep(0.1)):
            with self.assertRaisesRegex(ValueError, "timeout"):
                lab.check("http://example.org")
        with self.assertRaises(TimeoutError):
            lab.remaining(time.monotonic()-1)
