/* Real local key operations, plus explicitly labelled toy mathematics. */
const Identity = (() => {
  'use strict';
  const {utf8,text,hex,unhex,encode,decode,oaep} = CL;
  const bytes = (...v) => Uint8Array.of(...v);
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const b64 = v => encode(v,'base64');
  const base64 = v => decode(v,'base64');
  const pem = (type,data) => `-----BEGIN ${type}-----\n${b64(data).match(/.{1,64}/g).join('\n')}\n-----END ${type}-----`;
  const sha = async data => new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  const exported = async (format,key) => new Uint8Array(await crypto.subtle.exportKey(format,key));
  const check = (condition,code='invalid') => { if(!condition) throw Error(code); };
  const join = (...parts) => {
    const out = new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
    let i=0;
    for (const p of parts) { out.set(p,i); i+=p.length; }
    return out;
  };
  const same = (a,b) => {
    if(a.length!==b.length) return false;
    let diff=0;
    for (let i=0;i<a.length;i++) diff|=a[i]^b[i];
    return diff===0;
  };
  const rejects = async (code,fn) => {
    try { await fn(); } catch(err) { check(err.message===code,`${err.message} ≠ ${code}`); return; }
    throw Error(`Expected rejection · ${code}`);
  };
  const errors = {
    hash:['This modulus is too short for that hash.','حجم المفتاح صغير جدًا لهذه التجزئة.'],
    public:['Check the SPKI public key and modulus size.','تحقق من المفتاح العام بصيغة SPKI وحجم المفتاح.'],
    private:['Check the PKCS#8 private key and modulus size.','تحقق من المفتاح الخاص بصيغة PKCS#8 وحجم المفتاح.'],
    long:['Message exceeds the OAEP byte limit.','الرسالة تتجاوز عدد البايتات المسموح في OAEP.'],
    auth:['Decryption failed. Check the key, ciphertext and hash.','تعذّر فك التشفير. راجع المفتاح والنص المشفر والتجزئة.'],
    base64:['Invalid Base64.','ترميز Base64 غير صالح.'],
    prime:['Use a prime p from 5 to 65,521 and a primitive root g from 2 to p−2.','اختر عددًا أوليًا p من 5 إلى 65521 وجذرًا بدائيًا g من 2 إلى p−2.'],
    range:['Use whole numbers from 2 to p−2 for both secrets.','اختر أعدادًا صحيحة من 2 إلى p−2 للسرّين.'],
    generate:['Generate the key pair first.','أنشئ زوج المفاتيح أولًا.'],
    sign:['Sign a message first.','وقّع رسالة أولًا.'],
    cert:['Expected a single valid DER certificate in PEM format.','أدخل شهادة DER واحدة سليمة بصيغة PEM.'],
    profile:['This chain profile requires RSA (2048–8192 bits) with SHA-256.','يحتاج نموذج السلسلة إلى RSA بطول 2048 إلى 8192 بت مع SHA-256.'],
    ca:['Invalid CA or end-entity constraints or key usage.','قيود الشهادة أو استخدام المفتاح غير صحيح.'],
    critical:['Unsupported critical extension.','امتداد حرج غير مدعوم.'],
    issuer:['Issuer, subject or key identifier mismatch.','اسم المُصدِر أو صاحب الشهادة أو معرّف المفتاح غير متطابق.'],
    date:['Invalid date.','تاريخ غير صالح.'],
    future:['Certificate not yet valid.','لم تبدأ صلاحية الشهادة بعد.'],
    expired:['Certificate expired.','انتهت صلاحية الشهادة.'],
    self:['Invalid root self-signature.','التوقيع الذاتي للجذر غير صحيح.'],
    child:['Invalid leaf signature.','توقيع الشهادة النهائية غير صحيح.'],
    ssh:['Malformed or unsupported OpenSSH public key.','المفتاح العام بصيغة OpenSSH غير صالح أو غير مدعوم.'],
    unavailable:['This browser does not support that algorithm. Try a different key type.','هذا المتصفح لا يدعم الخوارزمية. اختر نوع مفتاح آخر.'],
    invalid:['Invalid input or cryptographic operation. Check sizes and encoding.','المدخل أو العملية غير صالحين. تحقق من الأطوال والترميز.']
  };
  function message(err) {
    const id=err.name==='NotSupportedError'?'unavailable':err.message;
    return t(...(Object.hasOwn(errors,id)?errors[id]:errors.invalid));
  }
  const field = (title,body) => `<label class="field"><span>${title}</span>${body}</label>`;
  const select = (id,title,choices) => field(title,`<select id="${id}">${choices.map(x=>`<option>${x}</option>`).join('')}</select>`);
  const area = (id,title,value='',rows=3,limit=16384) => field(title,
    `<textarea id="${id}" rows="${rows}" dir="auto" class="mono" maxlength="${limit}" spellcheck="false" autocomplete="off">${esc(value)}</textarea>`);
  const btn = (act,label,main=false) => `<button type="button" class="btn${main?' primary':''}" data-act="${act}">${label}</button>`;
  const actions = id => `<div class="row">${btn('copy-'+id,t('Copy','نسخ'))}${btn('save-'+id,t('Download','تنزيل'))}</div>`;
  function setup(host,controls,files={}) {
    host.innerHTML = `<section class="panel stack">${controls}
      <p data-status role="status" aria-live="polite"></p>
      <pre class="v3-output" dir="auto" hidden></pre>
      <div data-trace></div></section>`;
    const $=id=>host.querySelector('#'+id);
    const value=id=>$(id).value;
    const out=host.querySelector('pre'), status=host.querySelector('[data-status]'), trace=host.querySelector('[data-trace]');
    const report=(str,error=false)=>{
      status.classList.toggle('v3-error',error);
      status.textContent=str;
    };
    function show(data='',steps=[]) {
      out.hidden=!data;
      out.textContent=data;
      trace.replaceChildren();
      if(steps.length) V3.trace(trace,steps);
    }
    function bind(events) {
      host.addEventListener('click',async event=>{
        const act=event.target.closest('[data-act]')?.dataset.act;
        if (!act) return;
        const [op,id]=act.split('-');
        if (['copy','save'].includes(op)) {
          const data=id==='report'?out.textContent:value(id);
          if(!data) return report(t('Nothing to export yet.','لا توجد نتيجة للتصدير بعد.'),true);
          return op==='copy'?copy(data):download(data,files[id]||id+'.txt');
        }
        const controls=[...host.querySelectorAll('[data-act],input,select,textarea')].filter(c=>!c.disabled);
        controls.forEach(c=>c.disabled=true);
        report(t('Working locally…','جارٍ التنفيذ محليًا…'));
        show();
        try {
          const result=await events[act]();
          if(result!==false) report(result||t('Done','تم التنفيذ'));
        } catch(err) { report(message(err),true); }
        finally { controls.forEach(c=>c.disabled=false); }
      });
    }
    return {$,value,show,bind,report};
  }
  const step=(en,ar,value)=>({title:t(en,ar),value:String(value)});

  V3.page('oaep',3,['RSA-OAEP','تشفير RSA-OAEP'],
    ['Encrypt short UTF-8 messages using Web Crypto and inspect PEM keys.','شفّر رسائل UTF-8 قصيرة باستخدام Web Crypto وافحص مفاتيح PEM.'],host=>{
    const {$,value,bind,show}=setup(host,`
      <div class="row">${select('bits',t('Modulus bits','حجم المفتاح بالبت'),[2048,3072,4096,1024])}
        ${select('hash',t('Hash · MGF1','التجزئة · MGF1'),['SHA-256','SHA-384','SHA-512'])}
        ${btn('gen',t('Generate keys','توليد المفاتيح'),true)}${btn('inspect',t('Inspect public key','فحص المفتاح العام'))}</div>
      <p id="capacity" role="status"></p>
      <div class="v3-grid"><div class="stack">${area('publicKey',t('Paste public key · SPKI','الصق المفتاح العام · SPKI'))}${actions('publicKey')}</div>
        <details><summary>${t('Private key · PKCS#8','المفتاح الخاص · PKCS#8')}</summary>
        <p class="v3-warning">${t('Use lab keys only. Exported private keys are unencrypted.','استخدم مفاتيح المختبر فقط. المفتاح الخاص المُصدَّر غير مشفر.')}</p>
        ${area('privateKey',t('Paste private key','الصق المفتاح الخاص'))}${btn('save-privateKey',t('Download private PEM','تنزيل المفتاح الخاص PEM'))}</details></div>
      <div class="v3-grid"><div class="stack">${area('clear',t('Message · UTF-8','الرسالة · UTF-8'),'CipherLab') }${actions('clear')}</div>
        <div class="stack">${area('cipher',t('Ciphertext · Base64','النص المشفر · Base64'))}${actions('cipher')}</div></div>
      <div class="row">${btn('encrypt',t('Encrypt','تشفير'),true)}${btn('decrypt',t('Decrypt','فك التشفير'))}</div>`,
      {publicKey:'public.pem',privateKey:'private.pem'});
    const params=()=>({bits:Number(value('bits')),hash:value('hash'),encoding:'base64',mode:'oaep'});
    function limits() {
      const {bits,hash}=params();
      const n=oaep.limit(bits,hash);
      $('capacity').classList.toggle('v3-warning',bits===1024);
      $('capacity').textContent=(bits===1024?t('1024 bits is legacy. Education only. ','1024 بت حجم قديم للتعليم فقط. '):'')+
        (n<0?t(...errors.hash):`k − 2hLen − 2 = ${n} B · ${t('Message','الرسالة')} ${utf8(value('clear')).length} B`);
    }
    ['bits','hash','clear'].forEach(id=>$(id).oninput=limits);
    limits();
    async function inspect() {
      const {bits,hash}=params();
      const key=await oaep.read(value('publicKey'),false,bits,hash);
      const der=base64(value('publicKey').replace(/-----\w+ PUBLIC KEY-----/g,''));
      show(`RSA-OAEP · ${key.algorithm.modulusLength} bit · ${key.algorithm.hash.name}\ne = 0x${hex(key.algorithm.publicExponent)}\nSHA-256(SPKI) = ${hex(await sha(der))}`);
    }
    async function run(decrypt) {
      const settings=params(), log=[];
      const source=value(decrypt?'cipher':'clear');
      settings.publicKey=value('publicKey');
      settings.privateKey=value('privateKey');
      const dst=$(decrypt?'clear':'cipher');
      dst.value='';
      const result=await oaep.run(source,settings,decrypt,log);
      dst.value=result.output;
      limits();
      show(`${result.inputSize} B → ${result.outputSize} B`,[
        step('Input bytes','بايتات المدخل',log[0].input),
        step('OAEP parameters','إعدادات OAEP',`RSA-${settings.bits} · MGF1 · ${settings.hash} · max ${oaep.limit(settings.bits,settings.hash)} B`),
        step('Output bytes','بايتات الناتج',log[0].output)
      ]);
    }
    bind({inspect,gen:async()=>{
      const {bits,hash}=params(), pair=await oaep.generate(bits,hash);
      $('publicKey').value=pair.publicKey; $('privateKey').value=pair.privateKey;
      await inspect();
    },encrypt:()=>run(false),decrypt:()=>run(true)});
  });
  for (const bits of [1024,2048,3072,4096]) V3.test(`RSA-OAEP · ${bits} · max ± 1`,async()=>{
    const pair=await oaep.generate(bits);
    const cfg={...pair,bits,encoding:'base64'};
    const plain='A'.repeat(bits/8-66);
    const {output}=await oaep.run(plain,cfg,false);
    check((await oaep.run(output,cfg,true)).output===plain);
    await rejects('long',()=>oaep.run(plain+'B',cfg,false));
    await rejects('invalid',()=>oaep.run('AA==',cfg,true));
    await rejects('auth',()=>oaep.run(b64(new Uint8Array(bits/8)),cfg,true));
    if(bits===2048) {
      const other=await oaep.generate();
      await rejects('auth',()=>oaep.run(output,{...cfg,privateKey:other.privateKey},true));
      for (const hash of ['SHA-384','SHA-512']) {
        const c=await oaep.run('مفتاح',{...cfg,hash},false);
        check((await oaep.run(c.output,{...cfg,hash},true)).output==='مفتاح');
      }
    }
  });

  // Small prime field only. The generated modular power uses BigInt products.
  function parameters(p,g) {
    check(Number.isInteger(p)&&p>=5&&p<=65521&&CL.math.prime(p)&&Number.isInteger(g)&&g>1&&g<p-1,'prime');
    let order=p-1;
    for (let f=2;f<=order;f++) if(order%f===0) {
      check(CL.math.pow(g,(p-1)/f,p,[])!==1,'prime');
      while(order%f===0) order/=f;
    }
  }
  function secret(p) {
    const span=p-3;
    let x;
    do { x=crypto.getRandomValues(new Uint16Array(1))[0]; } while(x>=65536-65536%span);
    return 2+x%span;
  }
  function dh(p,g,a,b) {
    parameters(p,g);
    check([a,b].every(k=>Number.isInteger(k)&&k>=2&&k<p-1),'range');
    const power=(x,y)=>CL.math.pow(x,y,p,[]);
    const A=power(g,a), B=power(g,b);
    return {A,B,left:power(B,a),right:power(A,b)};
  }
  V3.page('dh',3,['Diffie–Hellman','تبادل ديفي هيلمان'],
    ['Compute both sides of a key exchange in a small prime field.','احسب السر المشترك من الطرفين في حقل أولي صغير.'],host=>{
    const names=[['p',23],['g',5],['a',6],['b',15]];
    const {$,value,bind,show}=setup(host,`
      <p class="v3-warning">${t('Tiny numbers are insecure. Unauthenticated DH allows an active intermediary to replace both shares.','الأعداد الصغيرة غير آمنة. دون توثيق الهوية يستطيع وسيط نشط تبديل القيمتين العلنيتين.')}</p>
      <div class="v3-grid">${names.map(([id,n],i)=>field([t('Prime p','عدد أولي p'),t('Generator g','مولّد g'),t('Alice · secret a','أليس · السر a'),t('Bob · secret b','بوب · السر b')][i],
        `<input id="${id}" type="number" min="2" max="65521" value="${n}" dir="ltr">`)).join('')}</div>
      <div class="row">${btn('exchange',t('Exchange','تبادل'),true)}${btn('random',t('Random secrets','سرّان عشوائيان'))}</div>
      <p>${t('The observer sees p, g, A and B. Neither private exponent is transmitted.','يرى المراقب p وg وA وB فقط. لا يرسل أي طرف الأُس الخاص به.')}</p>
      ${actions('report')}`);
    function exchange() {
      const [p,g,a,b]=names.map(([id])=>Number(value(id)));
      const {A,B,left,right}=dh(p,g,a,b);
      const steps=[
        step('Public group','المجموعة العلنية',`p = ${p} · g = ${g}`),
        step('Alice → Bob','من أليس إلى بوب',`A = ${g}^${a} mod ${p} = ${A}`),
        step('Bob → Alice','من بوب إلى أليس',`B = ${g}^${b} mod ${p} = ${B}`),
        step('Alice derives','حساب أليس',`K_A = ${B}^${a} mod ${p} = ${left}`),
        step('Bob derives','حساب بوب',`K_B = ${A}^${b} mod ${p} = ${right}`)
      ];
      show(steps.map(s=>s.value).join('\n'),steps);
      check(left===right);
      return t('Shared values match.','القيمتان متساويتان.');
    }
    bind({exchange,random:()=>{
      const p=Number(value('p'));
      parameters(p,Number(value('g')));
      $('a').value=secret(p); $('b').value=secret(p); return exchange();
    }});
  });
  V3.test('DH · p=23, g=5',async()=>{
    const {A,B,left,right}=dh(23,5,6,15);
    check(A===8&&B===19&&left===2&&right===2);
    await rejects('prime',()=>dh(21,5,6,15));
    await rejects('prime',()=>dh(23,2,6,15));
    await rejects('range',()=>dh(23,5,1,15));
  });

  const rsa='RSASSA-PKCS1-v1_5', pss='RSA-PSS', ec='ECDSA', toy='RSA · 61 × 53';
  const parametersFor=name=>name===ec?{name,namedCurve:'P-256'}:name==='Ed25519'?{name}:
    {name,modulusLength:2048,publicExponent:bytes(1,0,1),hash:'SHA-256'};
  const signatureOp=name=>name===ec?{name,hash:'SHA-256'}:name===pss?{name,saltLength:32}:{name};
  const pairFor=name=>crypto.subtle.generateKey(parametersFor(name),false,['sign','verify']);
  const sign=async(key,msg)=>new Uint8Array(await crypto.subtle.sign(signatureOp(key.algorithm.name),key,msg));
  const verify=(key,sig,msg)=>crypto.subtle.verify(signatureOp(key.algorithm.name),key,sig,msg);
  const rawSignature=name=>name===ec?'ECDSA P-256 · P1363 (r ‖ s)':name===pss?'RSA-PSS · 2048 · salt 32 B':name===rsa?'RSASSA-PKCS1-v1_5 · 2048':toy;
  async function textbook(msg,signature) {
    const [,,n,,e,d]=CL.math.keys(61,53,17);
    const h=Number(BigInt('0x'+hex(await sha(msg)))%BigInt(n));
    const s=signature===undefined?CL.math.pow(h,d,n,[]):Number(signature);
    check(Number.isInteger(s)&&s>=0&&s<n);
    const recovered=CL.math.pow(s,e,n,[]);
    return {s,valid:h===recovered,trace:[
      step('Reduce SHA-256','اختزال SHA-256',`H = SHA-256(m) mod ${n} = ${h}`),
      step('Sign with d','التوقيع باستخدام d',`S = H^${d} mod ${n}`),
      step('Verify with e','التحقق باستخدام e',`${s}^${e} mod ${n} = ${recovered} · H = ${h}`)
    ]};
  }
  V3.page('signatures',5,['Digital signatures','التوقيعات الرقمية'],
    ['Verify a message with its signer’s public key. Change one bit and check again.','تحقق من الرسالة بالمفتاح العام للموقّع. غيّر بتًا واحدًا وأعد التحقق.'],host=>{
    const {$,value,bind,show,report}=setup(host,`
      <div class="row">${select('scheme',t('Signature scheme · SHA-256','طريقة التوقيع · SHA-256'),[pss,rsa,ec,toy])}
        ${btn('gen',t('Generate keys','توليد المفاتيح'))}</div>
      <p id="format"></p>
      <details><summary>${t('Public key','المفتاح العام')}</summary>
        ${area('verifyKey',t('Verification key','مفتاح التحقق'))}${actions('verifyKey')}</details>
      ${area('message',t('Message · UTF-8','الرسالة · UTF-8'),'CipherLab')}
      <div class="row">${btn('sign',t('Sign','توقيع'),true)}${btn('textbit',t('Change one character','تغيير حرف'))}</div>
      ${area('signature',t('Signature · Base64','التوقيع · Base64'))}
      <div class="row">${btn('verify',t('Verify','تحقق'),true)}${btn('flip',t('Flip one signature bit','تغيير بت في التوقيع'))}</div>
      ${actions('signature')}`,{verifyKey:'signer.txt'});
    let pair,original;
    const scheme=()=>value('scheme');
    function reset() {
      pair=null; original=null;
      $('verifyKey').readOnly=true;
      $('verifyKey').value=''; $('signature').value='';
      const insecure=scheme()===toy;
      $('format').classList.toggle('v3-warning',insecure);
      $('format').textContent=insecure?t('Tiny textbook RSA has no secure signature padding. Use only to study exponents.','توقيع RSA المصغر بلا حشو آمن. استخدمه فقط لدراسة الأسس.'):
        rawSignature(scheme())+' · SHA-256';
      host.querySelector('[data-act="gen"]').hidden=insecure;
      if(insecure) $('verifyKey').value='n = 3233 · e = 17';
      show(); report('');
    }
    reset(); $('scheme').onchange=reset;
    async function generate() {
      pair=await pairFor(scheme()); original=null;
      $('signature').value='';
      $('verifyKey').value=pem('PUBLIC KEY',await exported('spki',pair.publicKey));
      show($('verifyKey').value);
    }
    async function make() {
      const msg=utf8(value('message'));
      let sig;
      if (scheme()===toy) {
        const {s}=await textbook(msg);
        sig=bytes(s>>8,s&255);
      } else {
        if (!pair) await generate();
        sig=await sign(pair.privateKey,msg);
      }
      original=msg;
      $('signature').value=b64(sig);
      return inspect();
    }
    async function inspect() {
      const msg=utf8(value('message')), sig=base64(value('signature'));
      check(sig.length,'sign');
      let valid,trace;
      if(scheme()===toy) {
        check(sig.length===2);
        ({valid,trace}=await textbook(msg,sig[0]*256+sig[1]));
      } else {
        check(pair,'generate');
        valid=await verify(pair.publicKey,sig,msg);
        trace=[
          step('Digest of current message','تجزئة الرسالة الحالية',hex(await sha(msg))),
          step('Public key fingerprint','بصمة المفتاح العام',hex(await sha(await exported('spki',pair.publicKey)))),
          step('Signature bytes','بايتات التوقيع',hex(sig))
        ];
      }
      const comparison=original?`\n${t('Signed digest','تجزئة الأصل')} · ${hex(await sha(original))}\n${t('Current digest','التجزئة الحالية')} · ${hex(await sha(msg))}\n${same(msg,original)?t('Message unchanged','الرسالة دون تغيير'):t('Message changed','تغيرت الرسالة')}`:'';
      show(`UTF-8 ${msg.length} B → ${sig.length} B · ${rawSignature(scheme())}${comparison}`,trace);
      report(valid?t('Valid signature','توقيع صحيح'):t('Signature rejected','رُفض التوقيع'),!valid);
      return false;
    }
    bind({gen:generate,sign:make,verify:inspect,textbit:()=>{
      check(original,'sign');
      const chars=Array.from(value('message'));
      chars[0]=chars[0]==='X'?'Y':'X';
      $('message').value=chars.join('');
      return inspect();
    }, flip:()=>{
      const sig=base64(value('signature')); check(sig.length,'sign');
      sig[sig.length-1]^=1; $('signature').value=b64(sig); return inspect();
    }});
  });
  for(const name of [pss,rsa,ec]) V3.test(`${name} · m, m′, S′`,async()=>{
    const pair=await pairFor(name), msg=utf8('CipherLab'), sig=await sign(pair.privateKey,msg);
    check(await verify(pair.publicKey,sig,msg));
    check(!await verify(pair.publicKey,sig,utf8('CipherLac')));
    sig[0]^=1;
    check(!await verify(pair.publicKey,sig,msg));
  });
  V3.test('RSA · S = H^d mod n',async()=>{
    const {s,valid}=await textbook(utf8('CipherLab'));
    check(valid&&!(await textbook(utf8('CipherLac'),s)).valid);
  });

  // X.509 DER authoring for a two-certificate RSA/SHA-256 teaching profile.
  function tlv(tag,...parts) {
    const data=join(...parts), n=data.length;
    check(n<=65535,'cert');
    const len=n<128?bytes(n):n<256?bytes(129,n):bytes(130,n>>8,n&255);
    return join(bytes(tag),len,data);
  }
  const seq=(...parts)=>tlv(48,...parts);
  const octets=data=>tlv(4,data);
  const oidHex=data=>tlv(6,unhex(data));
  const algId=seq(oidHex('2A864886F70D01010B'),bytes(5,0));
  const dn=cn=>seq(tlv(49,seq(oidHex('550403'),tlv(12,utf8(cn)))));
  function asnTime(date) {
    const iso=date.toISOString(), year=date.getUTCFullYear();
    const short=year>=1950&&year<2050;
    return tlv(short?23:24,utf8(iso.slice(short?2:0,19).replace(/[-T:]/g,'')+'Z'));
  }
  const ext=(number,body,critical=false)=>seq(oidHex('551D'+number.toString(16).padStart(2,'0')),
    critical?bytes(1,1,255):bytes(),octets(body));
  async function keyId(spki) {
    const key=children(one(spki,48))[1];
    return (await sha(key.body.subarray(1))).slice(0,20);
  }
  async function issue(signer,spki,issuer,subject,ca,issuerId,now,extra=[]) {
    const id=await keyId(spki), serial=random(16);
    serial[0]=(serial[0]&127)||1;
    const extensions=[
      ext(19,ca?seq(bytes(1,1,255),bytes(2,1,0)):seq(),true),
      ext(15,ca?tlv(3,bytes(1,6)):tlv(3,bytes(7,128)),true),
      ext(14,octets(id)),ext(35,seq(tlv(128,issuerId||id)))
    ];
    if(!ca) extensions.push(ext(17,seq(tlv(130,utf8('lab.example')))));
    const validity=seq(asnTime(new Date(now-300000)),asnTime(new Date(now+(ca?730:365)*86400000)));
    const tbs=seq(tlv(160,bytes(2,1,2)),tlv(2,serial),algId,dn(issuer),validity,dn(subject),
      spki,tlv(163,seq(...extensions,...extra)));
    return seq(tbs,algId,tlv(3,bytes(0),await sign(signer,tbs)));
  }
  async function chain(rootName='CipherLab Root',childName='lab.example',extra=[],leafAlgorithm=rsa) {
    const [rootPair,leafPair]=await Promise.all([pairFor(rsa),pairFor(leafAlgorithm)]);
    const caKey=await exported('spki',rootPair.publicKey), leafKey=await exported('spki',leafPair.publicKey);
    const now=Date.now();
    const root=await issue(rootPair.privateKey,caKey,rootName,rootName,true,null,now);
    const leaf=await issue(rootPair.privateKey,leafKey,rootName,childName,false,await keyId(caKey),now,extra);
    return {root,leaf,leafPair};
  }

  // Bound length, child count and depth by parsing only known ASN.1 structures.
  function read(data,offset) {
    const begin=offset, tag=data[offset++], initial=data[offset++];
    check(initial!==undefined&&tag>0&&(tag&31)!==31,'cert');
    let n=initial;
    if(initial>=128) {
      const count=initial&127;
      check(count>=1&&count<=3&&offset+count<=data.length&&data[offset]!==0,'cert');
      n=0;
      for(let i=0;i<count;i++) n=256*n+data[offset++];
      check(n>=128,'cert');
    }
    check(offset+n<=data.length,'cert');
    return {tag,body:data.subarray(offset,offset+n),full:data.subarray(begin,offset+n)};
  }
  function one(data,tag) {
    const node=read(data,0);
    check(node.full.length===data.length&&node.tag===tag,'cert');
    return node;
  }
  function children(node,tag=48,max=128) {
    check(node?.tag===tag,'cert');
    const nodes=[];
    for(let i=0;i<node.body.length;) {
      check(nodes.length<max,'cert');
      const next=read(node.body,i);
      nodes.push(next); i+=next.full.length;
    }
    return nodes;
  }
  function oid(node) {
    check(node.tag===6&&node.body.length>0&&node.body.length<=64,'cert');
    const arcs=[];
    let n=0;
    for (const v of node.body) {
      check(n!==0||v!==128,'cert');
      n=n*128+(v&127); check(Number.isSafeInteger(n),'cert');
      if(!(v&128)) { arcs.push(n); n=0; }
    }
    check(n===0&&arcs.length,'cert');
    const first=Math.min(2,Math.floor(arcs[0]/40));
    arcs[0]-=first*40;
    return [first,...arcs].join('.');
  }
  function dnText(node) {
    const keys={'2.5.4.3':'CN','2.5.4.6':'C','2.5.4.7':'L','2.5.4.8':'ST','2.5.4.10':'O','2.5.4.11':'OU','1.2.840.113549.1.9.1':'emailAddress'};
    return children(node).map(set=>children(set,49).map(attr=>{
      const parts=children(attr);
      check(parts.length===2,'cert');
      const k=oid(parts[0]), s=parts[1];
      const value=s.tag===30?new TextDecoder('utf-16be',{fatal:true}).decode(s.body):
        [12,19,22].includes(s.tag)?text(s.body):'#'+hex(s.full);
      return (keys[k]||k)+'='+JSON.stringify(value);
    }).join(' + ')).join(', ');
  }
  function readTime(node) {
    let raw=text(node.body);
    check((node.tag===23&&raw.length===13)||(node.tag===24&&raw.length===15),'cert');
    if(node.tag===23) raw=(Number(raw.slice(0,2))<50?'20':'19')+raw;
    const a=raw.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/);
    check(a,'cert');
    const date=new Date(Date.UTC(+a[1],+a[2]-1,+a[3],+a[4],+a[5],+a[6]));
    check(date.toISOString().slice(0,19).replace(/[-T:]/g,'')+'Z'===raw,'cert');
    return date.getTime();
  }
  function bits(node) {
    check(node.tag===3&&node.body.length>=2&&node.body[0]<8,'cert');
    check(!(node.body.at(-1)&((1<<node.body[0])-1)),'cert');
    return node.body.subarray(1);
  }
  function extractExtensions(wrapper,cert) {
    const seen=new Set();
    for(const ext of children(one(wrapper.body,48))) {
      const items=children(ext), id=oid(items[0]), value=items.at(-1), critical=items.length===3;
      check(!seen.has(id)&&value.tag===4&&(items.length===2||(critical&&same(items[1].full,bytes(1,1,255)))),'cert');
      seen.add(id);
      const data=value.body;
      cert.extensions.push({id,critical,hex:hex(data)});
      if(id==='2.5.29.19') {
        const parts=children(one(data,48));
        check(parts.length<=2,'cert');
        cert.ca=parts.length>0;
        if(cert.ca) check(same(parts[0].full,bytes(1,1,255)),'cert');
        if(parts[1]) {
          const n=parts[1].body;
          check(parts[1].tag===2&&n.length>0&&n[0]<128&&(n.length===1||n[0]!==0||n[1]>=128),'cert');
        }
        cert.basicCritical=critical;
      } else if(id==='2.5.29.15') {
        const mask=bits(one(data,3));
        check(mask.length<=2&&mask.at(-1)!==0&&!(mask[1]&127),'cert');
        cert.usage=['digitalSignature','contentCommitment','keyEncipherment','dataEncipherment','keyAgreement',
          'keyCertSign','cRLSign','encipherOnly','decipherOnly'].filter((x,i)=>mask[i>>3]&(128>>(i&7)));
      } else if(critical) {
        cert.unknownCritical=true;
      } else if(id==='2.5.29.14') {
        cert.ski=one(data,4).body;
      } else if(id==='2.5.29.35') {
        cert.aki=children(one(data,48)).find(x=>x.tag===128)?.body;
      } else if(id==='2.5.29.17') {
        cert.dnsNames=children(one(data,48)).filter(x=>x.tag===130).map(x=>text(x.body));
      }
    }
  }
  function parseDer(der) {
    check(der.length<=65535,'cert');
    const outer=children(one(der,48));
    check(outer.length===3,'cert');
    const [tbs,alg,sig]=outer, parts=children(tbs);
    let i=0, version=1;
    if(parts[0].tag===160) {
      const v=one(parts[i++].body,2);
      check(v.body.length===1&&v.body[0]<=2,'cert');
      version=v.body[0]+1;
    }
    const serial=parts[i++], algInner=parts[i++], issuer=parts[i++], when=children(parts[i++]), subject=parts[i++], spki=parts[i++];
    check(serial.tag===2&&serial.body.length>0&&serial.body.length<=20&&serial.body[0]<128,'cert');
    check(serial.body[0]!==0||(serial.body.length>1&&serial.body[1]>=128),'cert');
    check(same(alg.full,algInner.full)&&when.length===2&&sig.body[0]===0,'cert');
    const key=children(spki);
    check(key.length===2,'cert'); bits(key[1]);
    const cert={version,serial:hex(serial.body),tbs:tbs.full,subject:dnText(subject),issuer:dnText(issuer),
      subjectDer:subject.full,issuerDer:issuer.full,from:readTime(when[0]),until:readTime(when[1]),
      keyType:oid(children(key[0])[0]),spki:spki.full,signature:bits(sig),alg:alg.full,signatureType:oid(children(alg)[0]),
      extensions:[],usage:[],dnsNames:[]};
    check(cert.from<=cert.until,'cert');
    let last=128;
    for(const part of parts.slice(i)) {
      check(part.tag>last&&[129,130,163].includes(part.tag)&&version>1,'cert');
      last=part.tag;
      if(part.tag===163) {check(version===3,'cert'); extractExtensions(part,cert);}
    }
    return cert;
  }
  function parsePem(input) {
    try {
      check(input.length<96000,'cert');
      const match=input.trim().match(/^-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----$/);
      check(match,'cert');
      return parseDer(base64(match[1]));
    } catch { throw Error('cert'); }
  }
  async function validate(root,leaf,at=Date.now(),leafAlgorithm=rsa) {
    check(Number.isFinite(at),'date');
    for (const c of [root,leaf]) {
      check(!c.unknownCritical,'critical');
      check(same(c.alg,algId)&&c.keyType==='1.2.840.113549.1.1.1'&&c.spki.length<=1200,'profile');
      check(at>=c.from,'future'); check(at<=c.until,'expired');
    }
    check(root.ca&&root.basicCritical&&root.usage.includes('keyCertSign')&&!leaf.ca&&
      leaf.usage.includes('digitalSignature')&&!leaf.usage.includes('keyCertSign'),'ca');
    check(root.subject&&same(root.issuerDer,root.subjectDer)&&same(leaf.issuerDer,root.subjectDer),'issuer');
    for(const c of [root,leaf]) if(c.aki&&root.ski) check(same(c.aki,root.ski),'issuer');
    const importKey=async(der,name=rsa)=>{
      const publicKey=await crypto.subtle.importKey('spki',der,{name,hash:'SHA-256'},false,['verify']);
      const {modulusLength,publicExponent}=publicKey.algorithm;
      check(modulusLength>=2048&&modulusLength<=8192&&publicExponent.length<=8,'profile');
      return publicKey;
    };
    const key=await importKey(root.spki);
    check(await verify(key,root.signature,root.tbs),'self');
    check(await verify(key,leaf.signature,leaf.tbs),'child');
    return importKey(leaf.spki,leafAlgorithm);
  }
  function fields(cert) {
    const labels={'1.2.840.113549.1.1.1':'RSA','1.2.840.113549.1.1.11':'sha256WithRSAEncryption',
      '1.2.840.10045.2.1':'EC','1.2.840.10045.4.3.2':'ecdsa-with-SHA256','1.3.101.112':'Ed25519'};
    return [`X.509 v${cert.version} · ${cert.serial}`,t('Issuer','المُصدِر')+' · '+cert.issuer,
      t('Subject','صاحب الشهادة')+' · '+cert.subject,
      new Date(cert.from).toISOString()+' → '+new Date(cert.until).toISOString(),
      t('Public key','المفتاح العام')+' · '+(labels[cert.keyType]||cert.keyType),
      pem('PUBLIC KEY',cert.spki),t('Usage','الاستخدام')+' · '+(cert.usage.join(', ')||'—'),
      t('Extensions','الامتدادات')+' · '+cert.extensions.map(x=>x.id+(x.critical?t(' (critical)',' (حرج)'):'')+' '+x.hex).join('\n'),
      'DNS · '+(cert.dnsNames.join(' · ')||'—'),t('Signature','التوقيع')+' · '+(labels[cert.signatureType]||cert.signatureType),
      hex(cert.signature)].join('\n');
  }
  V3.page('pki',5,['X.509 and trust','الشهادات وسلسلة الثقة'],
    ['Issue real certificates or paste a PEM certificate to decode its DER fields offline.','أصدر شهادات حقيقية أو الصق شهادة PEM لفك حقول DER محليًا.'],host=>{
    const {$,value,bind,show}=setup(host,`
      <p class="v3-warning">${t('Educational two-certificate RSA/SHA-256 profile. You choose the root. No system trust, revocation or hostname check.','نموذج تعليمي من شهادتين بتوقيع RSA/SHA-256. أنت تختار الجذر دون فحص ثقة النظام أو الإلغاء أو اسم المضيف.')}</p>
      <div class="row">${field(t('Root name','اسم الجذر'),'<input id="caName" maxlength="64" value="CipherLab Root">')}
        ${field(t('Leaf name','اسم الشهادة النهائية'),'<input id="leafName" maxlength="64" value="lab.example">')}
        ${btn('issue',t('Issue chain','إصدار السلسلة'),true)}</div>
      <div class="v3-grid">${['root','leaf'].map(id=>`<div class="stack">
        ${area(id,id==='root'?t('Root CA · PEM','شهادة الجذر · PEM'):t('Leaf certificate · PEM','الشهادة النهائية · PEM'),'',6,96000)}
        <div class="row">${btn('read'+id,t('Parse certificate','تحليل الشهادة'))}${actions(id)}</div></div>`).join('')}</div>
      <div class="row">${field(t('Simulated UTC date · blank uses system clock','تاريخ افتراضي UTC · اتركه فارغًا لاستخدام وقت الجهاز'),'<input type="date" id="date">')}
        ${btn('verify',t('Verify chain','التحقق من السلسلة'),true)}${btn('tamper',t('Flip a signature bit','تغيير بت من التوقيع'))}</div>
      ${actions('report')}`,{root:'root.pem',leaf:'leaf.pem',report:'certificate.txt'});
    function inspect(id) {
      const c=parsePem(value(id));
      show(fields(c));
      return t('Decoded only. Use Verify chain to check signatures.','فُكّ الترميز فقط. استخدم التحقق من السلسلة لفحص التوقيعات.');
    }
    async function verifyChain() {
      const root=parsePem(value('root')),leaf=parsePem(value('leaf'));
      const now=value('date')?Date.parse(value('date')+'T12:00:00Z'):Date.now();
      await validate(root,leaf,now);
      show(fields(leaf),[
        step('Self-signature verified','تم التحقق من التوقيع الذاتي',root.subject),
        step('Linked issuer and leaf signature verified','تم التحقق من المُصدِر وتوقيع الشهادة النهائية',leaf.issuer+' → '+leaf.subject),
        step('Checked validity and usage','فحص الصلاحية والاستخدام',new Date(now).toISOString()+' · '+leaf.usage.join(', '))
      ]);
      return t('Chain passes the local profile checks.','اجتازت السلسلة فحوص النموذج المحلي.');
    }
    bind({issue:async()=>{
      const names=['caName','leafName'].map(id=>value(id).trim().normalize('NFC'));
      check(names.every(s=>s&&s.length<=64&&!/\p{C}/u.test(s))&&names[0]!==names[1]);
      const c=await chain(...names);
      for(const id of ['root','leaf']) $(id).value=pem('CERTIFICATE',c[id]);
      return verifyChain();
    },readroot:()=>inspect('root'),readleaf:()=>inspect('leaf'),verify:verifyChain,tamper:()=>{
      const c=parsePem(value('leaf'));
      c.signature[c.signature.length-1]^=1;
      $('leaf').value=pem('CERTIFICATE',seq(c.tbs,c.alg,tlv(3,bytes(0),c.signature)));
      return verifyChain();
    }});
  });
  V3.test('X.509 · PEM / DER / t ± Δ / issuer / signatures / critical',async()=>{
    const c=await chain(), root=parsePem(pem('CERTIFICATE',c.root)), leaf=parsePem(pem('CERTIFICATE',c.leaf));
    check(leaf.version===3&&leaf.dnsNames[0]==='lab.example'&&leaf.subject==='CN="lab.example"');
    await validate(root,leaf);
    await rejects('expired',()=>validate(root,leaf,leaf.until+1000));
    await rejects('future',()=>validate(root,leaf,leaf.from-1000));
    const flip=(der,index=-1)=>{
      const copy=der.slice(); copy[(index+copy.length)%copy.length]^=1; return parseDer(copy);
    };
    await rejects('self',()=>validate(flip(c.root),leaf));
    await rejects('child',()=>validate(root,flip(c.leaf)));
    await rejects('child',()=>validate(root,flip(c.leaf,leaf.subjectDer.byteOffset+leaf.subjectDer.length-1)));
    await rejects('issuer',()=>validate(root,flip(c.leaf,leaf.issuerDer.byteOffset+leaf.issuerDer.length-1)));
    const unusual=await chain('Root','Leaf',[ext(100,bytes(5,0),true)]);
    await rejects('critical',()=>validate(parseDer(unusual.root),parseDer(unusual.leaf)));
    await rejects('ca',()=>validate(root,root));
    await rejects('issuer',()=>validate(parseDer(unusual.root),leaf));
    await rejects('cert',()=>parsePem(pem('CERTIFICATE',join(c.leaf,bytes(0)))));
    await rejects('cert',()=>parsePem(pem('CERTIFICATE',bytes(48,128,0,0))));
    await rejects('cert',()=>parsePem(pem('CERTIFICATE',c.leaf.slice(0,-1))));
  });

  V3.lesson('oaep',[
    'OAEP randomizes a short input before RSA exponentiation. With RSA-2048 and SHA-256, subtract two 32-byte hashes and two bytes from 256 to get 190 bytes. Generate keys, encrypt a session key and unwrap it with the private key. Use AES-GCM for bulk data. Never share an unencrypted private key.',
    'يضيف OAEP عشوائية للمدخل قبل رفعه لأسّ RSA. مع RSA-2048 وSHA-256 اطرح ضعفي 32 وبايتين من 256 فيتبقى 190 بايتًا. ولّد مفاتيح ثم شفّر مفتاح جلسة واستعده بالمفتاح الخاص. استخدم AES-GCM للبيانات الكبيرة ولا تشارك المفتاح الخاص غير المشفر.'
  ],['Why count UTF-8 bytes?','لماذا نعد بايتات UTF-8؟'],['One character can occupy several bytes.','قد يشغل الحرف الواحد عدة بايتات.']);
  V3.lesson('dh',[
    'Diffie–Hellman establishes a shared secret. For p=23, g=5, compute 5⁶ and 5¹⁵ modulo 23 to send 8 and 19. Each party raises the other share to its own exponent and obtains 2. TLS uses authenticated ephemeral exchanges such as ECDHE. These tiny numbers and anonymous shares are unsafe.',
    'ينشئ ديفي هيلمان سرًا مشتركًا. عند p=23 وg=5 احسب 5⁶ و5¹⁵ بترديد 23 لتبادل 8 و19. يرفع كل طرف ما استلمه لأسّه فيحصل على 2. يستخدم TLS تبادلًا مؤقتًا موثّقًا مثل ECDHE. الأعداد الصغيرة وتبادل القيم بلا توثيق غير آمنين.'
  ],['Does a matching secret establish identity?','هل تطابق السر يثبت الهوية؟'],['No. Authenticate both shares.','لا. وثّق القيم المتبادلة.']);
  V3.lesson('signatures',[
    'A signature links bytes to possession of a private key. Sign a release manifest with PSS and verify before installing. Flip one bit and repeat. Textbook S = H(m)^d mod n lacks secure encoding. Use PSS or ECDSA, check the public key’s owner and encrypt separately for privacy.',
    'يربط التوقيع بايتات الرسالة بحيازة مفتاح خاص. وقّع بيان إصدار بتقنية PSS ثم تحقق قبل التثبيت. اقلب بتًا وكرر التجربة. الصيغة التعليمية S = H(m)^d mod n تفتقر إلى الترميز الآمن. استخدم PSS أو ECDSA وتأكد من هوية صاحب المفتاح وشفّر الرسالة للخصوصية.'
  ],['Does signing hide the message?','هل يخفي التوقيع الرسالة؟'],['No. Encryption provides confidentiality.','لا. يوفّر التشفير السرية.']);
  V3.lesson('pki',[
    'An X.509 certificate binds a name and a public key. A CA signs the DER-encoded certificate body. Issue a pair, verify both signatures and set the date two years ahead. The leaf expires. A TLS client also checks trust anchors, names and policies. Anyone can create a self-signed root.',
    'تربط شهادة X.509 اسمًا بمفتاح عام. توقّع سلطة التصديق جسم الشهادة بترميز DER. أصدر شهادتين وتحقق من التوقيعين وقدّم التاريخ عامين فتتجاوز صلاحية الشهادة النهائية. يتحقق عميل TLS أيضًا من الجذور الموثوقة والأسماء والسياسات. يمكن لأي شخص إنشاء جذر موقّع ذاتيًا.'
  ],['Does a valid self-signature prove trust?','هل يثبت التوقيع الذاتي السليم الثقة؟'],['No. Select the trust anchor independently.','لا. حدّد الجذر الموثوق من مصدر مستقل.']);
  return Object.freeze({utf8,text,hex,unhex,random,bytes,join,same,b64,base64,sha,exported,check,rejects,
    select,area,field,btn,actions,setup,step,ec,rsa,pss,pairFor,sign,verify,chain,parseDer,validate});
})();
