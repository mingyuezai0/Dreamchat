// Run via Node. Use two separate Electron processes with one disposable profile.
// No installed profile is touched, even when the test crashes.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
if(!process.versions.electron){
  const {spawnSync}=require('node:child_process');
  const exe=require('../electron/node_modules/electron');
  const work=path.join(root,'.work');
  fs.mkdirSync(work,{recursive:true});
  const profile=fs.mkdtempSync(path.join(work,'qa-profile-'));
  const old=path.resolve(process.argv[2]||path.join(work,'old.html'));
  const current=path.resolve(process.argv[3]||path.join(root,'index.html'));
  for(const [step,file] of [['legacy',old],['upgrade',current],['restart',current]]){
    const result=spawnSync(exe,['--user-data-dir='+profile,__filename,step,file,profile],
      {cwd:root,stdio:'inherit',timeout:45000,windowsHide:true});
    if(result.error)throw result.error;
    assert.equal(result.status,0,step);
  }
  console.log('Electron upgrade + restart passed');
} else {
  const {app,BrowserWindow,session}=require('electron');
  const [step,file,profile]=process.argv.slice(-3);
  assert.ok(path.basename(profile).startsWith('qa-profile-') && path.dirname(profile)===path.join(root,'.work'));
  app.setPath('userData',profile);
  app.setPath('sessionData',profile);
  app.disableHardwareAcceleration();
  app.whenReady().then(async()=>{
    const win=new BrowserWindow({show:false,width:1280,height:820,useContentSize:true,
      webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}});
    const js=code=>win.webContents.executeJavaScript(code);
    const errors=[];
    win.webContents.on('console-message',(event)=>{if(event.level==='error') errors.push(event.message);});
    session.defaultSession.webRequest.onBeforeRequest({urls:['https://*/*','http://*/*']},(_,cb)=>cb({cancel:true}));
    await win.loadFile(file);
    const version=await js("document.querySelector('#aboutVer').textContent");
    if(step==='legacy')assert.match(version,/^v0\.5\.[12]$/);
    else assert.equal(version,'v'+require('../electron/package.json').version);
    if(step==='legacy'){
      await js('('+function(){
        const original=JSON.parse(localStorage.ds_convs)[0];
        if(document.querySelector('#aboutVer').textContent==='v0.5.1')original.mode='chat';
        if(!original.chars.some(c=>!c.isTrans))original.chars.push({id:70,name:'小智',present:true,persona:'旧角色'});
        original.name='星河车站';
        original.chars.find(c=>!c.isTrans).memory='下次在车站见。';
        original.worldMem='等待末班车';
        original.history=[{id:300,role:'user',speakerId:'user',speaker:'我',text:'我们到了。',status:'done'},
          {id:301,role:'ai',speakerId:original.chars.find(c=>!c.isTrans).id,speaker:'小智',text:'旁白：远处传来汽笛声。\n神态：小智抬头。\n“车来了。”',status:'done'}];
        localStorage.ds_convs=JSON.stringify([original]);
        localStorage.ds_settings=JSON.stringify({apiKey:'test-local',motion:'off',theme:'default'});
        localStorage.ds_board=JSON.stringify([{id:8,text:'旧版便签'}]);
        localStorage.ds_worlds=JSON.stringify([{id:7,name:'星球',world:'山川'}]);
        localStorage.ds_cards=JSON.stringify([{id:10,name:'访客',persona:'旅行者'}]);
        localStorage.ds_trash=JSON.stringify([{id:501,kind:'world',name:'旧世界',at:5,data:{world:'地图'}}]);
      }.toString()+')()');
      await win.loadFile(file);
    } else {
      const result=await js('('+function(){
        const cv=JSON.parse(localStorage.ds_convs)[0];
        return [cv.name,cv.mode,cv.history.length,cv.worldMem,cv.chars.find(c=>!c.isTrans).memory,
          JSON.parse(localStorage.ds_settings).apiKey,JSON.parse(localStorage.ds_board)[0].text,
          JSON.parse(localStorage.ds_worlds)[0].world,JSON.parse(localStorage.ds_cards)[0].name,
          JSON.parse(localStorage.ds_trash)[0].data.world,document.querySelector('#msgList .story-q')?.textContent];
      }.toString()+')()');
      assert.deepEqual(result,['星河车站','story',2,'等待末班车','下次在车站见。','test-local','旧版便签','山川','访客','地图','“车来了。”']);
      if(step==='upgrade'){
        await js("document.querySelector('#btnNewConv').click()");
        assert.deepEqual(await js("Array.from(document.querySelectorAll('#newConvMenu .menu-item'),b=>b.textContent)"),
          ['新建聊天','新建私聊','新建群聊','续写剧情','导入记忆']);
        await new Promise(r=>setTimeout(r,250));
        fs.writeFileSync(path.join(root,'.work','desktop.png'),(await win.webContents.capturePage()).toPNG());
        win.setContentSize(390,844);
        await new Promise(r=>setTimeout(r,300));
        if(await js("document.getElementById('newConvMenu').classList.contains('hidden')"))await js("document.querySelector('#btnNewConv').click()");
        await new Promise(r=>setTimeout(r,200));
        fs.writeFileSync(path.join(root,'.work','mobile.png'),(await win.webContents.capturePage()).toPNG());
        await js("document.querySelector('#newConvMenu [data-act=story]').click()");
        const cv=await js('JSON.parse(localStorage.ds_convs).at(-1)');
        assert.equal(cv.mode,'story');
        assert.equal(cv.maxReplyLen,150);
        assert.equal(cv.name,'群聊 2');
        assert.deepEqual(cv.chars,[]);
      } else {
        assert.deepEqual(await js('JSON.parse(localStorage.ds_convs).at(-1).chars'),[]);
        const shot=async name=>{
          win.webContents.invalidate();
          await win.webContents.capturePage();
          await new Promise(r=>setTimeout(r,300));
          fs.writeFileSync(path.join(root,'.work',name+'.png'),(await win.webContents.capturePage()).toPNG());
        };
        const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()');
        const backgrounds={default:'rgb(255, 255, 255)',dark:'rgb(35, 40, 51)',scroll:'rgb(251, 243, 225)'};
        for(const [theme,color] of Object.entries(backgrounds)){
          win.setContentSize(theme==='default'?1280:390,820);
          await new Promise(r=>setTimeout(r,180));
          await click('#btnSettings');
          await click('#stTabs [data-tab=ui]');
          await click('#stThemeOpts [data-theme='+theme+']');
          await click('#stTabs [data-tab=model]');
          await shot('settings-'+theme);
          assert.deepEqual(await js("['stKey','stBaseUrl','stModelText','stCtxLen'].map(k=>getComputedStyle(document.getElementById(k)).backgroundColor)"),Array(4).fill(color));
          await click('#stSave');
          await click('#btnTavern');
          await js("document.getElementById('toast').style.display='none'");
          await click('#btnMeetCard');
          await shot('meet-'+theme);
          assert.equal(await js("getComputedStyle(document.getElementById('mcName')).backgroundColor"),color);
          await click('#meetCardCancel');
          await click('#btnMeetWorld');
          assert.equal(await js("getComputedStyle(document.getElementById('mwDesc')).backgroundColor"),color);
          await click('#meetWorldCancel');
          for(const kind of ['Card','World']){
            await click('#tavern'+kind+'Pick');
            assert.equal(await js("document.querySelectorAll('#innOptions button').length"),1);
            if(kind==='Card')await shot('picker-'+theme);
            await click('#innOptions button');
            assert.equal(await js("document.querySelector('#innPicker').classList.contains('hidden')"),true);
          }
          console.log('theme and tavern dialogs',theme,'OK');
        }
      }
    }
    assert.deepEqual(errors.filter(e=>!e.includes('favicon.svg')),[]);
    await session.defaultSession.flushStorageData();
    console.log(step,version,'OK');
    win.destroy();
    app.quit();
  }).catch(e=>{console.error(e);app.exit(1);});
}
