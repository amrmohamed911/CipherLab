"""Run with python -m unittest discover -s tests. Parity uses Node 22+."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

import algorithms as lab


DES = "133457799BBCDFF1"
TWO = "0123456789ABCDEF23456789ABCDEF01"
THREE = TWO + "456789ABCDEF0123"
KEY = "2B7E151628AED2A6ABF7158809CF4F3C"
IV = "000102030405060708090A0B0C0D0E0F"
PLAIN = "6BC1BEE22E409F96E93D7E117393172AAE2D8A571E03AC9C9EB76FAC45AF8E51"


class Core(unittest.TestCase):
    def test_classical(self):
        self.assertEqual(lab.caesar("Abz!", -3), "Xyw!")
        self.assertEqual(lab.prepare_playfair("JJXX"), "IXIXXQ")
        steps = []
        lab.playfair("ABAFAH", "A", False, steps)
        self.assertEqual([s["rule"] for s in steps], ["row", "column", "rectangle"])
        self.assertEqual(lab.hill("ACT", [[6,24,1],[13,16,10],[20,17,15]]), "POH")
        key = [[3,3],[2,5]]
        self.assertEqual(lab.hill(lab.hill("CAT", key), key, True), "CATX")
        with self.assertRaisesRegex(ValueError, "inverse"):
            lab.hill("AB", [[1,2],[3,4]])
        self.assertEqual(lab.substitute("Attack at Dawn!", "LEMON"), "Lxfopv ef Rnhr!")
        self.assertEqual(lab.substitute("AFFINECIPHER", {"a":5,"b":8}, affine=True), "IHHWVCSWFRCP")
        self.assertEqual(lab.rail_fence("WEAREDISCOVEREDFLEEATONCE", 3), "WECRLTEERDSOEEFEAOCAIVDEN")

    def test_sdes(self):
        # Stallings, Appendix G, pp G-5 and G-7 (schedule). SIIT CSS322 (ciphertext).
        steps = []
        key = "1010000010"
        self.assertEqual(lab.sdes("01110010", key, steps=steps), "01110111")
        self.assertEqual([s["output"] for s in steps[:5]],
                         ["1000001100","0000111000","10100100","0010000011","01000011"])
        for value in range(256):
            plain = format(value, "08b")
            self.assertEqual(lab.sdes(lab.sdes(plain, key), key, True), plain)

    def test_des_and_tdea(self):
        # NIST TDES_ECB.pdf pp. 1, 3, block 1.
        for key, plain, expected in [
            (DES, "0123456789ABCDEF", "85E813540F0AB405"),
            (TWO, PLAIN[:16], "06EDE3D82884090A"),
            (THREE, PLAIN[:16], "714772F339841D34"),
            (DES * 3, "0123456789ABCDEF", "85E813540F0AB405"),
        ]:
            fn = lab.des_block if key == DES else lab.tdes_block
            data, raw = bytes.fromhex(plain), bytes.fromhex(key)
            cipher = fn(data, raw)
            self.assertEqual(cipher.hex().upper(), expected)
            self.assertEqual(fn(cipher, raw, True), data)
        for key, issue in [
            ("01"*8, "weak"), ("00"*8, "weak"), ("01FE"*4, "semiweak"),
            (DES*2, "single"), (TWO + TWO[:16], "double"),
        ]:
            self.assertIn(issue, lab.des_warnings(bytes.fromhex(key)))

    def test_aes_modes(self):
        # SP 800-38A Appendix F, first two blocks of AES-128 in each mode.
        for mode, expected in [
            ("ecb", "3AD77BB40D7A3660A89ECAF32466EF97F5D3D58503B9699DE785895A96FDBAAF"),
            ("cbc", "7649ABAC8119B246CEE98E9B12E9197D5086CB9B507219EE95DB113A917678B2"),
            ("cfb", "3B3FD92EB72DAD20333449F8E83CFB4AC8A64537A0B3A93FCDE3CDAD9F1CE58B"),
            ("ofb", "3B3FD92EB72DAD20333449F8E83CFB4A7789508D16918F03F53C52DAC54ED825"),
            ("ctr", "874D6191B620E3261BEF6864990DB6CE9806F66B7970FDFF8617187BB9FFFDFF"),
        ]:
            iv = None if mode == "ecb" else bytes.fromhex(IV)
            if mode == "ctr":
                iv = bytes(range(240, 256))
            params = (bytes.fromhex(KEY), "aes", mode, iv)
            data = bytes.fromhex(PLAIN)
            out = lab.block_message(data, *params, padded=False)
            self.assertEqual(out.hex().upper(), expected, mode)
            self.assertEqual(lab.block_message(out, *params, decrypt=True, padded=False), data)

    @unittest.skipUnless(shutil.which("node"), "Node unavailable")
    def test_generated_parity(self):
        cases = []
        def cycle(name, message, options):
            enc = lab.run(name, message, options)
            cases.append([name, message, options, False])
            cases.append([name, enc["output"], options, True])
            self.assertEqual(lab.run(name, enc["output"], options, True)["output"], message)
        sample = "Abc 🐈 جرب 123\nTest"
        cycle("vigenere", sample, {"key":"code"})
        cycle("rail", sample, {"rails":4})
        cycle("affine", sample, {"a":-5,"b":-9})
        cycle("sdes", "01110010", {"key":"1010000010"})
        for algo, key in [("des", DES), ("tdes", TWO), ("tdes", THREE),
                          ("aes", KEY), ("aes", KEY+"01"*8), ("aes", KEY+"02"*16)]:
            modes = ["ecb","cbc"] + (["cfb","ofb","ctr"] if algo=="aes" else [])
            for mode in modes:
                iv = None if mode=="ecb" else IV[:32 if algo=="aes" else 16]
                cycle(algo, sample, dict(mode=mode,key=key,iv=iv,blockIndex=1))
            if algo=="aes":
                options = dict(mode="gcm",key=key,aad="00112233445566778899AABBCCDDEEFF00")
                encrypted = lab.run(algo,sample,options)["output"]
                cases.append([algo,encrypted,options,True])
                cases.append([algo,encrypted,{**options, "aad":"01"},True])
        invalid = [
            ["rail","text",{"rails":1}], ["affine","text",{"a":2,"b":7}],
            ["vigenere","text",{"key":"CODE!"}], ["sdes","00000000",{"key":"1"}],
            ["aes",sample,dict(mode="cbc",key=KEY,iv="01")],
            ["aes",sample,dict(mode="cbc",key=KEY,iv=IV,blockIndex=-1)],
            ["aes",sample,dict(mode="ctr",key=KEY,iv="FF"*16)],
            ["aes",sample,dict(mode="gcm",key=KEY,iv="11"*12)],
            ["aes",sample,dict(mode="gcm",key="11")],
            ["tdes","AA",dict(mode="ecb",key=TWO),True],
            ["tdes",sample,dict(mode="ctr",key=TWO,iv=IV[:16])],
            ["des","00"*8,dict(mode="ecb",key=DES),True],
        ]
        for args in invalid:
            with self.assertRaises(ValueError):
                lab.run(*args)
        cases.extend(invalid)
        result = subprocess.run(["node",str(Path(__file__).with_name("core.cjs")), "--parity"],
                                input=json.dumps(cases),capture_output=True,encoding="utf8",timeout=45)
        self.assertEqual(result.returncode,0,result.stderr)
        actual = json.loads(result.stdout)
        self.assertEqual(len(actual),len(cases))
        for args, item in zip(cases,actual):
            with self.subTest(case=args[:3]):
                try:
                    expected = lab.run(*args)
                except ValueError as error:
                    expected = {"error":str(error)}
                if "metadata" in expected:
                    del expected["metadata"]["executionTime"]
                self.assertEqual(item,expected)
