'use strict';

// Only display preferences are persisted.
const byId = id => document.getElementById(id);
const main = byId('main');
function preference(name, value) {
  try {
    if (value === undefined) return localStorage.getItem('cipherlab.' + name);
    localStorage.setItem('cipherlab.' + name, value);
  } catch { /* A browser may disable storage for local files. */ }
}
let ar = preference('lang') === 'ar', expert = preference('mode') === 'expert';
let light = preference('theme') === 'light', route = '', toastId;
const t = (english, arabic) => ar ? arabic : english;
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const smallScreen = matchMedia('(max-width:900px)');
const navLabels = {
  dashboard:['Dashboard','لوحة التحكم'], caesar:['Caesar Cipher','شفرة قيصر'],
  playfair:['Playfair Cipher','شفرة بلايفير'], hill:['Hill Cipher','شفرة هيل'],
  des:['DES','DES'], rsa:['RSA','RSA'], aes:['AES','AES'], hashing:['Hashing','التجزئة'],
  comparison:['Algorithm Comparison','مقارنة الخوارزميات'], avalanche:['Avalanche Effect','تأثير الانهيار'],
  file:['File Encryption','تشفير الملفات'], image:['Image Encryption','تشفير الصور'],
  integrity:['Hash Integrity','التحقق من السلامة'], learn:['Learning Center','مركز التعلم']
};
const titleFor = id => navLabels[id]?.[Number(ar)] ?? id;
const algorithms = ['caesar','playfair','hill','des','rsa','aes','hashing'];
const labIds = ['comparison','avalanche','file','image','integrity'];
const groups = [
  [['Overview','نظرة عامة'],['dashboard']],
  [['Classical ciphers','الشفرات الكلاسيكية'],['caesar','playfair','hill']],
  [['Symmetric ciphers','التشفير المتماثل'],['des','aes']],
  [['Public keys & exchange','المفاتيح العامة والتبادل'],['rsa']],
  [['Hashing & MAC','التجزئة والمصادقة'],['hashing']],
  [['Signatures & PKI','التوقيعات والشهادات'],[]],
  [['Network protocols','بروتوكولات الشبكة'],[]],
  [['Steganography','الإخفاء وتحليله'],[]],
  [['Files & images','الملفات والصور'],['file','image','integrity']],
  [['Input & security','فحص المدخلات والأمان'],[]],
  [['Visual experiments','العرض والمقارنة'],['comparison','avalanche']],
  [['Learning hub','مركز التعلّم'],['learn']],
  [['Verification','التحقق والاختبارات'],[]]
];
for(const {id,group,title} of V3.pages.values()){
  navLabels[id]=title;
  groups[group][1].push(id);
}

// A small inline stroke icon set on a shared 24-unit grid.
const glyphs = {
  dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  caesar:'M4 9a8.5 8.5 0 0 1 14-3l2 2V3m0 5h-5M20 15A8.5 8.5 0 0 1 6 18l-2-2v5m0-5h5',
  playfair:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
  hill:'M7 3H4v18h3M17 3h3v18h-3M9 8h.5M14.5 8h.5M9 12h.5M14.5 12h.5M9 16h.5M14.5 16h.5',
  des:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  key:'M14 13a6 6 0 1 0-3.1-3L3 18v3h4v-3h3v-2l3.2-3.1ZM16.3 7.5h.1',
  aes:'M12 2 3.8 5.4V11c0 5.5 4 9 8.2 11 4.2-2 8.2-5.5 8.2-11V5.4ZM8.5 12l2.3 2.4 4.8-5',
  hash:'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
  comparison:'M4 4v16h17M8 16v-5M13 16V5M18 16V8',
  avalanche:'M2 12h5l3-9 4 18 3-9h5',
  file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 12h5M8 16h8',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 18l6-6 4 4 4-5 4 5M11 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  integrity:'M5 16v-4a7 7 0 1 1 14 0v2m-3-2a4 4 0 0 0-8 0v2q0 3-1 5m5-7q.1 6-2 9m6-6q-.1 3-2 6m5-4-1 2M3 8Q7-1 17 3',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  play:'M6 4v16l14-8z',pause:'M8 5v14M16 5v14',prev:'M5 5v14M19 5v14L9 12z', next:'M19 5v14M5 5v14l10-7z',
  reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  copy:'M8 8h13v13H8zM4 16H3V3h13v1',
  trash:'M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5', upload:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
  shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  'arrow-left':'M21 12H3m7-7-7 7 7 7','arrow-right':'M3 12h18m-7-7 7 7-7 7',swap:'M3 7h18l-4-4M21 17H3l4 4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',unlock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0m-4 7v3',
  eye:'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  'eye-off':'M3 3l18 18M9 6q8-2 13 6l-3 4M5 8l-3 4q6 9 14 6',
  check:'M4 12l5 5L20 6',x:'M5 5l14 14M5 19 19 5',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.2',
  chevron:'M9 5l7 7-7 7',plus:'M4 12h16M12 4v16',minus:'M4 12h16', alert:'M2 21h20L12 3ZM12 10v4m0 3v.2',
  settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zm6 10h4v6h-4z', bolt:'M14 2 4 14h7l-1 8L20 10h-7Z',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6M7 10h6m-3-3v6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  menu:'M4 3.5h16a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1ZM9 4v16',
  hamburger:'M3 6h18M3 12h18M3 18h18',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19',
  moon:'M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
  code:'M7 6l-5 6 5 6M17 6l5 6-5 6M14 4l-4 16',
  diagonal:'M5 19 19 5M6 5h13v13', cap:'M2 9l10-5 10 5-10 5ZM6 11v6q6 5 12 0v-6M22 9v7'
};
function icon(name,size=18) {
  const key = ({rsa:'key',hashing:'hash',learn:'book'})[name] ||
    (V3.pages.has(name) ? ['info','caesar','aes','key','hash','check','globe','image','file','search','avalanche','book','check'][V3.pages.get(name).group] : name);
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="${glyphs[key] || glyphs.info}"/></svg>`;
}
function heading(id, subtitle='', extraHTML='') {
  return `<header class="page-heading"><div><h1>${icon(id,26)}${titleFor(id)}</h1>${subtitle ? '<p>'+subtitle+'</p>':''}</div>${extraHTML}</header>`;
}
function toast(message, isError=false) {
  clearTimeout(toastId);
  byId('messages').innerHTML = `<div class="notice ${isError?'error':''}">${icon(isError?'alert':'check')}${esc(message)}</div>`;
  toastId=setTimeout(()=>byId('messages').replaceChildren(),3500);
}
async function copy(value) {
  try {
    await navigator.clipboard.writeText(String(value));
    toast(t('Copied to clipboard','تم النسخ إلى الحافظة'));
  } catch { toast(t('Select the text and copy it manually.','حدّد النص وانسخه يدويًا.'),true); }
}
function download(data, filename) {
  const link = document.createElement('a');
  link.href=URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type:'text/plain;charset=utf-8'}));
  link.download=filename;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

// Dashboard. Each plate is a projected square with its own circuitry and edge lights.
const series = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const colors = {caesar:'var(--accent)',playfair:'var(--purple)',hill:'var(--blue)',des:'var(--yellow)',rsa:'var(--accent)',aes:'var(--blue)',hashing:'var(--purple)'};
function engineArt() {
  const plate = (y,n) => {
    const c=['#6696fc','#2bc9ce','#5cf7d9'][n];
    const side=`M-128 0L-6 63Q0 66 6 63L128 0v13L6 76Q0 79-6 76L-128 13Z`;
    const surface=`M-126 -3L-7 -64Q0 -67 7 -64L126 -3Q132 0 126 3L7 64Q0 67-7 64L-126 3Q-132 0-126 -3Z`;
    return `<g transform="translate(300 ${y})"><g class="plate level-${n}">
      <path d="${side}" fill="url(#edge)" stroke="${c}" stroke-width=".85"/>
      <path d="M0 65v13M-127 8l127 65 127-65" stroke="${c}" fill="none" opacity=".62"/>
      ${series(2,k=>`<g transform="scale(${k?-1:1} 1)">${series(25,i=>`<path d="M${9+i*4.55} ${64-i*2.34}v7" stroke="${c}" stroke-width="1.8" opacity="${i%6===0?1:.4}"/>`)}</g>`)}
      <path d="${surface}" stroke="${c}" stroke-width="2.1" fill="url(#top-${n})"/>
      <path d="${surface}" transform="scale(.92)" fill="none" stroke="${c}" opacity=".65"/>
      <path d="${surface}" transform="scale(.72)" fill="none" stroke="${c}" stroke-dasharray="3 3" opacity=".8"/>
      <g transform="matrix(1 .515 -1 .515 0 0)" fill="none" stroke="${c}">
        ${series(4,k=>`<g transform="rotate(${k*90})">${series(9,j=>`<path d="M${j*7-28} 35v${j%3+5}l${(j-4)*2} ${4+j%2*3}V56" opacity=".65" stroke-width=".65"/><circle cx="${j*9-36}" cy="56" r="1" fill="${c}" stroke="none"/>`)}<circle cx="49" cy="49" r="2.3" fill="${c}"/></g>`)}
        <rect x="-35" y="-35" rx="5" width="70" height="70" fill="#032531" stroke-width="1.2"/>
        <rect x="-39" y="-39" rx="6" width="78" height="78" opacity=".6"/>
        ${n===2?`<g transform="translate(0 -2) scale(1.13)" stroke="#b8ffed" stroke-width="4.2">
        <path d="M-11-4v-7a11 11 0 0 1 22 0v7"/>
        <rect x="-18" y="-5" width="36" height="28" rx="5" fill="#67f6d6" stroke="#84ffe4" stroke-width="2"/>
        <path d="M0 9v5" stroke="#053846" stroke-linecap="round"/><circle cy="7" r="4" fill="#053846" stroke="none"/>
        </g>`:`<rect x="-27" y="-27" width="54" height="54" fill="${c}" opacity=".45"/>`}
      </g>
      <path d="M-126 3L-7 64Q0 67 7 64L126 3" stroke="#ccfff8" opacity=".88" fill="none"/>
      <path class="spark" d="M-126 3L-7 64Q0 67 7 64L126 3" stroke="white" stroke-width="2.5" stroke-dasharray="18 260" fill="none"/>
      </g></g>`;
  };
  const tracks=series(2,k=>`<g transform="translate(300 205) scale(${k?-1:1} 1)" fill="none" stroke="${k?'#799df9':'#3ddfbf'}" stroke-width="1">
    ${series(7,i=>{
      const a=20+i*14, b=5+i*7;
      const d=`M-${a} -${b} l-97 -50 h-26 l-${56+i*4} -${28+i*2}`;
      return `<path d="${d}" opacity=".3"/><path d="${d}" transform="scale(1 -1)" opacity=".36"/>
      <path d="${d}" class="spark" transform="scale(1 ${i%2?-1:1})" stroke-dasharray="14 280" style="animation-delay:-${i*.52}s" />
      <circle cx="-${a+123+56+i*4}" cy="-${b+78+i*2}" r="2.5" opacity=".7"/>`;
    })}
    ${series(4,i=>`<path d="M-68 ${12*i-20}H-145l-30 ${9*i-14}H-268" opacity=".46" />`)}
    <circle cx="-159" r="3" fill="currentColor"/>
  </g>`);
  return `<svg viewBox="0 0 600 400" id="device" aria-hidden="true">
    <defs>
      <linearGradient id="edge"><stop stop-color="#166073"/><stop offset=".25" stop-color="#092b42"/><stop offset=".49" stop-color="#17586a"/><stop offset=".51" stop-color="#0d334d"/><stop offset="1" stop-color="#071728"/></linearGradient>
      ${['#254796','#126279','#107c79'].map((c,n)=>`<linearGradient id="top-${n}" x2="1" y2="1">
      <stop stop-color="${c}"/><stop offset=".35" stop-color="#092331"/><stop offset=".64" stop-color="${c}"/><stop offset="1" stop-color="#061d31"/></linearGradient>`).join('')}
      <radialGradient id="light"><stop stop-color="#abfff5" stop-opacity=".93"/><stop offset=".27" stop-color="#2afadb" stop-opacity=".52"/><stop offset="1" stop-color="#16d7c0" stop-opacity="0"/></radialGradient>
    </defs>
    ${tracks}
    <g transform="translate(300 190)" fill="none" stroke="#50dec6">
      ${series(3,i=>`<path d="M0 -${83+18*i}l${160+i*35} ${83+18*i}L0 ${83+18*i}l-${160+i*35} -${83+18*i}Z" opacity="${.25-.05*i}" stroke-dasharray="4 6"/>`)}
    </g>
    <g fill="none" stroke="#55bcbb" opacity=".45" stroke-dasharray="3 6">
      <path d="M300 14v357M172 75v223M428 75v223M225 77V47M375 77V47M225 265v65M375 265v65"/>
    </g>
    ${series(22,i=>`<circle cx="${140+(i*53)%318}" cy="${i%2?34+(i*21)%96:273+(i*47)%94}" r="${1+i%3*.63}" fill="${i%2?'#6be3d7':'#709bff'}" class="pulse" style="animation-delay:-${i*.26}s"/>`)}
    <ellipse cx="300" cy="275" rx="180" ry="97" opacity=".4" fill="url(#light)"/>
    ${plate(247,0)}
    <ellipse cx="300" cy="222" rx="158" ry="72" fill="url(#light)"/>
    ${plate(188,1)}
    <ellipse cx="300" cy="169" rx="160" ry="72" fill="url(#light)"/>
    ${plate(123,2)}
    <g id="packets"></g>
  </svg>`;
}
let runningHero, heroPaused = reduced.matches, inverse = false, filter = 'all';
function stopHero(){runningHero?.abort();}
function animateDevice() {
  const events = runningHero = new AbortController();
  const area = byId('machine'), device=byId('device');
  let paths=[], offset=0, previous=0, frame, words=[], last=-1;
  function tick(now) {
    if(events.signal.aborted) return;
    // The first compositor timestamp can predate our synchronous initial paint.
    offset=(offset+Math.max(0,Math.min(now-previous,70))/5700)%1;
    previous=now;
    for(const [el,start,end,phase] of paths) {
      const step=(offset+phase)%1;
      const x=start+(end-start)*step;
      el.setAttribute('cx',x);
      el.style.opacity=Math.sin(step*Math.PI);
    }
    // Follow one character through the device, in the chosen direction.
    if(words.length){
      const index=Math.floor(offset*5);
      const phase=(offset*5)%1;
      const sending=inverse?1:0;
      const side=phase<.5?sending:1-sending;
      const active=index*2+side;
      if(active!==last){
        words.forEach((word,k)=>Array.from(word.children).forEach((letter,i)=>{
          letter.classList.toggle('lit',k===side&&i===index);
        }));
        last=active;
      }
      const token=byId('token');
      const x=phase<.5 ? 151+phase*245 : 449-(1-phase)*245;
      token.setAttribute('transform','translate('+(inverse?600-x:x)+' 195)');
      token.style.opacity=Math.min(1,Math.abs(Math.sin(phase*2*Math.PI))*1.35);
      token.style.color=side?'var(--blue)':'var(--accent)';
      token.lastElementChild.textContent=words[side].children[index].textContent;
    }
    if(!heroPaused) frame=requestAnimationFrame(tick);
  }
  function motion() {
    area.classList.toggle('paused',heroPaused);
    describe('freeze',heroPaused?t('Play','تشغيل'):t('Pause','إيقاف مؤقت'),icon(heroPaused?'play':'pause',15));
    cancelAnimationFrame(frame);
    tick(performance.now());
  }
  let demo;
  async function stream() {
    if (!demo) {
      try {
        demo=await CL.run('caesar','HELLO',{shift:3});
      } catch {
        if (!events.signal.aborted) byId('reverse').textContent=t('Retry','إعادة المحاولة');
        return;
      }
    }
    const source=demo.steps.map(step=>step.input).join(''), result=demo.output;
    if(events.signal.aborted) return;
    paths=[]; offset=0; last=-1;
    byId('packets').innerHTML=series(2,k=>{
      const x=k?519:81, c=k?'var(--blue)':'var(--accent)';
      const word=k?result:source;
      const label=k?t('CIPHERTEXT','نص مشفر'):t('PLAINTEXT','نص صريح');
      return `<g transform="translate(${x} 196)" style="color:${c}">
        <rect x="-63" y="-29" width="126" height="58" rx="9" fill="var(--surface)" stroke="currentColor" stroke-opacity=".7"/>
        <text y="-7" fill="var(--muted)" font-size="11.5" font-weight="600" letter-spacing="1" text-anchor="middle">${label}</text>
        <text y="17" class="flow-word" fill="currentColor" font-family="var(--mono)" font-size="22" font-weight="700" text-anchor="middle">${Array.from(word,(letter,i)=>`<tspan x="${(i-2)*17}">${letter}</tspan>`).join('')}</text>
      </g>${series(4,i=>`<circle class="packet" fill="${c}" cx="${x}" cy="${185+i*12}" r="2.3"/>`)}`;
    })+`<g id="token" opacity="0" style="opacity:0">
        <rect x="-11" y="-12" width="22" height="24" rx="5" stroke="currentColor" fill="var(--bg)"/>
        <text font-family="var(--mono)" fill="currentColor" font-size="16" font-weight="700" y="5" text-anchor="middle"></text>
      </g>`;
    words=Array.from(area.querySelectorAll('.flow-word'));
    byId('packets').querySelectorAll('circle').forEach((el,i)=>{
      const x=i<4?145:429;
      paths.push([el,inverse?x+27:x,inverse?x:x+27,i*.313]);
    });
    describe('reverse',t('Reverse the Caesar shift','اعكس اتجاه إزاحة قيصر'),
      icon(inverse?'arrow-left':'arrow-right',15)+t('Caesar','قيصر')+'<bdi dir="ltr">'+(inverse?'−3':'+3')+'</bdi>'+icon('swap',14));
    area.classList.toggle('inverse',inverse);
    if(heroPaused) tick(performance.now());
  }
  area.addEventListener('pointermove',e=>{
    if(heroPaused||reduced.matches) return;
    const box=area.getBoundingClientRect();
    device.style.transform=`translate(${(e.clientX-box.left)/box.width*14-7}px,${(e.clientY-box.top)/box.height*12-6}px)`;
  });
  area.addEventListener('pointerleave',()=>device.style.transform='');
  byId('reverse').onclick=()=>{inverse=!inverse;stream();};
  byId('freeze').onclick=()=>{heroPaused=!heroPaused;motion();};
  events.signal.addEventListener('abort',()=>cancelAnimationFrame(frame));
  stream();
  motion();
}

function miniature(id) {
  let art='';
  const cell=(x,y,txt,on=false,size=19)=>`<g transform="translate(${x} ${y})">
    <rect width="${size-2}" height="${size-2}" rx="2.5" fill="currentColor" fill-opacity="${on?.25:.03}" stroke="currentColor" stroke-opacity="${on?.98:.25}"/>
    <text x="${size/2-1}" y="${size/2+2}" font-size="${size*.55}" fill="currentColor">${txt}</text></g>`;
  if(id==='caesar') art=`<g transform="translate(80 64)" fill="none" stroke="currentColor">
    <circle r="58" opacity=".25"/><circle r="52"/><circle r="35" opacity=".66"/><circle r="21" stroke-dasharray="1 4" stroke-width="3"/>
    <g class="ring">${series(26,i=>`<g transform="rotate(${i*360/26})"><text y="-40" fill="currentColor" stroke="none" font-size="10">${String.fromCharCode(65+i)}</text><path d="M0 -52v3" opacity=".5"/></g>`)}</g>
    ${series(26,i=>`<text transform="rotate(${i*360/26})" y="-25" font-size="7" fill="currentColor" stroke="none" opacity=".7">${String.fromCharCode(65+(i+3)%26)}</text>`)}
    <path d="M-8 -55h16L4-21h-8Z" fill="currentColor" fill-opacity=".23"/>
    <path d="M-10 0H10L5-5M10 0l-5 5" stroke-width="2"/>
  </g>`;
  if(id==='playfair') art=series(25,i=>cell(34+i%5*19,8+Math.floor(i/5)*19,'PLAYFIREXMBCDGHKNOQSTUVWZ'[i],[2,4,12,14].includes(i)))+
    '<path d="M80 16h38v38H80Z" fill="none" stroke="currentColor" stroke-dasharray="3 2" class="march"/>';
  if(id==='hill') art=`<g fill="none" stroke="currentColor" stroke-width="2">
    <path d="M23 23h-7v66h7m43 0h7V23h-7M108 23h-7v66h7m21 0h7V23h-7M82 51l10 10m-10 0 10-10"/>
    </g>${series(6,i=>`<text x="${[32,56,32,56,118,118][i]}" y="${[46,46,76,76,46,76][i]}" font-size="18" fill="currentColor">${[3,3,2,5,7,4][i]}</text>`)}
    <rect x="20" y="27" width="48" height="27" fill="currentColor" opacity=".16" rx="5" class="scan-row"/>
    <rect x="105" y="27" width="26" height="58" rx="5" fill="currentColor" opacity=".13"/>`;
  if(id==='des') art=series(2,i=>`<g transform="translate(0 ${i*43})" stroke="currentColor" fill="none">
      <path d="M40 2V24l80 22M120 2v22L40 46M120 12H40"/><rect x="68" y="3" width="24" height="18" rx="4" fill="var(--surface)"/>
      <text x="80" y="16" font-size="13" stroke="none" fill="currentColor">F</text><circle cx="40" cy="12" r="6"/><path d="M34 12h12"/>
      <path d="M40 2V24l80 22M120 2v22L40 46" stroke-width="4" stroke-dasharray="4 102" class="march"/>
      </g>`);
  if(id==='rsa') art=series(2,k=>`<g transform="translate(${k?108:52} 53) rotate(${k?135:-45})" stroke="currentColor" stroke-width="2.4" fill="none">
    <circle r="26" cy="-16" stroke-dasharray="2 4" opacity=".4"/><circle cy="-16" r="16"/><circle cy="-20" r="5"/><path d="M-4 0v38H9v-7H3v-8h7v-8H4V0"/></g>`);
  if(id==='aes') art=`<g transform="translate(80 58) scale(1 .62) rotate(-45) translate(-40 -40)">${series(16,i=>cell(i%4*20,Math.floor(i/4)*20,'00 44 88 CC 11 55 99 DD 22 66 AA EE 33 77 BB FF'.split(' ')[i],i%5===0,20))}</g>`;
  if(id==='hashing') art=series(80,i=>`<text x="${19+i%10*13}" y="${10+Math.floor(i/10)*12}" fill="currentColor" opacity="${i%7===0?1:.47}" font-size="11" class="pulse" style="animation-delay:-${i*.27}s">${(13*i%23)%2}</text>`);
  return `<svg class="mini" aria-hidden="true" viewBox="0 0 160 110" text-anchor="middle">${art}</svg>`;
}
const categories = [
  ['all','All','الكل'],['classical','Classical','كلاسيكي'],['symmetric','Symmetric','متماثل'],['asymmetric','Asymmetric','غير متماثل'],['hash','Hashing','التجزئة']
];
const captions = {
  caesar:['classical','Shift substitution','إزاحة الحروف'],
  playfair:['classical','Digraph substitution','استبدال أزواج الحروف'],
  hill:['classical','Matrix multiplication','ضرب المصفوفات'],
  des:['symmetric','Feistel network','شبكة فايستل'],
  rsa:['asymmetric','Public-key encryption','تشفير بالمفتاح العام'],
  aes:['symmetric','Block transformation','تحويل الكتل'],
  hashing:['hash','One-way digest','بصمة أحادية الاتجاه']
};
function gallery(){
  byId('filters').innerHTML=categories.map(([key,en,arabic])=>`<button data-filter="${key}" aria-pressed="${key===filter}">${t(en,arabic)}</button>`).join('');
  byId('gallery').innerHTML=algorithms.filter(id=>filter==='all'||filter===captions[id][0]).map((id,i)=>{
    const [type,en,arabic]=captions[id],cat=categories.find(c=>c[0]===type);
    return `<a href="#${id}" class="specimen" style="--tone:${colors[id]};animation-delay:${i*45}ms">
      <div class="spec-label"><span class="eyebrow">${t(cat[1],cat[2])}</span>${icon('diagonal',17)}</div>
      <div class="spec-body"><div><h3>${titleFor(id)}</h3><p>${t(en,arabic)}</p></div>${miniature(id)}</div>
    </a>`;
  }).join('');
}
function dashboard() {
  main.append(byId('overview').content.cloneNode(true));
  byId('hero-label').textContent=t('CipherLab 03 · Interactive cryptography','سايفر لاب ٠٣ · مختبر التشفير التفاعلي');
  byId('tagline').innerHTML=t('Explore the<br>mathematics of<br><em>encryption.</em>','اكتشف عالم<br><em>رياضيات التشفير</em>');
  byId('hero-desc').textContent=t('Encrypt and decrypt messages, then follow each transformation step by step.','شفّر الرسائل وفكّ تشفيرها، ثم تتبّع كل عملية حسابية خطوة بخطوة.');
  byId('launch').innerHTML=`<a href="#caesar" class="btn primary">${t('Open Encryption Lab','افتح مختبر التشفير')}${icon('arrow-right',17)}</a>
    <button class="btn" id="explore">${icon('play',15)}${t('Explore Visualizations','استكشف الرسوم التوضيحية')}</button>`;
  byId('explore').onclick=()=>{
    Workspace.explore();
    go('aes',true);
  };
  byId('engine').innerHTML=engineArt();
  animateDevice();
  byId('explorer-label').textContent=t('Foundations','أساسيات التشفير');
  const directory=document.createElement('section');
  directory.className='lab-directory stack';
  directory.innerHTML='<h2>'+t('All laboratories','كل المعامل')+'</h2><div class="v3-grid">'+
    groups.slice(1).map(([label,ids],i)=>'<article class="panel stack"><h3><span dir="ltr">'+String(i+1).padStart(2,'0')+
      '</span> '+t(...label)+'</h3><div>'+ids.map(key=>'<a href="#'+key+'">'+titleFor(key)+icon('diagonal',15)+'</a>').join('')+'</div></article>').join('')+'</div>';
  main.append(directory);
  gallery();
  byId('filters').onclick=e=>{
    if(!e.target.dataset.filter)return;
    filter=e.target.dataset.filter;
    gallery();
    byId('filters').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
}

// Reference notes. Each worked example matches the Load example button.
let chapterId = 'caesar', checkResults = null, checking = false;
function chapterNotes(id) {
  switch(id) {
    case 'caesar': return {
      intro:t('Julius Caesar used a shift of three letters. With any shift, the distance between two letters stays the same.','استخدم يوليوس قيصر إزاحة قدرها ثلاثة حروف. ومهما تغيّر المفتاح تظل المسافة بين أي حرفين ثابتة.'),
      key:t('Choose an integer k. Every 26 steps bring you back to the same letter.','اختر عددًا صحيحًا k. بعد كل 26 خطوة تعود إلى الحرف نفسه.'),
      forward:t('Number A through Z from 0 to 25. Add k and keep the remainder after division by 26.','رقّم الحروف من A إلى Z بدءًا من الصفر. أضف k ثم خذ باقي القسمة على 26.'),
      reverse:t('Subtract k instead. Wrap negative values back into the range 0–25.','اطرح k، ثم أعد القيم السالبة إلى المجال من 0 إلى 25.'),
      math:'E(x) = (x + k) mod 26  ·  D(y) = (y − k) mod 26',
      example:'k = 3   ·   H = 7   →   (7 + 3) mod 26 = 10 = K\nHELLO   →   KHOOR   →   HELLO',
      use:t('A wheel makes modular arithmetic easy to see. With only 25 nonzero shifts, this cipher is suitable for puzzles and lessons only.','تسهّل العجلة فهم حساب البواقي. توجد 25 إزاحة غير صفرية فقط، لذا تُستخدم الشفرة للألغاز والتعليم.'),
      q:t('Why did a space stay in place?','لماذا لم تتغيّر المسافات؟'),
      a:t('Only Latin letters have a position on this wheel. Punctuation, digits and Arabic letters pass through unchanged.','لا توجد على العجلة إلا حروف لاتينية. تظل علامات الترقيم والأرقام والحروف العربية كما هي.'),
      links:[]
    };
    case 'playfair': return {
      intro:t('Charles Wheatstone devised this system in 1854. Lord Playfair promoted it. The partner of a letter helps determine its replacement.','ابتكر تشارلز ويتستون هذه الطريقة عام 1854 وروّج لها اللورد بلايفير. يتحدد بديل كل حرف بحسب الحرف المقترن به.'),
      key:t('Write the keyword once without duplicates. Complete a 5 × 5 square with unused letters, merging I and J.','اكتب حروف المفتاح دون تكرار، ثم أكمل المربع ببقية الحروف بعد دمج I وJ.'),
      forward:t('Split into pairs. Separate duplicates or complete the final pair with X (Q after X). Move right in a row, down in a column, or swap columns across a rectangle.','كوّن أزواجًا. افصل الحرفين المتماثلين أو أكمل الزوج الأخير بحرف X، أو Q بعد X. تحرّك يمينًا في الصف أو لأسفل في العمود أو بدّل العمودين في المستطيل.'),
      reverse:t('Move left or up with wrapping. Use the same rectangle rule. Read the recovered pairs before interpreting any fillers.','تحرّك يسارًا أو لأعلى مع الالتفاف. لا تتغيّر قاعدة المستطيل. اقرأ الأزواج المستعادة قبل تفسير الحشو.'),
      math:'(r₁, c₁), (r₂, c₂)   →   (r₁, c₂), (r₂, c₁)',
      example:'PLAYFAIR EXAMPLE\nP L A Y F  /  I R E X M  /  B C D G H  /  K N O Q S  /  T U V W Z\nHI → BM   ·   DE → OD   ·   TREE → TR EX EX → UI XM XM',
      use:t('The square allows pencil-and-paper encryption and hides simple single-letter counts. Repeated pairs still form patterns. Study it as a historical cipher.','يمكن تطبيقها بالورقة والقلم وتخفي التكرار البسيط للحروف المفردة. تبقى أنماط لأزواج الحروف، لذا تصلح للدراسة التاريخية.'),
      q:t('Can I remove every X after decryption?','هل أحذف كل حرف X بعد فك التشفير؟'),
      a:t('An X might belong to the message. The cipher also loses the original distinction between I and J. Automatic cleanup could change the meaning.','قد يكون X حرفًا أصليًا، كما يضيع الفرق بين I وJ. قد يغيّر الحذف التلقائي معنى الرسالة.'),
      links:[['Arizona State University · Playfair','https://math.asu.edu/sites/default/files/playfair.pdf']]
    };
    case 'hill': return {
      intro:t('Lester Hill introduced matrix-based encryption in 1929. Each output letter can depend on several input letters.','قدّم ليستر هيل التشفير بالمصفوفات عام 1929. يمكن أن تتأثر قيمة حرف واحد بعدة حروف من المدخلات.'),
      key:t('Choose a 2 × 2 or 3 × 3 matrix K with gcd(det K, 26) = 1. Use A = 0 and form column vectors.','اختر مصفوفة 2 × 2 أو 3 × 3 يكون محددها أوليًا نسبيًا مع 26. ابدأ من A = 0 وكوّن متجهات عمودية.'),
      forward:t('Complete a short final vector with X. Multiply each row by the input column and reduce each sum modulo 26.','أكمل العمود الأخير بحرف X عند الحاجة. اضرب كل صف في عمود الإدخال وخذ باقي قسمة المجموع على 26.'),
      reverse:t('Find the modular inverse of the determinant and multiply it by the adjugate. Apply that inverse matrix to the ciphertext. A trailing X can be ambiguous.','أوجد المعكوس الضربي للمحدد واضربه في المصفوفة المرافقة. طبّق المصفوفة العكسية على النص المشفر. قد يكون X الأخير جزءًا من الرسالة.'),
      math:'C = KP mod 26   ·   K⁻¹ = det(K)⁻¹ adj(K) mod 26',
      example:'K = [3 3 / 2 5]   ·   det K = 9   ·   9 × 3 ≡ 1 (mod 26)\nHE → [7, 4]ᵀ → [33, 34]ᵀ → [7, 8]ᵀ → HI\nHELP → HIAT',
      use:t('A useful demonstration of linear mixing. Its linear structure makes Hill unsuitable for protecting modern messages.','مثال واضح على المزج الخطي. البنية الخطية تحدّ من قدرتها على حماية الرسائل الحديثة.'),
      q:t('Is a nonzero determinant enough?','هل يكفي أن يكون المحدد غير صفري؟'),
      a:t('No. For example, 2 has no inverse modulo 26 because it shares a factor with 26. Two different vectors could give the same result.','لا. العدد 2 مثلًا يشترك مع 26 في عامل، فلا معكوس له بترديد 26. قد يعطي متجهان مختلفان النتيجة نفسها.'),
      links:[]
    };
    case 'des': return {
      intro:t('DES became a US standard in 1977. It splits a 64-bit block into two halves and exchanges their roles across 16 Feistel rounds.','أصبح DES معيارًا أمريكيًا عام 1977. يقسّم كتلة من 64 بت إلى نصفين يتبادلان دوريْهما خلال 16 جولة فايستل.'),
      key:t('Enter eight bytes in hexadecimal. Eight parity bits leave 56 effective key bits. Permutations and rotations generate sixteen 48-bit round keys.','أدخل ثمانية بايتات بصيغة ست عشرية. بعد استبعاد ثمانية بتات للتكافؤ يبقى 56 بت للمفتاح. تُنتج التبديلات والدورانات 16 مفتاحًا بطول 48 بت لكل منها.'),
      forward:t('Permute the input. In each round, expand R, XOR with the subkey, substitute through eight S-boxes and permute. XOR with L. Exchange halves before the final permutation.','بدّل مواقع بتات المدخل. في كل جولة وسّع R ثم طبّق XOR مع المفتاح الفرعي ومرّر الناتج عبر ثمانية صناديق استبدال وأعد ترتيبه. طبّق XOR مع L وبدّل النصفين قبل التبديل النهائي.'),
      reverse:t('Run the same network from the last round key to the first. Each XOR can be undone by repeating it with the same value.','استخدم الشبكة نفسها بمفاتيح الجولات من الأخير إلى الأول. يمكن إلغاء XOR بتكرارها بالقيمة نفسها.'),
      math:'Lᵢ = Rᵢ₋₁   ·   Rᵢ = Lᵢ₋₁ ⊕ F(Rᵢ₋₁, Kᵢ)',
      example:'K = 133457799BBCDFF1\n0123456789ABCDEF  →  85E813540F0AB405\nL₀ = CC00CCFF    R₀ = F0AAF0AA    R₁ = EF4A6544',
      use:t('The identical round structure simplifies teaching decryption. The short key is obsolete. NIST withdrew DES in 2005. Use it to study legacy systems only.','يسهّل تماثل الجولات شرح فك التشفير. المفتاح قصير وقد سحب NIST المعيار عام 2005. استخدمه لدراسة الأنظمة القديمة فقط.'),
      q:t('Why does text mode give a different result?','لماذا يختلف الناتج في وضع النص؟'),
      a:t('Text mode encrypts UTF-8 bytes and adds PKCS#7 padding. Single-block mode reads exactly eight raw bytes from 16 hex digits.','يشفّر وضع النص بايتات UTF-8 ويضيف حشو PKCS#7. تقرأ الكتلة الواحدة ثمانية بايتات مباشرة من 16 خانة ست عشرية.'),
      links:[['NIST · FIPS 46-3','https://csrc.nist.gov/pubs/fips/46-3/final']]
    };
    case 'rsa': return {
      intro:t('Rivest, Shamir and Adleman developed RSA in 1977. A sender can encrypt using the recipient’s public key. Only the recipient should hold the private key.','طوّر ريفست وشامير وأدلمان RSA عام 1977. يستخدم المرسِل المفتاح العام للمستقبِل، ويحتفظ المستقبِل وحده بالمفتاح الخاص.'),
      key:t('In the teaching model choose distinct primes p and q. Compute n = pq and φ = (p − 1)(q − 1). Choose e coprime to φ, then find d such that ed ≡ 1 mod φ.','في النموذج التعليمي اختر عددين أوليين مختلفين. احسب n وφ واختر e أوليًا نسبيًا مع φ، ثم احسب d بحيث يكون باقي قسمة ed على φ مساويًا للواحد.'),
      forward:t('For a number 0 ≤ M < n, raise M to the power e modulo n. For real messages the OAEP workspace applies randomized encoding before RSA.','ارفع العدد M إلى القوة e بترديد n بعد التأكد من وقوعه بين صفر و‎n−1‎. يضيف وضع OAEP ترميزًا عشوائيًا قبل تطبيق RSA على الرسالة.'),
      reverse:t('Use the private exponent d modulo n. OAEP also checks and removes the padding before returning the message.','استخدم الأسّ الخاص d بترديد n. في وضع OAEP يجري التحقق من الحشو وإزالته قبل عرض الرسالة.'),
      math:'C = Mᵉ mod n   ·   M = Cᵈ mod n',
      example:'p = 61   q = 53   n = 3233   φ = 3120\ne = 17   d = 2753   ·   17 × 2753 = 15 × 3120 + 1\n65 → 2790 → 65',
      use:t('RSA-OAEP can transport short secrets without sharing a decryption key. The small textbook example is deterministic and only suitable for arithmetic practice.','يتيح RSA-OAEP نقل أسرار قصيرة دون مشاركة مفتاح فك التشفير. يعطي المثال الحسابي الصغير نتيجة حتمية ويُستخدم للتعلّم فقط.'),
      q:t('Why does a 2048-bit key accept at most 190 bytes here?','لماذا يقبل مفتاح 2048 بت هنا 190 بايت فقط؟'),
      a:t('OAEP with SHA-256 reserves 2 × 32 + 2 bytes of a 256-byte block. Count UTF-8 bytes, since a character can take more than one byte.','يحجز OAEP مع SHA-256 مساحة 66 بايت من أصل 256. احسب عدد بايتات UTF-8 فقد يشغل الحرف عدة بايتات.'),
      links:[['MIT · RSA','https://news.mit.edu/2011/rivest-unlocks-cryptographys-past-looks-toward-future'],['RFC 8017 `7.1','https://www.rfc-editor.org/rfc/rfc8017.html#section-7.1']]
    };
    case 'aes': return {
      intro:t('NIST standardized Rijndael as AES in 2001. Each block is 16 bytes, arranged in a 4 × 4 state by columns.','اعتمد NIST خوارزمية ريندال باسم AES عام 2001. تتألف الكتلة من 16 بايت مرتّبة بالأعمدة في مصفوفة 4 × 4.'),
      key:t('The 128, 192 and 256-bit keys give 10, 12 and 14 rounds respectively. The key schedule derives one key for each round plus the initial key.','تعطي مفاتيح 128 و192 و256 بت على الترتيب 10 و12 و14 جولة. يُشتق مفتاح لكل جولة إضافة إلى المفتاح الابتدائي.'),
      forward:t('XOR with the initial key. Substitute each byte, rotate rows, mix columns and XOR with a round key. Skip column mixing in the last round.','طبّق XOR مع المفتاح الابتدائي. استبدل كل بايت وأزح الصفوف وامزج الأعمدة ثم طبّق XOR مع مفتاح الجولة. تجاهل المزج في الجولة الأخيرة.'),
      reverse:t('For a single block, start with the last key and undo the operations in reverse order. GCM instead uses AES on counters and verifies an authentication tag.','للكتلة الواحدة، ابدأ بآخر مفتاح واعكس العمليات بترتيب معكوس. يستخدم GCM تشفير العدّادات ويتحقق من وسم المصادقة.'),
      math:'S₀ = P ⊕ K₀   ·   Sᵢ = MixColumns(ShiftRows(SubBytes(Sᵢ₋₁))) ⊕ Kᵢ',
      example:'K = 000102030405060708090A0B0C0D0E0F\nP = 00112233445566778899AABBCCDDEEFF\nS₀ = 00102030405060708090A0B0C0D0E0F0\nC = 69C4E0D86A7B0430D8CDB78070B4C55A',
      use:t('AES-GCM combines confidentiality with tamper detection for messages and files. Never reuse an IV with the same key. The block demo is for inspecting rounds.','يجمع AES-GCM بين السرّية وكشف التعديل في الرسائل والملفات. لا تُعِد استخدام متجه التهيئة نفسه مع المفتاح نفسه. يوضح مثال الكتلة ما يحدث في الجولات.'),
      q:t('Why does the ciphertext change each time?','لماذا يتغير النص المشفر كل مرة؟'),
      a:t('GCM generates a fresh 12-byte IV here. Keep it with the ciphertext and the 16-byte tag. The key stays separate.','يولّد المختبر متجه تهيئة جديدًا بطول 12 بايت. احتفظ به مع النص المشفر ووسم المصادقة ذي الـ16 بايت، واحفظ المفتاح بشكل منفصل.'),
      links:[['NIST · FIPS 197','https://csrc.nist.gov/pubs/fips/197/final'],['NIST · SP 800-38D','https://csrc.nist.gov/pubs/sp/800/38/d/final']]
    };
    case 'hashing': return {
      intro:t('A hash maps bytes to a fixed-size fingerprint. SHA-2 followed SHA-1 and includes SHA-256, SHA-384 and SHA-512.','تحوّل دالة التجزئة البايتات إلى بصمة ثابتة الطول. ظهرت عائلة SHA-2 بعد SHA-1 وتشمل SHA-256 وSHA-384 وSHA-512.'),
      key:t('Choose a hash function and exact input bytes. A plain hash has no secret key. An extra space or a different encoding can change the digest.','اختر دالة التجزئة وحدّد البايتات بدقة. لا تتطلب التجزئة العادية مفتاحًا سريًا. قد يؤدّي اختلاف الترميز أو إضافة مسافة إلى تغيير البصمة.'),
      forward:t('SHA-256 pads the input with a 1 bit, zeros and the original bit length. It combines 512-bit blocks into an evolving eight-word state.','يضيف SHA-256 بتًا قيمته 1 ثم أصفارًا وطول المدخل الأصلي بالبت. تُعالَج كتل من 512 بت لتحديث حالة تتكون من ثماني كلمات.'),
      reverse:t('Compute the hash again and compare it with a trusted digest. Many possible inputs share the same finite output space, so a digest cannot be uniquely reversed.','أعد حساب البصمة وقارنها ببصمة موثوقة. تشترك مدخلات كثيرة في نطاق نتائج محدود، لذا لا يمكن استرجاع مدخل وحيد من البصمة.'),
      math:'H(message) = digest   ·   H(candidate) ≟ digest',
      example:'abc → 61 62 63 → SHA-256\nba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      use:t('Use SHA-256 for file comparisons. A digest alone cannot authenticate the sender. SHA-1 is included only to compare legacy outputs.','استخدم SHA-256 لمقارنة الملفات. لا تثبت البصمة وحدها هوية المرسِل. أُدرج SHA-1 لمقارنة النتائج القديمة فقط.'),
      q:t('Why are there 64 characters in a SHA-256 hex digest?','لماذا تحتوي بصمة SHA-256 الست عشرية على 64 خانة؟'),
      a:t('Each hexadecimal digit represents four bits. Dividing 256 by four gives 64. Switching to Base64 only changes the representation.','تمثل الخانة الست عشرية أربعة بتات. قسمة 256 على أربعة تعطينا 64. التحويل إلى Base64 يغيّر طريقة العرض فقط.'),
      links:[['NIST · FIPS 180-4','https://csrc.nist.gov/pubs/fips/180-4/upd1/final'],['NIST · SHA','https://csrc.nist.gov/projects/hash-functions/nist-policy-on-hash-functions']]
    };
  }
}
// Recreate contextual warnings even when a local mode switch rebuilds the panel.
function lessonContext(id) {
  main.querySelector('.v3-strip')?.remove();
  const destinations={aes:'modes',des:'modes',rsa:'oaep',hashing:'multihash',learn:'guide',comparison:'bench',avalanche:'bits'};
  const next=destinations[id], mode=byId('ws-mode')?.value;
  let warning='';
  if(['caesar','playfair','hill'].includes(id)) warning=t('Historical cipher · for teaching only','تشفير تاريخي للتعليم فقط');
  if(id==='rsa'&&mode!=='oaep') warning=t('Textbook RSA is for learning. The small example uses 17 because 65537 exceeds φ. Generated examples use 65537.','RSA الخام للتعلّم فقط. في المثال الصغير يتجاوز 65537 قيمة φ فنستخدم 17. الأمثلة المولّدة تستخدم 65537.');
  if(id==='des') warning=mode==='text'
    ?t('Legacy DES in ECB mode reveals repeated blocks. Classroom use only.','خوارزمية DES قديمة ووضع ECB يكشف الكتل المتكررة. للتعليم فقط.')
    :t('DES has only 56 effective key bits. Classroom use only.','الطول الفعلي لمفتاح DES هو 56 بت فقط. للتعليم فقط.');
  if(id==='aes'&&mode==='block') warning=t('A single AES block demonstrates rounds. Use a fresh key and GCM for authenticated messages.','الكتلة المفردة توضح جولات AES. استخدم مفتاحًا جديدًا ووضع GCM لحماية الرسائل والتحقق من سلامتها.');
  if(id==='image') warning=t('ECB reveals patterns. CBC alone cannot verify integrity. Protect the original file with AES-GCM.','يكشف ECB الأنماط ولا يتحقق CBC وحده من السلامة. احمِ الملف الأصلي باستخدام AES-GCM.');
  if(id==='comparison') warning=t('Classical ciphers and DES are for lessons only. Shorter times do not imply stronger protection.','الشفرات الكلاسيكية وDES للتعليم فقط. قِصر زمن التنفيذ لا يدل على قوة الحماية.');
  if(id==='avalanche'&&byId('lab-alg')?.value==='des') warning=t('DES is obsolete. A large bit difference does not make it secure.','خوارزمية DES قديمة. اختلاف عدد كبير من البتات لا يجعلها آمنة.');
  if((id==='hashing'&&byId('ws-hash')?.value==='SHA-1')||(id==='integrity'&&byId('lab-alg')?.value==='SHA-1')){
    warning=t('SHA-1 is vulnerable to collisions. Use SHA-256 or stronger for new integrity checks.','يمكن إيجاد تصادمات في SHA-1. استخدم SHA-256 أو أقوى لفحوص السلامة الجديدة.');
  }
  if(!warning&&!V3.pages.has(next)) return;
  const strip=document.createElement('div');
  strip.className='row v3-strip';
  if(warning) strip.innerHTML='<span class="v3-warning">'+esc(warning)+'</span>';
  if(V3.pages.has(next)) strip.innerHTML+='<a class="btn sm" href="#'+next+'">'+esc(titleFor(next))+' ↗</a>';
  main.querySelector('.page-heading')?.after(strip);
}
function learning() {
  main.innerHTML=heading('learn',t('Choose an algorithm to study its inputs, follow a worked example and try it yourself.','اختر خوارزمية لدراسة مدخلاتها، ثم تتبّع مثالًا محلولًا وجرّبه بنفسك.'),
    `<div class="row"><button class="btn" id="check-link">${icon('check')}${t('Core self-tests','اختبارات الأساسيات')}</button>
    <a class="btn primary" href="#checks">${t('All checks','كل الاختبارات')}</a></div>`);
  main.append(byId('reference').content.cloneNode(true));
  lessonContext('learn');
  byId('chapter-list').innerHTML=algorithms.map(id=>`<button class="btn" data-chapter="${id}">${icon(id,16)}${titleFor(id)}</button>`).join('');
  byId('chapter-list').onclick=e=>{
    const btn=e.target.closest('[data-chapter]');
    if(btn){chapterId=btn.dataset.chapter;displayChapter();}
  };
  byId('check-link').onclick=()=>byId('checks').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  displayChapter();
  showChecks();
}
function displayChapter(){
  const id=chapterId, book=chapterNotes(id);
  const type=categories.find(x=>x[0]===captions[id][0]);
  if(id==='caesar') book.links.push(['University of Rhode Island · Shift','https://cs.uri.edu/cryptography/classical-ciphers/shift/article.html']);
  if(id==='hill') book.links.push(['University of Kentucky · Hill','https://www.cs.uky.edu/~klapper/basics.pdf#page=27']);
  for(const button of byId('chapter-list').children) button.setAttribute('aria-pressed',String(button.dataset.chapter===id));
  const hash=id==='hashing';
  const sections=[
    [t('Parameters','المعاملات'),book.key],
    [hash?t('Hash','التجزئة'):t('Encryption','التشفير'),book.forward],
    [hash?t('Verification','التحقق'):t('Decryption','فك التشفير'),book.reverse]
  ];
  byId('chapter').innerHTML=`<div class="chapter-title" style="--tone:${colors[id]}">
    <div><div class="eyebrow">${t(type[1],type[2])}</div><h2>${titleFor(id)}</h2><p>${book.intro}</p></div>${miniature(id)}</div>
    <div class="chapter-columns">${sections.map(([label,body],n)=>`<section><h3><span class="mono">0${n+1}</span> ${label}</h3><p>${body}</p></section>`).join('')}</div>
    <div class="worked"><div><h3>${t('Worked example','مثال محلول')}</h3><code>${esc(book.math)}</code><pre>${esc(book.example)}</pre></div>
    <a class="btn primary" data-example href="#${id}">${icon('play',15)}${t('Try this example','جرّب المثال')}</a></div>
    <h3>${t('Uses and limitations','الاستخدامات والقيود')}</h3><p>${book.use}</p>
    <details><summary>${book.q}</summary><p>${book.a}</p></details>
    <div class="row sources">${book.links.map(([label,url])=>`<a href="${url}" dir="ltr" rel="noopener noreferrer" target="_blank">${label} ${icon('diagonal',13)}</a>`).join('')}</div>`;
}
function showChecks(){
  if(route!=='learn') return;
  const count=checkResults?.filter(item=>item.pass).length;
  byId('checks').innerHTML=`<header class="row"><div><h2>${t('Self-tests','الاختبارات الذاتية')}</h2>
    <p>${t('Compare known answers, reverse operations and check how damaged inputs are handled.','قارن النتائج بأمثلة مرجعية، واعكس العمليات واختبر التعامل مع البيانات التالفة.')}</p></div>
    <button class="btn primary" id="run-checks" ${checking?'disabled':''}>${icon(checking?'clock':'play',15)}
    ${checking?t('Running…','جارٍ الاختبار…'):t('Run tests','شغّل الاختبارات')}</button></header>
    ${checkResults?`<h3>${t('Passed','اختبارات ناجحة')} <bdi>${count} / ${checkResults.length}</bdi></h3>
    <div class="check-grid">${checkResults.map(item=>`<div class="row ${item.pass?'':'error'}">${icon(item.pass?'check':'alert',16)}<code>${esc(item.name)}</code>
      ${item.pass?'':esc(item.error || t('Unexpected result','نتيجة غير متوقعة'))}</div>`).join('')}</div>`:''}`;
  byId('run-checks').onclick=async()=>{
    checking=true;
    checkResults=null;
    showChecks();
    try { checkResults=await CL.selfTest(); }
    catch(err){toast(Workspace.errorText(err),true);}
    finally {checking=false;showChecks();}
  };
}

// Cipher workspaces and the shared trace player.
const Workspace = (() => {

  const sessions = new Map();
  let id, s, host, events, scrubTimer, liveTimer, request = 0, exploring = false;
  const $ = name => host.querySelector('#ws-' + name);
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const literal = value => `<bdi dir="ltr">${esc(String(value))}</bdi>`;
  const info = text => `<span class="ws-help">${icon('info',15)}<span>${text}</span></span>`;
  const roundText = () => t('Round','الجولة');
  const ciphertextTitle = () => id === 'hashing' ? t('Digest','البصمة') : t('Ciphertext','النص المشفر');
  function action(key, symbol, label, cls='btn', attrs='') {
    return `<button type="button" data-action="${key}" class="${cls}" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${symbol ? icon(symbol,17) : ''}${cls.includes('icon-btn') ? '' : label}</button>`;
  }
  const drop = (name, label, current, list) => `<select id="ws-${name}" aria-label="${label}">${list.map(item=>{
    let [value,title] = Array.isArray(item) ? item : [item,item];
    return `<option value="${value}" ${String(value)===String(current)?'selected':''}>${title}</option>`;
  }).join('')}</select>`;
  const field = (label, contents) => `<label class="field"><span>${label}</span>${contents}</label>`;
  const entry = (name,value,attrs='') => `<input id="ws-${name}" dir="ltr" spellcheck="false" autocomplete="off" value="${esc(String(value))}" ${attrs}>`;
  const isNative = () => id==='aes' || id==='des' || id==='hashing' || s.mode==='oaep';
  const isBlock = () => s.mode==='block';
  const canSwap = () => !isNative() && s.encoding==='text' || isBlock() && s.encoding==='hex';
  const defaults = size => size===3 ? [[6,24,1],[13,16,10],[20,17,15]] : [[3,3],[2,5]];
  function example(kind, mode='') {
    const samples = {
      caesar:{plain:'HELLO',shift:3},
      playfair:{plain:'HIDE THE GOLD IN THE TREE STUMP',key:'PLAYFAIR EXAMPLE'},
      hill:{plain:'HELP',key:defaults(2)},
      des:{plain:'0123456789ABCDEF',key:'133457799BBCDFF1',mode:'block',encoding:'hex'},
      rsa:{plain:'65',mode:'number',p:'61',q:'53',e:'17'},
      aes:{plain:'00112233445566778899AABBCCDDEEFF',key:'000102030405060708090A0B0C0D0E0F',bits:128,mode:'block',encoding:'hex'},
      hashing:{plain:'abc',hash:'SHA-256',encoding:'hex'}
    };
    const obj={cipher:'', encoding:'text', step:0, speed:1, expected:'', ...samples[kind]};
    if(mode && mode!==obj.mode){
      Object.assign(obj,{mode,plain:'Meet me at noon.'});
      if(mode==='oaep'||mode==='gcm'||kind==='des') obj.encoding='base64';
    }
    return obj;
  }
  function description() {
    switch(id){
      case 'caesar': return t('Shift each Latin letter around a circular alphabet.','حرّك كل حرف لاتيني على دائرة الأبجدية.');
      case 'playfair': return t('Follow pairs of letters across a 5 × 5 key square.','تتبّع أزواج الحروف داخل مربع المفتاح 5 × 5.');
      case 'hill': return t('Multiply letter vectors by an invertible matrix modulo 26.','اضرب متجهات الحروف في مصفوفة قابلة للعكس بترديد 26.');
      case 'aes': return t('Trace one AES block or protect a message with AES-GCM.','تتبع كتلة AES واحدة أو احمِ رسالة باستخدام AES-GCM.');
      case 'des': return t('Legacy cipher • Educational use only. Inspect all 16 Feistel rounds.','خوارزمية قديمة للتعليم فقط. استكشف جولات فايستل الست عشرة.');
      case 'rsa': return t('Explore modular arithmetic or use an RSA-OAEP key pair.','استكشف حساب البواقي أو استخدم زوج مفاتيح RSA-OAEP.');
      case 'hashing': return t('Compute a one-way fingerprint and check it against a known digest.','احسب بصمة في اتجاه واحد وتحقق من مطابقتها لبصمة معروفة.');
    }
  }
  function configuration() {
    const gen = action('generate','shuffle',t('Random key','مفتاح عشوائي'),'btn sm');
    const mode = list => field(t('Operation','العملية'),drop('mode',t('Operation','العملية'),s.mode,list));
    const block = ['block',t('Single block · Hex','كتلة واحدة · Hex')];
    const key = label => `<div class="ws-flex">${field(label,entry('key',s.key,'class="mono"'))}</div>`;
    switch(id){
      case 'caesar':
        return `<div class="ws-shift row">${icon('key')}<label for="ws-shift">${t('Shift key','قيمة الإزاحة')}</label>${entry('shift',s.shift,'type="number" step="1"')}<span>0</span><input type="range" aria-label="${t('Shift','الإزاحة')}" id="ws-slider" min="0" max="25" value="${(s.shift%26+26)%26}"><span>25</span>${gen}</div>`;
      case 'playfair':
        return key(t('Keyword · A–Z','كلمة المفتاح · A–Z'))+gen+info(t('Spaces are removed. I and J share one cell. Fillers X or Q remain after decryption.','تُحذف المسافات ويشترك I وJ في خانة. تظل حروف الحشو X أو Q بعد فك التشفير.'));
      case 'hill':
        return field(t('Key matrix','مصفوفة المفتاح'),drop('size','n',s.key.length,[[2,'2 × 2'],[3,'3 × 3']]))+
          `<div class="ws-numbers" dir="ltr" style="--n:${s.key.length}">${s.key.flat().map((n,i)=>entry('k'+i,n,`type="number" data-cell="${i}" aria-label="K ${Math.floor(i/s.key.length)+1},${i%s.key.length+1}"`)).join('')}</div>${gen}`+
          info(t('Latin letters only. A = 0, Z = 25. The last block may end with X padding.','حروف لاتينية فقط. A = 0 وZ = 25. قد تنتهي الكتلة الأخيرة بحشو X.'));
      case 'des':
        return mode([block,['text','UTF-8 · ECB / PKCS#7']])+key(t('64-bit key · Hex','مفتاح 64 بت · Hex'))+gen;
      case 'aes':
        return mode([block,['gcm','UTF-8 · AES-GCM']])+field(t('Key size','حجم المفتاح'),drop('bits','AES',s.bits,[128,192,256]))+key(t('Key · Hex','المفتاح · Hex'))+gen+
          info(s.mode==='gcm' ? t('Output contains the random 12-byte IV, ciphertext and 16-byte tag. Generate your own key for private messages.','يضم الناتج متجه تهيئة عشوائيًا بطول 12 بايت والنص المشفر ووسمًا بطول 16 بايت. أنشئ مفتاحك الخاص للرسائل الخاصة.') : t('Teaching mode · One 16-byte block without padding. Choose AES-GCM for text.','وضع تعليمي لكتلة واحدة بطول 16 بايت دون حشو. اختر AES-GCM لتشفير النصوص.'));
      case 'rsa': {
        const select=mode([['number',t('Learning · Integer','تعليمي · عدد صحيح')],['text',t('Learning · UTF-8','تعليمي · UTF-8')],['oaep','RSA-OAEP · SHA-256']]);
        if(s.mode!=='oaep') return select+['p','q','e'].map(k=>field(k,entry(k,s[k],'class="ws-prime" inputmode="numeric" maxlength="12"'))).join('')+gen+info(t('Textbook RSA only. Choose different primes p and q and an exponent e coprime to φ(n).','للتعليم فقط. اختر عددين أوليين مختلفين p وq وأسًّا e أوليًا نسبيًا مع φ(n).'));
        return select+action('generate','key',t('Generate 2048-bit pair','إنشاء زوج مفاتيح 2048 بت'))+
          `<details class="ws-keys" ${s.keysOpen?'open':''}><summary>${t('Import or export PEM keys','استيراد مفاتيح PEM أو تصديرها')}</summary><div class="ws-two">${['publicKey','privateKey'].map((k,i)=>`<div>${field(i?t('Private key · PKCS#8','مفتاح خاص · PKCS#8'):t('Public key · SPKI','مفتاح عام · SPKI'),`<textarea id="ws-${k}" dir="ltr" spellcheck="false" autocomplete="off">${esc(s[k]||'')}</textarea>`)}<div class="row"><label class="btn sm">${icon('upload',15)}${t('Import','استيراد')}<input type="file" id="ws-${k}-file" class="ws-file" accept=".pem,.txt"></label>${action(k,'download',t('Export','تصدير'),'btn sm')}</div></div>`).join('')}</div></details>`+info(t('Maximum 190 UTF-8 bytes for a 2048-bit key. Keep the private key secret. Keys stay in memory for this session.','الحد الأقصى 190 بايت UTF-8 لمفتاح 2048 بت. حافظ على سرية المفتاح الخاص. تظل المفاتيح في الذاكرة طوال الجلسة.'));
      }
      case 'hashing': return field(t('Hash function','دالة التجزئة'),drop('hash','SHA',s.hash,[['SHA-1',t('SHA-1 · Legacy','SHA-1 · قديم')],'SHA-256','SHA-384','SHA-512']))+
        `<label class="btn sm">${icon('upload',15)}${t('Hash a file','بصمة ملف')}<input id="ws-upload" class="ws-file" type="file"></label>`+
        info(t('Editing the text updates the digest automatically. Hashes cannot be decrypted.','تتحدّث البصمة تلقائيًا عند تعديل النص. لا يمكن فك البصمة لاسترجاع النص.'));
    }
  }


  function errorText(error) {
    const errors={
      engine:['The local connection was interrupted. Reload the page.','انقطع الاتصال المحلي. أعد تحميل الصفحة.'],
      webcrypto:['This operation needs a browser with Web Crypto support.','تحتاج هذه العملية إلى متصفح يدعم Web Crypto.'],
      empty:['Enter a message in the source field.','أدخل رسالة في حقل المصدر.'],
      shift:['Enter an integer shift. Negative values are allowed.','أدخل عددًا صحيحًا للإزاحة. الأعداد السالبة مقبولة.'],
      letters:['Use Latin letters A–Z.','استخدم الحروف اللاتينية A–Z.'],
      playkey:['A keyword must contain Latin letters.','أدخل كلمة مفتاح بحروف لاتينية.'],
      pair:['Enter an even number of ciphertext letters for Playfair.','أدخل عددًا زوجيًا من حروف النص المشفر لبلايفير.'],
      matrix:['Enter a 2 × 2 or 3 × 3 matrix of integers.','أدخل مصفوفة أعداد صحيحة بحجم 2 × 2 أو 3 × 3.'],
      inverse:['This matrix has no inverse. Its determinant and 26 must have a greatest common divisor of 1.','لا يوجد معكوس لهذه المصفوفة. يجب أن يساوي القاسم المشترك الأكبر بين المحدد و26 العدد 1.'],
      multiple:['The number of encrypted letters must be a multiple of the matrix size.','يجب أن يقبل عدد الحروف المشفرة القسمة على حجم المصفوفة.'],
      deskey:['Use exactly 16 hexadecimal digits for the DES key.','استخدم 16 خانة سداسية عشرية لمفتاح DES.'],
      aeskey:['Match the selected AES size with 32, 48 or 64 hexadecimal digits.','طابق طول مفتاح AES المختار باستخدام 32 أو 48 أو 64 خانة سداسية عشرية.'],
      block:['Use exactly 16 bytes for an AES block or 8 bytes for a DES block.','استخدم 16 بايت بالضبط لكتلة AES أو 8 بايت لكتلة DES.'],
      invalid:['Check the key and the input format. The data may be damaged.','تحقّق من المفتاح وتنسيق الإدخال. قد تكون البيانات تالفة.'],
      hex:['Enter hexadecimal byte pairs using 0–9 and A–F.','أدخل أزواجًا سداسية عشرية من 0–9 وA–F.'],
      base64:['Enter a valid Base64 value.','أدخل قيمة Base64 صالحة.'],
      binary:['Use groups of eight bits containing only 0 and 1.','استخدم مجموعات من ثمانية بتات تحتوي على 0 و1 فقط.'],
      primes:['Use two different odd primes between 3 and 999983.','استخدم عددين أوليين فرديين مختلفين بين 3 و999983.'],
      exponent:['Choose e between 1 and φ(n), excluding both, with gcd(e, φ(n)) = 1.','اختر e أكبر من 1 وأصغر من φ(n) وأوليًا نسبيًا معها.'],
      modulus:['For text, choose primes whose product exceeds 255.','للنصوص، اختر عددين أوليين حاصل ضربهما أكبر من 255.'],
      number:['Use nonnegative decimal integers smaller than n.','استخدم أعدادًا صحيحة عشرية غير سالبة وأصغر من n.'],
      public:['Provide a valid 2048-bit RSA public key in PEM format.','أدخل مفتاح RSA عامًا صالحًا بطول 2048 بت بتنسيق PEM.'],
      private:['Provide a valid 2048-bit RSA private key in PEM format.','أدخل مفتاح RSA خاصًا صالحًا بطول 2048 بت بتنسيق PEM.'],
      long:['RSA-OAEP accepts at most 190 UTF-8 bytes with this key.','الحد الأقصى مع هذا المفتاح 190 بايت UTF-8 في RSA-OAEP.'],
      dependency:['This feature needs the Python cryptography package. Install it and restart CipherLab.','تحتاج هذه الميزة إلى مكتبة cryptography في بايثون. ثبّتها وأعد تشغيل الموقع.'],
      password:['Enter your password.','أدخل كلمة المرور.'],
      file:['Select a valid CipherLab encrypted file.','اختر ملفًا مشفرًا صالحًا من CipherLab.'],
      auth:['Authentication failed. Check the password or key and whether the data has changed.','فشل التحقق. راجع كلمة المرور أو المفتاح وتأكد من عدم تغيير البيانات.'],
      hash:['Choose a supported hash function.','اختر دالة تجزئة مدعومة.'],
      limit:['This input is too large. Try a shorter sample.','الإدخال كبير جدًا. جرّب عيّنة أصغر.']
    };
    return t(...(errors[error?.message || error] || errors.invalid));
  }
  function editor(which) {
    const plain=which==='plain', hash=id==='hashing';
    const name=plain ? hash?t('Input','المدخلات'):t('Plaintext','النص الأصلي') : ciphertextTitle();
    const formats=[['hex','Hex'],['base64','Base64'],['binary',t('Binary','ثنائي')]];
    if(!isNative()) formats.unshift(['text',id==='rsa'?t('Decimal','عشري'):t('Text','نص')]);
    const text=plain && s.file ? `${s.file.name} · ${s.file.size} B` : s[which];
    const ph=plain ? t('Type your message…','أدخل رسالتك…') : hash ? t('Digest','البصمة') : t('Paste a value to decrypt…','ألصق نصًا مشفرًا لفكه…');
    return `<div class="ws-editor">
      <div class="ws-editor-head row"><label for="ws-${which}">${name}</label>
        ${plain?`<span class="mono muted">${s.file?t('File','ملف'):isBlock()?'Hex':s.mode==='number'?t('Decimal','عشري'):'UTF-8'}</span>`:drop('encoding',t('Output format','صيغة الناتج'),s.encoding,formats)}
      </div>
      <div class="ws-type"><textarea id="ws-${which}" aria-label="${name}" dir="${plain&&!isBlock()?'auto':'ltr'}" spellcheck="false" placeholder="${ph}" ${hash && (!plain||s.file)?'readonly':''}>${esc(text)}</textarea></div>
      <div class="row ws-tools"><span id="ws-${which}-length" dir="ltr"></span>
        ${!plain || !s.file ? action('copy-'+which,'copy',t('Copy','نسخ')+' · '+name,'icon-btn')+action('download-'+which,'download',t('Download','تنزيل')+' · '+name,'icon-btn') : ''}
        ${!hash || plain ? action('clear-'+which,'trash',t('Clear','مسح')+' · '+name,'icon-btn'):''}
      </div>
    </div>`;
  }
  function render(kind, loadExample=false) {
    leave();
    id=kind;
    s=!loadExample&&sessions.get(id)||example(id);
    sessions.set(id,s);
    const hashing=id==='hashing';
    const exampleBtn=action('example','reset',t('Load example','تحميل مثال'),'btn');
    main.innerHTML=heading(id,description(),exampleBtn);
    main.append(byId('cipher-workspace').content.cloneNode(true));
    main.querySelector('.ws').classList.toggle('ws-compact',expert);
    main.querySelector('.ws-config').innerHTML=configuration();
    lessonContext(id);
    byId('ws-transfer').insertAdjacentHTML('beforebegin',editor('plain')+editor('cipher'));
    const controls=hashing ? action('hash','hash',t('Hash','احسب البصمة'),'btn primary')+
              entry('expected',s.expected,`aria-label="${t('Expected digest','البصمة المتوقعة')}" placeholder="${t('Expected digest in selected format','البصمة المتوقعة بالصيغة المحددة')}"`)+
              action('verify','check',t('Verify','تحقّق')) :
              action('encrypt','lock',t('Encrypt','تشفير'),'btn primary')+
              action('decrypt','unlock',t('Decrypt','فك التشفير'))+
              `<div id="ws-swap" ${canSwap()?'':'hidden'}>${action('swap','swap',t('Swap texts','تبديل النصين'),'icon-btn')}</div>`;
    byId('ws-runtime').insertAdjacentHTML('beforebegin',controls);
    host=main;
    events=new AbortController();
    const opts={signal:events.signal};
    main.addEventListener('click',e=> {
      const button=e.target.closest('[data-action]');
      if(button) handleAction(button.dataset.action);
    },opts);
    main.addEventListener('input',handleInput,opts);
    main.addEventListener('change',handleChange,opts);
    main.addEventListener('pointerdown',rotateWheel,opts);
    main.addEventListener('keydown',e=>{
      if(e.target.id==='ws-jump'&&e.key==='Enter'){
        e.preventDefault();
        jump(e.target);
      }
      if(e.target.id==='ws-wheel' && ['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();
        changeRotation(s.shift+(e.key==='ArrowRight'?1:-1));
      }
    },opts);
    main.querySelector('.ws-keys')?.addEventListener('toggle',e=>s.keysOpen=e.target.open,opts);
    lengths();
    if(s.result) present();
    else if(!s.init){
      s.init=true;
      compute(false,false);
    } else if(hashing) compute(false,false);
    else preview();
  }
  function leave() {
    events?.abort();
    clearInterval(scrubTimer);
    clearTimeout(liveTimer);
    request++;
  }
  function lengths(){
    for(const k of ['plain','cipher']){
      const count = k==='plain' && s.file ? s.file.size+' B' : `${Array.from(s[k]).length.toLocaleString()} ${t('chars','حرف')}`;
      $(k+'-length').textContent=count;
    }
    if($('swap')) $('swap').hidden=!canSwap();
  }
  function status(message='',err=false){
    $('status').className=err?'error':'';
    $('status').textContent=message;
  }
  function stop(){
    clearInterval(scrubTimer);
    scrubTimer=null;
    if($('toggle')) $('toggle').innerHTML=action('play','play',t('Play','تشغيل'),'icon-btn');
  }
  function invalidate(){
    request++;
    stop();
    clearTimeout(liveTimer);
    s.result=null;
    $('playback').replaceChildren();
    $('runtime').replaceChildren();
    $('transfer').replaceChildren();
    host.querySelector('.ws-paper').classList.remove('ws-busy');
    status();
  }
  async function preview(){
    if(id!=='caesar' && id!=='playfair') return;
    const ticket=request;
    try {
      const element=id==='caesar' ? wheel({x:-1,y:-1}) : square({matrix:await CL.playfairMatrix(s.key),from:[],to:[]});
      if(ticket!==request) return;
      $('playback').innerHTML=`<div class="ws-preview panel">${element}</div>`;
    } catch {}
  }
  function handleInput(e){
    const el=e.target, key=el.id.slice(3);
    if(el.tagName==='SELECT'||el.type==='file') return;
    if(key==='seek'){stop(); frame(Number(el.value)); return;}
    if(key==='jump'){stop();return;}
    if(key==='expected'){s.expected=el.value; status(); return;}
    if(!['plain','cipher','shift','slider','key','p','q','e','privateKey','publicKey'].includes(key) && el.dataset.cell===undefined) return;
    invalidate();
    if(el.dataset.cell!==undefined){
      const i=Number(el.dataset.cell), n=s.key.length;
      s.key[Math.floor(i/n)][i%n]=el.value===''?'':Number(el.value);
      return;
    }
    if(key==='slider' || key==='shift'){
      s.shift=el.value===''?'':Number(el.value);
      if(key==='slider') $('shift').value=s.shift;
      else $('slider').value=(s.shift%26+26)%26;
      preview();
      return;
    }
    s[key]=el.value;
    if(id==='hashing'){
      s.cipher=$('cipher').value='';
      liveTimer=setTimeout(()=>compute(false,false),240);
    }
    if(key==='key') preview();
    lengths();
  }
  async function handleChange(e){
    const el=e.target,k=el.id.slice(3);
    if(!el.id.startsWith('ws-')) return;
    if(k==='jump'){
      jump(el);
    } else if(k==='speed'){
      s.speed=Number(el.value);
      if(scrubTimer) play(true);
    } else if(k==='encoding'){
      const old=s.encoding;
      let expected=s.expected,cipher=s.cipher;
      const convert=value=>{
        const bytes=old==='text'?CL.utf8(value):CL.decode(value,old);
        return el.value==='text'?CL.text(bytes):CL.encode(bytes,el.value);
      };
      try{
        if(cipher) cipher=convert(cipher);
        if(expected) expected=convert(expected);
      }catch(err){el.value=old; status(errorText(err),true); return;}
      if(!s.result) invalidate();
      else stop();
      s.encoding=el.value;
      $('cipher').value=s.cipher=cipher;
      if($('expected')) $('expected').value=s.expected=expected;
      status(); lengths();
      if(!s.result && id==='hashing') compute(false,false);
    } else if(k==='hash'){
      invalidate(); s.hash=el.value;
      lessonContext(id);
      s.cipher=$('cipher').value='';
      compute(false,false);
    } else if(k==='mode'){
      // Keep independent inputs and keys for each incompatible representation.
      sessions.set(id+'-'+s.mode,s);
      const target=id+'-'+el.value;
      const pending=sessions.get(target)||example(id,el.value);
      sessions.set(id,pending);
      render(id);
    } else if(k==='size'){
      invalidate();
      s.key=defaults(Number(el.value));
      render(id);
    } else if(k==='bits'){
      s.bits=Number(el.value);
      await generate();
    } else if(el.type==='file' && el.files.length){
      invalidate();
      const item=el.files[0]; el.value='';
      if(k==='upload'){
        s.file=item; s.plain=s.cipher='';
        render(id);
      }else{
        const name=k.replace('-file','');
        const ticket=request;
        try{
          if(item.size>16384) throw Error(name==='privateKey'?'private':'public');
          const value=await item.text();
          await CL.readRSA(value,name==='privateKey');
          if(ticket===request) {
            s[name]=$(name).value=value;
            status(t('Key imported.','تم استيراد المفتاح.'));
          }
        }catch(err){if(ticket===request) status(errorText(err),true);}
      }
    }
  }


  async function handleAction(key){
    if(key==='example'){render(id,true); return;}
    if(key==='generate'){await generate(); return;}
    if(key==='verify'){
      if(!s.expected.trim()){status(t('Paste the expected digest to compare.','ألصق البصمة المتوقعة للمقارنة.'),true);return;}
      if(!s.result) await compute(false,false);
      if(!s.result || id!=='hashing') return;
      try{
        const expected=CL.hex(CL.decode(s.expected,s.encoding));
        const match=CL.hex(CL.decode(s.cipher,s.encoding))===expected;
        status(match?t('Verified. Both digests match.','تم التحقق. البصمتان متطابقتان.'):t('Mismatch. Check the source and hash function.','البصمتان مختلفتان. تحقّق من المصدر ودالة التجزئة.'),!match);
      }catch(err){status(errorText(err),true);}
      return;
    }
    if(['encrypt','decrypt','hash'].includes(key)){await compute(key==='decrypt',true);return;}
    if(['publicKey','privateKey'].includes(key)){
      if(!s[key]?.trim()){status(t('Generate or import a key first.','أنشئ أو استورد مفتاحًا أولًا.'),true); return;}
      const ticket=request;
      try{await CL.readRSA(s[key],key==='privateKey');}
      catch(err){if(ticket===request) status(errorText(err),true); return;}
      if(ticket!==request) return;
      if(key==='privateKey'&&!confirm(t('The exported file contains an unencrypted private key. Anyone who has it can decrypt your messages. Save this file?','سيحتوي الملف على المفتاح الخاص دون تشفير. يمكن لأي شخص يحصل عليه فك رسائلك. هل تريد حفظه؟')))return;
      download(s[key],key+'.pem'); return;
    }
    const [verb,which]=key.split('-');
    if(verb==='clear'){
      invalidate();
      $(which).value=s[which]='';
      if(id==='hashing'){s.file=null; s.expected=''; render(id);}
      else{lengths();preview();}
      $(which).focus();
    } else if(verb==='copy'||verb==='download'){
      if(!s[which]){status(t('This field is empty.','هذا الحقل فارغ.'),true);return;}
      if(verb==='copy') copy(s[which]);
      else download(s[which],`${id}-${which}.txt`);
    } else if(verb==='swap'){
      invalidate();
      [s.plain,s.cipher]=[s.cipher,s.plain];
      $('plain').value=s.plain;
      $('cipher').value=s.cipher;
      lengths(); preview();
    } else if(verb==='play') play();
    else if(verb==='pause') stop();
    else if(['next','prev','reset'].includes(verb)){
      stop(); frame(verb==='reset'?0:s.step+(verb==='next'?1:-1));
    }
  }
  function busy(){
    host.querySelector('.ws-paper').classList.add('ws-busy');
    $('runtime').textContent=t('Working…','جارٍ الحساب…');
  }
  async function generate(){
    invalidate(); busy();
    const ticket=request;
    try{
      const values=await CL.generate(id,s);
      if(ticket!==request) return;
      Object.assign(s,values);
      render(id);
      status(t('New key ready. Run an operation to update the result.','المفتاح الجديد جاهز. أعد تنفيذ العملية لتحديث الناتج.'));
    }catch(err){
      if(ticket===request){invalidate();status(errorText(err),true);}
    }
  }
  async function compute(decrypt, animate){
    invalidate(); busy();
    const ticket=request, target=decrypt?'plain':'cipher';
    try {
      // A generated key pair is only created for the initial OAEP example.
      if(!animate && s.mode==='oaep'&&!s.privateKey&&!s.publicKey){
        const keys=await CL.generate('rsa',s);
        if(ticket!==request) return;
        Object.assign(s,keys);
        $('publicKey').value=s.publicKey; $('privateKey').value=s.privateKey;
      }
      if(id==='aes'&&CL.unhex(s.key).length*8!==s.bits) throw Error('aeskey');
      let input=decrypt?s.cipher:s.plain;
      if(s.file){
        CL.checkFileSize(s.file);
        input=new Uint8Array(await s.file.arrayBuffer());
        if(ticket!==request) return;
      }
      const convert=!isNative() && s.encoding!=='text';
      if(convert&&decrypt) input=CL.text(CL.decode(input,s.encoding));
      const result=await CL.run(id,input,s,decrypt,true);
      if(ticket!==request) return;
      s.result=result; s.decrypt=decrypt; s.step=0;
      s[target]=convert&&!decrypt?CL.encode(CL.utf8(result.output),s.encoding):result.output;
      $(target).value=s[target];
      lengths(); present();
      if(animate&&!reduce()){
        transfer(target);
        if(!expert&&s.result.steps.length>1) play();
      }
    }catch(err){
      if(ticket!==request) return;
      invalidate();status(errorText(err),true); preview();
    }finally{
      if(ticket===request) host.querySelector('.ws-paper').classList.remove('ws-busy');
    }
  }
  function transfer(target){
    const destination=$(target), center=destination.getBoundingClientRect(), source=$(target==='plain'?'cipher':'plain').getBoundingClientRect();
    const dx=source.left-center.left, dy=source.top-center.top;
    const scale=host.querySelector('.ws-msg').getBoundingClientRect();
    const flow=$('transfer');
    const chars=Array.from(s[target].slice(0,32)).slice(0,9);
    flow.style.left=(center.left-scale.left+center.width/2)+'px';
    flow.style.top=(center.top-scale.top+center.height/2)+'px';
    const marks=[];
    chars.forEach((letter,i)=>{
      const tag=document.createElement('i');
      marks.push(tag);
      tag.textContent=letter;
      flow.append(tag);
      const track=tag.animate([
        {transform:`translate(${dx*.7}px,${dy*.7}px)`,opacity:0},
        {transform:`translate(${dx*.5}px,${dy*.5-12*Math.sin(i)}px)`,opacity:1,offset:.4},
        {transform:`translate(${dx*.22+(i-4)*7}px,${dy*.22}px)`,opacity:0}
      ],{duration:415,delay:i*25,easing:'cubic-bezier(.3,.4,.5,1)'});
      track.onfinish=()=>tag.remove();
    });
    // Only the floating glyphs scramble. The editor always contains the complete result.
    for(let phase=0;phase<5;phase++) setTimeout(()=>{
      marks.forEach((mark,i)=>{
        if(mark.isConnected) mark.textContent=phase===4?chars[i]:chars[(i+phase+1)%chars.length];
      });
    },phase*70);
    destination.getAnimations().forEach(item=>item.cancel());
    destination.animate([{opacity:.25,filter:'blur(3px)'},{opacity:1,filter:'blur(0)'}],{duration:470});
  }
  function present(){
    const {steps,metadata}=s.result;
    if(id==='des'){
      const warnings=CL.desWarnings(CL.unhex(s.key));
      if(warnings.includes('weak')) status(t('Weak key. Every round uses the same DES subkey.','مفتاح ضعيف. تستخدم كل الجولات المفتاح الفرعي نفسه.'),true);
      if(warnings.includes('semiweak')) status(t('Semi-weak key. The DES schedule has only two distinct subkeys.','مفتاح شبه ضعيف. ينتج جدول DES مفتاحين فرعيين مختلفين فقط.'),true);
    }
    if(metadata.softwareAES) status(t('AES-192 uses the educational implementation in this browser.','يستخدم هذا المتصفح التنفيذ التعليمي لمفتاح AES-192.'));
    $('runtime').innerHTML=`${icon('clock',15)} ${metadata.executionTime.toFixed(3)} ms <span>·</span> ${metadata.inputSize} B → ${metadata.outputSize} B`;
    if(id==='hashing') $('cipher-length').textContent=`${metadata.outputSize*8} ${t('bits','بت')}`;
    if(!steps.length) return;
    const opened=exploring; exploring=false;
    const caption = id==='hashing'?t('Digest map','خريطة البصمة'):s.decrypt?t('Decryption trace','خطوات فك التشفير'):t('Encryption trace','خطوات التشفير');
    const speed=drop('speed',t('Playback speed','سرعة العرض'),s.speed,[0.5,1,1.5,2,4].map(v=>[v,v+'×']));
    const pauseBar=`<div class="ws-controls row" dir="ltr">
      ${action('reset','reset',t('Restart','إعادة'),'icon-btn')}
      ${action('prev','prev',t('Previous','السابق'),'icon-btn')}
      <span id="ws-toggle">${action('play','play',t('Play','تشغيل'),'icon-btn')}</span>
      ${action('next','next',t('Next','التالي'),'icon-btn')}
      ${speed}</div>`;
    const hint=s.mode==='gcm'?t('AES counter block #1 · IV ‖ 00000002. GCM encrypts this counter in both directions. The matrix is the keystream calculation, before XOR and authentication.','كتلة عداد AES الأولى · IV ‖ 00000002. يشفّر GCM العدّاد في الاتجاهين. توضح المصفوفة حساب تيار المفتاح قبل XOR والمصادقة.'):
      id==='des'&&!isBlock()?t('First 64-bit block. ECB treats each block independently. PKCS#7 adds between one and eight padding bytes.','الكتلة الأولى من 64 بت. يعالج ECB كل كتلة على حدة. يضيف PKCS#7 من بايت إلى ثمانية بايتات للحشو.'):
      metadata.truncated?id==='hashing'?t('Only the first 512 input bytes are displayed. All bytes were hashed.','تظهر أول 512 بايت فقط. حُسبت البصمة لجميع البايتات.'):t('The trace shows the first 512 steps. The result is complete.','يعرض الرسم أول 512 خطوة. الناتج كامل.'):'';
    const multi=steps.length>1;
    $('playback').innerHTML=`<details class="panel ws-trace" ${!expert||opened?'open':''}>
      <summary>${icon('eye')}<h2>${caption}</h2>${icon('chevron')}</summary>
      ${multi?`<div class="ws-timeline row">${pauseBar}
        <input id="ws-seek" type="range" dir="ltr" min="0" max="${steps.length-1}" value="${s.step}" aria-label="${t('Step','الخطوة')}">
        <input id="ws-jump" type="number" min="1" max="${steps.length}" step="1" dir="ltr" style="width:5.5rem"
          aria-label="${t('Jump to step','انتقل إلى خطوة')}" title="${t('Jump to step','انتقل إلى خطوة')}">
        <span id="ws-page"></span></div>`:''}
      ${hint?info(hint):''}
      <div id="ws-stage"></div>
    </details>`;
    host.querySelector('.ws-trace').addEventListener('toggle',e=>{if(!e.target.open) stop();});
    frame(s.step);
    if(opened){
      requestAnimationFrame(()=>{if($('playback')) $('playback').scrollIntoView({behavior:reduce()?'auto':'smooth',block:'center'});});
      if(multi&&!reduce())play();
    }
  }
  function play(keep=false){
    if(!s.result || s.result.steps.length<2) return;
    host.querySelector('.ws-trace').open=true;
    stop();
    if(!keep&&s.step===s.result.steps.length-1) frame(0);
    $('toggle').innerHTML=action('pause','pause',t('Pause','إيقاف مؤقت'),'icon-btn');
    scrubTimer=setInterval(()=>{
      frame(s.step+1);
      if(s.step===s.result.steps.length-1) stop();
    },(id==='caesar'?950:1400)/s.speed);
  }
  function jump(el){
    if(!s.result) return;
    stop();
    if(!el.value||!el.checkValidity()){
      el.reportValidity();
      return;
    }
    frame(el.valueAsNumber-1);
  }
  function frame(index){
    const steps=s.result.steps;
    s.step=Math.max(0,Math.min(index,steps.length-1));
    if($('seek')){
      $('seek').value=s.step;
      $('jump').value=s.step+1;
      $('seek').setAttribute('aria-valuetext',`${s.step+1} / ${steps.length}`);
      $('page').innerHTML=`${t('Step','خطوة')} ${literal(`${s.step+1} / ${steps.length}`)}`;
      host.querySelector('[data-action="prev"]').disabled=!s.step;
      host.querySelector('[data-action="next"]').disabled=s.step===steps.length-1;
    }
    const draw={caesar:caesarView,playfair:playfairView,hill:hillView,des:desView,aes:aesView,rsa:rsaView,hashing:hashView};
    const open=$('stage').querySelector('details')?.open;
    $('stage').innerHTML=draw[id](steps[s.step]);
    if(open&&$('stage').querySelector('details')) $('stage').querySelector('details').open=true;
  }


  // Geometry is kept left-to-right, including when the surrounding lesson is Arabic.
  const pairText=(a,b)=>`<div class="ws-pair" dir="ltr">${literal(a)}${icon('arrow-right',25)}${literal(b)}</div>`;
  const box=html=>`<div class="ws-formula" dir="ltr">${html}</div>`;
  const more=(label,inner)=>`<details class="ws-more"><summary>${label}</summary>${inner}</details>`;
  const traceView=(art,label,title,details)=>`<div class="ws-art" dir="ltr">${art}</div><div class="ws-explain"><div class="eyebrow">${label}</div><h3>${title}</h3>${details}</div>`;
  const matrix=(cells,n,cls='',styles=()=>'',size=1)=>`<div class="ws-matrix ${cls}" dir="ltr" style="--n:${n};--size:${size}">${cells.map((v,i)=>`<div class="ws-cell ${styles(i)}" style="--i:${i}">${esc(String(v))}</div>`).join('')}</div>`;
  const positions=i=>({x:(i%5)*48+24,y:Math.floor(i/5)*48+24});

  function wheel(d){
    const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const angle=d.shift??((Math.trunc(Number(s.shift))%26+26)%26);
    const plain=s.decrypt?d.y:d.x, cipher=s.decrypt?d.x:d.y;
    const step=360/26;
    const ring=(r,which,active)=>Array.from(alpha,(letter,index)=>{
      const rotation=index*step;
      const chosen=index===active;
      return `<g transform="rotate(${rotation}) translate(0 ${-r})">
        <line x1="0" y1="-14" x2="0" y2="${index%2?'-17':'-20'}" stroke="var(--border)" stroke-width="1.4"/>
        ${chosen?`<circle r="${which?10.9:12.5}" fill="${which?'var(--accent)':'var(--blue)'}" class="ws-pulse"/>`:''}
        <text style="fill:${chosen?'var(--on-accent)':which?'var(--accent)':'var(--text)'}" y="4.6" transform="rotate(${(which?angle*step:0)-rotation})">${letter}</text>
      </g>`;
    }).join('');
    return `<svg id="ws-wheel" viewBox="-168 -168 336 336" tabindex="0" role="slider" aria-label="${t('Drag to adjust the shift','اسحب لتغيير الإزاحة')}" aria-valuemin="0" aria-valuemax="25" aria-valuenow="${angle}" text-anchor="middle">
      <circle r="163" stroke="var(--border)" fill="var(--surface)"/>
      <circle r="121" stroke="var(--border)" fill="var(--raised)"/>
      <circle r="79" stroke="var(--accent)" stroke-dasharray="1 3" fill="var(--bg)"/>
      ${ring(138,false,plain)}
      <g id="ws-rotor" transform="rotate(${-angle*step})">${ring(98,true,cipher)}</g>
      <text y="-22" style="font-size:11px;letter-spacing:2px;fill:var(--muted)">${t('SHIFT','الإزاحة')}</text>
      <text y="16" style="font-size:35px;fill:var(--accent)">${angle}</text>
      <path d="M-20,36 H20 M16,32 L20,36 L16,40 M-16,32 L-20,36 L-16,40" fill="none" stroke="var(--muted)" stroke-width="1.5"/>
      ${plain>=0?`<path d="M0,-124 V-110" transform="rotate(${plain*step})" fill="none" stroke="var(--accent)" stroke-width="2" class="ws-flow"/>`:''}
    </svg>`;
  }
  function changeRotation(value){
    const focus=document.activeElement===$('wheel');
    const old=Number($('slider').value);
    s.shift=(value%26+26)%26;
    $('shift').value=$('slider').value=s.shift;
    function rotate(){
      if(!reduce()){
        const delta=((s.shift-old+39)%26-13)*360/26;
        const end=-s.shift*360/26;
        $('rotor').animate([{transform:`rotate(${end+delta}deg)`},{transform:`rotate(${end}deg)`}],{duration:210,easing:'ease-out'});
      }
      if(focus) $('wheel').focus({preventScroll:true});
    }
    // Keep the wheel anchored under the pointer while recalculating the live preview.
    if(s.result){
      const source=s.decrypt?s.cipher:s.plain;
      if(source){
        stop();
        const ticket=++request;
        const decrypt=s.decrypt;
        const data=decrypt&&s.encoding!=='text'?CL.text(CL.decode(source,s.encoding)):source;
        CL.run('caesar',data,s,decrypt).then(result=>{
          if(ticket!==request) return;
          s.result=result;
          const target=decrypt?'plain':'cipher';
          s[target]=$(target).value=!decrypt&&s.encoding!=='text'?CL.encode(CL.utf8(result.output),s.encoding):result.output;
          lengths();present();rotate();
        }).catch(err=>{if(ticket===request)status(errorText(err),true);});
        return;
      }
    }
    invalidate();preview();rotate();
  }
  function rotateWheel(ev){
    if(!ev.target.closest('#ws-wheel')||ev.button!==0)return;
    ev.preventDefault();
    const {left,top,width,height}=$('wheel').getBoundingClientRect();
    const angle=e=>Math.atan2(e.clientY-top-height/2,e.clientX-left-width/2);
    const start=angle(ev), key=Number($('slider').value);
    // The wheel is re-rendered when the pointer crosses a character boundary.
    const drag=e=>{
      const shift=key-Math.round((angle(e)-start)*13/Math.PI);
      if((shift+26)%26!==Number($('slider').value)) changeRotation(shift);
    };
    const end=()=>{
      window.removeEventListener('pointermove',drag);
      window.removeEventListener('pointerup',end);
      window.removeEventListener('pointercancel',end);
    };
    const opts={signal:events.signal};
    window.addEventListener('pointermove',drag,opts);
    window.addEventListener('pointerup',end,opts);
    window.addEventListener('pointercancel',end,opts);
  }
  const letterStrip=()=>`<div class="ws-letters" dir="ltr">${s.result.steps.map((step,i)=>`<span ${s.step===i?'class="ws-mark"':''}>${esc(step.input)}<br>${esc(step.output)}</span>`).join('')}</div>`;
  function caesarView(d){
    const text=s.decrypt?'D(x) = (x − k + 26) mod 26':'E(x) = (x + k) mod 26';
    const math=d.x===-1?t('Non-Latin characters pass through unchanged.','تمر الرموز والحروف غير اللاتينية دون تغيير.'):
      `(${d.x}${s.decrypt?' − ':' + '}${d.shift}${s.decrypt?' + 26':''}) mod 26 = ${d.y}`;
    return traceView(wheel(d),t('Alphabet wheel','عجلة الحروف'),pairText(d.input,d.output),`
      <p>${t('The outer ring is plaintext. The inner ring is ciphertext. Drag the wheel to change the key.','الحلقة الخارجية للنص الأصلي والداخلية للنص المشفر. اسحب العجلة لتغيير المفتاح.')}</p>
      ${box(text+'<br><strong>'+math+'</strong>')}${letterStrip()}`);
  }
  function square(d){
    const cells=Array.from(d.matrix,(letter,i)=>{
      const {x,y}=positions(i),before=d.from.indexOf(i),after=d.to.indexOf(i);
      const hue=before===0?'var(--blue)':'var(--purple)';
      return `<g transform="translate(${x} ${y})"><rect x="-21" y="-21" width="42" height="42" rx="6" fill="${before>=0?hue:'var(--raised)'}" stroke="${after>=0?'var(--accent)':'var(--border)'}" stroke-width="${after>=0?2:1}"/>
        <text y="5" text-anchor="middle" fill="${before>=0?'var(--on-accent)':after>=0?'var(--accent)':'var(--text)'}">${letter}</text></g>`;
    }).join('');
    const paths=d.from.map((from,i)=>{
      const a=positions(from),b=positions(d.to[i]);
      const h=d.rule==='rectangle'?(a.y<positions(d.from[1-i]).y?-15:15):i?15:-15;
      return `<path d="M${a.x},${a.y+h} Q${(a.x+b.x)/2+h},${(a.y+b.y)/2+h*2} ${b.x},${b.y+h}" class="ws-flow" stroke="${i?'var(--purple)':'var(--blue)'}" fill="none" stroke-width="2" pathLength="100"/><circle cx="${b.x}" cy="${b.y+h}" r="3" fill="var(--accent)"/>`;
    }).join('');
    return `<svg class="ws-square" viewBox="-5 -5 250 250" role="img" aria-label="${t('Key square','مربع المفتاح')}">${cells}${paths}</svg>`;
  }
  function playfairView(d){
    const key={
      rectangle:[t('Rectangle','مستطيل'),t('Keep each letter’s row and take the other letter’s column.','احتفظ بصف كل حرف واستخدم عمود الحرف الآخر.')],
      column:[t('Same column','عمود واحد'),s.decrypt?t('Move up one cell, wrapping at the top.','تحرّك لأعلى خانة والتف من بداية العمود.'):t('Move down one cell, wrapping at the bottom.','تحرّك لأسفل خانة والتف من نهاية العمود.')],
      row:[t('Same row','صف واحد'),s.decrypt?t('Move left one cell, wrapping at the edge.','تحرّك لليسار خانة والتف عند الحافة.'):t('Move right one cell, wrapping at the edge.','تحرّك لليمين خانة والتف عند الحافة.')]
    }[d.rule];
    return traceView(square(d),key[0],pairText(d.input,d.output),`
      <p>${key[1]}</p>
      <p>${t('Prepared pairs','الأزواج بعد التحضير')} · <bdi class="mono">${s.result.steps.map(step=>esc(step.input)).join(' ')}${s.result.metadata.truncated?' …':''}</bdi></p>
      <p>${t('Input letters are filled. The mint outlines mark the two output letters.','اللون الداخلي يمثل حرفَي الإدخال، والإطار الأخضر الفاتح يميّز حرفَي الناتج.')}</p>
      ${letterStrip()}
      <p>${t('Decryption preserves the prepared pairs. The original J and any filler letters cannot be recovered unambiguously.','يستعيد فك التشفير الأزواج بعد التحضير. لا يمكن تحديد كل حرف J أصلي أو حرف حشو على نحو قاطع.')}</p>`);
  }
  function hillView(d){
    const key=matrix(d.key.flat(),d.key.length,'',i=>Math.floor(i/d.key.length)===d.row?'hot':'');
    const vec=matrix(d.vector,1,'',()=> 'src');
    const a=matrix(Array.from(d.output),1,'',i=>i===d.row?'hot':'');
    const art=`<div class="ws-eq">${key}<span>×</span>${vec}<span>→</span>${a}</div>`;
    const expr=d.key[d.row].map((value,i)=>`${value} × ${d.vector[i]}`).join(' + ');
    const detail=`${box(`det K = ${d.det}<br>gcd(${d.det}, 26) = 1<br>(${d.det} × ${d.detInv}) mod 26 = 1<br>K⁻¹ = ${d.detInv} × adj(K) mod 26`)}
      <div class="ws-eq" dir="ltr">K ${matrix(d.original.flat(),d.key.length,'',undefined,.74)} → K⁻¹ ${matrix(d.inverseKey.flat(),d.key.length,'',undefined,.74)}</div>`;
    return traceView(art,(s.decrypt?'K⁻¹':'K')+' · '+t('Row','الصف')+' '+(d.row+1),pairText(d.input,d.output),`
      <p>${s.decrypt ? t('A final X may be padding or a real letter. Only remove it if you know the original length.','قد يكون X الأخير حشوًا أو حرفًا أصليًا. احذفه فقط إذا كنت تعرف الطول الأصلي.') : t('X padding added','عدد حروف حشو X')+' · '+(s.result.output.length-s.plain.replace(/[^a-zA-Z]/g,'').length)}</p>
      <p>${t('Multiply corresponding entries of the highlighted row and the column vector. Reduce their sum modulo 26.','اضرب كل عنصر في الصف المضاء بالعنصر المقابل في متجه العمود، ثم احسب باقي قسمة المجموع على 26.')}</p>
      ${box(`${expr}<br>${d.values.join(' + ')} = ${d.sum}<br><strong>${d.sum} mod 26 = ${d.y} → ${d.output[d.row]}</strong>`)}
      ${s.decrypt?detail:more(t('Derive the inverse matrix','احسب المصفوفة العكسية'),detail)}`);
  }


  const detailsTable=rows=>`<dl class="ws-data">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd dir="ltr" class="mono">${esc(String(v))}</dd></div>`).join('')}</dl>`;
  function desView(d){
    const {round:r,left,right,subkey,permutation,output}=d;
    const path='M255 44V50 H338 V173 Q338 184 323 188 L105 235 Q95 238 95 246';
    const stream=CL.encode(CL.unhex(right),'binary');
    const art=`<svg viewBox="0 0 350 284" aria-label="${t('Feistel round','جولة فايستل')}" class="ws-feistel">
      <g fill="none" stroke="var(--border)" stroke-width="2">
        <path id="ws-line1" d="${path}"/>
        <path id="ws-line2" d="M95 44V178Q95 185 105 189L244 235Q255 238 255 246"/>
        <path id="ws-line3" d="M255 50 V70 M255 115V128Q255 137 245 137H108"/>
      </g>
      <g fill="none" stroke-width="1.7" stroke="var(--blue)" class="ws-running">
        <use href="#ws-line1"/><use href="#ws-line2" stroke="var(--accent)"/><use href="#ws-line3"/>
      </g>
      <rect x="174" y="62" width="154" height="54" rx="7" stroke="var(--purple)" fill="var(--raised)"/>
      <text x="251" y="83">F(R, K${s.decrypt?17-r:r})</text>
      <text x="251" y="105" style="fill:var(--purple)">${permutation}</text>
      <text x="173" y="157" style="fill:var(--muted);font-size:11px">E → ⊕ → S → P</text>
      <circle cx="95" cy="137" r="14" fill="var(--surface)" stroke="var(--accent)"/>
      <path d="M81 137H109 M95 123V151" stroke="var(--accent)"/>
      ${reduce()?'':stream.slice(0,4).split('').map((digit,index)=>`<g><circle r="7" fill="var(--surface)"/><text y="4" style="font-size:12px;fill:var(--blue)">${digit}</text><animateMotion path="${path}" dur="${1.3/s.speed}s" begin="${(index-3)*.11/s.speed}s" repeatCount="indefinite"/></g>`).join('')}
      ${[left,right,output.slice(0,8),output.slice(8)].map((v,i)=>{
        const color=(i===1||i===2)?'var(--blue)':'var(--accent)';
        return `<g transform="translate(${i%2?255:95} ${i<2?26:261})"><rect x="-74" y="-18" width="148" height="36" rx="6" fill="var(--raised)" stroke="${color}"/><text y="5" style="fill:${color}">${i%2?'R':'L'}${i<2?r-1:r} ${v}</text></g>`;
      }).join('')}
    </svg>`;
    return traceView(art,`${roundText()} ${literal(r+' / 16')}`,'Feistel',`
      <p>${t('The right half moves to the left. XOR the left half with the round function to obtain the new right half.','ينتقل النصف الأيمن إلى اليسار. طبّق XOR بين النصف الأيسر ودالة الجولة للحصول على النصف الأيمن الجديد.')}</p>
      ${box(`L${r} = R${r-1} = ${right}<br>R${r} = ${left} ⊕ ${permutation}<br><strong>R${r} = ${output.slice(8)}</strong>`)}
      ${more(t('Inspect round values','عرض قيم الجولة'),detailsTable([
        [t('Subkey','مفتاح الجولة')+` K${s.decrypt?17-r:r}`,subkey],
        [t('Expansion','التوسيع'),d.expanded],['XOR',d.xor],['S-box',d.sbox],
        [t('P permutation','التبديل P'),permutation],
        [t('Final block after FP','الكتلة الأخيرة بعد FP'),d.final]
      ]))}
    `);
  }
  function aesView(d){
    // AES serializes each column before the next. Display rows horizontally.
    const order=value=>Array.from({length:16},(_,i)=>{
      const j=2*(4*(i%4)+Math.floor(i/4));
      return value.slice(j,j+2);
    });
    const start=order(d.input), result=order(d.output);
    const explanations={
      AddRoundKey:t('XOR each byte with the byte at the same position in the expanded round key. XOR is its own inverse.','طبّق XOR بين كل بايت ونظيره في مفتاح الجولة المشتق. العملية نفسها تعكس أثرها.'),
      SubBytes:t('Look up every byte in the AES substitution table using its two hex digits as row and column.','استبدل كل بايت باستخدام جدوله. تحدد الخانتان السداسيتان الصف والعمود.'),
      InvSubBytes:t('Use the inverse substitution table to restore the original byte in every cell.','استرجع البايت الأصلي في كل خانة باستخدام جدول الاستبدال العكسي.'),
      ShiftRows:t('Rotate the rows to the left by 0, 1, 2 and 3 positions. Watch the bytes wrap within each row.','دوّر الصفوف لليسار بمقدار 0 و1 و2 و3 خانات على الترتيب. لاحظ كيف تلتف البايتات داخل الصف.'),
      InvShiftRows:t('Rotate each row to the right by its row number, starting at zero.','دوّر كل صف إلى اليمين بمقدار رقم الصف بدءًا من الصفر.'),
      MixColumns:t('Multiply each column by a fixed matrix over GF(2⁸). One input byte contributes to all four bytes in its column.','اضرب كل عمود بمصفوفة ثابتة في الحقل GF(2⁸). يؤثر بايت واحد في نواتج العمود الأربعة.'),
      InvMixColumns:t('Multiply by the inverse matrix over GF(2⁸) to undo column mixing.','اضرب بالمصفوفة العكسية في الحقل GF(2⁸) لإلغاء مزج الأعمدة.')
    };
    const shifting=d.op.includes('ShiftRows');
    const art=`<div class="ws-aes">
      <figure><figcaption>${t('Input','قبل')}</figcaption>${matrix(start,4,'',()=> 'src')}</figure>
      ${icon('arrow-right',20)}
      <figure><figcaption>${t('Output','بعد')}</figcaption><div class="ws-matrix ${d.op}" style="--n:4;--size:1;--pace:${1/s.speed}">${result.map((value,i)=>{
        const row=Math.floor(i/4),col=i%4;
        const distance=shifting?(col+(d.op==='ShiftRows'?row:4-row))%4-col:0;
        return `<div style="--i:${d.op.includes('Columns')?col*4+row:i};--delta:${distance}" class="ws-cell ${start[i]!==value?'hot':''}">${value}</div>`;
      }).join('')}</div></figure>
    </div>`;
    const fragment=d.op==='AddRoundKey'?`${start[0]} ⊕ ${d.roundKey.slice(0,2)} = ${result[0]}`:
      d.op.includes('Columns')?`[${d.input.slice(0,8).match(/../g).join(' ')}] → [${d.output.slice(0,8).match(/../g).join(' ')}]`:
      shifting?start.slice(4,8).join(' ')+' → '+result.slice(4,8).join(' '):`${d.op.startsWith('Inv')?'S⁻¹':'S'}[${start[0]}] = ${result[0]}`;
    return traceView(art,`AES-${s.bits} · ${roundText()} ${literal(d.round+' / '+(s.bits/32+6))}`,literal(d.op),`
      <p>${explanations[d.op]}</p>
      ${box(fragment)}
      ${more(t('Expanded key & state · Hex','مفتاح الجولة والحالة · Hex'),detailsTable([
        [t('Round key','مفتاح الجولة'),d.roundKey],
        [t('Input state','الحالة قبل العملية'),d.input],[t('Output state','الحالة بعدها'),d.output]
      ]))}
    `);
  }
  function rsaView(d){
    if(s.mode==='oaep'){
      const n=s.result.metadata;
      return traceView(`<div class="ws-oaep"><span>${n.inputSize} B</span>${icon('arrow-right',26)}<b>${icon(s.decrypt?'unlock':'lock',32)}</b>${icon('arrow-right',26)}<span>${n.outputSize} B</span></div>`,
        `RSA-2048 · SHA-256`,'RSA-OAEP',`
        <p>${s.decrypt?t('The private key recovers the original text after the OAEP padding check.','يعيد المفتاح الخاص النص الأصلي بعد التحقق من حشو OAEP.'):t('OAEP incorporates fresh randomness before applying the public key. Encrypt the same message again to see a new ciphertext.','يضيف OAEP عشوائية جديدة قبل تطبيق المفتاح العام. أعد تشفير الرسالة نفسها لرؤية نص مشفر مختلف.')}</p>
        ${more(t('Inspect input and output · Hex','فحص الإدخال والناتج · Hex'),detailsTable([[t('Input','الإدخال'),d.input],[t('Output','الناتج'),d.output]]))}`);
    }
      const diagram=`<div class="ws-rsa" data-phase="${d.phase}">
      <div><span>p = ${d.p}</span><span>q = ${d.q}</span></div>
      <svg viewBox="0 0 300 46"><path d="M75 0 V10L225 37 V46 M225 0V10L75 37V46 M75 0 V46 M225 0 V46" class="ws-flow"/></svg>
      <div><span>n = ${d.n}</span><span>φ = ${d.phi}</span></div>
      <svg viewBox="0 0 300 46"><path d="M75 0V46 M75 0 V12L225 34 V46 M225 0 V46" class="ws-flow"/></svg>
      <div><span class="ws-public">${icon('key')} ${t('Public','عام')}<br>e = ${d.e}</span><span class="ws-secret">${icon('lock')} ${t('Private','خاص')}<br>d = ${d.d}</span></div>
    </div>`;
      const keyLesson=(title,label,formula,explanation)=>traceView(diagram,title,label,box(formula)+'<p>'+explanation+'</p>');
      if(d.phase==='modulus') return keyLesson(
        t('Key generation','توليد المفاتيح'),t('Shared modulus','معامل الترديد المشترك'),
        `n = p × q = ${d.p} × ${d.q} = ${d.n}`,
        t('Choose two distinct primes. Their product n belongs to both keys. The input must be smaller than n.',
          'اختر عددين أوليين مختلفين. حاصل ضربهما n مشترك بين المفتاحين. يجب أن يكون المدخل أصغر من n.'));
      if(d.phase==='totient') return keyLesson(
        t('Key generation','توليد المفاتيح'),t('Euler’s totient','دالة أويلر'),
        `φ(n) = (${d.p} − 1) × (${d.q} − 1) = ${d.phi}`,
        t('Count the positive integers below n that share no factor with n except 1. Use this value to link the two exponents.',
          'احسب عدد الأعداد الصحيحة الموجبة الأصغر من n التي لا تشترك معه في عامل غير الواحد. تربط هذه القيمة بين الأسّين.'));
      if(d.phase==='keypair') return keyLesson(
        t('Key generation','توليد المفاتيح'),t('Two exponents','الأسّان'),
        `gcd(${d.e}, ${d.phi}) = 1<br>d = ${d.e}⁻¹ mod ${d.phi} = ${d.d}<br>${d.e} × ${d.d} ≡ 1 (mod ${d.phi})`,
        t('Use the extended Euclidean algorithm to find d. The public key is (n, e). The private exponent d must remain secret.',
          'طبّق خوارزمية إقليدس الموسعة لإيجاد d. المفتاح العام هو (n, e). احتفظ بالأسّ الخاص d سريًا.'));
      if(d.phase==='power') {
        const c=d.calculation;
        return keyLesson(
          t('Modular exponentiation','رفع القوى مع الترديد'),
          t('Bit ','البت ')+literal(d.index+' = '+c.bit),
          `${d.input}<sup>2<sup>${d.index}</sup></sup> mod ${d.n} = ${c.base}<br>`+
            (c.bit?`(${c.before} × ${c.base}) mod ${d.n} = ${c.after}`:`R = ${c.before}`),
          t('Read the exponent from the least significant bit. Multiply the running result by this power only for a 1. Square the base modulo n for the next bit.',
            'اقرأ الأسّ من البت الأقل أهمية. اضرب الناتج المتراكم في هذه القوة فقط إذا كان البت 1. ربّع الأساس بترديد n للبت التالي.'));
      }
      return traceView(diagram,s.decrypt?t('Private exponent','الأسّ الخاص'):t('Public exponent','الأسّ العام'),pairText(d.input,d.output),
      box(`${s.decrypt?'M = Cᵈ':'C = Mᵉ'} mod n<br><strong>${d.input}<sup>${d.exponent}</sup> mod ${d.n} = ${d.output}</strong>`)+
      box(`n = ${d.p} × ${d.q} = ${d.n}<br>φ(n) = (${d.p} − 1) × (${d.q} − 1) = ${d.phi}<br>gcd(${d.e}, ${d.phi}) = 1<br>d = ${d.e}⁻¹ mod ${d.phi} = ${d.d}`)+
      `<p>${t('The exponents are inverses modulo φ(n). The keys share n.','الأسّان متعاكسان ضربيًا بترديد φ(n). يشترك المفتاحان في n.')}</p>`);
  }
  function hashView(d){
    const bits=CL.encode(CL.unhex(d.output),'binary');
    const art=`<div class="ws-fingerprint" style="--n:${bits.length>256?32:16}">${Array.from(bits,(b,i)=>`<i style="--i:${i%32}" class="ws-bit${b}" title="${i+1} · ${b}"></i>`).join('')}</div>`;
    return traceView(art,s.hash,`${bits.length} ${t('bits','بت')}`,`
      <p>${t('Mint cells are 1, dim cells are 0. Edit the input to see the digest change. Verification hashes the input again and compares values.','تمثل الخانات الخضراء 1 والداكنة 0. عدّل المدخلات لملاحظة تغيّر البصمة. عند التحقق نحسب البصمة مجددًا ونقارن القيم.')}</p>
      ${box(`${d.inputSize} B → ${s.hash} → ${bits.length/8} B`)}
      ${more(t('Input bytes & digest · Hex','بايتات الإدخال والبصمة · Hex'),detailsTable([[t('Input (first 512 B)','المدخلات (أول 512 بايت)'),d.input],[t('Digest','البصمة'),d.output]]))}
        <details class="ws-more"><summary>${t('How is this different from encryption?','ما الفرق بين التجزئة والتشفير؟')}</summary>
          <div class="ws-contrast"><span>${t('Message','الرسالة')}</span>${icon('swap')}<span>${t('Ciphertext with a key','نص مشفر بمفتاح')}</span>
          <span>${t('Message','الرسالة')}</span>${icon(ar?'arrow-left':'arrow-right')}<span>${t('Fixed-length digest','بصمة ثابتة الطول')}</span></div>
          <p>${t('With encryption, a key recovers the message. A hash can only be checked by hashing a candidate and comparing the results.','يعيد المفتاح الرسالة عند فكّ التشفير. للتحقق من البصمة احسبها للمدخل الذي تريد فحصه وقارن النتيجتين.')}</p>
        </details>
        <a href="#avalanche" class="btn sm">${icon('bolt',16)}${t('Compare bit changes','قارن تغيّر البتات')}</a>`);
  }
  return {render,leave,errorText,explore(){exploring=true;}};

})();

// Interactive experiments. UI state is held in memory, never written to storage.
const Labs = (() => {
  const el = id => document.getElementById('lab-' + id);
  const on = (id, fn, event = 'click') => el(id).addEventListener(event, fn);
  const button = (id, glyph, title, cls='') =>
    `<button class="btn ${cls}" id="lab-${id}">${icon(glyph)}${title}</button>`;
  const options = (items, selected) => items.map(([id,label]) =>
    `<option value="${id}" ${id===selected?'selected':''}>${label}</option>`).join('');
  const hashNames = ['SHA-256','SHA-384','SHA-512','SHA-1'];
  const panel = html => '<section class="panel lab-box stack">'+html+'</section>';
  const sub = text => '<p class="muted lab-small">'+text+'</p>';
  const errorBox = '<div id="lab-error" role="alert" class="error lab-error"></div>';
  const frame = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  const size = n => '\u2066'+n.toLocaleString('en-US')+' B\u2069';
  let auto, job=0;
  function leave() {
    job++;
    clearInterval(auto);
    auto=null;
  }
  function problem(e) {
    el('error').textContent = typeof e === 'string' ? e : Workspace.errorText(e);
  }
  function render(id) {
    const page = {comparison, avalanche, image:imagePage, integrity, file:filePage}[id];
    page();
  }
  function page(id,description,html,header='') {
    main.innerHTML = heading(id,description,header);
    main.append(byId('lab-frame').content.cloneNode(true));
    main.querySelector('.lab').innerHTML=html;
    lessonContext(id);
  }

  // Test the same message repeatedly. Order, padding and byte counts remain visible.
  const bench = {message:'CRYPTOGRAPHY',selected:['caesar','playfair','hill','des','aes','rsa','SHA-256'],results:null};
  const specs = {
    caesar:['Caesar',{shift:3},'0–25','1 A–Z','1'],
    playfair:['Playfair',{key:'PLAYFAIR EXAMPLE'},'5×5','2 A–Z','1'],
    hill:['Hill',{key:[[3,3],[2,5]]},'2×2','2 A–Z','1'],
    des:['DES',{mode:'text',key:'133457799BBCDFF1',encoding:'hex'},'56 bit','64 bit','16'],
    rsa:['RSA-OAEP',{mode:'oaep',encoding:'base64'},'2048 bit','≤190 B','—'],
    aes:['AES-GCM',{mode:'gcm',key:'000102030405060708090A0B0C0D0E0F',encoding:'hex'},'128 bit','128 bit','10'],
    'SHA-256':['SHA-256',{hash:'SHA-256',encoding:'hex'},'—','512 bit','64'],
    'SHA-512':['SHA-512',{hash:'SHA-512',encoding:'hex'},'—','1024 bit','80']
  };
  function comparison(){
    page('comparison',t('Measure time and output size for one message on this device.','قارن زمن التنفيذ وحجم المخرجات لرسالة واحدة على هذا الجهاز.'),
      panel(`<label class="field">${t('Shared message','الرسالة المشتركة')}<textarea rows="2" dir="auto" id="lab-message" maxlength="4096">${esc(bench.message)}</textarea></label>
        <div class="row lab-choices">${Object.entries(specs).map(([key,[label]])=>`<label><input type="checkbox" value="${key}" ${bench.selected.includes(key)?'checked':''}>${label}</label>`).join('')}</div>
        <div class="row lab-split">${button('run','play',t('Run comparison','ابدأ المقارنة'),'primary')}
          <span id="lab-count" class="mono muted"></span></div>${errorBox}`) +
      '<div id="lab-results" class="stack" aria-live="polite"></div>' +
      sub(t('Mean of five runs per operation after a warm-up. Timings include encoding and exclude key generation, local requests and graphics. The clock may round short runs to zero. Sizes are bytes before display encoding. Playfair and Hill normalize A–Z and may add padding. RSA-OAEP accepts up to 190 UTF-8 bytes.','متوسط خمس محاولات لكل عملية بعد الإحماء. يشمل الوقت تحويل الترميز ويستبعد توليد المفاتيح ونقل البيانات محليًا والرسوم. قد يُقرّب المؤقت الأزمنة الصغيرة للصفر. الأحجام بالبايت قبل ترميز العرض. بلايفير وهيل يستخدمان الحروف الإنجليزية وقد يضيفان حشوًا. حد RSA-OAEP هو 190 بايت بترميز UTF-8.')));
    const count=()=>el('count').textContent=size(CL.utf8(bench.message).length)+' · '+t('5 runs','٥ محاولات');
    function invalidate() {
      job++;
      bench.message = el('message').value;
      bench.selected = Array.from(main.querySelectorAll('.lab-choices input:checked'),e=>e.value);
      bench.results = null;
      el('results').innerHTML='';
      problem('');
      el('run').disabled=false;
      count();
    }
    count();
    on('message',invalidate,'input');
    main.querySelectorAll('.lab-choices input').forEach(c=>c.onchange=invalidate);
    if(bench.results) renderBench();
    on('run',async ()=>{
      invalidate();
      if (!bench.selected.length || !bench.message) return problem(t('Enter a message and choose at least one algorithm.','أدخل رسالة واختر خوارزمية واحدة على الأقل.'));
      const token=++job, results=[];
      el('run').disabled=true;
      for(const key of bench.selected) {
        let [name,params]=specs[key];
        el('count').textContent = t('Measuring ','جارٍ قياس ')+name+'…';
        await frame();
        if(token!==job) return;
        const isHash=!!params.hash;
        try {
          if (key==='rsa') params={...params,...await CL.generate('rsa',params)};
          let total=0, inverse=0, outputSize;
          for(let i=0;i<=5;i++){
            if(token!==job)return;
            const enc=await CL.run(isHash?'hashing':key,bench.message,params,false,false);
            const dec=isHash ? null : await CL.run(key,enc.output,params,true,false);
            if(i>0){total+=enc.metadata.executionTime;inverse+=dec?.metadata.executionTime ?? 0;}
            outputSize=enc.metadata.outputSize;
          }
          results.push({key,name,isHash,enc:total/5,dec:inverse/5,bytes:outputSize});
        }catch(error){results.push({key,name,isHash,error});}
      }
      if(token!==job) return;
      bench.results=results;
      count(); el('run').disabled=false; renderBench();
    });
  }
  function renderBench(){
    const time=x=>x===0?'≈ 0':x.toFixed(4);
    function chart(rows,bytes=false) {
      const high=Math.max(1e-9,...rows.map(x=>bytes?x.bytes:Math.max(x.enc,x.dec)));
      const bar=(n,color)=>`<div class="lab-bar" dir="ltr"><svg viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="9" fill="var(--raised)"/><rect width="${100*n/high}" height="9" fill="var(--${color})"/></svg><span>${bytes?n:time(n)}</span></div>`;
      return `<div class="stack"><h3>${bytes?t('Output · bytes','المخرجات · بايت'):t('Time · ms','الزمن · مللي ثانية')}</h3>${rows.map(r=>`<div class="lab-bar-row"><bdi>${r.name}</bdi><div>${bytes?bar(r.bytes,'purple'):bar(r.enc,'accent')+(r.isHash?'':bar(r.dec,'blue'))}</div></div>`).join('')}</div>`;
    }
    el('results').innerHTML=[false,true].map(hash=>{
      const all=bench.results.filter(r=>r.isHash===hash), rows=all.filter(r=>!r.error);
      if(!all.length)return '';
      const encrypt=hash?t('Hash','تجزئة'):t('Encrypt','تشفير'),decrypt=t('Decrypt','فك التشفير');
      const columns=[t('Algorithm','الخوارزمية'),t('Input','الإدخال'),t('Output','الإخراج'),encrypt+' (ms)',...(hash?[]:[decrypt+' (ms)',t('Key','المفتاح')]),t('Block','الكتلة'),t('Rounds','الجولات')];
      return panel(`<div class="row lab-split"><h2>${hash?t('One-way hashes','التجزئة أحادية الاتجاه'):t('Reversible ciphers','خوارزميات التشفير')}</h2><div class="row"><span class="lab-dot">${encrypt}</span>${hash?'':`<span class="lab-dot lab-blue">${decrypt}</span>`}</div></div>
      ${rows.length?`<div class="lab-pair">${chart(rows)}${chart(rows,true)}</div>
      <div class="lab-scroll"><table><thead><tr>${columns.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${[r.name,size(CL.utf8(bench.message).length),size(r.bytes),time(r.enc),...(hash?[]:[time(r.dec)]),...specs[r.key].slice(hash?3:2)].map(v=>'<td dir="ltr">'+v+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`:''}
      ${all.filter(r=>r.error).map(r=>'<p class="error">'+r.name+' · '+esc(Workspace.errorText(r.error))+'</p>').join('')}`);
    }).join('');
  }


  // Diffusion. The inputs are always bytes, even if the flipped bit breaks UTF-8.
  const av = {id:'aes',a:'Cipher',b:'cipher',bit:47,pos:-1,speed:1};
  function avalanche(reapplyBit=false) {
    const bytes = av.id==='aes'?16:av.id==='des'?8:0;
    const key = bytes===8?'133457799BBCDFF1':'000102030405060708090A0B0C0D0E0F';
    const prompt=bytes?t('Single block, zero-filled to ','كتلة واحدة تُستكمل بالأصفار حتى ')+size(bytes):t('Each input is hashed independently.','تُحسب بصمة كل مدخل على حدة.');
    const select=`<select id="lab-alg" class="lab-select" dir="ltr" aria-label="${t('Algorithm','الخوارزمية')}">${options([['aes','AES-128'],['des','DES'],['SHA-256','SHA-256'],['SHA-512','SHA-512']],av.id)}</select>`;
    page('avalanche',t('Change one input bit and follow its effect across the output.','غيّر بتًا واحدًا وشاهد تأثيره في المخرجات.'),
    panel(`<div class="lab-pair">${['a','b'].map(id=>`<label class="field">${t('Message ','الرسالة ')+id.toUpperCase()} <input dir="auto" id="lab-${id}" value="${esc(av[id])}" maxlength="512"></label>`).join('')}</div>
      <div class="row lab-split"><div class="row">
      <label class="row">${t('Bit','البت')} <input id="lab-bit" class="mono" type="number" value="${av.bit}" min="0" dir="ltr"></label>
      ${button('flip','bolt',t('Flip one bit','اقلب بتًا واحدًا'),'primary')}</div>
      <span class="muted lab-small">${prompt}</span></div>
      <div id="lab-inputbits" dir="ltr" class="lab-inputbits"></div>
      ${bytes?sub(t('Fixed key','المفتاح الثابت')+' · <bdi class="mono">'+key+'</bdi>'):''}
      ${errorBox}`) +
    `<div id="lab-output" class="stack">
      <div class="panel stack lab-box">
      <div class="row lab-split"><h2 id="lab-round"></h2><div class="row">
      <span class="lab-dot lab-red">${t('Changed','تغيّر')}</span><span class="lab-dot">${t('Unchanged','ثابت')}</span></div></div>
      <div class="lab-diff" dir="ltr"><div id="lab-g1"></div><div id="lab-ring"></div><div id="lab-g2"></div></div>
      <div id="lab-hover" class="mono lab-center" dir="ltr" role="status"></div>
      <div id="lab-meter" class="lab-stats"></div>
      ${bytes?`<div class="lab-player row" dir="ltr">${button('restart','reset',t('Restart','البداية'),'sm')}${button('prev','prev',t('Back','السابق'),'sm')}${button('play','play',t('Play','تشغيل'),'sm')}${button('next','next',t('Next','التالي'),'sm')}
      <input id="lab-scrub" type="range" min="0" aria-label="${t('Round','الجولة')}">
      <select id="lab-speed" class="lab-select" aria-label="${t('Speed','السرعة')}">${options([.5,1,1.5,2,4].map(v=>[v,v+'×']),av.speed)}</select></div>`:''}
      </div></div>`+sub(t('Hamming distance counts the bit positions where outputs A and B differ. Pick a bit in A to create B. Pick it again to undo, or edit both messages directly. Bit indices start at 0.','مسافة هامينج هي عدد مواضع البتات المختلفة بين الناتجين. اختر بتًا في A لإنشاء B واضغط مجددًا للتراجع، أو اكتب الرسالتين يدويًا. يبدأ ترقيم البتات من الصفر.')),select);
    let left,right,selected=0;
    const getBytes=id=>{
      const raw=av[id+'Raw']||CL.utf8(av[id]);
      if(!bytes)return raw;
      if(raw.length>bytes)throw t('Each message must fit in ','يجب ألا يتجاوز حجم الرسالة ')+size(bytes);
      const padded=new Uint8Array(bytes); padded.set(raw);return padded;
    };
    function flip(n) {
      try {
        const source=getBytes('a');
        if(!Number.isInteger(n)||n<0||n>=source.length*8) throw t('Choose a valid bit in message A.','اختر موضع بت صحيح في الرسالة A.');
        const data=CL.flipBit(source,n);
        if(av.bRaw&&CL.hex(av.bRaw)===CL.hex(data)){
          av.bRaw=null;av.b=av.a;el('b').value=av.b;
          av.bit=n;el('bit').value=n;calculate(true);return;
        }
        av.bRaw=data;
        av.b='HEX · '+CL.hex(data);
        try{
          let readable=CL.text(data).replace(/\0+$/,'');
          if(!/[\u0000-\u001f\u007f]/.test(readable) && CL.hex(CL.utf8(readable))===CL.hex(data).replace(bytes?/(00)+$/:/$/,''))
            av.b=readable;
        }catch{}
        el('b').value=av.b;
        av.bit=n;el('bit').value=n;
        calculate(true);
      }catch(e){problem(e);}
    }
    function stop(){
      clearInterval(auto); auto=null;
      if(bytes)el('play').innerHTML=icon('play')+t('Play','تشغيل');
    }
    function inspect(n){
      if(!left)return;
      const word=CL.encode(left[av.pos],'binary'), other=CL.encode(right[av.pos],'binary');
      selected=n;
      el('hover').textContent=t('Bit ','البت ')+n+'   ·   A = '+word[n]+'     B = '+other[n]+'   ·   XOR = '+(word[n]^other[n]);
      main.querySelectorAll('.lab-bits .inspected').forEach(b=>b.classList.remove('inspected'));
      main.querySelectorAll('.lab-bits [data-n="'+n+'"]').forEach(b=>b.classList.add('inspected'));
    }
    function draw(i) {
      av.pos=i;
      const {aa,bb,changed,count,ratio}=CL.differences(left[i],right[i]);
      el('round').textContent=!bytes?t('Digest','البصمة'):i===0?(bytes===8?t('Initial permutation','التبديل الأولي'):'AddRoundKey · 0'):i===17?t('Final permutation','التبديل النهائي'):t('Round ','الجولة ')+i;
      function grid(bits,name){
        return `<div class="lab-gridtitle">${t('Output','الناتج')} ${name}</div><div class="lab-bits" tabindex="0" role="group" aria-label="${t('Explore bits with arrow keys','استكشف البتات بمفاتيح الأسهم')} ${name}" style="--cols:${bits.length<=64?8:16}">${Array.from(bits,(c,n)=>`<span data-n="${n}" style="--wave:${Math.floor(n/16)+n%16}" class="${changed[n]?'diff':''}">${c}</span>`).join('')}</div>`;
      }
      el('g1').innerHTML=grid(aa,'A');
      el('g2').innerHTML=grid(bb,'B');
      inspect(selected);
      el('ring').innerHTML=`<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" pathLength="100"/><circle cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${ratio} 100" transform="rotate(-90 60 60)"/></svg><strong>${ratio.toFixed(1)}%</strong><small>${count} / ${aa.length} × 100</small>`;
      el('meter').innerHTML=[[t('Output bits','بتات الخرج'),aa.length],[t('Changed','تغيّر'),count],[t('Unchanged','ثابت'),aa.length-count],[t('Hamming distance','مسافة هامينج'),count]].map(([s,n])=>`<div><span>${s}</span><b>${n}</b></div>`).join('');
      if(bytes){
        el('scrub').value=i;
        el('prev').disabled=i===0;el('next').disabled=i===left.length-1;
      }
    }
    async function calculate(reset=false) {
      stop(); problem('');
      const token=++job;
      try{
        const a=getBytes('a'),b=getBytes('b');
        const bits=CL.encode(a,'binary');
        el('bit').max=bits.length-1;
        el('inputbits').innerHTML=Array.from(bits.slice(0,128),(v,n)=>`<button aria-label="${t('Flip bit','اقلب البت')} ${n}" data-n="${n}" class="${av.bit===n?'chosen':''}">${v}</button>`).join('')+(bits.length>128?'…':'');
        const pair=await Promise.all([a,b].map(raw=>CL.rounds(av.id,raw,CL.unhex(key))));
        if(job!==token)return;
        [left,right]=pair;
        el('output').hidden=false;
        if(bytes)el('scrub').max=left.length-1;
        draw(av.pos<0||reset?left.length-1:av.pos);
      }catch(e){if(job===token){problem(e);el('inputbits').innerHTML='';el('output').hidden=true;}}
    }
    on('alg',e=>{
      av.id=e.target.value;av.pos=-1;
      const reapply=!!av.bRaw;
      if(reapply){av.b=av.a;av.bRaw=null;}
      leave();avalanche(reapply);
    },'change');
    for(const id of ['a','b']) on(id,e=>{av[id]=e.target.value;av[id+'Raw']=null;calculate(true);},'input');
    on('flip',()=>flip(el('bit').valueAsNumber));
    on('inputbits',e=>{if(e.target.dataset.n!=null)flip(+e.target.dataset.n);});
    on('bit',e=>{av.bit=e.target.valueAsNumber;main.querySelectorAll('.lab-inputbits button').forEach(b=>b.classList.toggle('chosen',+b.dataset.n===av.bit));},'input');
    ['g1','g2'].forEach(id=>{
      for(const type of ['pointerover','click']) on(id,e=>{if(e.target.dataset.n!=null)inspect(+e.target.dataset.n);},type);
      on(id,e=>{
        const len=left[av.pos].length*8,cols=len===64?8:16;
        const n={ArrowRight:1,ArrowLeft:-1,ArrowUp:-cols,ArrowDown:cols}[e.key];
        if(n){e.preventDefault();inspect((selected+n+len)%len);}
      },'keydown');
    });
    if(bytes) {
      on('restart',()=>{stop();draw(0);});
      on('prev',()=>{stop();draw(av.pos-1);});
      on('next',()=>{stop();draw(av.pos+1);});
      on('scrub',e=>{stop();draw(+e.target.value);},'input');
      const start=()=>{
        if(av.pos===left.length-1)draw(0);
        el('play').innerHTML=icon('pause')+t('Pause','إيقاف');
        auto=setInterval(()=>{draw(av.pos+1);if(av.pos===left.length-1)stop();},1100/av.speed);
      };
      on('play',()=>auto?stop():start());
      on('speed',e=>{av.speed=+e.target.value;if(auto){stop();start();}},'change');
    }
    const maxBit=(bytes||CL.utf8(av.a).length)*8-1;
    if(reapplyBit&&maxBit>=0&&(!bytes||CL.utf8(av.a).length<=bytes))
      flip(Math.max(0,Math.min(av.bit||0,maxBit)));
    else calculate();
  }


  // The native picker remains keyboard accessible while sharing a drop target.
  const fileIcon=f=>f.type.startsWith('image/')?'image':f.name.endsWith('.clab')?'lock':'file';
  const fileLine=f=>`<strong dir="auto">${esc(f.name)}</strong><span class="mono muted">${size(f.size)}</span>`;
  function dropzone(id,title,file,accept=''){
    return `<label class="lab-drop"><input type="file" aria-label="${title}" id="lab-${id}" accept="${accept}">
    <span class="lab-upload">${icon(file?fileIcon(file):'upload',25)}</span>
    ${file?fileLine(file):`<strong>${title}</strong>`}
    <span class="muted">${file?t('Choose another file','اختر ملفًا آخر'):t('Drop a file or click to browse','أسقط ملفًا هنا أو اضغط لاختياره')}</span></label>`;
  }
  function attach(id,callback){
    const box=el(id).parentElement;
    el(id).onchange=e=>{if(e.target.files[0])callback(e.target.files[0]);};
    box.ondragover=e=>{e.preventDefault();box.classList.add('over');};
    box.ondragleave=()=>box.classList.remove('over');
    box.ondrop=e=>{
      e.preventDefault();box.classList.remove('over');
      if(e.dataTransfer.files[0])callback(e.dataTransfer.files[0]);
    };
  }
  const vault={file:null,result:null,password:'',show:false};
  function filePage(){
    const v=vault;
    page('file',t('Protect a file with AES-256-GCM. Your data stays on this device.','احمِ ملفًا باستخدام AES-256-GCM. تظل بياناتك على هذا الجهاز.'),
    panel(dropzone('source',t('Choose any file or a .clab archive','اختر ملفًا عاديًا أو ملفًا بصيغة ‎.clab'),v.file)+
    `<div class="field"><label for="lab-password">${t('Password','كلمة المرور')}</label>
    <div class="lab-pass"><input id="lab-password" dir="auto" autocomplete="off" type="${v.show?'text':'password'}" placeholder="${t('Enter a strong, unique password','أدخل كلمة مرور قوية وفريدة')}">
    <button id="lab-show" class="icon-btn"></button></div></div>
    <div class="row lab-split"><div class="row">
    ${button('enc','lock',t('Encrypt file','تشفير الملف'),'primary')}${button('dec','unlock',t('Decrypt file','فك تشفير الملف'))}</div>
    ${button('reset','reset',t('Clear all','مسح الكل'),'ghost')}</div>${errorBox}
    <div id="lab-file-out" aria-live="polite"></div>`)+
    sub(t('Keep the password somewhere safe. It cannot be recovered. Each encrypted file uses a new 16-byte salt, 600,000 iterations of PBKDF2-HMAC-SHA-256 and a fresh 12-byte IV. The file name is encrypted too. Processing takes place in memory.','احفظ كلمة المرور في مكان آمن، فلا يمكن استعادتها. يستخدم كل ملف قيمة ملح عشوائية من 16 بايت و600,000 تكرار لخوارزمية PBKDF2-HMAC-SHA-256 ومتجه تهيئة جديدًا من 12 بايت. يُشفّر اسم الملف أيضًا. تتم المعالجة في الذاكرة.')));
    function show(){
      const label=v.show?t('Hide password','إخفاء كلمة المرور'):t('Show password','إظهار كلمة المرور');
      el('show').innerHTML=icon(v.show?'eye-off':'eye');
      el('show').setAttribute('aria-label',label);el('show').title=label;
      el('password').type=v.show?'text':'password';
    }
    function refresh(){
      job++;v.result=null;v.show=false;filePage();
    }
    function output(){
      const r=v.result;
      el('file-out').innerHTML=r?`<div class="lab-feedback stack"><div class="row">${icon('check')}${r.encrypted?t('Encryption complete','اكتمل التشفير'):t('File authenticated and recovered','تم التحقق من الملف واستعادته')}</div>
      <div class="row lab-split"><div class="field">${fileLine(r.file)}</div>
      <div class="row">${button('reuse','swap',t('Use as input','استخدم كمدخل'),'sm')}${button('save','download',r.encrypted?t('Download encrypted file','تنزيل الملف المشفر'):t('Download recovered file','تنزيل الملف المستعاد'),'sm')}</div></div></div>`:'';
      if(r){
        on('save',()=>download(r.file,r.file.name));
        on('reuse',()=>{v.file=r.file;refresh();});
      }
    }
    show();output();
    el('password').value=v.password;
    attach('source',f=>{v.file=f;refresh();});
    on('password',e=>{v.password=e.target.value;v.result=null;output();problem('');},'input');
    on('show',()=>{v.show=!v.show;show();});
    on('reset',()=>{v.password='';v.file=null;refresh();});
    async function transform(encrypt) {
      if(!v.file||!v.password)return problem(t('Select a file and enter its password.','اختر ملفًا وأدخل كلمة المرور.'));
      const token=++job;
      v.result=null;problem('');
      el('file-out').innerHTML='<span class="lab-busy">'+t('Processing locally…','جارٍ المعالجة محليًا…')+'</span>';
      const busy=val=>{['enc','dec','password'].forEach(id=>el(id).disabled=val);};
      busy(true);
      try{
        const data=encrypt?{name:CL.safeName(v.file.name)+'.clab',bytes:await CL.encryptFile(v.file,v.password)}:await CL.decryptFile(v.file,v.password);
        if(job!==token)return;
        v.result={encrypted:encrypt,file:new File([data.bytes],data.name,{type:data.type||'application/octet-stream'})};
      }catch(e){if(job===token)problem(e);}
      finally{if(job===token){busy(false);output();}}
    }
    on('enc',()=>transform(true));on('dec',()=>transform(false));
  }
  const check={a:null,b:null,manual:false,expected:'',hash:'SHA-256',hashes:null};
  function integrity(){
    const s=check;
    page('integrity',t('Compare two files or check a download against a trusted hexadecimal digest.','قارن بين ملفين أو تحقق من ملف بمقارنته ببصمة موثوقة بالنظام الست عشري.'),
    panel(`<div class="row lab-split"><div class="row">
        ${button('duo','file',t('Two files','ملفان'),s.manual?'sm':'primary sm')}
        ${button('single','hash',t('Expected digest','بصمة مرجعية'),s.manual?'primary sm':'sm')}
      </div>
      <select dir="ltr" class="lab-select" aria-label="${t('Hash algorithm','خوارزمية التجزئة')}" id="lab-alg">${options(hashNames.map(n=>[n,n]),s.hash)}</select></div>
      <div class="lab-pair">${dropzone('first',t('Choose file A','اختر الملف A'),s.a)}
      ${s.manual?`<label class="field">${t('Expected digest','البصمة المتوقعة')}<textarea spellcheck="false" class="mono" dir="ltr" id="lab-known" rows="5" placeholder="HEX">${esc(s.expected)}</textarea></label>`:dropzone('second',t('Choose file B','اختر الملف B'),s.b)}</div>
      <div class="row lab-split">${button('verify','check',t('Verify integrity','تحقق من التطابق'),'primary')}${button('reset','reset',t('Clear all','مسح الكل'),'ghost')}</div>
      ${errorBox}`)+
      '<div id="lab-comparison" aria-live="polite"></div>');
    function reset(){
      job++;s.hashes=null;integrity();
    }
    on('reset',()=>{s.a=s.b=null;s.expected='';reset();});
    on('duo',()=>{s.manual=false;reset();});on('single',()=>{s.manual=true;reset();});
    on('alg',e=>{s.hash=e.target.value;reset();},'change');
    attach('first',f=>{s.a=f;reset();});
    if(!s.manual)attach('second',f=>{s.b=f;reset();});
    else on('known',e=>{job++;s.expected=e.target.value;s.hashes=null;el('comparison').innerHTML='';el('verify').disabled=false;problem('');},'input');
    function verdict(){
      const [x,y]=s.hashes, same=x===y;
      const note=same?t('Matching digests','البصمتان متطابقتان'):t('Different digests','البصمتان مختلفتان');
      const details=same?t('The computed digests match. This check depends on a trusted reference.','تطابقت البصمتان. تعتمد دقة التحقق على موثوقية المرجع.'):t('The data differs from the reference. Highlighted characters show where the hashes differ.','البيانات تختلف عن المرجع. توضح الحروف المميزة مواضع الاختلاف بين البصمتين.');
      el('comparison').innerHTML=panel(`<div class="lab-feedback ${same?'':'bad'}"><h3 class="row">${icon(same?'check':'alert')}${note}</h3>${sub(details)}</div>
      <div class="lab-pair">${s.hashes.map((h,i)=>`<div class="stack"><div class="row lab-split">${i?'B':'A'} · ${s.hash}${button('copy'+i,'copy',t('Copy','نسخ'),'sm')}</div><div class="lab-hash" dir="ltr">${Array.from(h,(c,j)=>x[j]===y[j]?c:'<mark>'+c+'</mark>').join('')}</div></div>`).join('')}</div>`);
      s.hashes.forEach((h,i)=>on('copy'+i,()=>copy(h)));
    }
    if(s.hashes)verdict();
    on('verify',async()=>{
      if(!s.a||(!s.manual&&!s.b))return problem(t('Choose the required files first.','اختر الملفات المطلوبة أولًا.'));
      const manual=s.expected.replace(/\s/g,'').toUpperCase();
      if(s.manual&&(!/^[A-F0-9]+$/.test(manual)||manual.length!==[64,96,128,40][hashNames.indexOf(s.hash)]))
        return problem(t('Enter a complete hexadecimal digest for ','أدخل بصمة ست عشرية كاملة باستخدام ')+s.hash);
      const token=++job;
      problem('');el('verify').disabled=true;s.hashes=null;
      el('comparison').textContent=t('Computing digest…','جارٍ حساب البصمة…');
      try{
        const read=async f=>{
          CL.checkFileSize(f);
          return CL.hex(await CL.digest(new Uint8Array(await f.arrayBuffer()),s.hash));
        };
        const result=await Promise.all([read(s.a),s.manual?manual:read(s.b)]);
        if(job===token){s.hashes=result;verdict();}
      }catch(e){if(job===token){problem(e);el('comparison').innerHTML='';}}
      finally{if(job===token)el('verify').disabled=false;}
    });
  }


  // The image experiment uses actual RGBA bytes. Only the display copy of the
  // ciphertext gets opaque alpha so that all RGB values remain visible.
  let img;
  function canvas(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  function sample(){
    const c=canvas(512,240),ctx=c.getContext('2d');
    ctx.fillStyle='#0d1c32';ctx.fillRect(0,0,512,240);
    ctx.lineWidth=1;ctx.strokeStyle='#294576';
    for(let x=0;x<512;x+=32)for(let y=0;y<240;y+=32)ctx.strokeRect(x+.5,y+.5,32,32);
    ctx.save();ctx.translate(75,120);
    for(let i=0;i<12;i++){
      ctx.rotate(Math.PI/6);
      ctx.fillStyle=i%2?'#719cff':'#4fe3c1';
      ctx.fillRect(-6,-57,12,29);
    }
    ctx.fillStyle='#edf3f8';ctx.beginPath();ctx.arc(0,0,18,0,Math.PI*2);ctx.fill();
    ctx.restore();
    ctx.fillStyle='#edf3f8';ctx.textAlign='left';ctx.direction='ltr';
    ctx.font='bold 71px "Segoe UI", sans-serif';ctx.fillText('CipherLab',149,141,344);
    for(let i=0;i<16;i++){
      ctx.fillStyle=['#4fe3c1','#719cff','#b7a1ff','#edf3f8'][i%4];
      ctx.fillRect(32+i*28,190,24,12);
    }
    return c;
  }
  function sourceFromCanvas(c,file){
    const w=c.width,h=c.height;
    const bytes=c.getContext('2d').getImageData(0,0,w,h).data;
    // Zero-fill only the incomplete final block; keep all bytes until recovery.
    const raw=new Uint8Array(Math.ceil(bytes.length/16)*16);raw.set(bytes);
    return {w,h,raw,file,pictures:{original:c},view:'ecb',split:45,zoom:1,x:Math.floor(w/2),y:Math.floor(h/2)};
  }
  function imageCanvas(bytes,opaque){
    const {w,h}=img,c=canvas(w,h),ctx=c.getContext('2d'),data=ctx.createImageData(w,h);
    data.data.set(bytes.subarray(0,w*h*4));
    if(opaque)for(let k=3;k<data.data.length;k+=4)data.data[k]=255;
    ctx.putImageData(data,0,0);
    return c;
  }
  function imagePage(){
    if(!img)img=sourceFromCanvas(sample(),null);
    const s=img;
    const names={original:t('Original','الأصل'),ecb:'AES-ECB',cbc:'AES-CBC',recovered:t('Recovered','المستعاد')};
    page('image',t('Look for patterns when identical blocks are encrypted separately or chained.','قارن ظهور الأنماط عند تشفير الكتل المتطابقة بصورة مستقلة أو متسلسلة.'),
      panel(`<div class="lab-image-tools row lab-split">
        ${dropzone('img',t('Choose an image','اختر صورة'),s.file,'image/*')}
        <div class="row">${button('encrypt','lock',t('Encrypt','تشفير'),'primary')}${button('decrypt','unlock',t('Decrypt','فك التشفير'))}${button('reset','reset',t('Reset','إعادة ضبط'),'ghost')}</div></div>
        ${errorBox}<div id="lab-status" role="status"></div>
        <div class="lab-imgrow row lab-split">
          <h3 id="lab-view"></h3><div class="row" dir="ltr">
          ${button('less','minus',t('Out','تصغير'),'sm')}<b id="lab-zoom" class="mono"></b>${button('more','plus',t('In','تكبير'),'sm')}
          ${button('png','download','PNG','sm')}</div></div>
        <div id="lab-picture" dir="ltr"><div><canvas id="lab-canvas"></canvas></div></div>
        <div class="row lab-range" dir="ltr"><span>${names.original}</span><input type="range" aria-label="${t('Before and after comparison','مقارنة قبل وبعد')}" id="lab-split" value="${s.split}"><span id="lab-over"></span></div>
        <div class="lab-thumbs" id="lab-thumbs"></div>
        <div class="lab-pixel" dir="ltr" id="lab-pixel"></div>
        <section class="stack panel">
          <h3>${t('Protect & restore the experiment','حفظ التجربة واستعادتها')}</h3>
          <p>${t('A password protects both encrypted images, their dimensions and the session key. The original image file is not included.','تحمي كلمة المرور الصورتين المشفرتين والأبعاد ومفتاح التجربة. لا تتضمن الحزمة ملف الصورة الأصلي.')}</p>
          <div class="v3-grid"><label class="field">${t('Package password','كلمة مرور الحزمة')}<input type="password" id="lab-packpass" autocomplete="off" maxlength="512"></label>
          <label class="field">${t('Saved package','حزمة محفوظة')}<input type="file" id="lab-archive" accept=".clim"></label></div>
          <div class="row">${button('pack','download',t('Save package','حفظ الحزمة'))}${button('restore','unlock',t('Restore package','استعادة الحزمة'))}</div>
          <details><summary class="v3-warning">${t('Raw key export exposes the secret. Classroom demonstrations only.','تصدير المفتاح الخام يكشف السر. للعرض الدراسي فقط.')}</summary>
          ${button('rawkey','key',t('Export unprotected key','تصدير المفتاح دون حماية'))}</details>
        </section>
        ${sub(t('Move across the preview to inspect raw RGBA values. The preview shows encrypted RGB with opaque alpha. PNG exports the compared view, not the ciphertext. Large images are resized to fit 1024 × 1024 before processing.','حرّك المؤشر فوق الصورة لمعاينة قيم RGBA الخام. تظهر الألوان المشفرة بعتامة كاملة. يُصدّر PNG المقارنة المرئية فقط. تُصغّر الصور الكبيرة لتلائم 1024 × 1024 قبل المعالجة.'))}`) +
        sub(t('ECB is insecure. Equal 16-byte blocks produce equal encrypted blocks, so outlines can survive. CBC combines each block with the preceding ciphertext, starting with a random IV. Use File Encryption for authenticated protection.','وضع ECB غير آمن. تنتج الكتل المتطابقة ذات 16 بايت كتلًا مشفرة متطابقة، لذا قد تظهر حدود الأشكال. يدمج CBC كل كتلة مع الكتلة المشفرة السابقة بدءًا بمتجه تهيئة عشوائي. استخدم قسم تشفير الملفات للحماية مع التحقق من سلامة البيانات.')));
    const c=el('canvas'),ctx=c.getContext('2d');
    c.width=s.w;c.height=s.h;
    function inspect(){
      const offset=4*(s.y*s.w+s.x);
      el('pixel').innerHTML=`<b>(${s.x}, ${s.y})</b> `+['raw','ecb','cbc','recovered'].filter(id=>s[id]).map(id=>{
        const rgba=s[id].subarray(offset,offset+4);
        return `<span><i style="background:rgb(${rgba[0]},${rgba[1]},${rgba[2]})"></i><bdi>${names[id==='raw'?'original':id]}</bdi><bdi dir="ltr">${CL.hex(rgba)}</bdi></span>`;
      }).join('');
    }
    function draw(){
      const pic=s.pictures[s.view]||s.pictures.original,cut=Math.round(s.w*s.split/100);
      ctx.clearRect(0,0,s.w,s.h);
      if(cut)ctx.drawImage(s.pictures.original,0,0,cut,s.h,0,0,cut,s.h);
      if(cut<s.w)ctx.drawImage(pic,cut,0,s.w-cut,s.h,cut,0,s.w-cut,s.h);
      if(cut&&cut<s.w&&pic!==s.pictures.original){ctx.fillStyle='#edfffc';ctx.fillRect(cut-1,0,2,s.h);}
      c.style.width='min('+s.zoom*100+'%, '+s.zoom*360*s.w/s.h+'px)';
      el('zoom').textContent=s.zoom*100+'%';
      el('less').disabled=s.zoom<=1;el('more').disabled=s.zoom>=4;
      el('over').textContent=names[s.view];
      el('view').textContent=names[s.view]+' · '+s.w+' × '+s.h;
      el('split').value=s.split;
      for(const b of el('thumbs').children)b.setAttribute('aria-pressed',b.dataset.mode===s.view);
      inspect();
    }
    function thumbnails(){
      el('thumbs').replaceChildren();
      for(const [id,name] of Object.entries(names)){
        const item=document.createElement('button');
        item.textContent=name;item.dataset.mode=id;
        item.disabled=!s.pictures[id];
        if(s.pictures[id])item.prepend(s.pictures[id]);
        else item.prepend(icon('lock',18));
        item.onclick=()=>{
          s.view=id;
          if(id==='original')s.split=100;
          else if(s.split===100)s.split=45;
          draw();
        };
        el('thumbs').append(item);
      }
      draw();
      el('decrypt').disabled=!s.ecb;
      el('pack').disabled=el('rawkey').disabled=!s.ecb;
    }
    async function process(encrypt,initial=false){
      const token=++job;
      problem('');
      el('status').innerHTML='<span class="lab-busy">'+t('Processing pixels…','جارٍ معالجة البكسلات…')+'</span>';
      el('pack').disabled=el('rawkey').disabled=el('encrypt').disabled=el('decrypt').disabled=true;
      await frame();
      if(job!==token)return;
      try{
        let {key,iv}=s;
        if(encrypt){
          const generated=await CL.generate('image');
          if(job!==token)return;
          key=CL.unhex(generated.key);
          iv=CL.unhex(generated.iv);
        }
        let complete=0,ecb=s.ecb,cbc=s.cbc,recovered;
        async function transform(data,vector,decrypt=false){
          const output=await CL.imageAsync(data,key,vector,decrypt,async fraction=>{
            if(token!==job)throw new Error('cancelled');
            const pct=Math.floor((complete+fraction)*100/(initial?4:2));
            el('status').innerHTML='<span class="lab-busy">'+t('Processing pixels','جارٍ معالجة البكسلات')+' · '+pct+'%</span>';
            await new Promise(resolve=>requestAnimationFrame(resolve));
            if(token!==job)throw new Error('cancelled');
          });
          complete++;return output;
        }
        if(encrypt) {
          ecb=await transform(s.raw,null);
          cbc=await transform(s.raw,iv);
        }
        if(!encrypt||initial){
          recovered=await transform(ecb,null,true);
          const b=await transform(cbc,iv,true);
          if(!s.raw.every((v,i)=>recovered[i]===v&&b[i]===v))throw t('The recovered pixels differ.','البكسلات المستعادة غير متطابقة.');
        }
        if(token!==job)return;
        Object.assign(s,{key,iv,ecb,cbc,recovered});
        if(encrypt){s.pictures.ecb=imageCanvas(ecb,true);s.pictures.cbc=imageCanvas(cbc,true);}
        if(recovered)s.pictures.recovered=imageCanvas(recovered,false);
        else delete s.pictures.recovered;
        s.view=encrypt?'ecb':'recovered';s.split=encrypt?45:0;
        el('status').textContent=encrypt?'':t('Verified. Both modes recovered every pixel.','تم التحقق من استعادة كل البكسلات في الوضعين.');
      }catch(e){if(job===token){el('status').textContent='';problem(e);}}
      finally{if(job===token){thumbnails();el('encrypt').disabled=false;}}
    }
    attach('img',async file=>{
      const token=++job;
      el('status').textContent=t('Reading image…','جارٍ قراءة الصورة…');
      try{
        if(file.size>18*1024*1024)throw Error('limit');
        const bitmap=await createImageBitmap(file);
        if(token!==job){bitmap.close();return;}
        const factor=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
        const temp=canvas(Math.max(1,Math.round(factor*bitmap.width)),Math.max(1,Math.round(factor*bitmap.height)));
        temp.getContext('2d').drawImage(bitmap,0,0,temp.width,temp.height);bitmap.close();
        img=sourceFromCanvas(temp,file);imagePage();
      }catch{if(job===token){el('status').textContent='';el('encrypt').disabled=false;el('decrypt').disabled=!s.ecb;problem(t('Choose a valid raster image such as PNG or JPEG.','اختر صورة صالحة بصيغة PNG أو JPEG.'));}}
    });
    on('reset',()=>{job++;img=null;imagePage();});
    on('rawkey',()=>download(CL.hex(s.key),'classroom-aes-key.txt'));
    async function archive(restore){
      const password=el('packpass').value,file=el('archive').files[0];
      if(!password||restore&&!file)return problem(t('Enter the password and select a package for restoration.','أدخل كلمة المرور واختر حزمة عند الاستعادة.'));
      const token=job;
      el('restore').disabled=el('pack').disabled=true;
      problem('');
      try{
        if(restore){
          const data=await V3.unpackImage(file,password);
          if(token!==job)return;
          img={...data,file:null,view:'recovered',split:0,zoom:1,x:0,y:0};
          img.pictures={original:imageCanvas(data.raw,false),ecb:imageCanvas(data.ecb,true),
            cbc:imageCanvas(data.cbc,true),recovered:imageCanvas(data.raw,false)};
          job++;imagePage();
          el('status').textContent=t('Authenticated. Both decrypted pixel buffers agree.','تم التحقق من الحزمة وتطابقت البكسلات بعد فك التشفير.');
        }else{
          const bytes=await V3.packImage(s,password);
          if(token===job)download(new Blob([bytes]),'cipherlab.clim');
        }
      }catch{if(token===job)problem(t('Could not authenticate or read this package. Check its size, format and password.','تعذر التحقق من الحزمة أو قراءتها. راجع الحجم والصيغة وكلمة المرور.'));}
      finally{if(job===token){el('restore').disabled=false;el('pack').disabled=!s.ecb;}}
    }
    on('pack',()=>archive(false));on('restore',()=>archive(true));
    on('png',()=>c.toBlob(blob=>{if(blob)download(blob,'cipherlab-'+s.view+'.png');}));
    on('less',()=>{s.zoom-=.5;draw();});on('more',()=>{s.zoom+=.5;draw();});
    on('split',e=>{s.split=+e.target.value;draw();},'input');
    on('encrypt',()=>process(true));on('decrypt',()=>process(false));
    function pointer(e){
      const r=c.getBoundingClientRect();
      s.x=Math.max(0,Math.min(s.w-1,Math.floor((e.clientX-r.left)*s.w/r.width)));
      s.y=Math.max(0,Math.min(s.h-1,Math.floor((e.clientY-r.top)*s.h/r.height)));
      inspect();
    }
    on('canvas',pointer,'pointermove');on('canvas',pointer,'click');
    thumbnails();
    if(!s.ecb)process(true,true);
  }
  return {render,leave};
})();

// Routing and preferences
function describe(id,label,html) {
  const button=byId(id);
  button.innerHTML=html;
  button.title=label;
  button.setAttribute('aria-label',label);
  return button;
}
function syncMenu() {
  const drawer = smallScreen.matches;
  const open = document.body.classList.contains('drawer') && drawer;
  byId('scrim').hidden=!open;
  byId('sidebar').inert=drawer&&!open;
  document.querySelector('.app-shell').inert=open;
  byId('menu').setAttribute('aria-expanded',drawer ? open : !document.body.classList.contains('compact'));
  describe('menu', t('Toggle navigation','فتح القائمة وإغلاقها'),icon(drawer?'hamburger':'menu',20));
  if(open) document.querySelector('#navigation [aria-current]')?.focus();
}
function closeDrawer() {
  const wasOpen=document.body.classList.contains('drawer');
  document.body.classList.remove('drawer');
  syncMenu();
  if(wasOpen) byId('menu').focus();
}
function track() {
  const current=document.querySelector('#navigation [aria-current]');
  if (!current) return;
  const bar=byId('tracker');
  bar.style.transform='translateY('+current.offsetTop+'px)';
  bar.style.height=current.offsetHeight+'px';
}
function syncTheme() {
  document.documentElement.dataset.theme=light?'light':'dark';
  describe('theme', light?t('Dark theme','الوضع الداكن'):t('Light theme','الوضع الفاتح'),icon(light?'moon':'sun',20));
}
function chromeUI() {
  const html=document.documentElement;
  html.lang=ar?'ar':'en';
  html.dir=ar?'rtl':'ltr';
  document.querySelector('.skip').textContent=t('Skip to content','انتقل إلى المحتوى');
  const find=byId('find-lab');
  find.placeholder=t('Find a lab…','ابحث عن مختبر…');
  find.setAttribute('aria-label',find.placeholder);
  find.value='';
  find.oninput=()=>{
    const term=find.value.trim().toLowerCase();
    for(const section of document.querySelectorAll('.nav-group')){
      for(const link of section.querySelectorAll('a')) link.hidden=!navLabels[link.hash.slice(1)].join(' ').toLowerCase().includes(term);
      section.hidden=!section.querySelector('a:not([hidden])');
    }
    byId('tracker').hidden=!!term;
    track();
  };
  find.onkeydown=e=>{if(e.key==='Enter')document.querySelector('#navigation a:not([hidden])')?.click();};
  byId('navigation').innerHTML='<div id="tracker"></div>'+groups.map(([label,ids])=>
    `<section class="nav-group"><h2>${t(...label)}</h2>${ids.map(id=>`<a title="${titleFor(id)}" aria-label="${titleFor(id)}" href="#${id}">${icon(id)}<span>${titleFor(id)}</span></a>`).join('')}</section>`).join('');
  const engine=CL.pythonMode?t('Python · Local','بايثون · محلي'):t('Runs locally in browser','يعمل محليًا في المتصفح');
  byId('local-state').innerHTML=icon('aes',17)+'<span>'+engine+'</span>';
  byId('local-state').title=t('Messages, files and keys stay on this device.','تظل الرسائل والملفات والمفاتيح على جهازك.');
  for(const [id,symbol,label] of [['learner','cap',t('Learn','تعلّم')],['pro','code',t('Expert','خبير')]]) {
    describe(id,label,icon(symbol,17)+'<span>'+label+'</span>').setAttribute('aria-pressed',String((id==='pro')===expert));
  }
  describe('locale',t('التبديل إلى العربية','Switch to English'),icon('globe',17)+t('EN','عربي'));
  syncTheme();
  syncMenu();
}
function show(id, example=false, preserve=false) {
  if(!Object.hasOwn(navLabels,id)) id='dashboard';
  if(algorithms.includes(route)) Workspace.leave();
  if(labIds.includes(route)) Labs.leave();
  if(route==='dashboard') stopHero();
  const previousY=window.scrollY, initialVisit=!route;
  route=id;
  if(byId('find-lab').value){byId('find-lab').value='';byId('find-lab').oninput();}
  closeDrawer();
  document.title=titleFor(id)+' · CipherLab';
  document.querySelector('#navigation [aria-current]')?.removeAttribute('aria-current');
  document.querySelector('#navigation [href="#'+id+'"]').setAttribute('aria-current','page');
  track();
  const group=groups.find(g=>g[1].includes(id));
  byId('crumb').innerHTML=`<a href="#dashboard">${t(...group[0])}</a>${icon('chevron',13)}<span>${titleFor(id)}</span>`;
  main.replaceChildren();
  if(!preserve) {
    window.scrollTo(0,0);
    if(!initialVisit)main.focus({preventScroll:true});
  }
  if(id==='dashboard') dashboard();
  if(algorithms.includes(id)) Workspace.render(id,example);
  if(labIds.includes(id)) Labs.render(id);
  if(id==='learn') learning();
  if(V3.pages.has(id)){
    const page=V3.pages.get(id);
    main.innerHTML=heading(id,esc(t(...page.summary)))+'<div class="stack v3"></div>';
    page.render(main.lastElementChild);
  }
  const current=document.querySelector('#navigation [aria-current]');
  if(!smallScreen.matches)current.scrollIntoView({block:'nearest'});
  if(preserve) window.scrollTo(0,previousY);
  else if(!reduced.matches) main.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:295,easing:'ease-out'});
}
function go(id,loadExample=false) {
  if(location.hash!=='#'+id) history.pushState(null,'','#'+id);
  show(id,loadExample);
}
byId('menu').onclick=()=>{
  document.body.classList.toggle(smallScreen.matches?'drawer':'compact');
  syncMenu();
  track();
};
byId('scrim').onclick=closeDrawer;
document.addEventListener('keydown',e=>{
  if(!document.body.classList.contains('drawer')) return;
  if(e.key==='Escape') closeDrawer();
  if(e.key==='Tab'){
    const first = document.querySelector('.brand');
    const last = document.querySelector('#navigation .nav-group:last-child a:last-child');
    if(e.shiftKey && document.activeElement===first){e.preventDefault(); last.focus();}
    else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
  }
});
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(!link||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
  e.preventDefault();
  if(link.hash==='#main') { main.focus(); return; }
  go(link.hash.slice(1),link.hasAttribute('data-example'));
});
byId('theme').onclick=()=>{
  light=!light;
  preference('theme',light?'light':'dark');
  syncTheme();
};
byId('locale').onclick=()=>{
  ar=!ar;
  preference('lang',ar?'ar':'en');
  chromeUI();
  show(route,false,true);
};
function setMode(value) {
  if(expert===value) return;
  expert=value;
  preference('mode',expert?'expert':'learn');
  byId('learner').setAttribute('aria-pressed',String(!expert));
  byId('pro').setAttribute('aria-pressed',String(expert));
  if(algorithms.includes(route)) show(route,false,true);
  else toast(expert?t('Expert mode enabled for cipher workspaces','فُعّل وضع الخبير في واجهات التشفير'):t('Learning mode enabled for cipher workspaces','فُعّل وضع التعلم في واجهات التشفير'));
}
byId('learner').onclick=()=>setMode(false);
byId('pro').onclick=()=>setMode(true);
smallScreen.addEventListener('change',closeDrawer);
window.addEventListener('resize',track);
const readHash=()=>show(location.hash.slice(1));
window.addEventListener('hashchange',readHash);
if('scrollRestoration' in history) history.scrollRestoration='manual';
chromeUI();
readHash();
