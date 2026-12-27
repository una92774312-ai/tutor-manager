const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const m=require('../teachflow-materials.js');
const source=fs.readFileSync(path.join(__dirname,'../teachflow.html'),'utf8');
const comp=source.slice(source.indexOf('function TfMaterialLibrary('),source.indexOf('function Pd(){'));
assert(comp.length>1000);
const jsx=(tag,props,key)=>({tag,props:props||{},key}),events=[],states=['','all'];
let idx=0;
const ctx={ae:{useState:initial=>[states[idx]??initial,v=>states[idx-1]=v]},y:{jsx,jsxs:jsx},ga:'card',he:'secondary',Ye:'primary',be:'input',Fe:'field',fd:m.expandSlides};
ctx.ae.useState=initial=>{const i=idx++;return [states[i]??initial,v=>states[i]=v];};
const Library=vm.runInNewContext(comp+';TfMaterialLibrary',ctx);
const fixture=(title)=>({title,summary:'測試資料',slides:[{title:'教材',kind:'封面',bullets:['學習']}],homework:[{tier:'引導基礎',q:'測試問題',ans:'答案',explain:'詳解'}]});
const students=[{id:'a',alias:'測試A',subject:'數學',drafts:[{id:'a1',date:'2026-12-26',lesson:fixture('算式'),template:'visual'}]},{id:'b',alias:'測試B',subject:'英文',drafts:[{id:'b1',date:'2026-12-27',lesson:fixture('KK音標'),template:'contrast'}]}];
function render(){idx=0;return Library({students,currentId:'a',dirty:true,onOpen:(...a)=>events.push(['open',...a]),onPpt:(...a)=>events.push(['ppt',...a]),onPdf:(...a)=>events.push(['pdf',...a]),onSave:()=>events.push(['save']),onPrep:()=>events.push(['prep'])})}
function all(node){return Array.isArray(node)?node.flatMap(all):node&&typeof node==='object'?[node,...all(node.props?.children)]:[]}
let nodes=all(render()),cards=nodes.filter(x=>x.tag==='article');assert.equal(cards.length,2);assert.equal(cards[0].key,'b|b1');
let buttons=all(cards[0]).filter(x=>x.tag==='button');buttons[0].props.onClick();buttons[1].props.onClick();buttons[2].props.onClick();buttons[3].props.onClick();assert.equal(events[0][1].id,'b');assert.equal(events[1][2].id,'b1');assert.equal(events[2][2],false);assert.equal(events[3][2],true);
states[1]='a';assert.equal(all(render()).filter(x=>x.tag==='article').length,1);states[0]='KK';assert.equal(all(render()).filter(x=>x.tag==='article').length,0);states[1]='all';assert.equal(all(render()).filter(x=>x.tag==='article').length,1);
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||process.cwd()]}));
let clicked=false,filename='',progress=[],payload;
global.document={createElement(name){if(name==='canvas')return createCanvas(1,1);assert.equal(name,'a');return {click(){clicked=true;filename=this.download;},remove(){}}},fonts:{ready:Promise.resolve()},body:{appendChild(){}}};
const origCreate=URL.createObjectURL,origRevoke=URL.revokeObjectURL,origTimeout=setTimeout;URL.createObjectURL=blob=>{payload=blob;return 'blob:qa'};URL.revokeObjectURL=()=>{};global.setTimeout=(...a)=>{const t=origTimeout(...a);t.unref();return t};
(async()=>{try{const lesson=fixture('測試下載');lesson.homework=Array.from({length:12},(_,i)=>({tier:'獨立練習',q:'這是一段測試題目。'.repeat(10),ans:String(i),explain:'純測試資料'}));const result=await m.downloadWorksheet(lesson,false,p=>progress.push(p));assert(result.pages>1);assert(clicked);assert(filename.endsWith('.pdf'));assert(payload instanceof Blob);assert.equal(payload.type,'application/pdf');assert.equal(progress[0].percent,undefined);const pct=progress.map(p=>p.percent).filter(Number.isFinite);assert.equal(pct[0],0);assert.equal(pct.at(-1),100);assert(pct.every((v,i)=>!i||v>=pct[i-1]));assert.equal(progress.at(-1).percent,undefined);console.log('PASS: library lists saved drafts, searches, filters, direct actions, PDF progress is based on actual encoded pages.')}finally{URL.createObjectURL=origCreate;URL.revokeObjectURL=origRevoke;global.setTimeout=origTimeout}})().catch(e=>{console.error(e);process.exitCode=1});
