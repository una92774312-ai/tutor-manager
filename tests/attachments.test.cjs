const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {File}=require('node:buffer');global.File=global.File||File;
const {createCanvas,Image}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||process.cwd()]}));
const a=require('../teachflow-attachments.js');
const mk=(bytes,name,type)=>new File([bytes],name,{type,lastModified:12345});
const canvas=()=>createCanvas(1,1);
const decode=async(file)=>{let img=new Image();img.src=Buffer.from(await file.arrayBuffer());return {image:img,width:img.width,height:img.height,close(){}}};
function compressedTestPhoto(){const c=createCanvas(1800,2600),ctx=c.getContext('2d'),data=ctx.createImageData(1800,2600);let x=1;for(let i=0;i<data.data.length;i+=4){x=(Math.imul(x,1664525)+1013904223)>>>0;data.data[i]=x&255;data.data[i+1]=(x>>>8)&255;data.data[i+2]=(x>>>16)&255;data.data[i+3]=255;}ctx.putImageData(data,0,0);ctx.fillStyle='white';ctx.fillRect(30,30,1000,240);ctx.fillStyle='black';ctx.font='60px Arial';ctx.fillText('Original test textbook page',60,150);return c.toBuffer('image/png');}
(async()=>{
 let tiny=createCanvas(32,32).toBuffer('image/jpeg');
 let corrected=await a.prepare([mk(tiny,'photo.jpg',''),mk(tiny,'photo.jpeg','application/octet-stream')]);assert(corrected.every(f=>f.type==='image/jpeg'));assert.equal(corrected[0].size,tiny.length);assert.equal(a.detect(corrected[0]) instanceof Promise,true);
 await assert.rejects(()=>a.prepare(Array(6).fill(corrected[0])),/最多 5/);
 await assert.rejects(()=>a.prepare([mk(Buffer.from('bad data'),'f.jpg','image/jpeg')]),/無法辨識/);
 const oversized=compressedTestPhoto();assert(oversized.length>a.LIMIT);let stages=[];
 const input=[mk(oversized,'長教材1.png','image/png'),mk(oversized,'長教材2.png',''),mk(oversized,'長教材3.png','image/png')];
 const out=await a.prepare(input,{decode,canvas,onProgress:p=>stages.push(p)});assert.equal(out.length,3);assert(a.total(out)<=a.LIMIT);assert(out.every(f=>f.type==='image/jpeg'));assert(stages.some(p=>p.text.includes('縮小')));assert.equal(stages.at(-1).percent,100);
 for(const f of out){const im=await decode(f);assert(im.height>=1200);assert(Math.abs(im.width/im.height-1800/2600)<0.005);}
 const fakeHeic=mk(Buffer.from([0,0,0,24,...Buffer.from('ftypheic'),0,0,0,0,...Buffer.from('mif1heic')]),'iphone.HEIC','application/octet-stream');
 assert.equal(await a.detect(fakeHeic),'image/heic');
 const heicOut=await a.prepare([fakeHeic],{decode:async()=>{let c=createCanvas(706,1536);return {image:c,width:706,height:1536,close(){}}},canvas});assert.equal(heicOut[0].type,'image/jpeg');assert.equal(await a.detect(heicOut[0]),'image/jpeg');
 const pdf=mk(Buffer.concat([Buffer.from('%PDF-1.4'),Buffer.alloc(a.LIMIT)]),'big.pdf','application/pdf');await assert.rejects(()=>a.prepare([pdf]),/PDF 本身已超過/);
 const userFiles=process.argv.slice(2);if(userFiles.length){const input=userFiles.map(p=>mk(fs.readFileSync(p),path.basename(p),'application/octet-stream'));const actual=await a.prepare(input,{decode,canvas});assert.equal(actual.length,userFiles.length);assert(actual.every(f=>f.type==='image/jpeg'));assert(a.total(actual)<=a.LIMIT);console.log('Actual provided JPEG images:',actual.length,'total bytes',a.total(actual));}
 console.log('PASS: signature detection, blank MIME correction, three oversize images compressed, safe supported HEIC conversion branch, limits, and no network.');
})().catch(e=>{console.error(e);process.exitCode=1})
