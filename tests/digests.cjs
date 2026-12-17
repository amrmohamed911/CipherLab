'use strict';
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm'),{createHash,randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
for(const file of ['algorithms','lab','hashes','digests']){
  vm.runInThisContext(readFileSync(join(__dirname,'..',file+'.js'),'utf8'),{filename:file+'.js'});
}
(async()=>{
  const names={'BLAKE2b':'blake2b512','BLAKE2s':'blake2s256','RIPEMD-160':'ripemd160'};
  const fixtures=[Buffer.alloc(0),Buffer.from('abc'),Buffer.from('مصادقة 🧪'),
    ...[55,56,63,64,65,127,128,129,136,262149].map(randomBytesSafe)];
  function randomBytesSafe(n){return randomBytes(n);}
  let count=0;
  assert.equal(new Set(V3.digests).size,13);
  for(const name of V3.digests){
    const canonical=names[name]||name.replace(/^SHA-/,'sha').toLowerCase();
    for(const input of fixtures){
      const expected=createHash(canonical).update(input).digest('hex');
      assert.equal(CL.hex(await V3.hash(name,input)).toLowerCase(),expected,name+' '+input.length);
      count++;
    }
  }
  console.log(count+' independent digest comparisons with Node OpenSSL');
  for(const {name,check} of V3.tests){await check(); console.log('PASS',name);}
  assert.throws(()=>CL.decode('**','base64'));
  const large={size:64*1024*1024,arrayBuffer:()=>assert.fail('must check size before reading')};
  await assert.rejects(CL.encryptNativeFile(large,'test'),/limit/);
  await assert.rejects(CL.decryptNativeFile(large,'test'),/limit/);
  await assert.rejects(V3.hash('wrong',new Uint8Array()));
  const tests=await CL.selfTest();
  assert.deepEqual(tests.filter(t=>!t.pass),[]);
  console.log('Legacy engine',tests.length,'PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
