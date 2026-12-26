const {setup}=require('./qa.cjs');
const fs=require('node:fs/promises');
(async()=>{
 const {browser,page,open,size,click}=await setup({args:['--disable-gpu']});
 const output={};
 async function audit(id){
   await page.waitForTimeout(300);
   const report=await page.evaluate(async ()=>(await window.axe.run({
    runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']},
    resultTypes:['violations']
   })).violations.map(r=>({id:r.id,desc:r.help,items:r.nodes.map(n=>[n.target[0],n.failureSummary])})));
   output[id]=report;
   console.log(id,JSON.stringify(report.map(r=>[r.id,r.items.length,r.items[0]?.[0]])));
 }
 try{
 await open('phone');
 await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
 await audit('start');
 await click('mission','dishes');await audit('mission');
 await click('startMission');await audit('onboard');
 await click('setupDemo');await audit('gear');
 await click('nextMount');await click('nextMount');await audit('frame');await click('finishSetup');await audit('prepare');
 await click('close');
 for (const route of ['missions','progress','wallet','profile']){
  await click('go',route);await audit(route);
  if(route==='missions'){await click('filters');await audit('filters');await click('close')}
  if(route==='wallet'){await click('withdraw');await audit('withdraw');await click('close')}
  if(route==='profile'){await click('editProfile');await audit('editProfile');await click('close');await click('settings');await audit('settings');await click('close')}
 }
 await size('desktop');
 await click('go','missions');await audit('deskmissions');
 }finally{await fs.writeFile('axe-report.json',JSON.stringify(output,null,2));await browser.close()}
})();
