'use strict';
// Browser exercises for local data handling. Never contact a remote URL.
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function run(browser) {
  const url=process.env.CIPHERLAB_URL || pathToFileURL(join(__dirname,'..','index.html')).href;
  const origin=new URL(url).origin;
  if(origin!=='null' && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) throw Error('Local test only');
  const page=await browser.newPage({viewport:{width:1280,height:820}});
  const errors=[], urlRequests=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  page.on('requestfailed',request=>errors.push(request.failure().errorText));
  await page.route('**/*',route=>{
    const target=new URL(route.request().url());
    if(target.pathname==='/api/headers') urlRequests.push(target.pathname);
    if(target.origin!==origin && !['blob:','data:'].includes(target.protocol)){
      errors.push('Unexpected network request');
      return route.abort();
    }
    return route.continue();
  });
  if(url.startsWith('file:')) await page.context().setOffline(true);
  await page.goto(url+'#stego');
  const click=selector=>page.locator(selector).click();
  const select=id=>page.evaluate(id=>go(id),id);
  const value=selector=>page.inputValue(selector);
  const download=async selector=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click(selector)]);
    return readFile(await file.path());
  };
  const text=selector=>page.locator(selector).innerText();
  const waitText=(selector,fragment)=>page.waitForFunction(([s,f])=>document.querySelector(s)?.textContent.includes(f),[selector,fragment]);

  const checks=await page.evaluate(async()=>{
    const selected=V3.tests.filter(({name})=>/^(LSB|PNG|Inspector) ·/.test(name));
    for(const {check} of selected) await check();
    return selected.map(test=>test.name);
  });
  assert.ok(checks.length>=13);
  console.log('Registered checks PASS',checks.length);
  const line='First test · تجربة 🌅';
  await page.fill('#ls-text',line);
  await click('#ls-seal');
  await page.fill('#ls-password','test-only');
  await click('#ls-embed');
  await page.locator('#ls-save:enabled').waitFor();
  assert.equal(await text('#ls-steps output'),'1 / 48');
  await click('#ls-steps [aria-label="Next step"]');
  assert.equal(await text('#ls-steps output'),'2 / 48');
  const png=await download('#ls-save');
  await click('#ls-clear');
  const saved={name:'saved.png',mimeType:'image/png',buffer:png};
  await page.setInputFiles('#ls-input',saved);
  await waitText('#ls-state',saved.name);
  await page.fill('#ls-password','wrong');
  await click('#ls-extract');
  await waitText('#ls-error','Authentication');
  assert.equal(await page.locator('#ls-recovery textarea').count(),0);
  await page.fill('#ls-password','test-only');
  await click('#ls-extract');
  assert.equal(await value('#ls-recovery textarea'),line);
  await page.selectOption('#ls-type','file');
  await page.selectOption('#ls-depth','2');
  const binary=Buffer.from([0,10,255,32,42,96,154,12,0]);
  await page.setInputFiles('#ls-file',{name:'demo.bin',mimeType:'application/octet-stream',buffer:binary});
  await click('#ls-embed');
  await page.locator('#ls-save:enabled').waitFor();
  await click('#ls-extract');
  assert.deepEqual(await download('#ls-get'),binary);
  await page.selectOption('#ls-channel','2');
  await page.selectOption('#ls-bit','7');
  assert.ok(await page.locator('#ls-plane').evaluate(c=>c.width>0 && c.height>0));
  console.log('PNG encrypted text, authentication failure, binary download and trace PASS');

  await select('inspect');
  const src=['api_key="demo-value-only"','view.innerHTML=req.body.title','<script>throw 1</script>'].join('\n');
  await page.fill('#review-text',src);
  await click('#review-scan');
  await click('#review-redact');
  const redacted=await value('#review-sanitized textarea');
  assert.equal(redacted,src.replace('"demo-value-only"','[REDACTED]'));
  assert.equal((await download('#review-save')).toString(),redacted);
  assert.ok(!(await text('#review-output')).includes('demo-value-only'));
  await page.fill('#review-key','only-a-test');
  const archive=await download('#review-encrypt');
  const recovered=await page.evaluate(async data=>CL.text((await CL.decryptNativeFile(new Uint8Array(data),'only-a-test')).bytes),[...archive]);
  assert.equal(recovered,src);
  assert.ok(!await page.evaluate(()=>[JSON.stringify(localStorage),JSON.stringify(sessionStorage)].join('').includes('demo-value-only')));
  await page.fill('#review-text','example');
  await click('#review-scan');
  await click('[data-route="aes"]');
  assert.equal(await value('#ws-mode'),'gcm');
  assert.equal(await value('#ws-plain'),'example');
  for(const [route,target] of [['caesar','#ws-plain'],['multihash','#mh-input']]) {
    await select('inspect');
    await page.fill('#review-text','example');
    await click('#review-scan');
    await click('[data-route="'+route+'"]');
    assert.equal(await value(target),'example');
  }
  const sendPNG=async target=>{
    await select('inspect');
    await page.setInputFiles('#review-file',saved);
    await click('#review-scan');
    await click('[data-route="'+target+'"]');
  };
  await sendPNG('file');
  await waitText('#main',saved.name);
  await sendPNG('multihash');
  assert.equal(await page.isDisabled('#mh-input'),true);
  assert.equal(await page.locator('#mh-file').evaluate(e=>e.files[0].size),png.length);
  await sendPNG('filescan');
  await waitText('#review-output',saved.name);
  await sendPNG('image');
  await waitText('#main',saved.name);
  await page.locator('#lab-decrypt:enabled').waitFor();
  await sendPNG('stego');
  await waitText('#ls-state',saved.name);
  console.log('Redaction, CLAB recovery, text and file routing PASS');

  await select('inspect');
  await page.fill('#review-text','https://example.org/path?x=a%20b&utm_medium=test&x=a+b#here');
  await click('#review-scan');
  await click('[data-route="url"]');
  await click('#review-clean');
  assert.equal(await value('#review-url'),'https://example.org/path?x=a%20b&x=a+b#here');
  if(origin!=='null'){
    await page.locator('#review-consent').waitFor();
    assert.equal(await page.isDisabled('#review-live'),true);
    await click('#review-consent');
    assert.equal(await page.isEnabled('#review-live'),true);
    await page.fill('#review-url','https://example.org');
    assert.equal(await page.locator('#review-live').count(),0);
  } else assert.equal(await page.locator('#review-live').count(),0);
  assert.deepEqual(urlRequests,[]);
  await select('filescan');
  await page.setInputFiles('#review-file',{name:'demo.jpg',mimeType:'image/jpeg',buffer:Buffer.from([127,69,76,70])});
  await click('#review-scan');
  await waitText('#review-output','ELF');
  assert.ok((await text('#review-output')).includes('extension'));
  const report=(await download('#review-save')).toString();
  assert.equal(report.split('\n').length,4);
  assert.match(report,/SHA-512  [A-F0-9]{128}/);
  console.log('Tracker cleanup, explicit network opt-in and file report PASS');

  await page.setViewportSize({width:360,height:760});
  for(const rtl of [true,false]) {
    await click('#locale');
    await click('#theme');
    assert.equal(await page.locator('html').getAttribute('dir'),rtl?'rtl':'ltr');
    for(const id of ['stego','inspect','url','filescan']){
      await select(id);
      if(id==='inspect'){await click('#review-sample'); await click('#review-scan'); await click('#review-redact');}
      if(id==='url') await click('#review-parse');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' overflow');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Mobile RTL / LTR, theme and browser errors PASS');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  try{await run(browser);}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

