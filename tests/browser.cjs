'use strict';
const {chromium}=require('playwright');
const {join}=require('node:path'),{pathToFileURL}=require('node:url');
const fs=require('node:fs/promises'),assert=require('node:assert/strict');
const url=process.env.CIPHERLAB_URL || pathToFileURL(join(__dirname,'..','index.html')).href;
const offline=url.startsWith('file:');
if(!offline&&!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Loopback only');

(async()=>{
  const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'});
  try{
    const page=await browser.newPage({offline,viewport:{width:1366,height:768},reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    const errors=[],overflow=[],badRequests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
    page.on('requestfailed',req=>badRequests.push(req.url()));
    page.on('request',req=>{
      if(/^https?:/.test(req.url())&&(offline||new URL(req.url()).origin!==new URL(url).origin))badRequests.push(req.url());
    });
    const response=await page.goto(url);
    if(!offline){
      const headers=response.headers();
      assert.match(headers['content-security-policy'],/script-src 'self'/);
      assert.equal(headers['x-frame-options'],'DENY');
    }
    const loc=sel=>page.locator(sel);
    const click=sel=>loc(sel).click();
    const route=id=>page.evaluate(id=>go(id),id);
    const save=async sel=>{
      const [file]=await Promise.all([page.waitForEvent('download'),click(sel)]);
      return {name:file.suggestedFilename(),buffer:await fs.readFile(await file.path()),mimeType:'application/octet-stream'};
    };
    assert.equal(await page.evaluate(()=>CL.pythonMode),!offline);
    assert.equal(await loc('body').innerText().then(s=>s.includes('python algorithms.py')),false);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.className),'skip');
    await loc('#find-lab').fill('HMAC');
    await loc('#find-lab').press('Enter');
    await loc('#mh-input').waitFor();
    await loc('#mh-expected').fill('SHA-256: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    await click('#mh-run');
    await loc('#mh-results td').first().waitFor();
    assert.match(await loc('#mh-results').innerText(),/Exact match/);
    await loc('#mh-expected').fill('abc?');
    await click('#mh-run');
    await loc('#mh-results td').first().waitFor();
    assert.match(await loc('#mh-results').innerText(),/Invalid digest/);
    await loc('#mh-expected').fill('');
    await click('#mh-all');
    await click('#mh-random');
    await click('input[value="HMAC-SHA-256"]');
    await loc('#mh-file').setInputFiles({name:'abc.txt',mimeType:'text/plain',buffer:Buffer.from('abc')});
    await click('#mh-run');
    await loc('#mh-results td').first().waitFor();
    assert.equal(await loc('#mh-results tbody tr').count(),14);
    const trace=loc('.v3-player');
    await trace.locator('button').last().click();
    assert.equal(await trace.locator('output').innerText(),'2 / 14');
    await trace.locator('button').first().click();
    assert.equal(await trace.locator('output').innerText(),'1 / 14');
    await route('file');
    const original=Buffer.from('test: أهلا');
    await loc('#lab-source').setInputFiles({name:'sample.txt',mimeType:'text/plain',buffer:original});
    await loc('#lab-password').fill('classroom');
    await click('#lab-enc');
    const archive=await save('#lab-save');
    assert.equal(archive.name,'sample.txt.clab');
    await click('#lab-reuse');
    await click('#lab-dec');
    assert.deepEqual((await save('#lab-save')).buffer,original);
    await route('image');
    await loc('#lab-packpass').fill('temporary test');
    const image=await save('#lab-pack');
    assert.equal(image.name,'cipherlab.clim');
    await page.reload();
    await loc('#lab-archive').setInputFiles(image);
    await loc('#lab-packpass').fill('bad');
    await click('#lab-restore');
    await loc('#lab-error').waitFor({state:'visible'});
    await loc('#lab-packpass').fill('temporary test');
    await click('#lab-restore');
    await page.waitForFunction(()=>document.getElementById('lab-status').textContent.includes('Authenticated'));
    assert.match(await loc('#lab-view').innerText(),/512 × 240/);
    console.log('PASS keyboard, multi-hash, HMAC, trace, file, image reload, wrong password');
    await route('checks');
    await click('#verify-run');
    await page.waitForFunction(()=>!document.querySelector('#verify-run').disabled,null,{timeout:160000});
    const rows=await page.locator('tbody tr').evaluateAll(a=>a.map(el=>el.innerText));
    assert.ok(rows.length>26);
    console.log('Dashboard',await page.locator('main output').innerText());
    const failures=rows.filter(s=>!s.includes('PASS'));
    if(failures.length)console.log('Non-passing checks',failures);
    const ids=await page.evaluate(()=>[...document.querySelectorAll('nav a')].map(el=>el.hash.slice(1)));
    console.log('Routes',ids.join(', '));
    for(const width of [1366,768,360]){
      await page.setViewportSize({width,height:800});
      for(const lang of ['en','ar']){
        if(await loc('html').getAttribute('lang')!==lang)await click('#locale');
        assert.equal(await loc('html').getAttribute('dir'),lang==='en'?'ltr':'rtl');
        await click('#theme');
        assert.equal(await loc('html').getAttribute('data-theme'),lang==='en'?'light':'dark');
        for(const id of ids){
          await route(id);
          const info=await page.evaluate(async()=>{
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            return {width:document.documentElement.scrollWidth,title:document.querySelector('h1')?.innerText,
              route:document.querySelector('nav [aria-current]')?.hash,
              offenders:[...document.querySelectorAll('main *')].filter(el=>{
                const r=el.getBoundingClientRect();
                return r.x< -2||r.right>innerWidth+2;
              }).slice(0,5).map(el=>el.id||el.className||el.tagName)};
          });
          assert.equal(info.route,'#'+id);
          assert.ok(info.title,id);
          if(info.width>width+1)overflow.push({id,width,lang,info});
        }
      }
      console.log('Layout',width,ids.length*2,'visits');
    }
    await click('#menu'); await page.keyboard.press('Escape');
    assert.equal(await loc('#menu').getAttribute('aria-expanded'),'false');
    console.log('Overflow',JSON.stringify(overflow),'Browser errors',errors,'Unexpected requests',badRequests);
    assert.deepEqual([failures,overflow,errors,badRequests],[[],[],[],[]]);
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
