const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const host='127.0.0.1';
const dir=path.resolve(__dirname,'dist');
const types={webp:'image/webp',css:'text/css',html:'text/html',js:'text/javascript',txt:'text/plain',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const server=http.createServer((req,res)=>{
 let resource;
 try{resource=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}
 catch{res.statusCode=400;return res.end();}
 if(resource==='/')resource='/index.html';
 const file=path.resolve(dir,'.'+resource);
 if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end('Not found')}
 res.setHeader('content-type',types[path.extname(file).slice(1)]||'application/octet-stream');
 res.setHeader('cache-control','no-store');
 fs.createReadStream(file).pipe(res);
});
server.listen(4217,host,()=>console.log('Local: http://127.0.0.1:4217/'));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
