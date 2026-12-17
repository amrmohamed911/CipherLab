'use strict';

// Check exported measurements independently of the browser's calculation code.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {createCipheriv,createHash}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');

const url=process.env.CIPHERLAB_URL || pathToFileURL(join(__dirname,'../index.html')).href;
const target=new URL(url);
if(target.protocol!=='file:' && !(target.protocol==='http:' && ['localhost','127.0.0.1'].includes(target.hostname))){
  throw Error('Only test a local copy');
}

async function download(page,selector) {
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator(selector).click()]);
  return readFile(await file.path(),'utf8');
}

function aesBlock(input,key) {
  const cipher=createCipheriv('aes-128-ecb',Buffer.from(key,'hex'),null);
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(Buffer.from(input,'hex')),cipher.final()]).toString('hex').toUpperCase();
}

async function reports(page) {
  await page.evaluate(()=>go('bench'));
  await page.locator('#bench-count').selectOption('9');
  await page.locator('#bench-run').click();
  const report=JSON.parse(await download(page,'#bench-save'));
  assert.equal(report.runs,9);
  assert.ok(report.runtime.includes('Chrome'));
  assert.equal(report.rows.length,21);
  assert.equal(new Set(report.rows.map(row=>row.fields[0])).size,21);
  for(const {times,fields} of report.rows){
    assert.equal(times.length,report.runs);
    assert.ok(times.every(t=>Number.isFinite(t)&&t>=0));
    assert.equal(fields[1],times.slice().sort((a,b)=>a-b)[4].toFixed(4));
    assert.equal(fields[2],16);
  }
  await page.evaluate(()=>go('bits'));
  for(const name of ['AES-128','SHA3-256']){
    await page.locator('#bit-job').selectOption({label:name});
    const key=await page.locator('#bit-key').inputValue();
    await page.locator('#bit-pos').fill('19');
    await page.locator('#bit-run').click();
    const r=JSON.parse(await download(page,'#bit-save'));
    assert.equal(r.algorithm,name);
    assert.equal(r.index,19);
    assert.equal(r.key,undefined);
    const changed=Buffer.from(r.original,'hex');
    changed[2]^=0x10;
    assert.deepEqual(changed,Buffer.from(r.flipped,'hex'));
    const expected=hex=>name==='AES-128'?aesBlock(hex,key):
      createHash('sha3-256').update(Buffer.from(hex,'hex')).digest('hex').toUpperCase();
    const final=r.states.at(-1);
    assert.equal(final.first,expected(r.original));
    assert.equal(final.second,expected(r.flipped));
    for(const {first,second,count,ratio} of r.states){
      const diff=BigInt('0x'+first)^BigInt('0x'+second);
      const popcount=diff.toString(2).replaceAll('0','').length;
      assert.equal(count,popcount);
      assert.equal(ratio,100*popcount/(4*first.length));
    }
  }
  console.log('PASS exported benchmark medians and AES/SHA3 bit counts against OpenSSL');
}

async function modes(page) {
  const field=name=>page.locator('#cc-'+name);
  const encrypt=async()=>{
    await field('encrypt').click();
    await page.locator('#cc-download:enabled').waitFor();
    return field('cipher').inputValue();
  };
  const reject=async(decrypt=false)=>{
    await field(decrypt?'decrypt':'encrypt').click();
    await page.locator('#cc-status.v3-error').waitFor();
    assert.equal(await field(decrypt?'plain':'cipher').inputValue(),'');
    assert.ok(await field('download').isDisabled());
    assert.ok(await field('copy').isDisabled());
    assert.equal(await field('steps').innerText(),'');
  };
  await page.evaluate(()=>go('modes'));
  const key='000102030405060708090A0B0C0D0E0F';
  await field('algorithm').selectOption('aes-128');
  await field('mode').selectOption('block');
  await field('key').fill(key);
  const expected=aesBlock(await field('plain').inputValue(),key);
  assert.equal(await encrypt(),expected);
  assert.equal(await download(page,'#cc-download'),expected);
  await field('key').fill('0A');
  await reject();
  await field('key').fill(key);
  await field('mode').selectOption('cbc');
  await field('iv').fill('FFFF');
  await reject();
  await field('iv').fill('00'.repeat(16));
  await field('index').fill('5');
  await reject();
  await field('index').fill('1');
  await field('mode').selectOption('gcm');
  const first=await encrypt(),second=await encrypt();
  assert.notEqual(first.slice(0,24),second.slice(0,24));
  await field('cipher').fill(second.slice(0,-1)+(second.endsWith('0')?'1':'0'));
  await reject(true);
  console.log('PASS AES export, key/IV/trace rejection, GCM nonce refresh and tag rejection');
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  try{
    const page=await browser.newPage({offline:target.protocol==='file:',reducedMotion:'reduce'});
    const errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',req=>errors.push(req.url()));
    page.setDefaultTimeout(12000);
    await page.goto(url);
    await modes(page);
    await reports(page);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
