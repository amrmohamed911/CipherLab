import base64
import hashlib
import json
import math
import re
import secrets
import string
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import perf_counter

try:
    from cryptography.exceptions import InvalidTag, UnsupportedAlgorithm
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding, rsa as crypto_rsa
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except ImportError:
    AESGCM = None

MAX_STEPS = 512


# تجهيز النص والبايتات
def decode_text(data):
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        raise ValueError("invalid") from None


def from_hex(text):
    try:
        return bytes.fromhex("".join(text.split()))
    except ValueError:
        raise ValueError("hex") from None


# تجهيز الحروف والأعداد
ALPHABET = string.ascii_uppercase


def latin_letters(message):
    return re.sub(r"[^A-Za-z]", "", message).upper()


def read_integer(value, error):
    try:
        number = float(value)
    except (ValueError, TypeError, OverflowError):
        raise ValueError(error) from None
    if not number.is_integer() or abs(number) > 2**53 - 1:
        raise ValueError(error)
    return int(number)


# Caesar لإزاحة الحروف
def caesar(message, shift, decrypt=False, steps=None):
    shift = read_integer(shift, "shift") % 26
    distance = -shift if decrypt else shift
    result = []

    for letter in message:
        position = new_position = -1
        output = letter
        if letter in string.ascii_letters:
            position = ALPHABET.index(letter.upper())
            new_position = (position + distance) % 26
            output = ALPHABET[new_position]
            if letter.islower():
                output = output.lower()

        result.append(output)
        if steps is not None and len(steps) <= MAX_STEPS:
            steps.append({
                "input": letter, "output": output, "shift": shift,
                "x": position, "y": new_position,
            })
    return "".join(result)


# Playfair لتشفير أزواج الحروف
def playfair_matrix(key):
    keyword = latin_letters(key)
    if not keyword:
        raise ValueError("playkey")

    letters = (keyword + ALPHABET).replace("J", "I")
    return "".join(dict.fromkeys(letters))


def prepare_playfair(message, decrypt=False):
    letters = latin_letters(message).replace("J", "I")
    if not letters:
        raise ValueError("letters")
    if decrypt:
        if len(letters) % 2 or re.search(r"[^A-Za-z\s]", message):
            raise ValueError("pair")
        return letters

    pairs = []
    index = 0
    while index < len(letters):
        first = letters[index]
        index += 1
        if index == len(letters) or letters[index] == first:
            second = "Q" if first == "X" else "X"
        else:
            second = letters[index]
            index += 1
        pairs.append(first + second)
    return "".join(pairs)


def playfair(message, key, decrypt=False, steps=None):
    matrix = playfair_matrix(key)
    text = prepare_playfair(message, decrypt)
    direction = -1 if decrypt else 1
    result = []

    for index in range(0, len(text), 2):
        pair = text[index:index + 2]
        first = matrix.index(pair[0])
        second = matrix.index(pair[1])
        row1, col1 = divmod(first, 5)
        row2, col2 = divmod(second, 5)

        if row1 == row2:
            rule = "row"
            col1 = (col1 + direction) % 5
            col2 = (col2 + direction) % 5
        elif col1 == col2:
            rule = "column"
            row1 = (row1 + direction) % 5
            row2 = (row2 + direction) % 5
        else:
            rule = "rectangle"
            col1, col2 = col2, col1

        target1 = 5 * row1 + col1
        target2 = 5 * row2 + col2
        output = matrix[target1] + matrix[target2]
        result.append(output)
        if steps is not None and len(steps) <= MAX_STEPS:
            steps.append({
                "input": pair, "output": output, "matrix": matrix, "rule": rule,
                "from": [first, second], "to": [target1, target2],
            })
    return "".join(result)


# Hill لتشفير الحروف بالمصفوفات
def minor(matrix, row, column):
    return [
        values[:column] + values[column + 1:]
        for index, values in enumerate(matrix) if index != row
    ]


def determinant(matrix):
    if len(matrix) == 1:
        return matrix[0][0]

    total = 0
    for column, value in enumerate(matrix[0]):
        sign = (-1) ** column
        total += sign * value * determinant(minor(matrix, 0, column))
    return total


def hill_keys(key):
    if not isinstance(key, (list, tuple)) or len(key) not in (2, 3):
        raise ValueError("matrix")
    size = len(key)
    original = []
    for row in key:
        if not isinstance(row, (list, tuple)) or len(row) != size:
            raise ValueError("matrix")
        original.append([read_integer(value, "matrix") % 26 for value in row])

    det = determinant(original)
    if math.gcd(det, 26) != 1:
        raise ValueError("inverse")
    det_inverse = pow(det, -1, 26)

    inverse_key = []
    for row in range(size):
        values = []
        for column in range(size):
            sign = (-1) ** (row + column)
            cofactor = sign * determinant(minor(original, column, row))
            values.append((det_inverse * cofactor) % 26)
        inverse_key.append(values)
    return original, inverse_key, det, det_inverse


def prepare_hill(message, size, decrypt=False):
    letters = latin_letters(message)
    if not letters or (decrypt and re.search(r"[^A-Za-z\s]", message)):
        raise ValueError("letters")
    if decrypt and len(letters) % size:
        raise ValueError("multiple")
    padding = (-len(letters)) % size
    return letters + "X" * padding


def hill(message, key, decrypt=False, steps=None):
    original, inverse_key, det, det_inverse = hill_keys(key)
    matrix = inverse_key if decrypt else original
    size = len(matrix)
    text = prepare_hill(message, size, decrypt)
    result = []

    for index in range(0, len(text), size):
        block = text[index:index + size]
        vector = [ALPHABET.index(letter) for letter in block]
        output = ""
        block_steps = []
        for row, coefficients in enumerate(matrix):
            products = [a * b for a, b in zip(coefficients, vector)]
            total = sum(products)
            position = total % 26
            output += ALPHABET[position]

            if steps is not None and len(steps) + len(block_steps) <= MAX_STEPS:
                block_steps.append({
                    "input": block, "original": original, "inverseKey": inverse_key,
                    "det": det, "detInv": det_inverse, "key": matrix, "row": row,
                    "vector": vector, "values": products, "sum": total, "y": position,
                })
        for step in block_steps:
            step["output"] = output
            steps.append(step)
        result.append(output)
    return "".join(result)


# RSA لحساب المفاتيح وتشفير الأرقام
def rsa_number(value, error):
    digits = str(value).strip()
    if not re.fullmatch(r"[0-9]{1,12}", digits):
        raise ValueError(error)
    return int(digits)


def is_odd_prime(value):
    if value < 3 or value % 2 == 0:
        return False
    for divisor in range(3, math.isqrt(value) + 1, 2):
        if value % divisor == 0:
            return False
    return True


def rsa_keys(p, q, e):
    p = rsa_number(p, "primes")
    q = rsa_number(q, "primes")
    if p == q or max(p, q) > 999983 or not is_odd_prime(p) or not is_odd_prime(q):
        raise ValueError("primes")

    n = p * q
    phi = (p - 1) * (q - 1)
    e = rsa_number(e, "exponent")
    if not 1 < e < phi or math.gcd(e, phi) != 1:
        raise ValueError("exponent")

    d = pow(e, -1, phi)
    return p, q, n, phi, e, d


def rsa_power(base, exponent, modulus, calculations):
    result = 1
    while exponent:
        bit = exponent % 2
        before = result
        if bit == 1:
            result = (result * base) % modulus
        calculations.append({
            "bit": bit, "base": str(base), "before": str(before), "after": str(result),
        })
        exponent //= 2
        base = (base * base) % modulus
    return result


def rsa(message, p, q, e, decrypt=False, steps=None, mode="number"):
    p, q, n, phi, e, d = rsa_keys(p, q, e)
    exponent = d if decrypt else e
    if mode == "number":
        blocks = [str(message).strip()]
    elif n < 256:
        raise ValueError("modulus")
    elif decrypt:
        blocks = message.strip().split()
        if not blocks:
            raise ValueError("number")
    else:
        blocks = message.encode("utf-8")

    result = []
    for block in blocks:
        value = rsa_number(block, "number")
        if value >= n:
            raise ValueError("number")
        calculations = []
        if mode == "number" and steps is not None:
            output = rsa_power(value, exponent, n, calculations)
        else:
            output = pow(value, exponent, n)
        if mode == "text" and decrypt and output > 255:
            raise ValueError("invalid")
        result.append(output)

        if steps is not None and len(steps) <= MAX_STEPS:
            point = {
                "p": str(p), "q": str(q), "n": str(n), "phi": str(phi),
                "e": str(e), "d": str(d), "exponent": str(exponent),
                "input": str(block), "output": str(output),
            }
            if mode == "number":
                for phase in ("modulus", "totient", "keypair"):
                    steps.append({**point, "phase": phase})
                for index, calculation in enumerate(calculations):
                    steps.append({
                        **point, "phase": "power", "index": index, "calculation": calculation,
                    })
            steps.append({**point, "phase": "result"})

    if mode == "text" and decrypt:
        return decode_text(bytes(result))
    return " ".join(str(value) for value in result)


# جداول تبديل البتات في DES
DES_INITIAL = (
    58, 50, 42, 34, 26, 18, 10,  2,
    60, 52, 44, 36, 28, 20, 12,  4,
    62, 54, 46, 38, 30, 22, 14,  6,
    64, 56, 48, 40, 32, 24, 16,  8,
    57, 49, 41, 33, 25, 17,  9,  1,
    59, 51, 43, 35, 27, 19, 11,  3,
    61, 53, 45, 37, 29, 21, 13,  5,
    63, 55, 47, 39, 31, 23, 15,  7,
)
DES_FINAL = tuple(DES_INITIAL.index(position) + 1 for position in range(1, 65))

DES_PC1 = (
    57, 49, 41, 33, 25, 17,  9,
     1, 58, 50, 42, 34, 26, 18,
    10,  2, 59, 51, 43, 35, 27,
    19, 11,  3, 60, 52, 44, 36,
    63, 55, 47, 39, 31, 23, 15,
     7, 62, 54, 46, 38, 30, 22,
    14,  6, 61, 53, 45, 37, 29,
    21, 13,  5, 28, 20, 12,  4,
)
DES_PC2 = (
    14, 17, 11, 24,  1,  5,
     3, 28, 15,  6, 21, 10,
    23, 19, 12,  4, 26,  8,
    16,  7, 27, 20, 13,  2,
    41, 52, 31, 37, 47, 55,
    30, 40, 51, 45, 33, 48,
    44, 49, 39, 56, 34, 53,
    46, 42, 50, 36, 29, 32,
)
DES_ROTATIONS = (1, 1, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 1)

DES_EXPANSION = (
    32,  1,  2,  3,  4,  5,
     4,  5,  6,  7,  8,  9,
     8,  9, 10, 11, 12, 13,
    12, 13, 14, 15, 16, 17,
    16, 17, 18, 19, 20, 21,
    20, 21, 22, 23, 24, 25,
    24, 25, 26, 27, 28, 29,
    28, 29, 30, 31, 32,  1,
)
DES_PERMUTATION = (
    16,  7, 20, 21, 29, 12, 28, 17,
     1, 15, 23, 26,  5, 18, 31, 10,
     2,  8, 24, 14, 32, 27,  3,  9,
    19, 13, 30,  6, 22, 11,  4, 25,
)

DES_BOXES = (
    ("E4D12FB83A6C5907", "0F74E2D1A6CB9538", "41E8D62BFC973A50", "FC8249175B3EA06D"),
    ("F18E6B34972DC05A", "3D47F28EC01A69B5", "0E7BA4D158C6932F", "D8A13F42B67C05E9"),
    ("A09E63F51DC7B428", "D709346A285ECBF1", "D6498F30B12C5AE7", "1AD069874FE3B52C"),
    ("7DE3069A1285BC4F", "D8B56F03472C1AE9", "A690CB7DF13E5284", "3F06A1D8945BC72E"),
    ("2C417AB6853FD0E9", "EB2C47D150FA3986", "421BAD78F9C5630E", "B8C71E2D6F09A453"),
    ("C1AF92680D34E75B", "AF427C9561DE0B38", "9EF528C3704A1DB6", "432C95FABE17608D"),
    ("4B2EF08D3C975A61", "D0B7491AE35C2F86", "14BDC37EAF680592", "6BD814A7950FE23C"),
    ("D2846FB1A93E50C7", "1FD8A374C56B0E92", "7B419CE206ADF358", "21E74A8DFC90356B"),
)


def des_bits(data):
    return "".join(f"{byte:08b}" for byte in data)


def des_hex(bits):
    return format(int(bits, 2), "X").zfill(len(bits) // 4)


def des_permute(bits, positions):
    return "".join(bits[position - 1] for position in positions)


def des_xor(left, right):
    result = int(left, 2) ^ int(right, 2)
    return format(result, "b").zfill(len(left))


# توليد مفاتيح جولات DES
def des_round_keys(key):
    if len(key) != 8:
        raise ValueError("deskey")

    selected = des_permute(des_bits(key), DES_PC1)
    left, right = selected[:28], selected[28:]
    keys = []
    for shift in DES_ROTATIONS:
        left = left[shift:] + left[:shift]
        right = right[shift:] + right[:shift]
        keys.append(des_permute(left + right, DES_PC2))
    return keys


def des_substitute(bits):
    result = ""
    for index, box in enumerate(DES_BOXES):
        start = index * 6
        group = bits[start:start + 6]
        row = int(group[0] + group[5], 2)
        column = int(group[1:5], 2)
        value = int(box[row][column], 16)
        result += f"{value:04b}"
    return result


# تنفيذ جولات DES
def des_transform(data, keys, steps=None):
    if len(data) != 8:
        raise ValueError("block")

    initial = des_permute(des_bits(data), DES_INITIAL)
    left, right = initial[:32], initial[32:]
    for number, subkey in enumerate(keys, start=1):
        expanded = des_permute(right, DES_EXPANSION)
        mixed = des_xor(expanded, subkey)
        substituted = des_substitute(mixed)
        permuted = des_permute(substituted, DES_PERMUTATION)
        new_right = des_xor(left, permuted)

        if steps is not None:
            steps.append({
                "round": number,
                "input": des_hex(left + right),
                "output": des_hex(right + new_right),
                "left": des_hex(left),
                "right": des_hex(right),
                "subkey": des_hex(subkey),
                "expanded": des_hex(expanded),
                "xor": des_hex(mixed),
                "sbox": des_hex(substituted),
                "permutation": des_hex(permuted),
            })
        left, right = right, new_right

    final = des_permute(right + left, DES_FINAL)
    if steps is not None:
        for step in steps[-16:]:
            step["final"] = des_hex(final)
    return int(final, 2).to_bytes(8, "big")


def des_block(data, key, decrypt=False, steps=None):
    keys = des_round_keys(key)
    if decrypt:
        keys.reverse()
    return des_transform(data, keys, steps)


# تقسيم النص لكتل DES
def des_text(data, key, decrypt=False, steps=None):
    keys = des_round_keys(key)
    if decrypt:
        if not data or len(data) % 8:
            raise ValueError("block")
        keys.reverse()
    else:
        padding = 8 - len(data) % 8
        data += bytes([padding]) * padding

    output = bytearray()
    for offset in range(0, len(data), 8):
        block = data[offset:offset + 8]
        trace = steps if offset == 0 else None
        output.extend(des_transform(block, keys, trace))

    if decrypt:
        padding = output[-1]
        if not 1 <= padding <= 8 or output[-padding:] != bytes([padding]) * padding:
            raise ValueError("invalid")
        del output[-padding:]
    return bytes(output)


# جداول الاستبدال والمزج في AES
AES_BOX = bytes.fromhex(
    "63 7C 77 7B F2 6B 6F C5 30 01 67 2B FE D7 AB 76 "
    "CA 82 C9 7D FA 59 47 F0 AD D4 A2 AF 9C A4 72 C0 "
    "B7 FD 93 26 36 3F F7 CC 34 A5 E5 F1 71 D8 31 15 "
    "04 C7 23 C3 18 96 05 9A 07 12 80 E2 EB 27 B2 75 "
    "09 83 2C 1A 1B 6E 5A A0 52 3B D6 B3 29 E3 2F 84 "
    "53 D1 00 ED 20 FC B1 5B 6A CB BE 39 4A 4C 58 CF "
    "D0 EF AA FB 43 4D 33 85 45 F9 02 7F 50 3C 9F A8 "
    "51 A3 40 8F 92 9D 38 F5 BC B6 DA 21 10 FF F3 D2 "
    "CD 0C 13 EC 5F 97 44 17 C4 A7 7E 3D 64 5D 19 73 "
    "60 81 4F DC 22 2A 90 88 46 EE B8 14 DE 5E 0B DB "
    "E0 32 3A 0A 49 06 24 5C C2 D3 AC 62 91 95 E4 79 "
    "E7 C8 37 6D 8D D5 4E A9 6C 56 F4 EA 65 7A AE 08 "
    "BA 78 25 2E 1C A6 B4 C6 E8 DD 74 1F 4B BD 8B 8A "
    "70 3E B5 66 48 03 F6 0E 61 35 57 B9 86 C1 1D 9E "
    "E1 F8 98 11 69 D9 8E 94 9B 1E 87 E9 CE 55 28 DF "
    "8C A1 89 0D BF E6 42 68 41 99 2D 0F B0 54 BB 16 "
)
AES_INVERSE_BOX = bytes(AES_BOX.index(value) for value in range(256))

AES_MIX = (
    (2, 3, 1, 1),
    (1, 2, 3, 1),
    (1, 1, 2, 3),
    (3, 1, 1, 2),
)
AES_INVERSE_MIX = (
    (14, 11, 13, 9),
    (9, 14, 11, 13),
    (13, 9, 14, 11),
    (11, 13, 9, 14),
)


def aes_multiply(value, factor):
    product = 0
    while factor:
        if factor & 1:
            product ^= value
        value <<= 1
        if value > 255:
            value ^= 0x11B
        factor >>= 1
    return product


AES_PRODUCTS = {
    factor: bytes(aes_multiply(value, factor) for value in range(256))
    for factor in (1, 2, 3, 9, 11, 13, 14)
}


def aes_xor(left, right):
    return bytes(a ^ b for a, b in zip(left, right))


# توليد مفاتيح جولات AES
def aes_round_keys(key):
    if len(key) not in (16, 24, 32):
        raise ValueError("aeskey")

    key_words = len(key) // 4
    rounds = key_words + 6
    words = [key[i:i + 4] for i in range(0, len(key), 4)]
    round_constant = 1
    for index in range(key_words, 4 * (rounds + 1)):
        word = words[-1]
        if index % key_words == 0:
            rotated = word[1:] + word[:1]
            word = rotated.translate(AES_BOX)
            word = bytes([word[0] ^ round_constant]) + word[1:]
            round_constant = aes_multiply(round_constant, 2)
        elif key_words == 8 and index % key_words == 4:
            word = word.translate(AES_BOX)
        words.append(aes_xor(words[index - key_words], word))

    return [b"".join(words[i:i + 4]) for i in range(0, len(words), 4)]


def aes_shift_rows(state, decrypt=False):
    shifted = bytearray(state)
    for row_index in range(1, 4):
        row = state[row_index::4]
        shift = -row_index if decrypt else row_index
        shifted[row_index::4] = row[shift:] + row[:shift]
    return bytes(shifted)


def aes_mix_columns(state, decrypt=False):
    matrix = AES_INVERSE_MIX if decrypt else AES_MIX
    result = bytearray()
    for start in range(0, 16, 4):
        column = state[start:start + 4]
        for row in matrix:
            value = 0
            for factor, byte in zip(row, column):
                value ^= AES_PRODUCTS[factor][byte]
            result.append(value)
    return bytes(result)


# تنفيذ جولات AES وعكسها
def aes_transform(data, keys, decrypt=False, steps=None):
    if len(data) != 16:
        raise ValueError("block")

    state = bytes(data)
    last_round = len(keys) - 1

    def update(operation, number, new_state):
        nonlocal state
        if steps is not None:
            steps.append({
                "op": operation,
                "round": number,
                "input": state.hex().upper(),
                "output": new_state.hex().upper(),
                "roundKey": keys[number].hex().upper(),
            })
        state = new_state

    if decrypt:
        update("AddRoundKey", last_round, aes_xor(state, keys[last_round]))
        for number in range(last_round - 1, -1, -1):
            update("InvShiftRows", number, aes_shift_rows(state, decrypt=True))
            update("InvSubBytes", number, state.translate(AES_INVERSE_BOX))
            update("AddRoundKey", number, aes_xor(state, keys[number]))
            if number > 0:
                update("InvMixColumns", number, aes_mix_columns(state, decrypt=True))
    else:
        update("AddRoundKey", 0, aes_xor(state, keys[0]))
        for number in range(1, last_round + 1):
            update("SubBytes", number, state.translate(AES_BOX))
            update("ShiftRows", number, aes_shift_rows(state))
            if number < last_round:
                update("MixColumns", number, aes_mix_columns(state))
            update("AddRoundKey", number, aes_xor(state, keys[number]))
    return state


def aes_block(data, key, decrypt=False, steps=None):
    keys = aes_round_keys(key)
    return aes_transform(data, keys, decrypt, steps)


def require_crypto():
    if AESGCM is None:
        raise ValueError("dependency")


# إنشاء مفاتيح RSA وقراءتها
def rsa_pair():
    key = crypto_rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    private = key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    )
    return {"publicKey": public.decode().strip(), "privateKey": private.decode().strip()}


def read_rsa(pem, private=False):
    kind = "PRIVATE" if private else "PUBLIC"
    try:
        body = pem.strip().removeprefix(f"-----BEGIN {kind} KEY-----")
        body = body.removesuffix(f"-----END {kind} KEY-----")
        body = "".join(body.split())
        data = base64.b64decode(body + "=" * (-len(body) % 4), validate=True)
        if private:
            key = serialization.load_der_private_key(data, password=None)
            expected = crypto_rsa.RSAPrivateKey
        else:
            key = serialization.load_der_public_key(data)
            expected = crypto_rsa.RSAPublicKey
        if not isinstance(key, expected) or key.key_size != 2048:
            raise ValueError
        return key
    except (AttributeError, TypeError, ValueError, UnsupportedAlgorithm):
        raise ValueError("private" if private else "public") from None


# تشفير الرسائل وفكّها باستخدام RSA-OAEP
def oaep_message(data, pem, decrypt=False, steps=None):
    if not decrypt and len(data) > 190:
        raise ValueError("long")
    if decrypt and len(data) != 256:
        raise ValueError("invalid")
    key = read_rsa(pem, decrypt)
    scheme = padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None)
    try:
        result = key.decrypt(data, scheme) if decrypt else key.encrypt(data, scheme)
    except ValueError:
        raise ValueError("auth") from None
    if steps is not None:
        steps.append({"input": data.hex().upper(), "output": result.hex().upper()})
    return result


# تشفير الرسائل والتحقق منها باستخدام AES-GCM
def gcm_message(data, key, decrypt=False, steps=None):
    if len(key) not in (16, 24, 32):
        raise ValueError("aeskey")
    cipher = AESGCM(key)
    if decrypt:
        if len(data) < 28:
            raise ValueError("invalid")
        iv = data[:12]
        try:
            result = cipher.decrypt(iv, data[12:], None)
        except InvalidTag:
            raise ValueError("auth") from None
    else:
        iv = secrets.token_bytes(12)
        result = iv + cipher.encrypt(iv, data, None)
    if steps is not None:
        aes_block(iv + (2).to_bytes(4, "big"), key, steps=steps)
    return result


# معالجة الصور بنمطي ECB وCBC
def image_blocks(data, key, iv=None, decrypt=False):
    if len(data) % 16 or (iv is not None and len(iv) != 16):
        raise ValueError("block")
    if len(key) not in (16, 24, 32):
        raise ValueError("aeskey")
    mode = modes.ECB() if iv is None else modes.CBC(iv)
    cipher = Cipher(algorithms.AES(key), mode)
    operation = cipher.decryptor() if decrypt else cipher.encryptor()
    return operation.update(data) + operation.finalize()


# اشتقاق مفتاح الملف من كلمة المرور
ITERATIONS = 600_000
FILE_PREFIX = b"CLAB\x01" + ITERATIONS.to_bytes(4, "big")


def file_key(password, salt):
    if not password:
        raise ValueError("password")
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS, dklen=32)


# تشفير الملف واسمه ونوعه
def encrypt_file(data, password, name, mime):
    salt = secrets.token_bytes(16)
    iv = secrets.token_bytes(12)
    header = FILE_PREFIX + salt + iv
    info = {"name": name or "file", "type": mime or ""}
    metadata = json.dumps(info, ensure_ascii=False, separators=(",", ":")).encode()
    payload = len(metadata).to_bytes(4, "big") + metadata + data
    cipher = AESGCM(file_key(password, salt))
    return header + cipher.encrypt(iv, payload, header)


# التحقق من الملف واستعادته
def decrypt_file(data, password):
    if len(data) < 57 or not data.startswith(FILE_PREFIX):
        raise ValueError("file")
    salt, iv = data[9:25], data[25:37]
    cipher = AESGCM(file_key(password, salt))
    try:
        payload = cipher.decrypt(iv, data[37:], data[:37])
    except InvalidTag:
        raise ValueError("auth") from None
    end = 4 + int.from_bytes(payload[:4], "big")
    try:
        if end > len(payload):
            raise ValueError
        info = json.loads(payload[4:end].decode())
        if not isinstance(info["name"], str) or not isinstance(info["type"], str):
            raise ValueError
        return payload[end:], info["name"], info["type"]
    except (ValueError, KeyError, TypeError):
        raise ValueError("file") from None


# التجزئة لإنتاج بصمة الرسالة
def hashing(message, algorithm="SHA-256"):
    functions = {
        "SHA-1": hashlib.sha1,
        "SHA-256": hashlib.sha256,
        "SHA-384": hashlib.sha384,
        "SHA-512": hashlib.sha512,
    }
    if algorithm not in functions:
        raise ValueError("hash")
    if isinstance(message, str):
        message = message.encode()
    return functions[algorithm](message).digest()


# توليد مفاتيح التجارب
def generate(algorithm, options):
    if algorithm == "image":
        return {"key": secrets.token_hex(16), "iv": secrets.token_hex(16)}
    if algorithm == "caesar":
        return {"shift": secrets.randbelow(25) + 1}
    if algorithm == "playfair":
        alphabet = ALPHABET.replace("J", "")
        return {"key": "".join(secrets.SystemRandom().sample(alphabet, 9))}
    if algorithm == "hill":
        size = 3 if options.get("size") == 3 else 2
        while True:
            key = [[secrets.randbelow(26) for _ in range(size)] for _ in range(size)]
            if math.gcd(determinant(key), 26) == 1:
                return {"key": key}
    if algorithm == "des":
        key = bytearray(secrets.token_bytes(8))
        for i, value in enumerate(key):
            if value.bit_count() % 2 == 0:
                key[i] ^= 1
        return {"key": key.hex().upper()}
    if algorithm == "aes":
        bits = options.get("bits", 256)
        if bits not in (128, 192, 256):
            raise ValueError("aeskey")
        return {"key": secrets.token_hex(bits // 8).upper()}
    if algorithm == "rsa":
        if options.get("mode") == "oaep":
            require_crypto()
            return rsa_pair()
        primes = [n for n in range(17, 257, 2) if is_odd_prime(n)]
        p, q = secrets.SystemRandom().sample(primes, 2)
        phi = (p - 1) * (q - 1)
        e = next(n for n in range(3, phi, 2) if math.gcd(n, phi) == 1)
        return {"p": str(p), "q": str(q), "e": str(e)}
    raise ValueError("invalid")


# تنفيذ الخوارزمية المختارة
def run(algorithm, message, options, decrypt=False, trace=True):
    if not isinstance(message, str) and not (algorithm == "hashing" and isinstance(message, bytes)):
        raise ValueError("invalid")
    if not message and algorithm != "hashing":
        raise ValueError("empty")
    steps = [] if trace else None
    key = options.get("key", "")
    mode = options.get("mode", "text")
    source = message.encode() if isinstance(message, str) else message
    start = perf_counter()

    if algorithm == "caesar":
        result = caesar(message, options.get("shift"), decrypt, steps)
    elif algorithm == "playfair":
        result = playfair(message, key, decrypt, steps)
    elif algorithm == "hill":
        result = hill(message, key, decrypt, steps)
    elif algorithm == "rsa" and mode != "oaep":
        if mode not in ("number", "text"):
            raise ValueError("invalid")
        p, q, e = options.get("p"), options.get("q"), options.get("e")
        result = rsa(message, p, q, e, decrypt, steps, mode)
    elif algorithm == "hashing":
        if decrypt:
            raise ValueError("hash")
        result = hashing(source, options.get("hash", "SHA-256"))
        if trace:
            steps.append({
                "input": source[:MAX_STEPS].hex().upper(),
                "output": result.hex().upper(),
                "inputSize": len(source),
            })
    elif algorithm in ("des", "aes", "rsa"):
        if decrypt or mode == "block":
            source = from_hex(message)
        if algorithm == "des":
            transform = des_block if mode == "block" else des_text
            result = transform(source, from_hex(key), decrypt, steps)
        elif algorithm == "aes" and mode == "block":
            result = aes_block(source, from_hex(key), decrypt, steps)
        elif algorithm == "aes" and mode == "gcm":
            require_crypto()
            result = gcm_message(source, from_hex(key), decrypt, steps)
        elif algorithm == "rsa":
            require_crypto()
            result = oaep_message(source, key, decrypt, steps)
        else:
            raise ValueError("invalid")
    else:
        raise ValueError("invalid")

    # تجهيز النتيجة وخطوات العرض
    elapsed = (perf_counter() - start) * 1000
    if isinstance(result, str):
        output = result
        size = len(result.encode())
    else:
        output = decode_text(result) if decrypt and mode != "block" else result.hex().upper()
        size = len(result)
    steps = steps or []
    length = len(source) if algorithm == "hashing" else len(steps)
    metadata = {
        "executionTime": elapsed,
        "inputSize": len(source),
        "outputSize": size,
        "truncated": trace and length > MAX_STEPS,
    }
    return {"output": output, "steps": steps[:MAX_STEPS], "metadata": metadata}


# ربط أدوات الموقع ببايثون
def process_request(path, fields, data):
    if path == "/api/run":
        message = fields["message"] if data is None else data
        return run(fields["algorithm"], message, fields.get("options", {}),
                   fields.get("decrypt", False), fields.get("trace", True))
    if path == "/api/generate":
        return generate(fields["algorithm"], fields)
    if path == "/api/square":
        return {"matrix": playfair_matrix(fields["key"])}
    require_crypto()
    if path == "/api/validate":
        read_rsa(fields["pem"], fields["private"])
        return {"valid": True}
    if path == "/api/image":
        iv = from_hex(fields["iv"]) if fields.get("iv") else None
        return image_blocks(data, from_hex(fields["key"]), iv, fields["decrypt"])
    if path == "/api/file":
        if fields["decrypt"]:
            raw, name, mime = decrypt_file(data, fields["password"])
            info = json.dumps({"name": name, "type": mime}).encode()
            return info + b"\n" + raw
        return encrypt_file(data, fields["password"], fields["name"], fields["type"])
    raise ValueError("invalid")


# عرض الموقع على الجهاز
FOLDER = Path(__file__).resolve().parent
PAGES = {
    "/index.html": "text/html",
    "/style.css": "text/css",
    "/script.js": "text/javascript",
    "/algorithms.js": "text/javascript",
}


class LocalServer(ThreadingHTTPServer):
    request_queue_size = 64


class CipherLabHandler(BaseHTTPRequestHandler):
    def reply(self, body, content_type):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        page = self.path.split("?")[0]
        if page == "/":
            page = "/index.html"
        if page not in PAGES:
            self.send_error(404)
            return
        body = (FOLDER / page[1:]).read_bytes()
        if page == "/index.html":
            body = body.replace(b"<html ", b'<html data-engine="python" ', 1)
        self.reply(body, PAGES[page] + "; charset=utf-8")

    # قراءة المدخلات والملفات
    def read_input(self):
        size = int(self.headers["Content-Length"])
        kind = self.headers.get_content_type()
        if kind == "application/json":
            if not 0 < size <= 8 * 1024 * 1024:
                raise ValueError("limit")
            return json.loads(self.rfile.read(size)), None
        if kind != "application/octet-stream" or size <= 0:
            raise ValueError("invalid")
        header = self.rfile.readline(min(size, 65536))
        if not header.endswith(b"\n"):
            raise ValueError("invalid")
        fields = json.loads(header)
        data = self.rfile.read(size - len(header))
        if len(header) + len(data) != size:
            raise ValueError("file")
        return fields, data

    def do_POST(self):
        port = self.server.server_port
        host = self.headers.get("Host")
        origin = self.headers.get("Origin")
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}") or origin not in (None, f"http://{host}"):
            self.send_error(403)
            return
        try:
            fields, data = self.read_input()
            response = process_request(self.path, fields, data)
        except ValueError as error:
            code = str(error)
            response = {"error": code if code.isalpha() else "invalid"}
        except (KeyError, TypeError, AttributeError, RecursionError, OverflowError):
            response = {"error": "invalid"}

        if isinstance(response, bytes):
            self.reply(response, "application/octet-stream")
        else:
            self.reply(json.dumps(response).encode(), "application/json")

    def log_message(self, *args):
        pass


# تشغيل الموقع وفتح المتصفح
def make_server(port=8000):
    return LocalServer(("127.0.0.1", port), CipherLabHandler)


if __name__ == "__main__":
    try:
        server = make_server()
    except OSError:
        server = make_server(0)

    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"CipherLab  {url}  |  Ctrl+C to stop")
        if AESGCM is None:
            print("Install cryptography for AES-GCM, RSA-OAEP, images and files.")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
