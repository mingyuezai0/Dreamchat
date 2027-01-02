// No ambient browser session, credentials, redirects or JS execution. Pin a public IPv4
// address for the connection and still verify the HTTPS certificate for the original name.
const https = require('node:https');
const { lookup } = require('node:dns').promises;
const { isIPv4, isIP, BlockList } = require('node:net');
const excluded = new BlockList();
for (const cidr of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16',
  '172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16',
  '198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']) {
  const [addr, mask] = cidr.split('/');
  excluded.addSubnet(addr, Number(mask));
}
function publicAddress(addr) { return isIPv4(addr) && !excluded.check(addr); }
async function read(raw) {
  if (typeof raw!=='string' || raw.length>2048) throw Error('Invalid URL');
  const u = new URL(raw);
  if (u.protocol!=='https:' || u.port || u.username || u.password || isIP(u.hostname) ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) throw Error('Invalid URL');
  const signal=AbortSignal.timeout(4500);
  const records=await Promise.race([lookup(u.hostname,{family:4,all:true}).then(rows=>rows.map(r=>r.address)),new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(Error('Lookup timeout')),{once:true});
  })]);
  if (!records.length || !records.every(publicAddress)) throw Error('Invalid address');
  return new Promise((resolve,reject)=>{
    const req=https.get(u,{agent:false,signal,family:4,lookup:(_host,_opts,cb)=>cb(null,records[0],4),
      headers:{Accept:'text/html, text/plain','Accept-Encoding':'identity','User-Agent':'Dreamchat/0.5.3 (Web reader)'}},res=>{
      const type=res.headers['content-type']||'';
      const max=1500000;
      if (res.statusCode!==200 || !/^text\/(?:html|plain)\b/i.test(type) || Number(res.headers['content-length'])>max) {
        res.destroy();reject(Error('Unsupported response'));return;
      }
      const data=[];let bytes=0;
      res.on('data',chunk=>{
        bytes+=chunk.length;
        if (bytes>max) res.destroy(Error('Too large')); else data.push(chunk);
      });
      res.on('error',reject);
      res.on('end',()=>{
        const charset=/gbk|gb2312|gb18030/i.test(type)?'gb18030':'utf-8';
        resolve(new TextDecoder(charset).decode(Buffer.concat(data)));
      });
    });
    req.on('error',reject);
  });
}
module.exports={read,publicAddress};
