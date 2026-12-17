// Local PNG laboratory. Show loss in RGB samples and verify the exported PNG itself.
(() => {
  'use strict';
  const MAX_PAYLOAD = 1024 * 1024, MAX_IMAGE = 18 * 1024 * 1024;
  const MARK = [67,76,83,66,1], HEADER = 11, CHECK = 4;
  const FILE = {name:'payload.bin',type:'application/octet-stream'};
  const CLAB_COST = 37 + 16 + 4 + CL.utf8(JSON.stringify(FILE)).length;
  const limits = () => t('Use a static PNG up to 18 MiB with at most 4,194,304 pixels and 4096 per side.',
    'استخدم صورة PNG ثابتة حتى 18 ميبي بايت، بحد أقصى 4,194,304 بكسل و4096 لكل بُعد.');
  const fail = (en,ar) => { throw new Error(typeof t==='function'?t(en,ar):en); };
  const corrupt = () => fail('No intact CipherLab payload in this image.','لم يُعثر على حمولة سليمة من CipherLab في الصورة.');
  const over = () => fail('Payload exceeds available space or the 1 MiB limit.','الحمولة أكبر من المساحة المتاحة أو حد 1 ميبي بايت.');
  const view = bytes => new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const same = (a,b) => a.length===b.length && a.every((x,i)=>x===b[i]);

  // PNG CRC-32 also detects accidental changes in the educational frame.
  const table = Uint32Array.from({length:256},(_,x)=>{
    for(let i=0;i<8;i++) x=(x>>>1) ^ (x&1 ? 0xedb88320 : 0);
    return x;
  });
  function crc(bytes) {
    let n = 0xffffffff;
    for(const byte of bytes) n = table[(n^byte)&255] ^ (n>>>8);
    return (n ^ 0xffffffff)>>>0;
  }
  function validatePNG(bytes) {
    const bad = () => fail('Invalid, damaged or animated PNG.','صورة PNG غير صالحة أو تالفة أو متحركة.');
    if(bytes.length<45 || bytes.length>MAX_IMAGE || CL.hex(bytes.subarray(0,8))!=='89504E470D0A1A0A') bad();
    const data=view(bytes), w=data.getUint32(16), h=data.getUint32(20);
    if(!w || !h || w>4096 || h>4096 || w*h>4194304) throw new Error(limits());
    let pixels=false, count=0;
    for(let i=8; i+12<=bytes.length;) {
      const size=data.getUint32(i), end=i+8+size;
      if(++count>10000 || end+4>bytes.length || crc(bytes.subarray(i+4,end))!==data.getUint32(end)) bad();
      const type=String.fromCharCode(...bytes.subarray(i+4,i+8));
      if((i===8 && (type!=='IHDR'||size!==13)) || (i>8&&type==='IHDR') || type==='acTL') bad();
      if(type==='IDAT' && size) pixels=true;
      i=end+4;
      if(type==='IEND'){
        if(!pixels || size!==0 || i!==bytes.length) bad();
        return {w,h};
      }
    }
    bad();
  }
  function draw(canvas,{w,h,data}) {
    canvas.width=w; canvas.height=h;
    canvas.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
  }
  async function readPNG(file) {
    if(!file || file.size>MAX_IMAGE) throw new Error(limits());
    const {w,h}=validatePNG(new Uint8Array(await file.arrayBuffer()));
    let image;
    try {
      image=await createImageBitmap(file,{colorSpaceConversion:'none'});
      if(image.width!==w || image.height!==h) throw new Error();
      const canvas=document.createElement('canvas');
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='white'; ctx.fillRect(0,0,w,h);
      ctx.drawImage(image,0,0);
      return {w,h,data:ctx.getImageData(0,0,w,h).data};
    } catch {
      fail('Cannot decode these PNG pixels in this browser.','تعذّر قراءة بكسلات PNG في هذا المتصفح.');
    } finally { image?.close(); }
  }
  async function writePNG(image) {
    const canvas=document.createElement('canvas');
    draw(canvas,image);
    const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    const decoded=await readPNG(file);
    if(!same(decoded.data,image.data)) fail('Pixel verification failed during PNG export.','تعذر تأكيد تطابق البكسلات بعد تصدير PNG.');
    return file;
  }

  // CLSB v1 | RGB depth | sealed | big-endian body length | body | CRC-32.
  // The body contains kind, a 16-bit UTF-8 filename length, filename and payload.
  function capacity(image,depth,name,sealed) {
    if(depth!==1 && depth!==2) corrupt();
    const total=Math.floor(image.w*image.h*3*depth/8);
    const overhead=HEADER+CHECK+3+CL.utf8(name).length+(sealed?CLAB_COST:0);
    return {total,overhead,max:Math.min(MAX_PAYLOAD,Math.max(0,total-overhead))};
  }
  async function frame(image,depth,item,sealed,password) {
    const {total,overhead,max}=capacity(image,depth,item.name,sealed);
    const name=CL.utf8(item.name);
    if(name.length>1024 || item.bytes.length>max || overhead>total) over();
    if(sealed&&!password) fail('Enter a password to protect the payload.','اكتب كلمة مرور لحماية الحمولة.');
    let body=new Uint8Array(3+name.length+item.bytes.length);
    body[0]=item.binary ? 1 : 0;
    view(body).setUint16(1,name.length);
    body.set(name,3); body.set(item.bytes,3+name.length);
    if(sealed) body=await CL.encryptNativeFile(new File([body],FILE.name,FILE),password);
    const bytes=new Uint8Array(HEADER+body.length+CHECK);
    if(bytes.length!==item.bytes.length+overhead) corrupt();
    bytes.set(MARK); bytes[5]=depth; bytes[6]=Number(sealed);
    view(bytes).setUint32(7,body.length);
    bytes.set(body,HEADER);
    view(bytes).setUint32(bytes.length-CHECK,crc(bytes.subarray(0,-CHECK)));
    return bytes;
  }
  function embed(image,bytes,depth) {
    if(bytes.length>capacity(image,depth,'',false).total) over();
    const data=image.data.slice(), mask=(1<<depth)-1, steps=[];
    const bodyEnd=(bytes.length-CHECK)*8/depth;
    let channel=0;
    for(const byte of bytes) {
      for(let bit=8-depth;bit>=0;bit-=depth) {
        const offset=channel+Math.floor(channel/3), old=data[offset];
        data[offset]=(old&~mask)|((byte>>bit)&mask);
        if(channel<24 || (channel>=bodyEnd-24&&channel<bodyEnd)) steps.push({channel,old,value:data[offset]});
        channel++;
      }
    }
    return {w:image.w,h:image.h,data,steps};
  }
  function readSlots(image,depth,n) {
    if(n>capacity(image,depth,'',false).total || n>MAX_PAYLOAD+2048) corrupt();
    const bytes=new Uint8Array(n), mask=(1<<depth)-1;
    let channel=0;
    for(let i=0;i<n;i++) {
      for(let bit=8-depth;bit>=0;bit-=depth) {
        bytes[i]|=(image.data[channel+Math.floor(channel/3)]&mask)<<bit;
        channel++;
      }
    }
    return bytes;
  }
  function envelope(image) {
    for(const depth of [1,2]) {
      if(capacity(image,depth,'',false).total<HEADER) continue;
      const header=readSlots(image,depth,HEADER);
      if(!MARK.every((byte,i)=>header[i]===byte) || header[5]!==depth || header[6]>1) continue;
      const n=view(header).getUint32(7);
      const bytes=readSlots(image,depth,HEADER+n+CHECK);
      if(crc(bytes.subarray(0,-CHECK))!==view(bytes).getUint32(HEADER+n)) corrupt();
      return {depth,sealed:!!header[6],body:bytes.subarray(HEADER,-CHECK)};
    }
    corrupt();
  }
  async function extract(image,password) {
    let {depth,sealed,body}=envelope(image);
    if(sealed) {
      if(!password) fail('Enter the password for the encrypted payload.','أدخل كلمة مرور الحمولة المشفرة.');
      try {
        const unsealed=await CL.decryptNativeFile(body,password);
        if(unsealed.name!==FILE.name || unsealed.type!==FILE.type) corrupt();
        body=unsealed.bytes;
      } catch {
        fail('Authentication failed. Check the password and image.','فشل التحقق. راجع كلمة المرور والصورة.');
      }
    }
    if(body.length<3 || body[0]>1) corrupt();
    const n=view(body).getUint16(1);
    if(!n || n>1024 || 3+n>body.length || body.length-3-n>MAX_PAYLOAD) corrupt();
    const bytes=body.subarray(3+n), binary=!!body[0];
    try {
      const name=CL.safeName(CL.text(body.subarray(3,3+n)));
      return {name,bytes,binary,depth,sealed,message:binary?null:CL.text(bytes)};
    } catch { corrupt(); }
  }

  function analyse({data}) {
    const hist=Array.from({length:3},()=>new Uint32Array(256));
    for(let i=0;i<data.length;i+=4) for(let c=0;c<3;c++) hist[c][data[i+c]]++;
    return hist.map(bins=>{
      let ones=0, imbalance=0, chi=0;
      for(let j=0;j<256;j+=2) {
        const even=bins[j], odd=bins[j+1];
        ones+=odd;
        imbalance+=Math.abs(even-odd);
        if(even+odd) chi+=(even-odd)**2/(even+odd);
      }
      const total=data.length/4;
      return {ones,zeros:total-ones,total,chi,imbalance:imbalance/total};
    });
  }
  function plane(image,c,bit) {
    const data=new Uint8ClampedArray(image.data.length);
    for(let i=0;i<data.length;i+=4) {
      const pixel=((image.data[i+c]>>bit)&1)*255;
      data[i]=data[i+1]=data[i+2]=pixel;
      data[i+3]=255;
    }
    return {w:image.w,h:image.h,data};
  }
  function difference(a,b,heat) {
    if(a.w!==b.w || a.h!==b.h) fail('Comparison requires matching dimensions.','المقارنة تتطلب صورتين بنفس الأبعاد.');
    const data=new Uint8ClampedArray(a.data.length);
    let count=0;
    for(let i=0;i<data.length;i+=4) {
      let sum=0;
      for(let c=0;c<3;c++){
        const d=Math.abs(a.data[i+c]-b.data[i+c]);
        sum+=d; data[i+c]=85*d;
      }
      if(sum) count++;
      if(heat){
        data[i]=Math.min(255,99*sum); data[i+1]=Math.max(0,(sum-2)*29); data[i+2]=sum?12:42;
      }
      data[i+3]=255;
    }
    return {w:a.w,h:a.h,data,count};
  }
  function sample() {
    const w=384,h=216,data=new Uint8ClampedArray(w*h*4);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=(w*y+x)*4, d=Math.hypot(x-242,y-92);
      const ridge=122+17*Math.sin(x/37)+7*Math.cos(x/14);
      const glow=Math.max(0,1-d/200);
      const rgb=y>ridge+31+20*Math.cos(x/41) ? [8,35+y/10,52+y/14] :
        y>ridge ? [21,90+25*Math.cos(x/41),103] : d<42 ? [255,219,136] :
        [28+174*glow,64+120*glow,117+37*glow];
      data[i]=rgb[0]; data[i+1]=rgb[1]; data[i+2]=rgb[2]; data[i+3]=255;
    }
    return {w,h,data};
  }

  function render(host) {
    const $=id=>host.querySelector('#ls-'+id);
    const figure=(id,label)=>`<figure class="field"><figcaption>${label}</figcaption>
      <canvas id="ls-${id}" aria-label="${label}"></canvas></figure>`;
    const load=(id,label)=>`<label class="field">${label}<input type="file" id="ls-${id}" accept="image/png"></label>`;
    const label=t('Cover / input','الصورة المدخلة');
    host.innerHTML=`<section class="panel stack">
      <div class="v3-grid">
        ${load('input',t('Choose cover or encoded PNG','اختر صورة أصلية أو مضمّنة بصيغة PNG'))}
        ${load('compare',t('Compare another PNG of equal size','قارن مع صورة PNG أخرى بنفس الأبعاد'))}
      </div>
      <p class="muted">${limits()} ${t('Transparency is flattened onto white and colors are sampled at 8 bits. JPEG or resizing can destroy embedded data.',
        'تُدمَج الشفافية مع خلفية بيضاء وتُقرأ الألوان بدقة 8 بت. قد يتلف تغيير الحجم أو الضغط بصيغة JPEG البيانات المضمّنة.')}</p>
      <div class="v3-grid">
        ${figure('cover',label)}
        ${figure('output',t('After embedding / comparison','بعد التضمين أو المقارنة'))}
      </div>
      <div class="row">
        <button class="btn" id="ls-reset">${t('Restore demo image','استعادة الصورة التجريبية')}</button>
        <button id="ls-save" class="btn" disabled>${t('Save verified PNG','تنزيل PNG بعد التحقق')}</button>
        <span class="muted" id="ls-size"></span>
      </div>
      <div id="ls-error" class="v3-error" role="alert"></div>
      <div class="v3-grid">
        <label class="field">${t('Payload','الحمولة')}
          <select id="ls-type"><option value="text">${t('Text','نص')}</option><option value="file">${t('File','ملف')}</option></select>
        </label>
        <label class="field">${t('Bits per RGB channel','عدد البتات لكل قناة لونية')}
          <select id="ls-depth"><option>1</option><option>2</option></select>
        </label>
      </div>
      <label class="field">${t('Message','الرسالة')}<textarea dir="auto" rows="3" id="ls-text" spellcheck="false" autocomplete="off" maxlength="131072">${t('Meet me at sunset','نلتقي وقت الغروب')}</textarea></label>
      <label class="field" hidden>${t('Binary file up to 1 MiB','ملف ثنائي حتى 1 ميبي بايت')}<input type="file" id="ls-file"></label>
      <div class="v3-grid">
        <label class="row"><input id="ls-seal" type="checkbox">${t('Encrypt first with AES-256-GCM','شفّر أولًا باستخدام AES-256-GCM')}</label>
        <label class="field">${t('Password for protection or recovery','كلمة مرور الحماية أو الاستعادة')}
          <input type="password" id="ls-password" autocomplete="new-password" maxlength="512"></label>
      </div>
      <div class="v3-warning" id="ls-caution"></div>
      <div id="ls-usage" class="mono"></div>
      <progress id="ls-meter" aria-label="${t('Capacity used','المساحة المستخدمة')}"></progress>
      <div id="ls-cap" aria-live="polite"></div>
      <div class="row">
        <button id="ls-embed" class="btn primary">${t('Embed and verify','تضمين وتحقق')}</button>
        <button id="ls-extract" class="btn">${t('Extract from input','استخراج من المدخل')}</button>
        <button id="ls-clear" class="btn ghost">${t('Clear sensitive data','مسح البيانات الحساسة')}</button>
      </div>
      <div id="ls-state" role="status"></div><div id="ls-recovery" class="stack"></div>
      <div id="ls-steps" class="stack"></div>
    </section>
    <section class="panel stack">
      <h2>${t('Pixel evidence','تحليل البكسلات')}</h2>
      <div class="v3-grid">
        ${figure('diff',t('Absolute RGB differences ×85','الفروق المطلقة بين قنوات الألوان ×85'))}
        ${figure('heat',t('Heat map · brighter means more change','خريطة حرارية · التوهج يزيد مع الفرق'))}
      </div>
      <div id="ls-count"></div>
      <label class="field">${t('Compare a pixel','قارن بكسلًا')}<input id="ls-pixel" type="range" min="0" value="0"></label>
      <output id="ls-rgb" class="mono" for="ls-pixel"></output>
      <div class="v3-grid">
        <div class="stack">
          <label class="field">${t('Image to inspect','الصورة المراد تحليلها')}
            <select id="ls-target"><option value="cover">${label}</option><option value="output">${t('Result','الناتج')}</option></select>
          </label>
          <label class="field">${t('Channel','القناة')}
            <select id="ls-channel"><option value="0">${t('Red','أحمر')}</option><option value="1">${t('Green','أخضر')}</option><option value="2">${t('Blue','أزرق')}</option></select>
          </label>
          <label class="field">${t('Bit plane','مستوى البت')}<select id="ls-bit">${Array.from({length:8},(_,i)=>`<option>${i}</option>`).join('')}</select></label>
        </div>
        ${figure('plane',t('White = 1 · black = 0','الأبيض = 1 · الأسود = 0'))}
      </div>
      <div id="ls-stats" class="v3-grid"></div>
      <p class="muted">${t('Educational indicators only. For adjacent even/odd counts a and b, χ² sums (a−b)²/(a+b) over nonempty pairs. Imbalance is Σ|a−b| / pixels. Patterns alone cannot prove a hidden payload.',
        'مؤشرات تعليمية فقط. لكل زوج متتالٍ من قيمتين زوجية وفردية بتكرارين a وb، نجمع ‎(a−b)²/(a+b) للأزواج غير الفارغة لحساب χ². الاختلال يساوي ‎Σ|a−b| مقسومًا على عدد البكسلات. هذه الأنماط وحدها لا تثبت وجود حمولة.')}</p>
    </section>
    <section class="panel stack"><h2>${t('What does each layer protect?','ما الذي تحميه كل طبقة؟')}</h2>
      <div class="v3-grid">
        <div><h3>${t('Cryptography','التشفير')}</h3>
        <p>${t('A visible ciphertext hides meaning. A password-derived AES-GCM key protects confidentiality and detects changes to the sealed data.',
          'النص المشفّر ظاهر لكن معناه محمي. مفتاح AES-GCM المشتق من كلمة مرور يحمي السرية ويكشف التلاعب بالبيانات المختومة.')}</p></div>
        <div><h3>${t('Steganography','إخفاء المعلومات')}</h3>
        <p>${t('A familiar-looking PNG hides the presence of data in low bits. Anyone can inspect the pixels or recognize this format. Encrypt first, then hide.',
          'تخفي الصورة العادية وجود البيانات في البتات الأقل أهمية. يستطيع أي شخص فحص البكسلات أو تمييز التنسيق. شفّر أولًا ثم أخفِ.')}</p></div>
      </div></section>`;

    let cover=sample(), result=cover, png=null, serial=0;
    const isFile=()=>$('type').value==='file';
    const depth=()=>Number($('depth').value);
    const file=()=>$('file').files[0];
    const info=()=>isFile() ? {binary:true,name:CL.safeName(file()?.name||'data.bin'),size:file()?.size||0} :
      {binary:false,name:'message.txt',size:CL.utf8($('text').value).length};
    const pixels=()=>$('target').value==='cover'?cover:result;
    const percent=value=>(value*100).toFixed(2)+'%';
    const ratio=n=>`${n.toLocaleString()} B`;
    function updateCapacity(){
      const sealed=$('seal').checked, {name,size}=info();
      const {total,overhead,max}=capacity(cover,depth(),name,sealed);
      const used=overhead+size;
      $('text').parentElement.hidden=isFile();
      $('file').parentElement.hidden=!isFile();
      $('meter').max=total||1;
      $('meter').value=Math.min(total,used);
      $('usage').textContent=`⌊${cover.w} × ${cover.h} × 3 × ${depth()} / 8⌋ = ${ratio(total)}`;
      $('cap').textContent=[
        t('Payload','الحمولة')+' '+ratio(size),
        t('Overhead','البيانات الإضافية')+' '+ratio(overhead),
        t('Maximum payload','الحد الأقصى للحمولة')+' '+ratio(max),
        size>max||used>total ? t('Overflow','تجاوز الحد')+' '+ratio(Math.max(size-max,used-total)) :
          t('Available','المتاح')+' '+ratio(max-size)
      ].join(' · ');
      $('caution').textContent=sealed ?
        t('A new salt and nonce protect each payload. Keep the password for recovery.','يُستخدم ملح ورقم فريد جديدان لكل حمولة. احتفظ بكلمة المرور للاستعادة.') :
        t('Hidden data remains readable without encryption. The checksum detects accidental changes only.','البيانات المخفية دون تشفير يمكن قراءتها. المجموع الاختباري يكشف التغييرات العرضية فقط.');
    }
    function showPixel(){
      const index=Number($('pixel').value);
      const rgb=image=>'('+image.data.slice(index*4,index*4+3).join(', ')+')';
      $('rgb').textContent=`x=${index%cover.w}  y=${Math.floor(index/cover.w)} · RGB ${rgb(cover)} → ${rgb(result)}`;
    }
    function showPlane() {
      draw($('plane'),plane(pixels(),Number($('channel').value),Number($('bit').value)));
    }
    function inspect() {
      showPlane();
      $('stats').innerHTML=analyse(pixels()).map(({ones,zeros,total,chi,imbalance},c)=>`
        <div class="panel"><h3>${'RGB'[c]}</h3><p dir="ltr">0 · ${percent(zeros/total)}<br>1 · ${percent(ones/total)}<br>χ² · ${chi.toFixed(2)}</p>
        <p>${t('Pair imbalance','اختلال الأزواج')} · ${percent(imbalance)}</p></div>`).join('');
    }
    function present(){
      const diff=difference(cover,result,false);
      draw($('cover'),cover); draw($('output'),result);
      draw($('diff'),diff); draw($('heat'),difference(cover,result,true));
      $('size').textContent=`${cover.w} × ${cover.h} px${png?' · '+ratio(png.size):''}`;
      $('count').textContent=t('Changed pixels','البكسلات المتغيرة')+' · '+diff.count+' / '+cover.w*cover.h;
      $('pixel').max=cover.w*cover.h-1; $('pixel').value=0; showPixel();
      $('target').value=result===cover?'cover':'output';
      $('target').options[1].disabled=result===cover;
      $('save').disabled=!png;
      $('extract').textContent=png?t('Extract from verified PNG','استخراج من الصورة المُتحقق منها'):t('Extract from input','استخراج من المدخل');
      updateCapacity(); inspect();
    }
    function invalidate(){
      serial++;
      $('embed').disabled=$('extract').disabled=false;
      $('state').textContent=$('error').textContent='';
      $('recovery').replaceChildren(); $('steps').replaceChildren();
    }
    async function run(task) {
      invalidate();
      const id=serial, current=()=>id===serial && host.isConnected;
      $('embed').disabled=$('extract').disabled=true;
      $('state').textContent=t('Processing locally…','جارٍ التنفيذ محليًا…');
      try {
        const commit=await task();
        if(current()) {
          $('state').textContent='';
          commit();
        }
      } catch(error) {
        if(current()){
          $('state').textContent='';
          $('error').textContent=error instanceof Error && error.constructor===Error ?
            error.message : t('Unable to process this input.','تعذرت معالجة المدخل.');
        }
      } finally {
        if(current()) $('embed').disabled=$('extract').disabled=false;
      }
    }
    function clear() {
      invalidate();
      $('file').value=$('password').value=$('text').value=$('compare').value=$('input').value='';
      $('seal').checked=false; $('type').value='text'; $('depth').value='1';
      cover=result=sample(); png=null; present();
    }
    $('clear').onclick=clear;
    $('reset').onclick=()=>{clear(); $('text').value=t('Meet me at sunset','نلتقي وقت الغروب'); updateCapacity();};
    $('save').onclick=()=>{ if(png) download(png,'cipherlab-lsb.png'); };
    $('target').onchange=inspect;
    $('channel').onchange=$('bit').onchange=showPlane;
    $('pixel').oninput=showPixel;
    for(const id of ['seal','type','depth','file','text','password']) {
      $(id).oninput=()=>{
        invalidate();
        if(id!=='password' && png) { result=cover; png=null; present(); }
        else updateCapacity();
      };
    }
    for(const id of ['input','compare']) $(id).onchange=()=>run(async()=>{
      const selected=$(id).files[0];
      $(id).value='';
      if(png) {png=null; result=cover; present();}
      const image=await readPNG(selected);
      if(id==='compare' && (image.w!==cover.w || image.h!==cover.h))
        fail('Choose a PNG with the same dimensions.','اختر صورة PNG بالأبعاد نفسها.');
      return ()=>{
        if(id==='input') cover=image;
        result=image; png=null;
        present(); $('state').textContent=CL.safeName(selected.name);
      };
    });
    $('embed').onclick=()=>run(async()=>{
      const password=$('password').value,sealed=$('seal').checked,bits=depth(), image=cover;
      const item=info();
      if(item.binary&&!file()) fail('Choose a small file first.','اختر ملفًا صغيرًا أولًا.');
      if(!item.binary&&!item.size) fail('Enter a message.','أدخل رسالة.');
      if(item.size>MAX_PAYLOAD) over();
      item.bytes=item.binary?new Uint8Array(await file().arrayBuffer()):CL.utf8($('text').value);
      const bytes=await frame(image,bits,item,sealed,password);
      const encoded=embed(image,bytes,bits);
      const blob=await writePNG(encoded);
      const restored=await extract(encoded,password);
      if(!same(restored.bytes,item.bytes) || restored.name!==item.name || restored.binary!==item.binary) corrupt();
      return ()=>{
        result=encoded; png=blob; present();
        $('state').textContent=t('Verified the exported pixels and recovered every byte. The trace samples 24 channels at the start of the header and 24 at the end of the body.',
          'تطابقت البكسلات بعد التصدير واستُعيد كل بايت من الحمولة. يعرض المشغّل 24 قناة من بداية الترويسة و24 من نهاية جسم الحمولة.');
        const bin=x=>x.toString(2).padStart(8,'0');
        V3.trace($('steps'),encoded.steps.map(({channel,old,value})=>({
          title:t('Pixel','بكسل')+' '+Math.floor(channel/3)+' · '+'RGB'[channel%3],
          value:`${bin(old)} → ${bin(value)}   LSB = ${bin(value).slice(-bits)}`
        })));
      };
    });
    $('extract').onclick=()=>run(async()=>{
      const recovered=await extract(png?result:cover,$('password').value);
      return ()=>{
        const {bytes,name,sealed,depth,binary,message}=recovered;
        $('state').textContent=(sealed?t('Authenticated','تم التحقق من المصادقة'):t('Checksum valid · unauthenticated','المجموع الاختباري سليم · بلا مصادقة'))+
          ` · ${name} · ${ratio(bytes.length)} · ${depth} LSB`;
        $('recovery').innerHTML=`${binary?'':`<label class="field">${t('Recovered text','النص المستعاد')}
          <textarea rows="4" dir="auto" readonly></textarea></label>`}
          <div class="row">
          ${binary?'':`<button class="btn" id="ls-copy">${t('Copy text','نسخ النص')}</button>`}
          <button class="btn" id="ls-get">${t('Download recovered bytes','تنزيل البيانات المستعادة')}</button>
          </div><p class="muted">${binary?t('Saved with a .bin suffix. Never run untrusted files.','تُحفظ اللاحقة ‎.bin احتياطيًا. تجنب تشغيل الملفات مجهولة المصدر.') : ''}</p>`;
        if(!binary) {
          $('recovery').querySelector('textarea').value=message;
          $('copy').onclick=()=>copy(message);
        }
        $('get').onclick=()=>download(new Blob([bytes],{type:'application/octet-stream'}),binary?name+'.bin':'message.txt');
      };
    });
    present();
  }

  V3.page('stego',7,['Hide & inspect PNG','الإخفاء وتحليل الصور'],
    ['Embed text or a small file, then measure each pixel change.','ضمّن نصًا أو ملفًا صغيرًا وقِس كل تغيير في البكسلات.'],render);
  V3.lesson('stego',
    ['LSB replaces low bits to carry data in a lossless image. At one bit per RGB channel a 100 × 100 cover holds 3,750 bytes before framing. A red value 100 becomes 101 to store a 1. Compare bit planes, odd/even ratios and differences to explore fragile watermarking. JPEG often destroys the message. For private data, use AES-GCM first. A checksum alone cannot authenticate a sender.',
     'تستبدل تقنية LSB البتات الأقل أهمية لحمل بيانات في صورة غير فقدية. عند استخدام بت لكل قناة لونية تتسع صورة 100 × 100 لعدد 3750 بايت قبل التغليف. تتحول قيمة الأحمر 100 إلى 101 لتخزين البت 1. قارن المستويات ونسبة القيم الزوجية والفردية والفروق لدراسة العلامات المائية الهشة. قد يتلف JPEG الرسالة، لذا استخدم AES-GCM أولًا للبيانات الخاصة. المجموع الاختباري وحده لا يثبت هوية المرسل.'],
    ['Can a balanced low bit plane prove that a photo hides a file?','هل يثبت توازن مستوى البت الأقل أهمية وجود ملف مخفي في صورة؟'],
    ['No. Natural noise may produce a similar balance.','لا، قد تؤدي الضوضاء الطبيعية إلى توازن مشابه.']);

  const check=(ok,why)=>{if(!ok) throw new Error(why);};
  async function rejects(fn) {
    try { await fn(); } catch { return; }
    throw new Error('Expected rejection');
  }
  for(const [binary,sealed,bits] of [[false,false,1],[true,false,2],[true,true,1]]) {
    V3.test('LSB · '+(binary?'binary':'UTF-8')+' · '+bits+(sealed?' · AES-GCM':''),async()=>{
      const image=sample(),password='test passphrase';
      const item={name:binary?'عينة.bin':'message.txt',binary,
        bytes:binary?Uint8Array.from({length:617},(_,i)=>i&255):CL.utf8('أهلا 🌅')};
      const bytes=await frame(image,bits,item,sealed,password);
      const changed=embed(image,bytes,bits);
      const out=await extract(changed,password);
      check(same(item.bytes,out.bytes) && item.name===out.name && out.binary===binary && out.sealed===sealed &&
        out.depth===bits && changed.steps[0].value===changed.data[0],'Round trip / trace');
      if(sealed) {
        await rejects(()=>extract(changed,'wrong'));
        const second=await frame(image,bits,item,sealed,password);
        check(!same(bytes,second),'Fresh salt and nonce');
      }
      changed.data[61]^=1;
      await rejects(()=>extract(changed,password));
    });
  }
  V3.test('LSB · capacity and overflow',async()=>{
    const image={w:8,h:8,data:new Uint8ClampedArray(256)};
    const limit=capacity(image,1,'f',false);
    check(limit.total===24 && limit.overhead===19 && limit.max===5,'Capacity');
    const payload=n=>frame(image,1,{binary:true,name:'f',bytes:new Uint8Array(n)},false,'');
    check((await payload(5)).length===24,'Full frame');
    await rejects(()=>payload(6));
    await rejects(()=>extract(image,''));
  });
  V3.test('LSB · 24 planes, differences, indicators',async()=>{
    const a={w:2,h:1,data:new Uint8ClampedArray([1,2,4,255,0,3,255,255])};
    const b={...a,data:a.data.slice()};
    b.data[1]++;
    for(let c=0;c<3;c++) for(let bit=0;bit<8;bit++){
      const data=plane(a,c,bit).data;
      check(data[0]===(c===bit?255:0) && data[3]===255,'Plane');
    }
    const diff=difference(a,b,false), heat=difference(a,b,true), bins=analyse(a);
    check(diff.count===1 && diff.data[1]===85 && heat.data[0]===99 &&
      bins[0].chi===0 && bins[0].ones===1 && bins[2].imbalance===1,'Indicators');
  });
  V3.test('PNG · codec / damaged input',async()=>{
    if(typeof document==='undefined' || !globalThis.createImageBitmap) throw V3.unavailable('Browser PNG decoder required');
    const original=sample();
    const file=await writePNG(original);
    check(same(original.data,(await readPNG(file)).data),'PNG bytes');
    const bad=new Uint8Array(await file.arrayBuffer());
    bad[32]^=1;
    await rejects(()=>readPNG(new Blob([bad])));
    await rejects(()=>readPNG(new Blob(['not a PNG'])));
  });
})();
