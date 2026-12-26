const {setup,assert}=require('./qa.cjs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const {browser,page,context,snap,errors,size,click}=await setup({args:['--disable-gpu']},{offline:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const requests=[];
 page.on('request',req=>{if(/https?:/.test(req.url()))requests.push(req.url())});
 try{
  await page.goto(pathToFileURL(path.resolve('../Kvitka.html')).href,{waitUntil:'load'});
  await page.waitForSelector('.mission-card');
  await page.evaluate(()=>document.fonts.ready);
  await snap('offline-start');
  assert.equal(await page.locator('#tabs .nav-item').count(),4);
  await page.waitForSelector('#results .mission-card');
  assert.equal(await page.locator('#results .mission-card').count(),16);
  await click('bookmark','dishes');await click('scope','Saved');
  await click('mission','dishes');await click('example');
  await click('chooseFrame','2');await snap('offline-frames');
  assert(await page.evaluate(()=>Array.from(document.querySelectorAll('dialog img')).every(i=>i.complete&&i.naturalWidth>0)));
  await click('mission','dishes','dialog');await click('demo');await click('beginCapture');
  await page.waitForSelector('[data-action="validate"]',{timeout:20000});
  await click('validate');await page.waitForSelector('[data-action="nextMission"]',{timeout:6500});
  await click('go','wallet','dialog');await page.reload();await snap('offline-finish');
  assert.equal(await page.locator('.cash').textContent(),'2,600');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS Offline file can navigate, bookmark, display sample sequences, complete a mission and persist rewards. Zero remote requests.');
 }catch(e){console.error(e);await snap('offline-error');process.exitCode=1}
 finally{await browser.close()}
})();
