/* Export the complete app as one offline HTML file without a server or dependencies. */
const path=require('node:path');
const fs=require('node:fs');
const dist=path.resolve(__dirname,'dist');
const read=name=>fs.readFileSync(path.join(dist,name),'utf8');
const b64=name=>fs.readFileSync(path.join(dist,name)).toString('base64');
const out=path.resolve(__dirname,'Kvitka.html');
const webps=fs.readdirSync(path.join(dist,'assets'),{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>f.endsWith('.webp'));
const bytes=Object.fromEntries(webps.map(f=>[f.slice(0,-5),b64('assets/'+f)]));
const urls=Object.fromEntries(Object.entries({'kvitka.svg':'image/svg+xml','launcher.png':'image/png','jakarta.woff2':'font/woff2'}).map(([file,mime])=>['./assets/'+file,'data:'+mime+';base64,'+b64('assets/'+file)]));
const script=s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>';
const setup=script('const KVITKA_ASSETS = Object.freeze(Object.fromEntries(Object.entries('+JSON.stringify(bytes)+').map(([name,value])=>[name,URL.createObjectURL(new Blob([Uint8Array.from(atob(value),c=>c.charCodeAt(0))],{type:"image/webp"}))])));');
const legal=['Lucide.LICENSE.txt','Plus-Jakarta-Sans.LICENSE.txt','JSZip.LICENSE.txt'].map(f=>read('assets/'+f)).join('\n\n');
let body=read('index.html').replace(/^\s*<link rel="(preload|manifest)"[^>]+>$/gm,'');
const scripts=[];
body=body.replace(/<script defer src="\.\/([^"]+)"><\/script>/g,(_,name)=>{
 let src=read(name);
 if(name==='app.js'){
   const pattern='./assets/'+String.fromCharCode(36)+'{name}.webp';
   if(!src.includes(pattern))throw new Error('Adjust link transformation to the current artwork helper.');
   src=src.replace(pattern,'$'+'{KVITKA_ASSETS[name]}');
 }
 scripts.push(script(src));
 return '';
});
body=body.replace(/<link rel="stylesheet" href="\.\/([^"]+)">/g,(_,name)=>'<style>\n'+read(name)+'\n</style>');
body=body.replace('</body>',()=>setup+'\n'+scripts.join('\n')+'\n<template id="open-source-licenses"><pre>'+legal.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></template>\n</body>');
for(const [url,data] of Object.entries(urls))body=body.replaceAll(url,data);
fs.writeFileSync(out,body);
console.log('Packed',webps.length,'art files into',out,fs.statSync(out).size,'bytes.');
