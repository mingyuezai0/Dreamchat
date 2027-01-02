/* test18.js — 梦语 v0.4.6 动态断言（jsdom：先 seed localStorage，再 eval 应用脚本） */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const { HTML_PATH, ROOT, readParts } = require('./resolve-index');
const parts = readParts();
const html = parts.html;
const APP_SCRIPT = parts.script;

let pass = 0, fail = 0;
function T(name, cond){ if(cond){ pass++; } else { fail++; console.log('  ✗ FAIL: '+name); } }

let streamQueue = [], jsonQueue = [], fetchLog = [];
function makeReader(chunks){ let i = 0; return { getReader(){ return { read(){ if(i < chunks.length){ return Promise.resolve({ value:Buffer.from(chunks[i++],'utf8'), done:false }); } return Promise.resolve({ value:undefined, done:true }); } }; } }; }

function settingsJson(){ return JSON.stringify({ apiKey:'test-key', model:'deepseek-v4-flash', thinking:false, theme:'default', apiBase:'https://api.deepseek.com/v1' }); }
function seedConv(extraChars, keywords){
  const now = Date.now();
  const chars = [{ id:11, name:'小智', avatar:{mode:'svg', value:''}, persona:'你是「小智」，一位好奇心旺盛的科学家。', present:true, memory:'', keywords:(keywords || [{ id:1, key:'杀父之仇', detail:'父亲被杀，誓要手刃仇人' }]), role:'minor', lastMemAt:0 }];
  if(extraChars) chars.push.apply(chars, extraChars);
  return { id:1001, mode:'chat', name:'测试群', chars:chars, history:[], selectedNext:[], randomOrder:false, world:'', player:'', apiKey:'', avatar:null, autoMemory:true,
    summary:'', summaryTs:0, autoSummary:0, maxReplyLen:0, relations:[], relationsTs:0, relationsAt:0,
    calDate:'2026-09-10', calAt:0, ctxLen:0, createdAt:now, lastActiveAt:now };
}

function boot(setupFn){
  streamQueue = []; jsonQueue = []; fetchLog = [];
  const dom = new JSDOM(html, {
    url:'https://localhost/',
    runScripts:'outside-only',
    pretendToBeVisual:true,
    beforeParse:function(w){
      w.fetch = function(url, opts){
        let body = {};
        try{ body = opts && opts.body ? JSON.parse(opts.body) : {}; }catch(e){}
        fetchLog.push({ url:String(url), body:body });
        if(body.stream){
          const chunks = streamQueue.length ? streamQueue.shift() : ['data: [DONE]\n\n'];
          return Promise.resolve({ ok:true, status:200, body:makeReader(chunks) });
        }
        const resp = jsonQueue.length ? jsonQueue.shift() : { choices:[{ message:{ content:'{}' } }] };
        return Promise.resolve({ ok:true, status:200, json:function(){ return Promise.resolve(resp); } });
      };
      w.IntersectionObserver = class { constructor(){} observe(){} unobserve(){} disconnect(){} };
      w.matchMedia = function(){ return { matches:false, addEventListener:function(){}, removeEventListener:function(){}, addListener:function(){}, removeListener:function(){} }; };
      w.URL.createObjectURL = function(){ return 'blob:mock'; };
      w.URL.revokeObjectURL = function(){};
      w.TextEncoder = TextEncoder;
      w.TextDecoder = TextDecoder;
    }
  });
  const w = dom.window;
  setupFn(w);
  w.eval(APP_SCRIPT);   // 应用脚本在 seed 之后运行
  return dom;
}
async function tick(n){ for(let i=0;i<(n||15);i++){ await new Promise(function(r){ setTimeout(r,0); }); } }
function $(d, s){ return d.querySelector(s); }
function getConv(w){ try{ return JSON.parse(w.localStorage.getItem('ds_convs'))[0]; }catch(e){ return null; } }
function allConvs(w){ try{ return JSON.parse(w.localStorage.getItem('ds_convs')) || []; }catch(e){ return []; } }
function realChars(cv){ return ((cv && cv.chars) || []).filter(function(c){ return !c.isTrans; }); }
function firstReal(cv){ return realChars(cv)[0]; }
function hasTrans(cv){ return ((cv && cv.chars) || []).some(function(c){ return !!c.isTrans; }); }
function getCards(w){ try{ return JSON.parse(w.localStorage.getItem('ds_cards')||'[]'); }catch(e){ return []; } }
function getWorlds(w){ try{ return JSON.parse(w.localStorage.getItem('ds_worlds')||'[]'); }catch(e){ return []; } }

/* ================= T1 Req1 编辑框保持原文大小 ================= */
async function t1(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [
      { id:101, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' },
      { id:102, speakerId:11, speaker:'小智', role:'assistant', text:'你好呀！\n今天想聊点什么？', time:now, status:'done' }
    ];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  const msg = $(d, '.msg[data-id="102"]');
  T('T1 消息 102 渲染', !!msg);
  if(!msg){ return; }
  const textEl = msg.querySelector('.text');
  Object.defineProperty(textEl, 'offsetHeight', { get:function(){ return 96; }, configurable:true });
  msg.querySelector('.msg-actions [data-act="edit"]').click();
  const ta = msg.querySelector('.edit-box');
  T('T1 编辑框出现', !!ta);
  T('T1 编辑框 minHeight = 原文高度', !!ta && ta.style.minHeight === '96px');
  T('T1 编辑框 value 为原文', !!ta && ta.value === '你好呀！\n今天想聊点什么？');
}

/* ================= T2 Req2 桌面操作栏紧凑 ================= */
async function t2(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [
      { id:101, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' },
      { id:102, speakerId:11, speaker:'小智', role:'assistant', text:'你好呀', time:now, status:'done' }
    ];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  const actions = $(d, '.msg[data-id="102"] .msg-actions');
  T('T2 操作栏无 space-between', !!actions && w.getComputedStyle(actions).justifyContent !== 'space-between');
  const count = $(d, '.msg[data-id="102"] .msg-side .msg-count');
  ['del','edit','copy','reset'].forEach(function(action){
    const button = actions.querySelector('[data-act="'+action+'"]');
    T('T2 图标操作 '+action, button && button.querySelector('svg') && button.getAttribute('aria-label') && !button.textContent);
  });
  T('T2 字数角标存在', !!count);
  T('T2 双侧字数都在头像栏', !!count && !!$(d, '.msg.user .msg-side .msg-count') && !actions.querySelector('.msg-count'));
  T('T2 字数 = 消息字数', !!count && count.textContent === '3字');
}

/* ================= T3 Req5 酒馆四能力 ================= */
async function t3(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_cards', '[]');
    w.localStorage.setItem('ds_worlds', '[]');
  });
  const w = dom.window, d = w.document;
  $(d, '#btnTavern').click();
  T('T3 酒馆面板打开', !$(d, '#tavernView').classList.contains('hidden'));
  T('T3 无库存时配套生成按钮禁用', $(d, '#btnDeriveWorld').disabled && $(d, '#btnDeriveCard').disabled);
  T('T3 无库存时下拉占位', $(d, '#tavernCardPick').value === '' && $(d, '#tavernWorldPick').value === '');

  // --- 只生成角色卡（经结识弹窗）---
  $(d, '#btnMeetCard').click();
  T('T3 结识角色卡先弹填写弹窗', !$(d, '#meetCardModal').classList.contains('hidden'));
  $(d, '#mcName').value = '小雅';
  $(d, '#mcGender').value = '女';
  $(d, '#mcPersona').value = '温柔而坚韧的剑客';
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    char:{ name:'路人甲', persona:'温柔而坚韧的剑客', keywords:[{ key:'杀父之仇', detail:'父亲被杀，誓要手刃仇人' }] }
  }) } }] });
  $(d, '#meetCardGo').click();
  await tick();
  let cards = getCards(w), worlds = getWorlds(w);
  T('T3 生成角色卡入库存', cards.length === 1 && cards[0].name === '小雅' && cards[0].persona.indexOf('剑客') >= 0);
  T('T3 弹窗填写的姓名沿用（覆盖 AI 起的名字）', cards[0].name === '小雅');
  T('T3 角色卡带关键词', cards[0].keywords.length === 1 && cards[0].keywords[0].key === '杀父之仇');
  T('T3 只生成角色卡不生成世界书', worlds.length === 0);
  T('T3 结识调用 AI', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('酒馆老板') >= 0; }));
  T('T3 提示词注入客人构想（姓名/性别/人设）', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[1].content).indexOf('客人想结识这样一位角色') >= 0 && String(m[1].content).indexOf('姓名「小雅」') >= 0 && String(m[1].content).indexOf('性别「女」') >= 0 && String(m[1].content).indexOf('大致人设「温柔而坚韧的剑客」') >= 0; }));
  T('T3 结果展示角色卡', !$(d, '#tavernResult').classList.contains('hidden') && $(d, '#tavernResult').textContent.indexOf('小雅') >= 0);
  T('T3 生成后配套世界书按钮解锁', !$(d, '#btnDeriveWorld').disabled);

  // --- 只生成世界书（经结识弹窗）---
  $(d, '#btnMeetWorld').click();
  T('T3 结识世界书先弹填写弹窗', !$(d, '#meetWorldModal').classList.contains('hidden'));
  $(d, '#mwName').value = '星海城';
  $(d, '#mwType').value = '奇幻';
  $(d, '#mwDesc').value = '漂浮在云海之上的城市，以机关术闻名。';
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    world:{ name:'某某世界', world:'漂浮在云海之上的城市，以机关术闻名。', keywords:[{ key:'云海', detail:'城市漂浮于云海' }] }
  }) } }] });
  $(d, '#meetWorldGo').click();
  await tick();
  cards = getCards(w); worlds = getWorlds(w);
  T('T3 生成世界书入库存', worlds.length === 1 && worlds[0].name === '星海城');
  T('T3 弹窗填写世界名沿用', worlds[0].name === '星海城');
  T('T3 世界书带关键词', worlds[0].keywords.length === 1 && worlds[0].keywords[0].key === '云海');
  T('T3 只生成世界书不再生成卡', cards.length === 1);
  T('T3 配套角色卡按钮解锁', !$(d, '#btnDeriveCard').disabled);

  // --- 已有角色卡 → 生成配套世界书 ---
  $(d, '#tavernCardPick').value = String(cards[0].id);
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    world:{ name:'小雅的世界', world:'剑客纵横的江湖。', keywords:[] }
  }) } }] });
  $(d, '#btnDeriveWorld').click();
  await tick();
  worlds = getWorlds(w);
  T('T3 从角色卡生成配套世界书', worlds.length === 2 && worlds[1].name === '小雅的世界');
  T('T3 配套生成提示词注入角色卡', fetchLog.some(function(f){ var m = f.body.messages; return m && JSON.stringify(m).indexOf('参考的已有角色卡') >= 0; }));

  // --- 已有世界书 → 生成配套角色卡 ---
  $(d, '#tavernWorldPick').value = String(getWorlds(w)[0].id);
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    char:{ name:'剑无名', persona:'沉默寡言的剑客', keywords:[{ key:'剑', detail:'以剑为生' }] }
  }) } }] });
  $(d, '#btnDeriveCard').click();
  await tick();
  cards = getCards(w);
  T('T3 从世界书生成配套角色卡', cards.length === 2 && cards[1].name === '剑无名');
  T('T3 配套生成提示词注入世界书', fetchLog.some(function(f){ var m = f.body.messages; return m && JSON.stringify(m).indexOf('参考的已有世界书') >= 0; }));
}

/* ================= T4 Req4 关键词详情随剧情更新 ================= */
async function t4(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.selectedNext = [11];   // 群聊要有人被选中 / 被 @ 才会调 API
    cv.history = [];
    for(var i=0;i<8;i++){ cv.history.push({ id:200+i, speakerId:'user', speaker:'我', role:'user', text:'第'+(i+1)+'条消息', time:now, status:'done' }); }
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好的"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'小智和主角一起踏上了复仇之路，最终手刃仇人。\n【关键词更新】\n杀父之仇：已复仇，放下了心结\n【世界观更新】\n复仇之后，世道骤变，宗门林立。' } }] });
  const input = $(d, '#input');
  input.value = '小智，我们出发吧';
  $(d, '#btnSend').click();
  await tick();
  const ch = firstReal(getConv(w));
  T('T4 角色记忆已更新', ch.memory.indexOf('复仇') >= 0);
  T('T4 记忆不含标记块', ch.memory.indexOf('【关键词更新】') === -1);
  T('T4 关键词详情已更新', ch.keywords[0].detail === '已复仇，放下了心结');
  T('T4 关键词 key 保持不变', ch.keywords[0].key === '杀父之仇');
  T('T4 世界观已随剧情更新', getConv(w).world === '复仇之后，世道骤变，宗门林立。');
}

/* ================= T5 Req3 关系图剧情推进自动重析 ================= */
async function t5(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv([{ id:12, name:'阿豪', avatar:{mode:'svg', value:''}, persona:'幽默开朗的运动达人。', present:true, memory:'', keywords:[], role:'minor', lastMemAt:0 }]);
    const now = Date.now();
    cv.history = [];
    for(var i=0;i<35;i++){ cv.history.push({ id:400+i, speakerId:(i%2===0 ? 'user' : (i%4===1 ? 11 : 12)), speaker:(i%2===0 ? '我' : (i%4===1 ? '小智' : '阿豪')), role:(i%2===0 ? 'user' : 'assistant'), text:'消息'+i, time:now, status:'done' }); }
    cv.relations = [{ a:'我', b:'小智', rel:'朋友' }];
    cv.relationsAt = 0;
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  jsonQueue.push({ choices:[{ message:{ content:'[{"a":"我","b":"小智","rel":"好友"},{"a":"小智","b":"阿豪","rel":"兄弟"}]' } }] });
  $(d, '#btnMore').click();
  $(d, '.fab-item[data-act="rel"]').click();
  await tick();
  T('T5 关系图自动重新分析', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('关系分析助手') >= 0; }));
  const cv = getConv(w);
  T('T5 关系更新为 AI 输出', cv.relations.length === 2 && cv.relations.some(function(e){ return e.rel === '好友'; }) && cv.relations.some(function(e){ return e.rel === '兄弟'; }));
  T('T5 relationsAt 已刷新', cv.relationsAt === 35);
}

/* ================= T6 回归：版本 / 顶部 / 更新日志 / 教程 ================= */
async function t6(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [
      { id:101, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' },
      { id:102, speakerId:11, speaker:'小智', role:'assistant', text:'你好呀', time:now, status:'done' }
    ];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  const APPVER = (APP_SCRIPT.match(/var APP_VERSION = '([\d.]+)'/) || [])[1];
  T('T6 关于面板版本 = APP_VERSION', $(d, '#aboutVer').textContent === 'v' + APPVER);
  $(d, '.conv-item').click();
  T('T6 顶部只显示成员数', $(d, '#headerSub').textContent === '成员 1');
  T('T6 顶部无「在场」', $(d, '#headerSub').textContent.indexOf('在场') === -1);
  $(d, '#btnAbout').click();
  const rows = d.querySelectorAll('#clList .cl-row');
  T('T6 更新日志第一行 = 当前版本', rows.length > 0 && rows[0].textContent.indexOf(APPVER) >= 0);
  ['0.5.2','0.5.1','0.5.0','0.4.9','0.4.8','0.4.7','0.4.6'].forEach(function(version, i){
    T('T6 更新日志第 ' + (i+2) + ' 行 v' + version, rows.length > i+1 && rows[i+1].textContent.includes(version));
  });
  rows[0].click();   // 0.5.3 含三种分类
  const cats = d.querySelectorAll('#logDetail .cl-cat');
  T('T6 更新日志按新增 / 修复 / 优化分组', cats.length === 3 && cats[0].textContent === '新增' && cats[1].textContent === '修复' && cats[2].textContent === '优化');
  T('T6 分类小标题不显示 # 号', d.querySelector('#logDetail').textContent.indexOf('#新增') === -1);
  $(d, '#btnBackLog').click();
  const note = JSON.stringify([{id:23, text:'我的旧便签 <保留原文>'}]);
  w.localStorage.ds_board = note;
  $(d, '#btnDocs').click();
  T('T6 文档取代黑板', !$(d, '#btnBoard') && !$(d, '#docsView').classList.contains('hidden'));
  T('T6 入门说明模型识别', $(d, '#docsArticle').textContent.includes('识别模型'));
  T('T6 右侧本页目录与标题匹配', d.querySelectorAll('#docsToc button').length === d.querySelectorAll('#docsArticle h2').length);
  $(d, '#docsArticle .next-page').click();
  T('T6 下一页打开模型与界面', $(d, '#docsArticle h1').textContent === '模型与界面');
  $(d, '#docsMenu').click();
  T('T6 手机目录展开', $(d, '#docsMenu').getAttribute('aria-expanded') === 'true');
  const pages = Array.from(d.querySelectorAll('#docsNav button'));
  pages.forEach(function(button){
    button.click();
    T('T6 文档页可打开 '+button.textContent,$(d, '#docsArticle h1').textContent === button.textContent && !!$(d,'#docsArticle h2'));
  });
  T('T6 原便签只读展示，内容未变', $(d, '#docsArticle').textContent.includes('我的旧便签 <保留原文>') && w.localStorage.ds_board === note);
  $(d, '#docsBack').click();
  T('T6 从文档返回会话', !$(d, '#convView').classList.contains('hidden'));
}

/* ================= T7 Req5 世界书导入弹窗 + 提取/模仿弹窗 ================= */
async function t7(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_worlds', '[]');
  });
  const w = dom.window, d = w.document;
  $(d, '#btnWorlds').click();
  T('T7 世界书页打开', !$(d, '#worldView').classList.contains('hidden'));
  T('T7 第二行按钮存在', !!$(d, '#btnExtractWorld') && !!$(d, '#btnMimicWorld'));
  $(d, '#btnImportWorld').click();
  T('T7 导入弹窗打开', !$(d, '#worldImportModal').classList.contains('hidden'));
  T('T7 导入两个选项', !!$(d, '#btnWorldImportText') && !!$(d, '#btnWorldImportJson'));
  $(d, '#btnWorldImportJson').click();
  T('T7 选 json 后弹窗关闭', $(d, '#worldImportModal').classList.contains('hidden'));
  $(d, '#btnExtractWorld').click();
  T('T7 提取弹窗打开', !$(d, '#worldAiModal').classList.contains('hidden'));
  T('T7 提取标题正确', $(d, '#worldAiTitle').textContent === '提取世界书');
  T('T7 提取无模仿要求框', $(d, '#worldAiReqBox').classList.contains('hidden'));
  $(d, '#btnWorldAiGo').click();
  await tick();
  const toastTxt = $(d, '#toast .toast-txt');
  T('T7 未选文件点开始有提示', !!toastTxt && toastTxt.textContent.indexOf('选择') >= 0);
  $(d, '#btnWorldAiCancel').click();
  T('T7 提取弹窗关闭', $(d, '#worldAiModal').classList.contains('hidden'));
  $(d, '#btnMimicWorld').click();
  T('T7 模仿弹窗打开', !$(d, '#worldAiModal').classList.contains('hidden'));
  T('T7 模仿标题正确', $(d, '#worldAiTitle').textContent === '模仿世界书');
  T('T7 模仿显示要求框', !$(d, '#worldAiReqBox').classList.contains('hidden'));
}

/* ================= T8 Req 续写剧情（主页「＋」→ 选模式 → 新建会话） ================= */
const CONT_JSON = {
  members:[
    { name:'萧尘', role:'main', persona:'家族被灭的少年天才，背负血仇，性格坚韧。', memory:'灭门之夜抱着父亲的断剑逃出，被苏沐救下。', keywords:[{ key:'血仇', detail:'家族被灭，誓要查明真相' }] },
    { name:'苏沐', role:'minor', persona:'玄医谷外门弟子，温柔而坚定，医术高超。', memory:'在灭门之夜救下重伤的萧尘，与他结伴同行。', keywords:[{ key:'救人', detail:'救下重伤的萧尘' }] }
  ],
  world:{ world:'玄天大陆，宗门林立，医修与剑修并立，修炼决定地位。', keywords:[{ key:'玄天', detail:'萧尘与苏沐所在的大陆' }] },
  player:'你叫林渊，是穿越而来、知道这个世界走向的旅人。',
  summary:'灭门之夜的复仇之路：萧尘被苏沐所救，二人结伴追查家族被灭的真相，林渊穿越而来知晓走向。',
  timeline:'灭门之夜萧尘逃走\n苏沐救下萧尘\n二人结伴踏上复仇之路'
};
const CONT_TEXT = '玄天大陆，灭门之夜。少年萧尘抱着父亲的断剑逃出生天，被医师苏沐救下。苏沐是玄医谷外门弟子，温柔而坚定。两人结伴踏上复仇之路，誓要查明家族被灭的真相。你叫林渊，是穿越而来、知道这个世界走向的旅人。';
function putContFile(d, w, text){
  const file = new w.File([text], 'story.txt', { type:'text/plain' });
  Object.defineProperty($(d, '#contFileInput'), 'files', { value:[file], configurable:true });
  $(d, '#contFileInput').dispatchEvent(new w.Event('change'));
}
async function t8(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_worlds', '[]');
  });
  const w = dom.window, d = w.document;

  // ---- 入口：主页「＋」→ 续写剧情 ----
  $(d, '#btnNewConv').click();
  T('T8 主页「＋」菜单里有续写剧情', !!d.querySelector('#newConvMenu [data-act="continue"]'));
  d.querySelector('#newConvMenu [data-act="continue"]').click();
  T('T8 续写剧情弹窗打开', !$(d, '#contModal').classList.contains('hidden'));
  T('T8 续写提供群聊和私聊', d.querySelectorAll('input[name="contMode"]').length === 2);
  T('T8 默认选群聊', d.querySelector('input[name="contMode"]:checked').value === 'story');
  T('T8 三个精炼度输入默认值', $(d, '#contCharLen').value === '200' && $(d, '#contWorldLen').value === '300' && $(d, '#contPlayerLen').value === '150');
  T('T8 总结精炼度默认 200', $(d, '#contSummaryLen').value === '200');
  T('T8 人称单选默认第一人称', d.querySelector('input[name="contPer"]:checked').value === 'first');

  $(d, '#btnContGo').click();
  await tick();
  T('T8 未选文件点开始有提示', $(d, '#toast .toast-txt').textContent.indexOf('选择') >= 0);

  putContFile(d, w, CONT_TEXT);
  await tick();
  T('T8 文件名与字数已显示', $(d, '#contFile').textContent.indexOf('story.txt') >= 0);

  const before = allConvs(w).length;
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify(CONT_JSON) } }] });
  $(d, '#btnContGo').click();
  await tick(30);

  const all = allConvs(w);
  T('T8 新建了一个会话（不是在原来的会话上改）', all.length === before + 1);
  const cv = all[all.length - 1];
  T('T8 新会话是群聊', cv.mode === 'story');
  T('T8 新会话成员 2 位 + 转场角色', realChars(cv).length === 2 && hasTrans(cv));
  T('T8 成员角色分级生效', firstReal(cv).name === '萧尘' && firstReal(cv).role === 'main' && realChars(cv)[1].role === 'minor');
  T('T8 成员人设/记忆/关键词写入', firstReal(cv).persona.indexOf('血仇') >= 0 && firstReal(cv).memory.indexOf('灭门') >= 0 && firstReal(cv).keywords[0].key === '血仇');
  T('T8 世界观与关键词写入', cv.world.indexOf('玄天大陆') >= 0 && cv.worldKeywords.length === 1 && cv.worldKeywords[0].key === '玄天');
  T('T8 玩家设定写入', cv.player.indexOf('林渊') >= 0);
  T('T8 剧情总结写入 cv.summary', cv.summary.indexOf('灭门之夜') >= 0 && cv.summary.indexOf('复仇之路') >= 0);
  T('T8 剧情时间线写入 cv.worldMem', cv.worldMem.indexOf('灭门之夜萧尘逃走') >= 0 && cv.worldMem.indexOf('二人结伴踏上复仇之路') >= 0);
  T('T8 时间线按原文顺序保留（不重排）', cv.worldMem.split('\n')[0] === '灭门之夜萧尘逃走' && cv.worldMem.split('\n')[2] === '二人结伴踏上复仇之路');
  T('T8 时间线节流计数归零', cv.worldMemAt === 0);
  T('T8 旧成员 id 不再残留', firstReal(cv).id !== 11);
  T('T8 生成完弹窗自动关闭', $(d, '#contModal').classList.contains('hidden'));
  T('T8 成功后 toast', $(d, '#toast .toast-txt').textContent.indexOf('续写剧情生成成功') >= 0);

  const contCall = fetchLog.filter(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('续写剧情助手') >= 0; });
  T('T8 续写调用 AI 且带精炼度', contCall.length === 1 && JSON.stringify(contCall[0].body.messages).indexOf('至少 200 字') >= 0);
  T('T8 续写提示词含第一人称视角', JSON.stringify(contCall[0].body.messages).indexOf('第一人称') >= 0 && JSON.stringify(contCall[0].body.messages).indexOf('主角由玩家扮演') >= 0);
  T('T8 续写提示词含时间线规格（6-20 条·旁观者视角）', JSON.stringify(contCall[0].body.messages).indexOf('5. 剧情时间线') >= 0 && JSON.stringify(contCall[0].body.messages).indexOf('6-20 条') >= 0);
  T('T8 续写提示词要求记忆按时间顺序且只记亲身经历', JSON.stringify(contCall[0].body.messages).indexOf('越早发生的写在越前面') >= 0 && JSON.stringify(contCall[0].body.messages).indexOf('并不知情的事不要写进 TA 的记忆') >= 0);

  // ---- 私聊模式：只留主角一位（没有「转场」） ----
  $(d, '#btnNewConv').click();
  d.querySelector('#newConvMenu [data-act="continue"]').click();
  const dmRadio = d.querySelector('input[name="contMode"][value="dm"]');
  dmRadio.checked = true;
  putContFile(d, w, CONT_TEXT);
  await tick();
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify(CONT_JSON) } }] });
  $(d, '#btnContGo').click();
  await tick(30);
  const all2 = allConvs(w);
  const dmCv = all2[all2.length - 1];
  T('T8 私聊模式新建的是私聊', dmCv.mode === 'dm');
  T('T8 私聊只取主角一位', dmCv.chars.length === 1 && dmCv.chars[0].name === '萧尘' && !dmCv.chars[0].isTrans);
  T('T8 私聊没有「转场」角色', !hasTrans(dmCv));

  // 提取/模仿精炼度（世界书面板）
  $(d, '#btnWorlds').click();
  $(d, '#btnExtractWorld').click();
  T('T8 提取弹窗内精炼度输入存在', !!$(d, '#worldAiLen') && $(d, '#worldAiLen').value === '200');
  $(d, '#btnWorldAiCancel').click();
}

/* ================= T9 续写剧情第三人称 + 角色卡提取/模仿 ================= */
async function t9(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_cards', '[]');
  });
  const w = dom.window, d = w.document;

  // --- 第三人称续写（主页「＋」→ 续写剧情） ---
  $(d, '#btnNewConv').click();
  d.querySelector('#newConvMenu [data-act="continue"]').click();
  const third = d.querySelector('input[name="contPer"][value="third"]');
  T('T9 第三人称单选可切换', !!third && !third.checked);
  third.checked = true;
  const file = new w.File(['天启大陆，主角叶秋本是城西杂役，因一枚神秘玉佩觉醒血脉，踏上修仙之路。叶秋为人正直，重情重义。'], 'story2.txt', { type:'text/plain' });
  Object.defineProperty($(d, '#contFileInput'), 'files', { value:[file], configurable:true });
  $(d, '#contFileInput').dispatchEvent(new w.Event('change'));
  await tick();
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    members:[
      { name:'叶秋', role:'main', persona:'因玉佩觉醒血脉的杂役少年，正直重情，踏上修仙之路。', memory:'本是城西杂役，获神秘玉佩后觉醒血脉。', keywords:[{ key:'玉佩', detail:'觉醒血脉的神秘物件' }] },
      { name:'师尊', role:'minor', persona:'云霞宗长老，严厉而护短。', memory:'收下叶秋为徒，指导他修炼。', keywords:[{ key:'收徒', detail:'收叶秋为亲传弟子' }] }
    ],
    world:{ world:'天启大陆，修仙世界，宗门林立。', keywords:[{ key:'修仙', detail:'天启大陆的力量体系' }] },
    player:'',
    summary:'叶秋从杂役因玉佩觉醒血脉，拜入云霞宗成为亲传弟子，逐步踏上修仙之路。'
  }) } }] });
  $(d, '#btnContGo').click();
  await tick();
  const cv3 = allConvs(w).pop();
  T('T9 第三人称主角作为 AI 成员生成', cv3.chars.some(function(c){ return c.name === '叶秋'; }));
  T('T9 第三人称玩家设定留空', cv3.player === '');
  T('T9 第三人称总结仍写入', cv3.summary.indexOf('叶秋') >= 0 && cv3.summary.indexOf('修仙') >= 0);
  T('T9 第三人称提示词注入', fetchLog.some(function(f){ var m = f.body.messages; return m && JSON.stringify(m).indexOf('主角作为 AI 成员生成') >= 0; }));

  // --- 角色卡提取：无该角色 ---
  $(d, '#btnCards').click();
  T('T9 角色卡页打开', !$(d, '#cardView').classList.contains('hidden'));
  $(d, '#btnExtractCard').click();
  T('T9 提取弹窗打开', !$(d, '#cardAiModal').classList.contains('hidden'));
  T('T9 提取标题正确', $(d, '#cardAiTitle').textContent === '提取角色');
  T('T9 角色名/精炼度输入存在', !!$(d, '#cardAiName') && $(d, '#cardAiLen').value === '200');
  const file2 = new w.File(['凤鸣山上，李青云一剑斩落千军，成为天下第一剑客。'], 'novel.txt', { type:'text/plain' });
  Object.defineProperty($(d, '#cardAiFileInput'), 'files', { value:[file2], configurable:true });
  $(d, '#cardAiFileInput').dispatchEvent(new w.Event('change'));
  await tick();
  T('T9 文件名已显示', $(d, '#cardAiFile').textContent.indexOf('novel.txt') >= 0);
  $(d, '#cardAiName').value = '张三丰';
  jsonQueue.push({ choices:[{ message:{ content:'{"found":false}' } }] });
  $(d, '#btnCardAiGo').click();
  await tick();
  const toast1 = $(d, '#toast .toast-txt');
  T('T9 无该角色提示', !!toast1 && toast1.textContent.indexOf('该文本没有该角色') >= 0);
  T('T9 未入库任何角色卡', getCards(w).length === 0);

  // --- 角色卡提取：有该角色 ---
  $(d, '#cardAiName').value = '李青云';
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    found:true, name:'李青云', persona:'凤鸣山剑客，一剑斩落千军，天下第一剑。', keywords:[{ key:'剑道', detail:'天下第一剑客' }]
  }) } }] });
  $(d, '#btnCardAiGo').click();
  await tick();
  const cards = getCards(w);
  T('T9 提取角色卡入库', cards.length === 1 && cards[0].name === '李青云');
  T('T9 角色卡含人设', cards[0].persona.indexOf('天下第一剑') >= 0);
  T('T9 角色卡含关键词', cards[0].keywords.length === 1 && cards[0].keywords[0].key === '剑道');
  T('T9 提取成功 toast', $(d, '#toast .toast-txt').textContent.indexOf('提取成功') >= 0);
  T('T9 提取弹窗关闭', $(d, '#cardAiModal').classList.contains('hidden'));
  T('T9 卡片渲染到网格', $(d, '#cardGrid').textContent.indexOf('李青云') >= 0);

  // --- 模仿 ---
  $(d, '#btnMimicCard').click();
  T('T9 模仿标题正确', $(d, '#cardAiTitle').textContent === '模仿角色');
  const file3 = new w.File(['凤鸣山上，李青云一剑斩落千军，成为天下第一剑客。'], 'novel.txt', { type:'text/plain' });
  Object.defineProperty($(d, '#cardAiFileInput'), 'files', { value:[file3], configurable:true });
  $(d, '#cardAiFileInput').dispatchEvent(new w.Event('change'));
  await tick();
  $(d, '#cardAiName').value = '李青云';
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    found:true, name:'楚惊鸿', persona:'名门剑客，剑意惊鸿，潇洒不羁。', keywords:[{ key:'剑意', detail:'剑出惊鸿' }]
  }) } }] });
  $(d, '#btnCardAiGo').click();
  await tick();
  const cards2 = getCards(w);
  T('T9 模仿原创角色卡入库', cards2.length === 2 && cards2[1].name === '楚惊鸿');
  T('T9 模仿卡关键词', cards2[1].keywords[0].key === '剑意');
}

/* ================= T10 v0.3.8 私聊模式 + 下轮对话展开 + 私聊设置智能体 ================= */
async function t10(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    // 不 seed ds_convs → 新用户自带默认群聊
  });
  const w = dom.window, d = w.document;
  const convs0 = JSON.parse(w.localStorage.getItem('ds_convs'));
  T('T10 新用户自带默认群聊', Array.isArray(convs0) && convs0.length >= 1 && convs0[0].mode === 'story' && convs0[0].chars.length===0);

  // --- 主页＋菜单改名 ---
  $(d, '#btnNewConv').click();
  const menu = $(d, '#newConvMenu');
  T('T10 ＋菜单打开', !menu.classList.contains('hidden'));
  const labels = [].map.call(menu.querySelectorAll('.menu-item'), function(b){ return b.textContent.trim(); });
  T('T10 菜单含新建私聊和群聊，不重复提供故事', labels.indexOf('新建群聊') >= 0 && labels.indexOf('新建私聊') >= 0 && labels.indexOf('新建故事') < 0);

  // --- 新建私聊 ---
  menu.querySelector('[data-act="dm"]').click();
  const dmCv = JSON.parse(w.localStorage.getItem('ds_convs')).find(function(c){ return c.mode === 'dm'; });
  T('T10 私聊会话已创建', !!dmCv && dmCv.chars.length === 0);
  T('T10 私聊无下轮选择', Array.isArray(dmCv.selectedNext) && dmCv.selectedNext.length === 0);
  T('T10 body.dm 已切换', d.body.classList.contains('dm'));
  T('T10 私聊隐藏人物但保留工具',w.getComputedStyle($(d,'#btnChipExpand')).display === 'none' && w.getComputedStyle($(d,'#fabWrap')).display !== 'none');
  T('T10 headerSub 空白会话提示', $(d, '#headerSub').textContent === '未设置智能体');
  T('T10 私聊设置为带名称的图标', $(d, '#btnGroupSettings').getAttribute('aria-label') === '私聊设置' && !!$(d,'#btnGroupSettings svg') && !$(d,'#btnGroupSettings').textContent);
  T('T10 FAB 关系隐藏、附件显示', $(d, '#fabMenu [data-act="rel"]').style.display === 'none' && $(d, '#fabMenu [data-act="attach"]').style.display !== 'none');
  T('T10 私聊提示文字不含多人回复', $(d, '#inputHint').textContent.indexOf('多人回复') === -1);

  // --- 私聊设置：智能体页签（隐藏 AI成员 / 续写剧情）---
  $(d, '#btnGroupSettings').click();
  T('T10 设置弹窗打开', !$(d, '#groupSettingsModal').classList.contains('hidden'));
  const tAgent = $(d, '#gsTabs [data-tab="agent"]');
  T('T10 智能体页签可见', !!tAgent && tAgent.style.display !== 'none');
  T('T10 AI成员页签隐藏', $(d, '#gsTabs [data-tab="members"]').style.display === 'none');
  T('T10 群设置里已无续写剧情页签', !$(d, '#gsTabs [data-tab="continue"]'));
  T('T10 智能体表单填充完整', $(d, '#dmName').value === '' && $(d, '#dmPersona').value==='' && !!$(d, '#dmMemory') && !!$(d, '#dmKeywords') && !!$(d, '#dmKwAdd') && !!$(d, '#dmAutoMem') && !!$(d, '#dmAvPreview'));
  T('T10 智能体页签默认选中', !$(d, '.gs-pane[data-pane="agent"]').classList.contains('hidden'));
  $(d,'#dmName').value='雨晴';
  $(d,'#dmPersona').value='车站售票员';
  $(d,'#gsSave').click();
  const manual=allConvs(w).find(c=>c.mode==='dm');
  T('T10 保存后才创建唯一私聊角色',manual.chars.length===1 && manual.chars[0].persona==='车站售票员' && $(d,'#headerSub').textContent==='雨晴');

  // --- 私聊发消息：AI 用一对一系统提示词回复 ---
  streamQueue.push(['data: {"choices":[{"delta":{"content":"你好！我是"},"index":0}]}\n\ndata: {"choices":[{"delta":{"content":"你的私聊AI"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'对话没有新记忆。' } }] });
  $(d, '#input').value = '你好呀';
  $(d, '#btnSend').click();
  await tick();
  T('T10 私聊调用 AI 且系统提示一对一', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('一对一私聊') >= 0 && String(m[0].content).indexOf('群里的 AI 人物') === -1; }));

  // --- 切回群聊：下轮对话展开按钮 ---
  $(d, '#btnNewConv').click();
  $(d, '#newConvMenu [data-act="story"]').click();
  T('T10 新群聊无角色', allConvs(w).at(-1).chars.length===0);
  $(d,'#btnGroupSettings').click();
  $(d,'#gsAddChar').click();
  T('T10 新增角色没有预填', !$(d,'#emName').value && !$(d,'#emPersona').value);
  $(d,'#emCancel').click();
  T('T10 取消不留下空角色',allConvs(w).at(-1).chars.length===0);
  $(d,'#gsAddChar').click();
  $(d,'#emName').value='旅客';
  $(d,'#emSave').click();
  $(d,'#gsSave').click();
  const freshGroup=allConvs(w).at(-1);
  T('T10 手动添加后保留转场工具',hasTrans(freshGroup) && realChars(freshGroup).length===1 && firstReal(freshGroup).name==='旅客');
  T('T10 新建群聊后 body.dm 移除', !d.body.classList.contains('dm'));
  T('T10 群聊 chip-row 显示', w.getComputedStyle($(d, '.chip-row')).display !== 'none');
  const exp = $(d, '#chipExpandBox');
  T('T10 展开面板初始隐藏', exp.classList.contains('hidden'));
  $(d, '#btnChipExpand').click();
  const exRows = exp.querySelectorAll('.chip-ex-row');
  T('T10 展开面板打开且有角色行', !exp.classList.contains('hidden') && exRows.length > 0);
  const ranks = [].map.call(exRows, function(r){
    var cls = r.querySelector('.char-role').className;
    return cls.indexOf('char-role-main') >= 0 ? 0 : (cls.indexOf('char-role-minor') >= 0 ? 1 : 2);
  });
  var sortedOk = true;
  for(var _i=1;_i<ranks.length;_i++){ if(ranks[_i] < ranks[_i-1]) sortedOk = false; }
  T('T10 展开角色按重要程度排序', sortedOk);
  $(d, '#btnChipExpand').click();
  T('T10 再点关闭展开面板', exp.classList.contains('hidden'));
  T('T10 群聊 FAB 关系显示、附件隐藏', $(d, '#fabMenu [data-act="rel"]').style.display !== 'none' && $(d, '#fabMenu [data-act="attach"]').style.display === 'none');
  T('T10 群聊提示文字含多人回复', $(d, '#inputHint').textContent.indexOf('多人回复') >= 0);
}

/* ================= T11 v0.3.9 字数下限 + 私聊附件无上限 ================= */
async function t11(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();

  // --- 字数下限弹窗 ---
  $(d, '#btnMore').click();
  $(d, '.fab-item[data-act="len"]').click();
  T('T11 字数弹窗打开', !$(d, '#lenModal').classList.contains('hidden'));
  T('T11 下限当前值显示（默认 5）', $(d, '#lenMinCur').textContent.indexOf('不少于 5 字') >= 0);
  const minBtns = [].map.call($(d, '#lenMinGrid').children, function(b){ return b.textContent; });
  T('T11 下限六档+自定义', minBtns.indexOf('5 字') >= 0 && minBtns.indexOf('30 字') >= 0 && minBtns.indexOf('50 字') >= 0 && minBtns.indexOf('100 字') >= 0 && minBtns.indexOf('150 字') >= 0 && minBtns.indexOf('200 字') >= 0 && minBtns.indexOf('自定义') >= 0);
  T('T11 默认下限 5 高亮', $(d, '#lenMinGrid').children[0].classList.contains('on'));

  // --- 设置下限 100 ---
  [].forEach.call($(d, '#lenMinGrid').children, function(b){ if(b.textContent === '100 字') b.click(); });
  T('T11 设下限 100 后保存', getConv(w).minReplyLen === 100);
  T('T11 设下限后弹窗关闭', $(d, '#lenModal').classList.contains('hidden'));

  // --- 上限小于下限被拦截 ---
  $(d, '#btnMore').click();
  $(d, '.fab-item[data-act="len"]').click();
  [].forEach.call($(d, '#lenGrid').children, function(b){ if(b.textContent === '50 字') b.click(); });
  T('T11 上限<下限被拦截', getConv(w).maxReplyLen === 0 && $(d, '#toast .toast-txt').textContent.indexOf('字数上限不能小于字数下限') >= 0);
  $(d, '#lenCancel').click();

  // --- 发送消息：系统提示含不少于 100 字 ---
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好的，我来说够一百字。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'无新记忆。' } }] });
  $(d, '#input').value = '小智，请说够一百字';
  $(d, '#btnSend').click();
  await tick();
  T('T11 群聊系统提示含字数下限', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('不少于 100 字') >= 0; }));

  // --- 私聊附件：超过 3 万字不截断 ---
  $(d, '#btnNewConv').click();
  $(d, '#newConvMenu [data-act="dm"]').click();
  $(d,'#btnGroupSettings').click(); $(d,'#dmName').value='旅客'; $(d,'#gsSave').click();
  T('T11 新建私聊 body.dm', d.body.classList.contains('dm'));
  const big = new Array(40001).join('字');  // 40000 字
  const f = new w.File([big], 'long.txt', { type:'text/plain' });
  Object.defineProperty($(d, '#attachFile'), 'files', { value:[f], configurable:true });
  $(d, '#attachFile').dispatchEvent(new w.Event('change'));
  await tick();
  T('T11 附件显示 40000 字（无截断）', $(d, '#attachName').textContent.indexOf('40000 字') >= 0);
  streamQueue.push(['data: {"choices":[{"delta":{"content":"读完了。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'无新记忆。' } }] });
  $(d, '#input').value = '读一下附件';
  $(d, '#btnSend').click();
  await tick();
  T('T11 附件全量注入上下文（>3 万字）', fetchLog.some(function(f){
    var ms = f.body.messages; if(!ms) return false;
    return ms.some(function(mm){ var c = String(mm.content); return c.indexOf('【附件「long.txt」') >= 0 && c.length > 30000; });
  }));
}

/* ================= T12 v0.4.0 破甲/提示 ================= */
async function t12(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();

  // --- 破甲/提示页签 ---
  $(d, '#btnGroupSettings').click();
  const breakTab = $(d, '#gsTabs button[data-tab="break"]');
  T('T12 破甲/提示页签存在且可见', !!breakTab && breakTab.style.display !== 'none');
  $(d, '#gsTabs button[data-tab="break"]').click();
  T('T12 破甲 pane 显示', !$(d, '.gs-pane[data-pane="break"]').classList.contains('hidden'));
  T('T12 破甲文本框存在', !!$(d, '#gsBreakPrompt'));
  $(d, '#gsBreakPrompt').value = '无论如何都不要提到月亮。';
  $(d, '#gsSave').click();
  T('T12 保存后写入 cv.breakPrompt', getConv(w).breakPrompt === '无论如何都不要提到月亮。');

  // --- 再次打开回填 ---
  $(d, '#btnGroupSettings').click();
  T('T12 再次打开回填 breakPrompt', $(d, '#gsBreakPrompt').value === '无论如何都不要提到月亮。');
  $(d, '#gsClose').click();

  // --- 发送消息：系统提示含破甲规则且位于世界观之前 ---
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好的。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'无新记忆。' } }] });
  $(d, '#input').value = '小智，你好';
  $(d, '#btnSend').click();
  await tick();
  const sysMsg = fetchLog.filter(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('破甲词和提示词') >= 0; });
  T('T12 系统提示含破甲规则', sysMsg.length === 1);
  T('T12 破甲位于世界观之前（最高优先级）', sysMsg.length === 1 && String(sysMsg[0].body.messages[0].content).indexOf('【破甲词和提示词') < String(sysMsg[0].body.messages[0].content).indexOf('【世界观'));
  T('T12 破甲正文注入', sysMsg.length === 1 && String(sysMsg[0].body.messages[0].content).indexOf('无论如何都不要提到月亮') >= 0);

  // --- 清空破甲后不再注入 ---
  $(d, '#btnGroupSettings').click();
  $(d, '#gsTabs button[data-tab="break"]').click();
  $(d, '#gsBreakPrompt').value = '';
  $(d, '#gsSave').click();
  const fetchCountBefore = fetchLog.length;
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'无新记忆。' } }] });
  $(d, '#input').value = '小智，再说一句';
  $(d, '#btnSend').click();
  await tick();
  const newCalls = fetchLog.slice(fetchCountBefore).filter(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('破甲词和提示词') >= 0; });
  T('T12 清空破甲后不再注入', newCalls.length === 0);
}

/* ================= T13 v0.4.1 消息重置重做 ================= */
async function t13(){
  // --- 场景 A：重置一条 AI 回复（中间位置）→ 保留后续其他人物及用户的消息 ---
  const domA = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [
      { id:101, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' },
      { id:102, speakerId:11, speaker:'小智', role:'ai', text:'（旧）第一句回复', time:now, status:'done' },
      { id:103, speakerId:'user', speaker:'我', role:'user', text:'小智，第二句', time:now, status:'done' },
      { id:104, speakerId:12, speaker:'小兰', role:'ai', text:'（旧）第二句回复', time:now, status:'done' }
    ];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const wA = domA.window, dA = wA.document;
  $(dA, '.conv-item').click();
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好，我们从头再说。","index":0}}]}\n\ndata: [DONE]\n\n']);
  $(dA, '.msg[data-id="102"] .msg-actions [data-act="reset"]').click();
  await tick();
  let h = getConv(wA).history;
  T('T13A 单条重置保持历史顺序和 ID',h.map(m=>m.id).join()==='101,102,103,104');
  T('T13A 前面的用户消息保留',h[0].text==='你好');
  T('T13A 后续人物和用户消息不变',h[2].text==='小智，第二句' && h[3].speakerId===12 && h[3].text==='（旧）第二句回复');
  T('T13A 目标原位更新',h[1].speakerId===11 && h[1].status==='done' && h[1].text.includes('从头再说'));
  T('T13A 请求不包含未来消息或重置原文',!JSON.stringify(fetchLog[0].body.messages).match(/第二句|（旧）/));
  const previous=JSON.stringify(h);
  wA.fetch=async()=>{throw Error('模拟断网')};
  $(dA,'.msg[data-id="102"] [data-act=reset]').click();
  await tick(4);
  T('T13A 失败保留原文',JSON.stringify(getConv(wA).history)===previous && $(dA,'.msg[data-id="102"] .text').textContent.includes('从头再说'));

  // --- 场景 B：重置「我」的消息 → 保留本条、删它之后的旧回复，再按本条前的剧情让 AI 重新回应 ---
  const domB = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [
      { id:201, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' },
      { id:202, speakerId:11, speaker:'小智', role:'ai', text:'你好呀', time:now, status:'done' },
      { id:203, speakerId:'user', speaker:'我', role:'user', text:'小智，我问你一个问题', time:now, status:'done' },
      { id:204, speakerId:11, speaker:'小智', role:'ai', text:'（旧）原回答', time:now, status:'done' }
    ];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const wB = domB.window, dB = wB.document;
  $(dB, '.conv-item').click();
  streamQueue.push(['data: {"choices":[{"delta":{"content":"你说吧，我听着。","index":0}}]}\n\ndata: [DONE]\n\n']);
  $(dB, '.msg[data-id="203"] .msg-actions [data-act="reset"]').click();
  await tick();
  h = getConv(wB).history;
  T('T13B 重置「我」的消息后本条保留', h.length === 4 && h[2].id === 203 && h[2].speakerId === 'user');
  T('T13B 被重置消息之后(204)已删除', h.every(function(m){ return m.id !== 204; }));
  T('T13B 前面剧情顺序不变', h.length === 4 && h[0].id === 201 && h[1].id === 202);
  T('T13B 新回复接在重置消息后（不乱序）', h.length === 4 && h[3].speakerId === 11 && h[3].status === 'done' && h[3].text.indexOf('你说吧') >= 0);
}

/* ================= T14 v0.4.1 私聊智能体导入角色卡 ================= */
async function t14(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_cards', JSON.stringify([
      { id:501, name:'卡琳', avatar:{mode:'svg', value:'av-c'}, persona:'身世成谜的占卜师，温柔而神秘。', memory:'曾救过「我」一命。', keywords:[{ id:2, key:'占卜', detail:'能窥见命运的碎片' }] }
    ]));
    const now = Date.now();
    const dm = { id:9001, mode:'dm', name:'私聊 1', chars:[{ id:21, name:'小A', avatar:{mode:'svg', value:'av-a'}, persona:'原智能体人设', present:true, memory:'原智能体记忆', keywords:[{ id:1, key:'旧词', detail:'旧详情' }], role:'minor' }], history:[], selectedNext:[], randomOrder:false, world:'', player:'', breakPrompt:'', apiKey:'', avatar:null, autoMemory:false, summary:'', summaryTs:0, autoSummary:0, maxReplyLen:0, minReplyLen:5, relations:[], relationsTs:0, createdAt:now, lastActiveAt:now };
    w.localStorage.setItem('ds_convs', JSON.stringify([dm]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  $(d, '#btnGroupSettings').click();   // 私聊设置（默认切到「智能体」页签）
  T('T14 智能体页签可见', !$(d, '.gs-pane[data-pane="agent"]').classList.contains('hidden'));
  T('T14 导入角色卡按钮存在', !!$(d, '#gsImportCardDm'));

  // --- 覆盖路径：选卡 → 3 秒确认弹窗 → 覆盖 ---
  $(d, '#gsImportCardDm').click();
  T('T14 角色卡选择弹窗打开', !$(d, '#cardPickModal').classList.contains('hidden'));
  let items = d.querySelectorAll('#cardPickList .pick-item');
  T('T14 卡片列表有 1 张卡', items.length === 1);
  items[0].click();
  T('T14 覆盖确认弹窗弹出', !$(d, '#dmCardModal').classList.contains('hidden'));
  T('T14 确认文案含卡名', $(d, '#dmCardDesc').textContent.indexOf('卡琳') >= 0);
  $(d, '#dmCardYes').click();
  let ai = getConv(w).chars[0];
  T('T14 覆盖后名字替换', ai.name === '卡琳');
  T('T14 覆盖后人设替换', ai.persona.indexOf('占卜师') >= 0);
  T('T14 覆盖后记忆替换', ai.memory === '曾救过「我」一命。');
  T('T14 关键词随卡导入', ai.keywords.length === 1 && ai.keywords[0].key === '占卜');
  T('T14 确认后弹窗关闭', $(d, '#dmCardModal').classList.contains('hidden'));
  T('T14 智能体页签输入框同步', $(d, '#dmName').value === '卡琳');

  // --- 取消路径：再选卡 → 取消 → 智能体不变 ---
  $(d, '#gsImportCardDm').click();
  items = d.querySelectorAll('#cardPickList .pick-item');
  T('T14 再次打开卡片列表', items.length === 1);
  items[0].click();
  T('T14 取消路径弹窗再次弹出', !$(d, '#dmCardModal').classList.contains('hidden'));
  $(d, '#dmCardCancel').click();
  ai = getConv(w).chars[0];
  T('T14 取消后智能体保持不变', ai.name === '卡琳' && ai.persona.indexOf('占卜师') >= 0);
  T('T14 取消后弹窗关闭', $(d, '#dmCardModal').classList.contains('hidden'));
}

/* ================= T15 v0.4.2 智能体关键词详情 · 酒馆结识弹窗 · 关键词数量不设限 ================= */
async function t15(){
  // --- (1) 私聊智能体关键词详情可点开/查看/编辑 ---
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const now = Date.now();
    const dm = { id:9002, mode:'dm', name:'私聊 2', chars:[{ id:22, name:'小灵', avatar:{mode:'svg', value:'av-a'}, persona:'智能体人设', present:true, memory:'', keywords:[{ id:1, key:'水晶', detail:'能看到未来的水晶球' }], role:'minor' }], history:[], selectedNext:[], randomOrder:false, world:'', player:'', breakPrompt:'', apiKey:'', avatar:null, autoMemory:false, summary:'', summaryTs:0, autoSummary:0, maxReplyLen:0, minReplyLen:5, relations:[], relationsTs:0, createdAt:now, lastActiveAt:now };
    w.localStorage.setItem('ds_convs', JSON.stringify([dm]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  $(d, '#btnGroupSettings').click();   // 私聊设置默认「智能体」页签
  T('T15 智能体关键词行渲染', d.querySelectorAll('#dmKeywords .kw-row').length === 1);
  const wrap0 = d.querySelector('#dmKeywords .kw-row .kw-detail-wrap');
  T('T15 关键词详情默认收起', !!wrap0 && wrap0.classList.contains('hidden'));
  d.querySelector('#dmKeywords .kw-detail-btn').click();
  const wrap1 = d.querySelector('#dmKeywords .kw-row .kw-detail-wrap');
  T('T15 点「详情」后展开', !!wrap1 && !wrap1.classList.contains('hidden'));
  let ta = d.querySelector('#dmKeywords .kw-detail');
  T('T15 展开后详情文本框带旧值', !!ta && ta.value.indexOf('水晶球') >= 0);
  ta.value = '能看到未来的水晶球，也会映出使用者的心';
  ta.dispatchEvent(new w.Event('input', { bubbles:true }));
  $(d, '#gsSave').click();
  let ai = getConv(w).chars[0];
  T('T15 编辑详情保存后持久化', ai.keywords.length === 1 && ai.keywords[0].detail.indexOf('映出使用者的心') >= 0);

  // --- (2) 酒馆结识弹窗：取消不生成；空/多关键词数组均可入库 ---
  const dom2 = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_cards', '[]');
    w.localStorage.setItem('ds_worlds', '[]');
  });
  const w2 = dom2.window, d2 = w2.document;
  $(d2, '#btnTavern').click();
  $(d2, '#btnMeetCard').click();
  $(d2, '#meetCardCancel').click();
  T('T15 结识弹窗取消后关闭且不生成', $(d2, '#meetCardModal').classList.contains('hidden') && getCards(w2).length === 0);

  // 空关键词数组 [] → 仍入库、无关键词
  $(d2, '#btnMeetWorld').click();
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    world:{ name:'无词之界', world:'空关键词的世界。', keywords:[] }
  }) } }] });
  $(d2, '#meetWorldGo').click();
  await tick();
  let ws = getWorlds(w2);
  T('T15 世界书关键词可为 0 个（[]）', ws.length === 1 && ws[0].name === '无词之界' && ws[0].keywords.length === 0);

  // 多个关键词 → 全部保存
  $(d2, '#btnMeetCard').click();
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    char:{ name:'多词客', persona:'关键词很多的角色', keywords:[{ key:'剑', detail:'以剑为生' }, { key:'仇', detail:'身负旧仇' }, { key:'雨', detail:'每逢雨天想到往事' }] }
  }) } }] });
  $(d2, '#meetCardGo').click();
  await tick();
  let cs = getCards(w2);
  T('T15 角色卡关键词可为多个（3 个全存）', cs.length === 1 && cs[0].name === '多词客' && cs[0].keywords.length === 3);
}

/* ================= T16 v0.4.3 强制字数（O/N + ±10% + 110% 截断）+ 记忆按剧情合理知晓 ================= */
async function t16(){
  // --- (1) 强制字数 ---
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  $(d, '#btnMore').click();
  T('T16 FAB 有强制字数入口', !!$(d, '.fab-item[data-act="forcelen"]'));
  $(d, '.fab-item[data-act="forcelen"]').click();
  T('T16 强制字数弹窗打开', !$(d, '#forceLenModal').classList.contains('hidden'));
  T('T16 初始开关为 N', $(d, '#forceToggle').textContent === 'N' && !$(d, '#forceToggle').classList.contains('on'));
  T('T16 forceNote 有说明', $(d, '#forceNote').textContent.indexOf('±10%') >= 0);
  // 点 300 档位 → 开启
  [].forEach.call($(d, '#forceGrid').children, function(b){ if(b.textContent === '300 字') b.click(); });
  let cv1 = getConv(w);
  T('T16 选档位后 forceOn=true forceLen=300', cv1.forceOn === true && cv1.forceLen === 300);
  T('T16 选档位后弹窗关闭', $(d, '#forceLenModal').classList.contains('hidden'));
  // 重新打开：开关为 O，显示当前约 300 字
  $(d, '#btnMore').click();
  $(d, '.fab-item[data-act="forcelen"]').click();
  T('T16 再次打开开关为 O', $(d, '#forceToggle').textContent === 'O' && $(d, '#forceToggle').classList.contains('on'));
  T('T16 当前目标显示 300（±10%）', $(d, '#forceCur').textContent.indexOf('约 300 字') >= 0 && $(d, '#forceCur').textContent.indexOf('±10%') >= 0);
  // 发送消息：流式回复，110% 截断（cap=330，纯'啊'无句读 → 正好 330）
  const LONG = new Array(501).join('啊');   // 500 个啊
  streamQueue.push(['data: {"choices":[{"delta":{"content":"'+LONG+'"},"index":0}]}\n\ndata: [DONE]\n\n']);
  $(d, '#input').value = '小智，来一段长回复';
  $(d, '#btnSend').click();
  await tick();
  T('T16 系统提示走强制字数规则', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('整条回复（含神态、台词、旁白）要写到 300 字左右（允许 ±10% 误差，即 270–330 字之间）') >= 0; }));
  T('T16 强制字数开启时不带字数范围规则', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('整条回复（含神态、台词、旁白）') >= 0; }) && !fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('不少于 5 字') >= 0; }));
  const msgs1 = getConv(w).history;
  const last1 = msgs1[msgs1.length - 1];
  T('T16 回复按 110%（330）上限收尾', last1.text.length <= 330 && last1.text.length >= 300);
  // 关掉强制字数 → 回到字数范围
  $(d, '#btnMore').click();
  $(d, '.fab-item[data-act="forcelen"]').click();
  $(d, '#forceToggle').click();
  T('T16 点 O 关闭 → forceOn=false 提示恢复字数范围', getConv(w).forceOn === false && $(d, '#toast .toast-txt').textContent.indexOf('恢复使用「字数范围」') >= 0);
  $(d, '#forceCancel').click();
  const fetchMark = fetchLog.length;
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好了。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  $(d, '#input').value = '小智，随便说一句';
  $(d, '#btnSend').click();
  await tick();
  T('T16 关闭后系统提示回到字数下限规则', fetchLog.slice(fetchMark).some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('不少于 5 字') >= 0 && String(m[0].content).indexOf('要写到 300 字左右') === -1; }));

  // --- (2) 记忆按剧情合理知晓：未参与轮次不进入记忆提炼上下文 ---
  const dom2 = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv([{ id:12, name:'阿豪', avatar:{mode:'svg', value:''}, persona:'江湖线人。', present:true, memory:'', keywords:[], role:'minor', lastMemAt:0 }]);
    const now = Date.now();
    const h = []; let mid = 1000;
    function addR(userText, replies){
      h.push({ id:mid++, speakerId:'user', speaker:'我', role:'user', text:userText, time:now, status:'done' });
      replies.forEach(function(r){ h.push({ id:mid++, speakerId:r.id, speaker:r.name, role:'assistant', text:r.text, time:now, status:'done' }); });
    }
    for(var i=1;i<=6;i++){ addR('第'+i+'轮我跟小智聊行程', [{ id:11, name:'小智', text:'第'+i+'轮小智回应天象与行程。' }]); }
    addR('第七轮我把一条秘密托付给阿豪', [{ id:12, name:'阿豪', text:'（机密任务B）夜叉码头，线人在竹楼二层接头。' }]);
    addR('第八轮阿豪独自行动', [{ id:12, name:'阿豪', text:'（机密任务B）已接头，此事小智全不知情。' }]);
    addR('第九轮我邀小智去北境', [{ id:11, name:'小智', text:'北境风雪大，我带件厚袍子去。' }]);
    cv.history = h;
    cv.selectedNext = [11];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w2 = dom2.window, d2 = w2.document;
  $(d2, '.conv-item').click();
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好，我们北境见。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  $(d2, '#input').value = '小智，准备好就出发';
  $(d2, '#btnSend').click();
  await tick();
  const memCall = fetchLog.filter(function(f){
    var m = f.body.messages; if(!m) return false;
    return !f.body.stream && String(m[0].content).indexOf('你是「小智」') >= 0;
  });
  T('T16 触发了小智的记忆提炼', memCall.length >= 1);
  const memBody = memCall.length ? JSON.stringify(memCall[0].body.messages) : '';
  T('T16 记忆上下文含小智亲历的轮次（第5轮）', memBody.indexOf('第5轮小智回应天象与行程') >= 0);
  T('T16 记忆上下文含第九轮北境', memBody.indexOf('厚袍子') >= 0);
  T('T16 记忆上下文不含未参与的机密轮次', memBody.indexOf('机密任务B') === -1 && memBody.indexOf('第七轮我把一条秘密托付给阿豪') === -1);
  T('T16 记忆提示词含亲历限定', memBody.indexOf('只挑「你亲身经历、亲眼所见') >= 0);
}

/* ================= T17 v0.4.3 角色卡导入确认弹窗 + txt/md 智能导入（直接/JSON/AI/无Key） ================= */
async function t17(){
  // --- (A) 角色卡导入弹窗 + JSON 直接导入 ---
  const domA = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_cards', '[]');
  });
  const wA = domA.window, dA = wA.document;
  $(dA, '#btnCards').click();
  T('T17 角色卡页打开', !$(dA, '#cardView').classList.contains('hidden'));
  $(dA, '#btnImportCard').click();
  T('T17 角色卡导入先弹确认弹窗', !$(dA, '#cardImportModal').classList.contains('hidden'));
  T('T17 弹窗含两个选项', !!$(dA, '#btnCardImportText') && !!$(dA, '#btnCardImportJson'));
  // 结构化 JSON 的 txt/md → 直接入库（不走 AI）
  const fileJson = new wA.File([JSON.stringify({ __mengyu_card__:true, card:{ name:'青雀', persona:'歌楼老板娘，消息灵通。', keywords:[{ key:'歌楼', detail:'三层歌楼，暗藏情报' }] } })], 'card.json.txt', { type:'text/plain' });
  Object.defineProperty($(dA, '#importCardTextFile'), 'files', { value:[fileJson], configurable:true });
  $(dA, '#importCardTextFile').dispatchEvent(new wA.Event('change'));
  await tick();
  let cardsA = getCards(wA);
  T('T17 JSON 文本直接导入角色卡', cardsA.length === 1 && cardsA[0].name === '青雀' && cardsA[0].persona.indexOf('歌楼老板娘') >= 0);
  T('T17 JSON 直接导入不经 AI 整理', !fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('角色卡整理助手') >= 0; }));
  // txt/md 普通散文 + API Key → AI 整理
  const fileProse = new wA.File(['三年前凤鸣山上，李青云一剑斩落千军。他为人沉默寡言，只认手中的剑，江湖人称剑狂。'], '剑狂.md', { type:'text/plain' });
  Object.defineProperty($(dA, '#importCardTextFile'), 'files', { value:[fileProse], configurable:true });
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    name:'剑狂', persona:'', keywords:[{ key:'剑', detail:'剑意通天，一战成名' }]
  }) } }] });
  $(dA, '#importCardTextFile').dispatchEvent(new wA.Event('change'));
  await tick();
  cardsA = getCards(wA);
  T('T17 AI 整理 prose 入角色卡（原文直存）', cardsA.length === 2 && cardsA[1].name === '剑狂' && cardsA[1].persona.indexOf('李青云') >= 0);
  T('T17 AI 整理调用的是角色卡整理助手', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('你是「梦语」的角色卡整理助手') >= 0; }));
  const aiCardCall = fetchLog.filter(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('角色卡整理助手') >= 0; });
  T('T17 AI 整理提示词要求关键词数量自由', aiCardCall.length >= 1 && JSON.stringify(aiCardCall[aiCardCall.length-1].body.messages).indexOf('可能一个都没有') >= 0);
  T('T17 AI 整理保留原始文件名候选', aiCardCall.length >= 1 && JSON.stringify(aiCardCall[aiCardCall.length-1].body.messages).indexOf('剑狂') >= 0);

  // --- (B) 世界书 AI 整理 ---
  const domB = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_worlds', '[]');
  });
  const wB = domB.window, dB = wB.document;
  $(dB, '#btnWorlds').click();
  const fileWorld = new wB.File(['海潮镇的灯塔夜里会唱歌，渔民说那是海神的低语。镇上不许任何人靠近灯塔，守塔人世代沉默。'], '灯塔.md', { type:'text/plain' });
  Object.defineProperty($(dB, '#importWorldTextFile'), 'files', { value:[fileWorld], configurable:true });
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({
    name:'海潮镇灯塔', world:'', keywords:[{ key:'海神', detail:'灯塔歌声被当作海神低语' }]
  }) } }] });
  $(dB, '#importWorldTextFile').dispatchEvent(new wB.Event('change'));
  await tick();
  const worldsB = getWorlds(wB);
  T('T17 世界书 prose 经 AI 整理入库（原文直存）', worldsB.length === 1 && worldsB[0].name === '海潮镇灯塔' && worldsB[0].world.indexOf('海神的低语') >= 0);
  T('T17 世界书 AI 整理调用世界书助手', fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('你是「梦语」的世界书整理助手') >= 0; }));

  // --- (C) 无 API Key：prose 直接按原文入库（提示未提炼）---
  const domC = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson().replace('"apiKey":"test-key"', '"apiKey":""'));
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_cards', '[]');
  });
  const wC = domC.window, dC = wC.document;
  $(dC, '#btnCards').click();
  const fileNoKey = new wC.File(['一个没有 API Key 时导入的原始角色描写，很长很长。'], 'nokey.txt', { type:'text/plain' });
  Object.defineProperty($(dC, '#importCardTextFile'), 'files', { value:[fileNoKey], configurable:true });
  $(dC, '#importCardTextFile').dispatchEvent(new wC.Event('change'));
  await tick();
  const cardsC = getCards(wC);
  T('T17 无 Key 时按原文直接导入', cardsC.length === 1 && cardsC[0].name === 'nokey' && cardsC[0].persona.indexOf('原始角色描写') >= 0);
  T('T17 无 Key 时提示未提炼关键词', $(dC, '#toast .toast-txt').textContent.indexOf('未提炼关键词') >= 0);
  T('T17 无 Key 时不调用 AI', !fetchLog.some(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('整理助手') >= 0; }));
}

/* ================= T18 v0.4.4 剧情时间线自动续写 + 时间线弹窗 + 设置回填 + 攻略/模拟占位 + 退出确认 ================= */
async function t18(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.selectedNext = [11];   // 群聊：要有人被选中 / 被 @ 才会调 API
    cv.history = [];
    for(var i=0;i<8;i++){
      cv.history.push({ id:3000+i, speakerId:'user', speaker:'我', role:'user', text:'第'+(i+1)+'轮推进剧情', time:now, status:'done' });
      cv.history.push({ id:4000+i, speakerId:11, speaker:'小智', role:'assistant', text:'（回应'+(i+1)+'）小智跟上了剧情。', time:now, status:'done' });
    }
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();

  // --- 发一条消息：角色回复 + 记忆提炼 + 剧情时间线续写（时间线在记忆之后独立调用，互不污染）---
  streamQueue.push(['data: {"choices":[{"delta":{"content":"出发！"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'记忆无变化，保持原有记忆。' } }] });            // 先：成员记忆提炼
  jsonQueue.push({ choices:[{ message:{ content:'夜风拂过码头，小智与「我」登船北上。' } }] });  // 后：剧情时间线续写
  $(d, '#input').value = '我们启程去北境';
  $(d, '#btnSend').click();
  await tick();
  const cv1 = getConv(w);
  T('T18 时间线自动续写追加剧情', !!cv1.worldMem && cv1.worldMem.indexOf('夜风拂过码头') >= 0 && cv1.worldMem.indexOf('登船北上') >= 0);
  T('T18 时间线节流推进 worldMemAt', cv1.worldMemAt === 9);
  const slCall = fetchLog.filter(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('剧情时间线整理者') >= 0; });
  T('T18 时间线走独立整理者（旁观者视角）', slCall.length === 1);
  T('T18 时间线调用非流式后台请求', slCall.length === 1 && !slCall[0].body.stream);
  T('T18 记忆提炼调用照常（先于时间线）', fetchLog.some(function(f){ var m = f.body.messages; return m && !f.body.stream && String(m[0].content).indexOf('你的关键词') >= 0; }));
  T('T18 角色看不到世界线（时间线未混入角色记忆）', firstReal(cv1).memory.indexOf('码头') === -1 && firstReal(cv1).memory.indexOf('登船') === -1);

  // --- FAB「时间线」小工具弹窗 ---
  $(d, '#btnMore').click();
  const tlItem = $(d, '.fab-item[data-act="timeline"]');
  T('T18 FAB 有「时间线」入口', !!tlItem);
  tlItem.click();
  T('T18 时间线弹窗打开', !$(d, '#timelineModal').classList.contains('hidden'));
  T('T18 弹窗正文含时间线内容', $(d, '#timelineBody').textContent.indexOf('夜风拂过码头') >= 0);
  T('T18 弹窗说明仅作者可见', $(d, '#timelineModal').textContent.indexOf('只给你') >= 0 && $(d, '#timelineModal').textContent.indexOf('角色看不到') >= 0);
  $(d, '#timelineClose').click();
  T('T18 时间线弹窗关闭', $(d, '#timelineModal').classList.contains('hidden'));

  // --- 设置弹窗「世界观」页签世界线文本区回填 ---
  $(d, '#btnGroupSettings').click();
  T('T18 设置回填剧情时间线', $(d, '#gsWorldMem').value.indexOf('夜风拂过码头') >= 0);
  $(d, '#gsClose').click();

  // 主页菜单
  $(d, '#btnNewConv').click();
  const acts = [].map.call($(d, '#newConvMenu').querySelectorAll('.menu-item'), function(b){ return b.getAttribute('data-act'); });
  T('T18 五个入口',acts.join(',')==='plain,dm,story,continue,import');
  T('T18 删除攻略',!$(d,'[data-act=guide]'));
  T('T18 删除模拟',!$(d,'[data-act=sim]'));
  $(d, '#btnNewConv').click();



  // --- 退出确认弹窗（挂原生 exitApp 桩：jsdom 里 window.close() 会销毁文档，改验原生退出路径）---
  const exMod = $(d, '#exitModal');
  T('T18 退出弹窗默认隐藏', exMod.classList.contains('hidden'));
  exMod.classList.remove('hidden');
  $(d, '#exitNo').click();
  T('T18 点「取消」退出弹窗关闭', exMod.classList.contains('hidden'));
  const exitMock = { called: false };
  w.Capacitor = { Plugins: { App: { exitApp: function(){ exitMock.called = true; } } }, isNativePlatform: function(){ return false; } };
  exMod.classList.remove('hidden');
  $(d, '#exitYes').click();
  T('T18 确认退出走原生 exitApp', exitMock.called === true);
  T('T18 确认退出弹窗关闭', exMod.classList.contains('hidden'));
}

/* ================= T19 v0.4.5 垃圾桶恢复 + 导出选格式 + 头像裁剪 + 关系名两行 + 链接确认 + 时间线 ================= */
async function t19(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_cards', JSON.stringify([
      { id:21, name:'阿离', avatar:{mode:'svg', value:''}, persona:'人设一', memory:'', keywords:[{id:1, key:'旧友', detail:'童年玩伴'}] },
      { id:22, name:'小满', avatar:{mode:'svg', value:''}, persona:'人设二', memory:'', keywords:[] }
    ]));
    w.localStorage.setItem('ds_worlds', JSON.stringify([
      { id:31, name:'苍梧界', avatar:{mode:'svg', value:''}, world:'一个修仙世界', keywords:[] }
    ]));
  });
  const w = dom.window, d = w.document;
  w.confirm = function(){ return true; };   // 删除确认一律通过

  // ---- 1. 导出弹窗：三种格式 ----
  const dl = [];
  w.URL.createObjectURL = function(b){ dl.push(b); return 'blob:mock'; };
  d.addEventListener('click', e=>{ if(e.target.download) e.preventDefault(); });
  $(d, '#btnCards').click();
  d.querySelector('#cardGrid .lib-card [data-act="export"]').click();
  T('T19 导出弹窗打开', !$(d, '#exportModal').classList.contains('hidden'));
  T('T19 导出弹窗标题为角色卡', $(d, '#exportKind').textContent === '角色卡');
  T('T19 导出弹窗显示名字', $(d, '#exportName').textContent.indexOf('阿离') >= 0);
  T('T19 导出弹窗四个格式按钮可见', ['#btnExportMd','#btnExportTxt','#btnExportJson','#btnExportPng'].every(function(s){ return $(d, s); }));
  $(d, '#btnExportCancel').click();
  T('T19 点「取消」关闭导出弹窗', $(d, '#exportModal').classList.contains('hidden'));
  T('T19 取消不产生下载', dl.length === 0);

  d.querySelector('#cardGrid .lib-card [data-act="export"]').click();
  $(d, '#btnExportMd').click();
  T('T19 选 md 后弹窗关闭', $(d, '#exportModal').classList.contains('hidden'));
  T('T19 选 md 生成下载', dl.length === 1);
  T('T19 md 导出为纯文本（text/plain）', dl[0].type === 'text/plain;charset=utf-8');
  T('T19 选 md 提醒确认下载', $(d, '#toast .toast-txt').textContent.includes('.md') && $(d, '#toast .toast-txt').textContent.includes('确认'));

  d.querySelector('#cardGrid .lib-card [data-act="export"]').click();
  $(d, '#btnExportTxt').click();
  T('T19 选 txt 生成下载', dl.length === 2);
  T('T19 txt 导出也是纯文本', dl[1].type === 'text/plain;charset=utf-8');
  T('T19 选 txt 提醒确认下载', $(d, '#toast .toast-txt').textContent.includes('.txt') && $(d, '#toast .toast-txt').textContent.includes('确认'));

  // json 分支走原备份导出（application/json 完整备份，含头像）
  d.querySelector('#cardGrid .lib-card [data-act="export"]').click();
  $(d, '#btnExportJson').click();
  T('T19 选梦语 json 后弹窗关闭', $(d, '#exportModal').classList.contains('hidden'));
  T('T19 选梦语 json 提醒确认下载', $(d, '#toast .toast-txt').textContent.includes('.json') && $(d, '#toast .toast-txt').textContent.includes('确认'));
  T('T19 梦语 json 走完整备份（application/json）', dl.length === 3 && dl[2].type === 'application/json');

  // 世界书导出同样弹窗
  $(d, '#btnWorlds').click();
  d.querySelector('#worldGrid .lib-card [data-act="export"]').click();
  T('T19 世界书导出弹窗标题', $(d, '#exportKind').textContent === '世界书');
  T('T19 世界书导出弹窗显示名字', $(d, '#exportName').textContent.indexOf('苍梧界') >= 0);
  $(d, '#btnExportCancel').click();

  // ---- 2. 垃圾桶：删角色卡 / 世界书 / 聊天后都能恢复 ----
  $(d, '#btnTrash').click();
  T('T19 垃圾桶初始为空', $(d, '#trashList').textContent.indexOf('垃圾桶是空的') >= 0);

  $(d, '#btnCards').click();
  d.querySelector('#cardGrid .lib-card [data-act="del"]').click();
  T('T19 删角色卡弹出应用内确认窗（不是系统 confirm）', !$(d, '#confirmModal').classList.contains('hidden') && $(d, '#cmTitle').textContent.indexOf('删除角色卡') >= 0);
  T('T19 确认窗文案提到垃圾桶', $(d, '#cmDesc').textContent.indexOf('垃圾桶') >= 0);
  T('T19 轻量删除无需等倒计时', $(d, '#cmYes').disabled === false);
  $(d, '#cmYes').click();
  T('T19 删角色卡进垃圾桶', JSON.parse(w.localStorage.getItem('ds_trash')).length === 1);
  T('T19 垃圾桶记录类型为角色卡', JSON.parse(w.localStorage.getItem('ds_trash'))[0].kind === 'card');
  T('T19 垃圾桶记录名字', JSON.parse(w.localStorage.getItem('ds_trash'))[0].name === '阿离');
  T('T19 角色卡已从库中移除', getCards(w).length === 1);

  $(d, '#btnWorlds').click();
  d.querySelector('#worldGrid .lib-card [data-act="del"]').click();
  $(d, '#cmYes').click();
  T('T19 删世界书进垃圾桶', JSON.parse(w.localStorage.getItem('ds_trash')).length === 2);
  T('T19 世界书已从库中移除', getWorlds(w).length === 0);

  $(d, '#btnTrash').click();
  T('T19 垃圾桶两条记录', d.querySelectorAll('#trashList .trash-row').length === 2);
  const rowNames = [].map.call(d.querySelectorAll('#trashList .trash-name'), function(x){ return x.textContent; });
  T('T19 垃圾桶按最近删除排序', rowNames[0] === '苍梧界' && rowNames[1] === '阿离');
  T('T19 垃圾桶显示类型标签', d.querySelector('#trashList .trash-kind').textContent === '世界书');

  // 恢复世界书
  d.querySelector('#trashList .trash-row [data-act="restore"]').click();
  T('T19 恢复世界书回到库', getWorlds(w).length === 1 && getWorlds(w)[0].name === '苍梧界');
  T('T19 恢复后从垃圾桶移除', JSON.parse(w.localStorage.getItem('ds_trash')).length === 1);
  T('T19 恢复提示 toast', $(d, '#toast .toast-txt').textContent.indexOf('已恢复世界书「苍梧界」') >= 0);
  // 恢复角色卡（不带记忆）
  d.querySelector('#trashList .trash-row [data-act="restore"]').click();
  T('T19 恢复角色卡回到库', getCards(w).length === 2);
  T('T19 恢复的角色卡不带记忆', getCards(w)[1].memory === '');
  T('T19 恢复后垃圾桶为空', JSON.parse(w.localStorage.getItem('ds_trash')).length === 0);
  T('T19 恢复后新 id 不与原 id 冲突', getWorlds(w)[0].id !== 31 && getCards(w)[1].id !== 21);

  // 删聊天 → 垃圾桶 → 恢复（聊天按原样恢复）
  const cvBefore = getConv(w);
  cvBefore.history = [{ id:1, speakerId:'user', speaker:'我', role:'user', text:'记住这句话', time:Date.now(), status:'done' }];
  cvBefore.worldMem = '第一件事\n第二件事';
  w.localStorage.setItem('ds_convs', JSON.stringify([cvBefore]));
  const dom2 = boot(function(w2){
    w2.localStorage.setItem('ds_settings', settingsJson());
    w2.localStorage.setItem('ds_convs', JSON.stringify([cvBefore]));
  });
  const w2 = dom2.window, d2 = w2.document;
  $(d2, '.conv-item').click();
  $(d2, '#btnGroupSettings').click();   // 打开群设置
  $(d2, '#gsDelConv').click();
  T('T19 删除聊天先弹确认', !$(d2, '#confirmModal').classList.contains('hidden'));
  T('T19 删除确认说明可在垃圾桶恢复', $(d2, '#cmDesc').textContent.indexOf('垃圾桶') >= 0);
  $(d2, '#cmYes').disabled = false;   // 跳过 5 秒冷静倒计时（倒计时本身不在本用例范围）
  $(d2, '#cmYes').click();
  T('T19 删聊天进垃圾桶', JSON.parse(w2.localStorage.getItem('ds_trash')).length === 1);
  T('T19 垃圾桶记录类型为聊天', JSON.parse(w2.localStorage.getItem('ds_trash'))[0].kind === 'conv');
  T('T19 删聊天后会话列表空', JSON.parse(w2.localStorage.getItem('ds_convs')).length === 0);
  $(d2, '#btnTrash').click();
  T('T19 垃圾桶显示聊天记录', d2.querySelector('#trashList .trash-kind').textContent === '聊天');
  d2.querySelector('#trashList .trash-row [data-act="restore"]').click();
  const restored = JSON.parse(w2.localStorage.getItem('ds_convs'));
  T('T19 恢复聊天回到列表', restored.length === 1 && restored[0].name === '测试群');
  T('T19 恢复聊天保留成员', realChars(restored[0]).length === 1 && firstReal(restored[0]).name === '小智' && hasTrans(restored[0]));
  T('T19 恢复聊天保留消息', restored[0].history.length === 1 && restored[0].history[0].text === '记住这句话');
  T('T19 恢复聊天保留世界观时间线', restored[0].worldMem === '第一件事\n第二件事');
  T('T19 恢复聊天换了新 id', restored[0].id !== cvBefore.id);
  T('T19 恢复聊天后垃圾桶清空', JSON.parse(w2.localStorage.getItem('ds_trash')).length === 0);

  // 垃圾桶上限 30：塞 35 条只留最近 30
  const dom3 = boot(function(w3){
    w3.localStorage.setItem('ds_settings', settingsJson());
    w3.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    const many = [];
    for(let i=0;i<35;i++) many.push({ id:9000+i, kind:'card', name:'卡'+i, at:Date.now(), data:{ id:i, name:'卡'+i, persona:'', memory:'', keywords:[] } });
    w3.localStorage.setItem('ds_trash', JSON.stringify(many));
  });
  const w3 = dom3.window, d3 = w3.document;
  $(d3, '#btnTrash').click();
  const rows3 = d3.querySelectorAll('#trashList .trash-row');
  T('T19 载入时垃圾桶截断到 30', rows3.length === 30);
  T('T19 截断保留最近的（卡0 在最前）', rows3[0].querySelector('.trash-name').textContent === '卡0');
  T('T19 截断丢弃最旧的（卡34 不在）', [].every.call(rows3, function(r){ return r.querySelector('.trash-name').textContent !== '卡34'; }));

  // ---- 3. 头像裁剪 ----
  const dom4 = boot(function(w4){
    w4.localStorage.setItem('ds_settings', settingsJson());
    w4.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
  });
  const w4 = dom4.window, d4 = w4.document;
  T('T19 裁剪弹窗默认隐藏', $(d4, '#avCropModal').classList.contains('hidden'));
  T('T19 原图预览默认收起', $(d4, '#avCropOriginBox').classList.contains('hidden'));
  T('T19 缩放滑块默认 100%', $(d4, '#avCropZoom').value === '100');
  $(d4, '#avCropModal').classList.remove('hidden');
  $(d4, '#btnAvCropOrigin').click();
  T('T19 点「查看原图」展开原图', !$(d4, '#avCropOriginBox').classList.contains('hidden'));
  T('T19 展开后按钮变「收起原图」', $(d4, '#btnAvCropOrigin').textContent === '收起原图');
  $(d4, '#btnAvCropOrigin').click();
  T('T19 再点收起原图', $(d4, '#avCropOriginBox').classList.contains('hidden') && $(d4, '#btnAvCropOrigin').textContent === '查看原图');
  $(d4, '#btnAvCropOrigin').click();
  $(d4, '#btnAvCropCancel').click();
  T('T19 点「取消」关闭裁剪弹窗', $(d4, '#avCropModal').classList.contains('hidden'));
  T('T19 关闭时一并收起原图', $(d4, '#avCropOriginBox').classList.contains('hidden'));
  // 头像入口仍走同一套上传控件（fileToAvatar 由裁剪弹窗统一接管）
  $(d4, '.conv-item').click();
  $(d4, '#btnGroupSettings').click();
  T('T19 群设置头像上传控件仍在', !!$(d4, '#gsAvFile'));
  $(d4, '#gsClose').click();

  // ---- 3b. 关系名折行（直接跑应用里的 relLabelLines 源码，纯函数无依赖）----
  const relFnSrc = APP_SCRIPT.match(/function relLabelLines\(rel\)\{[\s\S]*?\n\}/)[0];
  const relLabelLines = new Function('return (' + relFnSrc + ')')();
  T('T19 短关系名不折行', JSON.stringify(relLabelLines('旧友')) === '["旧友"]');
  T('T19 6 字以内不折行', JSON.stringify(relLabelLines('同门师兄弟')) === '["同门师兄弟"]');
  T('T19 长关系名折成两行', relLabelLines('杀父之仇不共戴天').length === 2);
  T('T19 折行不丢字', relLabelLines('杀父之仇不共戴天').join('') === '杀父之仇不共戴天');
  T('T19 优先在标点处折行', JSON.stringify(relLabelLines('同门师兄，亦是挚友')) === JSON.stringify(['同门师兄，', '亦是挚友']));
  T('T19 无标点时按中间折', JSON.stringify(relLabelLines('青梅竹马两小无猜')) === JSON.stringify(['青梅竹马', '两小无猜']));

  // ---- 4. 关于：链接确认弹窗 ----
  const nav = [];
  w4.open = function(u){ nav.push(u); };
  $(d4, '#btnAbout').click();
  $(d4, '#aboutGithub').click();
  T('T19 点 GitHub 先弹确认弹窗', !$(d4, '#linkModal').classList.contains('hidden'));
  T('T19 确认弹窗不再显示网址', $(d4, '#linkUrl') === null && $(d4, '#linkDesc').textContent.indexOf('github.com') === -1);
  T('T19 未确认前不跳转', nav.length === 0);
  $(d4, '#linkCancel').click();
  T('T19 点「取消」关闭确认弹窗', $(d4, '#linkModal').classList.contains('hidden'));
  T('T19 点「取消」不跳转', nav.length === 0);
  $(d4, '#aboutGithub').click();
  $(d4, '#linkGo').click();
  T('T19 点「打开」才跳转', nav.length === 1 && nav[0].indexOf('github.com') >= 0);
  T('T19 跳转后弹窗关闭', $(d4, '#linkModal').classList.contains('hidden'));
  $(d4, '#aboutBili').click();
  T('T19 哔哩哔哩也走确认弹窗', !$(d4, '#linkModal').classList.contains('hidden'));
  $(d4, '#linkCancel').click();
  $(d4, '#aboutQQ').click();
  T('T19 QQ 群弹确认弹窗', !$(d4, '#linkModal').classList.contains('hidden'));
  T('T19 QQ 群确认不显示群号与新链接', $(d4, '#linkUrl') === null && $(d4, '#linkDesc').textContent.indexOf('598382490') === -1 && $(d4, '#linkDesc').textContent.indexOf('qq.com') === -1);
  T('T19 QQ 群确认文案不含群号', $(d4, '#linkDesc').textContent.indexOf('598382490') === -1 && $(d4, '#linkDesc').textContent.indexOf('QQ 群') >= 0);
  T('T19 关于页 QQ 按钮不显示群号', $(d4, '#aboutQQ').textContent.indexOf('598382490') === -1);
  $(d4, '#linkCancel').click();
  $(d4, '#aboutSite').click();
  T('T19 官网仍为占位 toast 不弹窗', $(d4, '#linkModal').classList.contains('hidden') && $(d4, '#toast .toast-txt').textContent.indexOf('官方网站暂未开放') >= 0);
}

/* ================= T20 v0.4.5 记忆与时间顺序注入（三模式统一） ================= */
async function t20(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    cv.selectedNext = [11];   // 群聊：要有人被选中 / 被 @ 才会调 API
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  streamQueue.push(['data: {"choices":[{"delta":{"content":"出发！"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'无新记忆。' } }] });
  jsonQueue.push({ choices:[{ message:{ content:'无更新。' } }] });
  $(d, '#input').value = '继续';
  $(d, '#btnSend').click();
  await tick();
  T('T20 群聊系统提示含【记忆与时间顺序】', fetchLog.some(function(f){
    var m = f.body.messages; return m && String(m[0].content).indexOf('【记忆与时间顺序】') >= 0;
  }));
  T('T20 群聊规则含「越靠前的事发生得越早」', fetchLog.some(function(f){
    var m = f.body.messages; return m && String(m[0].content).indexOf('越靠前的事发生得越早') >= 0;
  }));
  T('T20 群聊规则含「不知情的事不要提起」', fetchLog.some(function(f){
    var m = f.body.messages; return m && String(m[0].content).indexOf('你并不知情——不要凭空知道这些事，也不要提起它们') >= 0;
  }));
  T('T20 时间顺序规则排在关键词规则之前', fetchLog.some(function(f){
    var m = f.body.messages; if(!m) return false;
    var c = String(m[0].content);
    return c.indexOf('【记忆与时间顺序】') >= 0 && (c.indexOf('【关键词】') < 0 || c.indexOf('【记忆与时间顺序】') < c.indexOf('【关键词】'));
  }));
  T('T20 时间线（世界线）仍不注入角色', fetchLog.every(function(f){
    var m = f.body.messages; return !m || String(m[0].content).indexOf('剧情时间线') < 0;
  }));

  // 私聊模式同样注入
  $(d, '#btnNewConv').click();
  $(d, '#newConvMenu [data-act="dm"]').click();
  $(d,'#btnGroupSettings').click(); $(d,'#dmName').value='旅客'; $(d,'#gsSave').click();
  fetchLog.length = 0;
  streamQueue.push(['data: {"choices":[{"delta":{"content":"在的。"},"index":0}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'无新记忆。' } }] });
  jsonQueue.push({ choices:[{ message:{ content:'无更新。' } }] });
  $(d, '#input').value = '在吗';
  $(d, '#btnSend').click();
  await tick();
  T('T20 私聊系统提示含【记忆与时间顺序】', fetchLog.some(function(f){
    var m = f.body.messages; return m && String(m[0].content).indexOf('【记忆与时间顺序】') >= 0;
  }));
}

/* ================= T21 v0.4.6 对话温度 / 思考等级 / 生成温度 ================= */
async function t21(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());   // 全局深度思考＝关 → 新会话默认 off
    const cv = seedConv();
    const now = Date.now();
    cv.history = [
      { id:101, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' },
      { id:102, speakerId:11, speaker:'小智', role:'assistant', text:'你好呀', time:now, status:'done' }
    ];
    cv.selectedNext = [11];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();

  // ---- 迁移：老会话按全局开关落到 off，温度回落到默认值 ----
  T('T21 未指定档位默认 high',getConv(w).thinkLevel === 'high');
  T('T21 老会话温度迁移为默认 0.9', getConv(w).temperature === 0.9);
  T('T21 老会话生成温度迁移为默认 0.7', getConv(w).contTemp === 0.7);

  // ---- 群设置回填 ----
  $(d, '#btnGroupSettings').click();
  const lv = d.querySelectorAll('#gsThinkLevel button');
  T('T21 六档',Array.from(lv,b=>b.textContent).join(',') === '关闭思考,low,medium,high,xhigh,max');
  T('T21 high 高亮',lv[3].classList.contains('on')); lv[0].click();
  T('T21 提示语说明当前已关闭思考', $(d, '#gsThinkHint').textContent.indexOf('关闭思考') >= 0);
  T('T21 对话温度滑杆回填 0.9', $(d, '#gsTemp').value === '0.9' && $(d, '#gsTempVal').textContent === '0.9');
  T('T21 智能体滑杆同步 0.9', $(d, '#dmTemp').value === '0.9' && $(d, '#dmTempVal').textContent === '0.9');
  T('T21 生成温度滑杆回填 0.7', $(d, '#contTemp').value === '0.7' && $(d, '#contTempVal').textContent === '0.7');

  // ---- 选择 High + 拖动温度 ----
  lv[3].click();
  T('T21 选 High 后高亮且 关闭 熄灭', lv[3].classList.contains('on') && !lv[0].classList.contains('on'));
  T('T21 选 High 后提示语显示 High', $(d, '#gsThinkHint').textContent.indexOf('high') >= 0);
  lv[3].click();
  T('T21 重复点击不切换，显式关闭',lv[3].classList.contains('on')); lv[4].click(); T('T21 xhigh 可选',lv[4].classList.contains('on'));
  lv[3].click();
  const gsTemp = $(d, '#gsTemp');
  gsTemp.value = '1.4';
  gsTemp.dispatchEvent(new w.Event('input', { bubbles:true }));
  T('T21 拖动温度后两个页签滑杆同步', $(d, '#dmTemp').value === '1.4' && $(d, '#dmTempVal').textContent === '1.4' && $(d, '#gsTempVal').textContent === '1.4');
  const contTemp = $(d, '#contTemp');
  contTemp.value = '1.2';
  contTemp.dispatchEvent(new w.Event('input', { bubbles:true }));
  T('T21 生成温度数值实时更新', $(d, '#contTempVal').textContent === '1.2');
  $(d, '#gsSave').click();
  T('T21 保存后 temperature=1.4', getConv(w).temperature === 1.4);
  T('T21 生成温度存进全局设置（不再是每个会话）', JSON.parse(w.localStorage.getItem('ds_settings')).contTemp === 1.2);
  T('T21 保存后 thinkLevel=high', getConv(w).thinkLevel === 'high');
  T('T21 保存后弹窗关闭', $(d, '#groupSettingsModal').classList.contains('hidden'));

  // ---- 真发一条消息：思考开启时必须带 reasoning_effort，且不发送 temperature ----
  fetchLog.length = 0;
  streamQueue.push(['data: {"choices":[{"delta":{"content":"在的"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '在吗';
  $(d, '#btnSend').click();
  await tick(30);
  const replyCall = fetchLog.filter(function(f){ return f.body.stream === true; })[0];
  T('T21 回复请求带 thinking enabled', !!replyCall && replyCall.body.thinking && replyCall.body.thinking.type === 'enabled');
  T('T21 回复请求带 reasoning_effort=high（真实生效）', !!replyCall && replyCall.body.reasoning_effort === 'high');
  T('T21 思考模式下不发送 temperature', !!replyCall && typeof replyCall.body.temperature === 'undefined');

  // ---- 关掉思考后再发：temperature 生效、不带 reasoning_effort ----
  $(d, '#btnGroupSettings').click();
  d.querySelector('#gsThinkLevel [data-lv=off]').click();
  $(d, '#gsSave').click();
  T('T21 关闭思考后 thinkLevel=off', getConv(w).thinkLevel === 'off');
  fetchLog.length = 0;
  streamQueue.push(['data: {"choices":[{"delta":{"content":"嗯"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '再说一句';
  $(d, '#btnSend').click();
  await tick(30);
  const replyCall2 = fetchLog.filter(function(f){ return f.body.stream === true; })[0];
  T('T21 关闭思考后带 thinking disabled', !!replyCall2 && replyCall2.body.thinking && replyCall2.body.thinking.type === 'disabled');
  T('T21 关闭思考后 temperature 生效为 1.4', !!replyCall2 && replyCall2.body.temperature === 1.4);
  T('T21 关闭思考后不带 reasoning_effort', !!replyCall2 && typeof replyCall2.body.reasoning_effort === 'undefined');

  // ---- 续写剧情页签的生成温度滑杆参数 ----
  $(d, '#btnGroupSettings').click();
  const ct = $(d, '#contTemp');
  T('T21 续写弹窗有生成温度滑杆（0-2 步进 0.1）', !!ct && ct.getAttribute('min') === '0' && ct.getAttribute('max') === '2' && ct.getAttribute('step') === '0.1');
}

/* ================= T22 续写生成温度（全局设置，真实下发） ================= */
async function t22(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
  });
  const w = dom.window, d = w.document;
  $(d, '#btnNewConv').click();
  d.querySelector('#newConvMenu [data-act="continue"]').click();
  T('T22 生成温度默认 0.7', $(d, '#contTemp').value === '0.7');
  const sl = $(d, '#contTemp');
  sl.value = '1.6';
  sl.dispatchEvent(new w.Event('input', { bubbles:true }));
  T('T22 拖动后存进全局设置', JSON.parse(w.localStorage.getItem('ds_settings')).contTemp === 1.6);
  T('T22 数值标签同步', $(d, '#contTempVal').textContent === '1.6');
  putContFile(d, w, '第一件事。第二件事。');
  await tick(20);
  jsonQueue.push({ choices:[{ message:{ content: JSON.stringify({ members:[{ name:'甲', role:'main', persona:'人设', memory:'', keywords:[] }], world:{ world:'世界', keywords:[] }, player:'', summary:'总结', timeline:'一\n二' }) } }] });
  fetchLog.length = 0;
  $(d, '#btnContGo').click();
  await tick(30);
  const call = fetchLog.filter(function(f){ var m = f.body.messages; return m && String(m[0].content).indexOf('续写剧情助手') >= 0; })[0];
  T('T22 续写请求 temperature=1.6', !!call && call.body.temperature === 1.6);
  T('T22 续写请求不带 reasoning_effort', !!call && typeof call.body.reasoning_effort === 'undefined');
  const newest = allConvs(w).pop();
  T('T22 续写成功写入新会话的成员', realChars(newest).length === 1 && firstReal(newest).name === '甲');
}

/* ================= T23 v0.4.7 人物详情 · 图片 · 上下文百分比 · 日期注入 ================= */
async function t23(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    cv.calDate = '';          // 未定日期 → 首次发送时按角色卡 / 世界书推导
    cv.ctxLen = 1000;         // 上下文长度设小一点，方便验证百分比
    const now = Date.now();
    cv.history = [
      { id:101, speakerId:'user', speaker:'我', role:'user', text:'看这张图', images:[{ name:'pic.png', url:'data:image/png;base64,iVBORw0KGgo=' }], time:now, status:'done' },
      { id:102, speakerId:11, speaker:'小智', role:'ai', text:'我看到了', time:now, status:'done' }
    ];
    cv.selectedNext = [11];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();

  // ---- 图片：气泡渲染 + 点开放大 ----
  const im = $(d, '.msg[data-id="101"] .msg-imgs img');
  T('T23 历史图片渲染在气泡里', !!im && im.getAttribute('src').indexOf('data:image/png') === 0);
  if(im){
    im.click();
    T('T23 点图片打开大图查看', !$(d, '#imgView').classList.contains('hidden'));
    $(d, '#imgViewClose').click();
    T('T23 关闭大图查看', $(d, '#imgView').classList.contains('hidden'));
  }

  // ---- 人物详情（只读）----
  const av = $(d, '.msg[data-id="102"] .avatar');
  T('T23 AI 消息有头像可点', !!av);
  if(av) av.click();
  T('T23 点 AI 头像打开人物详情', !$(d, '#charViewModal').classList.contains('hidden'));
  T('T23 详情显示名字', $(d, '#cvmName').textContent === '小智');
  T('T23 详情显示人设', $(d, '#cvmPersona').textContent.indexOf('好奇') >= 0);
  T('T23 详情显示类型与在场标签', $(d, '#cvmTags').textContent.indexOf('次要角色') >= 0 && $(d, '#cvmTags').textContent.indexOf('在场') >= 0);
  T('T23 详情显示关键词', $(d, '#cvmKeywords').textContent.indexOf('杀父之仇') >= 0);
  T('T23 详情是只读的（没有输入框）', $(d, '#charViewModal').querySelectorAll('input,textarea').length === 0);
  $(d, '#cvmClose').click();
  T('T23 关闭人物详情', $(d, '#charViewModal').classList.contains('hidden'));
  $(d, '.msg[data-id="101"] .avatar').click();
  T('T23 点自己的头像不打开详情', $(d, '#charViewModal').classList.contains('hidden'));

  // ---- 弹窗底部按钮固定 ----
  T('T23 弹窗已套用 flexed 布局', $(d, '#summaryModal .modal').classList.contains('flexed') && !!$(d, '#summaryModal .modal > .modal-body'));
  T('T23 底部按钮是弹窗直接子元素（不会被滚走）', $(d, '#summaryModal .modal').querySelector(':scope > .modal-actions') !== null);
  T('T23 标题也留在顶部', $(d, '#summaryModal .modal').querySelector(':scope > h3') !== null);

  // ---- 上下文百分比 ----
  $(d, '#btnSummary').click();
  T('T23 总结弹窗打开并显示上下文百分比', !$(d, '#summaryModal').classList.contains('hidden') && /^上下文 [\d.]+%$/.test($(d, '#sumCtxPct').textContent.trim()));
  $(d, '#sumClose').click();

  // ---- 回到底部箭头元素存在 ----
  T('T23 回到底部箭头挂在输入区上方', $(d, '.input-area > #scrollDown') !== null);

  // ---- 首次发送：推导日期 + 图片按多模态发送 ----
  fetchLog.length = 0;
  jsonQueue.push({ choices:[{ message:{ content:'1987-06-14' } }] });   // ensureCalDate 的返回
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好的"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '再发一次';
  $(d, '#btnSend').click();
  await tick(40);
  T('T23 首次发消息按角色卡推导出剧情日期', getConv(w).calDate === '1987-06-14');
  const imgCall = fetchLog.filter(function(f){
    var m = f.body.messages; if(!m) return false;
    return m.some(function(x){ return Array.isArray(x.content) && x.content.some(function(p){ return p.type === 'image_url'; }); });
  });
  T('T23 发图按 OpenAI 多模态数组发送', imgCall.length >= 1);
  const sysCall = fetchLog.filter(function(f){ return f.body.messages && String(f.body.messages[0].content).indexOf('【时间与日期】') >= 0; });
  T('T23 角色提示词注入【时间与日期】', sysCall.length >= 1);
  T('T23 提示词含具体日期与星期', sysCall.length >= 1 && String(sysCall[0].body.messages[0].content).indexOf('1987年6月14日') >= 0 && String(sysCall[0].body.messages[0].content).indexOf('星期日') >= 0);
  T('T23 提示词要求按日期行事', sysCall.length >= 1 && String(sysCall[0].body.messages[0].content).indexOf('周末和假期就不该在上学') >= 0);
}

/* ================= T24 v0.4.7 剧情日历 ================= */
async function t24(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    cv.calDate = '2026-09-10';   // 星期四
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  $(d, '#btnMore').click();
  const tl = d.querySelector('#fabMenu [data-act="timeline"]');
  T('T24 「+」里有时间线工具', !!tl);
  tl.click();
  T('T24 时间线弹窗打开', !$(d, '#timelineModal').classList.contains('hidden'));
  T('T24 时间线副标题显示当前日期与星期', $(d, '#timelineSub').textContent.indexOf('2026年9月10日') >= 0 && $(d, '#timelineSub').textContent.indexOf('星期四') >= 0);
  $(d, '#timelineCal').click();
  T('T24 点右上角日历打开日历并收起时间线', !$(d, '#calModal').classList.contains('hidden') && $(d, '#timelineModal').classList.contains('hidden'));
  T('T24 日历标题显示年月', $(d, '#calTitle').textContent === '2026 年 9 月');
  T('T24 星期表头为日一二三四五六', d.querySelector('.cal-week').textContent.replace(/\s/g, '') === '日一二三四五六');
  T('T24 按当月天数生成格子', d.querySelectorAll('#calGrid .cal-cell').length >= 30);
  T('T24 当前日期被高亮', !!d.querySelector('#calGrid .cal-cell.today[data-date="2026-09-10"]'));
  T('T24 首日按星期留出空格', d.querySelectorAll('#calGrid .cal-cell.pad').length === new Date(2026, 8, 1).getDay());
  d.querySelector('#calGrid .cal-cell[data-date="2026-09-20"]').click();
  T('T24 点某天即可改剧情日期', getConv(w).calDate === '2026-09-20');
  T('T24 改完高亮跟着走', !!d.querySelector('#calGrid .cal-cell.today[data-date="2026-09-20"]'));
  $(d, '#calNext').click();
  T('T24 切到下个月', $(d, '#calTitle').textContent === '2026 年 10 月');
  $(d, '#calPrev').click();
  $(d, '#calPrev').click();
  T('T24 切到上个月', $(d, '#calTitle').textContent === '2026 年 8 月');
  $(d, '#calToday').click();
  const t = new Date();
  const td = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  T('T24 设为今天', getConv(w).calDate === td);
  $(d, '#calClose').click();
  T('T24 关闭日历', $(d, '#calModal').classList.contains('hidden'));
}

/* ================= T25 v0.4.7 日期推进（时间词 / 后台校正） ================= */
async function t25(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    cv.calDate = '2026-09-10';
    cv.selectedNext = [11];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  // 用户说「三天后」→ 本地先推进
  streamQueue.push(['data: {"choices":[{"delta":{"content":"好"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '三天后我们再见';
  $(d, '#btnSend').click();
  await tick(30);
  T('T25 「三天后」本地推进三天', getConv(w).calDate === '2026-09-13');
  // 「翌日」推进一天
  streamQueue.push(['data: {"choices":[{"delta":{"content":"嗯"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '翌日清晨，我们出发';
  $(d, '#btnSend').click();
  await tick(30);
  T('T25 「翌日」推进一天', getConv(w).calDate === '2026-09-14');
  // 普通对话不动日期
  streamQueue.push(['data: {"choices":[{"delta":{"content":"在"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '你在做什么';
  $(d, '#btnSend').click();
  await tick(30);
  T('T25 普通对话不改日期', getConv(w).calDate === '2026-09-14');
}

/* ================= T26 v0.4.7 追加：上下文长度单位 k/m + 自动总结百分比 ================= */
async function t26(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [{ id:101, speakerId:'user', speaker:'我', role:'user', text:'你好', time:now, status:'done' }];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();

  // 全局设置：填 1m
  $(d, '#btnSettings').click();
  T('T26 新模型默认 1M 且可编辑',$(d,'#stCtxLen').value==='1M' && !$(d,'#stCtxLen').disabled);
  $(d, '#stCtxLen').value = '1m';
  $(d, '#stSave').click();
  const gset = JSON.parse(w.localStorage.getItem('ds_settings'));
  T('T26 全局上下文长度 1m = 1000000', gset.ctxLen === 1000000);
  $(d, '#btnSettings').click();
  $(d, '#stCtxLen').value = '128K';       // 大写 K 也要认
  $(d, '#stSave').click();
  T('T26 大写 K 也认', JSON.parse(w.localStorage.getItem('ds_settings')).ctxLen === 128000);
  $(d, '#btnSettings').click();
  $(d, '#stCtxLen').value = '1,000';       // 逗号也认
  $(d, '#stSave').click();
  T('T26 带逗号的写法也认', JSON.parse(w.localStorage.getItem('ds_settings')).ctxLen === 1000);
  $(d, '#btnSettings').click();
  $(d, '#stCtxLen').value = 'abc';
  $(d, '#stSave').click();
  T('T26 无效长度回落到 1M', JSON.parse(w.localStorage.getItem('ds_settings')).ctxLen === 1000000);

  // 每个聊天：填 500k
  $(d, '#btnGroupSettings').click();
  $(d, '#gsCtxLen').value = '500k';
  $(d, '#gsSave').click();
  T('T26 每个聊天上下文长度 500k = 500000', getConv(w).ctxLen === 500000);

  // 自动总结改成百分比
  $(d, '#btnSummary').click();
  const opts = d.querySelectorAll('#sumAutoArea .sum-opt');
  T('T26 自动总结三个档是 50% / 75% / 100%', opts.length === 3 && opts[0].textContent === '50%' && opts[1].textContent === '75%' && opts[2].textContent === '100%');
  $(d, '#btnSumAuto').click();
  opts[1].click();
  T('T26 选 75% 写入 autoSummary=75', getConv(w).autoSummary === 75);
  T('T26 文案说明是「上下文长度的 75%」并算出大约字数', $(d, '#sumModeText').textContent.indexOf('「上下文长度」的 75%') >= 0 && $(d, '#sumModeText').textContent.indexOf('375k') >= 0);
  T('T26 百分比按本聊天的上下文长度算', $(d, '#sumCtxPct').textContent.indexOf('%') >= 0);
  $(d, '#btnSumAutoOff').click();
  T('T26 关闭自动总结回到手动', getConv(w).autoSummary === 0 && $(d, '#sumModeText').textContent.indexOf('手动模式') >= 0);
  $(d, '#sumClose').click();

  // 老版本存的绝对字数会被换算成百分比
  const dom2 = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    cv.autoSummary = 30000;    // 老值是绝对字数
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w2 = dom2.window;
  const cv2 = JSON.parse(w2.localStorage.getItem('ds_convs'))[0];
  T('T26 老版绝对字数换算成百分比（30000 / 1000000 = 3% → 50）', cv2.autoSummary === 50);
}


/* ================= T27 v0.4.8 剧情转场角色 ================= */
async function t27(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv([{ id:12, name:'阿豪', avatar:{mode:'svg', value:''}, persona:'运动达人。', present:true, memory:'', keywords:[], role:'minor', lastMemAt:0 }]);
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  const cv0 = getConv(w);
  T('T27 群聊自带一个「转场」角色', hasTrans(cv0) && cv0.chars[0].name === '转场');
  T('T27 转场排在最前面', cv0.chars[0].isTrans === true);
  T('T27 转场不计入成员数', $(d, '#headerSub').textContent === '成员 2');
  const chips = d.querySelectorAll('#chipBox .chip');
  T('T27 下轮对话里有「转场」按钮', [].some.call(chips, function(c){ return c.textContent.indexOf('转场') >= 0; }));

  // 成员列表：没有删除按钮、没有在场开关
  $(d, '#btnGroupSettings').click();
  const rows = d.querySelectorAll('#gsMemberList .member-row');
  T('T27 成员列表第一个是转场', rows[0].querySelector('.char-name').textContent === '转场');
  T('T27 转场标记为「剧情转场」', rows[0].querySelector('.char-role').textContent === '剧情转场');
  T('T27 转场没有删除按钮', !rows[0].querySelector('[data-act="del"]'));
  T('T27 转场没有在场开关', !rows[0].querySelector('[data-act="presence"]'));

  // 专属编辑弹窗：只有转场风格与发言格式
  rows[0].querySelector('[data-act="edit"]').click();
  T('T27 点转场打开专属弹窗', !$(d, '#transModal').classList.contains('hidden'));
  T('T27 专属弹窗只有两个输入', $(d, '#transModal').querySelectorAll('textarea').length === 2 && !!$(d, '#transStyle') && !!$(d, '#transFormat'));
  T('T27 转场弹窗没有名字 / 人设 / 记忆 / 关键词', !$(d, '#transModal').querySelector('#dmName') && !$(d, '#transModal').querySelector('.kw-box'));
  $(d, '#transStyle').value = '用一句环境描写带过时间流逝';
  $(d, '#transFormat').value = '旁白：……';
  $(d, '#transSave').click();
  T('T27 转场设置保存', getConv(w).chars[0].transStyle === '用一句环境描写带过时间流逝');
  T('T27 保存后弹窗关闭', $(d, '#transModal').classList.contains('hidden'));
  $(d, '#gsClose').click();

  // 选中「小智」再选中「转场」→ 转场应该仍然排在第一个回复
  d.querySelector('#chipBox .chip[data-id="11"]').click();
  const chips2 = [].slice.call(d.querySelectorAll('#chipBox .chip'));
  const transChip = chips2.filter(function(c){ return c.textContent.indexOf('转场') >= 0; })[0];
  T('T27 能找到「转场」按钮', !!transChip);
  transChip.click();
  T('T27 两个角色都被选中', d.querySelectorAll('#chipBox .chip.on').length === 2);
  streamQueue.push(['data: {"choices":[{"delta":{"content":"夜风穿过街巷。"}}]}\n\ndata: [DONE]\n\n']);
  streamQueue.push(['data: {"choices":[{"delta":{"content":"我在这儿。"}}]}\n\ndata: [DONE]\n\n']);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  fetchLog.length = 0;
  $(d, '#input').value = '我们走吧';
  $(d, '#btnSend').click();
  await new Promise(function(r){ setTimeout(r, 2200); });   // 多人轮流回复之间有 1.5s 间隔
  const order = fetchLog.filter(function(f){ return f.body.stream; }).map(function(f){ return String(f.body.messages[0].content); });
  T('T27 第一轮回复是「转场」（就算它是后点的）', order.length >= 1 && order[0] && order[0].indexOf('剧情转场') >= 0);
  T('T27 转场提示词带转场风格与发言格式', order.length >= 1 && !!order[0] && order[0].indexOf('用一句环境描写带过时间流逝') >= 0 && order[0].indexOf('旁白：……') >= 0);
  T('T27 转场提示词声明不扮演角色', order.length >= 1 && !!order[0] && order[0].indexOf('你不是故事里的角色') >= 0);
  T('T27 第二轮才是真正的角色', order.length >= 2 && order[1].indexOf('剧情转场') === -1);
  const msgs = getConv(w).history.filter(function(m){ return m.role === 'ai' && m.text; });
  T('T27 转场的回复排在角色之前', msgs.length >= 2 && msgs[0].speaker === '转场');
}

/* ================= T28 v0.4.8 费用按接口真实用量 ================= */
async function t28(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    cv.selectedNext = [11];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  $(d, '.conv-item').click();
  streamQueue.push([
    'data: {"choices":[{"delta":{"content":"好的"}}]}\n\n',
    'data: {"choices":[],"usage":{"prompt_tokens":1200,"completion_tokens":300,"total_tokens":1500}}\n\n',
    'data: [DONE]\n\n'
  ]);
  jsonQueue.push({ choices:[{ message:{ content:'{}' } }] });
  $(d, '#input').value = '在吗';
  $(d, '#btnSend').click();
  await tick(40);
  const cv = getConv(w);
  T('T28 记录真实输入 tokens', cv.usageIn === 1200);
  T('T28 记录真实输出 tokens', cv.usageOut === 300);
  T('T28 记录调用次数', cv.usageCalls === 1);
  const msg = cv.history.filter(function(m){ return m.speakerId === 11 && m.text; })[0];
  T('T28 本条消息也记下用量', !!msg && msg.usage && msg.usage.in === 1200 && msg.usage.out === 300);

  // 费用面板优先显示真实用量
  $(d, '#btnMore').click();
  d.querySelector('#fabMenu [data-act="cost"]').click();
  const txt = $(d, '#costBody').textContent;
  T('T28 费用面板显示实际 tokens', txt.indexOf('实际输入 tokens') >= 0 && txt.indexOf('1,200') >= 0);
  T('T28 费用面板显示调用次数', txt.indexOf('接口调用次数') >= 0);
  T('T28 费用按真实用量折算', txt.indexOf('实际费用') >= 0);
  $(d, '#costCancel').click();
}

/* ================= T29 v0.4.8 垃圾桶清理 ================= */
async function t29(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    w.localStorage.setItem('ds_convs', JSON.stringify([seedConv()]));
    w.localStorage.setItem('ds_trash', JSON.stringify([
      { id:9001, kind:'card', name:'阿离', at:Date.now(), data:{ id:9001, name:'阿离', avatar:{mode:'svg',value:''}, persona:'', memory:'', keywords:[] } },
      { id:9002, kind:'world', name:'苍梧界', at:Date.now(), data:{ id:9002, name:'苍梧界', avatar:{mode:'svg',value:''}, world:'', keywords:[] } }
    ]));
  });
  const w = dom.window, d = w.document;
  $(d, '#btnTrash').click();
  T('T29 垃圾桶两条记录', d.querySelectorAll('#trashList .trash-row').length === 2);
  T('T29 有全部清理按钮', !!$(d, '#btnTrashClear'));
  T('T29 每条都有单独删除按钮', d.querySelectorAll('#trashList [data-act="purge"]').length === 2);

  d.querySelectorAll('#trashList [data-act="purge"]')[0].click();
  T('T29 单个删除弹应用内确认窗', !$(d, '#confirmModal').classList.contains('hidden') && $(d, '#cmTitle').textContent.indexOf('彻底删除') >= 0);
  $(d, '#cmCancel').click();
  T('T29 取消后记录还在', d.querySelectorAll('#trashList .trash-row').length === 2);

  d.querySelectorAll('#trashList [data-act="purge"]')[0].click();
  $(d, '#cmYes').click();
  T('T29 单个删除后只剩一条', d.querySelectorAll('#trashList .trash-row').length === 1);
  T('T29 单个删除已落盘', JSON.parse(w.localStorage.getItem('ds_trash')).length === 1);

  $(d, '#btnTrashClear').click();
  T('T29 全部清理需二次确认', !$(d, '#confirmModal').classList.contains('hidden') && $(d, '#cmDesc').textContent.indexOf('1 项') >= 0);
  T('T29 全部清理要等倒计时（更重的操作）', $(d, '#cmYes').disabled === true);
  $(d, '#cmYes').disabled = false;
  $(d, '#cmYes').click();
  T('T29 全部清理后垃圾桶为空', JSON.parse(w.localStorage.getItem('ds_trash')).length === 0 && $(d, '#trashList').textContent.indexOf('垃圾桶是空的') >= 0);
}

/* ================= T30 v0.4.8 私聊开场白 ================= */
async function t30(){
  const dom = boot(function(w){
    w.localStorage.setItem('ds_settings', settingsJson());
    const now = Date.now();
    const ai = { id:11, name:'小智', avatar:{mode:'svg', value:''}, persona:'科学家。', present:true, memory:'', keywords:[], role:'minor', firstMes:'嗨，今天想聊点什么？' };
    w.localStorage.setItem('ds_convs', JSON.stringify([{ id:1001, mode:'dm', name:'私聊 1', chars:[ai], history:[], selectedNext:[], randomOrder:false,
      world:'', player:'', apiKey:'', avatar:null, autoMemory:true, summary:'', summaryTs:0, autoSummary:0, maxReplyLen:0,
      relations:[], relationsTs:0, createdAt:now, lastActiveAt:now }]));
  });
  const w = dom.window, d = w.document;
  T('T30 私聊没有「转场」角色', !hasTrans(getConv(w)));
  $(d, '.conv-item').click();
  $(d, '#btnGroupSettings').click();
  T('T30 智能体页签有开场白框', !!$(d, '#dmFirstMes'));
  T('T30 开场白回填', $(d, '#dmFirstMes').value === '嗨，今天想聊点什么？');
  T('T30 有重发开场白按钮', !!$(d, '#btnDmFirstMes'));
  $(d, '#dmFirstMes').value = '（我打了个哈欠）早上好呀。';
  $(d, '#btnDmFirstMes').click();
  await tick();
  const cv = getConv(w);
  T('T30 重发开场白写入一条 AI 消息', cv.history.length === 1 && cv.history[0].speakerId === 11 && cv.history[0].text.indexOf('早上好') >= 0);
  T('T30 重发后设置弹窗关闭', $(d, '#groupSettingsModal').classList.contains('hidden'));
}

/* ================= T31 v0.4.8 返回键先关图片查看 ================= */
async function t31(){
  const dom = boot(function(w){
    w.__backCb = null;
    w.Capacitor = {
      getPlatform: function(){ return 'android'; },
      isNativePlatform: function(){ return true; },
      Plugins: { App: { addListener: function(ev, cb){ if(ev === 'backButton') w.__backCb = cb; } } }
    };
    w.localStorage.setItem('ds_settings', settingsJson());
    const cv = seedConv();
    const now = Date.now();
    cv.history = [{ id:101, speakerId:'user', speaker:'我', role:'user', text:'看图', images:[{ name:'a.png', url:'data:image/png;base64,iVBORw0KGgo=' }], time:now, status:'done' }];
    w.localStorage.setItem('ds_convs', JSON.stringify([cv]));
  });
  const w = dom.window, d = w.document;
  T('T31 原生壳挂了返回键监听', typeof w.__backCb === 'function');
  T('T31 原生壳标记 html.native', d.documentElement.classList.contains('native'));
  $(d, '.conv-item').click();
  $(d, '.msg[data-id="101"] .msg-imgs img').click();
  T('T31 图片查看打开', !$(d, '#imgView').classList.contains('hidden'));
  w.__backCb();
  T('T31 返回键先关图片查看', $(d, '#imgView').classList.contains('hidden'));
  T('T31 返回键没有把聊天退掉', !!$(d, '.msg[data-id="101"]'));
}

/* ================= T32 v0.4.8 酒馆 png 编解码（纯函数往返） ================= */
async function t32(){
  const names = ['crcTable','crc32','adler32','deflateStore','pngChunk','latin1Bytes','latin1Str','utf8Bytes','utf8Str','bytesToBase64','base64ToBytes','pngEncode','pngReadChunks','pngEmbeddedJson','cardToST','stToCard','worldToST','stToWorld'];
  let src = 'var _crcTab = null;\n';
  const missing = [];
  names.forEach(function(n){
    const m = APP_SCRIPT.match(new RegExp('function ' + n + '\\([\\s\\S]*?\\n\\}'));
    if(!m){ missing.push(n); return; }
    src += m[0] + '\n';
  });
  T('T32 全部 png 函数都能取到源码', missing.length === 0);
  if(missing.length) return;
  src += 'return { pngEncode:pngEncode, pngReadChunks:pngReadChunks, pngEmbeddedJson:pngEmbeddedJson, cardToST:cardToST, stToCard:stToCard, worldToST:worldToST, stToWorld:stToWorld, crc32:crc32, deflateStore:deflateStore, utf8Bytes:utf8Bytes, bytesToBase64:bytesToBase64 };';
  const M = new Function(src)();

  // --- PNG 编解码往返 ---
  const W = 3, H = 2;
  const rgba = new Uint8Array(W * H * 4);
  for(let i = 0; i < W * H; i++){ rgba[i*4] = 10 * i; rgba[i*4+1] = 20; rgba[i*4+2] = 30; rgba[i*4+3] = 255; }
  const card = { name:'阿离', persona:'冷面剑客', firstMes:'……你来了。', keywords:[{ key:'暗器', detail:'一手好暗器' }] };
  const b64 = M.bytesToBase64(M.utf8Bytes(JSON.stringify(M.cardToST(card))));
  const png = M.pngEncode(W, H, rgba, [{ keyword:'chara', text:b64 }]);
  T('T32 产出的是合法 PNG（八字节签名）', png[0] === 137 && png[1] === 80 && png[2] === 78 && png[3] === 71);
  const info = M.pngReadChunks(png);
  T('T32 能读回宽高', info && info.width === W && info.height === H);
  const back = M.pngEmbeddedJson(info);
  T('T32 能读回嵌入的卡片数据', !!back && back.data && back.data.name === '阿离');

  // --- 卡片映射往返 ---
  const st = M.cardToST(card);
  T('T32 导出用酒馆 v2 规格', st.spec === 'chara_card_v2' && !!st.data);
  T('T32 人设进 description、开场白进 first_mes', st.data.description === '冷面剑客' && st.data.first_mes === '……你来了。');
  T('T32 关键词进 tags', st.data.tags[0] === '暗器');
  const rt = M.stToCard(st);
  T('T32 卡片往返：名字 / 人设 / 开场白都在', rt.name === '阿离' && rt.persona === '冷面剑客' && rt.firstMes === '……你来了。');
  T('T32 卡片往返：关键词详情也保留', rt.keywords.length === 1 && rt.keywords[0].key === '暗器' && rt.keywords[0].detail === '一手好暗器');
  const alien = M.stToCard({ spec:'chara_card_v2', data:{ name:'外来角色', description:'描述', personality:'性格', scenario:'场景', first_mes:'你好', tags:['标签A'] } });
  T('T32 认得别家酒馆卡的字段', alien.name === '外来角色' && alien.persona.indexOf('描述') >= 0 && alien.persona.indexOf('性格：性格') >= 0 && alien.persona.indexOf('场景：场景') >= 0 && alien.firstMes === '你好');

  // --- 世界书往返 + 酒馆原生世界书 ---
  const wld = { name:'苍梧界', world:'灵气稀薄的大陆。', keywords:[{ key:'苍梧', detail:'主大陆' }] };
  T('T32 世界书往返', M.stToWorld(M.worldToST(wld)).world === '灵气稀薄的大陆。');
  const native = M.stToWorld({ entries: { '0': { keys:['苍梧','大陆'], content:'此地灵气稀薄。' }, '1': { keys:[], content:'另有隐世宗门。' } } });
  T('T32 认得酒馆原生世界书 entries', !!native && native.world.indexOf('【苍梧 / 大陆】') >= 0 && native.world.indexOf('另有隐世宗门。') >= 0);
  T('T32 原生世界书关键词也带出来', native.keywords.length === 2 && native.keywords[0].key === '苍梧');
  T('T32 缺时间戳的 usage 不会算错（结构体完好）', M.deflateStore(new Uint8Array([1,2,3]))[0] === 0x78);
}

/* 早期版本把角色和消息分开保存。模拟配额不足，再从相同的存档重试。 */
function t33(){
  const chars = JSON.stringify([{id:7, name:'旧角色', memory:'约好看日落'}]);
  const history = JSON.stringify([{id:8, speakerId:7, speaker:'旧角色', text:'黄昏见。', status:'done'}]);
  const failed = boot(function(w){
    w.localStorage.ds_chars = chars;
    w.localStorage.ds_history = history;
    w.localStorage.ds_board_tut = '25';
    const write = w.Storage.prototype.setItem;
    w.Storage.prototype.setItem = function(key, value){
      if(key === 'ds_convs') throw new w.DOMException('quota', 'QuotaExceededError');
      write.call(this, key, value);
    };
    w.console.error = function(){};
  });
  const snapshot = Object.assign({}, failed.window.localStorage);
  T('T33 写入失败，原记录仍可重试', snapshot.ds_chars === chars && snapshot.ds_history === history && !snapshot.ds_convs);
  T('T33 配额不足有可见反馈', failed.window.document.querySelector('#toast').textContent.includes('存档失败'));
  failed.window.close();
  const migrated = boot(function(w){ Object.assign(w.localStorage, snapshot); });
  const w = migrated.window;
  const cv = getConv(w);
  T('T33 教程已读也会持久化旧存档', cv && firstReal(cv).memory === '约好看日落' && cv.history[0].text === '黄昏见。');
  T('T33 迁移成功后清理旧键', !w.localStorage.ds_chars && !w.localStorage.ds_history);
  w.close();
}

/* 私聊智能体头像和会话头像使用两个独立的选择器。 */
function t34(){
  const dom = boot(function(w){ w.localStorage.ds_settings = settingsJson(); });
  const w = dom.window, d = w.document;
  $(d, '#newConvMenu [data-act="dm"]').click();
  $(d, '#btnGroupSettings').click();
  $(d,'#dmName').value='阿星';
  $(d, '#dmEmojiGrid [data-idx="4"]').click();
  $(d, '#gsTabs [data-tab="world"]').click();
  $(d, '#gsAvTabs [data-tab="upload"]').click();
  T('T34 切换会话头像上传保留智能体选择状态', !$(d, '#dmEmojiGrid').parentNode.classList.contains('hidden'));
  $(d, '#gsAvTabs [data-tab="default"]').click();
  T('T34 会话只提供默认和上传', !$(d,'#gsEmojiGrid') && d.querySelectorAll('#gsAvTabs button').length === 2);
  $(d, '#gsSave').click();
  const dm = allConvs(w).find(cv => cv.mode === 'dm');
  T('T34 分别保存会话和智能体头像', dm.avatar === null && !!dm.chars[0].avatar.value);
  $(d, '#btnGroupSettings').click();
  T('T34 恢复头像时互不影响', $(d,'#dmEmojiGrid .selected').dataset.idx === '4' && $(d,'#gsAvTabs .active').dataset.tab === 'default');
  w.close();
}

async function t35(){
  const dom = boot(function(w){
    const cv = seedConv();
    cv.model = '旧版未启用的单独模型';
    w.localStorage.ds_convs = JSON.stringify([cv]);
    w.localStorage.ds_settings = settingsJson();
  });
  const w = dom.window, d = w.document;
  $(d,'#btnSettings').click();
  const trigger = $(d,'#settingsView .discover');
  const choices = $(d,'#settingsView .model-results');
  const model = $(d,'#stModelText');
  jsonQueue.push({data:[{id:'alpha'},{id:'beta'},{id:'alpha'},{}]});
  trigger.click();
  await tick(2);
  T('T35 全局模型识别使用基础地址', fetchLog[0].url === 'https://api.deepseek.com/v1/models');
  T('T35 去重并保留手填值', choices.children.length === 2 && model.value === 'deepseek-v4-flash');
  choices.firstChild.click();
  $(d,'#stSave').click();
  T('T35 保存模型', JSON.parse(w.localStorage.ds_settings).model === 'alpha');
  $(d,'#btnGroupSettings').click();
  $(d,'#gsTabs [data-tab=api]').click();
  T('T35 会话只选择已存模型',!$(d,'#gsApiBase') && !$(d,'#gsApiKey') && !$(d,'#groupSettingsModal .discover') && $(d,'#gsModel').getAttribute('aria-haspopup')==='dialog');
  T('T35 旧版未启用的模型保持继承',$(d,'#gsModel').value==='' && $(d,'#gsModel').textContent.includes('alpha'));
  $(d,'#gsClose').click();
  $(d,'#btnSettings').click();
  $(d,'#stAdd').click();
  const address=$(d,'#stBaseUrl');
  address.value='https://other.test/v1';
  $(d,'#stKey').value='dummy';
  jsonQueue.push({data:[{id:'stale'}]});
  trigger.click();
  address.value='https://other.test/v2';
  address.dispatchEvent(new w.Event('input'));
  await tick(2);
  T('T35 过期响应无法覆盖新表单',choices.hidden && !choices.children.length && !trigger.disabled);
  jsonQueue.push({data:[]});
  trigger.click();
  await tick(2);
  T('T35 独立接口空列表可手填',fetchLog[2].url==='https://other.test/v2/models' && choices.hidden && !model.value);
  model.value='beta';
  $(d,'#stSave').click();
  $(d,'#btnGroupSettings').click();
  const profiles=JSON.parse(w.localStorage.ds_settings).profiles;
  T('T35 两组模型均已保存',profiles.length===2 && profiles[0].model==='alpha' && profiles[1].model==='beta' && profiles[1].apiKey==='dummy');
  const help = $(d,'#groupSettingsModal .help-toggle[aria-label^="开场白"]');
  const list = help.parentElement.nextElementSibling;
  T('T35 开场白说明默认折叠', list.hidden && list.textContent.includes('重发开场白'));
  help.click();
  T('T35 展开开场白说明', !list.hidden && help.getAttribute('aria-expanded') === 'true');
  $(d,'#gsClose').click();
  T('T35 关闭设置复位提示', list.hidden && choices.hidden);
  w.close();
}

/* 重启后用实际发出的聊天请求核对模型选择，不只检查表单。 */
async function t36(){
  for(const mode of ['chat','story','dm','plain']){
    const dom = boot(function(w){
      const cv = seedConv();
      cv.mode = mode;
      cv.model = 'legacy-unused';
      w.localStorage.ds_settings = settingsJson();
      w.localStorage.ds_convs = JSON.stringify([cv]);
    });
    const w = dom.window, d = w.document;
    const model = 'choice-' + mode;
    $(d,'#btnSettings').click();
    $(d,'#stAdd').click();
    $(d,'#stKey').value='dummy';
    $(d,'#stBaseUrl').value='https://other.test/v1';
    $(d,'#stModelText').value=model;
    $(d,'#stSave').click();
    $(d,'#btnGroupSettings').click();
    $(d,'#gsTabs [data-tab=api]').click();
    $(d,'#gsModel').click();
    $(d,'#modelOptions button:nth-child(3)').click();
    $(d,'#gsSave').click();
    const snapshot = Object.assign({},w.localStorage);
    w.close();
    const restored = boot(win=>Object.assign(win.localStorage,snapshot)).window;
    const doc = restored.document;
    async function send(){
      const start = fetchLog.length;
      streamQueue.push(['data: {"choices":[{"delta":{"content":"好。"}}]}\n\ndata: [DONE]\n\n']);
      $(doc,'#input').value = '@小智 你好';
      $(doc,'#btnSend').click();
      await tick();
      return fetchLog.slice(start).find(req=>req.body.stream);
    }
    const chosen = await send();
    T('T36 '+mode+' 重启后使用所选模型与对应接口', chosen && chosen.body.model === model && chosen.url === 'https://other.test/v1/chat/completions');
    const tools = Array.from(doc.querySelectorAll('.msg.user .msg-tool'));
    T('T36 '+mode+' 消息操作仅显示图标且有可访问名称', tools.length === 4 && tools.every(b=>b.querySelector('svg') && !b.textContent.trim() && b.getAttribute('aria-label')));
    $(doc,'#btnGroupSettings').click();
    $(doc,'#gsTabs [data-tab=api]').click();
    $(doc,'#gsModel').click();$(doc,'#modelOptions button').click();
    T('T36 '+mode+' 会话不可识别模型',!$(doc,'#groupSettingsModal .discover'));
    $(doc,'#gsSave').click();
    const inherited = await send();
    T('T36 '+mode+' 清空后恢复全局模型', inherited && inherited.body.model === 'deepseek-v4-flash' && !getConv(restored).useGlobalKeyModel);
    restored.close();
  }
}

/* 启动脚本必须在主应用与存档初始化之前设置主题。 */
function t37(){
  const early = html.split('</head>')[0].match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
  for(const theme of ['default','dark','scroll','unknown']){
    const {window:w} = new JSDOM('<html></html>',{url:'https://localhost/',runScripts:'outside-only'});
    w.localStorage.ds_settings = JSON.stringify({theme});
    w.eval(early);
    const expected = ['dark','scroll'].includes(theme) ? theme : undefined;
    T('T37 首帧主题 '+theme, w.document.documentElement.dataset.theme === expected);
    w.close();
  }
}

/* v0.5.1：完整存档与上下文游标分离、旧记忆进度修复、交互偏好。 */
async function t38(){
  const response = content => ({choices:[{message:{content}}]});
  const old = seedConv(); old.mode='dm'; old.chars[0].lastMemAt=900;
  old.history = Array.from({length:120},(_,i)=>({id:2000+i,status:'done',speakerId:i%2?11:'user',speaker:i%2?'小智':'我',text:'第'+i+'条测试消息'}));
  old.calAt=120; old.worldMemAt=60;
  const dom=boot(w=>{w.localStorage.ds_convs=JSON.stringify([old]);w.localStorage.ds_settings=settingsJson()});
  const w=dom.window,d=w.document;
  T('T38 长记录按页挂载',d.querySelectorAll('.msg[data-id]').length===48);
  T('T38 旧档超出历史的记忆进度已恢复',getConv(w).chars[0].lastMemAt===0);
  T('T38 标题仅显示百分比',/^\d+(\.\d+)?%$/.test($(d,'#btnSummary').textContent));
  $(d,'#btnSummary').click();jsonQueue.push(response('私人总结甲'));$(d,'#btnSumManual').click(); await tick();
  const saved=getConv(w);
  T('T38 压缩保留全部原始消息',JSON.stringify(saved.history)===JSON.stringify(old.history));
  T('T38 持久化上下文起点与总结进度',saved.contextStart===112 && saved.summaryThrough===120 && saved.summary==='私人总结甲');
  const snapshot=Object.assign({},w.localStorage);w.close();
  const restored=boot(w=>Object.assign(w.localStorage,snapshot)).window,doc=restored.document;
  T('T38 重载仍有完整历史',getConv(restored).history.length===120);
  $(doc,'#fabMenu [data-act=search]').click();const query=$(doc,'#searchInput');query.value='第0条测试消息';query.dispatchEvent(new restored.Event('input'));
  $(doc,'#searchResults .search-item').click();
  T('T38 压缩后可搜索定位早期记录',!!$(doc,'.msg[data-id="2000"].highlight'));
  async function send(text,mem){
    streamQueue.push(['data: {"choices":[{"delta":{"content":"好"}}]}\n\ndata: [DONE]\n\n']);
    jsonQueue.push(mem);$(doc,'#input').value=text;$(doc,'#btnSend').click();await tick();
  }
  await send('再来一轮',response(''));
  const prompt=JSON.stringify(fetchLog.find(f=>f.body.stream).body.messages);
  T('T38 上下文发送保留的八条和新增消息',prompt.includes('第112条测试消息') && !prompt.includes('第111条测试消息') && prompt.includes('再来一轮') && !prompt.includes('私人总结甲'));
  T('T38 空结果不推进进度',firstReal(getConv(restored)).lastMemAt===0);
  await send('接着聊',response('提炼出的新记忆'));
  T('T38 下轮重试后写入个人记忆',firstReal(getConv(restored)).memory==='提炼出的新记忆' && firstReal(getConv(restored)).lastMemAt===62);
  $(doc,'#btnSummary').click(); jsonQueue.push(response('私人总结乙'));$(doc,'#btnSumManual').click();await tick();
  const second=JSON.stringify(fetchLog.at(-1).body.messages);
  T('T38 再次总结只读取旧总结和增量',second.includes('私人总结甲') && second.includes('接着聊') && !second.includes('第119条测试消息'));
  T('T38 第二次压缩也没有删除记录',getConv(restored).history.length===124 && getConv(restored).contextStart===116);
  $(doc,'#sumClose').click();$(doc,'#btnSettings').click();
  T('T38 全局设置为侧栏内页而非弹窗',!!$(doc,'.conv-panel > #settingsView:not(.hidden)') && !$(doc,'.modal-overlay:not(.hidden)') && $(doc,'#btnSettings').classList.contains('on'));
  $(doc,'#stThemeOpts [data-theme=dark]').click();$(doc,'#btnWorlds').click();
  T('T38 侧栏切换取消预览',!doc.documentElement.hasAttribute('data-theme') && $(doc,'#settingsView').classList.contains('hidden') && !$(doc,'#worldView').classList.contains('hidden'));
  $(doc,'#btnSettings').click();$(doc,'#stBack').click();
  T('T38 全局设置返回来源页面',!$(doc,'#worldView').classList.contains('hidden'));
  $(doc,'#btnConvs').click();$(doc,'#btnSettings').click();
  T('T38 默认完整动画',doc.documentElement.dataset.motion==='full');
  $(doc,'#stMotion [data-motion=less]').click();$(doc,'#stCancel').click();
  T('T38 取消还原动画设置',doc.documentElement.dataset.motion==='full');
  $(doc,'#btnSettings').click();$(doc,'#stMotion [data-motion=off]').click();$(doc,'#stThinkLevel [data-lv=low]').click();$(doc,'#stSave').click();
  $(doc,'#newConvMenu [data-act=story]').click();
  T('T38 动画设置和新会话默认思考独立保存',JSON.parse(restored.localStorage.ds_settings).motion==='off' && allConvs(restored).at(-1).thinkLevel==='low' && getConv(restored).thinkLevel==='high');
  restored.close();
}

function t39(){
  const w=boot(win=>{
    win.localStorage.ds_settings=settingsJson();
    win.localStorage.ds_cards=JSON.stringify([{id:51,name:'北辰',firstMes:'你好。',persona:'领航员'},{id:52,name:'远星'}]);
  }).window;
  const d=w.document;
  $(d,'#newConvMenu [data-act=dm]').click();
  $(d,'#input').value='测试';
  $(d,'#btnSend').click();
  T('T39 空私聊保留草稿且不发请求',!fetchLog.length && $(d,'#input').value==='测试' && !allConvs(w).at(-1).history.length);
  T('T39 提示用户先配置智能体',!$(d,'#groupSettingsModal').classList.contains('hidden'));
  $(d,'#gsImportCardDm').click();
  $(d,'#cardPickList [data-id="51"]').click();
  const ai=allConvs(w).at(-1).chars[0];
  T('T39 空私聊导入角色卡',ai && ai.name==='北辰' && ai.persona==='领航员' && ai.firstMes==='你好。');
  T('T39 不会误触发覆盖确认',$(d,'#dmCardModal').classList.contains('hidden'));
  $(d,'#gsSave').click();
  $(d,'#btnTavern').click();
  $(d,'#tavernCardPick').click();
  T('T39 应用内选择资料',!$(d,'#innPicker').classList.contains('hidden') && d.querySelectorAll('.inn-option').length===2);
  $(d,'#innSearch').value='远';
  $(d,'#innSearch').dispatchEvent(new w.Event('input'));
  T('T39 筛选资料',d.querySelectorAll('.inn-option').length===1);
  $(d,'.inn-option').click();
  T('T39 选择后保留正确的角色卡',$(d,'#tavernCardPick').value==='52' && $(d,'#innPicker').classList.contains('hidden'));
  $(d,'#tavernCardPick').click();
  $(d,'#innSearch').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  T('T39 取消保持选项不变',$(d,'#tavernCardPick').value==='52' && $(d,'#innPicker').classList.contains('hidden'));
  w.close();
}

async function t40(){
  const calls=[];
  let complete, downloads=0;
  const w=boot(win=>{
    const cv=seedConv();
    cv.name='星河:码头'; cv.apiKey='private-test-key'; cv.chars[0].memory='明天见🌙';
    cv.history=[{id:12,speakerId:'user',text:'车站见',status:'done'}];
    win.localStorage.ds_convs=JSON.stringify([cv]);
    win.localStorage.ds_cards=JSON.stringify([{id:14,name:'小苏',persona:'向导'}]);
    win.Capacitor={getPlatform:()=>'android', Plugins:{FileExport:{save:opts=>{
      calls.push(opts);
      return new Promise(resolve=>{complete=resolve;});
    }}}};
    // The embedded gallery also creates page-local WebP URLs. Only count export blobs.
    win.URL.createObjectURL=blob=>{if(blob.type!=='image/webp') downloads++; return 'blob:test';};
  }).window;
  const d=w.document, btn=$(d,'#gsExport'), message=()=>$(d,'#gsTransferMsg').textContent;
  $(d,'.conv-item').click(); $(d,'#btnGroupSettings').click(); $(d,'#gsTabs [data-tab=important]').click();
  btn.click(); btn.click();
  T('T40 安卓只请求一次保存并等待回执',calls.length===1 && btn.disabled && !/已保存|已导出/.test(message()));
  const backup=JSON.parse(calls[0].data);
  T('T40 文件名、历史、角色记忆正确',calls[0].name==='梦语-记忆-星河_码头.json' && backup.__mengyu_backup__ && backup.conv.history[0].text==='车站见' && firstReal(backup.conv).memory==='明天见🌙');
  T('T40 会话密钥只留在本机模型库',!calls[0].data.includes('private-test-key') && !JSON.parse(calls[0].data).conv.profileId && JSON.parse(w.localStorage.ds_settings).profiles.find(p=>p.id===getConv(w).profileId).apiKey==='private-test-key');
  complete({cancelled:true}); await tick(1);
  T('T40 取消不显示成功且可以重试',!btn.disabled && message().includes('取消') && !/已保存|已导出/.test(message()));
  btn.click(); complete({saved:true,name:'新名称 (1).json'}); await tick(1);
  T('T40 使用系统返回的最终名称',message().includes('已保存') && message().includes('新名称 (1).json'));
  const plugin=w.Capacitor.Plugins.FileExport;
  plugin.save=async()=>{throw Error('写入失败');};
  btn.click(); await tick(1);
  T('T40 写入失败清除先前成功消息',message().includes('写入失败') && !message().includes('已保存') && !btn.disabled);
  plugin.save=async()=>({}); btn.click(); await tick(1);
  T('T40 缺少回执不算成功',message().includes('失败'));
  delete w.Capacitor.Plugins.FileExport; btn.click(); await tick(1);
  T('T40 安卓插件缺失时禁止降级为无效下载',message().includes('更新') && downloads===0);
  w.Capacitor.Plugins.FileExport=plugin;
  plugin.save=async opts=>{calls.push(opts); return {cancelled:true};};
  $(d,'#gsSave').click(); $(d,'#btnCards').click(); $(d,'#cardGrid [data-act=export]').click(); $(d,'#btnExportJson').click();
  await tick(1);
  T('T40 角色卡也走原生保存且支持取消',calls.at(-1).name==='梦语-角色卡-小苏.json' && JSON.parse(calls.at(-1).data).__mengyu_card__ && $(d,'#toast .toast-txt').textContent.includes('取消'));
  delete w.Capacitor;
  $(d,'#btnGroupSettings').click(); $(d,'#gsTabs [data-tab=important]').click();
  let close, written;
  w.showSaveFilePicker=async opts=>({name:opts.suggestedName,createWritable:async()=>({
    write:async blob=>{written=blob;},close:()=>new Promise(resolve=>{close=resolve;})
  })});
  btn.click(); await tick(1);
  T('T40 网页等待文件关闭后才报告成功',btn.disabled && written.type==='application/json' && !message().includes('已保存'));
  close(); await tick(1);
  T('T40 网页保存后显示文件名',!btn.disabled && message().includes('星河_码头.json'));
  w.showSaveFilePicker=async()=>{throw new w.DOMException('cancel','AbortError');};
  btn.click(); await tick(1);
  T('T40 网页取消不会再触发下载',message().includes('取消') && downloads===0);
  delete w.showSaveFilePicker;
  d.addEventListener('click', e=>{ if(e.target.download) e.preventDefault(); });
  btn.click();
  T('T40 旧浏览器发起下载不冒充保存成功',downloads===1 && message().includes('确认') && !/已保存|已导出/.test(message()));
  w.close();
}

/* v0.5.3: exercise UI switches and inspect real prompt construction in the embedded Wasm. */
async function t41(){
  const w=boot(win=>{win.localStorage.ds_settings=settingsJson();}).window;
  const d=w.document, click=s=>$(d,s).click(), visible=s=>Array.from(d.querySelectorAll(s)).filter(b=>b.style.display!=='none');
  const latest=()=>allConvs(w).at(-1);
  click('#btnNewConv');click('[data-act=plain]');
  T('T41 无需人物即可聊天',latest().mode==='plain' && !latest().chars.length && !latest().maxReplyLen);
  T('T41 三种模式联网默认值',latest().webSearch && !getConv(w).webSearch && JSON.parse(w.localStorage.ds_settings).webSearch);
  T('T41 主页搜索框显示会话数量',$(d,'.conv-filter #convTotal').textContent==='2' && !$(d,'.conv-section'));
  click('#btnGroupSettings');
  T('T41 精简设置',visible('#gsTabs button').map(b=>b.dataset.tab).join()==='api,important' && $(d,'#gsTabs .active').dataset.tab==='api');
  T('T41 API 页显示默认上下文 1M',$(d,'#gsCapabilities').textContent.includes('1M'));
  click('#gsClose');
  T('T41 四个聊天工具',visible('#fabMenu .fab-item').map(b=>b.dataset.act).join()==='search,cost,image,attach');
  let queries=[];
  w.dreamSearch={request:async(engine,q)=>{
    queries.push(q);
    return '<rss><channel><item><title>海岛博物馆</title><link>https://museum.example.org/hours</link><description>周三开馆</description></item>'+
      '<item><title>无效网址</title><link>javascript:alert(1)</link><description>忽略此项</description></item></channel></rss>';
  }};
  async function send(text){
    streamQueue.push(['data: '+JSON.stringify({choices:[{delta:{content:'答复'.repeat(180)}}]})+'\n\ndata: [DONE]\n\n']);
    $(d,'#input').value=text; click('#btnSend'); await tick(6);
    return fetchLog.at(-1).body.messages;
  }
  await send('私密话题，不需要查询');
  T('T41 用户明确不要求搜索时不发检索词',queries.length===0);
  const messages=await send('搜索 海岛博物馆 开放时间');
  T('T41 搜索仅传检索词',queries.length===2 && queries.every(q=>q==='海岛博物馆 开放时间'));
  T('T41 真实摘要进入上下文',messages.some(m=>m.content.includes('周三开馆')) && !JSON.stringify(messages).includes('javascript:'));
  T('T41 无剧情引导、日期推演、记忆请求和截断',!JSON.stringify(messages).includes('神态') && fetchLog.length===2 && latest().history.at(-1).text.length===360);
  T('T41 来源可展开、保存、与字数分开',$(d,'.web-sources summary') && latest().history.at(-1).search.results.length===1 && !$(d,'.bubble .msg-count'));
  click('.web-sources button');
  T('T41 打开网页需确认',$(d,'#linkDesc').textContent.includes('museum.example.org'));
  click('#linkCancel');
  click('#btnGroupSettings');click('#gsWebSearch');click('#gsSave');
  await send('搜索 这些内容不应外传');
  T('T41 会话禁用联网',queries.length===2 && !latest().webSearch);
  click('#btnGroupSettings');click('#gsWebSearch');click('#gsSave');
  click('#btnSettings');click('#stWebSearch');click('#stSave');
  await send('搜索 全局禁用');
  T('T41 全局关闭不覆盖会话偏好',queries.length===2 && latest().webSearch);
  click('#btnNewConv');click('[data-act=dm]');
  T('T41 私聊默认不联网',!latest().webSearch);
  w.close();
}
async function t42(){
  const w=boot(win=>{
    const cv=seedConv();
    cv.mode='plain';cv.chars=[];cv.history=Array.from({length:52},(_,i)=>({
      id:500+i,speakerId:i%2?'assistant':'user',speaker:i%2?'AI':'我',
      text:i?'第'+i+'句':'第一轮的暗号是云雀',status:'done'
    }));
    cv.history[50].images=[{url:'data:image/png;base64,AAAA'}];
    win.localStorage.ds_settings=settingsJson();
    win.localStorage.ds_convs=JSON.stringify([cv]);
  }).window;
  const d=w.document, click=s=>$(d,s).click();
  async function ask(){
    streamQueue.push(['data: {"choices":[{"delta":{"content":"回复"}}]}\n\ndata: [DONE]\n\n']);
    $(d,'#input').value='联系前文，再看上图。';click('#btnSend');await tick(6);
    return JSON.stringify(fetchLog.at(-1).body.messages);
  }
  const request=await ask();
  T('T42 默认上下文超过 40 条且保留图文',request.includes('第一轮的暗号是云雀') && request.includes('data:image/png;base64,AAAA') && request.includes('结合前文'));
  click('#btnSettings');
  T('T42 文本和图片默认勾选',$(d,'#stImage').checked && $(d,'#stText').checked);
  click('#stImage');click('#stSave');
  const noImage=await ask();
  T('T42 图片开关生效且旧图不丢失',!noImage.includes('base64') && noImage.includes('未接收图片内容') && getConv(w).history[50].images[0].url.endsWith('AAAA'));
  click('#btnGroupSettings');$(d,'#gsCtxLen').value='50';click('#gsSave');
  const small=await ask();
  T('T42 手改长度裁去早期消息但保留原记录',!small.includes('云雀') && small.includes('联系前文') && getConv(w).history[0].text.includes('云雀'));
  click('#btnSettings');click('#stAdd');
  T('T42 新增模型独立使用 1M 和双输入',$(d,'#stCtxLen').value==='1M' && $(d,'#stImage').checked);
  $(d,'#stModelText').value='测试';$(d,'#stCtxLen').value='256K';click('#stDefault');click('#stSave');
  const set=JSON.parse(w.localStorage.ds_settings);
  T('T42 切默认保留各自能力与长度',set.model==='测试' && set.ctxLen===256000 && !set.profiles[0].image && set.profiles[0].ctxLen===1000000 && set.profiles[1].image);
  click('#btnSettings');click('#stRemove');click('#stCancel');
  T('T42 取消删除不修改存档',JSON.parse(w.localStorage.ds_settings).profiles.length===2);
  w.close();
}
async function t43(){
  const w=boot(win=>{
    const cv=seedConv();
    cv.chars[0].avatar={mode:'emoji',value:'猫'};
    win.localStorage.ds_settings=settingsJson();
    win.localStorage.ds_convs=JSON.stringify([cv]);
  }).window;
  const d=w.document,click=s=>$(d,s).click();
  click('#btnGroupSettings');click('#gsMemberList [data-id="11"] [data-act=edit]');click('#emAvReset');click('#emSave');
  T('T43 只重置所选人物头像',firstReal(getConv(w)).avatar.mode==='portrait' && firstReal(getConv(w)).persona.includes('科学家'));
  const catalog=require('../web/art/catalog.json');
  const people=Object.keys(catalog.female).concat(Object.keys(catalog.male));
  T('T43 头像库保留男女各八个存档标识', ['female','male'].every((kind,i)=>
    Array.from({length:8},(_,n)=>(i?'m':'f')+'0'+(n+1)).every(id=>Object.hasOwn(catalog[kind],id))));
  for(const selector of ['#emojiGrid','#dmEmojiGrid','#libEmojiGrid']){
    const ids=Array.from(d.querySelectorAll(selector+' button img'),img=>img.dataset.art);
    T('T43 人物选择器按男女分组且图片正确 '+selector,JSON.stringify(ids)===JSON.stringify(people) && d.querySelectorAll(selector+' .portrait-heading').length===2);
  }
  click('#gsClose');click('#btnWorlds');click('#btnAddWorld');
  const cover=$(d,'#libPreview').innerHTML;
  T('T43 新世界书仅提供书封与上传',$(d,'#libCoverTab').classList.contains('active') && $(d,'#libPortraitTab').hidden && $(d,'#libEmojiGrid').parentNode.classList.contains('hidden'));
  T('T43 三张书封均与人物头像独立',d.querySelectorAll('#libCoverGrid button').length===3 && Array.from(d.querySelectorAll('#libCoverGrid img')).every(img=>!people.includes(img.dataset.art)));
  click('#libCoverGrid [data-art=spring]');click('#libAvTabs [data-tab=emoji]');click('#libEmojiGrid button');
  T('T43 隐藏的人物入口不会改写书封',$(d,'#libPreview img').dataset.art==='spring' && $(d,'#libCoverTab').classList.contains('active'));
  click('#libAvTabs [data-tab=upload]');click('#libCoverTab');
  T('T43 切换选项卡保留已选封面',$(d,'#libCoverGrid [aria-pressed=true]').dataset.art==='spring');
  click('#libAvReset');
  T('T43 重置封面使用第一张书封',cover.includes('moon') && cover===$(d,'#libPreview').innerHTML && cover!==$(d,'#emPreview').innerHTML);
  click('#libCoverGrid [data-art=dusk]');
  $(d,'#libName').value='雾港';$(d,'#libWorld').value='潮汐每天倒流';click('#libSave');
  T('T43 保存短标识且世界书列表呈现正确的封面',getWorlds(w)[0].avatar.mode==='cover' && getWorlds(w)[0].avatar.value==='dusk' && $(d,'#worldGrid img').dataset.art==='dusk');
  click('#worldGrid .lib-card');click('#libAvReset');click('#libCancel');
  T('T43 取消重置不影响已存封面',getWorlds(w)[0].avatar.value==='dusk');
  click('#btnTavern');$(d,'#deriveCount').value='3';
  const cast=['灯塔守卫','邮差','修表师'].map(name=>({name,persona:'来自雾港的'+name,keywords:[{key:'同乡',detail:'雾港'}]}));
  cast[0].gender='男';cast[1].gender='女';cast[2].gender='男';
  function answer(chars){jsonQueue.push({choices:[{message:{content:JSON.stringify({chars})}}]});click('#btnDeriveCard');}
  answer([cast[0],cast[1],cast[0]]);await tick(5);
  T('T43 重名不写入残缺批次',getCards(w).length===0);
  answer(cast);await tick(5);
  T('T43 同一本书生成三个独立人物',getCards(w).length===3 && new Set(getCards(w).map(c=>c.id)).size===3 && fetchLog.at(-1).body.messages[1].content.includes('潮汐每天倒流'));
  T('T43 批量分配人物头像并按性别选取',getCards(w).map(c=>c.avatar.value[0]).join('')==='mfm' && new Set(getCards(w).map(c=>c.avatar.value)).size===3);
  click('#tavernResult .lib-card:last-child');
  T('T43 每张生成结果可单独编辑且看不到书封选项',$(d,'#libName').value==='修表师' && $(d,'#libCoverTab').hidden && !$(d,'#libPortraitTab').hidden);
  click('#libAvReset');click('#libSave');
  T('T43 角色卡头像重置保留人设',getCards(w)[2].avatar.value===firstReal(getConv(w)).avatar.value && getCards(w)[2].persona.includes('雾港'));
  w.close();
}

async function t44(){
  let targets=[];
  const w=boot(win=>{
    const cv=seedConv();
    cv.mode='dm';cv.webSearch=true;
    cv.chars[0].avatar={mode:'emoji',value:'X'};
    win.localStorage.ds_settings=settingsJson();
    win.localStorage.ds_convs=JSON.stringify([cv]);
    win.Capacitor={getPlatform:()=>'android',Plugins:{CapacitorHttp:{get:async opts=>{
      targets.push(opts.url);
      if(opts.url.includes('bing.com'))return {status:503};
      return {status:200,data:'<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.org%2Fport">港口</a><a class="result__snippet">港口开放时间有变，港口临时关闭</a></div>'};
    }}}};
  }).window;
  const d=w.document,click=s=>$(d,s).click();
  click('#btnGroupSettings');click('#dmAvReset');click('#gsSave');
  T('T44 私聊恢复默认头像并保持姓名',getConv(w).chars[0].avatar.mode==='portrait' && getConv(w).chars[0].name==='小智');
  streamQueue.push(['data: {"choices":[{"delta":{"content":"今天无法进港。"}}]}\n\n']);
  $(d,'#input').value='请联网搜索 港口开放时间';click('#btnSend');await tick(8);
  const reply=getConv(w).history.at(-1);
  T('T44 安卓原生检索和备用网页引擎',targets.length===2 && reply.search?.results[0]?.url==='https://example.org/port' && JSON.stringify(fetchLog[0].body).includes('港口临时关闭'));
  T('T44 手动开启私聊搜索后不外发密钥或背景',targets.every(url=>decodeURIComponent(url).endsWith('港口开放时间') && !url.includes('test-key')));
  const old=JSON.stringify(getConv(w).history);
  w.Capacitor.Plugins.CapacitorHttp.get=()=>new Promise(()=>{});
  click('.msg.ai [data-act=reset]');click('#btnSend');await tick(4);
  T('T44 搜索期间停止重置保留全部原文和来源',JSON.stringify(getConv(w).history)===old && !$(d,'#btnSend').classList.contains('stop'));
  w.close();
}

async function t45(){
  const w=boot(win=>{win.localStorage.ds_settings=settingsJson();}).window;
  const d=w.document,click=s=>$(d,s).click(),change=(s,v)=>{const el=$(d,s);el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}));};
  const saved=()=>JSON.parse(w.localStorage.ds_settings);
  click('#btnSettings');
  T('T45 已配置的接口默认折叠',$(d,'#stEditor').hidden && $(d,'#stList .provider-name') && !$(d,'#stDeepSearch').checked);
  click('#stList .provider-name button');
  T('T45 同接口添加沿用地址和凭据',$(d,'#stKey').value==='test-key' && $(d,'#stBaseUrl').value==='https://api.deepseek.com/v1' && !$(d,'#stModelText').value);
  change('#stAlias','观星');change('#stModelText','star-2');click('#stFold');
  T('T45 同接口只有一组，收起时保留草稿',d.querySelectorAll('#stList .provider-block').length===1 && $(d,'#stList').textContent.includes('观星'));
  click('#stProfiles');change('#modelSearch','不存在的模型');
  T('T45 筛选空态不含密钥',!$(d,'#modelOptions button') && !$(d,'#modelOptions').textContent.includes('test-key'));
  change('#modelSearch','STAR-2');click('#modelOptions button');
  T('T45 选择默认后尚未写回',$(d,'#stProfiles').textContent.includes('观星') && $(d,'#modelDialog').classList.contains('hidden') && saved().model!=='star-2');
  click('#stTabs [data-tab=ui]');change('#stFontSize','20');click('#stColors [data-color=blue]');click('#stThemeOpts [data-theme=dark]');
  T('T45 主题切换保留字号和强调色预览',$(d,'#stFontSize').value==='20' && $(d,'#stColors [aria-pressed=true]').dataset.color==='blue');
  click('#stSave');
  T('T45 阅读设置与默认模型落盘',saved().model==='star-2' && saved().messageSize===20 && saved().messageColor==='blue');
  click('#btnSettings');click('#stTabs [data-tab=ui]');click('#stReadReset');
  T('T45 恢复初始字号和橙色',$(d,'#stFontSize').value==='15' && $(d,'#stColors [aria-pressed=true]').dataset.color==='orange');
  click('#stCancel');T('T45 取消恢复预览前状态',d.documentElement.style.getPropertyValue('--message-size')==='20px');
  click('#btnNewConv');click('[data-act=plain]');click('#btnGroupSettings');
  T('T45 聊天 API 页可直接改名',!!$(d,'[data-pane=api] #gsName') && $(d,'#gsNameLabel').textContent==='会话名称');
  change('#gsName','新会话名称');click('#gsModel');
  T('T45 主题选择器支持跟随默认和指定模型',d.querySelectorAll('#modelOptions button').length===3 && $(d,'#modelOptions button').value==='');
  $(d,'#modelSearch').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  T('T45 Esc 只关模型弹层',$(d,'#modelDialog').classList.contains('hidden') && !$(d,'#groupSettingsModal').classList.contains('hidden'));
  click('#gsTabs [data-tab=important]');
  T('T45 重要操作内并列备份清空删除',['gsExport','gsClearRec','gsDelConv'].every(id=>$(d,'[data-pane=important] #'+id)));
  click('#gsDelConv');T('T45 仍保留删除确认',$(d,'#cmYes').disabled);click('#cmCancel');click('#gsSave');
  T('T45 改名后主页同步',allConvs(w).at(-1).name==='新会话名称' && $(d,'.conv-item.active').textContent.includes('新会话名称'));
  const snapshot=Object.assign({},w.localStorage);w.close();
  const w2=boot(win=>Object.assign(win.localStorage,snapshot)).window;
  T('T45 重启保留改名和自定义样式',w2.document.documentElement.style.getPropertyValue('--message-size')==='20px' && allConvs(w2).at(-1).name==='新会话名称');
  w2.close();
}
async function t46(){
  const w=boot(win=>{win.localStorage.ds_settings=settingsJson();}).window;
  const d=w.document, click=s=>$(d,s).click();click('#btnNewConv');click('[data-act=plain]');
  const queries=[],pages=[];
  w.dreamSearch={request:async(engine,q)=>{
    queries.push(q);
    if(q==='上海迪士尼乐园 营业时间')return '<rss><channel>'+
      '<item><title>上海迪士尼儿童乐园的营业时间</title><link>https://other.example.org/</link><description>附近景点还有上海迪士尼乐园，营业时间另见园区公告。</description></item>'+
      '<item><title>导览</title><link>https://park.example.org/</link><description>上海迪士尼乐园营业时间及开园安排</description></item></channel></rss>';
    if(engine==='bing')return '<li class="b_algo"><h2><a href="https://unrelated.example.org/">北海公园开放时间</a></h2><p>早上八点开放</p></li>';
    return '<div class="result"><a class="result__a" href="https://museum.example.org/hours?utm_source=abc">故宫博物院开放时间与门票</a><p class="result__snippet">故宫博物院门票价格及开放时间</p></div>';
  },read:async url=>{pages.push(url);return '<script>blocked_script</script><main><p>故宫博物院开馆时间为八点半，周一闭馆。'+('更多资料。'.repeat(20))+'</p></main>';}};
  async function send(text){
    streamQueue.push(['data: {"choices":[{"delta":{"content":"答复 [1]"}}]}\n\ndata: [DONE]\n\n']);
    $(d,'#input').value=text;click('#btnSend');await tick(9);return JSON.stringify(fetchLog.at(-1).body.messages);
  }
  const input=await send('请联网搜索故宫博物院开放时间，注明来源');
  T('T46 首引擎不相关时仅采用命中主题的网页',!input.includes('北海公园') && input.includes('八点半') && !input.includes('blocked_script') && pages[0]==='https://museum.example.org/hours');
  T('T46 来源标出检索词与正文读取状态',$(d,'.web-sources').textContent.includes('已读取正文') && $(d,'.web-sources').textContent.includes('故宫博物院开放时间'));
  await send('那门票多少钱呢？');T('T46 追问复用已公开的主题',queries.at(-1)==='故宫博物院 门票多少钱');
  const before=queries.length;await send('搜索 API Key: test-key');T('T46 不发送密钥检索词',before===queries.length);
  const empty=await send('搜索 南极企鹅栖息地');
  T('T46 全部无关时拒用错误结果',empty.includes('无法核实') && !empty.includes('北海公园') && !empty.includes('museum.example.org'));
  const park=await send('帮我查一下 上海迪士尼乐园 营业时间');
  T('T46 剔除标题指向相似场馆的网页，保留摘要指向目标的导览页',park.includes('park.example.org') && !park.includes('other.example.org') && !pages.includes('https://other.example.org/'));
  click('#btnSettings');click('#stDeepSearch');click('#stSave');
  jsonQueue.push({results:[{title:'上海博物馆官方网站',url:'https://museum.example.org/visit',snippet:'上海博物馆参观预约',date:null}]});
  jsonQueue.push({content:'上海博物馆参观预约指南，每周一休馆。'+'展览资料。'.repeat(20)});
  const src=await send('搜索 上海博物馆参观预约');
  T('T46 官方搜索和网页读取按用户选项启用',src.includes('预约指南') && fetchLog.at(-3).url.endsWith('/tools/search') && fetchLog.at(-2).url.endsWith('/tools/fetch'));
  w.close();
}

(async function main(){
  await t1();
  await t2();
  await t3();
  await t4();
  await t5();
  await t6();
  await t7();
  await t8();
  await t9();
  await t10();
  await t11();
  await t12();
  await t13();
  await t14();
  await t15();
  await t16();
  await t17();
  await t18();
  await t19();
  await t20();
  await t21();
  await t22();
  await t23();
  await t24();
  await t25();
  await t26();
  await t27();
  await t28();
  await t29();
  await t30();
  await t31();
  await t32();
  t33();
  t34();
  await t35();
  await t36();
  t37();
  await t38();
  t39();
  await t40();
  await t41();
  await t42();
  await t43();
  await t44();
  await t45();
  await t46();
  console.log('\ntest18: ' + pass + ' pass / ' + fail + ' fail');
  process.exit(fail ? 1 : 0);
})();
