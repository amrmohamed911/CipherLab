// Interactive views for the algorithms generated from algorithms.py.
(() => {
  'use strict';

  const field = (text,widget) => `<label class="field">${text}${widget}</label>`;
  const input = (id,value,attrs='') =>
    `<input id="cc-${id}" class="mono" spellcheck="false" autocomplete="off" value="${value}" ${attrs}>`;
  const select = (id,choices) => `<select id="cc-${id}">${choices.map(([value,label]) =>
    `<option value="${value}">${label}</option>`).join('')}</select>`;
  const button = (id,label,primary=false) =>
    `<button type="button" class="btn${primary?' primary':''}" id="cc-${id}">${label}</button>`;
  const random = bytes => CL.hex(crypto.getRandomValues(new Uint8Array(bytes)));
  const untrusted = () => t('For teaching only. Do not use this cipher to protect private data.',
    'للتعليم فقط. لا تستخدم هذه الشفرة لحماية البيانات الخاصة.');

  function explainError(error) {
    const messages = {
      empty:['Enter input first.','أدخل البيانات أولًا.'],
      keyword:['Use 1–128 letters A–Z only.','استخدم من 1 إلى 128 حرفًا لاتينيًا فقط.'],
      affine:['Enter integers. The greatest common divisor of a and 26 must be 1.','أدخل عددين صحيحين. يجب أن يكون القاسم المشترك الأكبر بين a و26 هو 1.'],
      rails:['Choose an integer from 2 to 32.','اختر عددًا صحيحًا من 2 إلى 32.'],
      sdeskey:['Enter a 10-bit binary key.','أدخل مفتاحًا ثنائيًا من 10 بتات.'],
      sdesdata:['Enter exactly eight bits.','أدخل ثمانية بتات بالضبط.'],
      block:['Check block size and padding. A raw block must match the selected size exactly.','راجع حجم الكتلة والحشو. يجب أن يطابق طول الكتلة المفردة الحجم المختار.'],
      hex:['Enter complete pairs of hexadecimal digits.','أدخل أزواجًا كاملة من الأرقام الست عشرية.'],
      base64:['Check the Base64 data.','راجع بيانات Base64.'],
      key:['Key length must match your selection.','طول المفتاح لا يطابق اختيارك.'],
      iv:['IV length must match the block size.','طول متجه التهيئة يجب أن يطابق حجم الكتلة.'],
      index:['Choose an existing block, starting at 1.','اختر رقم كتلة موجودة بدايةً من 1.'],
      counter:['Counter overflow. Choose an earlier starting value.','تجاوز العداد الحد. اختر قيمة بداية أصغر.'],
      auth:['Authentication failed. Check the key, associated data and ciphertext.','فشل التحقق. راجع المفتاح والبيانات المصاحبة والنص المشفر.'],
      limit:['Use at most 4,096 bytes in this step-by-step lab.','استخدم حتى 4096 بايت في مختبر الخطوات.'],
      invalid:['Invalid ciphertext, padding or encoding. Try hexadecimal for binary plaintext.','النص المشفر أو الحشو أو الترميز غير صالح. جرّب العرض الست عشري للبيانات الثنائية.'],
      dependency:['Python needs the cryptography package. The offline page also supports this mode.','يلزم تثبيت مكتبة cryptography لبايثون. يمكنك أيضًا استخدام الوضع المحلي في المتصفح.']
    };
    return t(...(messages[error.message] || ['Cannot complete this operation. Check your data and browser support.','تعذّر إتمام العملية. راجع البيانات ودعم المتصفح.']));
  }

  function classicalTrace(steps,id,decrypt) {
    return steps.map((s,i)=>{
      if(id==='sdes') return {
        title:(s.round ? t('Round ','الجولة ')+s.round+' · ' : '')+s.op,
        value:s.input+' → '+s.output
      };
      if(id==='rail') return {
        title:t('Rail ','المسار ')+(s.row+1)+' · '+t('Column ','العمود ')+(s.column+1),
        value:JSON.stringify(s.letter)
      };
      const title=t('Character ','الحرف ')+(i+1)+' · '+s.input+' → '+s.output;
      if(s.x<0) return {title, value:t('Unchanged. No key letter consumed.','بدون تغيير. لا يتحرك موضع المفتاح.')};
      const prefix=id==='vigenere' ? s.keyword+' = '+s.b+'\n' : '';
      const operation=decrypt ? s.inverse+' × ('+s.x+' − '+s.b+')' : '('+s.a+' × '+s.x+' + '+s.b+')';
      return {title, value:prefix+operation+' mod 26 = '+s.y};
    });
  }

  function railMap(node,steps,rails) {
    const sample=steps.slice(0,36);
    const lines=Array.from({length:rails},(_,row)=>sample.map(s=>
      s.row===row ? (s.letter===' '?'␣':s.letter==='\n'?'↵':s.letter) : '·').join(' '));
    const caption=document.createElement('p');
    caption.textContent=t('Zigzag · first ','المسار المتعرج · أول ')+sample.length+t(' characters',' حرفًا');
    const grid=document.createElement('pre');
    grid.dir='ltr';
    grid.style.overflow='auto';
    grid.style.color='var(--accent)';
    grid.textContent=lines.join('\n');
    node.replaceChildren(caption,grid);
  }

  function blockTrace(steps,aes,decrypt,gcm) {
    const first=steps[0],last=steps.at(-1);
    const phases={SubBytes:'استبدال البايتات',ShiftRows:'إزاحة الصفوف',MixColumns:'مزج الأعمدة',
      AddRoundKey:'إضافة مفتاح الجولة',InvShiftRows:'عكس إزاحة الصفوف',InvSubBytes:'عكس استبدال البايتات',InvMixColumns:'عكس مزج الأعمدة'};
    const result=steps.map(s=>{
      const round=t('Round ','الجولة ')+s.round;
      if(aes) return {title:round+' · '+t(s.op,phases[s.op]),
        value:s.input+' → '+s.output+(s.op==='AddRoundKey'?'\nK = '+s.roundKey:'')};
      const stage=s.stage ? t('Stage ','المرحلة ')+s.stage+' · '+s.direction+' · ' : '';
      return {title:stage+round, value:[
        'L = '+s.left+'   R = '+s.right,'K = '+s.subkey,'E(R) = '+s.expanded,'⊕ = '+s.xor,
        'S = '+s.sbox,'P = '+s.permutation,'L′ ‖ R′ = '+s.output,...(s.round===16?['FP = '+s.final]:[])
      ].join('\n')};
    });
    if(first.iv) {
      result.unshift({title:t('Selected block and chaining value','الكتلة المختارة وقيمة الربط'),
        value:first.mode.toUpperCase()+'\n'+first.chunk+'\nIVᵢ = '+first.iv});
      result.push({title:t('Selected block before removing padding','الكتلة المختارة قبل إزالة الحشو'),value:last.result});
    }
    if(gcm) result.unshift({title:t('First GCM counter · AES before XOR','عدّاد GCM الأول · تشفير AES قبل XOR'),value:first.input});
    return result;
  }

  function setupModes(find) {
    const choice=find('algorithm'),mode=find('mode'),key=find('key'),iv=find('iv');
    const settings=()=>{
      const [id,width]=choice.value.split('-');
      const bits=Number(width);
      return {id,bits,size:id==='aes'?16:8,mode:mode.value};
    };
    const show=(name,on)=>{find(name).closest('label').hidden=!on;};
    function updateWarning() {
      const {id,mode}=settings();
      const alerts=[];
      if(id==='tdes') alerts.push(t('Historical 3DES. NIST withdrew SP 800-67 Rev. 2 on 1 January 2024. Do not use TDEA for new protection.',
        'شفرة 3DES تاريخية. سحب NIST المعيار SP 800-67 Rev. 2 في 1 يناير 2024. لا تستخدمها لحماية بيانات جديدة.'));
      if(id==='des') alerts.push(t('DES has only 56 effective key bits. ','طول مفتاح DES الفعلي 56 بت فقط. ')+untrusted());
      if(mode==='ecb') alerts.push(t('ECB reveals repeated plaintext blocks.','يكشف ECB تكرار كتل النص الأصلي.'));
      if(mode!=='gcm') alerts.push(t('No authentication. A decrypted result cannot prove integrity. Use AES-GCM for authenticated encryption.',
        'لا توجد مصادقة. لا يثبت فك التشفير سلامة الرسالة. استخدم AES-GCM للمصادقة.'));
      if(id!=='aes') {
        const warning={
          weak:t('Weak DES key.','مفتاح DES ضعيف.'),semiweak:t('Semi-weak DES key.','مفتاح DES شبه ضعيف.'),
          single:t('Adjacent equivalent keys reduce this operation to DES.','مفتاحان متجاوران متكافئان يختزلان العملية إلى DES.'),
          double:t('K₁ and K₃ are equivalent. This is two-key EDE.','المفتاحان الأول والثالث متكافئان. هذه عملية EDE بمفتاحين.')
        };
        try { for(const issue of CL.desWarnings(CL.unhex(key.value))) alerts.push(warning[issue]); }
        catch { /* Key length is checked when the operation runs. */ }
      }
      find('warning').textContent=alerts.join(' ');
      find('warning').hidden=!alerts.length;
    }
    function updateMode() {
      const {id,bits,size,mode}=settings();
      const usesIV=['cbc','ctr','cfb','ofb'].includes(mode);
      const messages={
        block:t('One block, no padding.','كتلة واحدة بلا حشو.'),
        ecb:t('Each block is encrypted independently.','تُشفّر كل كتلة بشكل مستقل.'),
        cbc:t('XOR each plaintext block with the previous ciphertext. The first uses a random IV.','امزج كل كتلة مع الكتلة المشفرة السابقة بعملية XOR. تبدأ الأولى بمتجه عشوائي.'),
        ctr:t('Encrypt successive big-endian counters and XOR with the message. Never reuse a counter under this key.','شفّر العدادات المتتالية بدءًا بالبايت الأعلى ثم ادمجها مع الرسالة باستخدام XOR. لا تكرر عدادًا مع المفتاح نفسه.'),
        ofb:t('Feed the AES output back into AES. XOR this stream with the data.','أعد خرج AES إلى مدخله ثم ادمج التيار مع البيانات باستخدام XOR.'),
        cfb:t('CFB-128 feeds back ciphertext and XORs each encrypted state with the next input.','يستخدم CFB-128 النص المشفر السابق ويجمع الحالة المشفرة والمدخل التالي بعملية XOR.'),
        gcm:t('Fresh 96-bit nonce every time. The output packs nonce, ciphertext and a 128-bit tag. AAD is authenticated separately and must match for decryption.',
          'قيمة عشوائية جديدة من 96 بت لكل تشفير. يضم الناتج القيمة والنص المشفر ووسمًا من 128 بت. يجب تطابق البيانات المصاحبة عند فك التشفير.')
      };
      const rounds=id==='aes'?bits/32+6:id==='des'?16:'3 × 16';
      find('note').textContent=[size*8+t(' bits per block',' بت للكتلة'),rounds+t(' rounds',' جولة'),messages[mode]].join(' · ');
      show('iv',usesIV); show('autoiv',usesIV); show('aad',mode==='gcm');
      show('pad',['ecb','cbc'].includes(mode));
      show('index',!['block','gcm'].includes(mode));
      find('index').value='1';
      if(mode==='block') {
        find('format').value='hex';
        find('plain').value=CL.hex(Uint8Array.from({length:size},(_,i)=>i*17));
      }
      if(usesIV) iv.value=random(size);
      updateWarning();
    }
    function resetAlgorithm() {
      const {id,bits}=settings();
      const modes=id==='aes'?['gcm','block','ecb','cbc','ctr','cfb','ofb']:['cbc','ecb','block'];
      mode.replaceChildren(...modes.map(m=>new Option(m==='block'?t('Single block','كتلة واحدة'):m.toUpperCase(),m)));
      key.value=random(bits/8);
      updateMode();
    }
    mode.onchange=updateMode;
    choice.onchange=resetAlgorithm;
    key.oninput=updateWarning;
    iv.oninput=()=>{ find('autoiv').checked=false; };
    resetAlgorithm();
    return {settings,updateWarning};
  }

  function controls(id) {
    if(id==='affine') return field('a',input('a','5','type="number"'))+field('b',input('b','8','type="number"'));
    if(id==='rail') return field(t('Rails','عدد المسارات'),input('rails','3','type="number" min="2" max="32"'));
    if(id==='vigenere') return field(t('Keyword · A–Z','كلمة المفتاح · A–Z'),input('key','LEMON','maxlength="128"'));
    if(id==='sdes') return field(t('10-bit key','مفتاح 10 بت'),input('key','1010000010','maxlength="10"'));
    return field(t('Cipher and key length','الخوارزمية وطول المفتاح'),select('algorithm',[
      ['aes-256','AES-256'],['aes-192','AES-192'],['aes-128','AES-128'],['des-64','DES · 64'],
      ['tdes-128',t('3DES · 2 keys','3DES · مفتاحان')],['tdes-192',t('3DES · 3 keys','3DES · 3 مفاتيح')]]))+
      field(t('Mode','النمط'),select('mode',[]))+
      field(t('Key · Hex','المفتاح · Hex'),input('key','','maxlength="96"'))+
      field(t('IV or initial counter · Hex','متجه التهيئة أو العداد الأولي · Hex'),input('iv','','maxlength="64"'))+
      field(t('Fresh random IV on encryption','متجه عشوائي جديد عند التشفير'),input('autoiv','','type="checkbox" checked'))+
      field(t('Associated data · UTF-8','بيانات مصاحبة · UTF-8'),input('aad','','maxlength="512" dir="auto"'))+
      field(t('Trace block number','رقم الكتلة للتتبّع'),input('index','1','type="number" min="1"'))+
      field(t('Padding','الحشو'),select('pad',[['pkcs','PKCS#7'],['none',t('None · whole blocks only','بدون حشو · كتل كاملة فقط')]]))+
      field(t('Plaintext format','ترميز النص الأصلي'),select('format',[['text','UTF-8'],['hex','Hex'],['base64','Base64']]))+
      field(t('Ciphertext format','ترميز النص المشفر'),select('encoding',[['hex','Hex'],['base64','Base64']]));
  }

  function render(host,id,sample) {
    const modern=id==='modes';
    const find=name=>host.querySelector('#cc-'+name);
    const text=(name,content='')=>`<textarea id="cc-${name}" dir="auto" class="mono" rows="4" spellcheck="false" autocomplete="off" maxlength="12500">${content}</textarea>`;
    host.innerHTML=`<div class="stack">
      <section class="panel stack" id="cc-editor">
        <p class="v3-warning" id="cc-warning" role="status">${modern?'':untrusted()}</p>
        <div class="v3-grid">${controls(id)}</div>
        <div class="row">${button('generate',t('Random key','مفتاح عشوائي'))}<p id="cc-note" class="muted"></p></div>
        <div class="v3-grid">${field(t('Plaintext','النص الأصلي'),text('plain',sample))}${field(t('Ciphertext','النص المشفر'),text('cipher'))}</div>
        <div class="row">${button('encrypt',t('Encrypt','تشفير'),true)}${button('decrypt',t('Decrypt','فك التشفير'))}
          ${button('copy',t('Copy result','نسخ الناتج'))}${button('download',t('Download result','تنزيل الناتج'))}</div>
        <output id="cc-status" role="status"></output>
      </section><div id="cc-map"></div><div id="cc-steps"></div></div>`;

    const modes=modern?setupModes(find):null;
    const name=()=>modern?modes.settings().id:id;
    let ticket=0,output='';
    function reset() {
      ticket++;
      output='';
      find('steps').replaceChildren();
      find('map').replaceChildren();
      find('status').textContent='';
      find('copy').disabled=find('download').disabled=true;
    }
    function report(error) {
      find('status').className='v3-error';
      find('status').textContent=explainError(error);
    }
    reset();
    find('editor').oninput=reset;
    find('editor').onchange=reset;
    find('copy').onclick=()=>copy(output);
    find('download').onclick=()=>download(output,name()+'.txt');
    find('generate').onclick=async()=>{
      reset();
      const expected=ticket;
      try {
        const keys=await CL.generate(name(),{bits:modes?.settings().bits});
        if(expected!==ticket || !host.isConnected) return;
        for(const [field,key] of Object.entries(keys)) find(field).value=key;
        modes?.updateWarning();
      } catch(e){ if(expected===ticket) report(e); }
    };

    async function transform(decrypt) {
      reset();
      const expected=ticket;
      const destination=find(decrypt?'plain':'cipher');
      let source=find(decrypt?'cipher':'plain').value;
      destination.value='';
      const algorithm=name();
      const opts={};
      const format=find('format')?.value;
      find('status').className='muted';
      find('status').textContent=t('Calculating…','جارٍ الحساب…');
      try {
        for(const key of ['key','a','b','rails']) if(find(key)) opts[key]=find(key).value;
        if(modern) {
          const {bits,size,mode}=modes.settings();
          if(CL.unhex(opts.key).length!==bits/8) throw Error('key');
          Object.assign(opts,{mode,encoding:find('encoding').value,raw:true});
          if(mode==='gcm') opts.aad=CL.hex(CL.utf8(find('aad').value));
          if(['cbc','ctr','cfb','ofb'].includes(mode)) {
            if(!decrypt && find('autoiv').checked) find('iv').value=random(size);
            opts.iv=find('iv').value;
          }
          if(['ecb','cbc'].includes(mode)) opts.padded=find('pad').value==='pkcs';
          if(!['block','gcm'].includes(mode)) opts.blockIndex=Number(find('index').value)-1;
          if(!Number.isInteger(opts.blockIndex??0)) throw Error('index');
          if(!Number.isSafeInteger(opts.blockIndex??0)) throw Error('index');
          const bytes=decrypt?CL.decode(source,opts.encoding):format==='text'?CL.utf8(source):CL.decode(source,format);
          if(bytes.length>4096+(decrypt?28:0)) throw Error('limit');
          if(!decrypt) source=CL.hex(bytes);
        } else if(CL.utf8(source).length>4096) throw Error('limit');
        const {steps,metadata,output:encoded}=await CL.run(algorithm,source,opts,decrypt);
        if(expected!==ticket || !host.isConnected) return;
        if(modern && decrypt) {
          const bytes=CL.unhex(encoded);
          output=format==='text'?CL.text(bytes):CL.encode(bytes,format);
        } else output=encoded;
        destination.value=output;
        find('copy').disabled=find('download').disabled=false;
        const gcm=opts.mode==='gcm';
        const status=gcm && decrypt ? t('Authentication passed','تم التحقق من صحة الرسالة') :
          decrypt?t('Decryption calculated','تم حساب فك التشفير'):t('Encrypted','تم التشفير');
        const details=[status,metadata.inputSize+' B → '+metadata.outputSize+' B',metadata.executionTime.toFixed(3)+' ms'];
        if(metadata.truncated) details.push(t('First 512 steps shown','يظهر أول 512 خطوة'));
        if(gcm) details.push('IV = '+CL.hex(CL.decode(decrypt?source:encoded,opts.encoding).slice(0,12)));
        find('status').textContent=details.join(' · ');
        if(id==='rail') railMap(find('map'),steps,Number(opts.rails));
        V3.trace(find('steps'),modern?blockTrace(steps,algorithm==='aes',decrypt,gcm):classicalTrace(steps,id,decrypt));
      } catch(error) { if(expected===ticket) report(error); }
    }
    find('encrypt').onclick=()=>transform(false);
    find('decrypt').onclick=()=>transform(true);
  }

  const pages=[
    ['vigenere',1,['Vigenère','فيجنير'],['Align a repeating keyword with Latin letters, skipping other characters.','طابق حروف كلمة المفتاح المتكررة مع الحروف اللاتينية وتجاوز الرموز.'],'Attack at Dawn!'],
    ['affine',1,['Affine','الشفرة التآلفية'],['Explore the invertible substitutions E(x) = (ax + b) mod 26.','استكشف الاستبدال القابل للعكس بالقاعدة E(x) = (ax + b) mod 26.'],'Affine cipher'],
    ['rail',1,['Rail Fence','السياج المتعرج'],['Place characters on alternating rails, then read each rail in turn.','وزّع الحروف على المسارات المتعرجة ثم اقرأ كل مسار بالترتيب.'],'WEAREDISCOVEREDFLEEATONCE'],
    ['sdes',2,['S-DES','DES المبسّط'],['Follow the key schedule and two Feistel rounds, one bit at a time.','تتبّع جدول المفاتيح وجولتي فايستل بتًا بتًا.'],'01110010'],
    ['modes',2,['AES, DES & 3DES modes','أنماط AES وDES و3DES'],['Follow the rounds of a selected block. Keep your key and IV for decryption.','تتبّع الجولات داخل كتلة تختارها. احتفظ بالمفتاح ومتجه التهيئة لفك التشفير.'],'Meet me by the library at 10.']
  ];
  for(const [id,group,title,summary,sample] of pages) V3.page(id,group,title,summary,host=>render(host,id,sample));

  V3.lesson('vigenere',
    ['Each Latin letter uses Caesar with the next keyword shift. A + L gives 0 + 11 → L. Repeating keys leak periodic patterns, so keep this for historical puzzles.',
     'يتغير مفتاح قيصر مع كل حرف حسب الكلمة المتكررة. عند جمع A وL نحصل على 0 + 11 أي L. يكشف التكرار أنماطًا دورية، لذا اقتصر على الألغاز التاريخية.'],
    ['Does punctuation consume a key letter here?','هل تستهلك علامات الترقيم حرفًا من المفتاح هنا؟'],
    ['No. Count Latin letters only.','لا، عدّ الحروف اللاتينية فقط.']);
  V3.lesson('affine',
    ['A modular substitution for learning inverses. Set a = 5 and b = 8. B maps to (5 × 1 + 8) mod 26 = 13 → N. With a = 1 this becomes Caesar. The key space is tiny.',
     'استبدال بترديد 26 لتعلّم المعكوس. عندما a = 5 وb = 8 يتحول B إلى (5 × 1 + 8) mod 26 = 13 أي N. عند a = 1 نحصل على قيصر. عدد المفاتيح قليل جدًا.'],
    ['Why does a = 2 fail?','لماذا لا يصلح a = 2؟'],
    ['It shares a factor with 26. A and N then collide.','له عامل مشترك مع 26، فيصبح ناتج A وN متطابقًا.']);
  V3.lesson('rail',
    ['A historical transposition puzzle. Use two rails with ABCD. The rows AC and BD give ACBD. A zigzag repeats every 2(r − 1) positions. Unlike Vigenère, this preserves all letter counts.',
     'لغز تبديل مواقع تاريخي. اكتب ABCD على مسارين فتحصل على AC وBD ثم ACBD. تتكرر الحركة كل ‎2(r − 1)‎ موضع. تبقى تكرارات الحروف كما هي بعكس فيجنير.'],
    ['How do you reverse this shuffle?','كيف تعكس هذا الترتيب؟'],
    ['Count slots per row, fill rows, then read the zigzag.','احسب عدد الخانات بكل صف، واملأ الصفوف ثم اقرأ المسار المتعرج.']);
  V3.lesson('sdes',
    ['This small DES teaching model permutes a 10-bit key, rotates halves and selects two 8-bit subkeys. For 1010000010 they are 10100100 and 01000011. The round sends L to L ⊕ F(R,K). Only 1,024 keys exist.',
     'نموذج مصغر لتعلّم DES. بدّل مواضع المفتاح ذي 10 بتات، ودوّر نصفيه ثم اختر مفتاحين من 8 بتات. ينتج عن 1010000010 المفتاحان 10100100 و01000011. تتحول L إلى ‎L ⊕ F(R,K)‎. لا يوجد سوى 1024 مفتاحًا.'],
    ['Do you invert the S-boxes when decrypting?','هل تعكس صناديق الاستبدال لفك التشفير؟'],
    ['No. Reverse the two round keys.','لا، اعكس ترتيب مفتاحَي الجولتين.']);
  V3.lesson('modes',
    ['A mode connects fixed-size blocks. In CBC, XOR the first block with the IV, then encrypt. CTR encrypts successive counters. AES uses 128-bit blocks with 10, 12 or 14 rounds. 3DES performs E₃(D₂(E₁(P))) on 64-bit blocks and is historical. Prefer authenticated AES-GCM for data. Never reuse a nonce with a key.',
     'يربط النمط كتلًا ثابتة الحجم. في CBC اجمع أول كتلة مع متجه التهيئة بعملية XOR ثم شفّرها. يشفّر CTR عدادات متتابعة. يستخدم AES كتلًا من 128 بت و10 أو 12 أو 14 جولة. ينفذ 3DES التاريخي ‎E₃(D₂(E₁(P)))‎ على 64 بت. استخدم AES-GCM للمصادقة ولا تكرر القيمة الفريدة مع المفتاح نفسه.'],
    ['What if adjacent DES keys in EDE are equivalent?','ماذا لو تكافأ مفتاحان متجاوران في EDE؟'],
    ['Their operations cancel and single DES remains.','تلغي كل عملية أثر الأخرى ويتبقى DES واحد.']);

  function equal(value,expected) {
    if(value!==expected) throw Error(String(value)+' ≠ '+String(expected));
  }
  async function cycle(id,input,opts,expected) {
    const enc=await CL.run(id,input,opts);
    if(expected!==undefined) equal(enc.output,expected);
    equal((await CL.run(id,enc.output,opts,true)).output,input);
    return enc;
  }
  async function reject(id,input,opts,error,decrypt=false) {
    try { await CL.run(id,input,opts,decrypt); }
    catch(e) { return equal(e.message,error); }
    throw Error('≠ '+error);
  }
  V3.test('Vigenère · LEMON',()=>cycle('vigenere','Attack at Dawn!',{key:'lemon'},'Lxfopv ef Rnhr!'));
  V3.test('Affine · 5x + 8',async()=>{
    await cycle('affine','AFFINECIPHER',{a:5,b:8},'IHHWVCSWFRCP');
    await reject('affine','A',{a:2,b:7},'affine');
  });
  V3.test('Rail Fence · 3',()=>cycle('rail','WEAREDISCOVEREDFLEEATONCE',{rails:3},'WECRLTEERDSOEEFEAOCAIVDEN'));
  V3.test('S-DES · Stallings K1/K2 · SIIT',async()=>{
    const {steps}=await cycle('sdes','01110010',{key:'1010000010'},'01110111');
    equal(steps[2].output,'10100100');
    equal(steps[4].output,'01000011');
  });
  V3.test('DES · 1 / 2 × K',()=>{
    equal(CL.desWarnings(CL.unhex('00'.repeat(8)))[0],'weak');
    equal(CL.desWarnings(CL.unhex('01FE'.repeat(4)))[0],'semiweak');
  });
  const quoted='0123456789ABCDEF23456789ABCDEF01';
  for(const [key,result] of [[quoted,'06EDE3D82884090A'],[quoted+'456789ABCDEF0123','714772F339841D34']]) {
    V3.test('3DES · NIST · '+key.length/16+'K',()=>cycle('tdes','6BC1BEE22E409F96',{mode:'block',key},result));
  }
  V3.test('3DES · K₁ = K₂ = K₃',()=>cycle('tdes','0123456789ABCDEF',{mode:'block',key:'133457799BBCDFF1'.repeat(3)},'85E813540F0AB405'));
  for(const mode of ['ecb','cbc','cfb','ofb','ctr','gcm']) {
    V3.test('AES-192 · '+mode.toUpperCase(),async()=>{
      const opts={key:random(24),mode};
      if(mode==='gcm') opts.aad='001122';
      else if(mode!=='ecb') opts.iv=random(16);
      const {output}=await cycle('aes','Test • تجربة • 1234',opts);
      if(mode==='gcm') await reject('aes',output,{...opts,aad:'00'},'auth',true);
    });
  }
})();
