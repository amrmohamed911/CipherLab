'use strict';

(() => {
  const local = {MD5:'md5','SHA-224':'sha224','RIPEMD-160':'ripemd160',
    'SHA3-224':'sha3_224','SHA3-256':'sha3_256','SHA3-384':'sha3_384','SHA3-512':'sha3_512',
    'BLAKE2b':'blake2b','BLAKE2s':'blake2s'};
  const native=['SHA-1','SHA-256','SHA-384','SHA-512'];
  const names=['MD5','SHA-1','SHA-224',...native.slice(1),...Object.keys(local).slice(3),'RIPEMD-160'];
  const macs=native.slice(1).map(n=>'HMAC-'+n);
  V3.digests=names;
  V3.hash=async (name,bytes)=>{
    if(!(bytes instanceof Uint8Array)||bytes.length>64*1024*1024)throw Error('limit');
    if(native.includes(name))return new Uint8Array(await crypto.subtle.digest(name,bytes));
    if(!Object.hasOwn(local,name))throw Error('hash');
    const state=LocalHashes[local[name]].create();
    try{
      const chunk=256*1024;
      for(let i=0;i<bytes.length;i+=chunk){
        state.update(bytes.subarray(i,i+chunk));
        if(i+chunk<bytes.length)await new Promise(r=>setTimeout(r,0));
      }
      return state.digest();
    }finally{state.destroy();}
  };
  V3.mac=async (hash,key,bytes)=>{
    if(!native.slice(1).includes(hash)||!key.length)throw Error('key');
    const secret=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash},false,['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC',secret,bytes));
  };
  function match(x,y){
    if(x.length!==y.length)return false;
    let diff=0;
    for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
    return diff===0;
  }
  function compare(result,expected,name){
    if(!expected.trim())return '';
    let target=expected.trim();
    const pos=target.indexOf(':');
    if(pos>=0){
      if(target.slice(0,pos).trim().toUpperCase()!==name.toUpperCase())return t('Different algorithm','خوارزمية مختلفة');
      target=target.slice(pos+1).trim();
    }
    try{
      if(!target)throw Error();
      const raw=CL.decode(target,/^[a-f0-9]+$/i.test(target)?'hex':'base64');
      if(raw.length!==result.length)return t('Digest length differs','طول البصمة مختلف');
      return match(result,raw)?t('Exact match','تطابق تام'):t('Mismatch','غير متطابق');
    }catch{return t('Invalid digest format','صيغة البصمة غير صالحة');}
  }
  V3.classify=name=>['MD5','SHA-1'].includes(name)?t('Broken collision resistance','مقاومة التصادم مكسورة'):
    name==='RIPEMD-160'?t('Legacy','قديم'):name.startsWith('HMAC')?t('Keyed authentication','مصادقة بمفتاح'):t('Unkeyed digest','بصمة بلا مفتاح');
  V3.page('multihash',4,['Multi-hash & HMAC','تجزئة متعددة وHMAC'],
    ['Compare one text or file across algorithms. An exact match alone cannot establish that a file is safe.',
    'قارن بصمات نص أو ملف واحد. تطابق البصمة وحده لا يثبت أن الملف آمن.'],host=>{
    host.innerHTML=`<section class="panel stack">
      <div class="v3-grid"><label class="field">${t('Text · UTF-8','نص · UTF-8')}<textarea id="mh-input" dir="auto" maxlength="1048576">abc</textarea></label>
      <label class="field">${t('Use a file instead · 64 MiB','استخدم ملفًا بدل النص · 64 ميجابايت')}<input id="mh-file" type="file"><button class="btn sm" type="button" id="mh-clear">${t('Use text','استخدم النص')}</button></label></div>
      <div class="row"><button id="mh-all" class="btn sm">${t('All digests','كل البصمات')}</button><button id="mh-none" class="btn sm">${t('Deselect all','إلغاء التحديد')}</button></div>
      <div class="row">${[...names,...macs].map(n=>`<label class="btn sm"><input type="checkbox" value="${n}" ${n==='SHA-256'?'checked':''}> <bdi>${n}</bdi></label>`).join('')}</div>
      <div class="v3-warning">${t('MD5 and SHA-1 are historical examples. Never use them to resist deliberate collisions.','MD5 وSHA-1 للتاريخ فقط ولا تصلحان لمقاومة التصادم المتعمد.')}</div>
      <div class="v3-grid"><label class="field">${t('HMAC key · hex','مفتاح HMAC · ست عشري')}<input type="password" autocomplete="off" maxlength="1024" id="mh-key" dir="ltr"></label>
        <label class="field">${t('Verify · hex or Base64, optional algorithm prefix','تحقق · ست عشري أو Base64 ويمكن كتابة اسم الخوارزمية أولًا')}<input placeholder="SHA-256: ba78…" id="mh-expected" maxlength="250" dir="ltr"></label></div>
      <div class="row"><button class="btn primary" id="mh-run">${t('Calculate & verify','احسب وتحقق')}</button><button class="btn" id="mh-random">${t('Generate HMAC key','توليد مفتاح HMAC')}</button></div>
      <output id="mh-status" aria-live="polite"></output></section><section id="mh-results" class="stack"></section>`;
    const q=id=>host.querySelector('#mh-'+id),choices=[...host.querySelectorAll('[type=checkbox]')];
    let generation=0;
    function clear(){
      generation++;q('results').replaceChildren();q('status').textContent='';
      q('input').disabled=!!q('file').files.length;
      q('run').disabled=false;
    }
    host.oninput=clear;
    q('clear').onclick=e=>{e.preventDefault();q('file').value='';clear();};
    q('all').onclick=()=>{for(const c of choices)c.checked=names.includes(c.value);clear();};
    q('none').onclick=()=>{for(const c of choices)c.checked=false;clear();};
    q('random').onclick=()=>{q('key').value=CL.hex(crypto.getRandomValues(new Uint8Array(32)));clear();};
    q('run').onclick=async()=>{
      clear();
      const file=q('file').files[0],selected=choices.filter(c=>c.checked).map(c=>c.value);
      const status=q('status'),id=generation,keyed=selected.some(n=>macs.includes(n));
      if(!selected.length)return status.textContent=t('Choose at least one algorithm.','اختر خوارزمية واحدة على الأقل.');
      if(file?.size>64*1024*1024)return status.textContent=t('Maximum file size is 64 MiB.','الحد الأقصى 64 ميجابايت.');
      const key=q('key').value;
      if(keyed&&!/^(?:[a-f0-9]{2})+$/i.test(key))return status.textContent=t('Enter a nonempty hexadecimal key.','أدخل مفتاحًا ست عشريًا بطول زوجي.');
      const rows=[],frames=[],expected=q('expected').value;
      q('run').disabled=true;
      try{
        const bytes=file?new Uint8Array(await file.arrayBuffer()):CL.utf8(q('input').value);
        for(const name of selected){
          if(id!==generation||!host.isConnected)return;
          status.textContent=name+'…';
          const start=performance.now();
          const raw=macs.includes(name)?await V3.mac(name.slice(5),CL.unhex(key),bytes):await V3.hash(name,bytes);
          const ms=performance.now()-start;
          rows.push([name,raw.length*8,raw.length,ms.toFixed(3),V3.classify(name),CL.hex(raw),CL.encode(raw,'base64'),compare(raw,expected,name)]);
          frames.push({title:name,value:bytes.length+' B → '+raw.length+' B\n'+CL.hex(raw)});
        }
        if(id!==generation||!host.isConnected)return;
        status.textContent=bytes.length+' B · '+t('Time includes browser scheduling.','الوقت يشمل انتظار المتصفح.');
        const headings=[t('Algorithm','الخوارزمية'),'bit','B','ms',t('Use','التصنيف'),'Hex','Base64',t('Verification','التحقق')];
        const report=[headings,...rows].map(r=>r.join('\t')).join('\n');
        const target=q('results');
        target.innerHTML=`<div class="row"><button class="btn">${t('Copy all','نسخ الكل')}</button><button class="btn">${t('Download report','تنزيل التقرير')}</button></div>
          <div class="panel v3-table"><table><thead><tr>${headings.map(x=>`<th>${x}</th>`).join('')}<th></th></tr></thead>
          <tbody>${rows.map(row=>`<tr>${row.map((x,i)=>`<td ${i===5||i===6?'dir="ltr" class="mh-code"':''}>${esc(x)}</td>`).join('')}<td><button class="btn sm">${t('Copy hex','نسخ الست عشري')}</button></td></tr>`).join('')}</tbody></table></div><div></div>`;
        const [all,save,...buttons]=target.querySelectorAll('button');
        all.onclick=()=>copy(report);save.onclick=()=>download(report,'digests.tsv');
        buttons.forEach((el,i)=>el.onclick=()=>copy(rows[i][5]));
        V3.trace(target.lastElementChild,frames);
      }catch{if(id===generation)status.textContent=t('Could not read or process the input.','تعذرت قراءة المدخلات أو معالجتها.');}
      finally{if(id===generation)q('run').disabled=false;}
    };
  });
  V3.lesson('multihash',['A digest maps bytes to a fixed number of bits. SHA-256 of abc starts BA78. Compare the whole digest from a trusted source. HMAC applies keyed inner and outer hashes for authentication. A plain digest cannot authenticate its sender.','تحوّل التجزئة البايتات إلى عدد ثابت من البتات. تبدأ بصمة SHA-256 للنص abc بالقيمة BA78. قارنها كاملة بمصدر موثوق. تستخدم HMAC تجزئتين داخلية وخارجية بمفتاح لمصادقة الرسالة، أما البصمة وحدها فلا تثبت المرسل.'],['Can a digest be decrypted?','هل يمكن فك تشفير البصمة؟'],['No. Recalculate it from the candidate bytes.','لا. أعد حسابها من البيانات وقارن النتيجة.']);
  V3.test('HMAC · RFC 4231 §4.2 · SHA-256/384/512',async()=>{
    const input=CL.utf8('Hi There'),key=new Uint8Array(20).fill(11);
    const vectors=['b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
      'afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6',
      '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854'];
    for(const [i,name] of native.slice(1).entries()){
      const actual=await V3.mac(name,key,input);
      if(!match(actual,CL.unhex(vectors[i]))||match(actual,await V3.mac(name,key.slice(1),input))||
        match(actual,await V3.mac(name,key,input.slice(1))))throw Error(name);
    }
  });
  V3.test('MD5 · RFC 1321 / SHA3-256 · abc',async()=>{
    for(const [name,message,expected] of [['MD5','','d41d8cd98f00b204e9800998ecf8427e'],['MD5','abc','900150983cd24fb0d6963f7d28e17f72'],
      ['SHA3-256','abc','3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532']])
      if(!match(await V3.hash(name,CL.utf8(message)),CL.unhex(expected)))throw Error(name);
  });
})();
