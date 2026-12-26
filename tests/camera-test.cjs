const {setup,assert}=require('./qa.cjs');
const fs=require('node:fs/promises');
(async()=>{
 const {browser,page,open,snap,errors,size,click}=await setup({args:['--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']},{isMobile:true,hasTouch:true,viewport:{width:390,height:844},acceptDownloads:true});
 const press=(a,p)=>click(a,p,'dialog');
 const wait=(action,timeout=5000)=>page.waitForSelector('dialog [data-action="'+action+'"]',{timeout});
 const requests=[];
 page.on('request',req=>{if(req.method()!=='GET'||(!req.url().startsWith('http://127.0.0.1:4217')&&!req.url().startsWith('blob:')))requests.push([req.method(),req.url()])});
 const liveCount=()=>page.evaluate(()=>window.testStreams.flatMap(s=>s.getTracks()).filter(t=>t.readyState==='live').length);
 try{
  await page.addInitScript(()=>{
    window.testStreams=[];
    window.spokenInstructions=[];
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[{localService:true,lang:'en-US'}],
      speak:s=>window.spokenInstructions.push(s.text),cancel:()=>{}
    }});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});
    const get=navigator.mediaDevices?.getUserMedia.bind(navigator.mediaDevices);
    if(get)navigator.mediaDevices.getUserMedia=async(...args)=>{const s=await get(...args);window.testStreams.push(s);return s}
  });
  await open('phone');
  await click('mission','dishes');await press('startMission');
  await press('enableCamera');await wait('nextMount',9000);
  assert.equal(await liveCount(),1);
  await press('nextMount');await press('nextMount');
  await page.waitForFunction(()=>document.querySelector('#live')?.videoWidth);
  await snap('live-frame',false,1200);
  const flags=await page.evaluate(()=>({audio:testStreams[0].getAudioTracks().length,camera:testStreams[0].getVideoTracks().length,resolution:[document.querySelector('video').videoWidth,document.querySelector('video').videoHeight]}));
  console.log('Stream',flags);assert.equal(flags.audio,0);
  await press('finishSetup');
  await press('flip');await wait('beginCapture');
  assert.equal(await liveCount(),1);
  assert.equal(await page.locator('.voice-choice').getAttribute('aria-checked'),'false');
  await press('spoken');
  await size('landscape');await snap('live-ready',false,800);
  await press('beginCapture');await snap('live-count');
  await press('cancelCount');await wait('beginCapture');
  await press('beginCapture');await wait('pauseCapture',15000);
  await snap('live-active',false,1500);
  await press('pauseCapture');await page.waitForTimeout(600);
  await press('resumeCapture');await page.waitForTimeout(7300);
  await press('stopCapture');await wait('validate');
  assert.equal(await liveCount(),0);
  await snap('live-review');
  await page.waitForFunction(()=>document.querySelector('#replay')?.videoWidth);
  await page.evaluate(async()=>{const v=document.querySelector('#replay');v.muted=true;await v.play()});
  await page.waitForFunction(()=>document.querySelector('#replay').currentTime>.25);
  await page.evaluate(()=>document.querySelector('#replay').pause());
  const prompts=await page.evaluate(()=>spokenInstructions);
  assert.ok(prompts.some(s=>s.includes('Start with three dishes')));
  assert.ok(prompts.includes('Recording finished.'));
  console.log('PASS Opt-in on-device prompt sequence and actual clip playback');
  const download=page.waitForEvent('download');await page.locator('.save-video').click();
  const file=await download;
  const path=await file.path();let stat=await fs.stat(path);
  console.log('Saved clip',file.suggestedFilename(),stat.size,'bytes');assert(stat.size>5000);
  await file.saveAs('test-camera.'+file.suggestedFilename().split('.').pop());
  await size('phone');
  assert.equal(await page.isChecked('#keep-clip'),false);
  if(process.argv[2]==='clip')await page.check('#keep-clip');
  await snap('live-portrait');
  await press('validate');await wait('nextMission',7500);
  assert.equal(await liveCount(),0);
  if(process.argv[2]==='clip'){
    await snap('saved-reward');
    await press('openClip');await wait('exportSample');await snap('saved-clip');
    const dl=page.waitForEvent('download');await press('exportSample');const archive=await dl;
    await archive.saveAs('check-sample.zip');
    const zip=await require('jszip').loadAsync(await fs.readFile('check-sample.zip'));
    const meta=JSON.parse(await zip.file('sample.json').async('text'));
    assert.equal(meta.capture.width,1280);assert.equal(meta.capture.audio,false);assert.equal(meta.review.simulated,true);
    assert.equal(meta.task.id,'dishes');assert.equal(meta.task.instructions.length,3);assert.equal(meta.capture.bytes,stat.size);
    assert(!(JSON.stringify(meta).includes('Alex')||JSON.stringify(meta).includes('deviceId')));
    assert((await zip.file(meta.file).async('nodebuffer')).equals(await fs.readFile(path)));
    await press('close');await page.reload();
    await click('go','profile');await click('activityScope','Saved clips');
    assert.equal(await page.locator('#activity .entry').count(),1);
    await click('receipt');await press('openClip');await wait('exportSample');
    await press('confirmDeleteClip');await press('openClip');await wait('exportSample');
    await press('confirmDeleteClip');await press('deleteClip');await wait('close');
    await page.waitForSelector('dialog .receipt');await press('close');
    assert.equal(await page.locator('.saved-marker').count(),0);
    assert.equal(await page.locator('.cash').textContent(),'2,600');
    console.log('PASS Private clip retained on request, exported byte-for-byte with task and capture metadata, survived reload and deleted without changing rewards');
    await click('go','missions');await click('mission','chop');
  }else{
    assert.equal(await page.locator('dialog [data-action="openClip"]').count(),0);
    await press('nextMission');
  }
  await press('startMission');await press('toLive');await wait('beginCapture');
  assert.equal(await liveCount(),1);await press('close');assert.equal(await liveCount(),0);
  await click('setup');await press('enableCamera');await wait('nextMount');await press('close');
  assert.equal(await liveCount(),0);
  console.log('PASS Start, flip, cancel, countdown, pause, resume, finish, review, download, credit, camera release');
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError'))});
  await click('setup');await press('enableCamera');await wait('setupDemo');
  await snap('no-permission',false,650);
  assert.match(await page.locator('#camera-error').innerText(),/allow camera/i);
  await press('setupDemo');await wait('nextMount');
  assert.equal(await liveCount(),0);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS Permission rejected, optional demo, no upload requests or microphone');
 }catch(e){console.error(e);await snap('camera-problem').catch(()=>{});process.exitCode=1}
 finally{await browser.close()}
})();
