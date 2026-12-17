// Offline review of user-supplied data. Never interpret source or render uploaded documents.
(() => {
  'use strict';
  const TEXT_LIMIT=256*1024, FILE_LIMIT=8*1024*1024, HIT_LIMIT=4096;
  const localize=(en,ar)=>typeof t==='function'?t(en,ar):en;
  const fail=(en,ar)=>{throw new Error(localize(en,ar));};
  function entropy(samples) {
    if(!samples.length) return 0;
    const bins=new Uint32Array(256);
    for(const byte of samples) bins[byte]++;
    let h=0;
    for(const n of bins) if(n) {
      const p=n/samples.length;
      h-=p*Math.log2(p);
    }
    return h;
  }
  function decode(value,format) {
    if(value.length>TEXT_LIMIT) fail('Keep input within 256 KiB.','أدخل بيانات في حدود 256 كيبي بايت.');
    let bytes;
    try {
      if(!['utf8','hex','base64'].includes(format)) throw new Error();
      if(format==='utf8' && /[\ud800-\udfff]/u.test(value)) throw new Error();
      bytes=format==='utf8'?CL.utf8(value):CL.decode(value,format);
    } catch { fail('Invalid text or encoding. Check the selected format.','النص أو الترميز غير صالح. تحقق من الصيغة المختارة.'); }
    if(bytes.length>TEXT_LIMIT) fail('Keep input within 256 KiB.','أدخل بيانات في حدود 256 كيبي بايت.');
    if(!bytes.length) fail('Paste input or select a file.','ألصق المدخلات أو اختر ملفًا.');
    return bytes;
  }
  function readText(bytes) {
    if(bytes.includes(0)) return null;
    try { return CL.text(bytes); } catch { return null; }
  }

  const tokens=[
    ['aws',/\bAKIA[A-Z0-9]{16}\b/g,'AKIA…'],
    ['github',/\b(?:ghp_[a-zA-Z0-9]{20,}|github_pat_[a-zA-Z0-9_]{20,})\b/g,'ghp_… / github_pat_…'],
    ['google',/\bAIza[\w-]{35,}/g,'AIza…'],
    ['slack',/\bxox[baprs]-[\w-]{10,}/g,'xox…-…'],
    ['jwt',/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g,'eyJ….….…']
  ];
  // Keep scans line-oriented and bound context in patterns with more than one marker.
  const patterns=[
    ['dom',/\b(?:innerHTML\s*(?:\+?=)|document\.write(?:ln)?\s*\()/gi,2,
      ['HTML injection','حقن HTML'],['Markup may include input. Prefer textContent or a vetted sanitizer.','قد يتضمن الترميز مدخلات غير موثوقة. استخدم textContent أو أداة تنقية موثوقة.']],
    ['eval',/\b(?:eval|new\s+Function)\s*\(/g,2,
      ['Dynamic execution','تنفيذ ديناميكي'],['Input could become code. Replace execution with explicit parsing.','قد تتحول المدخلات إلى شيفرة. استبدل التنفيذ بتحليل صريح للبيانات.']],
    ['sql',/\b(?:select|insert\s+into|update|delete\s+from)\b.{0,240}?(?:["'`]\s*\+|\$\{|%\s*\w|\+\s*\w)/gi,2,
      ['SQL concatenation','دمج استعلام SQL'],['Combining query text with values can change SQL syntax. Bind parameters.','دمج النص والقيم قد يغير بنية الاستعلام. استخدم المعاملات المربوطة.']],
    ['command',/\b(?:os\.system|(?:child_process\.)?exec(?:Sync)?|popen|system)\s*\(|\bshell\s*=\s*true\b/gi,2,
      ['Command execution','تشغيل أمر'],['Review external input at this call. Avoid the shell and allowlist arguments.','راجع مصدر المدخلات هنا. تجنب الصدفة واسمح بالوسائط المعروفة فقط.']],
    ['http',/\bhttp:\/\//gi,1,
      ['Plain HTTP','اتصال HTTP مكشوف'],['Traffic may be readable. Use HTTPS with certificate verification.','قد تُقرأ البيانات أثناء النقل. استخدم HTTPS مع التحقق من الشهادة.']],
    ['legacy',/\b(?:md5|sha-?1|(?:3|triple)?des|ecb)\b|aes[-_]ecb\b/gi,1,
      ['Legacy primitive or mode','خوارزمية أو وضع قديم'],['Review the purpose. For new protection use authenticated encryption or a modern digest.','راجع الغرض. استخدم تشفيرًا موثّقًا أو بصمة حديثة للحماية الجديدة.']],
    ['fixed',/\b(?:iv|nonce|salt)["']?\s*[:=]\s*(?:b?["'`]|\[|0x|[0-9]|new\s+Uint8Array\s*\(|Buffer\.(?:alloc|from)\s*\()/gi,2,
      ['Fixed IV, nonce or salt','متجه أو رقم أو ملح ثابت'],['Reuse can defeat protection. Follow the mode’s uniqueness and randomness requirements.','قد يضعف التكرار الحماية. التزم بمتطلبات التفرد والعشوائية للوضع المختار.']],
    ['random',/\bMath\.random\s*\(/g,1,
      ['Predictable randomness','عشوائية قابلة للتنبؤ'],['Check whether this affects a secret. Use crypto.getRandomValues for keys and nonces.','تحقق من صلته بالأسرار. استخدم crypto.getRandomValues للمفاتيح والأرقام الفريدة.']],
    ['validation',/\b(?:req(?:uest)?\.(?:body|query|params|args)|location\.(?:hash|search)|process\.argv)\b/gi,0,
      ['Input boundary','مدخلات تحتاج لمراجعة'],['Validation may happen elsewhere. Check types, size and allowed values before use.','قد يجري التحقق في موضع آخر. راجع النوع والحجم والقيم المسموحة قبل الاستخدام.']]
  ];

  function inspectText(source) {
    if(source.length>TEXT_LIMIT || CL.utf8(source).length>TEXT_LIMIT)
      fail('Source limit is 256 KiB.','حد الشيفرة 256 كيبي بايت.');
    const hits=[], spans=[], rows=source.match(/[^\r\n]*(?:\r\n|[\r\n]|$)/g);
    if(rows.length>20001) fail('Review at most 20,000 lines at once.','راجع حتى 20 ألف سطر في المرة الواحدة.');
    let offset=0, block=null;
    function add(record) {
      if(hits.length>=HIT_LIMIT)
        fail('Too many matches to redact safely. Review a smaller excerpt.','التطابقات كثيرة للتنقيح بأمان. راجع مقتطفًا أصغر.');
      hits.push(record);
    }
    function secret(kind,line,start,end,fragment) {
      spans.push([start,end]);
      add({kind,line,fragment,secret:true,risk:kind==='entropy'?0:2});
    }
    for(let index=0;index<rows.length;index++) {
      const line=index+1, raw=rows[index], text=raw.replace(/[\r\n]+$/,'');
      if(!text.trim()) {offset+=raw.length;continue;}
      const begin=text.search(/-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----/);
      if(!block && begin>=0) block={start:offset+begin,line};
      if(block) {
        const end=/-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----/.exec(text);
        if(end && offset+end.index>=block.start) {
          secret('pem',block.line,block.start,offset+end.index+end[0].length,'PEM · PRIVATE KEY');
          block=null;
        }
      }
      for(const [kind,re,mask] of tokens) for(const match of text.matchAll(re))
        secret(kind,line,offset+match.index,offset+match.index+match[0].length,mask);
      for(const m of text.matchAll(/\b(api[_-]?key|password|secret)["']?[ \t]*[:=][ \t]*("(?:\\.|[^"\\])*(?:"|\\?$)|'(?:\\.|[^'\\])*(?:'|\\?$)|[^\s,;&]+)/gi)) {
        const key=m[1].toLowerCase(), value=m[2], pos=offset+m.index+m[0].length-value.length;
        if(!['""',"''",'[REDACTED]'].includes(value))
          secret('assignment',line,pos,pos+value.length,key+'=…');
      }
      for(const token of text.matchAll(/[A-Za-z0-9_+\/=-]{24,}/g)) {
        const h=entropy(CL.utf8(token[0]));
        if(h>=4.1) secret('entropy',line,offset+token.index,offset+token.index+token[0].length,
          'H ≈ '+h.toFixed(2)+' bit/B');
      }
      for(const [kind,re,risk,title,detail] of patterns) for(const m of text.matchAll(re))
        add({kind,line,risk,title,detail,start:offset+m.index,end:offset+m.index+m[0].length});
      offset+=raw.length;
    }
    if(block) secret('pem',block.line,block.start,source.length,'PEM · PRIVATE KEY');
    // Merge overlapping matches before redaction. Fragments that intersect any secret stay hidden.
    spans.sort((a,b)=>a[0]-b[0]);
    const merged=[];
    for(const span of spans) {
      const previous=merged.at(-1);
      if(previous && previous[1]>=span[0]) previous[1]=Math.max(previous[1],span[1]);
      else merged.push(span);
    }
    let cursor=0, redacted='';
    for(const [from,to] of merged) {
      redacted+=source.slice(cursor,from)+'[REDACTED]';
      cursor=to;
    }
    redacted+=source.slice(cursor);
    for(const hit of hits) if(!hit.secret) {
      hit.fragment=merged.some(([i,j])=>hit.start<j&&hit.end>i) ? '[REDACTED]' :
        source.slice(hit.start,Math.min(hit.end,hit.start+96));
    }
    hits.sort((a,b)=>a.line-b.line);
    return {hits,redacted,secrets:merged.length};
  }
  function findings(result) {
    const {hits,secrets}=result;
    const names={aws:'AWS',github:'GitHub',google:'Google',slack:'Slack',jwt:'JWT',pem:'PEM',
      assignment:t('Hardcoded value','قيمة مضمنة'),entropy:t('High entropy','إنتروبيا مرتفعة')};
    const levels=[t('Low','منخفضة'),t('Medium','متوسطة'),t('High','عالية')];
    return `<div class="row"><h3>${t('Review matches','مراجعة التطابقات')} · ${hits.length}</h3>
      <span>${t('Sensitive spans','مقاطع حساسة')} · ${secrets}</span></div>
      <p class="muted">${t('Rules cannot follow data flow or prove a vulnerability. Matches can overlap. Only the first 150 are shown. Redaction covers all detected spans. Check for omissions before sharing.',
        'لا تتتبّع القواعد تدفق البيانات ولا تثبت وجود ثغرة. قد تتداخل النتائج. تظهر أول 150 نتيجة ويشمل التنقيح كل المقاطع المكتشفة. راجع ما قد يفوت الأداة قبل المشاركة.')}</p>
      ${hits.slice(0,150).map(hit=>{
        const certainty=hit.kind==='entropy'||hit.kind==='validation'?0:hit.secret&&hit.kind!=='assignment'?2:1;
        const detail=hit.kind==='entropy'?t('Random-looking data may be a harmless ID. Verify its purpose before disclosing it.',
          'قد تكون البيانات العشوائية معرّفًا عاديًا. تحقق من الغرض قبل مشاركتها.'):
          hit.secret?t('Revoke and replace exposed credentials. Move secrets into a secure store.',
            'ألغِ بيانات الاعتماد المكشوفة واستبدلها وانقل الأسرار إلى مخزن آمن.'):t(...hit.detail);
        return `<article class="panel stack"><div class="row">
          <strong>${t('Line','السطر')} ${hit.line} · ${hit.secret?names[hit.kind]:t(...hit.title)}</strong>
          <span>${t('Severity','الخطورة')} ${levels[hit.risk]}</span>
          <span class="muted">${t('Confidence','الثقة')} ${levels[certainty]}</span></div>
          <code class="v3-output">${esc(hit.fragment)}</code><p>${detail}</p></article>`;
      }).join('')}`;
  }

  function parseURL(raw) {
    const t=localize;
    if(raw.length>8192 || /[\s\\\x00-\x1f\x7f]/.test(raw) || !/^https?:\/\/[^/]/i.test(raw))
      fail('Enter one HTTP or HTTPS URL, up to 8192 characters, without spaces.','أدخل رابط HTTP أو HTTPS واحدًا بطول حتى 8192 حرفًا ومن دون مسافات.');
    let url;
    try { url=new URL(raw); } catch { fail('Invalid URL.','رابط غير صالح.'); }
    const host=url.hostname, labels=host.split('.'), warnings=[];
    if(!host) fail('Missing hostname.','اسم المضيف مفقود.');
    if(url.protocol==='http:') warnings.push(t('HTTP leaves data readable in transit.','لا يُخفي HTTP بيانات النقل.'));
    if(host.startsWith('[')||/^\d+(\.\d+){3}$/.test(host)) warnings.push(t('Numeric host address','عنوان مضيف رقمي'));
    if(url.username||url.password||/^[^/]+\/\/[^/?#]*@/.test(raw)) warnings.push(t('User information before @ can obscure the host.','قد تخفي البيانات السابقة لعلامة @ اسم المضيف الحقيقي.'));
    if(labels.length>5) warnings.push(t('Many nested subdomains','تفرّع كبير للنطاقات'));
    if(/\.(?:zip|mov|top|click)\.?$/i.test(host)) warnings.push(t('Suffix warrants a second look. Confirm the intended domain.','تحقق من اللاحقة ومن أن النطاق هو المقصود.'));
    if(labels.some(s=>s.startsWith('xn--'))) warnings.push(t('Punycode hostname. Check spelling.','اسم نطاق بترميز Punycode. راجع التهجئة.'));
    if(url.port) warnings.push(t('Non-default port','منفذ غير افتراضي'));
    if(/%(?:25|2f|3a|40|5c|00|0[ad])|%(?![0-9a-f]{2})/i.test(raw))
      warnings.push(t('Unusual or nested percent encoding','ترميز مئوي غير معتاد أو متداخل'));
    // Keep the exact escaping, order, fragments and repeated values of all other parameters.
    const tracked=[], before=raw.split('#',1)[0], index=before.indexOf('?');
    let clean=raw, kept=[];
    if(index!==-1) {
      for(const entry of before.slice(index+1).split('&')) {
        const key=new URLSearchParams(entry).keys().next().value||'';
        if(/^(?:utm_.*|fbclid|gclid|msclkid|_ga)$/i.test(key)) tracked.push(key);
        else kept.push(entry);
      }
      if(tracked.length) clean=before.slice(0,index)+(kept.length?'?'+kept.join('&'):'')+raw.slice(before.length);
    }
    const canSend=!url.username&&!url.password&&!url.port&&!inspectText(host).secrets;
    return {url,clean,tracked,warnings,canSend};
  }
  function field(key,value) {
    return `<div class="field"><span class="muted">${esc(key)}</span><bdi dir="ltr" class="v3-output">${esc(value)}</bdi></div>`;
  }
  function feedback(host) {
    let job=0;
    const $=id=>host.querySelector('#review-'+id);
    const clear=()=>{
      job++;
      $('error').textContent=$('status').textContent='';
      $('output').replaceChildren();
    };
    async function perform(action,clearResults=true) {
      if(clearResults) clear();
      const id=++job;
      $('error').textContent='';
      $('status').textContent=t('Working…','جارٍ العمل…');
      try {
        const commit=await action();
        if(job===id && host.isConnected) {
          $('status').textContent='';
          commit();
        }
      } catch(error) {
        if(job===id && host.isConnected) {
          $('status').textContent='';
          $('error').textContent=error?.constructor===Error?error.message:
            t('Could not process this input. Check its type and size.','تعذرت معالجة المدخلات. راجع نوعها وحجمها.');
        }
      }
    }
    return {$,clear,perform};
  }
  const messages=()=>`<div class="v3-error" id="review-error" role="alert"></div>
    <div role="status" id="review-status"></div><div id="review-output" class="stack"></div>`;
  function urlLab(host) {
    host.innerHTML=`<section class="panel stack">
      <label class="field">${t('Website address','عنوان الموقع')}<input id="review-url" dir="ltr" type="url" autocomplete="off" spellcheck="false"
        maxlength="8192" value="https://example.org/learn?utm_source=demo&amp;chapter=2#exercise"></label>
      <div class="row">
        <button id="review-parse" class="btn primary">${t('Inspect offline','فحص محلي')}</button>
        <button id="review-reset" class="btn ghost">${t('Clear','مسح')}</button>
      </div>
      <p class="muted">${t('Parsing never visits the address. Signals can be benign. HTTPS alone does not establish trust.',
        'تحليل العنوان لا يزور الموقع. قد تكون المؤشرات عادية. وجود HTTPS وحده لا يضمن الثقة.')}</p>
      ${messages()}
      </section>`;
    const {$,clear,perform}=feedback(host);
    $('url').oninput=clear;
    $('reset').onclick=()=>{clear();$('url').value='';};
    $('parse').onclick=()=>perform(async()=>{
      const {url,clean,tracked,warnings,canSend}=parseURL($('url').value.trim());
      const origin=url.origin+'/';
      const enabled=CL.pythonMode&&canSend;
      return ()=>{
        $('output').innerHTML=`<div class="v3-grid">
          ${field(t('Protocol','البروتوكول'),url.protocol.slice(0,-1).toUpperCase())}
          ${field(t('Actual hostname','اسم المضيف الفعلي'),url.hostname)}
          ${field(t('Port','المنفذ'),url.port||(url.protocol==='https:'?443:80))}
          ${field(t('Path','المسار'),url.pathname)}
          ${field(t('Query fields','حقول الاستعلام'),url.searchParams.size)}
          ${field(t('Fragment','الجزء المرجعي'),url.hash||'—')}
        </div>
        <p>${t('Tracking fields','حقول التتبع')} · ${tracked.length} ${esc(tracked.join(', '))}</p>
        <div class="v3-warning">${warnings.length?warnings.map(w=>esc(w)).join('<br>'):
          t('No listed heuristic matched. This is not a safety verdict.','لم تنطبق المؤشرات المحددة. لا يعني هذا أن الموقع آمن.')}</div>
        <div class="row">
          <button class="btn" id="review-clean" ${tracked.length?'':'disabled'}>${t('Remove trackers','إزالة التتبع')}</button>
          <button class="btn" id="review-copy">${t('Copy current URL','نسخ الرابط الحالي')}</button>
        </div>
        <div class="panel stack">
          <h3>${t('Optional live headers','فحص اختياري للترويسات عبر الشبكة')}</h3>
          <p>${enabled?t('The local server will contact this public origin only, excluding your path, query and fragment. Redirects can reach other public sites. Check only sites you own or have permission to inspect.',
            'يتصل الخادم المحلي بهذا الأصل العام دون المسار أو الاستعلام أو الجزء المرجعي. قد تقود التحويلات إلى مواقع عامة أخرى. افحص مواقعك أو المواقع المصرح لك بفحصها فقط.'):
            !CL.pythonMode?t('Live inspection requires the optional local Python server. Offline parsing remains available.',
              'الفحص عبر الشبكة يتطلب خادم بايثون المحلي الاختياري. يظل تحليل الرابط متاحًا دون إنترنت.'):
              t('Remove user information, sensitive hostnames and custom ports before a live request.','أزل بيانات المستخدم واسم المضيف الحساس والمنفذ المخصّص قبل الفحص عبر الشبكة.')}</p>
          ${enabled?`<code class="v3-output">${esc(origin)}</code>
            <label class="row"><input type="checkbox" id="review-consent">${t('I am authorized to check this public origin.','لدي تصريح بفحص هذا الأصل العام.')}</label>
            <div><button id="review-live" class="btn" disabled>${t('Request headers','اطلب الترويسات')}</button></div>
            <div id="review-report" class="stack" aria-live="polite"></div>`:''}
        </div>`;
        $('clean').onclick=()=>{
          $('url').value=clean;
          $('parse').click();
        };
        $('copy').onclick=()=>copy($('url').value);
        if(!enabled) return;
        $('consent').onchange=()=>{$('live').disabled=!$('consent').checked;};
        $('live').onclick=()=>{
          if(!$('consent').checked) return;
          $('consent').checked=false; $('live').disabled=true;
          $('report').replaceChildren();
          perform(async()=>{
            const {url,status,headers,tls}=await V3.checkURL(origin);
            const fields=['strict-transport-security','content-security-policy','x-frame-options',
              'x-content-type-options','referrer-policy','permissions-policy'];
            return ()=>{
              $('report').innerHTML=`<p class="v3-output">HTTP ${esc(status)} · ${esc(url)}</p>
                ${fields.map(k=>field(k,headers[k]||t('Absent','غير موجود'))).join('')}
                ${tls ? [
                  [t('Subject','صاحب الشهادة'),tls.subject],
                  [t('Issuer','المُصدِر'),tls.issuer],
                  [t('Valid from','صالحة من'),tls.notBefore],
                  [t('Expires','تنتهي في'),tls.notAfter],
                  [t('Negotiated protocol','البروتوكول المتفق عليه'),tls.protocol]
                ].map(([k,v])=>field(k,v||'—')).join('') : t('No TLS certificate in this response.','لا توجد شهادة TLS لهذه الاستجابة.')}`;
            };
          },false);
        };
      };
    });
  }

  const types=[
    ['PNG','89504E470D0A1A0A',['png']], ['JPEG','FFD8FF',['jpeg','jpg','jpe']],
    ['GIF','47494638',['gif']], ['PDF','255044462D',['pdf']], ['ELF','7F454C46',['elf','so','bin','o']],
    ['ZIP','504B0304',['zip','docx','xlsx','pptx','docm','xlsm','pptm','odt','ods','odp','jar','apk','epub']],
    ['OLE','D0CF11E0A1B11AE1',['doc','xls','ppt','msi']], ['GZIP','1F8B',['gz','tgz']],
    ['CLAB','434C414201',['clab']]
  ];
  function identify(bytes,filename) {
    const t=localize;
    const magic=CL.hex(bytes.subarray(0,16)), ext=filename.includes('.')?filename.split('.').pop().toLowerCase():'';
    let [type,,allowed]=types.find(([,prefix])=>magic.startsWith(prefix))||[''];
    if(magic.startsWith('4D5A')) {
      const offset=bytes.length>=64 ? new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getUint32(60,true) : 0;
      const isPE=offset>=64 && offset<=bytes.length-4 && CL.hex(bytes.subarray(offset,offset+4))==='50450000';
      type=isPE?'PE':'MZ'; allowed=['exe','dll','sys','scr','com','cpl','ocx','efi'];
    }
    if(magic.startsWith('52494646') && magic.slice(16,24)==='57454250'){type='WebP'; allowed=['webp'];}
    const warnings=[];
    if(type && !allowed.includes(ext))
      warnings.push(t('The extension does not match the signature.','الامتداد لا يطابق التوقيع المبدئي.'));
    if(!type && ['png','jpg','jpeg','gif','pdf','webp'].includes(ext))
      warnings.push(t('Expected signature missing.','التوقيع المتوقع مفقود.'));
    if(['PE','MZ','ELF'].includes(type))
      warnings.push(t('Executable-style bytes. Do not run an untrusted file.','بايتات تشير إلى ملف تنفيذي. لا تشغّل الملفات غير الموثوقة.'));
    if(/^(?:exe|dll|com|scr|bin|msi|bat|cmd|sh|ps1|hta|js|vbs|jar|lnk|apk|sys|cpl|pif|wsf)$/.test(ext))
      warnings.push(t('Executable or script-like extension.','امتداد يُستخدم للتنفيذ أو البرامج النصية.'));
    if(/^(?:docm|dotm|xlsm|xlam|xltm|pptm|ppsm|potm|xlsb|doc|xls|ppt)$/.test(ext))
      warnings.push(t('This format may contain macros. Macro contents were not parsed.','قد يدعم هذا التنسيق وحدات ماكرو. لم تُحلل محتوياتها.'));
    return {magic,type,ext,warnings};
  }
  async function fingerprints(bytes) {
    const hashes=[];
    for(const name of ['MD5','SHA-1','SHA-256','SHA-512']) {
      const digest=await V3.hash(name,bytes);
      hashes.push([name,CL.hex(digest)]);
    }
    return hashes;
  }
  function bound(file) {
    if(!file) fail('Choose a file.','اختر ملفًا.');
    if(file.size>FILE_LIMIT) fail('The inspection limit is 8 MiB.','حد الفحص 8 ميبي بايت.');
  }
  function fileLab(host) {
    host.innerHTML=`<section class="panel stack">
      <div class="v3-warning">${t('This tool performs local static heuristics, file metadata analysis, and cryptographic hashing. It is NOT a cloud-signature antivirus engine and does not provide VirusTotal-like detection. No antivirus engine count or malware-clean score is fabricated.',
        'تجري هذه الأداة فحصًا استدلاليًا محليًا للملف وتحلل بياناته وتحسب بصماته. لا تستخدم محرك مكافحة فيروسات سحابيًا ولا توفر كشفًا مماثلًا لـ VirusTotal. لا تُختلق أعداد لمحركات الحماية أو درجات لخلو الملف من البرمجيات الضارة.')}</div>
      <label class="field">${t('Choose a file up to 8 MiB','اختر ملفًا حتى 8 ميبي بايت')}<input id="review-file" type="file"></label>
      <div class="row"><button class="btn primary" id="review-scan">${t('Inspect file','افحص الملف')}</button>
        <button class="btn ghost" id="review-reset">${t('Clear','مسح')}</button></div>
      ${messages()}</section>`;
    const {$,clear,perform}=feedback(host);
    $('file').onchange=clear;
    $('reset').onclick=()=>{clear();$('file').value='';};
    $('scan').onclick=()=>perform(async()=>{
      const file=$('file').files[0];
      bound(file);
      const bytes=new Uint8Array(await file.arrayBuffer()), {magic,type,ext,warnings}=identify(bytes,file.name);
      const h=entropy(bytes);
      if(h>=7.5) warnings.push(t('High entropy may reflect compression, packing or encryption. It cannot prove malware.','قد تنتج الإنتروبيا المرتفعة عن الضغط أو التغليف أو التشفير. لا تكفي لإثبات وجود برمجيات ضارة.'));
      const hashes=await fingerprints(bytes);
      return ()=>{
        const report=hashes.map(([name,value])=>name+'  '+value).join('\n');
        $('output').innerHTML=`<div class="v3-grid">
            ${field(t('Name','الاسم'),file.name)}${field(t('Size','الحجم'),file.size+' B')}
            ${field('MIME',file.type||'—')}${field(t('Extension','الامتداد'),ext||'—')}
            ${field(t('Leading bytes','البايتات الأولى'),magic||'—')}
            ${field(t('Possible format','التنسيق المحتمل'),type||t('Unknown','غير معروف'))}
            ${field(t('Shannon entropy','إنتروبيا شانون'),h.toFixed(4)+' bit/B')}
          </div>
          <div class="v3-warning">${warnings.length?warnings.map(w=>esc(w)).join('<br>'):
            t('No listed warning triggered. Static checks cannot certify a file.','لم يُفعّل أي تحذير محدد. الفحص الساكن لا يُثبت سلامة الملف.')}</div>
          <h3>${t('File fingerprints','بصمات الملف')}</h3>
          <p>${t('MD5 and SHA-1 are legacy fingerprints. Use SHA-256 or stronger for integrity and compare with a trusted reference.',
            'MD5 وSHA-1 بصمتان قديمتان. استخدم SHA-256 أو أقوى للتحقق من السلامة وقارنها بمرجع موثوق.')}</p>
          ${hashes.map(([name,value])=>field(name,value)).join('')}
          <div class="row"><button class="btn" id="review-copy">${t('Copy hashes','نسخ البصمات')}</button>
            <button class="btn" id="review-save">${t('Save hashes','حفظ البصمات')}</button></div>`;
        $('copy').onclick=()=>copy(report);
        $('save').onclick=()=>download(report,'fingerprints.txt');
      };
    });
  }

  // Transfer only through an explicit compatible action, with no URL or persistent state.
  function routeTo(id,text,file) {
    go(id);
    const input=(name,value,event='input')=>{
      const element=byId(name);
      element.value=value;
      element.dispatchEvent(new Event(event,{bubbles:true}));
    };
    if(id==='url') {
      input('review-url',text);
      byId('review-parse').click();
    } else if(['caesar','aes'].includes(id)) {
      if(id==='aes' && byId('ws-mode')?.value!=='gcm') input('ws-mode','gcm','change');
      input('ws-plain',text);
    } else if(id==='multihash' && !file) {
      input('mh-input',text);
    } else {
      const controls={stego:'ls-input',image:'lab-img',file:'lab-source',filescan:'review-file',multihash:'mh-file'};
      const target=byId(controls[id]);
      if(!target || !file || typeof DataTransfer==='undefined'){
        toast(t('Select the file again in this lab.','اختر الملف مرة أخرى في هذا المختبر.'),true); return;
      }
      const transfer=new DataTransfer();
      transfer.items.add(file);
      target.files=transfer.files;
      if(id==='multihash') target.dispatchEvent(new Event('input',{bubbles:true}));
      target.dispatchEvent(new Event('change',{bubbles:true}));
      if(id==='filescan') byId('review-scan').click();
    }
  }
  function compatible(text,file,type,source) {
    const routes=[];
    if(text!==null && text.length) {
      if(/^https?:\/\/\S+$/i.test(text.trim()) && text.trim().length<=8192) routes.push('url');
      if(!source && /[A-Za-z]/.test(text) && text.length<=32768) routes.push('caesar');
      if(!text.includes('\r')) routes.push('aes');
      if(!file) routes.push('multihash');
    }
    if(file) {
      if(type==='PNG') routes.push('stego');
      if(['PNG','JPEG','GIF','WebP'].includes(type)) routes.push('image');
      routes.push('filescan','file','multihash');
    }
    return routes;
  }
  function inspectLab(host) {
    host.innerHTML=`<section class="panel stack">
      <div class="v3-grid">
        <label class="field">${t('Input format','صيغة المدخل')}
          <select id="review-format"><option value="utf8">UTF-8</option><option value="hex">Hex</option><option value="base64">Base64</option></select>
        </label>
        <label class="field">${t('Or load a file up to 8 MiB','أو حمّل ملفًا حتى 8 ميبي بايت')}<input type="file" id="review-file"></label>
      </div>
      <label class="field">${t('Text, URL, source or configuration · 256 KiB','نص أو رابط أو شيفرة أو إعدادات · 256 كيبي بايت')}
        <textarea id="review-text" rows="6" dir="auto" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
      </label>
      <div class="row"><button class="btn primary" id="review-scan">${t('Inspect and route','فحص وتوجيه')}</button>
        <button class="btn" id="review-sample">${t('Load fictional sample','تحميل مثال وهمي')}</button>
        <button class="btn ghost" id="review-reset">${t('Clear all','مسح الكل')}</button></div>
      <p class="muted">${t('Runs locally. Submitted code is never executed. Test with fictional values. Secret detection and source review cover UTF-8 text up to 256 KiB. Binary documents use file checks.',
        'الفحص محلي ولا ينفذ الشيفرة المدخلة. جرّب قيمًا وهمية. يراجع الكاشف الأسرار والشيفرة في نصوص UTF-8 حتى 256 كيبي بايت. تخضع المستندات الثنائية لفحوص الملفات.')}</p>
      ${messages()}
    </section>`;
    const {$,clear,perform}=feedback(host);
    const reset=()=>{
      clear(); $('text').value=$('file').value=''; $('format').value='utf8';
    };
    $('reset').onclick=reset;
    $('text').oninput=()=>{clear();$('file').value='';};
    $('file').onchange=()=>{clear();$('text').value='';$('format').value='utf8';};
    $('format').onchange=()=>{clear();$('file').value='';};
    $('sample').onclick=()=>{
      reset();
      $('text').value=['api_key = "demo-value-only"','const url = "http://example.org";','view.innerHTML = req.body.title;'].join('\n');
    };
    $('scan').onclick=()=>perform(async()=>{
      let file=$('file').files[0], bytes;
      if(file) {
        bound(file);
        bytes=new Uint8Array(await (file.size>TEXT_LIMIT?file.slice(0,64):file).arrayBuffer());
      } else bytes=decode($('text').value,$('format').value);
      const size=file?file.size:bytes.length;
      const {type}=identify(bytes,file?.name||'');
      const text=size>TEXT_LIMIT || type ? null : readText(bytes);
      const analysis=text===null ? null : inspectText(text);
      if(!file && (text===null || text.includes('\r'))) file=new File([bytes],'input.bin',{type:'application/octet-stream'});
      const routes=compatible(text,file,type,analysis?.hits.length>0);
      const labels={url:t('URL analysis','تحليل الرابط'),caesar:t('Caesar · educational','قيصر · تعليمي'),
        multihash:t('Multi-hash','بصمات متعددة'),aes:'AES-GCM',file:t('Protect file','حماية الملف'),image:t('Image encryption','تشفير الصورة'),
        stego:t('PNG laboratory','مختبر PNG'),filescan:t('File integrity','بصمات الملف وفحصه')};
      return ()=>{
        $('output').innerHTML=`<h3>${text===null?(type||t('File data','بيانات ملف')):
          routes.includes('url')?'URL':analysis.hits.length?t('Text for review','نص للمراجعة'):'UTF-8'} · ${size} B</h3>
          ${!analysis?`<p>${t('Binary, non-UTF-8 or oversized for text review. Select a compatible file operation.','ملف ثنائي أو بترميز مختلف أو أكبر من حد فحص النص. اختر عملية ملفات مناسبة.')}</p>`:''}
          ${analysis?`<div class="panel stack">
            <label class="field">${t('Password to protect the original','كلمة مرور لحماية الأصل')}
              <input id="review-key" type="password" autocomplete="new-password" maxlength="512"></label>
            <div class="row">
              <button class="btn" id="review-redact">${t('Redact matches','حجب التطابقات')}</button>
              <button class="btn" id="review-encrypt">${t('Protect original · AES-256-GCM','حماية الأصل · AES-256-GCM')}</button>
            </div>
            <div id="review-sanitized" class="stack"></div></div>`:''}
          <p class="muted">${analysis?.secrets?t('Detected sensitive data. Redact before handing text to another lab.','توجد بيانات حساسة. احجبها قبل نقل النص إلى مختبر آخر.'):
            t('Choose a compatible lab to load this input. Review before transferring sensitive material.','اختر مختبرًا متوافقًا لتحميل المدخل. راجع أي بيانات حساسة قبل نقلها.')}</p>
          <div class="row" id="review-routes"></div>
          ${analysis?findings(analysis):''}`;
        function buttons(ids,value,attachment) {
          $('routes').innerHTML=ids.map(id=>`<button class="btn" data-route="${id}">${labels[id]}</button>`).join('');
          for(const button of $('routes').querySelectorAll('button'))
            button.onclick=()=>routeTo(button.dataset.route,value,attachment);
        }
        if(!analysis?.secrets) buttons(routes,text,file);
        if(!analysis) return;
        $('encrypt').onclick=()=>perform(async()=>{
          const key=$('key').value;
          if(!key) fail('Provide a strong password.','أدخل كلمة مرور قوية.');
          const name=CL.safeName(file?.name||'original.txt');
          const content=new File([bytes],name,{type:'text/plain'});
          const protectedBytes=await CL.encryptNativeFile(content,key);
          return ()=>{
            $('key').value='';
            download(new Blob([protectedBytes],{type:'application/octet-stream'}),name+'.clab');
            $('status').textContent=t('Archive ready. Use File Encryption for recovery.','الأرشيف جاهز. استخدم مختبر تشفير الملفات للاستعادة.');
          };
        },false);
        $('redact').onclick=()=>{
          const value=analysis.redacted;
          $('sanitized').innerHTML=`<label class="field">${t('Review before sharing','راجع قبل المشاركة')}
            <textarea rows="5" readonly dir="auto" spellcheck="false"></textarea></label>
            <div class="row"><button class="btn" id="review-copy">${t('Copy reviewed text','نسخ النص المنقح')}</button>
              <button class="btn" id="review-save">${t('Save reviewed text','حفظ النص المنقح')}</button></div>`;
          $('sanitized').querySelector('textarea').value=value;
          $('copy').onclick=()=>copy(value);
          $('save').onclick=()=>download(value,'reviewed.txt');
          const attachment=value.includes('\r')?new File([value],'reviewed.txt',{type:'text/plain'}):null;
          buttons(compatible(value,attachment,'',true).filter(id=>id!=='url'),value,attachment);
        };
      };
    });
  }

  V3.page('inspect',9,['Input & source review','فحص المدخلات والشيفرة'],
    ['Find likely credentials, review code patterns and choose a compatible lab.','اكتشف الأسرار المحتملة وراجع أنماط الشيفرة واختر مختبرًا مناسبًا.'],inspectLab);
  V3.page('url',9,['URL & trackers','الروابط والتتبع'],
    ['Identify the host and remove tracking parameters without opening the link.','اعرف المضيف وأزل حقول التتبع دون فتح الرابط.'],urlLab);
  V3.page('filescan',9,['File inspection','فحص الملفات'],
    ['Check signatures, byte frequencies and four independent digests locally.','افحص التواقيع وتكرار البايتات وأربع بصمات محليًا.'],fileLab);
  V3.lesson('inspect',
    ['A pattern scanner highlights risky operations and likely credentials for manual review before sharing a file. Shannon entropy H = −Σ p log₂ p ranks random-looking tokens. A password assignment on line 2 is marked and its value can be removed. Patterns miss split strings and may flag harmless identifiers. Replace leaked keys and use the AES file lab to protect originals.',
     'يحدد فحص الأنماط العمليات الخطرة والأسرار المحتملة لمراجعتها قبل مشاركة ملف. تساعد إنتروبيا شانون H = −Σ p log₂ p في تمييز القيم الشبيهة بالعشوائية. يظهر تعيين كلمة مرور في السطر الثاني ويمكن حجب قيمتها. قد تفوت الأداة النصوص المجزأة أو تنبّه لمعرّفات عادية. استبدل المفاتيح المسربة واحمِ الأصل بمختبر تشفير الملفات.'],
    ['Does redacting an already leaked token revoke it?','هل يؤدي حجب رمز تسرّب بالفعل إلى إبطال صلاحيته؟'],
    ['No. Revoke or rotate the credential at its issuer.','لا. ألغِ الرمز أو استبدله لدى الجهة المصدرة.']);
  V3.lesson('url',
    ['URL parsing separates authority, path, query and fragment. Treat query fields as an ordered list. Removing utm_source from ?id=1&utm_source=x&id=2 leaves both IDs. Check the real host after @ before opening a link. Editing a signed URL can break its signature. Tracker removal does not prevent all tracking. See the TLS lab for transport protection.',
     'يفصل تحليل الرابط بين المضيف والمسار والاستعلام والجزء المرجعي. حقول الاستعلام قائمة مرتبة. حذف utm_source من ‎?id=1&utm_source=x&id=2 يبقي المعرّفين. تحقق من المضيف بعد @ قبل فتح الرابط. قد يؤدي تعديل رابط موقّع إلى تعطيل توقيعه. إزالة الحقول لا تمنع التتبع بالكامل. راجع مختبر TLS لحماية النقل.'],
    ['Which part identifies the server in https://label@example.org/a?','أي جزء يحدد الخادم في ‎https://label@example.org/a؟'],
    ['example.org. The label before @ belongs to user information.','المضيف هو example.org. الجزء قبل @ من بيانات المستخدم.']);
  V3.lesson('filescan',
    ['Inspect a download by checking its signature bytes and comparing its SHA-256 digest with a trusted reference. Byte entropy H = −Σ p log₂ p ranges from 0 to 8 bits per byte. Compressed data can approach 8. An ELF header in a .jpg warrants review. Extensions and MIME labels can be misleading. Digests establish a match to reference bytes, never a malware verdict.',
     'راجع الملفات المنزّلة بقراءة بايتات التوقيع ثم قارن بصمة SHA-256 بمرجع موثوق. إنتروبيا البايتات H = −Σ p log₂ p تتراوح بين صفر و8 بت لكل بايت. قد تقترب الملفات المضغوطة من 8. ظهور ترويسة ELF في ملف بامتداد ‎.jpg يستحق المراجعة. قد تكون الامتدادات وأنواع MIME مضللة. تطابق البصمة لا يثبت خلو الملف من البرمجيات الضارة.'],
    ['What does H = 0 mean for a nonempty byte sequence?','ماذا تعني H = 0 لسلسلة بايتات غير فارغة؟'],
    ['Only one byte value occurs.','تتكرر قيمة بايت واحدة فقط.']);

  const check=(ok,message)=>{if(!ok) throw new Error(message);};
  function rejects(action) {
    try { action(); } catch { return; }
    throw new Error('Expected input rejection');
  }
  V3.test('Inspector · encodings / constraints / routing',async()=>{
    const sample='نص 🌤️', data=CL.utf8(sample);
    for(const mode of ['hex','base64']) check(readText(decode(CL.encode(data,mode),mode))===sample,mode);
    rejects(()=>decode('x','hex'));
    rejects(()=>decode('~','base64'));
    rejects(()=>decode('x'.repeat(TEXT_LIMIT+1),'utf8'));
    rejects(()=>bound({size:FILE_LIMIT+1}));
    check(readText(Uint8Array.of(255))===null,'Invalid UTF-8');
    check(compatible('https://example.org',null,'',false).includes('url'),'URL routing');
    check(compatible(null,{},'PNG',false).includes('stego') && !compatible(null,{},'PDF',false).includes('image'),'Image routing');
  });
  V3.test('Inspector · credentials / exact lines / overlapping redactions',async()=>{
    const fixtures=[
      ['aws','AKIA'+'A'.repeat(16)],['github','ghp_'+'b'.repeat(36)],['github','github_pat_'+'c'.repeat(60)],
      ['google','AIza'+'D'.repeat(35)],['slack','xoxb-'+'0'.repeat(20)],
      ['jwt','eyJ'+'demo.test.unguessable'],['assignment','api_key="demo value"'],
      ['assignment','password=short-demo'],['assignment','secret=example'],
      ['entropy','0123456789abcdefghijklmnopqrstuvwxyz'],
      ['pem','-----BEGIN PRIVATE KEY-----\nonly demo\n-----END PRIVATE KEY-----']
    ];
    const source=fixtures.map(f=>f[1]).join('\r\n');
    const {hits,redacted}=inspectText(source);
    fixtures.forEach(([kind,example],i)=>{
      check(hits.some(h=>h.kind===kind&&h.line===i+1),kind+' line '+(i+1));
      check(!redacted.includes(example),'Redaction '+kind);
    });
    check(!redacted.includes('demo')&&!redacted.includes('only'),'PEM redaction');
    const nested=inspectText('api_key="'+fixtures[1][1]+'"');
    check(nested.secrets===1&&!nested.redacted.includes('ghp_'),'Nested matches');
    check(inspectText('password="unterminated quoted value').redacted==='password=[REDACTED]','Broken quote');
    rejects(()=>inspectText('\n'.repeat(20002)));
  });
  V3.test('Inspector · source patterns / line numbers',async()=>{
    const fixtures=[
      ['dom','el.innerHTML = value'],['dom','document.write(value)'],['eval','eval(input)'],['eval','new Function(source)'],
      ['sql','"SELECT id FROM items WHERE id=" + value'],['command','os.system(text)'],
      ['http','http://example.org/'],['legacy','MD5'],['legacy','SHA-1'],['legacy','DES'],['legacy','ECB'],
      ['fixed','iv = "example"'],['fixed','salt = "example"'],['random','key = Math.random()'],
      ['validation','req.body.data']
    ];
    const result=inspectText(fixtures.map(f=>f[1]).join('\n'));
    fixtures.forEach(([kind],i)=>check(result.hits.some(h=>h.kind===kind&&h.line===i+1),kind+' line '+(i+1)));
  });
  V3.test('Inspector · false positives on five benign fixtures',async()=>{
    const cases=['Welcome to the lab.','const n = 2 + 2;', 'node.textContent = title;', 'مرحبا بالعالم', 'https://example.org/'];
    const n=cases.filter(input=>inspectText(input).hits.length!==0).length;
    check(n===0,n+' / '+cases.length);
  });
  V3.test('Inspector · URL fields / tracker removal / warning signals',async()=>{
    const input='https://example.org/?UTM_source=x&id=a%20b&fbclid=1&gclid=2&msclkid=3&_ga=4&id=a+b#keep';
    const out=parseURL(input);
    check(out.clean==='https://example.org/?id=a%20b&id=a+b#keep'&&out.tracked.length===5,'Tracker filtering');
    const tricky=parseURL('http://label@192.0.2.1:8080/%252f');
    check(!tricky.canSend&&tricky.warnings.length>=5,'Host flags');
    check(parseURL('https://a.b.c.d.xn--bcher-kva.zip/').warnings.length>=3,'Domain flags');
    rejects(()=>parseURL('file:///test'));
    rejects(()=>parseURL('https://'));
  });
  V3.test('Inspector · PE and ELF mismatch / entropy / macros',async()=>{
    const pe=new Uint8Array(96);
    pe.set([77,90]); pe[60]=64; pe.set([80,69],64);
    const a=identify(pe,'photo.jpg'), b=identify(Uint8Array.of(127,69,76,70),'paper.pdf');
    check(a.type==='PE'&&b.type==='ELF'&&a.warnings.length>=2&&b.warnings.length>=2,'Disguised executable');
    check(identify(new Uint8Array(),'sheet.xlsm').warnings.length===1,'Macro hint');
    check(identify(CL.utf8('Hello'),'notes.txt').warnings.length===0,'Benign file');
    check(entropy(new Uint8Array(20))===0 && entropy(Uint8Array.from({length:256},(_,i)=>i))===8,'Entropy');
  });
  V3.test('Inspector · MD5 / SHA-1 / SHA-256 / SHA-512',async()=>{
    const results=await fingerprints(CL.utf8('abc'));
    check(results.map(row=>row[1].length).join(',')==='32,40,64,128','Digest lengths');
    check(results[2][1]==='BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD','SHA-256');
  });
})();
