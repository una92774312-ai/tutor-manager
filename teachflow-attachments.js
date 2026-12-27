/* TeachFlow AI attachment preparation. All image conversion stays inside the browser. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TeachFlowAttachments=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const LIMIT=3*1024*1024,MAX_FILES=5,INPUT_LIMIT=50*1024*1024,SAFE_TYPES=new Set(['image/jpeg','image/png','image/webp','application/pdf']);
const total=files=>files.reduce((sum,f)=>sum+f.size,0);
const formatSize=n=>n>=1024*1024?(n/1024/1024).toFixed(2)+' MB':Math.ceil(n/1024)+' KB';
async function detect(file){
 const b=new Uint8Array(await file.slice(0,128).arrayBuffer()),str=(a,z)=>String.fromCharCode(...b.slice(a,z));
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b[0]===137&&str(1,4)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10)return 'image/png';
 if(str(0,4)==='RIFF'&&str(8,12)==='WEBP')return 'image/webp';
 if(str(0,5)==='%PDF-')return 'application/pdf';
 if(str(4,8)==='ftyp'){const brands=[str(8,12)];for(let i=16;i+4<=b.length;i+=4)brands.push(str(i,i+4));if(brands.some(x=>['heic','heix','hevc','hevx','heim','heis','hevm','hevs','mif1','msf1'].includes(x)))return 'image/heic';}
 return null;
}
function validate(files){
 if(files.length>MAX_FILES)throw Error('每次 AI 備課最多 5 個附件；已選 '+files.length+' 個。請先移除多餘檔案。');
 if(files.some(f=>!SAFE_TYPES.has(f.type)||f.size<4))throw Error('有無法辨識的附件，請重新選取 JPG、PNG、WebP、HEIC 照片或 PDF。');
 if(total(files)>LIMIT)throw Error('目前附件共 '+formatSize(total(files))+'，超過 3 MB；請減少附件或拆分 PDF。');
 return true;
}
function typed(file,type,name=file.name){return file.type===type&&file.name===name?file:new File([file],name,{type,lastModified:file.lastModified});}
function jpgName(name){return (String(name||'教材照片').replace(/\.[^.]+$/,'')||'教材照片')+'.jpg'}
async function decodeImage(file,type){
 const url=URL.createObjectURL(new Blob([file],{type})),img=new Image();
 try{
  try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('照片解碼失敗'));img.src=url});if(!img.naturalWidth||!img.naturalHeight)throw Error('照片尺寸不可讀');return {image:img,width:img.naturalWidth,height:img.naturalHeight,close:()=>URL.revokeObjectURL(url)}}
  catch(err){if(typeof createImageBitmap==='function'){try{const bitmap=await createImageBitmap(new Blob([file],{type}));return {image:bitmap,width:bitmap.width,height:bitmap.height,close:()=>{bitmap.close();URL.revokeObjectURL(url)}}}catch{}}
   throw Error(type==='image/heic'?'這個瀏覽器無法解碼 HEIC 原始照片，請改選 iPhone 截圖或 JPG，其他檔案未變更。':'無法開啟 '+file.name+'，請確認照片沒有損壞。');
  }
 }catch(e){URL.revokeObjectURL(url);throw e}
}
async function resizeImage(file,type,budget,options={}){
 const decoded=await (options.decode||decodeImage)(file,type);
 try{
  const c=(options.canvas||(()=>document.createElement('canvas')))(),long=Math.max(decoded.width,decoded.height);
  // Preserve the full page. Aim for high resolution/text readability before using lower compression quality.
  let best=null;
  for(const size of [...new Set([Math.min(long,3200),Math.min(long,2800),Math.min(long,2400),Math.min(long,2000),Math.min(long,1600),Math.min(long,1200)])]){
   const scale=Math.min(1,size/long);c.width=Math.max(1,Math.round(decoded.width*scale));c.height=Math.max(1,Math.round(decoded.height*scale));
   const ctx=c.getContext('2d');if(!ctx)throw Error('無法轉換照片');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(decoded.image,0,0,c.width,c.height);
   for(const quality of [.92,.85,.76,.66,.55]){
    const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('照片轉換失敗')),'image/jpeg',quality));
    if(blob.type!=='image/jpeg')throw Error('這個瀏覽器未能輸出 JPG 照片');
    if(!best||blob.size<best.size)best=blob;
    if(blob.size<=budget)return new File([blob],jpgName(file.name),{type:'image/jpeg',lastModified:file.lastModified});
   }
  }
  if(best&&best.size<=budget)return new File([best],jpgName(file.name),{type:'image/jpeg',lastModified:file.lastModified});
  throw Error(file.name+' 保留可閱讀尺寸後仍超過容量限制；請減少本次附件或分次備課。');
 }finally{decoded.close();}
}
async function prepare(input,{onProgress=()=>{},decode,canvas}={}){
 const files=Array.from(input||[]);
 if(files.length>MAX_FILES)throw Error('每次 AI 備課最多 5 個附件；已選 '+files.length+' 個。請先移除多餘檔案。');
 if(files.some(f=>f.size<4||f.size>INPUT_LIMIT))throw Error('附件為空白或單張原始檔超過 50 MB，請先另存縮小版本。');
 let rows=[];for(let i=0;i<files.length;i++){onProgress({text:'檢查附件 '+(i+1)+' / '+files.length});let file=files[i],type=await detect(file);if(!type)throw Error('無法辨識 '+file.name+' 的檔案格式。請選 JPG、PNG、WebP、HEIC 或 PDF。');rows.push({file:typed(file,type),type});}
 const pdfSize=rows.filter(r=>r.type==='application/pdf').reduce((sum,r)=>sum+r.file.size,0);
 if(pdfSize>LIMIT)throw Error('PDF 本身已超過 3 MB，請先拆分或縮小 PDF；照片不會被刪除。');
 const images=rows.filter(r=>r.type.startsWith('image/')),remaining=LIMIT-pdfSize;
 if(images.length&&remaining<images.length*1024)throw Error('PDF 佔用過多空間，請先縮小或移除 PDF。');
 const initial=total(rows.map(r=>r.file));
 if(initial>LIMIT||rows.some(r=>r.type==='image/heic')){
  // Allocate space only when needed. Small photos retain their original bytes.
  let available=remaining, pending=images.length;
  for(const r of [...images].sort((a,b)=>a.file.size-b.file.size)){
   let budget=Math.floor(available/pending);
   if(r.type==='image/heic'||r.file.size>budget){onProgress({text:'正在本機轉換／縮小 '+r.file.name+'（保留完整畫面）'});r.file=await resizeImage(r.file,r.type,budget,{decode,canvas});r.type='image/jpeg';}
   available-=r.file.size;pending--;
  }
 }
 const result=rows.map(r=>r.file);validate(result);
 onProgress({text:'已準備 '+result.length+' 個附件，共 '+formatSize(total(result)),percent:100});
 return result;
}
return {LIMIT,MAX_FILES,detect,validate,prepare,total,formatSize};
});
