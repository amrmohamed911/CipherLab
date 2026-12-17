# CipherLab V3

**Explore cryptography one operation at a time.** Encrypt a message, follow the round values, then change one input bit. Compare the two outputs, sign a message or recover a hidden file from a PNG. CipherLab is a bilingual teaching project for Computer Security and Cryptography.

**مختبر تفاعلي للتشفير وأمن المعلومات.** جرّب تشفير رسالة وفكها وتتبع كل جولة. غيّر بتًا واحدًا وقارن النتيجة، وقّع رسالة وتحقق منها أو استعد ملفًا مخفيًا داخل صورة PNG. الواجهة تدعم العربية من اليمين إلى اليسار والإنجليزية والوضعين الفاتح والداكن.

[Technical notes · المرجع التقني](TECHNICAL.md) · [Test evidence · تقرير التحقق](ENGINEERING.md)

## Open offline / الفتح المباشر

Download the project ZIP, extract the entire folder and open **index.html** in a recent Chrome browser with Web Crypto, BigInt, Canvas and File APIs. Keep the adjacent files together. No server, account, CDN or installation is required for the offline labs. Switch language in the top bar. Search the sidebar for a lab or open Verification to run the registered checks.

فكّ ضغط المشروع كاملًا وافتح **index.html** مباشرةً في إصدار حديث من Chrome. احتفظ بالملفات معًا في نفس المجلد. المعامل الأساسية تعمل دون إنترنت ودون تثبيت بايثون. بدّل اللغة من الشريط العلوي، وابحث في القائمة أو افتح لوحة الاختبارات لتجربة النسخة على جهازك.

## Explore / دليل المعامل

| Section | What to try | التجربة |
| --- | --- | --- |
| 01 · Classical | Caesar, Playfair, Hill 2×2 and 3×3, Vigenère, Affine, Rail Fence | تتبع الحروف والمصفوفات والحشو ومسار التعرج |
| 02 · Symmetric | S-DES, DES and two- or three-key 3DES in ECB/CBC. AES-128/192/256 blocks, ECB, CBC, CTR, CFB, OFB, GCM with AAD | افحص مفاتيح الجولات وغيّر وضع التشغيل وجرّب رفض وسم غير صحيح |
| 03 · Public keys | Small RSA examples, RSA-OAEP 1024/2048/3072/4096 and Diffie–Hellman | احسب المفاتيح وطول الرسالة الأقصى وقارن السرّين المشتقّين |
| 04 · Digests and MACs | MD5, SHA-1, SHA-2 and SHA-3 at 224/256/384/512, BLAKE2b-512, BLAKE2s-256, RIPEMD-160, HMAC-SHA-256/384/512 | احسب بصمات نص أو ملف معًا وقارنها بقيمة متوقعة أو تحقّق من رمز مصادقة |
| 05 · Signatures and PKI | RSA-PSS, PKCS #1 v1.5, ECDSA P-256, educational RSA signing, X.509 issuance and PEM/DER inspection | أصدر شهادة وغيّر تاريخ التحقق أو محتوى الرسالة |
| 06 · Protocols | Local TLS 1.2/1.3 and SSH simulations, OpenSSH public keys and fingerprints, HTTP vs HTTPS | تتبع مصافحة محلية وشاهد الفرق بين النص الصريح والبيانات المحمية |
| 07 · Steganography | RGB LSB, optional AES-GCM, bit planes, difference maps, statistics | أخفِ رسالة أو ملفًا صغيرًا واستعده بعد حفظ الصورة بصيغة PNG |
| 08 · Files and images | Encrypted archives, digest verification, ECB/CBC pixel comparison, saved experiments | تحقّق من تطابق الملف واستعد تجربة الصورة المحمية بكلمة مرور |
| 09 · Input inspection | Review code and configuration, mask potential secrets, clean trackers, compare file signatures | افحص المدخلات محليًا وراجع التحذيرات وأزل معاملات التتبع |
| 10 · Experiments | Replay, benchmark medians, one-bit avalanche and round differences | اختر بتًا وشاهد نسبة التغيّر وقارن زمن التنفيذ على نفس الجهاز |
| 11 · Learning | Seven foundation chapters, worked examples, field guide and knowledge checks | راجع الأمثلة والأسئلة ثم انتقل إلى التجربة |
| 12 · Verification | Rerunnable checks with timings, errors and JSON export | شغّل الاختبارات وراجع النتائج الفعلية ونزّل التقرير |

## Example / مثال

In Caesar, shift `HELLO` by 3 to get `KHOOR`. Decrypt with the same shift. In AES-GCM, encrypt the same text twice under one key. The generated IVs should differ. Alter one ciphertext byte and check that authentication fails.

في قيصر، أزِح حروف `HELLO` بمقدار 3 فتحصل على `KHOOR`. فك التشفير بنفس الإزاحة. بعد ذلك شفّر نفس الرسالة مرتين بمفتاح واحد في AES-GCM وقارن متجهي التهيئة. غيّر بايتًا واختبر فشل المصادقة.

## Optional Python mode / وضع بايثون الاختياري

The shared teaching algorithms live in [algorithms.py](algorithms.py). [build_browser.py](build_browser.py) translates those functions into the marked section of [algorithms.js](algorithms.js). The surrounding code integrates Web Crypto and the loopback client. Browser-only labs remain in the browser. [hashes.js](hashes.js) bundles the required parts of @noble/hashes 2.5.0 with its MIT notice.

الخوارزميات التعليمية المشتركة مصدرها بايثون. يُولّد ملف البناء الجزء المميز داخل نسخة المتصفح، لذلك لا تعدّل الجزء المولّد يدويًا. عند اختيار الخادم تُرسل عمليات المعامل المشتركة ومدخلاتها إلى جهازك عبر العنوان المحلي فقط. باقي المعامل تعمل داخل المتصفح.

Use Python 3.12 and install the tested dependency for local mode. Run from the project folder. The server opens a browser at `http://127.0.0.1:8000` or an available local port. Stop it with Ctrl+C.

لو اخترت وضع بايثون استخدم إصدار 3.12 ونفّذ الأوامر التالية من مجلد المشروع. يفتح الخادم المتصفح تلقائيًا ويختار منفذًا آخر إذا كان 8000 مشغولًا. لإيقافه اضغط Ctrl+C.

```sh
python -m pip install cryptography==50.0.2
python algorithms.py
```

## Build and verify / البناء والتحقق

Only regenerate after editing shared Python functions. The drift check is read-only. For the complete suite use Node.js 24 with npm, Playwright, Google Chrome and Python with the dependency above. Install OpenSSH's `ssh-keygen` to cross-check fingerprints. Initial dependency installation needs network access.

بعد تعديل مصدر بايثون أعد توليد نسخة المتصفح. أمر التحقق من التطابق لا يغير الملفات. للاختبارات الكاملة ثبّت Node.js 24 وChrome وحزمة بايثون السابقة. أضف `ssh-keygen` لمقارنة بصمات SSH. تثبيت الاعتماديات لأول مرة يحتاج اتصالًا بالإنترنت.

```sh
python build_browser.py
python build_browser.py --check
npm install --no-save --no-package-lock playwright@1.62.1
python -B tests/verify.py
```

To run subsets separately / لتشغيل أجزاء محددة

```sh
python -B -m unittest discover -s tests -v
node tests/digests.cjs
node tests/browser.cjs
```

## Limits and safety / الحدود والأمان

- Educational use only. Classical ciphers, S-DES, DES, 3DES, ECB, MD5, SHA-1, small RSA and unauthenticated DH are unsuitable for protecting new data. The TLS and SSH flows are local demonstrations. X.509 checks use a limited two-certificate profile.
- `.clab` v1 keeps its 37-byte authenticated header, PBKDF2-HMAC-SHA-256 with 600,000 iterations and AES-256-GCM. `.clim` preserves the processed RGBA buffers and the session key inside an authenticated encrypted envelope. CLSB v1 uses lossless PNG. JPEG conversion can destroy the embedded data.
- The original file, hashing and integrity workspaces cap input at 62 MiB, with 63 MiB for archive recovery. Multi-hash accepts 64 MiB and file inspection accepts 8 MiB. Lab controls enforce smaller limits where appropriate. Processing uses memory. Keep passwords and exported keys safe.
- Inspections are local heuristics with false positives and false negatives. A matching hash does not establish safety. No antivirus or reputation service is used. Only the optional live header check contacts a public site after explicit approval in Python mode. Use it only on authorized sites. Browser storage retains display preferences.
- المشروع للتعلّم. الخوارزميات القديمة والمفاتيح الصغيرة وتبادل المفاتيح دون مصادقة غير مناسبة لحماية بيانات جديدة. عروض الشبكة محلية وفحص الشهادات محدود بسلسلة من شهادتين.
- تظل صيغة CLAB v1 متوافقة مع الملفات السابقة، وتحمي حزمة CLIM بيانات البكسلات المعالجة ومفتاح التجربة. استخدم PNG للإخفاء لأن التحويل إلى JPEG قد يتلف الرسالة. احفظ كلمة المرور والمفاتيح في مكان آمن.
- حد الملفات في المعامل الأصلية 62 ميجابايت و63 للاستعادة و64 للتجزئة المتعددة و8 لفحص الملفات، بوحدات MiB. الفحص مؤشرات محلية قد تصيب أو تخطئ، وتطابق البصمة لا يضمن خلو الملف من البرمجيات الضارة. الاتصال الخارجي الاختياري لفحص الترويسات متاح بعد موافقة صريحة في وضع بايثون، للمواقع المصرّح بفحصها فقط. يحفظ المتصفح تفضيلات العرض.

