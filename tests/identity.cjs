'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const url=process.env.CIPHERLAB_URL || pathToFileURL(join(__dirname,'..','index.html')).href;
if(!['127.0.0.1','localhost'].includes(new URL(url).hostname)&&!url.startsWith('file:')) {
  throw Error('Test locally only');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
    p.on('requestfailed',r=>errors.push(r.url()));
    const L=s=>p.locator(s);
    async function act(a,fail=false){
      const el=L('[data-act="'+a+'"]');
      await el.click();
      await p.waitForFunction(a=>!document.querySelector('[data-act="'+a+'"]').disabled,a);
      const status=L('[data-status]');
      assert.equal(await status.evaluate(e=>e.classList.contains('v3-error')),fail,a+': '+await status.innerText());
      const overflow=await p.evaluate(()=>[document.body.scrollWidth,innerWidth]);
      assert(overflow[0]<=overflow[1]+1,JSON.stringify({a,overflow}));
    }
    async function route(id){
      await p.evaluate(id=>go(id),id);
      await L('.v3').waitFor();
      console.log('Check',id);
    }
    await p.goto(url+'#oaep');
    console.log('Browser',browser.version(),url);
    for(const lang of ['en','ar']){
      if(lang==='ar') {
        await p.setViewportSize({width:360,height:720});
        await p.click('#locale');
      }
      assert.equal(await L('html').getAttribute('lang'),lang);
      await route('oaep');
      await act('gen');await act('inspect');await act('encrypt');
      const original=await L('#clear').inputValue();
      await L('#clear').fill('');await act('decrypt');assert.equal(await L('#clear').inputValue(),original);
      await L('#bits').selectOption('1024'); await L('#hash').selectOption('SHA-512'); await act('gen',true);
      await route('dh');await act('exchange');await act('random');
      await L('#p').fill('21');await act('exchange',true);
      await route('signatures');
      for(const name of ['RSA-PSS','RSASSA-PKCS1-v1_5','ECDSA','RSA · 61 × 53']) {
        await L('#scheme').selectOption(name);
        await act('sign');await act('verify');await act('textbit',true);await act('sign');await act('flip',true);
      }
      await route('pki');await act('issue');await act('readroot');await act('readleaf');await act('verify');
      const download=p.waitForEvent('download');await L('[data-act="save-leaf"]').click();assert.equal((await download).suggestedFilename(),'leaf.pem');
      await L('#date').fill('2100-01-01');await act('verify',true);
      await L('#date').fill('');await act('tamper',true);await L('#leaf').fill('bad pem');await act('readleaf',true);
      await route('tls');
      for(const v of ['1.2','1.3']) {
        await L('#version').selectOption(v); await act('run');
        assert.equal((await L('#session').textContent()).length,32);
      }
      await route('ssh');
      for(const type of ['ssh-rsa','ecdsa-sha2-nistp256','ssh-ed25519']) {
        if(type==='ssh-ed25519'&&!await p.evaluate(async()=>{
          try {await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);return true;}
          catch(e){if(e.name==='NotSupportedError')return false;throw e;}
        })) {
          console.log('NOT TESTED · Ed25519 unsupported by this browser');
          continue;
        }
        await L('#sshType').selectOption(type);
        await act('generate');await act('inspect');
        try {
          const fingerprint=execFileSync('ssh-keygen',['-lf','-'],{input:await L('#sshPub').inputValue()+'\n',encoding:'utf8'}).split(' ')[1];
          assert((await L('[data-status]+pre').innerText()).includes(fingerprint),type+' '+fingerprint);
          console.log(type,'verified with ssh-keygen');
        } catch(e) {
          if(e.code!=='ENOENT')throw e;
          console.log('NOT TESTED · '+type+' fingerprint · ssh-keygen not installed');
        }
        await act('run');
      }
      await L('#sshPub').fill('ssh-rsa AAAA');await act('inspect',true);
      await route('https');await act('run');assert((await L('#wire').textContent()).length>100);
      console.log(lang,'PASS');
    }
    console.log('Browser errors',errors);assert.deepEqual(errors,[]);
  } finally{ await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
