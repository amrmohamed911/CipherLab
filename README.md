# CipherLab

An interactive cryptography lab for the **Computer Security and Cryptography** course. Encrypt a message, reverse the operation and replay the calculations that produced each result. The interface supports English and Arabic, including right-to-left layouts.

[عن المشروع](#عن-المشروع) · [Algorithms](#algorithms) · [Tests](#tests) · [Source files](#source-files)

## عن المشروع

يتيح مختبر **CipherLab** دراسة سبع خوارزميات للتشفير والتجزئة بالعربية والإنجليزية. توضّح الرسوم التفاعلية كيف تتغير الحروف والمصفوفات والبتات أثناء الحساب. وتشمل التجارب مقارنة الأداء، وقياس أثر تغيير بت واحد، وتشفير الملفات والصور، والتحقق من سلامة البيانات.

يعمل الموقع داخل المتصفح دون اتصال بالإنترنت. دوال التشفير التعليمية في [algorithms.py](algorithms.py) هي المصدر الذي تُولَّد منه نسخة المتصفح. تدعم خوارزميات التشفير الست فك التشفير، وتنتج التجزئة بصمة للمقارنة.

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

**Algorithm Comparison** measures time and output size on the current device. **Avalanche Effect** tracks how a single input bit changes the output across rounds. **Image Encryption** compares how ECB and CBC transform repeated pixel blocks. **File Encryption** preserves the original bytes, and **Hash Integrity** compares file digests.

## Tests

The Learning Center includes 26 checks covering reference vectors, round trips, Unicode, invalid keys, modified ciphertext, wrong passwords and image recovery.

| Example | Input | Key | Expected output |
| --- | --- | --- | --- |
| Caesar | `HELLO` | `3` | `KHOOR` |
| Hill | `HELP` | `[[3,3],[2,5]]` | `HIAT` |
| DES block | `0123456789ABCDEF` | `133457799BBCDFF1` | `85E813540F0AB405` |
| Textbook RSA | `65` | `p=61, q=53, e=17` | `2790` |

## Implementation notes

The offline version includes a browser build of the Python teaching functions and key generators. Web Crypto handles hashing, RSA-OAEP, authenticated messages, files and images. Browsers without native AES-192 support use the generated AES block implementation for the AES-192 example. The offline version needs no server, Python installation or external downloads.

The optional local Python version uses Python 3.10+ and the standard library for the teaching examples. Its advanced modes use the Python `cryptography` package.

- The classical ciphers use Latin letters. Playfair merges I and J. Playfair and Hill retain padding where removing it could change the original message.
- The classical ciphers, DES, textbook RSA, ECB and SHA-1 are included for teaching. RSA-OAEP accepts up to 190 UTF-8 bytes with the lab's 2048-bit key and SHA-256.
- AES-GCM messages contain a 12-byte IV, ciphertext and a 16-byte authentication tag.
- The file lab uses AES-256-GCM and derives a key with 600,000 PBKDF2-HMAC-SHA-256 iterations. Each `.clab` archive carries a fresh 16-byte salt and 12-byte IV. The encrypted payload includes the original name, media type and bytes.
- Files and keys stay on the device. Browser storage holds display preferences. Keep the password or key needed to recover your data.

## Source files

| File | Responsibility |
| --- | --- |
| [algorithms.py](algorithms.py) | Cryptography, key generation, file and image processing, calculation steps and the local server |
| [index.html](index.html) | Page structure and reusable templates |
| [style.css](style.css) | Layout, themes, animations and responsive styles |
| [script.js](script.js) | Navigation, bilingual interface, trace playback and lab controls |
| [algorithms.js](algorithms.js) | Offline browser build, Web Crypto integration, local Python client and Learning Center checks |
| [build_browser.py](build_browser.py) | Regenerates the marked section of the browser build from the Python teaching functions |
