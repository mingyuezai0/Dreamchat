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
const script = insert(read('web/app.js'),'/* @dreamchat-core */',bridge);
const html = insert(read('web/index.template.html'),'/* @dreamchat-app */',script);
fs.writeFileSync(path.join(root,'index.html'),html);
console.log('index.html: '+Buffer.byteLength(html)+' bytes, Rust core: '+wasm.length+' bytes');
