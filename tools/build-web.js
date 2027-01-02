// Bundle Rust/Wasm and the original page into a file:// compatible entry point.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = name => fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const wasm = fs.readFileSync(path.join(root,'target/wasm32-unknown-unknown/release/dreamchat_core.wasm'));
if(!WebAssembly.validate(wasm)) throw Error('Invalid Wasm');
function insert(source,token,value){
  if(source.split(token).length !== 2) throw Error('Missing or duplicate '+token);
  return source.replace(token,()=>value);
}
const bridge = insert(read('web/bridge.js'),'__DREAMCHAT_WASM__',wasm.toString('base64'));
// The standalone file, Electron and Capacitor all ship the same offline artwork.
const artDir = path.join(root,'web/art');
const catalog = JSON.parse(read('web/art/catalog.json'));
const artwork = {};
for(const kind of ['female','male','cover']){
  const entries = Object.entries(catalog[kind]);
  if(!entries.length || (kind==='cover' && entries.length!==3)) throw Error('Invalid '+kind+' count');
  for(const [id,name] of entries){
    if(!/^[a-z][a-z0-9]+$/.test(id) || artwork[id] || !name) throw Error('Invalid artwork: '+id);
    const bytes = fs.readFileSync(path.join(artDir,id+'.webp'));
    if(bytes.toString('ascii',8,12)!=='WEBP') throw Error('Expected WebP: '+id);
    artwork[id] = bytes.toString('base64');
  }
}
const withCatalog = insert(read('web/app.js'),'/* @dreamchat-catalog */{}',JSON.stringify(catalog));
const withArt = insert(withCatalog,'/* @dreamchat-art */{}',JSON.stringify(artwork));
const app = insert(withArt,'/* @dreamchat-search */',read('web/search.js'));
const script = insert(app,'/* @dreamchat-core */',bridge);
const html = insert(read('web/index.template.html'),'/* @dreamchat-app */',script);
fs.writeFileSync(path.join(root,'index.html'),html);
console.log('index.html: '+Buffer.byteLength(html)+' bytes, Rust core: '+wasm.length+' bytes');
