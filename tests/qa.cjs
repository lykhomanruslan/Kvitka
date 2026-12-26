const {chromium}=require('playwright');
const fs=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const URL_BASE='http://127.0.0.1:4217/';
const screens={
  desktop:[1440,1000],laptop:[1280,800],wide:[1880,1070],phone:[390,844],android:[360,780],small:[320,568],xs:[300,720],
  large:[430,932],middle:[555,790],tablet:[768,1024],landscape:[844,390],tinyland:[667,375],compact:[1024,768]
};
async function setup(args={},options={}){
  const browser=await chromium.launch({channel:'chrome',headless:true,...args});
  const context=await browser.newContext({deviceScaleFactor:1,locale:'en-US',...options});
  const errors=[];
  const page=await context.newPage();
  page.on('pageerror',err=>{errors.push(err.message);console.log('Page error',err)});
  page.on('console',msg=>{if(msg.type()==='error')console.log('Error',msg.text().slice(0,200))});
  page.on('response',resp=>{if(resp.status()>=400)console.log('Bad response:',resp.url(),resp.status())});
  page.setDefaultTimeout(5000);
  const size=async name=>{
    const [width,height]=screens[name]||name;
    await page.setViewportSize({width,height});
  };
  const open=async(name='phone',path='')=>{
    await size(name);
    await page.goto(URL_BASE+path,{waitUntil:'load'});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForSelector('main > *');
  };
  const snap=async(name,fullPage=false,delay=330)=>{
    await page.waitForTimeout(delay);
    await page.screenshot({path:join(__dirname,name+'.png'),fullPage,animations:'disabled'});
  };
  const click=async(action,param,parent='')=>{
    let loc=page.locator(parent+' [data-action="'+action+'"]'+(param!==undefined?'[data-param="'+param+'"]':'')+':visible').first();
    await loc.click();
  };
  return {browser,page,context,size,open,snap,errors,click};
}
if(require.main===module){
 (async()=>{
 const {browser,page,open,snap,errors}=await setup();
 try{
  for(const name of process.argv.slice(2)){
    const [w,route]=name.split('-');
    await open(w,route?'#'+route:'');
    await snap(name,true);
    console.log(w,route||'missions',await page.evaluate(()=>({title:document.title,width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,overflow:[...document.querySelectorAll('body *')].filter(el=>el.clientWidth>0&&el.clientWidth+3<el.scrollWidth&&getComputedStyle(el).overflowX==='visible').map(el=>el.className.toString().slice(0,40)).slice(0,12)})));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
 })().catch(e=>{console.error(e);process.exit(1)});
}
module.exports={setup,assert,screens,URL_BASE};
