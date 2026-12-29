/* 打包前把仓库根目录的 index.html 复制到 app/index.html
   —— 应用本体永远只有一份（仓库根目录），electron 打包的是它的副本。

   仓库位置的三种解析方式（第一个命中的胜出，**不再硬编码某个绝对路径**）：
     1. 环境变量 DREAMCHAT_INDEX 指向某个 index.html
     2. 相对本工程：<本工程>/../index.html   （当前工作区）
     3. 本工程目录下的 build.config.json 里的 "repo" 字段（工具链被放在仓库外面时用，
        仅兼容旧工程）
   都找不到就报错退出，并打印该怎么设。 */
const fs = require('fs');
const path = require('path');

const PROJ = path.join(__dirname, '..');           // electron 工程根
const dstDir = path.join(PROJ, 'app');
const dst = path.join(dstDir, 'index.html');

function firstFile(list){
  return list.filter(Boolean).filter(function(p){
    try{ return fs.statSync(p).isFile(); }catch(e){ return false; }
  })[0];
}

function repoFromConfig(){
  const cf = path.join(PROJ, 'build.config.json');
  try{
    const cfg = JSON.parse(fs.readFileSync(cf, 'utf8'));
    if(cfg && typeof cfg.repo === 'string' && cfg.repo) return path.join(cfg.repo, 'index.html');
  }catch(e){ /* 没有配置或坏了都当没配 */ }
  return null;
}

const src = firstFile([
  process.env.DREAMCHAT_INDEX,
  path.join(PROJ, '..', 'index.html'),
  repoFromConfig()
]);

if(!src){
  console.error('[copy-html] 找不到 index.html。已尝试：');
  console.error('  - DREAMCHAT_INDEX: ' + (process.env.DREAMCHAT_INDEX || '(未设置)'));
  console.error('  - ' + path.join(PROJ, '..', 'index.html'));
  console.error('  - ' + path.join(PROJ, 'build.config.json') + ' 的 "repo" 字段');
  console.error('对策：请检查工作区 index.html，或 set DREAMCHAT_INDEX=<仓库>\\index.html');
  process.exit(1);
}

fs.mkdirSync(dstDir, { recursive: true });
fs.copyFileSync(src, dst);
console.log('copied: ' + src + ' -> app/index.html (' + fs.statSync(dst).size + ' bytes)');
