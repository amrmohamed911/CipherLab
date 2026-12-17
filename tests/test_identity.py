"""Verify real browser-engine output with a separate cryptographic provider."""

import base64
import datetime as dt
import json
import shutil
import subprocess
import unittest
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa, utils

ROOT = Path(__file__).resolve().parents[1]

# Read the browser bundle unchanged. Private test keys stay in this process.
SCRIPT = """
const fs = require('node:fs'), vm = require('node:vm');
for (const file of ['algorithms.js','lab.js','identity.js']) {
  vm.runInThisContext(fs.readFileSync(file,'utf8'), {filename:file});
}
const {b64,base64,utf8,chain,parseDer,validate,pairFor,sign,exported,pss,rsa,ec}=Identity;
(async () => {
  const params=JSON.parse(fs.readFileSync(0,'utf8'));
  const parsed=parseDer(base64(params.issuer));
  const child=parseDer(base64(params.subject));
  await validate(parsed,child);
  const generated=await chain();
  const signatures=[];
  for(const scheme of [pss,rsa,ec]) {
    const pair=await pairFor(scheme);
    signatures.push([scheme,b64(await exported('spki',pair.publicKey)),
      b64(await sign(pair.privateKey,utf8('independent')))]);
  }
  const wrapped=await CL.oaep.run('independent',{publicKey:params.publicKey,encoding:'base64'},false);
  console.log(JSON.stringify({
    issuer:b64(generated.root),subject:b64(generated.leaf),signatures,
    subjectName:child.subject,ciphertext:wrapped.output
  }));
})().catch(error=>{ console.error(error); process.exitCode=1; });
"""


@unittest.skipUnless(shutil.which("node"), "Node required for Web Crypto cross-checks")
class WebCryptoInterop(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        issuer = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "Verification Root")])
        now = dt.datetime.now(dt.timezone.utc)

        def issue(name, ca, public_key):
            cert = (
                x509.CertificateBuilder()
                .subject_name(name)
                .issuer_name(issuer)
                .public_key(public_key)
                .serial_number(x509.random_serial_number())
                .not_valid_before(now - dt.timedelta(days=1))
                .not_valid_after(now + dt.timedelta(days=1))
                .add_extension(x509.BasicConstraints(ca=ca, path_length=None), critical=True)
                .add_extension(x509.KeyUsage(
                    digital_signature=not ca, content_commitment=False, key_encipherment=False,
                    data_encipherment=False, key_agreement=False, key_cert_sign=ca, crl_sign=ca,
                    encipher_only=False, decipher_only=False,
                ), critical=True)
                .sign(root, hashes.SHA256())
            )
            return base64.b64encode(cert.public_bytes(serialization.Encoding.DER)).decode()

        subject = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "external.example")])
        pem = cls.key.public_key().public_bytes(
            serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
        )
        inputs = dict(issuer=issue(issuer, True, root.public_key()),
                      subject=issue(subject, False, cls.key.public_key()), publicKey=pem.decode())
        run = subprocess.run(["node", "-e", SCRIPT], cwd=ROOT, input=json.dumps(inputs),
                             capture_output=True, text=True, timeout=60)
        if run.returncode:
            raise AssertionError(run.stderr)
        cls.results = json.loads(run.stdout)

    def test_x509_both_directions(self):
        self.assertEqual(self.results["subjectName"], 'CN="external.example"')
        root, leaf = [x509.load_der_x509_certificate(base64.b64decode(self.results[k]))
                      for k in ("issuer", "subject")]
        root.verify_directly_issued_by(root)
        leaf.verify_directly_issued_by(root)
        self.assertTrue(root.extensions.get_extension_for_class(x509.BasicConstraints).value.ca)
        self.assertTrue(leaf.extensions.get_extension_for_class(x509.KeyUsage).value.digital_signature)
        names = leaf.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
        self.assertIn("lab.example", names.get_values_for_type(x509.DNSName))

    def test_signature_encoding(self):
        self.assertEqual(len(self.results["signatures"]), 3)
        for scheme, encoded_key, encoded_signature in self.results["signatures"]:
            with self.subTest(scheme=scheme):
                pub = serialization.load_der_public_key(base64.b64decode(encoded_key))
                signature = base64.b64decode(encoded_signature)
                if scheme == "ECDSA":
                    self.assertEqual(len(signature), 64)
                    der = utils.encode_dss_signature(int.from_bytes(signature[:32], "big"),
                                                    int.from_bytes(signature[32:], "big"))
                    pub.verify(der, b"independent", ec.ECDSA(hashes.SHA256()))
                else:
                    pad = (padding.PSS(padding.MGF1(hashes.SHA256()), salt_length=32)
                           if scheme == "RSA-PSS" else padding.PKCS1v15())
                    pub.verify(signature, b"independent", pad, hashes.SHA256())

    def test_oaep(self):
        params = padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None)
        plaintext = self.key.decrypt(base64.b64decode(self.results["ciphertext"]), params)
        self.assertEqual(plaintext, b"independent")
