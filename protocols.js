/* Protocol lessons use real cryptographic primitives on an abbreviated local transcript. */
(() => {
  'use strict';
  const {utf8,text,hex,random,bytes,join,same,b64,base64,sha,exported,check,rejects,
    select,area,field,btn,actions,setup,step,ec,rsa,pss,pairFor,sign,verify,chain,parseDer,validate}=Identity;

  async function exchange() {
    const make=()=>crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
    const [a,b]=await Promise.all([make(),make()]);
    const derive=async (own,peer)=>new Uint8Array(await crypto.subtle.deriveBits(
      {name:'ECDH',public:peer.publicKey},own.privateKey,256));
    const [left,right]=await Promise.all([derive(a,b),derive(b,a)]);
    check(same(left,right));
    return {left,right,client:await exported('raw',a.publicKey),server:await exported('raw',b.publicKey)};
  }
  async function mac(secret,data) {
    const key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:'SHA-256'},false,['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC',key,data));
  }
  // RFC 5246 P_SHA256. All demos derive fresh, one-session material.
  async function prf(secret,label,seed,length) {
    const input=join(utf8(label),seed);
    let a=input,result=bytes();
    while(result.length<length) {
      a=await mac(secret,a);
      result=join(result,await mac(secret,join(a,input)));
    }
    return result.slice(0,length);
  }
  // RFC 8446 HKDF-Expand-Label for outputs up to one SHA-256 block.
  async function expand(secret,label,context=bytes(),length=32) {
    check(length>0&&length<=32);
    const name=utf8('tls13 '+label);
    const info=join(bytes(0,length,name.length),name,bytes(context.length),context);
    return (await mac(secret,join(info,bytes(1)))).slice(0,length);
  }
  async function schedule(version,secret,client,server,helloHash,transcript) {
    if(version==='1.2') {
      const master=await prf(secret,'master secret',join(client,server),48);
      const key=await prf(master,'key expansion',join(server,client),16);
      const cf=await prf(master,'client finished',await sha(transcript),12);
      const sf=await prf(master,'server finished',await sha(join(transcript,cf)),12);
      return {key,cf,sf};
    }
    const zero=new Uint8Array(32), empty=await sha(bytes());
    const early=await mac(zero,zero);
    const handshake=await mac(await expand(early,'derived',empty),secret);
    const finished=async(label,transcript)=>{
      const traffic=await expand(handshake,label,helloHash);
      return mac(await expand(traffic,'finished'),await sha(transcript));
    };
    const sf=await finished('s hs traffic',transcript);
    const cf=await finished('c hs traffic',join(transcript,sf));
    const master=await mac(await expand(handshake,'derived',empty),zero);
    const application=await expand(master,'c ap traffic',await sha(join(transcript,sf)));
    return {key:await expand(application,'key',bytes(),16),cf,sf};
  }
  async function protect(key,peerKey,plain,aad) {
    const importAES=(key,use)=>crypto.subtle.importKey('raw',key,'AES-GCM',false,[use]);
    const iv=random(12), op={name:'AES-GCM',iv,additionalData:aad};
    const ciphertext=new Uint8Array(await crypto.subtle.encrypt(op,await importAES(key,'encrypt'),plain));
    const peer=await importAES(peerKey,'decrypt');
    const read=async data=>new Uint8Array(await crypto.subtle.decrypt(op,peer,data).catch(()=>{throw Error('auth');}));
    const recovered=await read(ciphertext);
    check(same(plain,recovered));
    return {iv,ciphertext,recovered,read};
  }
  const suites={
    '1.2':['TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256','TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305_SHA256'],
    '1.3':['TLS_AES_128_GCM_SHA256','TLS_CHACHA20_POLY1305_SHA256']
  };
  async function tls(version,plain) {
    check(Object.hasOwn(suites,version)&&plain.length>0&&plain.length<=8192);
    const modern=version==='1.3', scheme=modern?pss:rsa, suite=suites[version][0];
    const [shares,certs]=await Promise.all([exchange(),chain('Lab CA','lab.example',[],scheme)]);
    const cr=random(32),sr=random(32);
    const clientHello=join(utf8('ClientHello '+version),cr,modern?shares.client:bytes());
    const serverHello=join(utf8('ServerHello '+suite),sr,modern?shares.server:bytes());
    const helloHash=await sha(join(clientHello,serverHello));
    const root=parseDer(certs.root), leaf=parseDer(certs.leaf);
    const publicKey=await validate(root,leaf,Date.now(),scheme);
    check(leaf.dnsNames.includes('lab.example'));
    const signed=modern?join(new Uint8Array(64).fill(32),utf8('TLS 1.3, server CertificateVerify'),bytes(0),
      await sha(join(clientHello,serverHello,certs.leaf))):join(cr,sr,shares.server);
    const sig=await sign(certs.leafPair.privateKey,signed);
    check(await verify(publicKey,sig,signed));
    const transcript=join(clientHello,serverHello,certs.leaf,modern?sig:join(shares.server,sig,shares.client));
    const [a,b]=await Promise.all([shares.left,shares.right].map(s=>schedule(version,s,cr,sr,helloHash,transcript)));
    check(same(a.cf,b.cf)&&same(a.sf,b.sf)&&same(a.key,b.key));
    const channel=await protect(a.key,b.key,plain,helloHash);
    const client=step('ClientHello','تحية العميل',`TLS ${version}\n${hex(cr)}${modern?'\nP-256 · '+hex(shares.client):''}`);
    const server=step('ServerHello','تحية الخادم',`${suite}\n${hex(sr)}${modern?'\nP-256 · '+hex(shares.server):''}`);
    const cert=step('Certificate · local CA','الشهادة · سلطة محلية',`${root.subject} → ${leaf.subject}\nDNS ${leaf.dnsNames[0]}`);
    const proof=step(modern?'CertificateVerify':'ServerKeyExchange',modern?'إثبات هوية الخادم':'تبادل مفتاح الخادم',
      `${scheme} · SHA-256\n${modern?'':'P-256 · '+hex(shares.server)+'\n'}${b64(sig)}`);
    const ecdhe=step('Ephemeral key agreement','اتفاق المفتاح المؤقت',`ECDHE P-256 → SHA-256(Z)\n${hex(await sha(shares.left))}`);
    const key=step('Client application key fingerprint','بصمة مفتاح بيانات العميل',
      `${modern?'HKDF':'PRF'} · SHA-256(AES-128)\n${hex(await sha(a.key))}`);
    const serverDone=step('Server Finished','إتمام الخادم',hex(a.sf));
    const clientDone=step('Client Finished','إتمام العميل',hex(a.cf));
    const steps=[
      step('TCP connection · simulated','اتصال TCP · محاكاة','lab.example · 443'),client,server,
      ...(modern?[ecdhe,cert,proof,serverDone,key,clientDone]:
        [cert,proof,step('ClientKeyExchange','تبادل مفتاح العميل',hex(shares.client)),ecdhe,key,clientDone,serverDone]),
      step('Protected application record','بيانات التطبيق المحمية',`AES-128-GCM · IV ${hex(channel.iv)}\n${b64(channel.ciphertext)}`),
      step('Peer authenticated and opened the data','تحقق الطرف الآخر من سلامة البيانات وفكّها',text(channel.recovered))
    ];
    return {steps,channel,key:a.key,suite};
  }
  const notice=()=>t('Offline simulation. ECDHE, signature checks and AES-GCM run locally on a simplified transcript. No network connection or interoperable records.',
    'محاكاة دون اتصال. يجري تبادل ECDHE وفحص التوقيعات وتشفير AES-GCM محليًا على سجل مبسّط. لا يُنشأ اتصال شبكي ولا حزم للتبادل مع خادم.');
  const receipt=(channel,plain)=>`${plain.length} B → ${channel.ciphertext.length} B\nIV · ${hex(channel.iv)}\n${b64(channel.ciphertext)}\n${t('Recovered','النص المستعاد')} · ${text(channel.recovered)}`;
  V3.page('tls',6,['TLS 1.2 and 1.3','بروتوكول TLS 1.2 و1.3'],
    ['Compare two handshakes and open a protected test message.','قارن مصافحتين واستعد رسالة تجريبية محمية.'],host=>{
    const {$,value,bind,show}=setup(host,`
      <p class="v3-warning">${notice()}</p>
      <p>${t('TLS 1.2 sends ECDHE parameters after certificate delivery. TLS 1.3 normally exchanges shares in the hellos, encrypts subsequent handshake messages and uses HKDF. Both examples use ephemeral secrets for forward secrecy. Trusted certificate and transcript checks resist an active intermediary.',
        'يرسل TLS 1.2 معاملات ECDHE بعد الشهادة. يتبادل TLS 1.3 عادةً القيم العلنية أثناء التحية ويشفّر رسائل المصافحة التالية ويستخدم HKDF. يستخدم المثالان أسرارًا مؤقتة لحماية الجلسات السابقة. يحد فحص الشهادة الموثوقة وسجل المصافحة من تدخل الوسيط.')}</p>
      <div class="row">${select('version','TLS',['1.3','1.2'])}${btn('run',t('Run handshake','تشغيل المصافحة'),true)}</div>
      <p id="suite"></p>
      ${area('payload',t('Test message · no secrets','رسالة تجربة دون أسرار'),'Hello, CipherLab!',2,2048)}
      <details><summary>${t('Reveal this disposable session key','إظهار مفتاح الجلسة التجريبية')}</summary>
        <p class="v3-warning">${t('Only for this simulation. Never share real session keys.','للمحاكاة فقط. لا تشارك مفاتيح جلسات حقيقية.')}</p>
        <code id="session"></code></details>
      ${actions('report')}`);
    function clear() {
      const [chosen,other]=suites[value('version')];
      $('suite').textContent=t('Demo suite','حزمة التجربة')+' · '+chosen+'\n'+t('Another standard option, shown for comparison only','بديل قياسي للمقارنة فقط')+' · '+other;
      $('session').textContent=''; host.querySelector('details').open=false;
      show();
    }
    $('version').onchange=clear;clear();
    bind({run:async()=>{
      clear();
      const plain=utf8(value('payload'));
      const {steps,channel,key,suite}=await tls(value('version'),plain);
      $('session').textContent=hex(key);
      show(suite+'\n'+receipt(channel,plain),steps);
      return t('Both Finished values verified. AES-GCM opened successfully.','تم التحقق من قيمتي الإتمام وفك البيانات الموثّقة بنجاح.');
    }});
  });
  const fakeRequest=utf8('POST /session HTTP/1.1\r\nHost: lab.example\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: 24\r\n\r\nuser=demo&password=dummy');
  V3.page('https',6,['HTTP and HTTPS','مقارنة HTTP وHTTPS'],
    ['See what a passive observer learns from a fabricated request.','شاهد ما يراه مراقب سلبي في طلب مختلق.'],host=>{
    const {$,bind,show}=setup(host,`
      <p class="v3-warning">${notice()}</p>
      <div class="v3-grid"><section class="stack"><h3>HTTP · 80</h3>
        <p>${t('The path, headers and fake credentials travel in clear text.','يظهر المسار والترويسات وبيانات الدخول الوهمية كنص صريح.')}</p>
        <pre class="v3-output" dir="ltr">${text(fakeRequest)}</pre></section>
        <section class="stack"><h3>HTTPS · 443</h3>
        <p>${t('IP addresses, timing and traffic volume remain observable. Without ECH, the hostname may be visible.','تظل عناوين IP وتوقيت الحزم وحجمها مرئية. وقد يظهر اسم المضيف دون ECH.')}</p>
        <pre class="v3-output" dir="ltr" id="wire"></pre></section></div>
      <div class="row">${btn('run',t('Observe both requests','راقب الطلبين'),true)}${actions('report')}</div>`);
    bind({run:async()=>{
      const {steps,channel}=await tls('1.3',fakeRequest);
      $('wire').textContent=b64(channel.ciphertext);
      show(t('Recipient only','لدى المستقبِل فقط')+'\n'+receipt(channel,fakeRequest),steps);
    }});
  });
  for(const v of ['1.2','1.3']) V3.test('TLS '+v+' · ECDHE / AES-GCM / HTTP',async()=>{
    const {channel,key}=await tls(v,fakeRequest);
    check(key.length===16&&same(channel.recovered,fakeRequest)&&channel.ciphertext.length===fakeRequest.length+16);
    const changed=channel.ciphertext.slice();changed[0]^=1;
    await rejects('auth',()=>channel.read(changed));
  });

  // RFC 4253 strings and positive mpints. The hash covers the binary blob.
  const types={'ssh-rsa':rsa,'ecdsa-sha2-nistp256':ec,'ssh-ed25519':'Ed25519'};
  const url64=data=>b64(data).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const fromURL=s=>base64(s.replaceAll('-','+').replaceAll('_','/'));
  function string(data) {
    const d=typeof data==='string'?utf8(data):data;
    const size=new Uint8Array(4);new DataView(size.buffer).setUint32(0,d.length);
    return join(size,d);
  }
  function mpint(data) {
    const n=fromURL(data);
    return string(n[0]>=128?join(bytes(0),n):n);
  }
  async function openssh(type) {
    check(Object.hasOwn(types,type),'ssh');
    const pair=await pairFor(types[type]);
    let body;
    if(type==='ssh-rsa') {
      const {e,n}=await crypto.subtle.exportKey('jwk',pair.publicKey);
      body=join(mpint(e),mpint(n));
    } else {
      const raw=await exported('raw',pair.publicKey);
      body=join(type==='ssh-ed25519'?bytes():string('nistp256'),string(raw));
    }
    const data=join(string(type),body);
    return {pair,line:`${type} ${b64(data)} lab@cipherlab`,data};
  }
  async function inspectSSH(line) {
    try {
      check(line.length<=16384&&!/[\n\r]/.test(line.trim()));
      const [type,encoded]=line.trim().split(/\s+/);
      check(Object.hasOwn(types,type));
      const data=base64(encoded);
      let i=0;
      function take() {
        check(i+4<=data.length);
        const n=new DataView(data.buffer,data.byteOffset+i,4).getUint32(0);
        i+=4; check(n>0&&n<=data.length-i);
        i+=n; return data.subarray(i-n,i);
      }
      function positive() {
        const val=take();
        check(val[0]<128&&((val[0]===0&&val[1]>=128)||val[0]>0));
        return val[0]===0?val.subarray(1):val;
      }
      check(text(take())===type);
      let key,info='';
      if(type==='ssh-rsa') {
        const e=positive(),n=positive();
        check(e.length<=8&&e.at(-1)%2&&!(e.length===1&&e[0]<3)&&n.length>=128&&n.length<=1024&&n.at(-1)%2);
        key=await crypto.subtle.importKey('jwk',{kty:'RSA',e:url64(e),n:url64(n)},
          {name:rsa,hash:'SHA-256'},false,['verify']);
        info=`${key.algorithm.modulusLength} bit · e = 0x${hex(e)}`;
      } else if(type==='ecdsa-sha2-nistp256') {
        check(text(take())==='nistp256');
        const point=take();check(point.length===65&&point[0]===4);
        key=await crypto.subtle.importKey('raw',point,{name:ec,namedCurve:'P-256'},false,['verify']);
        info='P-256';
      } else {
        const raw=take();check(raw.length===32);
        key=await crypto.subtle.importKey('raw',raw,'Ed25519',false,['verify']);
        info='Ed25519';
      }
      check(i===data.length);
      const fp='SHA256:'+b64(await sha(data)).replace(/=+$/,'');
      return {type,key,fp,info,length:data.length};
    } catch(e) {
      if(e.name==='NotSupportedError') throw e;
      throw Error('ssh');
    }
  }
  async function session(host,command) {
    const {fp,key}=await inspectSSH(host.line);
    const expected='SHA256:'+b64(await sha(host.data)).replace(/=+$/,'');
    const {left,right,client,server}=await exchange();
    const version='SSH-2.0-CipherLab';
    const digest=await sha(join(string(version),string(version),string(host.data),string(client),string(server),left));
    const proof=await sign(host.pair.privateKey,digest);
    check(await verify(key,proof,digest),'ssh');
    check(fp===expected,'ssh');
    const user=await pairFor(ec),challenge=join(digest,utf8('lab-user'));
    const signature=await sign(user.privateKey,challenge);
    check(await verify(user.publicKey,signature,challenge),'ssh');
    const kdf=async z=>sha(join(z,digest,utf8('CipherLab client to server')));
    const encrypted=await protect(await kdf(left),await kdf(right),utf8(command),digest);
    return {encrypted,steps:[
      step('TCP connection · simulated','اتصال TCP · محاكاة','lab.example · 22'),
      step('Version exchange','تبادل الإصدارات',version+' ↔ '+version),
      step('Ephemeral key exchange','اتفاق المفتاح المؤقت','P-256\n'+hex(client)+'\n'+hex(server)),
      step('Host signature verified','فحص توقيع المضيف',b64(proof)),
      step('Compare with the laboratory’s pinned host key','المقارنة بمفتاح المضيف المثبّت في المختبر',fp),
      step('User authentication · signature verified','توثيق المستخدم · تم التحقق من التوقيع','ECDSA P-256\n'+b64(signature)),
      step('Encrypted channel','القناة المشفرة','AES-256-GCM\n'+b64(encrypted.ciphertext)),
      step('Illustration only · no command executed','توضيح فقط دون تنفيذ أمر',text(encrypted.recovered))
    ]};
  }
  function comparison() {
    const items=[
      [t('Purpose','الغرض'),t('Secure application transport','تأمين نقل بيانات التطبيقات'),t('Remote login and transfer','دخول ونقل عن بُعد')],
      [t('Default port','المنفذ الافتراضي'),'443 · HTTPS','22'],
      [t('Identity','الهوية'),t('CA chain and server name','سلسلة شهادات واسم الخادم'),t('Pinned host key or CA','مفتاح مضيف مثبت أو سلطة موثوقة')],
      [t('Encryption','التشفير'),t('AEAD records','سجلات AEAD'),t('Protected packets and channels','حزم وقنوات محمية')],
      [t('Client authentication','توثيق العميل'),t('Optional certificate or app layer','شهادة اختيارية أو طبقة التطبيق'),t('User keys or password','مفاتيح المستخدم أو كلمة مرور')],
      [t('Examples','أمثلة'),'HTTPS · SMTP','Shell · SFTP'],
      [t('Threats','المخاطر'),t('Ignoring certificate warnings','تجاهل تحذير الشهادة'),t('Accepting an unknown host key','قبول مفتاح مضيف مجهول')],
      [t('Properties','الخصائص'),t('Confidentiality and integrity','السرية وسلامة البيانات'),t('Confidentiality and integrity','السرية وسلامة البيانات')]
    ];
    return `<div class="v3-table"><table><thead><tr><th>${t('Property','الخاصية')}</th><th>TLS</th><th>SSH</th></tr></thead>
      <tbody>${items.map(([title,a,b])=>`<tr><th scope="row">${title}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>`;
  }
  V3.page('ssh',6,['SSH and OpenSSH keys','اتصال SSH ومفاتيح OpenSSH'],
    ['Generate a disposable host key, inspect a public key or step through a local session.','ولّد مفتاح مضيف مؤقتًا أو افحص مفتاحًا عامًا أو تابع جلسة محلية خطوة بخطوة.'],host=>{
    const {$,value,bind,show}=setup(host,`
      <p class="v3-warning">${notice()}</p>
      <div class="row">${select('sshType',t('Host key','مفتاح المضيف'),['ecdsa-sha2-nistp256','ssh-rsa','ssh-ed25519'])}
        ${btn('generate',t('Generate key pair','توليد زوج مفاتيح'),true)}
        ${btn('inspect',t('Inspect pasted key','فحص المفتاح الملصق'))}</div>
      ${area('sshPub',t('OpenSSH public key','المفتاح العام بصيغة OpenSSH'))}
      ${actions('sshPub')}
      <p>${t('Verify the SHA-256 fingerprint through an independent trusted channel. This simulation pins a newly generated host key. Pasted keys are inspected only. Ed25519 requires browser support.',
        'تحقق من البصمة عبر قناة مستقلة موثوقة. تثبّت المحاكاة مفتاح مضيف حديث التوليد. المفاتيح الملصقة للفحص فقط. يتطلب Ed25519 دعم المتصفح.')}</p>
      <div class="row">${select('command',t('Session example','مثال الجلسة'),['Shell · pwd','SFTP · ls'])}
        ${btn('run',t('Simulate session','محاكاة الجلسة'))}${actions('report')}</div>
      <details><summary>TLS ↔ SSH</summary>${comparison()}</details>`,{sshPub:'host.pub'});
    let local;
    async function generate() {
      local=await openssh(value('sshType'));
      $('sshPub').value=local.line;
      await inspect();
    }
    async function inspect() {
      const {type,info,length,fp}=await inspectSSH(value('sshPub'));
      show(`${type} · ${info} · ${length} B\n${fp}`);
    }
    bind({generate,inspect,run:async()=>{
      if(!local||!local.line.startsWith(value('sshType')+' ')) local=await openssh(value('sshType'));
      if(!value('sshPub')) $('sshPub').value=local.line;
      const {encrypted,steps}=await session(local,value('command'));
      show(local.line+'\n'+steps[4].value+'\n'+receipt(encrypted,utf8(value('command'))),steps);
    }});
  });
  for(const type of Object.keys(types)) V3.test('OpenSSH · '+type,async()=>{
    let host;
    try { host=await openssh(type); }
    catch(e) { if(e.name==='NotSupportedError')throw V3.unavailable(type+' · '+e.name); throw e; }
    const parsed=await inspectSSH(host.line);
    check(parsed.fp==='SHA256:'+b64(await sha(host.data)).slice(0,-1));
    await rejects('ssh',()=>inspectSSH(type+' '+b64(host.data.slice(0,-1))));
    check(text((await session(host,'SFTP · ls')).encrypted.recovered)==='SFTP · ls');
  });
  V3.lesson('tls',[
    'TLS protects application traffic. Each side multiplies its private scalar by the peer’s public point. Verify the server certificate, derive traffic keys, check Finished and open the record. Version 1.3 uses HKDF. Do not skip hostname checks or reuse ephemeral keys. Compare SSH host authentication.',
    'يحمي TLS بيانات التطبيقات. يضرب كل طرف العدد الخاص به في النقطة العامة للطرف الآخر. افحص شهادة الخادم واشتق مفاتيح النقل وتحقق من الإتمام ثم افتح السجل. يستخدم الإصدار 1.3 خوارزمية HKDF. تجنب إهمال اسم المضيف أو إعادة استخدام المفاتيح المؤقتة. قارن ذلك بتوثيق SSH.'
  ],['What supports forward secrecy here?','ما الذي يحمي سرية الجلسات السابقة؟'],['Fresh ephemeral ECDHE secrets, discarded after use.','أسرار ECDHE مؤقتة جديدة يُتخلص منها بعد الاستعمال.']);
  V3.lesson('https',[
    'HTTPS carries HTTP inside TLS. Compare a dummy request with its authenticated ciphertext. AES-GCM adds a tag of 16 bytes here. A passive observer can still estimate volume and timing. Never submit passwords over plaintext HTTP.',
    'ينقل HTTPS رسائل HTTP داخل TLS. قارن طلبًا وهميًا بنصه المشفر والموثّق. يضيف AES-GCM هنا وسمًا بطول 16 بايتًا. يظل بإمكان المراقب تقدير الحجم والتوقيت. لا ترسل كلمات مرور عبر HTTP المكشوف.'
  ],['Does HTTPS hide all metadata?','هل يخفي HTTPS كل البيانات الوصفية؟'],['No. Address and timing can remain observable.','لا. قد يظل العنوان والتوقيت ظاهرَين.']);
  V3.lesson('ssh',[
    'SSH authenticates remote hosts and users before opening a protected channel. Generate a host key, compare Base64(SHA-256(public blob)) with a trusted fingerprint, then examine a signed session and SFTP example. Trusting the wrong host defeats this check. Compare TLS certificates.',
    'يوثّق SSH المضيف والمستخدم لفتح قناة محمية. ولّد مفتاح مضيف وقارن Base64(SHA-256) لبيانات المفتاح الثنائية ببصمة موثوقة ثم افحص مثال جلسة موقّعة ونقل SFTP. الثقة بمضيف خطأ تفسد الفحص. قارن بشهادات TLS.'
  ],['Does changing an SSH key comment change its fingerprint?','هل يتغير أثر المفتاح عند تغيير تعليق SSH؟'],['No. Only the encoded binary key is hashed.','لا. تُجزّأ بيانات المفتاح الثنائية فقط.']);
})();
