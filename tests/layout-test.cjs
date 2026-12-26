const {setup,assert}=require('./qa.cjs');
(async()=>{
 const {browser,page,open,snap,errors,size,click}=await setup({args:['--disable-gpu']});
 const problems=[];
 const failures=[];
 page.on('response',resp=>{if(resp.status()>=400)failures.push(resp.url())});
 const rowWidths=[300,320,344,360,374,390,412,430,480,500,559,560,580,600,629,630,640,700,745,759,760,768,805,844,890,900,901,920,959,960,980,1024,1110,1220,1400,1640];
 async function audit(id,width,height){
   await size([width,height]);
   const bugs=await page.evaluate(()=>{
     const result=[];
     if(document.documentElement.scrollWidth>window.innerWidth+1)result.push('document '+document.documentElement.scrollWidth+' overflowing '+innerWidth);
     const visibleDialog=document.querySelector('dialog[open]');
     const root=visibleDialog||document;
     let scopes=root.querySelectorAll('h1,h2,h3,b,strong,.section-head,.task-info,.task-bottom,.meta,.resource,.resources,.desktop-nav,.panel-head,.panel-foot,.switcher,.tools,.week,.week-day,.entry-info,.badge-track,.chip,.entry,.bar,.page-head,.avatar-choices,.earnings>div,.sample-steps,.record-time,.live-checks,.profile-stats,.badge-track,.scope,.amount-field,.btn,.nav-item,.next-unlock,.review-line,.task-title');
     for(const el of scopes){
       if(!el.offsetWidth)continue;
       if(el.scrollWidth>el.clientWidth+3 && !el.classList.contains('text-btn')){
         result.push([el.className || el.nodeName,el.scrollWidth-el.clientWidth,el.innerText.slice(0,20)]);
       }
     }
     if(visibleDialog&&visibleDialog.scrollWidth>visibleDialog.clientWidth+1)result.push('dialog');
     return result;
   });
   if(bugs.length)problems.push([id,width,bugs]);
 }
 try{
 await open('phone');
 await page.evaluate(()=>{user.motion=false;K.save();render()});
 for(let r of ['missions','progress','wallet','profile']){
   await page.evaluate(id=>navigate(id),r);
   for(const w of rowWidths)await audit(r,w,804);
 }
 await page.evaluate(()=>navigate('missions'));
 await click('mission','dishes');await click('example');
 for(const w of [300,320,360,390,480,630,780,960])await audit('sample',w,600);
 await click('mission','dishes','dialog');await click('demo','dishes','dialog');
 for(const [w,h] of [[320,568],[360,780],[390,844],[630,380],[670,390],[844,390],[915,420],[1272,720]]){
   await audit('ready',w,h);if(w===670||w===320)await snap('ready-'+w);
 }
 await click('close');
 await page.evaluate(()=>navigate('missions'));
 const ids=await page.evaluate(()=>K.catalog.map(m=>m.id));
 for(const id of ids){
    await page.evaluate(id=>missionPanel(id),id);
    await audit('detail-'+id,320,568);
    if(await page.locator('[data-action="example"]').count()){
      await click('example');
      await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('dialog img')).map(i=>i.decode())));
      await audit('example-'+id,390,840);
    }
    await click('close');
 }
 console.log('Issues',JSON.stringify(problems));
 console.log('Assets',JSON.stringify(failures));
 assert.deepEqual(problems,[]);assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
 console.log('Checked',rowWidths.length*4,'core layouts, small and landscape capture, and all 16 mission panels');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)})
