// One in-memory module per window. The embedded bytes also work from file://.
var core = (function(){
  var binary = atob('__DREAMCHAT_WASM__');
  var bytes = new Uint8Array(binary.length);
  for(var i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
  var module = new WebAssembly.Module(bytes);
  var wasm = new WebAssembly.Instance(module, {host:{random:function(){return Math.random();}}}).exports;
  var encoder = new TextEncoder(), decoder = new TextDecoder();
  return function(op, data){
    var json = JSON.stringify([op,data]);
    // Some old messages were truncated halfway through an emoji by JS slice.
    // Transport lone UTF-16 units losslessly, including literal backslashes.
    var escaped = /\\ud[89a-f][a-f0-9]{2}/i.test(json);
    if(escaped){
      json = json.replace(/\ue000|\\\\|\\u(d[89a-f][0-9a-f]{2})/gi,function(s,unit){
        return unit ? '\ue000'+unit : s==='\ue000' ? '\ue000!' : s;
      });
    }
    var input = encoder.encode(json);
    var ptr = wasm.reserve(input.length);
    new Uint8Array(wasm.memory.buffer,ptr,input.length).set(input);
    ptr = wasm.run();
    var output = decoder.decode(new Uint8Array(wasm.memory.buffer,ptr,wasm.size()));
    if(escaped) output=output.replace(/\ue000(!|d[89a-f][0-9a-f]{2})/gi,function(s,u){
      return u==='!' ? '\ue000' : '\\u'+u;
    });
    var result = JSON.parse(output);
    if(result[0]) throw new Error(result[0]);
    return result[1];
  };
})();
