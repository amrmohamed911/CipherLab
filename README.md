# CipherLab

An interactive cryptography lab for the **Computer Security and Cryptography** course. Encrypt a message, reverse the operation and replay the calculations that produced each result. The interface supports English and Arabic, including right-to-left layouts.

[التشغيل بالعربية](#التشغيل-بالعربية) · [Run locally](#run-locally) · [Live demo](#live-demo) · [Tests](#tests)

## Run locally

1. Download the repository using **Code → Download ZIP** and extract it, or clone it with Git.
2. Open `index.html` in a recent browser, keeping the four application files together.
3. Choose **Learn** to inspect intermediate values or **Expert** for a compact workspace. Use the globe icon to switch languages.

The application runs entirely in the browser and works offline. If your browser restricts Web Crypto when opening local files, run the following command from the project directory with Python 3 installed.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Then open [localhost:8000](http://localhost:8000).

## Live demo

1. **Caesar Cipher** — Load the example and encrypt `HELLO` with a shift of `3`. The result is `KHOOR`. Clear the plaintext, select **Decrypt**, then drag the alphabet wheel to change the shift.
2. **AES** — Load the single-block example and play the trace. Pause on **ShiftRows** to compare the two matrices. Switch to **UTF-8 · AES-GCM** to encrypt a text message.
3. **Avalanche Effect** — Choose AES-128, flip one input bit and step through the rounds. The ring shows the proportion of output bits that changed.
4. **File Encryption** — Encrypt a sample file, select **Use as input**, then decrypt it with the same password. Compare the original and recovered files in **Hash Integrity**.

## Algorithms

| Workspace | What to inspect |
| --- | --- |
| Caesar | Signed shifts, modular arithmetic and letter mapping |
| Playfair | Keyword square, digraphs, row, column and rectangle rules |
| Hill | 2×2 and 3×3 matrices, determinants and inverses modulo 26 |
| DES | Sixteen Feistel rounds, subkeys, substitutions and permutations |
| RSA | Key generation, modular exponentiation and RSA-OAEP with 2048-bit keys |
| AES | 128, 192 and 256-bit keys, block traces and authenticated GCM messages |
| Hashing | SHA-1, SHA-256, SHA-384 and SHA-512 digests for text and files |

**Algorithm Comparison** measures time and output size on the current device. **Image Encryption** compares how ECB and CBC transform repeated pixel blocks. The image lab exports a PNG of the visualization. Use **File Encryption** to preserve and recover a file byte for byte.

## Tests

Select **Learning Center → Self-tests → Run tests** to run 26 checks. They cover reference vectors, round trips, Unicode, invalid keys, modified ciphertext, wrong passwords and image recovery. The browser console exposes the same test suite.

```js
console.table(await CL.selfTest())
```

| Example | Input | Key | Expected output |
| --- | --- | --- | --- |
| Hill | `HELP` | `[[3,3],[2,5]]` | `HIAT` |
| DES block | `0123456789ABCDEF` | `133457799BBCDFF1` | `85E813540F0AB405` |
| Textbook RSA | `65` | `p=61, q=53, e=17` | `2790` |

## Implementation notes

- The classical ciphers use Latin letters. Playfair merges I and J. Playfair and Hill retain padding where removing it could change the original message.
- The classical ciphers, DES, textbook RSA, ECB and SHA-1 are included for teaching. RSA-OAEP accepts up to 190 UTF-8 bytes with the lab's 2048-bit key and SHA-256.
- AES-GCM messages contain a 12-byte IV, ciphertext and a 16-byte authentication tag. Browsers that reject native AES-192 use a labeled educational implementation for that key size.
- The file lab uses AES-256-GCM and derives a key with 600,000 PBKDF2-HMAC-SHA-256 iterations. Each `.clab` archive carries a fresh 16-byte salt and 12-byte IV. The encrypted payload includes the original name, media type and bytes.
- Files and keys stay on the device. Browser storage holds display preferences. Keep the password or key needed to recover your data.

## Source files

| File | Responsibility |
| --- | --- |
| [index.html](index.html) | Page structure and reusable templates |
| [style.css](style.css) | Layout, themes, animations and responsive styles |
| [script.js](script.js) | Navigation, bilingual interface, trace playback and lab controls |
| [algorithms.js](algorithms.js) | Cryptography, key generation, encodings, execution traces and self-tests |

To customize **Our Team**, edit `projectTeam` in `script.js`. Remove unused member rows. Edits made through the page last until reload.

## التشغيل بالعربية

نزّل المشروع من **Code → Download ZIP**، وفكّ الضغط وافتح ملف `index.html` في متصفح حديث. اضغط على أيقونة الكرة الأرضية لاختيار العربية. يعمل المشروع محليًا ويمكن استخدامه أثناء المناقشة دون اتصال بالإنترنت.

1. افتح **شفرة قيصر** وشفّر `HELLO` بإزاحة 3. امسح النص الأصلي واضغط **فك التشفير** لاستعادته من `KHOOR`.
2. افتح **تأثير الانهيار** واقلب بتًا واحدًا، ثم تنقّل بين الجولات وتابع نسبة البتات المتغيّرة.
3. جرّب **تشفير الملفات** على ملف تجريبي، واستعده بكلمة المرور نفسها. قارن الملفين في **التحقق من السلامة**.
4. من **مركز التعلم** افتح **الاختبارات الذاتية** واضغط **شغّل الاختبارات** لعرض نتائج الاختبارات الـ26.

لتثبيت بيانات الجامعة وأعضاء الفريق، عدّل `projectTeam` في ملف `script.js`. تبقى التعديلات التي تُدخلها من صفحة الفريق حتى إعادة تحميل الصفحة.
