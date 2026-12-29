// Compare the published 0.5.1 page with this build. Use synthetic data only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const oldPath=process.argv[2]||path.join(__dirname,'../.work/old.html');
const old=fs.readFileSync(oldPath,'utf8').replace(/\r\n/g,'\n');
const next=fs.readFileSync(process.argv[3]||path.join(__dirname,'../index.html'),'utf8');
const css=s=>s.match(/<style>([\s\S]*?)<\/style>/)[1];
// v0.5.2 intentionally changes tavern and settings controls only.
const unchanged=css=>css.split('\n').filter(line=>line.trim() && !line.includes('tavern-derive-row select') && !line.includes('#settingsView [data-pane=model]'));
const latest=new Set(unchanged(css(next)));
for(const rule of unchanged(css(old)))assert.ok(latest.has(rule),'Lost existing style: '+rule);
assert.match(old,/APP_VERSION = '0\.5\.1'/);
function boot(html,storage,android){
  const w=new JSDOM(html,{url:'https://localhost/',runScripts:'outside-only',pretendToBeVisual:true}).window;
  Object.assign(w,{TextDecoder,TextEncoder,fetch:()=>{throw Error('Unexpected request');},
    matchMedia:()=>({matches:false,addEventListener(){}}),IntersectionObserver:class {observe(){} disconnect(){}},
    alert:message=>{throw Error(message);}});
  Object.assign(w.localStorage,storage);
  if(android){
    w.innerWidth=390;
    w.Capacitor={getPlatform:()=> 'android',isNativePlatform:()=>true,Plugins:android};
  }
  w.Date.now=()=>1798516800000;
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  w.eval(script.replace('\nload();','\nwindow.test={buildMessages,replyTargets,memoryCtxFor,restoreTrash,importBackup,save,convs:()=>convs};\nload();'));
  return w;
}
const image='data:image/png;base64,'+'A'.repeat(1100000);
function conversation(id,mode){
  return {id,mode,name:'旧档 '+id,player:'我',world:'桥上',worldMem:'初见',worldMemAt:1,
    autoMemory:true,summary:'私有的作者总结',summaryThrough:1,contextStart:1,summaryTs:4,
    chars:[{id:11,name:'小智',persona:'{memory} 🏔️',role:'main',present:true,memory:'去古城',lastMemAt:1,keywords:[{key:'古城',detail:'秘密'}]},
      {id:12,name:'平安',role:'minor',present:mode!=='dm',memory:'他人私密内容'}],
    history:[{id:13,speakerId:'user',speaker:'我',text:'旧消息',status:'done'},
      {id:14,speakerId:11,speaker:'小智',text:'旁白：雨停了。\n神态：点头。\n“好。”',status:'done'},
      {id:15,speakerId:'user',speaker:'我',text:'去古城吗？',attach:{name:'旅行.txt',content:'路线'},images:[{url:'data:test'}],status:'done'}],
    worldKeywords:[{key:'古城',detail:'下雨了'}],selectedNext:[11],calDate:'2024-02-29',
    apiKey:'mock-key',apiBase:'https://example.invalid',model:'example',temperature:1.1,thinkLevel:'xhigh',
    maxReplyLen:88,minReplyLen:18,ctxLen:40000,autoSummary:30000,breakPrompt:'  规则  ',usageIn:100,
    pinned:true,avatar:{mode:'emoji',value:'🌙'},tokRatio:1.234,relations:[{a:'小智',b:'我',rel:'朋友'}],
    custom:{unpaired:'a\ud83d',literal:'\\ud83d',privateChar:'\ue000',number:0.30000000000000004}};
}
function encode(obj){return Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,JSON.stringify(v)]));}
const seed=encode({ds_settings:{apiKey:'test',theme:'dark',motion:'off',keepReplyTop:false,diceFaces:4,diceLabels:['a','b','c','d']},
  ds_convs:[conversation(100,'chat'),conversation(200,'story'),conversation(300,'dm')],
  ds_board:[{text:'便签记录'}],ds_cards:[{name:'卡片',memory:'记忆',firstMes:'你好',id:400}],
  ds_worlds:[{name:'世界书',id:500,world:'岛屿',keywords:[{id:55,key:'岛',detail:'海上'}]}],
  ds_trash:[{id:600,kind:'conv',name:'已删除旧群',data:conversation(88,'chat'),at:12345678}],
  ds_board_tut:'29',ds_unknown:{x:1}});
const snapshot=w=>Object.fromEntries(Object.entries(w.localStorage));
const copy=value=>JSON.parse(JSON.stringify(value));
const first=boot(old,seed);
first.test.save();
const before=boot(old,snapshot(first));
first.close();
before.test.save();
const baseline=snapshot(before);
const upgraded=boot(next,baseline);
const after=snapshot(upgraded);
const expected=JSON.parse(baseline.ds_convs);
expected[0].mode='story';
assert.deepEqual(JSON.parse(after.ds_convs),expected);
for(const k in baseline) if(k!=='ds_convs')assert.equal(after[k],baseline[k],k);
const restart=boot(next,after);
assert.deepEqual(snapshot(restart),after,'Second launch should be idempotent');
restart.close();
for(const random of [0.2,0.8]){
  for(let i=0;i<3;i++){
    const original=before.test.convs()[i],current=upgraded.test.convs()[i];
    if(i===0)original.mode='story'; // intended conversion
    for(const id of current.chars.filter(c=>c.id===11||c.isTrans).map(c=>c.id)){
      const messages=(w,cv)=>{
        w.Math.random=()=>random;
        return copy(w.test.buildMessages(cv.chars.find(c=>c.id===id),cv));
      };
      const prompt=messages(upgraded,current);
      assert.deepEqual(prompt,messages(before,original));
      assert.ok(!JSON.stringify(prompt).includes('私有的作者总结'));
      assert.ok(!JSON.stringify(prompt).includes('他人私密内容'));
    }
    assert.deepEqual(copy(upgraded.test.replyTargets(current,'@平安')),copy(before.test.replyTargets(original,'@平安')));
    assert.deepEqual(copy(upgraded.test.memoryCtxFor({id:11},current)),copy(before.test.memoryCtxFor({id:11},original)));
  }
}
before.close();
upgraded.test.restoreTrash(600);
const restored=upgraded.test.convs().at(-1);
assert.equal(restored.mode,'story');
assert.equal(restored.worldMem,'初见');
assert.equal(restored.maxReplyLen,88);
assert.equal(restored.chars.filter(c=>c.isTrans).length,1);
upgraded.close();

const big=conversation(130,'chat');
big.history[2].images[0].url=image;
const heavy=boot(next,encode({ds_convs:[big]}));
assert.ok(JSON.parse(heavy.localStorage.ds_convs)[0].history[2].images[0].url===image);
heavy.close();
const empty=boot(next,{ds_convs:'[]',ds_chars:'[{"name":"older"}]'});
assert.equal(empty.localStorage.ds_convs,'[]');
empty.close();
const invalid=boot(next,{ds_convs:'[broken',ds_cards:'{unfinished'});
invalid.test.save();
assert.equal(invalid.localStorage.ds_convs,'[broken');
assert.equal(invalid.localStorage.ds_cards,'{unfinished');
invalid.close();

(async()=>{
  // Start with 0.5.1 storage, without calling its broken export. Reopen twice
  // and hand the exact data sent to the native save dialog to a fresh reader.
  const original=boot(old,{...seed,ds_convs:JSON.stringify([big,conversation(300,'dm')])},{});
  original.test.save();
  const previous=snapshot(original);
  original.close();
  const update=boot(next,previous,{});
  const stored=snapshot(update);
  update.close();
  const carried=JSON.parse(previous.ds_convs);
  carried[0].mode='story';
  // 0.5.1 assigns this default to a new transition on its second launch.
  carried[0].chars.find(c=>c.isTrans).lastMemAt ??= 0;
  assert.deepEqual(JSON.parse(stored.ds_convs),carried);
  for(const k of Object.keys(previous)) if(k!=='ds_convs') assert.equal(stored[k],previous[k],k);
  let saved;
  const android=boot(next,stored,{FileExport:{save:async file=>{
    saved=file;
    return {saved:true,name:'改名.json'};
  }}});
  assert.deepEqual(snapshot(android),stored);
  for(const selector of ['.conv-item[data-id="130"]','#btnGroupSettings','#gsTabs [data-tab=transfer]','#gsExport']){
    android.document.querySelector(selector).click();
  }
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(saved.name,'梦语-记忆-旧档 130.json');
  assert.ok(android.document.getElementById('gsTransferMsg').textContent.includes('改名.json'));
  assert.deepEqual(snapshot(android),stored);
  android.close();
  delete carried[0].apiKey;
  assert.deepEqual(JSON.parse(saved.data).conv,carried[0]);
  const fresh=boot(next,{ds_convs:'[]'},{});
  fresh.test.importBackup(new fresh.File([saved.data],'改名.json',{type:'application/json'}));
  for(let i=0;i<100 && !fresh.test.convs().length;i++)await new Promise(r=>setTimeout(r,10));
  const recovered=copy(fresh.test.convs()[0]);
  for(const key of ['name','history','worldMem','summary','chars','worldKeywords','custom']) assert.deepEqual(recovered[key],carried[0][key],key);
  assert.equal(recovered.apiKey,'');
  fresh.close();
  console.log('PASS Android page: 0.5.1 storage -> update -> restart -> native save request -> fresh import');

  const win=boot(next,{ds_convs:'[]'});
  const backup=conversation(700,'chat');
  delete backup.apiKey;
  win.test.importBackup(new win.File([JSON.stringify({__mengyu_backup__:true,version:1,conv:backup})],'test.json'));
  for(let i=0;i<100 && !win.test.convs().length;i++)await new Promise(r=>setTimeout(r,10));
  const imported=win.test.convs()[0];
  assert.equal(imported.mode,'story');
  assert.equal(imported.apiKey,'');
  assert.deepEqual(copy(imported.history),backup.history);
  assert.equal(imported.chars.filter(c=>c.isTrans).length,1);
  win.close();
  console.log('PASS 0.5.1 -> current: CSS, saves, idempotence, prompts, restore, large images, empty and malformed stores, import');
})().catch(e=>{console.error(e);process.exitCode=1;});
