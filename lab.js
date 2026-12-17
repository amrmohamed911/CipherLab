'use strict';

// Each lab registers its route, teaching notes and executable checks here.
const V3 = (() => {
  const pages = new Map(), lessons = new Map(), tests = [];
  function page(id,group,title,summary,render) {
    if (pages.has(id) || !/^[a-z][a-z0-9-]*$/.test(id)) throw Error(id);
    pages.set(id,{id,group,title,summary,render});
  }
  function lesson(id,body,question,answer) {
    lessons.set(id,{body,question,answer});
  }
  function test(name,check) { tests.push({name,check}); }
  function unavailable(reason) { return Object.assign(Error(reason),{skip:true}); }
  function trace(host,frames) {
    const wrap=document.createElement('section');
    wrap.className='panel stack v3-player';
    host.replaceChildren(wrap);
    if(!frames.length) return;
    const controls=[['↺',t('Reset','البداية')],['−1',t('Previous step','الخطوة السابقة')],
      ['▶',t('Play','تشغيل')],['Ⅱ',t('Pause','إيقاف مؤقت')],['+1',t('Next step','الخطوة التالية')]];
    wrap.innerHTML=`<div class="row">${controls.map(([symbol,label])=>`<button class="btn sm" title="${label}" aria-label="${label}">${symbol}</button>`).join('')}
      <label>${t('Speed','السرعة')} <select dir="ltr">${[0.5,1,2,4].map(v=>`<option value="${v}" ${v===1?'selected':''}>${v}×</option>`).join('')}</select></label>
      <label>${t('Step','خطوة')} <input type="number" min="1" max="${frames.length}"></label>
      <output dir="ltr"></output></div>
      <input aria-label="${t('Jump to step','انتقل إلى خطوة')}" type="range" min="1" max="${frames.length}" dir="ltr">
      <h3></h3><pre class="v3-output" dir="auto"></pre>`;
    const [reset,prev,play,pause,next]=wrap.querySelectorAll('button');
    const [jump,slider]=wrap.querySelectorAll('input');
    const speed=wrap.querySelector('select'), out=wrap.querySelector('pre');
    let index=0,timer=0;
    function stop(){clearTimeout(timer);timer=0;pause.disabled=true;play.disabled=false;}
    function draw(i){
      index=Math.max(0,Math.min(frames.length-1,Math.trunc(i)||0));
      jump.value=slider.value=index+1;
      wrap.querySelector('output').textContent=`${index+1} / ${frames.length}`;
      wrap.querySelector('h3').textContent=frames[index].title;
      out.textContent=frames[index].value;
      prev.disabled=index===0;
      next.disabled=index===frames.length-1;
      if(next.disabled)stop();
      if(!reduced.matches)out.animate([{opacity:.5,transform:'translateY(3px)'},{opacity:1}],{duration:125});
    }
    function tick(){
      if(!wrap.isConnected || index===frames.length-1)return stop();
      timer=setTimeout(()=>{draw(index+1);tick();},1000/Number(speed.value));
    }
    play.onclick=()=>{if(next.disabled)draw(0);play.disabled=true;pause.disabled=false;tick();};
    pause.onclick=stop;
    reset.onclick=()=>{stop();draw(0);};
    prev.onclick=()=>{stop();draw(index-1);};
    next.onclick=()=>{stop();draw(index+1);};
    jump.onchange=slider.oninput=e=>{stop();draw(+e.target.value-1);};
    stop();draw(0);
  }

  async function checkURL(url) {
    if (!CL.pythonMode) throw Error(t('Local Python server required.','الفحص المباشر يحتاج إلى خادم بايثون المحلي.'));
    const response=await fetch('/api/headers',{method:'POST',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({url,consent:true})});
    const data=await response.json();
    if(!response.ok||data.error)throw Error(t('Check blocked or unavailable. Check the address, network and certificate.','الفحص محظور أو غير متاح. راجع العنوان والاتصال والشهادة.'));
    return data;
  }

  async function verify(update=()=>{}) {
    const results=[];
    function report(item){results.push(item);update(item,results.length);}
    for(const r of await CL.selfTest())report({...r,status:r.pass?'PASS':'FAIL'});
    for(const {name,check} of tests){
      const start=performance.now();
      let status='PASS',error='';
      try{await check();}catch(e){status=e.skip?'NOT TESTED':'FAIL';error=e.message||String(e);}
      report({name,status,error,ms:performance.now()-start});
    }
    return results;
  }
  return {pages,lessons,tests,page,lesson,test,trace,unavailable,verify,checkURL};
})();

(() => {
  V3.page('checks',12,['Verification','لوحة الاختبارات'],['Run the actual tests on this device. Key generation may take a moment.','نفّذ الاختبارات الفعلية على الجهاز. قد يستغرق توليد المفاتيح بعض الوقت.'],host=>{
    host.innerHTML=`<section class="panel stack"><div class="row"><button class="btn primary" id="verify-run">${t('Run all checks','تشغيل كل الاختبارات')}</button>
      <button class="btn" disabled>${t('Download results','تنزيل التقرير')}</button><output role="status"></output></div>
      <div class="v3-table"><table><thead><tr>${[t('Check','الاختبار'),t('Status','الحالة'),'ms',t('Details','التفاصيل')].map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody></tbody></table></div></section>`;
    const [run,save]=host.querySelectorAll('button'),body=host.querySelector('tbody'),status=host.querySelector('output');
    run.onclick=async()=>{
      run.disabled=save.disabled=true;
      body.replaceChildren();
      status.textContent=t('Testing…','جارٍ الاختبار…');
      const counts={PASS:0,FAIL:0,'NOT TESTED':0};
      try{
        const results=await V3.verify(r=>{
          counts[r.status]++;
          const row=body.insertRow();
          row.dataset.status=r.status;
          [r.name,r.status,r.ms.toFixed(2),r.error||'—'].forEach(s=>row.insertCell().textContent=s);
          status.textContent=Object.entries(counts).map(([s,n])=>s+' '+n).join(' · ');
        });
        save.disabled=false;
        save.onclick=()=>download(JSON.stringify(results,null,2),'verification.json');
      }catch(e){status.textContent=e.message;}
      finally{run.disabled=false;}
    };
  });

  V3.page('guide',11,['Field guide & quizzes','الدليل والأسئلة'],['Read the principle, predict an outcome, then try it.','اقرأ الفكرة وتوقّع النتيجة ثم اختبرها.'],host=>{
    host.innerHTML='<div class="row"><a class="btn" href="#learn">'+t('Seven foundation chapters','الفصول السبعة الأساسية')+' ↗</a></div>'+
      Array.from(V3.lessons,([id,item])=>`<article class="panel stack">
      <h2><a href="#${id}">${titleFor(id)} ↗</a></h2><p>${esc(t(...item.body))}</p>
      <details><summary>${esc(t(...item.question))}</summary><p>${esc(t(...item.answer))}</p></details></article>`).join('');
  });
})();

// The authenticated CLAB envelope protects the per-experiment AES key as well as both pixel buffers.
V3.packImage=async({w,h,key,iv,ecb,cbc},password)=>{
  if(!ecb||!cbc||!password)throw Error('image');
  const info={version:1,w,h,channels:'RGBA8',modes:['ECB','CBC'],padding:'zero',
    key:CL.hex(key),iv:CL.hex(iv)};
  return CL.encryptNativeFile(new File([JSON.stringify(info)+'\n',ecb,cbc],'pixels.clim'),password);
};
V3.unpackImage=async(file,password)=>{
  if((file.size??file.length)>9*1024*1024)throw Error('limit');
  const {name,bytes}=await CL.decryptNativeFile(file,password);
  const end=bytes.indexOf(10);
  if(name!=='pixels.clim'||end<1||end>1024)throw Error('format');
  const v=JSON.parse(CL.text(bytes.subarray(0,end)));
  const {w,h}=v,size=Math.ceil(w*h*4/16)*16;
  if(v.version!==1||v.channels!=='RGBA8'||v.padding!=='zero'||JSON.stringify(v.modes)!=='["ECB","CBC"]'||
    ![w,h].every(n=>Number.isInteger(n)&&n>0&&n<=1024)||bytes.length!==end+1+size*2||
    ![v.key,v.iv].every(x=>typeof x==='string'&&/^[0-9a-f]{32}$/i.test(x)))throw Error('format');
  const ecb=bytes.subarray(end+1,end+1+size),cbc=bytes.subarray(end+1+size);
  const key=CL.unhex(v.key),iv=CL.unhex(v.iv);
  const raw=await CL.imageAsync(ecb,key,null,true),other=await CL.imageAsync(cbc,key,iv,true);
  if(!raw.every((b,i)=>b===other[i]&&(i<w*h*4||b===0)))throw Error('pixels');
  return {w,h,raw,key,iv,ecb,cbc,recovered:raw};
};
V3.test('CLIM · RGBA / ECB + CBC / CLAB v1',async()=>{
  const raw=crypto.getRandomValues(new Uint8Array(48));raw.fill(0,36);
  const key=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(16));
  const ecb=await CL.imageAsync(raw,key),cbc=await CL.imageAsync(raw,key,iv);
  const file=await V3.packImage({w:3,h:3,ecb,cbc,key,iv},'demo');
  const restored=await V3.unpackImage(file,'demo');
  if(restored.w!==3||restored.h!==3||!raw.every((b,i)=>restored.raw[i]===b))throw Error('pixels');
  file[file.length-1]^=1;
  try{await V3.unpackImage(file,'demo');}catch(e){if(e.message==='auth')return;throw e;}
  throw Error('tamper');
});
V3.lesson('file',
  ['CLAB derives a key with PBKDF2 and uses AES-GCM to protect bytes and metadata. Encrypt the same file twice and compare salts. Keep the password outside the archive.','تشتق حزمة CLAB مفتاحًا باستخدام PBKDF2 وتحمي الملف وبياناته باستخدام AES-GCM. شفّر نفس الملف مرتين وقارن الملح العشوائي. احتفظ بكلمة المرور خارج الحزمة.'],
  ['What if one header byte changes?','ماذا لو تغير بايت في الترويسة؟'],
  ['Parsing or GCM authentication fails before recovery.','تفشل قراءة التنسيق أو المصادقة قبل استعادة الملف.']);
V3.lesson('image',
  ['One RGBA pixel is four bytes, so four pixels fill an AES block. Slide the split over a repeated pattern. Equal ECB blocks repeat. CBC chains blocks with XOR and still needs authentication.','يشغل البكسل أربعة بايتات، أي أربعة بكسلات في كتلة AES. حرّك الفاصل فوق نمط متكرر. يكرر ECB الكتل المتساوية ويربط CBC الكتل باستخدام XOR مع بقاء الحاجة إلى المصادقة.'],
  ['Which export preserves the experiment?','أي صيغة تحفظ التجربة؟'],
  ['Use the password-protected CLIM package. A PNG preview changes alpha.','استخدم حزمة CLIM المحمية بكلمة مرور. تغيّر معاينة PNG قناة الشفافية.']);
V3.lesson('integrity',
  ['Compute SHA-256 over the downloaded bytes. Compare all 64 hex digits with an independently trusted reference. A changed newline also changes the bytes.','احسب SHA-256 للملف وقارن الخانات الست عشرية الـ64 بمرجع موثوق ومستقل. حتى تغيير نهاية سطر يغيّر البايتات.'],
  ['Does a digest prove authorship?','هل تثبت البصمة هوية المؤلف؟'],
  ['No. Verify a signature against an authenticated public key.','لا. تحقّق من توقيع باستخدام مفتاح عام موثوق.']);
V3.lesson('comparison',
  ['Compare the same byte input on one device. For example, a 16-byte block and a padded text message do different work. Repeat runs in the benchmark lab.','قارن نفس البايتات على جهاز واحد. تختلف عملية معالجة كتلة من 16 بايتًا عن تشفير رسالة مع حشو. كرّر التجربة في معمل القياس.'],
  ['Why record the mode?','لماذا نسجل وضع التشغيل؟'],
  ['Padding, authentication tags and setup affect time and size.','يؤثر الحشو ووسم المصادقة والتهيئة على الوقت والحجم.']);
V3.lesson('avalanche',
  ['Flip one bit, run the same operation twice, then count ones in the XOR of both outputs. For example, 64 changed bits in 128 equals 50%.','اقلب بتًا واحدًا ونفّذ العملية على المدخلين ثم عدّ الآحاد في ناتج XOR. تغيّر 64 بتًا من 128 يعني نسبة 50٪.'],
  ['Does one 50% result prove security?','هل نتيجة واحدة بنسبة 50٪ تثبت الأمان؟'],
  ['No. The measurement depends on the input, key and bit position.','لا. تتأثر النتيجة بالمدخل والمفتاح وموضع البت.']);
