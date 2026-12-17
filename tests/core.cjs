'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// test_core.py sends a batch of deterministic fixtures via stdin.
async function parity() {
  const vm = require('node:vm');
  vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../algorithms.js'),'utf8'));
  // Exercise the AES-192 GHASH branch even when the host provides native support.
  const native = crypto.subtle.importKey.bind(crypto.subtle);
  crypto.subtle.importKey = (format,data,name,...rest) => {
    if (name==='AES-GCM' && data.length===24) throw new DOMException('Exercise software fallback','NotSupportedError');
    return native(format,data,name,...rest);
  };
  const cases = JSON.parse(fs.readFileSync(0,'utf8'));
  const results = await Promise.all(cases.map(async args=>{
    try {
      const result = await CL.run(...args);
      delete result.metadata.executionTime;
      delete result.metadata.softwareAES;
      return result;
    } catch(error) {
      return {error:error.message};
    }
  }));
  process.stdout.write(JSON.stringify(results));
}

async function measurements(page) {
  await page.evaluate(()=>go('bench'));
  await page.locator('#bench-text').fill('abc');
  await page.locator('#bench-run').click();
  await page.locator('#bench-status.v3-error').waitFor();
  await page.locator('#bench-text').fill('CipherLab demo 1');
  await page.locator('#bench-run').click();
  await page.locator('#bench-save:enabled').waitFor();
  assert.equal(await page.locator('#bench-report tbody tr').count(),21);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'bench overflow');
  await page.evaluate(()=>go('bits'));
  const job=page.locator('#bit-job');
  const count=await job.locator('option').count();
  assert.equal(count,21);
  for(let i=0;i<count;i++){
    await job.selectOption(String(i));
    await page.locator('#bit-run').click();
    await page.locator('#bit-save:enabled').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'bits overflow '+i);
    const status=await page.locator('#bit-status').innerText();
    const parts=status.match(/(\d+) \/ (\d+)/);
    assert.ok(parts,status);
    assert.equal(await page.locator('#bit-grid .lab-bits span').count(),Number(parts[2])*2);
    assert.equal(await page.locator('#bit-grid .diff').count(),Number(parts[1])*2);
    if(i<7){
      const states=page.locator('#bit-round');
      assert.equal(await states.locator('option').count(),[4,18,54,54,11,13,15][i]);
      await states.selectOption('0');
      assert.equal(await page.locator('#bit-grid .diff').count(),2);
    }
  }
  await page.locator('#bit-pos').fill('128');
  await page.locator('#bit-run').click();
  await page.locator('#bit-status.v3-error').waitFor();
  await page.locator('#bit-random').click();
  await page.locator('#bit-save:enabled').waitFor();
  assert.ok(Number(await page.locator('#bit-pos').inputValue())<128);
}

async function browserChecks() {
  const {chromium}=require('playwright');
  const url=process.env.CIPHERLAB_URL || require('node:url').pathToFileURL(path.join(__dirname,'../index.html')).href;
  if(!url.startsWith('file:') && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(new URL(url).origin)) throw Error('Local test only');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome',headless:true});
  try {
    const page=await browser.newPage({offline:url.startsWith('file:'),reducedMotion:'reduce',viewport:{width:1260,height:760}});
    const issues=[];
    page.on('pageerror',e=>issues.push(e.message));
    page.on('console',m=>{ if(m.type()==='error')issues.push(m.text()); });
    page.on('requestfailed',r=>issues.push(r.url()));
    page.setDefaultTimeout(10000);
    await page.goto(url+'#vigenere');
    const result=await page.evaluate(async()=>{
      const list=V3.tests.filter(v=>/^(Vigenère|Affine|Rail Fence|S-DES · Stallings|DES · 1|3DES ·|Benchmark · median|Avalanche · XOR|AES-192 · (?:ECB|CBC|OFB|CTR|CFB|GCM))/.test(v.name));
      for(const test of list) await test.check();
      return [list.length,CL.pythonMode];
    });
    assert.deepEqual(result,[16,!url.startsWith('file:')]);
    const el=n=>page.locator('#cc-'+n), val=n=>el(n).inputValue();
    async function goTo(id){
      await page.evaluate(id=>go(id),id);
      await el('editor').waitFor();
    }
    async function run(op) {
      await el(op).click();
      await page.waitForFunction(()=>document.querySelector('#cc-status').innerText.includes(' B') || !!document.querySelector('#cc-status.v3-error'));
      assert.match(await el('status').innerText(),/ B/);
      assert.ok(await el('steps').locator('pre').count());
    }
    async function cycle(id,expected) {
      const plain=await val('plain');
      await run('encrypt');
      const cipher=await val('cipher');
      if(expected) assert.equal(cipher,expected);
      await run('decrypt');
      assert.equal(await val('plain'),plain);
      assert.equal(await val('cipher'),cipher);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
    }
    for(const lang of ['en','ar']){
      if(lang==='ar'){ await page.setViewportSize({width:360,height:640});await page.locator('#locale').click(); }
      assert.equal(await page.locator('html').getAttribute('lang'),lang);
      await measurements(page);
      const examples={vigenere:'Lxfopv ef Rnhr!',affine:'Ihhwvc swfrcp',rail:'WECRLTEERDSOEEFEAOCAIVDEN',sdes:'01110111'};
      for(const [id,expected] of Object.entries(examples)){
        await goTo(id);
        await cycle(id,expected);
        await el('generate').click();
        await cycle(id);
      }
      await goTo('modes');
      let tested=0;
      for(const id of ['aes-192','aes-256','aes-128','tdes-128','tdes-192','des-64']){
        await el('algorithm').selectOption(id);
        const modes=await el('mode').locator('option').evaluateAll(nodes=>nodes.map(i=>i.value));
        for(const mode of modes){
          await el('mode').selectOption(mode);
          if(mode!=='block'){
            await el('format').selectOption('text');
            await el('plain').fill('CipherLab. صباح الخير. 🌍');
          }
          await el('encoding').selectOption(lang==='ar'?'base64':'hex');
          if(mode==='gcm') await el('aad').fill('AAD. اختبار');
          if(mode==='cbc') await el('index').fill('2');
          await cycle(id+' '+mode);
          tested++;
          if(mode==='gcm'){
            await el('aad').fill('AAD. تغيير');
            await el('decrypt').click();
            await page.locator('#cc-status.v3-error').waitFor();
            assert.equal(await val('plain'),'');
          }
        }
      }
      assert.equal(tested,30);
      console.log('PASS',lang,'4 new ciphers, 30 mode/key variants, wrong AAD, 21 benchmark rows and 21 bit comparisons, layout');
    }
    console.log('Issues',issues);
    assert.deepEqual(issues,[]);
  } finally {await browser.close();}
}

(process.argv.includes('--parity')?parity():browserChecks()).catch(error=>{
  console.error(error.stack);
  process.exitCode=1;
});
