// Measure the local engine only. Never mix network latency into an algorithm trial.
(() => {
  'use strict';
  const ciphers = [
    ['S-DES','sdes',10,8,2], ['DES','des',64,64,16],
    ['3DES · 2K','tdes',128,64,48], ['3DES · 3K','tdes',192,64,48],
    ['AES-128','aes',128,128,10], ['AES-192','aes',192,128,12], ['AES-256','aes',256,128,14]
  ].map(([name,id,key,block,rounds])=>({name,id,key,block,rounds,family:0}));
  // Bits per compression block (or sponge rate), then rounds per block/permutation.
  const hashParams = {
    'MD5':[512,'4 × 16'],'SHA-1':[512,80],'SHA-224':[512,64],'SHA-256':[512,64],
    'SHA-384':[1024,80],'SHA-512':[1024,80],'SHA3-224':[1152,24],'SHA3-256':[1088,24],
    'SHA3-384':[832,24],'SHA3-512':[576,24],'BLAKE2b':[1024,12],'BLAKE2s':[512,10],
    'RIPEMD-160':[512,'2 × 80']
  };
  const hashes = V3.digests.map(name=>{
    const [block,rounds]=hashParams[name];
    return {name,key:0,block,rounds,family:1};
  });
  const jobs = [...ciphers,...hashes,{name:'HMAC-SHA-256',key:256,block:512,rounds:64,family:2}];
  const defaults = length => Uint8Array.from({length},(_,i)=>i);
  const sampleKey = task => task.id==='sdes'?CL.unhex('0282'):defaults(task.key/8);
  const labels = () => [t('Block encryption','تشفير الكتل'),t('Digest','التجزئة'),t('Keyed authentication','المصادقة بمفتاح')];
  const classification = task => task.family ? V3.classify(task.name) :
    task.id==='aes' ? t('ECB · teaching only','ECB · للتعليم فقط') : t('Obsolete or toy','قديم أو تعليمي');
  const warnings = () => t('S-DES is a toy. DES, 3DES, ECB, MD5 and SHA-1 are unsuitable for new protection. All example keys here are public.',
    'شفرة S-DES تعليمية. لا تستخدم DES أو 3DES أو ECB أو MD5 أو SHA-1 لحماية بيانات جديدة. مفاتيح الأمثلة هنا علنية.');

  async function operate(task,data,key) {
    if(task.family===1) return V3.hash(task.name,data);
    if(task.family===2) return V3.mac('SHA-256',key,data);
    const output=new Uint8Array(data.length);
    const size=task.block/8;
    for(let i=0;i<data.length;i+=size) output.set(CL.block(task.id,data.subarray(i,i+size),key),i);
    return output;
  }

  async function measure(task,data,runs) {
    const key=sampleKey(task);
    const warmup=await operate(task,data,key);
    const times=[];
    for(let i=0;i<runs;i++) {
      const start=performance.now();
      const bytes=await operate(task,data,key);
      times.push(performance.now()-start);
      if(!warmup.every((byte,j)=>bytes[j]===byte) || warmup.length!==bytes.length) throw Error(task.name);
    }
    const median=times.slice().sort((a,b)=>a-b)[Math.floor(runs/2)];
    return {input:data.length,output:warmup.length,times,median};
  }

  V3.page('bench',10,['Performance comparison','مقارنة الأداء'],
    ['Measure the same bytes on this device. Compare implementations within each group, never security by speed.',
    'قِس معالجة البايتات نفسها على جهازك. قارن التنفيذ داخل كل مجموعة، ولا تستدل على الأمان من السرعة.'],host=>{
    const runtime=navigator.userAgent+' · '+t('Logical processors','المعالجات المنطقية')+' '+(navigator.hardwareConcurrency||'—');
    host.innerHTML=`<section class="panel stack">
      <p class="v3-warning">${warnings()}</p>
      <label class="field">${t('Shared input · UTF-8 · 16 to 256 bytes, multiples of 16','مدخل مشترك · UTF-8 · من 16 إلى 256 بايت بمضاعفات 16')}
        <textarea id="bench-text" dir="auto" rows="2" maxlength="256">CipherLab demo 1</textarea></label>
      <div class="row">
        <label>${t('Measured trials','عدد القياسات')} <select id="bench-count">${[5,9,15].map(n=>`<option>${n}</option>`).join('')}</select></label>
        <button id="bench-run" class="btn primary">${t('Run comparison','ابدأ المقارنة')}</button>
        <button id="bench-save" class="btn" disabled>${t('Download measurements','تنزيل القياسات')}</button>
      </div>
      <output id="bench-status" role="status"></output>
      <p>${t('One untimed warm-up per row, then the median in milliseconds. Timings include key setup for each block or MAC and exclude key generation. Zero may reflect timer resolution. Computation stays in this browser.',
        'إحماء واحد لكل صف خارج القياس، ثم وسيط الزمن بالمللي ثانية. يتضمن الزمن إعداد المفتاح لكل كتلة أو رمز مصادقة دون توليد المفتاح. قد تعود قراءة الصفر لدقة المؤقت. تُجرى الحسابات داخل المتصفح.')} </p>
      <p class="muted">${esc(runtime)}</p>
      <p class="muted">${t('Block ciphers use independent blocks without padding. Key bits include DES parity. DES uses 56 effective key bits per component. SHA-3 reports the absorption rate. RIPEMD-160 uses two parallel lines of 80 steps. HMAC reports rounds per SHA-256 compression.',
        'تُشفّر الكتل مستقلة بلا حشو. يشمل طول المفتاح بتات التكافؤ في DES وله 56 بت فعليًا لكل مكوّن. يوضح SHA-3 معدل الامتصاص. يستخدم RIPEMD-160 مسارين متوازيين من 80 خطوة. يوضح HMAC جولات كل ضغط في SHA-256.')}</p>
    </section><div id="bench-report" class="stack"></div>`;
    const find=id=>host.querySelector('#bench-'+id);
    const start=find('run'),save=find('save'),source=find('text'),count=find('count'),status=find('status'),report=find('report');
    source.oninput=count.onchange=()=>{
      report.replaceChildren();
      status.textContent='';
      save.disabled=true;
    };
    const headings=[t('Algorithm','الخوارزمية'),t('Median ms','الوسيط ms'),t('Input B','الدخل B'),t('Output B','الخرج B'),
      t('Key bits','بتات المفتاح'),t('Block / rate bits','بتات الكتلة أو المعدل'),t('Digest / MAC bits','بتات البصمة أو الرمز'),
      t('Rounds / steps','الجولات أو الخطوات'),t('Mode','النمط'),t('Classification','التصنيف')];
    start.onclick=async()=>{
      const data=CL.utf8(source.value),runs=Number(count.value);
      status.className='v3-error';
      if(!data.length || data.length>256 || data.length%16 || ![5,9,15].includes(runs)) {
        status.textContent=data.length+' B · '+t('Choose a whole number of 16-byte blocks, up to 16 blocks.','أدخل عددًا صحيحًا من كتل 16 بايت بحد أقصى 16 كتلة.');
        return;
      }
      source.disabled=count.disabled=start.disabled=save.disabled=true;
      status.className='';
      report.replaceChildren();
      const rows=[];
      try {
        for(const task of jobs) {
          if(!host.isConnected) return;
          status.textContent=task.name+' · '+(rows.length+1)+' / '+jobs.length;
          await new Promise(resolve=>setTimeout(resolve,0));
          const {input,output,times,median}=await measure(task,data,runs);
          const fields=[task.name,median.toFixed(4),input,output,task.key||'—',task.block,
            task.family?output*8:'—',task.rounds,task.family?labels()[task.family]:'ECB',classification(task)];
          rows.push({category:labels()[task.family],fields,times});
        }
        report.innerHTML=labels().map(label=>`<section class="panel stack"><h2>${label}</h2>
          <div class="v3-table" tabindex="0" role="region" aria-label="${label}"><table style="min-width:860px">
          <thead><tr>${headings.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
          <tbody>${rows.filter(row=>row.category===label).map(row=>`<tr>${row.fields.map((value,i)=>i?
            `<td>${esc(value)}</td>`:`<th scope="row" dir="ltr">${esc(value)}</th>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('');
        save.onclick=()=>download(JSON.stringify({runtime,runs,headings,rows},null,2),'cipherlab-bench.json');
        save.disabled=false;
        status.textContent=rows.length+' × '+runs+' · '+t('Complete','اكتمل القياس');
      } catch(error) {
        status.className='v3-error';
        status.textContent=t('Measurement failed for ','تعذر القياس عند ')+(jobs[rows.length]?.name||'')+' · '+error.name;
      } finally { source.disabled=count.disabled=start.disabled=false; }
    };
  });

  async function states(task,data,key) {
    if(task.family) return [{label:task.name,value:await operate(task,data,key)}];
    const steps=[];
    const output=CL.block(task.id,data,key,false,steps);
    const records=[];
    if(task.id==='sdes'){
      for(const step of steps.filter(s=>['IP','fK'].includes(s.op))) {
        records.push({label:step.op+(step.round||''),value:CL.decode(step.output,'binary')});
      }
    } else if(task.id==='aes') {
      for(const step of steps.filter(s=>s.op==='AddRoundKey')) {
        records.push({label:'AddRoundKey '+step.round,value:CL.unhex(step.output)});
      }
    } else {
      for(const step of steps) {
        const label=step.stage?step.stage+' · '+step.direction+' · ':'';
        if(step.round===1) records.push({label:label+'IP',value:CL.unhex(step.input)});
        records.push({label:label+'R'+step.round,value:CL.unhex(step.output)});
        if(step.round===16) records.push({label:label+'FP',value:CL.unhex(step.final)});
      }
    }
    if(task.id==='sdes') records.push({label:'IP⁻¹',value:output});
    if(CL.hex(records.at(-1).value)!==CL.hex(output)) throw Error('trace');
    return records;
  }

  async function avalanche(task,data,key,index) {
    const flipped=CL.flipBit(data,index);
    const [original,modified]=await Promise.all([states(task,data,key),states(task,flipped,key)]);
    const rounds=original.map(({label,value},n)=>({
      label,first:CL.hex(value),second:CL.hex(modified[n].value),...CL.differences(value,modified[n].value)
    }));
    return {flipped,rounds};
  }

  V3.page('bits',10,['Bit diffusion','انتشار أثر البت'],
    ['Flip exactly one bit and compare the outputs. This measures one example and cannot establish cryptographic strength.',
    'اقلب بتًا واحدًا وقارن النواتج. تقيس التجربة حالة واحدة ولا تثبت قوة الخوارزمية.'],host=>{
    host.innerHTML=`<section id="bit-editor" class="panel stack">
      <p class="v3-warning">${warnings()}</p>
      <div class="v3-grid">
        <label class="field">${t('Algorithm','الخوارزمية')}<select id="bit-job" dir="ltr">${jobs.map((task,i)=>`<option value="${i}" ${task.name==='AES-128'?'selected':''}>${task.name}</option>`).join('')}</select></label>
        <label class="field">${t('Flip index · zero starts at the most significant bit','موضع القلب · الصفر للبت الأعلى أهمية')}<input id="bit-pos" type="number" min="0" step="1" value="0"></label>
        <label class="field">${t('Input · Hex','المدخل · Hex')}<input autocomplete="off" spellcheck="false" class="mono" id="bit-source" maxlength="512"></label>
        <label class="field"><span id="bit-label"></span><input autocomplete="off" spellcheck="false" class="mono" id="bit-key" maxlength="64"></label>
      </div>
      <p id="bit-hint"></p>
      <div class="row"><button id="bit-run" class="btn primary">${t('Flip and compare','اقلب وقارن')}</button>
        <button id="bit-random" class="btn">${t('Random position','موضع عشوائي')}</button>
        <button id="bit-save" class="btn" disabled>${t('Download states','تنزيل الحالات')}</button></div>
      <output id="bit-status" role="status"></output>
    </section><div id="bit-report" class="stack"></div>`;
    const find=id=>host.querySelector('#bit-'+id);
    const select=find('job'),source=find('source'),key=find('key'),position=find('pos'),save=find('save'),status=find('status'),report=find('report');
    let ticket=0;
    function clear() {
      ticket++;
      report.replaceChildren();
      status.textContent='';
      save.disabled=true;
      position.max=Math.max(0,source.value.replace(/\s/g,'').length*4-1);
    }
    find('editor').oninput=clear;
    select.onchange=()=>{
      const task=jobs[Number(select.value)];
      source.value=CL.hex(defaults(task.family?16:task.block/8));
      key.closest('label').hidden=!task.key;
      key.value=task.key?CL.hex(sampleKey(task)):'';
      find('label').textContent=t('Public test key · Hex','مفتاح تجربة علني · Hex')+' · '+task.key+t(' bits',' بت');
      position.value=0;
      clear();
      const hint=task.family?t('Enter 1–256 bytes. The digest and MAC interfaces expose the final output only.','أدخل من 1 إلى 256 بايت. واجهات البصمة والمصادقة تعرض الناتج النهائي فقط.'):
        t('Enter one raw block of ','أدخل كتلة خام بطول ')+task.block/8+t(' bytes. Inspect a round to update the bit grids.',' بايت. اختر جولة لتحديث شبكات البتات.');
      find('hint').textContent=hint+(task.id==='sdes'?t(' Enter a key between 0000 and 03FF.',' أدخل مفتاحًا من 0000 إلى 03FF.'):'');
    };
    select.onchange();

    function renderRound(node,round) {
      const {label,aa,bb,changed,count,ratio}=round;
      function grid(title,bits,hex) {
        const cols=bits.length<=64?8:16;
        return `<div class="stack"><div class="lab-gridtitle">${title}<p class="mono">${hex}</p></div>
          <div class="lab-bits" style="--cols:${cols};width:100%" dir="ltr">${Array.from(bits,(bit,i)=>
          `<span title="${i}" style="--wave:${i%cols}" class="${changed[i]?'diff':''}">${bit}</span>`).join('')}</div></div>`;
      }
      node.innerHTML=`<h2 dir="ltr">${label} · ${count} / ${aa.length} · ${ratio.toFixed(2)}%</h2>
        <p>${t('Changed bits are red. Positions start at zero.','البتات المتغيرة باللون الأحمر. يبدأ الترقيم من صفر.')}</p>
        <div class="v3-grid">${grid(t('Reference','الأصل'),aa,round.first)}${grid(t('One bit flipped','بعد قلب بت واحد'),bb,round.second)}</div>
        <details><summary>${t('Changed positions','المواضع المتغيرة')}</summary><p dir="ltr">${changed.flatMap((v,i)=>v?[i]:[]).join(', ')||'—'}</p></details>`;
    }

    async function run(random) {
      clear();
      const request=ticket,task=jobs[Number(select.value)];
      status.className='v3-error';
      let data,raw;
      try {
        data=CL.unhex(source.value);
        raw=CL.unhex(key.value);
      } catch {
        status.textContent=t('Use complete hexadecimal pairs.','أدخل أزواج أرقام ست عشرية كاملة.');
        return;
      }
      if(!data.length || data.length>256 || (!task.family && data.length!==task.block/8) ||
         raw.length!==Math.ceil(task.key/8) || (task.id==='sdes' && raw[0]>3)) {
        status.textContent=t('Check the block and key sizes.','راجع طولي الكتلة والمفتاح.');
        return;
      }
      if(random) {
        const n=data.length*8,limit=65536-65536%n;
        let value;
        do { value=crypto.getRandomValues(new Uint16Array(1))[0]; } while(value>=limit);
        position.value=value%n;
      }
      const index=position.valueAsNumber;
      if(!Number.isInteger(index)||index<0||index>=data.length*8) {
        status.textContent=t('Use an index from 0 to ','اختر موضعًا من 0 إلى ')+(data.length*8-1);
        return;
      }
      try {
        const {flipped,rounds}=await avalanche(task,data,raw,index);
        if(ticket!==request||!host.isConnected) return;
        const final=rounds.at(-1);
        status.className='';
        status.textContent=t('Final output difference','فرق الناتج النهائي')+' · '+final.count+' / '+final.aa.length+' · '+final.ratio.toFixed(2)+'%';
        report.innerHTML=`<section class="panel stack">
          <p class="mono">${CL.hex(data)} → ${CL.hex(flipped)}</p>
          ${rounds.length>1?`<label class="field">${t('Inspect state','استكشف الحالة')}<select id="bit-round" dir="ltr">${rounds.map((r,i)=>`<option value="${i}">${r.label} · ${r.count} / ${r.aa.length}</option>`).join('')}</select></label>
          <svg role="img" aria-label="${t('Changed fraction across states','نسبة التغيّر عبر الحالات')}" viewBox="0 0 600 96" width="100%">
            ${rounds.map((r,i)=>`<rect x="${i*600/rounds.length}" y="${96-r.ratio*.96}" width="${600/rounds.length-2}" height="${r.ratio*.96}" rx="2" fill="var(--accent)"><title>${r.label} · ${r.ratio.toFixed(2)}%</title></rect>`).join('')}
            <path d="M0 48H600" stroke="var(--muted)" stroke-dasharray="5 6"/>
          </svg>`:''}<div class="stack" id="bit-grid"></div></section>`;
        if(rounds.length>1) {
          const slider=find('round');
          slider.value=rounds.length-1;
          slider.onchange=()=>renderRound(find('grid'),rounds[Number(slider.value)]);
        }
        renderRound(find('grid'),final);
        save.disabled=false;
        save.onclick=()=>download(JSON.stringify({algorithm:task.name,index,original:CL.hex(data),flipped:CL.hex(flipped),
          states:rounds.map(({label,first,second,count,ratio})=>({label,first,second,count,ratio}))},null,2),'cipherlab-bits.json');
      } catch(error) { if(request===ticket)status.textContent=t('Could not compare these states.','تعذّرت مقارنة الحالات.')+' · '+error.name; }
    }
    find('run').onclick=()=>run(false);
    find('random').onclick=()=>run(true);
  });

  V3.lesson('bench',
    ['Use a warm-up and repeat the same operation with identical bytes. The median of 2, 4 and 90 ms is 4 ms. This reduces sensitivity to a single interruption. Compare like operations on the same device. Encryption, hashing and authentication answer different questions.',
    'نفّذ جولة إحماء، ثم كرر العملية للبايتات نفسها. وسيط 2 و4 و90 مللي ثانية هو 4، مما يقلل أثر التوقف العارض. قارن عمليات متماثلة على الجهاز نفسه. للتشفير والتجزئة والمصادقة أهداف مختلفة.'],
    ['Does a faster median imply stronger protection?','هل يعني انخفاض الوسيط حماية أقوى؟'],
    ['No. It measures elapsed time under these conditions.','لا، إنه يقيس الزمن في هذه الظروف.']);
  V3.lesson('bits',
    ['Hamming distance counts ones after XOR. For 0101 and 1100 the XOR is 1001, giving 2/4 = 50%. Flip only one input bit and hold the key fixed. AES intermediate states show diffusion. A single result is no proof of security.',
    'تحسب مسافة هامنج عدد الواحدات بعد XOR. عند مقارنة 0101 و1100 نجد 1001، أي 2 من 4 بنسبة 50٪. اقلب بتًا واحدًا وثبّت المفتاح. توضح حالات AES الانتشار، ولا تثبت نتيجة واحدة الأمان.'],
    ['What changes between trials?','ما الذي يتغير بين التجربتين؟'],
    ['Exactly one input bit, with the same key and algorithm.','بت واحد في المدخل مع ثبات المفتاح والخوارزمية.']);

  V3.test('Benchmark · median',async()=>{
    const row=await measure(ciphers[4],defaults(16),5);
    if(row.output!==16 || row.times.length!==5 || [...row.times].sort((a,b)=>a-b)[2]!==row.median) throw Error('median');
  });
  V3.test('Avalanche · XOR',async()=>{
    for(const task of jobs) {
      const data=defaults(task.family?16:task.block/8);
      const {flipped,rounds}=await avalanche(task,data,sampleKey(task),3);
      if(CL.differences(data,flipped).count!==1 || (data[0]^flipped[0])!==16) throw Error(task.name);
      for(const round of rounds) {
        const a=CL.unhex(round.first),b=CL.unhex(round.second);
        let count=0;
        for(let i=0;i<a.length;i++) {
          let mask=a[i]^b[i];
          while(mask){count++; mask&=mask-1;}
        }
        if(round.count!==count || round.ratio!==100*count/(8*a.length)) throw Error(task.name+' · '+round.label);
      }
    }
  });
})();
