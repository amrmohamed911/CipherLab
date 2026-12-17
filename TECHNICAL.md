# CipherLab V3 · Technical notes / المرجع التقني

## Execution and ownership / مسارات التنفيذ

- `algorithms.py` owns shared teaching algorithms. `build_browser.py` translates selected Python syntax, constants and key generation into the marked region of `algorithms.js`. Run `python build_browser.py` after editing the Python implementation and `python build_browser.py --check` to detect drift. The check covers the generated region only. The surrounding JavaScript owns input conversion, Web Crypto, the offline adapter and local API calls.
- Opening `index.html` reads adjacent files directly. The Python server marks its HTML so the shared workspaces can send messages, files and required key material to loopback. Browser-specific labs still use browser APIs. `lab.js` registers pages, traces, lessons and executable checks. `script.js` owns navigation, preferences and the original workspaces. The bundled MIT-licensed `@noble/hashes` 2.5.0 supplies algorithms absent from [Web Crypto](https://www.w3.org/TR/WebCryptoAPI/). Its license is in `hashes.js`.
- `measure.js` benchmarks local operations on the same bytes after warm-up, reports the median and groups encryption, hashing and MACs separately. Browser scheduling, hardware and implementation overhead affect timings. Avalanche percentages describe one experiment.

ملف `algorithms.py` هو مرجع الخوارزميات التعليمية المشتركة. بعد تعديله شغّل أمر التوليد أعلاه ثم أمر المطابقة. لا تعدّل الجزء المولّد يدويًا. يختبر أمر المطابقة هذا الجزء فقط. تحتفظ بقية شيفرة المتصفح بمسؤولية تحويل المدخلات واستدعاء وظائف التشفير الأصلية.

عند فتح الصفحة مباشرة تعمل المعامل من الملفات المحلية. عند استخدام خادم بايثون ترسل مساحات العمل المشتركة البيانات والمفاتيح اللازمة إلى الخادم على الجهاز نفسه. تبقى معامل المتصفح المستقلة محلية، ومكتبة التجزئة مرفقة بترخيصها. يقيس معمل الأداء وسيط الأزمنة بعد تجربة تمهيدية لكل عملية. تتأثر النتائج بالجهاز والمتصفح، ولا تثبت قوة الخوارزمية.

## Keys and modes / المفاتيح والأوضاع

- Use disposable examples. Some views intentionally display keys or intermediate values. The interface persists display preferences. Clipboard contents, exports, form state and browser memory may outlive a screen. A PKCS#8 private-key export or explicitly exported raw image key must be treated as a secret. JavaScript cannot guarantee memory erasure or constant execution time.
- AES has 16-byte blocks, with 10, 12 or 14 rounds for 128, 192 or 256-bit keys. Message ECB/CBC normally use PKCS#7. Single-block, CTR, CFB-128, OFB and GCM operations use no PKCS#7. Keep the matching IV for decryption. Use fresh unpredictable CBC IVs and avoid counter or keystream reuse. ECB exposes repeated blocks. Successful unpadding alone cannot authenticate a message. Use authenticated encryption for sensitive data. See [FIPS 197](https://csrc.nist.gov/pubs/fips/197/final), [SP 800-38A](https://csrc.nist.gov/pubs/sp/800/38/a/final) and [SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final).
- GCM message bytes are `IV[12] || ciphertext || tag[16]`. Each encryption draws a new random IV. Random sampling leaves a small collision probability. The caller must supply identical AAD separately. If native AES-192 import is unsupported, `softwareGCM192` uses the generated block cipher and BigInt GHASH over GF(2¹²⁸). It ORs XOR differences over all 16 tag bytes before releasing any plaintext.
- Classical ciphers, S-DES, DES, 3DES, textbook RSA, 1024-bit RSA, small unauthenticated DH, MD5 and SHA-1 are legacy or educational examples. DES stores 64 bits including eight parity bits. [NIST withdrew its TDEA recommendation](https://csrc.nist.gov/News/2023/nist-to-withdraw-sp-800-67-rev-2) effective 1 January 2024.

استخدم بيانات تدريبية لأن بعض الشاشات تعرض المفاتيح والحالات الوسيطة. احمِ المفاتيح الخاصة المصدّرة والحافظة. لا يضمن المتصفح محو الذاكرة أو ثبات زمن المقارنة. تستخدم رسائل ECB وCBC الحشو عادةً، بينما تعمل أوضاع التدفق وGCM دون حشو. لا يثبت نجاح إزالة الحشو سلامة الرسالة. يولّد GCM متجهًا عشوائيًا جديدًا من 12 بايت، ويتطلب تكرار البيانات المصاحبة نفسها عند فك التشفير. يقارن المسار البرمجي لـ AES-192 كل بايتات وسم التحقق قبل إعادة النص. تظل الخوارزميات القديمة والأمثلة الصغيرة للدراسة فقط.

## File formats / صيغ الملفات

Offsets start at zero. Integers below are unsigned big-endian. Text and JSON are UTF-8. `||` denotes concatenation.

تبدأ الإزاحات من الصفر. الأعداد غير موقّعة ويأتي البايت الأعلى قيمة أولًا. ترميز النصوص UTF-8 والرمز `||` يعني ضم البايتات.

### CLAB v1 · .clab

| Bytes / البايتات | Content / المحتوى |
|---|---|
| 0–4 | `43 4C 41 42 01` · magic and version / المعرّف والإصدار |
| 5–8 | `00 09 27 C0` · 600,000 iterations / عدد التكرارات |
| 9–24 | Random salt / ملح عشوائي |
| 25–36 | Random GCM IV / متجه عشوائي |
| 37 to final 16 bytes, exclusive | Ciphertext / النص المشفّر |
| Last 16 / آخر 16 | GCM tag / وسم التحقق |

PBKDF2-HMAC-SHA-256 derives a 32-byte key from the UTF-8 password and salt. AES-256-GCM authenticates bytes 0–36 as AAD. Its plaintext is `u32(metadata byte length) || JSON {"name":…,"type":…} || original bytes`. Readers require v1 and the fixed iteration count. They authenticate before parsing metadata. The download name `<safe name>.clab` can reveal the original basename even though the internal name is encrypted. Rename the archive externally when necessary.

يُشتق مفتاح من 32 بايت من كلمة المرور والملح باستخدام PBKDF2-HMAC-SHA-256. يحمي AES-256-GCM الترويسة الكاملة بطول 37 بايت. بعد التحقق يُقرأ طول بيانات الاسم والنوع ثم البيانات نفسها ثم الملف. تُحذف مكوّنات المسار والمحارف الخطرة وتُقيّد الأسماء بطول 120 محرفًا و220 بايت. الاسم البديل `decrypted-file.bin`. قد يكشف اسم التنزيل الخارجي اسم الملف رغم تشفيره داخل الحزمة، ويمكن تغييره دون تعديل محتواها.

### CLIM v1 · .clim

`lab.js` seals a file named `pixels.clim` in CLAB v1. Inside are one JSON line, LF, the ECB buffer, then the CBC buffer. JSON contains `version=1`, `w`, `h`, `channels=RGBA8`, `modes=[ECB,CBC]`, `padding=zero`, and the hexadecimal AES-128 key and CBC IV. The outer encryption protects both. Each buffer has `16 × ceil(w × h × 4 / 16)` bytes. Restoration checks both decryptions agree and trailing padding is zero. The offline image renderer caches up to 4,096 distinct encrypted blocks and removes CBC chaining with XOR during ECB recovery.

تحفظ الحزمة نسخة البكسلات المعالجة حتى 1024 × 1024، وقد يصغّر المعمل الصورة أولًا. تتضمن الحزمة سطر وصف ثم مصفوفتَي ECB وCBC. يبقى المفتاح والمتجه داخل الغلاف المشفّر. تقارن الاستعادة المصفوفتين بعد فك التشفير وتتحقق من الأصفار الزائدة. لا تحتفظ الحزمة ببايتات ملف الصورة الأصلي أو بيانات الكاميرا. صورة PNG المعروضة للمقارنة البصرية فقط.

### CLSB v1 · [PNG](https://www.w3.org/TR/png-3/)

`stego.js` flattens transparency over white. It writes high bits of each frame byte first, using one or two low bits per RGB sample in pixel order. Alpha is skipped. The frame is `CLSB || 01 || depth:u8 || sealed:u8 || bodyLength:u32 || body || CRC32:u32`. CRC covers the preceding frame bytes. The inner payload is `kind:u8 || nameLength:u16 || filename || data` with kind 0 for text or 1 for binary. If sealed, the body is a CLAB v1 envelope around that payload using `payload.bin` and `application/octet-stream`.

Gross capacity is `floor(w × h × 3 × depth / 8)` bytes. Subtract 15 frame bytes, 3 inner bytes, filename bytes and, if sealed, 57 bytes plus CLAB metadata bytes. The payload cap is 1 MiB. The static PNG limit is 18 MiB, 4,194,304 pixels and 4,096 per side.

يُدمج الشفاف مع خلفية بيضاء ويُستخدم بت أو بتان من كل قناة لونية. تخصم السعة بيانات الإطار والاسم والتشفير قبل قبول الحمولة. يكشف CRC التلف العرضي ويمكن إعادة حسابه. استخدم التشفير قبل الإخفاء للسرية والتحقق، واحتفظ بالملف بصيغة PNG لأن تغيير الحجم أو تحويله إلى JPEG قد يتلف الحمولة. توزيع البتات وفروق الألوان مؤشرات إحصائية لا تثبت وجود رسالة.

## Trust and inspection / الثقة والفحص

- RSA-OAEP accepts at most `k − 2·hLen − 2` bytes for modulus length `k` and hash output length `hLen`, both in bytes. Signatures use separate operations. The two-certificate teaching profile checks the selected root's self-signature, leaf signature, issuer links, validity, CA/key usage and critical extensions, with SHA-256 and RSA keys of 2048–8192 bits. Parsing an arbitrary PEM does not establish trust. There is no system trust-store lookup, general path builder, hostname policy or revocation service in this lab. See [RSA](https://www.rfc-editor.org/rfc/rfc8017), [X.509](https://www.rfc-editor.org/rfc/rfc5280) and [PEM](https://www.rfc-editor.org/rfc/rfc7468).
- The [TLS 1.2](https://www.rfc-editor.org/rfc/rfc5246) and [TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446) views use simplified local transcripts, real ECDHE, signature verification, key derivation and AES-GCM. ChaCha20-Poly1305 is a comparison suite. [SSH](https://www.rfc-editor.org/rfc/rfc4251) illustrates a session and generates public-key records and fingerprints locally using [RSA](https://www.rfc-editor.org/rfc/rfc4253), [ECDSA](https://www.rfc-editor.org/rfc/rfc5656) or [Ed25519](https://www.rfc-editor.org/rfc/rfc8709) where supported. No remote login, command execution or TLS connection occurs in these simulations.
- `forensics.js` scans local content using patterns, entropy, file signatures and hashes. The file-inspection limit is 8 MiB. False positives and missed detections are possible. No submitted code is executed. A matching digest cannot establish malware safety.

يحدّد حجم مفتاح RSA ونوع التجزئة الحد الأقصى لرسالة OAEP. يفحص معمل الشهادات سلسلة من جذر وورقة ضمن نطاق محدد، بما فيه التوقيعات والصلاحية والجهة المصدرة. يختار المستخدم الجذر، ولا يتحقق المعمل من ثقة نظام التشغيل أو اسم النطاق أو الإلغاء. تنفذ محاكاة الشبكات عمليات تشفير حقيقية محليًا مع تبسيط سجل المصافحة وتبادل الرسائل. لا تتصل المحاكاة بخادم بعيد. فحص النصوص والملفات محلي واستدلالي وقد يخطئ في الاتجاهين، ولا يُشغّل الشيفرة المدخلة.

## Loopback and outbound requests / الخادم والاتصالات

`algorithms.py` binds IPv4 loopback. Only listed static assets are served. JSON defaults to 8 MiB and binary requests to 64 MiB including the one-line JSON prefix and LF. Set `CIPHERLAB_JSON_LIMIT` and `CIPHERLAB_BINARY_LIMIT` in bytes before starting. The hard ceiling is 256 MiB per request. Missing, repeated or malformed lengths and transfer encoding are rejected. Oversized requests return 413 before body reads. CSP allows same-origin scripts and inline style attributes for dynamically positioned visualizations. HTTP response headers do not apply to direct file opening.

The optional live check requires local mode, matching Origin, explicit consent and authority to examine the site. The UI passes the public origin. `headers_check.py` requests only HEAD on HTTP port 80 or HTTPS port 443. It validates every DNS answer, rejects non-public and mapped addresses, pins the selected numeric endpoint, verifies HTTPS with the original hostname, repeats validation on redirects and rejects HTTPS downgrade. At most three redirects, two concurrent checks, 32 KiB of response headers and an eight-second overall wait are allowed. Slow DNS may retain a worker slot. Public redirects can reach other hosts. An outbound request exposes the client's network address and target hostname. See [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).

يرتبط الخادم بالجهاز المحلي فقط. يرفض الطلبات المفرطة قبل قراءة الجسم، ويقتصر السماح بالتنسيق المضمّن على خصائص العرض المتغيّرة. حدود الحجم لكل طلب وليست حدًا إجماليًا لذاكرة التطبيق. لا تنطبق ترويسات HTTP على فتح الملف مباشرة. لا يحتاج تحليل الرابط دون اتصال إلى إرسال أي شيء. يتطلب فحص الترويسات المباشر موافقة صريحة وتصريحًا بفحص الموقع. يفحص الخادم عناوين DNS كلها ويربط الاتصال بالعنوان الذي جرى التحقق منه، ويكرّر الفحص عند التحويل ويمنع الرجوع من HTTPS إلى HTTP. قد تكشف الطلبات عنوان الشبكة وقد تصل التحويلات إلى مواقع عامة أخرى.

## Vector provenance / مصادر نتائج الاختبار

- **S-DES** · [Stallings Appendix G, pp. G-5 and G-7](https://lms.devry.edu/lms/CourseExport/files/11590649-1b89-453d-8a3a-06f96de12410/Appendix_G_Simplified_DES_stallings.pdf) gives `1010000010 → 10100100, 01000011`. [SIIT exercise 8.1](https://sandilands.info/crypto/DataEncryptionStandard) independently gives `01110010 → 01110111`. مصدر المفتاحين هو الملحق، ومصدر النص المشفر هو التمرين المستقل.
- **DES / 3DES** · `tests/test_core.py` checks the supplied DES vector and block 1 on [NIST TDES ECB pages 1 and 3](https://csrc.nist.gov/CSRC/media/Projects/Cryptographic-Standards-and-Guidelines/documents/examples/TDES_ECB.pdf). يستخدم الاختبار مفتاحين وثلاثة مفاتيح وحالة تساوي المفاتيح.
- **AES** · The same file checks the first two unpadded blocks in SP 800-38A Appendix F. `tests/core.cjs` exercises the AES-192 fallback. يقارن الاختبار النتائج بالكتل المرجعية دون حشو.
- **Digests and MAC** · `tests/digests.cjs` uses Node/OpenSSL as an independent implementation. `digests.js` includes fixed vectors including [RFC 4231 §4.2](https://www.rfc-editor.org/rfc/rfc4231#section-4.2). تشمل المراجع [MD5](https://www.rfc-editor.org/rfc/rfc1321)، [SHA-1/2](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)، [SHA-3](https://csrc.nist.gov/pubs/fips/202/final)، [BLAKE2](https://www.rfc-editor.org/rfc/rfc7693)، [RIPEMD-160](https://homes.esat.kuleuven.be/~bosselae/ripemd160.html) و[HMAC](https://www.rfc-editor.org/rfc/rfc2104).
