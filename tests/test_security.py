import base64
import http.client
import json
import socket
import subprocess
import threading
import unittest
from pathlib import Path

import algorithms as lab

ROOT = Path(__file__).resolve().parents[1]


class Loopback(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = lab.make_server(0)
        cls.server.json_limit = 100
        cls.server.binary_limit = 200
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def send(self, size, body=b"", kind="json", extra=""):
        with socket.create_connection(self.server.server_address, 3) as conn:
            lines = (f"POST /api/run HTTP/1.1\r\nHost: 127.0.0.1:{self.server.server_port}\r\n"
                     f"Content-Type: application/{kind}\r\n{extra}")
            if size is not None:
                lines += f"Content-Length: {size}\r\n"
            conn.sendall(lines.encode() + b"\r\n" + body)
            if body:
                conn.shutdown(socket.SHUT_WR)
            result = http.client.HTTPResponse(conn)
            result.begin()
            result.read()
            return result.status

    def test_framing_and_early_rejection(self):
        for size, status in [(None, 411), ("-1", 400), ("+1", 400), ("0", 400), ("abc", 400),
                             ("1"*5000, 413), (101, 413), ("1\r\nContent-Length: 2", 400)]:
            with self.subTest(size=str(size)[:10]):
                self.assertEqual(self.send(size), status)
        self.assertEqual(self.send(201, kind="octet-stream"), 413)
        self.assertEqual(self.send(3, extra="Transfer-Encoding: chunked\r\n"), 400)
        self.assertEqual(self.send(2, b"{}", extra="Origin: https://example.org\r\n"), 403)
        self.assertEqual(self.send(7, b"{}"), 400)
        self.assertEqual(self.send(12, b"{}\nxyz", "octet-stream"), 400)
        self.assertEqual(self.send(2, b"[]"), 400)
        self.assertEqual(self.send(2, b"{}"), 200)
        self.assertEqual(self.send(200, b"{}\n"+bytes(197), "octet-stream"), 200)

    def test_headers(self):
        for path, status in [("/", 200), ("/algorithms.py", 404)]:
            conn = http.client.HTTPConnection(*self.server.server_address, timeout=3)
            conn.request("GET", path)
            response = conn.getresponse()
            self.assertEqual(response.status, status)
            for key in ("Content-Security-Policy", "Permissions-Policy", "Referrer-Policy",
                        "Cache-Control", "X-Frame-Options", "X-Content-Type-Options"):
                self.assertTrue(response.getheader(key))
            self.assertIn("script-src 'self'", response.getheader("Content-Security-Policy"))
            response.read()
            conn.close()


class Files(unittest.TestCase):
    def browser(self, data, script):
        code = """const fs=require('fs');
        require('vm').runInThisContext(fs.readFileSync('algorithms.js','utf8'));
        const x=JSON.parse(fs.readFileSync(0,'utf8'));
        (async()=>{""" + script + "})();"
        return subprocess.check_output(["node", "-e", code],
            cwd=ROOT, input=json.dumps(data).encode()).decode()

    def test_names(self):
        names = ["../../evil.txt", r"..\..\evil.txt", "/etc/passwd", r"C:\Windows\System32\file.dll",
                 "nul.txt", ".. ", "CON .jpg", "A\0b><? .", "a\u202egpj", "م"*160, "🧪"*100]
        expected = ["evil.txt", "evil.txt", "passwd", "file.dll"] + ["decrypted-file.bin"]*3
        expected += ["Ab", "agpj", "م"*110, "🧪"*55]
        self.assertEqual([lab.safe_name(n) for n in names], expected)
        self.assertEqual(json.loads(self.browser(names, "console.log(JSON.stringify(x.map(CL.safeName)))")), expected)

    def test_interop(self):
        data = bytes(range(256))
        packet = lab.encrypt_file(data, "test", r"..\safe.txt", "text/plain")
        self.assertEqual(packet[:9], b"CLAB\x01\x00\x09\x27\xc0")
        raw = self.browser(base64.b64encode(packet).decode(), """
          const bytes=CL.decode(x,'base64');
          const file=await CL.decryptNativeFile(bytes,'test');
          if(file.name!=='safe.txt'||file.bytes.length!==256||file.bytes.some((b,i)=>b!==i))throw Error('payload');
          const f=new File([file.bytes],'../safe.txt',{type:'text/plain'});
          console.log(CL.encode(await CL.encryptNativeFile(f,'test'),'base64'));
        """)
        self.assertEqual(lab.decrypt_file(base64.b64decode(raw), "test"), (data, "safe.txt", "text/plain"))
        with self.assertRaisesRegex(ValueError, "auth"):
            lab.decrypt_file(packet, "wrong")
        for pos in (0, 5, 10, 32, -1):
            bad = bytearray(packet)
            bad[pos] ^= 32
            with self.assertRaises(ValueError):
                lab.decrypt_file(bytes(bad), "test")

    def test_large(self):
        data = bytes(range(256)) * 40960
        self.assertEqual(lab.decrypt_file(lab.encrypt_file(data, "p", "f", ""), "p")[0], data)
