"""CipherLab | الخوارزميات التعليمية

يمكن قراءة كل خوارزمية وتجربتها بشكل مستقل.
نستخدم decrypt=True لفك التشفير، ونمرّر قائمة steps لتسجيل خطوات العرض.
في آخر الملف نربط هذه الدوال بواجهة الموقع على الجهاز نفسه.
"""

import base64
import hashlib
import json
import math
import re
import string
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import perf_counter


# نحدّ عدد الخطوات المعروضة فقط، ونحسب النتيجة للرسالة كاملة.
MAX_STEPS = 512


def decode_text(data):
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        raise ValueError("invalid") from None


# أدوات مشتركة. نرقّم الحروف الإنجليزية من A = 0 إلى Z = 25.
ALPHABET = string.ascii_uppercase


def latin_letters(message):
    return re.sub(r"[^A-Za-z]", "", message).upper()


def read_integer(value, error):
    """نقبل الأعداد الصحيحة ضمن المجال الذي يمثله المتصفح بدقة."""
    try:
        number = float(value)
    except (ValueError, TypeError, OverflowError):
        raise ValueError(error) from None
    if not number.is_integer() or abs(number) > 2**53 - 1:
        raise ValueError(error)
    return int(number)


# قيصر (Caesar) — نحرّك كل حرف بعدد ثابت من الخانات، ونعكس الاتجاه لفك التشفير.
def caesar(message, shift, decrypt=False, steps=None):
    """
    >>> caesar("HELLO", 3)
    'KHOOR'
    >>> caesar("KHOOR", 3, decrypt=True)
    'HELLO'
    """
    shift = read_integer(shift, "shift") % 26
    distance = -shift if decrypt else shift
    result = []

    for letter in message:
        # نحافظ على الأرقام والمسافات والعربية كما هي.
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


# بلايفير (Playfair) — نُكوّن مربعًا من المفتاح ثم نستبدل كل زوج حسب موقعي الحرفين.
def playfair_matrix(key):
    keyword = latin_letters(key)
    if not keyword:
        raise ValueError("playkey")

    # ندمج حرفَي I وJ ونحتفظ بأول ظهور لكل حرف لنملأ 25 خانة.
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
            # نستخدم Q لفصل حرفي X، ونترك الحرف المكرر للزوج التالي.
            second = "Q" if first == "X" else "X"
        else:
            second = letters[index]
            index += 1
        pairs.append(first + second)
    return "".join(pairs)


# إذا كان الحرفان في صف واحد نتحرك أفقيًا، وفي عمود واحد نتحرك رأسيًا.
# في باقي الحالات نأخذ الركنين المقابلين من المستطيل بتبديل العمودين.
def playfair(message, key, decrypt=False, steps=None):
    """
    >>> playfair("HIDE", "PLAYFAIR EXAMPLE")
    'BMOD'
    >>> playfair("BMOD", "PLAYFAIR EXAMPLE", decrypt=True)
    'HIDE'
    """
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
            # في المستطيل نبدّل العمودين ونترك كل حرف في صفّه.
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


# هيل (Hill) — نضرب عمود أرقام الحروف في مصفوفة المفتاح ونأخذ باقي القسمة على 26.
# لفك التشفير نكرّر العملية باستخدام المصفوفة العكسية.
def minor(matrix, row, column):
    """نحذف صفًا وعمودًا لنحصل على مصفوفة أصغر."""
    return [
        values[:column] + values[column + 1:]
        for index, values in enumerate(matrix) if index != row
    ]


def determinant(matrix):
    if len(matrix) == 1:
        return matrix[0][0]

    # نفكّ المحدد على الصف الأول بإشارات متبادلة بين الجمع والطرح.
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

    # نعكس ترتيب الصف والعمود لبناء المصفوفة المرافقة، ثم نضرب في معكوس المحدد.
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


# كل صف في المصفوفة ينتج حرفًا واحدًا من المجموعة.
def hill(message, key, decrypt=False, steps=None):
    """
    >>> key = [[3, 3], [2, 5]]
    >>> hill("HELP", key)
    'HIAT'
    >>> hill("HIAT", key, decrypt=True)
    'HELP'
    """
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


# RSA التعليمي — نختار عددين أوليين مختلفين ثم نحسب أسًا عامًا للتشفير وأسًا خاصًا لفكّه.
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

    # معكوس e الضربي هو العدد d الذي يحقق (e × d) % phi = 1.
    d = pow(e, -1, phi)
    return p, q, n, phi, e, d


def rsa_power(base, exponent, modulus, calculations):
    """نقرأ بتات الأس من اليمين. نربّع الأساس في كل خطوة ونضرب عند البت 1."""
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


# نرفع الرسالة للأس العام e للتشفير أو للأس الخاص d لفك التشفير، ثم نأخذ الباقي على n.
def rsa(message, p, q, e, decrypt=False, steps=None, mode="number"):
    """
    >>> rsa("65", 61, 53, 17)
    '2790'
    >>> rsa("2790", 61, 53, 17, decrypt=True)
    '65'
    """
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
        # في وضع النص نُشفّر كل بايت من ترميز UTF-8 على حدة.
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


# DES — خوارزمية تعليمية تشفّر كل كتلة من 8 بايت بمفتاح من 8 بايت.
# نقسم الكتلة إلى نصفين ونطبّق 16 جولة. لفك التشفير نعكس ترتيب مفاتيح الجولات.
# تبدأ مواضع البتات في جداول DES من 1، بينما تبدأ فهارس بايثون من 0.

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

# ثمانية صناديق استبدال. لكل صندوق أربعة صفوف وستة عشر عمودًا.
# تمثّل كل خانة ست عشرية قيمة من أربعة بتات.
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


def des_round_keys(key):
    if len(key) != 8:
        raise ValueError("deskey")

    # يختار PC1 البتات الـ 56 الفعالة. ثم يختار PC2 مفتاحًا من 48 بت لكل جولة.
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
        # يحدد البتان الأول والأخير الصف، وتحدد البتات الأربعة الوسطى العمود.
        row = int(group[0] + group[5], 2)
        column = int(group[1:5], 2)
        value = int(box[row][column], 16)
        result += f"{value:04b}"
    return result


def des_transform(data, keys, steps=None):
    if len(data) != 8:
        raise ValueError("block")

    initial = des_permute(des_bits(data), DES_INITIAL)
    left, right = initial[:32], initial[32:]
    for number, subkey in enumerate(keys, start=1):
        # نوسّع النصف الأيمن من 32 إلى 48 بت ثم نعيده إلى 32 بت بالاستبدال.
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

    # نتبادل النصفين للمرة الأخيرة ثم نعكس التبديل الابتدائي.
    final = des_permute(right + left, DES_FINAL)
    if steps is not None:
        for step in steps[-16:]:
            step["final"] = des_hex(final)
    return int(final, 2).to_bytes(8, "big")


# تشفير كتلة DES واحدة أو فكّها بعكس ترتيب المفاتيح.
def des_block(data, key, decrypt=False, steps=None):
    """
    >>> data = bytes.fromhex("0123456789ABCDEF")
    >>> key = bytes.fromhex("133457799BBCDFF1")
    >>> encrypted = des_block(data, key)
    >>> encrypted.hex()
    '85e813540f0ab405'
    >>> des_block(encrypted, key, decrypt=True) == data
    True
    """
    keys = des_round_keys(key)
    if decrypt:
        keys.reverse()
    return des_transform(data, keys, steps)


def des_text(data, key, decrypt=False, steps=None):
    """يطبّق وضع ECB التعليمي على كتل مستقلة ويعرض خطوات الكتلة الأولى."""
    keys = des_round_keys(key)
    if decrypt:
        if not data or len(data) % 8:
            raise ValueError("block")
        keys.reverse()
    else:
        # في PKCS#7 تساوي قيمة كل بايت حشو عدد بايتات الحشو المضافة.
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


# AES — تشفّر هذه الخوارزمية كتلة من 16 بايت بمفتاح من 16 أو 24 أو 32 بايت.
# نرتب البايتات في مصفوفة 4×4 بالأعمدة. في كل جولة نستبدل البايتات ونزيح
# الصفوف ونمزج الأعمدة ثم نضيف مفتاح الجولة. نتخطى المزج في الجولة الأخيرة.

# جدول الاستبدال القياسي. مثلًا البايت 0x53 يقود إلى الصف 5 والعمود 3.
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
    """الضرب في حقل AES حيث نستخدم XOR للجمع ونختزل الناتج بالثابت 0x11B."""
    product = 0
    while factor:
        if factor & 1:
            product ^= value
        value <<= 1
        if value > 255:
            value ^= 0x11B
        factor >>= 1
    return product


# نحسب النواتج الصغيرة مرة واحدة لتسريع مزج الأعمدة.
AES_PRODUCTS = {
    factor: bytes(aes_multiply(value, factor) for value in range(256))
    for factor in (1, 2, 3, 9, 11, 13, 14)
}


def aes_xor(left, right):
    return bytes(a ^ b for a, b in zip(left, right))


def aes_round_keys(key):
    if len(key) not in (16, 24, 32):
        raise ValueError("aeskey")

    # كل كلمة أربعة بايتات. تحدد كلمات المفتاح عدد الجولات، 10 أو 12 أو 14.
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
            # في AES-256 نطبّق استبدالًا إضافيًا في منتصف كل ثماني كلمات.
            word = word.translate(AES_BOX)
        words.append(aes_xor(words[index - key_words], word))

    # نجمع كل أربع كلمات متتالية في مفتاح جولة بطول 16 بايت.
    return [b"".join(words[i:i + 4]) for i in range(0, len(words), 4)]


def aes_shift_rows(state, decrypt=False):
    shifted = bytearray(state)
    for row_index in range(1, 4):
        # بما أن كل عمود مخزّن معًا، نأخذ كل رابع بايت لقراءة الصف.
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


def aes_transform(data, keys, decrypt=False, steps=None):
    if len(data) != 16:
        raise ValueError("block")

    state = bytes(data)
    last_round = len(keys) - 1

    def update(operation, number, new_state):
        # نحتفظ بالقيم قبل العملية وبعدها لعرضها في المصفوفة التفاعلية.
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
        # نفك العمليات بالترتيب العكسي بدءًا من آخر مفتاح.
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


# نشتق مفاتيح جولات AES من المفتاح الأصلي ثم نطبّق الجولات على الكتلة.
def aes_block(data, key, decrypt=False, steps=None):
    """
    >>> data = bytes.fromhex("00112233445566778899AABBCCDDEEFF")
    >>> key = bytes.fromhex("000102030405060708090A0B0C0D0E0F")
    >>> encrypted = aes_block(data, key)
    >>> encrypted.hex()
    '69c4e0d86a7b0430d8cdb78070b4c55a'
    >>> aes_block(encrypted, key, decrypt=True) == data
    True
    """
    keys = aes_round_keys(key)
    return aes_transform(data, keys, decrypt, steps)


# التجزئة (Hashing) — نحسب بصمة للرسالة. للتحقق من رسالة نحسب بصمتها ونقارنها بالبصمة الأصلية.
def hashing(message, algorithm="SHA-256"):
    """
    >>> hashing("abc").hex()
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    """
    functions = {
        "SHA-1": hashlib.sha1,
        "SHA-256": hashlib.sha256,
        "SHA-384": hashlib.sha384,
        "SHA-512": hashlib.sha512,
    }
    if algorithm not in functions:
        raise ValueError("hash")
    if isinstance(message, str):
        message = message.encode("utf-8")
    return functions[algorithm](message).digest()


# تحويل البايتات من وإلى الصيغة التي يختارها المستخدم في الواجهة.
def encode_bytes(data, encoding):
    if encoding == "hex":
        return data.hex().upper()
    if encoding == "binary":
        return "".join(f"{byte:08b}" for byte in data)
    if encoding == "base64":
        return base64.b64encode(data).decode("ascii")
    raise ValueError("invalid")


def decode_bytes(value, encoding="hex"):
    text = "".join(value.split())
    if encoding == "hex":
        try:
            return bytes.fromhex(text)
        except ValueError:
            raise ValueError("hex") from None
    if encoding == "binary":
        if len(text) % 8 or re.search("[^01]", text):
            raise ValueError("binary")
        return bytes(int(text[i:i+8], 2) for i in range(0, len(text), 8))
    if encoding == "base64":
        padded = text if "=" in text else text + "=" * (-len(text) % 4)
        try:
            data = base64.b64decode(padded, validate=True)
        except ValueError:
            raise ValueError("base64") from None
        if encode_bytes(data, "base64") != padded:
            raise ValueError("base64")
        return data
    raise ValueError("invalid")


def run(algorithm, message, options, decrypt=False, trace=True):
    """نختار الخوارزمية ثم نرجع النتيجة والخطوات ووقت الحساب بالمللي ثانية."""
    if not isinstance(message, str) or not isinstance(options, dict):
        raise ValueError("invalid")
    if not message and algorithm != "hashing":
        raise ValueError("empty")

    steps = [] if trace else None
    key = options.get("key", "")
    mode = options.get("mode", "text")
    encoding = options.get("encoding", "hex")
    start = perf_counter()
    source = message.encode("utf-8")
    result = None

    if algorithm == "caesar":
        output = caesar(message, options.get("shift"), decrypt, steps)
    elif algorithm == "playfair":
        output = playfair(message, key, decrypt, steps)
    elif algorithm == "hill":
        output = hill(message, key, decrypt, steps)
    elif algorithm == "rsa":
        if mode not in ("number", "text"):
            raise ValueError("invalid")
        p, q, e = options.get("p"), options.get("q"), options.get("e")
        output = rsa(message, p, q, e, decrypt, steps, mode)
    elif algorithm in ("des", "aes"):
        key = decode_bytes(key)
        block = mode == "block"
        if decrypt:
            source = decode_bytes(message, encoding)
        elif block:
            source = decode_bytes(message)

        if algorithm == "des":
            transform = des_block if block else des_text
            result = transform(source, key, decrypt, steps)
        elif block:
            result = aes_block(source, key, decrypt, steps)
        else:
            raise ValueError("invalid")

        if decrypt:
            output = result.hex().upper() if block else decode_text(result)
        else:
            output = encode_bytes(result, encoding)
    elif algorithm == "hashing":
        if decrypt:
            raise ValueError("hash")
        # في تجربة تغيير بت واحد قد تكون البايتات غير صالحة كنص.
        if options.get("rawHex"):
            source = decode_bytes(message)
        result = hashing(source, options.get("hash", "SHA-256"))
        output = encode_bytes(result, encoding)
        if trace:
            steps.append({
                "input": source[:512].hex().upper(),
                "output": result.hex().upper(),
                "inputSize": len(source),
            })
    else:
        raise ValueError("invalid")

    elapsed = (perf_counter() - start) * 1000
    steps = steps or []
    metadata = {
        "executionTime": elapsed,
        "inputSize": len(source),
        "outputSize": len(result) if result is not None else len(output.encode("utf-8")),
        "softwareAES": False,
        "truncated": len(steps) > MAX_STEPS or (trace and algorithm == "hashing" and len(source) > 512),
    }
    if algorithm == "playfair":
        metadata["prepared"] = prepare_playfair(message, decrypt)
    elif algorithm == "hill":
        metadata["prepared"] = prepare_hill(message, len(key), decrypt)
    return {"output": output, "steps": steps[:MAX_STEPS], "metadata": metadata}


# واجهة محلية بسيطة. نعرض ملفات الموقع فقط ونستقبل الطلبات من الصفحة نفسها.
FOLDER = Path(__file__).resolve().parent
PAGES = {
    "/index.html": "text/html",
    "/style.css": "text/css",
    "/script.js": "text/javascript",
    "/algorithms.js": "text/javascript",
}


class LocalServer(ThreadingHTTPServer):
    # قد يطلب المتصفح ملفات عدة صفحات في وقت واحد أثناء العرض.
    request_queue_size = 64


class CipherLabHandler(BaseHTTPRequestHandler):
    def reply(self, body, content_type):
        self.send_response(200)
        self.send_header("Content-Type", content_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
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
        self.reply(body, PAGES[page])

    def do_POST(self):
        port = self.server.server_port
        host = self.headers.get("Host")
        origin = self.headers.get("Origin")
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}") or origin not in (None, f"http://{host}"):
            self.send_error(403)
            return
        if self.path != "/api/run" or self.headers.get_content_type() != "application/json":
            self.send_error(400)
            return

        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 8 * 1024 * 1024:
                raise ValueError("limit")
            request = json.loads(self.rfile.read(size))
            response = run(
                request["algorithm"], request["message"], request.get("options", {}),
                request.get("decrypt", False), request.get("trace", True),
            )
        except ValueError as error:
            code = str(error)
            response = {"error": code if code.isalpha() else "invalid"}
        except (KeyError, TypeError, AttributeError, RecursionError):
            response = {"error": "invalid"}
        self.reply(json.dumps(response).encode("utf-8"), "application/json")

    def log_message(self, *args):
        pass


def make_server(port=8000):
    return LocalServer(("127.0.0.1", port), CipherLabHandler)


if __name__ == "__main__":
    try:
        server = make_server()
    except OSError:
        # إذا كان المنفذ مشغولًا نطلب من النظام اختيار منفذ متاح.
        server = make_server(0)

    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"CipherLab  {url}  |  Ctrl+C to stop")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
