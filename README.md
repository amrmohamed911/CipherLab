# CipherLab

An interactive cryptography lab for the **Computer Security and Cryptography** course. Encrypt a message, reverse the operation and replay the calculations that produced each result. The interface supports English and Arabic, including right-to-left layouts.

[عن المشروع](#عن-المشروع) · [Algorithms](#algorithms) · [Tests](#tests) · [Source files](#source-files)

## عن المشروع

يتيح مختبر **CipherLab** دراسة سبع خوارزميات للتشفير والتجزئة بالعربية والإنجليزية. توضّح الرسوم التفاعلية كيف تتغير الحروف والمصفوفات والبتات أثناء الحساب. وتشمل التجارب مقارنة الأداء، وقياس أثر تغيير بت واحد، وتشفير الملفات والصور، والتحقق من سلامة البيانات.

ملف [algorithms.py](algorithms.py) هو المرجع الأساسي للخوارزميات السبع. يبدأ كل قسم بتعليق بالعربية يشرح الفكرة، ومع كل خوارزمية مثال يبيّن المدخلات والنتيجة المتوقعة. تسجّل الدوال خطوات الحساب في قائمة `steps` لتعرضها الواجهة بالترتيب. تدعم خوارزميات التشفير الست فك التشفير باستخدام `decrypt=True`، أما التجزئة فتنتج بصمة تُستخدم للمقارنة.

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

The Learning Center includes 26 checks covering reference vectors, round trips, Unicode, invalid keys, modified ciphertext, wrong passwords and image recovery. The Python functions include 20 executable examples and checks in their docstrings.

| Example | Input | Key | Expected output |
| --- | --- | --- | --- |
| Caesar | `HELLO` | `3` | `KHOOR` |
| Hill | `HELP` | `[[3,3],[2,5]]` | `HIAT` |
| DES block | `0123456789ABCDEF` | `133457799BBCDFF1` | `85E813540F0AB405` |
| Textbook RSA | `65` | `p=61, q=53, e=17` | `2790` |

## Implementation notes

The seven teaching algorithms use the Python standard library. The local Python app returns the result, animation steps and execution time for each example. The standalone browser version includes a JavaScript fallback for offline presentations. AES-GCM, RSA-OAEP, key generation, files and images stay in the browser.

- The classical ciphers use Latin letters. Playfair merges I and J. Playfair and Hill retain padding where removing it could change the original message.
- The classical ciphers, DES, textbook RSA, ECB and SHA-1 are included for teaching. RSA-OAEP accepts up to 190 UTF-8 bytes with the lab's 2048-bit key and SHA-256.
- AES-GCM messages contain a 12-byte IV, ciphertext and a 16-byte authentication tag. Browsers that reject native AES-192 use a labeled educational implementation for that key size.
- The file lab uses AES-256-GCM and derives a key with 600,000 PBKDF2-HMAC-SHA-256 iterations. Each `.clab` archive carries a fresh 16-byte salt and 12-byte IV. The encrypted payload includes the original name, media type and bytes.
- Files and keys stay on the device. Browser storage holds display preferences. Keep the password or key needed to recover your data.

## Source files

| File | Responsibility |
| --- | --- |
| [algorithms.py](algorithms.py) | Primary Python implementation of the seven algorithms, Arabic explanations, examples, calculation steps and local interface |
| [index.html](index.html) | Page structure and reusable templates |
| [style.css](style.css) | Layout, themes, animations and responsive styles |
| [script.js](script.js) | Navigation, bilingual interface, trace playback and lab controls |
| [algorithms.js](algorithms.js) | Connects the interface to Python, handles Web Crypto and provides browser-only calculations and self-tests |
