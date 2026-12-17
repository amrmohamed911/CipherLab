# CipherLab V3 · Engineering report / تقرير التحقق الهندسي

## A. Executive summary / الملخص

The original seven-file site was extended in place. The generated teaching engine, bilingual interface, original routes and CLAB v1 format were retained. The expanded suite exercises both direct offline use and local Python service mode. This is an educational release with bounded inputs and demonstrable security limitations.

توسّع المشروع مع الحفاظ على المسارات الأصلية وملفات CLAB v1 وتوليد خوارزميات المتصفح من بايثون. اختُبرت النسخة المباشرة دون شبكة ونسخة خادم بايثون. النتائج تخص الاختبارات المنفذة ولا تعني اعتمادًا أمنيًا أو ضمانًا لخلو التطبيق من الأخطاء.

**Phase 0 / الفحص الأولي** — The initial working folder had no Git metadata. All seven files matched the earlier distribution ZIP. After network access became available, a clean clone of [main at a5f61e0](https://github.com/amrmohamed911/CipherLab/commit/a5f61e0edb27abccc361241776aba706a88b8a08) matched all seven inputs after newline normalization. A separate local branch `cipherlab-v3` was prepared. Recovery snapshots were retained outside the distribution after baseline, hardening and laboratory integration.

**Baseline / نتائج البداية** — The original in-page suite returned 26/26. The separate development harness recorded 253 operations, 19 expected errors, 2,716 trace frames and zero mismatches. Direct launch, workspace exercises, interop and display checks passed. One historical harness assertion failed before editing. It expected no loopback GCM or OAEP calls even in explicit Python mode. The application intentionally uses the local engine in that mode. The replacement suite checks both modes independently. Another historical expectation, preserving embedded newlines in output names, was superseded by deliberate filename sanitization.

قبل التعديل تطابقت الملفات السبعة مع الأرشيف ثم مع المستودع. نجحت اختبارات الواجهة الأساسية، وفشل افتراض قديم عن مكان تنفيذ العمليات عند اختيار بايثون. يفصل التحقق الجديد بين الفتح المباشر والخادم المحلي. أُخذت نسخ رجوع مستقلة قبل التوسع.

## B. Repository changes / الملفات والتغييرات

M = modified / معدّل · A = added / مضاف. Line counts use a text diff against the checkpoint and ignore newline conventions. Generated and bundled lines are included.

| Path / الملف | Type | Approx. lines / الأسطر | Purpose / السبب |
| --- | --- | --- | --- |
| ENGINEERING.md | A | +267 / −0 | Verification ledger / سجل التحقق |
| README.md | M | +66 / −42 | Bilingual project and verification guide / دليل المشروع |
| TECHNICAL.md | A | +78 / −0 | Formats, standards and limits / المواصفات والصيغ |
| algorithms.js | M | +112 / −44 | Regenerated core, Web Crypto and archive guards / نسخة مولدة وحماية الملفات |
| algorithms.py | M | +403 / −59 | Shared ciphers, RSA defaults, body limits, filenames and headers / الحساب وحدود الطلبات والحماية |
| build_browser.py | M | +10 / −1 | Reproducible drift check / كشف اختلاف النسخة المولّدة |
| core.js | A | +360 / −0 | Classical and block modes with aligned trace / الشفرات وأوضاع الكتل |
| digests.js | A | +132 / −0 | Digest comparison, HMAC and checks / مقارنة البصمات والمصادقة |
| forensics.js | A | +619 / −0 | Input routing, private static review, URLs and files / فحص محلي وتوجيه المدخلات |
| hashes.js | A | +3281 / −0 | Local MIT bundle for non-native algorithms / مكتبة محلية للخوارزميات الإضافية |
| headers_check.py | A | +152 / −0 | Bounded consent-based header inspection / فحص اختياري محدود |
| identity.js | A | +655 / −0 | Keys, signatures and certificate model / المفاتيح والتوقيعات والشهادات |
| index.html | M | +10 / −0 | Local modules and lab search / تحميل محلي وبحث |
| lab.js | A | +168 / −0 | Registration, player, tests, quizzes and image envelope / المشغل والأسئلة وحزمة الصور |
| measure.js | A | +296 / −0 | Benchmark medians and bit differences / قياس الزمن وتغيّر البتات |
| protocols.js | A | +329 / −0 | TLS, SSH and HTTP demonstrations / محاكاة البروتوكولات |
| script.js | M | +155 / −15 | Routes, legacy guidance, keyboard controls and image reload / التنقل واستعادة التجربة |
| stego.js | A | +527 / −0 | PNG embedding, extraction and pixel indicators / إخفاء واستخراج وتحليل |
| style.css | M | +42 / −0 | Responsive local controls and RTL layouts / واجهة متجاوبة |
| tests/browser.cjs | A | +126 / −0 | Chrome startup, navigation and archive regression / التصفح والأرشيف |
| tests/core.cjs | A | +155 / −0 | Node parity bridge and browser modes / مقارنة التنفيذ وأوضاع التشفير |
| tests/digests.cjs | A | +34 / −0 | Independent OpenSSL comparisons / مرجع مستقل للبصمات |
| tests/forensics.cjs | A | +171 / −0 | PNG, redaction, routing, downloads / الصور والفحص والتنزيل |
| tests/identity.cjs | A | +91 / −0 | Rendered identity and protocol flows / الشهادات والبروتوكولات |
| tests/modes.cjs | A | +126 / −0 | Independent timing, AES and avalanche checks / القياسات والتحقق من النتائج |
| tests/test_core.py | A | +136 / −0 | Known answers and matching errors / المتجهات وتطابق الأخطاء |
| tests/test_headers.py | A | +73 / −0 | DNS, redirect and timeout boundaries / ضوابط الشبكة |
| tests/test_identity.py | A | +115 / −0 | Cross-runtime signatures, certificates and OAEP / توافق التوقيع والشهادة |
| tests/test_security.py | A | +109 / −0 | Request framing, CLAB and filenames / الطلبات والأسماء والتوافق |
| tests/verify.py | A | +44 / −0 | One repeatable suite / تشغيل الاختبارات كاملة |

## C. Traceability / مصفوفة التحقق

Each PASS below applies to the named checks. Untested boundaries have separate entries. Repeated browser checks exercise the same registered tests twice. Their totals are not additive.

كل نتيجة تخص نطاق التحقق المذكور في صفها. الاختبارات المعادة في الوضعين هي نفس الحالات ولا تُجمع كاختبارات مستقلة.

| Requirement / المتطلب | Status | Implementation / التنفيذ | Verification and scope / التحقق |
| --- | --- | --- | --- |
| 0–1, 12 · Baseline and preservation | PASS | Original assets, build script, checkpoints | Seven normalized files equal to original main. Build drift check and original 26 checks |
| 2, 3.5 · AES, arithmetic and comparisons | PASS | algorithms.py and algorithms.js | FIPS block examples, forced AES-192 fallback, associated data rejection, RSA modular arithmetic and image tests |
| 2.3–5 · Legacy classifications and references | PASS | script.js, core.js, digests.js, identity.js, TECHNICAL.md | Guiding notices reviewed on relevant pages. See G for reference limitations |
| 3.1–2 · Size bounds, server headers | PASS | CipherLabHandler, LocalServer | test_security.py checks HTTP 400/411/413, duplicate or invalid lengths, early rejection, interrupted bodies, valid requests, 200 and 404 headers. Browser CSP check |
| 3.3–4 · Names, CLAB v1 | PASS | safe_name / safeName, authenticated metadata | Python → Node → Python, traversal and reserved names, wrong password, header and tag changes, 10 MiB Python recovery, browser downloads |
| 4A · Caesar, Playfair, Hill | PASS | Generated engine, original workspaces | Signed shift, fillers, three rules, matrix sizes and invalid keys |
| 4A · Vigenère, Affine, Rail Fence | PASS | Generated engine, core.js | Classical reference outputs, parity and browser round trips |
| 4B · S-DES | PASS | Two-round trace | Stallings key schedule, independent SIIT ciphertext, all 256 byte messages for a fixed key |
| 4B · DES, 2-/3-key TDEA | PASS | ECB/CBC, EDE, selected-block traces | DES standard example, weak/semi-weak cases, NIST EDE examples and equivalent keys |
| 4B · AES-128/192/256 | PASS | Block, ECB, CBC, CTR, CFB, OFB, GCM | test_core.py, core.cjs and modes.cjs check modes, IVs, padding, fresh nonces, AAD and tampering |
| 4C · RSA, OAEP, DH | PASS | algorithms.py, identity.js | Textbook round trips and invalid parameters, OAEP 1024/2048/3072/4096 limits and errors, shared secret equality |
| 4D · 13 hashes | PASS | digests.js, hashes.js, Web Crypto | 169 matches against OpenSSL, including empty and abc for all sizes. SHA-3 uses FIPS padding |
| 4D · HMAC, comparison and verification | PASS | SHA-256/384/512 | RFC 4231 case 1, wrong key, tampered input, browser text and file checks |
| 4E · Signatures | PASS | RSA-PSS, PKCS #1 v1.5, ECDSA, small RSA | test_identity.py and browser tamper cases |
| 4E · PKI, DER and dates | PASS | Two-certificate teaching profile | Cross-parsing with Python, invalid issuer, signature, subject changes, dates and unsupported critical extension |
| 5.1–2 · TLS | PASS | Local 1.2/1.3 transcript demos | Local ECDHE, derived keys, Finished and protected application messages. No external TLS session is established by these demos |
| 5.3–5 · SSH, HTTP and HTTPS | PASS | protocols.js | Three OpenSSH public-key fingerprints checked with ssh-keygen. Fabricated HTTP data and local encryption |
| 6 · Steganography and analysis | PASS | stego.js | PNG re-import, exact text and binary recovery, wrong password, overflow, invalid carrier, planes and differences |
| 7.1–3 · Routing, secrets, source | PASS | forensics.js | Thirteen combined inspector/stego checks plus UI fixtures for line numbers, redaction, benign text, protected downloads and transfer |
| 7.4, 7.6 · URLs and file inspection | PASS | Offline URL parser and static analysis | Tracker removal, misleading executable signatures, multi-hash and report export |
| 7.5 · Request boundaries | PASS | headers_check.py | Controlled resolver/transport tests for private addresses, mixed answers, redirect to loopback, pinning, size, redirects and deadline. Consent required |
| 7.5 · Live public HTTPS response | NOT TESTED | Optional, explicitly authorized origin only | No external inspection target was supplied. Controlled transport tests do not verify public connectivity or real-site certificate presentation |
| 8.1 · Actual trace controls | PASS | script.js and lab.js | Original and new players, step/reset, block selection and measured outputs. See G for opaque native operations |
| 8.2–3 · Timing and avalanche | PASS | measure.js | 21 measurements, exported medians and single-bit reports compared independently for AES and SHA3-256 |
| 8.4 · Image package | PASS | lab.js and script.js | RGBA byte check on nonaligned dimensions, reload after browser refresh, rejection of changed archive and wrong password |
| 9–11 · Navigation, language, privacy | PASS | 12 groups, 35 routes, local assets | Chrome EN/AR, light/dark, 1366/768/360 px, search, skip link, Escape, reduced motion. No reported overflow, unexpected browser requests or console errors in the suite |
| 10 · Learning and checks | PASS | Worked lessons, quiz disclosures, runtime dashboard | Browser renders both learning routes and executes registered tests including real errors/timings |
| 9–10 · Exhaustive review | NOT TESTED | All tooltip/error translations, all quiz answers and assistive technologies | Route traversal does not enumerate all error states or replace manual linguistic and screen reader review |
| 13–15 · Automated checks | PASS | tests/verify.py | Raw run below. Includes independent Node and Python implementations. No generalized throughput or constant-time claim |
| 16–19 · Documentation and delivery | PASS | README, technical notes and report | Source inventory, build, startup, test commands and limitations recorded |

## D. Evidence / سجل الاختبارات

The build command was `python -B build_browser.py` followed by `python -B build_browser.py --check`. The latter recomputes the marked section. The following is output from `python -B tests/verify.py` with the absolute path to the Python executable shortened to `python`. Browser scripts ran first against the local files, then against the loopback server. During integration a keyboard check exposed focus moving past the skip link at startup. The fix preserves initial tab order and the rerun passed. The origin-only restriction and final navigation edits were also covered by targeted reruns.

نُفذ البناء ثم اختُبر تطابق القسم المولّد. السجل التالي هو ناتج الاختبار المجمع بعد اختصار مسار بايثون. كُشفت مشكلة في انتقال التركيز عند بدء الصفحة وأُصلحت ثم أُعيد الاختبار. شملت المراجعة اللاحقة حدود عنوان الفحص ودليل التنقل.

```text
> python -B build_browser.py --check
Generated section matches algorithms.py

> python -B -m unittest discover -s tests -v
test_aes_modes (test_core.Core.test_aes_modes) ... ok
test_classical (test_core.Core.test_classical) ... ok
test_des_and_tdea (test_core.Core.test_des_and_tdea) ... ok
test_generated_parity (test_core.Core.test_generated_parity) ... ok
test_sdes (test_core.Core.test_sdes) ... ok
test_all_answers_and_pinning (test_headers.Headers.test_all_answers_and_pinning) ... ok
test_blocked_before_connect (test_headers.Headers.test_blocked_before_connect) ... ok
test_deadline (test_headers.Headers.test_deadline) ... ok
test_redirects_limits (test_headers.Headers.test_redirects_limits) ... ok
test_oaep (test_identity.WebCryptoInterop.test_oaep) ... ok
test_signature_encoding (test_identity.WebCryptoInterop.test_signature_encoding) ... ok
test_x509_both_directions (test_identity.WebCryptoInterop.test_x509_both_directions) ... ok
test_interop (test_security.Files.test_interop) ... ok
test_large (test_security.Files.test_large) ... ok
test_names (test_security.Files.test_names) ... ok
test_framing_and_early_rejection (test_security.Loopback.test_framing_and_early_rejection) ... ok
test_headers (test_security.Loopback.test_headers) ... ok

----------------------------------------------------------------------
Ran 17 tests in 12.178s

OK

> node tests/digests.cjs
169 independent digest comparisons with Node OpenSSL
PASS CLIM · RGBA / ECB + CBC / CLAB v1
PASS HMAC · RFC 4231 §4.2 · SHA-256/384/512
PASS MD5 · RFC 1321 / SHA3-256 · abc
Legacy engine 26 PASS

Browser / file:// offline

> node tests/browser.cjs
PASS keyboard, multi-hash, HMAC, trace, file, image reload, wrong password
Dashboard PASS 73 · FAIL 0 · NOT TESTED 0
Routes dashboard, caesar, playfair, hill, vigenere, affine, rail, des, aes, sdes, modes, rsa, oaep, dh, hashing, multihash, signatures, pki, tls, https, ssh, stego, file, image, integrity, inspect, url, filescan, comparison, avalanche, bench, bits, learn, guide, checks
Layout 1366 70 visits
Layout 768 70 visits
Layout 360 70 visits
Overflow [] Browser errors [] Unexpected requests []

> node tests/core.cjs
PASS en 4 new ciphers, 30 mode/key variants, wrong AAD, 21 benchmark rows and 21 bit comparisons, layout
PASS ar 4 new ciphers, 30 mode/key variants, wrong AAD, 21 benchmark rows and 21 bit comparisons, layout
Issues []

> node tests/identity.cjs
Browser 159.0.8154.58 file:///C:/Users/computer%20shopping/Documents/Codex/2026-12-15/computer-security-and-cryptography-15-website/outputs/CipherLab/index.html
Check oaep
Check dh
Check signatures
Check pki
Check tls
Check ssh
ssh-rsa verified with ssh-keygen
ecdsa-sha2-nistp256 verified with ssh-keygen
ssh-ed25519 verified with ssh-keygen
Check https
en PASS
Check oaep
Check dh
Check signatures
Check pki
Check tls
Check ssh
ssh-rsa verified with ssh-keygen
ecdsa-sha2-nistp256 verified with ssh-keygen
ssh-ed25519 verified with ssh-keygen
Check https
ar PASS
Browser errors []

> node tests/forensics.cjs
Registered checks PASS 13
PNG encrypted text, authentication failure, binary download and trace PASS
Redaction, CLAB recovery, text and file routing PASS
Tracker cleanup, explicit network opt-in and file report PASS
Mobile RTL / LTR, theme and browser errors PASS

> node tests/modes.cjs
PASS AES export, key/IV/trace rejection, GCM nonce refresh and tag rejection
PASS exported benchmark medians and AES/SHA3 bit counts against OpenSSL

Browser / http://127.0.0.1:8000/

> node tests/browser.cjs
PASS keyboard, multi-hash, HMAC, trace, file, image reload, wrong password
Dashboard PASS 73 · FAIL 0 · NOT TESTED 0
Routes dashboard, caesar, playfair, hill, vigenere, affine, rail, des, aes, sdes, modes, rsa, oaep, dh, hashing, multihash, signatures, pki, tls, https, ssh, stego, file, image, integrity, inspect, url, filescan, comparison, avalanche, bench, bits, learn, guide, checks
Layout 1366 70 visits
Layout 768 70 visits
Layout 360 70 visits
Overflow [] Browser errors [] Unexpected requests []

> node tests/core.cjs
PASS en 4 new ciphers, 30 mode/key variants, wrong AAD, 21 benchmark rows and 21 bit comparisons, layout
PASS ar 4 new ciphers, 30 mode/key variants, wrong AAD, 21 benchmark rows and 21 bit comparisons, layout
Issues []

> node tests/identity.cjs
Browser 159.0.8154.58 http://127.0.0.1:8000/
Check oaep
Check dh
Check signatures
Check pki
Check tls
Check ssh
ssh-rsa verified with ssh-keygen
ecdsa-sha2-nistp256 verified with ssh-keygen
ssh-ed25519 verified with ssh-keygen
Check https
en PASS
Check oaep
Check dh
Check signatures
Check pki
Check tls
Check ssh
ssh-rsa verified with ssh-keygen
ecdsa-sha2-nistp256 verified with ssh-keygen
ssh-ed25519 verified with ssh-keygen
Check https
ar PASS
Browser errors []

> node tests/forensics.cjs
Registered checks PASS 13
PNG encrypted text, authentication failure, binary download and trace PASS
Redaction, CLAB recovery, text and file routing PASS
Tracker cleanup, explicit network opt-in and file report PASS
Mobile RTL / LTR, theme and browser errors PASS

> node tests/modes.cjs
PASS AES export, key/IV/trace rejection, GCM nonce refresh and tag rejection
PASS exported benchmark medians and AES/SHA3 bit counts against OpenSSL

PASS
```

## E. Security assessment / تقييم الأمان

The old binary reader trusted a client-supplied length. Framing is now checked before bounded reads. The local service limits accepted media types and origins, returns no-store, nosniff, frame denial, permissions and referrer restrictions, and confines scripts and connections to self. Existing CSS custom properties for trace geometry require inline style attributes. The script policy has no inline or eval exception. Download basenames are filtered after authentication. The live checker restricts schemes, ports, response headers and redirects and connects only to a validated numeric address. See [technical details](TECHNICAL.md).

كان طول الطلب الثنائي يُستخدم دون حد مناسب. تُفحص الترويسات الآن قبل تخصيص الذاكرة وتُرفض الطلبات الكبيرة. تحمي السياسة تحميل الشيفرة وتسمح بخصائص عرض لازمة للرسوم. يُنقّى اسم الملف بعد المصادقة، ويُقيّد فحص الترويسات بالعناوين العامة مع إعادة التحقق عند التحويل. هذه الضوابط لا تثبت انعدام الثغرات.

## F. Runtime / بيئة التحقق

Windows, Python 3.12.14, cryptography 50.0.2, Node.js 24.18.0, Playwright 1.62.1, Chrome 159.0.8154.58 and Git 2.56.0. The tested Chrome sessions covered offline files and a Python server on IPv4 loopback. The release uses the local MIT-licensed hash bundle. No browser network access is required to load the direct version.

اختُبرت النسخة في Chrome على ويندوز من القرص ومن الخادم المحلي. لا تحتاج الصفحة المباشرة إلى تنزيل مكتبات من الشبكة.

## G. Remaining limits / حدود التحقق

- **NOT TESTED** — Edge closed on automated launch during baseline. Firefox, Safari and physical phones were outside the executed suite. Viewport changes simulate screen widths only.
- **NOT TESTED** — No authenticated original CSC312 handout was supplied. The S-DES reference is split between the textbook schedule and an independent worked ciphertext as documented. The suite uses OpenSSL as an independent digest oracle alongside fixed examples. It is not a NIST certification run.
- **NOT TESTED** — Exhaustive input sizes, sustained concurrent load, long-term nonce uniqueness, memory wiping and timing side channels. Fresh random IVs reduce reuse probability. JavaScript timing is not guaranteed. Some bounded computations still occupy the main thread.
- The two-certificate RSA profile has no general path builder, revocation service or platform trust store. Native APIs expose input and result values, not their hidden rounds. Standard protocol exchanges are illustrated with shortened local transcripts. ChaCha20-Poly1305 is discussed as a suite option. The protected message demo uses AES-GCM.
- The visual image lab processes resized RGBA, up to 1024 pixels per side. The original encoded file and its metadata require the file lab. LSB statistics and static patterns can be misleading. Use classroom samples, never production secrets.

لم تُختبر كل المتصفحات أو الأجهزة الفعلية أو الأحمال القصوى أو تسرب التوقيت. تعذّر تشغيل Edge آليًا. لم تتوفر مذكرة مقرر موثّقة لمطابقة جميع أمثلتها. لا تُعرض جولات داخلية لا توفرها واجهات المتصفح. محاكاة البروتوكولات محلية وفحص سلسلة الشهادات محدود. تحفظ حزمة الصور البكسلات المعالجة فقط. فحوص الملفات مؤشرات احتمالية وليست فحصًا لمكافحة الفيروسات.

## H. Delivery / التسليم

[Repository](https://github.com/amrmohamed911/CipherLab) · [README](README.md) · [Technical reference](TECHNICAL.md) · [Suite](tests/verify.py). Open `index.html` directly, or run `python algorithms.py` for the optional server. Build with `python build_browser.py` and check with `python -B tests/verify.py`. The inventory in B describes the prepared tree relative to the clean main snapshot. Publication and final working-tree comparison are verified separately against the resulting Git commit.

افتح الملف الرئيسي مباشرة أو شغّل خادم بايثون الاختياري. يوضح القسم ب الملفات التي تغيّرت عن النسخة الأساسية. تتم مطابقة المحتوى المنشور مع ملفات الاختبار بعد إتمام الرفع.
