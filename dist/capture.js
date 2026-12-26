'use strict';

/* Capture is a single, cancellable session. Live media never leaves the tab.
   Only the outcome and basic metadata enter the demo ledger. */
const Capture=(()=>{
  let phase='idle',source='demo',task=null,mountStep=0;
  let stream=null,recorder=null,url='',clip=null,chunks=[],byteCount=0;
  let tick=0,countdown=0,lightInterval=0,reviewTimer=0,generation=0;
  let started=0,accumulated=0,seconds=0,brightness=[],wakeLock=null,stopReason='';
  let closePending=false,previewIssue='',facing='environment',wasRunning=false;
  let keepClip=false,details={};
  const demoTime=12;
  // The head-mounted screen may be out of sight. Only speak after opt-in,
  // and only with a locally installed voice. Audio capture stays disabled.
  let speaking=false;
  function localVoice(){
    try{
      return window.speechSynthesis?.getVoices().find(v=>v.localService&&/^en([-_]|$)/i.test(v.lang));
    }catch{return undefined}
  }
  function stopSpeech(){
    if(speaking)window.speechSynthesis?.cancel();
    speaking=false;
  }
  function cue(message){
    if(demo()||!user.spoken||document.hidden)return;
    const voice=localVoice();
    if(!voice)return;
    try{
      stopSpeech();
      const request=new SpeechSynthesisUtterance(message);
      request.voice=voice;request.lang=voice.lang;
      request.onend=request.onerror=()=>{speaking=false};
      window.speechSynthesis.speak(request);speaking=true;
    }catch{speaking=false}
  }
  function voiceChoice(){
    return `<button class="voice-choice" role="switch" aria-checked="${!!user.spoken}" ${act('spoken')}>
      ${ico('Volume2',19)}Spoken instructions<i></i>
    </button>`;
  }
  function offerVoice(){
    const host=$('#voice-option');
    if(host&&phase==='prepare'&&!demo()&&localVoice()&&!host.firstElementChild)host.innerHTML=voiceChoice();
  }
  localVoice();
  window.speechSynthesis?.addEventListener?.('voiceschanged',offerVoice);
  const demo=()=>source==='demo';
  const limit=()=>demo()?demoTime:task.minutes*60;
  const minimum=()=>8;
  const validStream=()=>stream?.getVideoTracks().some(t=>t.readyState==='live');
  const capabilities=()=>({
    camera:!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia),
    recording:typeof MediaRecorder!=='undefined'
  });
  const capable=()=>Object.values(capabilities()).every(Boolean);
  function releaseWake(){
    if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}
  }
  async function stayAwake(){
    if(demo()||!navigator.wakeLock)return;
    const token=generation;
    try{
      const lock=await navigator.wakeLock.request('screen');
      if(token===generation&&phase==='recording')wakeLock=lock;
      else lock.release().catch(()=>{});
    }catch{}
  }
  function stopStreams(){
    clearInterval(lightInterval);lightInterval=0;
    if(stream){
      stream.getTracks().forEach(t=>{t.onended=null;t.stop()});
      stream=null;
    }
    const video=$('#live');
    if(video){video.pause();video.srcObject=null}
    releaseWake();
  }
  function resetClip(){
    if(url)URL.revokeObjectURL(url);
    url='';clip=null;chunks=[];byteCount=0;brightness=[];
    started=accumulated=seconds=0;stopReason='';keepClip=false;details={};
  }
  function cleanup(){
    generation++;
    stopSpeech();
    clearInterval(tick);clearInterval(countdown);clearInterval(reviewTimer);
    clearTimeout(panelTimer);
    if(recorder){
      recorder.ondataavailable=recorder.onstop=recorder.onerror=null;
      if(recorder.state!=='inactive')try{recorder.stop()}catch{}
    }
    recorder=null;
    stopStreams();resetClip();
    phase='idle';task=null;closePending=false;previewIssue='';facing='environment';
  }
  function requestClose(){
    if(closePending){keepRecording();return true}
    if(phase==='checking'){clearInterval(reviewTimer);clearTimeout(panelTimer);review();return true}
    if(!['recording','paused','review','failed'].includes(phase))return false;
    wasRunning=phase==='recording';
    if(wasRunning)pause();
    closePending=true;
    const confirm=document.createElement('div');
    $('#replay')?.pause();
    confirm.id='discard';
    confirm.setAttribute('role','alertdialog');
    confirm.setAttribute('aria-label','Discard recording?');
    confirm.innerHTML=`<div><h3>Discard recording?</h3>
      <p>Your current clip will be cleared. You can start the mission again.</p>
      ${button(['review','failed'].includes(phase)?'Keep reviewing':'Keep recording','keepRecording','','primary full')}
      ${button('Discard clip','discard','','danger full')}</div>`;
    dialog.append(confirm);
    panel.inert=true;
    $('button',confirm).focus();
    return true;
  }
  function clearConfirm(){
    $('#discard')?.remove();
    panel.inert=false;
    closePending=false;
  }
  function keepRecording(){
    clearConfirm();
    if(wasRunning&&phase==='paused')resume();
    else panel.focus({preventScroll:true});
  }
  function head(title,step=0,back=''){
    return `${heading(title,back)}${step?`<div class="setup-steps" role="progressbar" aria-label="Device setup" aria-valuenow="${step}" aria-valuemin="0" aria-valuemax="3">${[1,2,3].map(n=>`<i class="${n<=step?'done':''}"></i>`).join('')}</div>`:''}`;
  }
  const check=(icon,label,status,type='good')=>`<div class="device-row">${ico(icon,19)}<span>${label}</span><b class="${type}">${type==='good'?ico('Check',15):''}${status}</b></div>`;
  function startSetup(id='',error=''){
    cleanup();
    task=K.mission(id)||null;
    phase='device';source='live';mountStep=0;
    const {camera,recording}=capabilities();
    showPanel(`${head('Setup guide',1,task?'backToMission':'')}
      <div class="panel-body setup-body">
        <div class="centered"><div class="panel-illustration lilac">${art('phone')}${sparks()}</div>
          <h2 id="setup-title">Check your device</h2>
          <p>Use your phone’s rear camera for a hands-free view. You can also try a sample mission.</p>
        </div>
        <div id="device-checks" aria-live="polite">
          ${check('Camera','Camera support','Checking…','waiting')}
          ${check('Video','Video recording','Checking…','waiting')}
        </div>
        <div id="camera-error" role="status">${error?note(error,'CircleAlert'):''}</div>
        <span class="privacy-line">${ico('ShieldCheck',16)}Microphone off. Clips stay on this device.</span>
      </div>
      ${foot(button(ico('Camera',18)+(error?'Retry camera':'Enable camera'),'enableCamera','','primary full','disabled id="enable"')+
        button('Use demo mode','setupDemo','','text-btn full'))}`,'setup-panel');
    panelTimer=setTimeout(()=>{
      if(phase!=='device')return;
      $('#device-checks').innerHTML=check('Camera','Camera support',camera?'Supported':'Unavailable',camera?'good':'muted')+
        check('Video','Video recording',recording?'Supported':'Unavailable',recording?'good':'muted');
      if(capable())$('#enable').disabled=false;
      else{
        $('#enable').remove();
        $('[data-action="setupDemo"]').className='btn primary full';
        $('#camera-error').innerHTML=note(window.isSecureContext?'Live capture is unavailable here. Use the demo or open Kvitka in a camera-enabled browser.':'Live capture needs a secure connection. You can still try demo mode.','Info');
      }
    },420);
  }
  function openMission(id){
    if(K.done(id)||K.locked(K.mission(id)))return missionPanel(id);
    if(!user.setup)return startSetup(id);
    if(user.setup==='demo')return demoMission(id);
    cleanup();task=K.mission(id);source='live';
    phase='preflight';
    showPanel(`${head('Camera check',0,'backToMission')}
      <div class="panel-body centered">
        <div class="panel-illustration lilac">${art('wear')}${sparks()}</div>
        <h2>${task.title}</h2><p>Fit your phone horizontally and check your view before recording. Video stays on this device.</p>
      </div>${foot(button(ico('Camera',18)+'Open camera','toLive','','primary full')+button('Use demo mode','demo',id,'text-btn full'))}`);
  }
  function demoMission(id){
    cleanup();
    task=K.mission(id);source='demo';
    prepare();
  }
  async function enableCamera(next='mount'){
    const id=task?.id;
    if(!capable())return startSetup(id);
    clearTimeout(panelTimer);stopStreams();
    phase='permission';source='live';
    const target=++generation;
    showPanel(`${head('Camera access')}
      <div class="panel-body centered">
        <div class="panel-illustration lilac">${art('phone')}${sparks()}</div>
        <h2>Waiting for your camera</h2><p>Allow camera access to see your view. Audio stays off.</p>
      </div>${foot(button('Use demo mode',next==='mount'||!id?'setupDemo':'demo',id||'','soft full'))}`);
    try{
      const request=await navigator.mediaDevices.getUserMedia({video:{
        facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}
      },audio:false});
      if(target!==generation||phase!=='permission'){
        request.getTracks().forEach(t=>t.stop());return;
      }
      stream=request;
      const track=stream.getVideoTracks()[0];
      if(!track)throw Error('Missing video track');
      track.onended=()=>{
        if(phase==='stopping')return;
        if(phase==='recording'||phase==='paused'){
          stopReason='Camera disconnected.';stopCapture();
        }else startSetup(id,'Camera disconnected. Reconnect it or try the demo.');
      };
      if(next==='mount'){mountStep=0;fitMount()}
      else if(next==='frame')checkFrame();
      else prepare();
    }catch(e){
      if(target!==generation)return;
      const message=({
        NotAllowedError:'Camera access is off. Allow camera access in your browser and retry, or use the demo.',
        NotFoundError:'No camera found. Connect a camera or use the demo.',
        NotReadableError:'Camera busy. Close other camera apps and retry, or use the demo.',
        OverconstrainedError:'This camera cannot use the requested settings. Try the demo.'
      })[e.name]||'Camera unavailable. Retry or use the demo instead.';
      startSetup(id,message);
    }
  }
  function setupDemo(){
    const id=task?.id;
    cleanup();task=K.mission(id)||null;source='demo';mountStep=0;fitMount();
  }
  function fitMount(){
    phase='mount';
    const step=mountStep===0,track=stream?.getVideoTracks()[0],settings=track?.getSettings?.();
    const cameraLabel=demo()?'Demo mode':settings?.width?`Camera ready · ${settings.width} × ${settings.height}`:'Camera ready';
    showPanel(`${head('Head mount',2,'mountBack')}<div class="panel-body setup-body">
      <div class="centered">
        <div class="panel-illustration sky">${art(step?'mount':'wear','fit-img')}${sparks()}</div>
        <span class="mode-tag">${ico(demo()?'CirclePlay':'CircleCheck',15)}${cameraLabel}</span>
        <h2>${step?'Secure your phone':'Fit the strap'}</h2>
        <p>${step?'Place the phone sideways in the clamp. Keep the rear lenses clear and facing out.':'Center the phone above your eyes. Adjust the straps until it sits comfortably and your view is clear.'}</p>
      </div>
      <div class="mount-switch">${['mount','wear'].map((img,i)=>`<button ${act('mountSlide',i)} aria-pressed="${i===mountStep}">${art(img)}${i===0?'Phone':'Strap'}</button>`).join('')}</div>
      ${demo()?note('No mount needed for this walkthrough. You’ll use a sample view.','CirclePlay'):note('If the phone shifts or blocks your vision, adjust it before continuing.','ShieldCheck')}
      </div>${foot(button(step?'Next':'Check my view','nextMount','','primary full'))}`,'setup-panel');
  }
  const guideCorners=()=>'<div class="guide-corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
  function viewfinder(m,switchable=true){
    return `<div class="viewfinder">
      ${demo()?sampleFrames(m,0):'<video muted playsinline autoplay id="live"></video>'}
      ${guideCorners()}
      <span class="source-tag">${ico(demo()?'CirclePlay':'Video',15)}${demo()?'Demo':'Camera'}</span>
      ${!demo()&&switchable?circle('SwitchCamera','Switch camera','flip','','flip-camera'):''}
      <div class="view-flag" id="view-flag"></div>
      <div id="countdown" hidden></div>
    </div>`;
  }
  function activatePreview(){
    clearInterval(lightInterval);
    const video=$('#live');
    if(!video||!validStream())return;
    video.srcObject=stream;video.muted=true;
    video.play().catch(()=>{});
    const canvas=document.createElement('canvas');
    canvas.width=32;canvas.height=18;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const sample=()=>{
      if(!ctx||video.readyState<2||!video.videoWidth)return;
      try{
        ctx.drawImage(video,0,0,32,18);
        const data=ctx.getImageData(0,0,32,18).data;
        let total=0;
        for(let i=0;i<data.length;i+=4)total+=data[i]*.299+data[i+1]*.587+data[i+2]*.114;
        const level=total/(data.length/4);
        if(phase==='recording')brightness.push(level);
        previewIssue=level<32?'Add more light':level>238?'Reduce glare':'';
        const el=$('#lighting');
        if(el){el.textContent=previewIssue||'Lighting good';el.classList.toggle('warn',!!previewIssue)}
      }catch{clearInterval(lightInterval)}
    };
    sample();lightInterval=setInterval(sample,600);
  }
  function liveChecks(){
    const camera=stream?.getVideoTracks()[0]?.getSettings?.();
    const detail=demo()?'Sample view':camera?.width?`${camera.width} × ${camera.height}`:'Live view';
    return `<div class="live-checks"><span>${ico('Sun',17)}<span id="lighting">${demo()?'Lighting good':'Checking light…'}</span></span><span>${ico('Scan',17)}${detail}</span></div>`;
  }
  function checkFrame(){
    phase='frame';
    showPanel(`${head('Check your view',3,'fitMount')}
      <div class="panel-body setup-body">
        ${viewfinder(task||K.mission('dishes'))}${liveChecks()}
        <h3>Keep both hands in view</h3>
        <p>Angle the camera slightly down. Keep the work surface inside the corners and check that nothing blocks the lens.</p>
        ${note('Keep faces, screens and private details out of your recording.','ShieldCheck')}
      </div>
      ${foot(button(ico('Check',19)+(demo()?'Finish demo setup':'My view looks good'),'finishSetup','','primary full'))}`,'setup-panel');
    activatePreview();
  }
  function finishSetup(){
    const first=!user.setup;
    K.sync();user.setup=source;K.save();render();
    if(task){prepare();toast(first?'Setup complete · Ready to roll badge earned':'Setup complete');return}
    stopStreams();phase='setupDone';
    showPanel(`${heading('Setup complete')}<div class="panel-body centered">
      <div class="panel-illustration mint">${art('phone')}${sparks()}</div>
      <h2>Ready to roll!</h2><p>${demo()?'Demo mode is ready. You can switch to a live camera before recording.':'Your camera check is complete. Choose a mission to start recording.'}</p>
      ${first?'<div class="status-text success">'+ico('CircleCheck',18)+' Ready to roll badge earned</div>':''}
    </div>${foot(button('Browse missions','allMissions','','primary full'))}`);
    if(first)celebrate();
  }
  function prepare(){
    if(!task)return closePanel();
    if(!demo()&&!validStream())return enableCamera('prepare');
    phase='prepare';resetClip();stopSpeech();
    showPanel(`${head(task.title,0,'backToMission')}
      <div class="panel-body capture-body">
        <div class="camera-area">${viewfinder(task)}${demo()?'':'<span class="microphone-note">Only your hands and workspace · Audio off</span>'}</div>${liveChecks()}
        <div id="capture-info">
          <div class="row"><h3>${demo()?'Practice recording':'Ready to record?'}</h3>
            <span class="time-chip">${ico('Timer',16)}${demo()?demoTime+' sec':task.minutes+' min'}</span>
          </div>
          <p>${demo()?'Follow three sample shots in 12 seconds. Your camera stays off.':'You’ll have 10 seconds to get in position. Recording stops automatically at '+task.minutes+' minutes or when you tap Finish.'}</p>
          <div class="compact-steps">${task.steps.map((s,i)=>`<span><b>${i+1}</b>${s}</span>`).join('')}</div>
          ${demo()?'':'<div id="voice-option"></div>'+note('Only record your own hands and workspace. No sound is captured.','ShieldCheck')}
        </div>
      </div>
      ${foot(button('<i class="record-dot"></i>'+(demo()?'Start demo':'Start recording'),'beginCapture','','primary full')+
        button(demo()?ico('Camera',17)+'Use my camera':'Switch to demo mode',demo()?'realSetup':'demo',task.id,'text-btn full'))}`,'capture-panel');
    activatePreview();
    offerVoice();
  }
  function begin(){
    if(phase!=='prepare')return;
    if(!demo()&&!validStream())return startSetup(task.id,'Camera disconnected. Reconnect it to continue.');
    phase='countdown';
    let remaining=demo()?3:10;
    cue('Recording starts in ten seconds.');
    const overlay=$('#countdown');
    overlay.hidden=false;
    const showCount=()=>{overlay.innerHTML=`<div>${remaining}<span>Get ready</span></div>`};
    showCount();
    $('.flip-camera')?.remove();
    $('.panel-back')?.remove();
    $('#capture-info').innerHTML=`<h3>Keep your hands in frame</h3><p>${task.steps[0]}</p>`;
    $('.panel-foot').innerHTML=button('Cancel countdown','cancelCount','','soft full');
    countdown=setInterval(()=>{
      remaining--;
      if(remaining===3)cue('Three. Two. One.');
      if(remaining>0){showCount();haptic(8);return}
      clearInterval(countdown);overlay.hidden=true;
      startCapture();
    },1000);
  }
  function createRecorder(){
    const mimeTypes=['video/webm;codecs=vp8','video/mp4;codecs=avc1.42E01E','video/webm','video/mp4'];
    const type=mimeTypes.find(m=>MediaRecorder.isTypeSupported?.(m));
    const options={videoBitsPerSecond:2400000};
    if(type)options.mimeType=type;
    try{return new MediaRecorder(stream,options)}
    catch{return new MediaRecorder(stream)}
  }
  function startCapture(){
    if(!demo()){
      if(!validStream())return startSetup(task.id,'The camera disconnected. Retry to continue.');
      try{
        const settings=stream.getVideoTracks()[0].getSettings?.()||{};
        details={
          width:settings.width??$('#live').videoWidth,height:settings.height??$('#live').videoHeight,
          nominal_fps:settings.frameRate??null,lens:settings.facingMode??null
        };
        const r=createRecorder();
        recorder=r;
        const running=generation;
        r.ondataavailable=event=>{
          if(generation!==running||!event.data?.size)return;
          chunks.push(event.data);byteCount+=event.data.size;
          if(byteCount>180*1024*1024&&phase==='recording'){
            stopReason='Reached this device demo’s clip size limit.';stopCapture();
          }
        };
        r.onstop=()=>{
          if(generation!==running)return;
          if(phase!=='stopping'){
            seconds=elapsed();clearInterval(tick);
            stopReason='Recording stopped unexpectedly.';
          }
          stopStreams();
          clip=new Blob(chunks,{type:r.mimeType||chunks[0]?.type||'video/webm'});
          if(clip.size)url=URL.createObjectURL(clip);
          chunks=[];recorder=null;
          review();
        };
        r.onerror=()=>{
          if(generation!==running)return;
          startSetup(task.id,'Recording interrupted. Reconnect your camera to try again.');
        };
        r.start(1000);
      }catch{return startSetup(task.id,'This browser could not record video. Try another camera or use the demo.')}
    }
    started=performance.now();accumulated=0;seconds=0;
    phase='recording';stayAwake();haptic([22,20,20]);
    $('#capture-info').innerHTML=`<div class="record-time"><span id="rec-state"></span><b id="elapsed">00:00</b><span>/ ${clockText(limit())}</span></div>
      <div class="timeline" role="progressbar" aria-label="Recording time" aria-valuemin="0" aria-valuemax="${limit()}" aria-valuenow="0"><i></i></div>
      <div id="live-hint" aria-live="polite"></div>
      <div class="minimum" id="minimum"></div>`;
    recControls();tickClock();
    tick=setInterval(tickClock,120);
  }
  function recControls(){
    const paused=phase==='paused';
    const canPause=demo()||typeof recorder?.pause==='function';
    $('#rec-state').innerHTML=paused?ico('Pause',15)+' Paused':'<i class="record-dot"></i> Recording';
    $('#rec-state').classList.toggle('paused',paused);
    $('#view-flag').textContent=paused?'Paused':'';
    $('.panel-foot').classList.add('inline');
    $('.panel-foot').innerHTML=(canPause?button(ico(paused?'Play':'Pause',17)+(paused?'Resume':'Pause'),paused?'resumeCapture':'pauseCapture','','soft'):'')+
      button(ico('Square',16)+'Finish','stopCapture','','primary finish');
  }
  function elapsed(){
    return accumulated+(phase==='recording'?(performance.now()-started)/1000:0);
  }
  function tickClock(){
    if(phase!=='recording')return;
    seconds=Math.min(limit(),elapsed());
    if(seconds>=limit()){stopCapture();return}
    const pos=Math.floor(seconds);
    if($('#elapsed').dataset.second===String(pos))return;
    $('#elapsed').dataset.second=pos;
    $('#elapsed').textContent=clockText(pos);
    $('.timeline i').style.width=seconds/limit()*100+'%';
    $('.timeline').setAttribute('aria-valuenow',pos);
    const step=Math.min(2,Math.floor(seconds/limit()*3));
    if(pos===limit()-10)cue('Ten seconds left.');
    if($('#live-hint').dataset.step!==String(step)){
      $('#live-hint').dataset.step=step;
      if(demo())selectFrame(step);
      else cue((step===0?'Recording. ':'')+task.steps[step]);
      $('#live-hint').innerHTML=`<span>Step ${step+1} of 3</span><strong>${task.steps[step]}</strong>`;
    }
    $('#minimum').textContent=pos<minimum()?`Record at least ${minimum()-pos}s more for review.`:'Finish once you’ve shown all three steps.';
  }
  function pause(){
    if(phase!=='recording')return;
    if(recorder?.state==='recording'){
      try{recorder.pause()}catch{return}
    }
    accumulated=elapsed();phase='paused';stopSpeech();releaseWake();recControls();
  }
  function resume(){
    if(phase!=='paused')return;
    if(recorder?.state==='paused'){
      try{recorder.resume()}catch{stopReason='Camera could not resume.';stopCapture();return}
    }
    started=performance.now();phase='recording';stayAwake();recControls();cue('Recording resumed.');
  }
  function stopCapture(){
    if(!['recording','paused'].includes(phase))return;
    clearConfirm();seconds=Math.min(elapsed(),limit());
    clearInterval(tick);clearInterval(lightInterval);releaseWake();
    phase='stopping';
    cue('Recording finished.');haptic(25);
    if(recorder){
      $('.panel-foot').innerHTML='<span class="saving">Preparing your clip…</span>';
      if(recorder.state!=='inactive'){
        try{recorder.stop()}catch{startSetup(task.id,'We couldn’t finish the recording. Try again.')}
      }
      return;
    }
    review();
  }
  function review(){
    clearConfirm();
    phase='review';
    const short=seconds<minimum();
    const recorded=demo()||!!clip?.size;
    const issue=stopReason||(!recorded?'No video was captured.':short?`This clip is shorter than ${minimum()} seconds. Try again to pass the quality check.`:'');
    const visibleStep=Math.min(2,Math.floor(seconds/demoTime*3));
    const media=demo()?(short?sceneImage(task,'',visibleStep):sampleFrames(task,2)):url?`<video id="replay" src="${url}" controls playsinline preload="auto"></video>`:art('phone','no-recording');
    showPanel(`${heading('Review recording')}<div class="panel-body">
      <div class="viewfinder clip">${media}${demo()?'<span class="source-tag">Demo sample</span>':''}</div>
      ${demo()&&!short?sampleSteps(task,'chooseFrame',2):''}
      <div class="review-details">
      <div class="review-line"><h3>${task.title}</h3><span>${ico('Clock3',16)}${clockText(Math.floor(seconds))}</span></div>
      ${issue?note(issue,'CircleAlert'):''}
      <p class="review-copy">${demo()?'Try a simulated review of this practice clip.':'Check that both hands and the entire task are visible.'}</p>
      ${url?Clips.choose(clip)+Clips.downloadLink(url,clip,{id:task.id,day:K.day()}):''}
      ${note('AI review is simulated. Nothing is uploaded.','Sparkles')}
      </div>
    </div>${foot(button(ico('RotateCcw',17)+'Retake','retake','','soft')+button(ico('ScanLine',18)+'Check with AI','validate','','primary',recorded?'':'disabled'),'inline')}`,'capture-panel');
  }
  function validate(){
    if(phase!=='review')return;
    keepClip=Boolean(!demo()&&clip&&$('#keep-clip')?.checked);
    phase='checking';
    const light=brightness.length?brightness.reduce((a,b)=>a+b)/brightness.length:126;
    const checks=[
      {label:'Clip length',value:clockText(Math.floor(seconds)),pass:seconds>=minimum(),reason:`Record for at least ${minimum()} seconds so all three steps are visible.`},
      {label:'Lighting & clarity',value:'Clear',pass:light>25&&light<243,reason:light<26?'Move to a brighter spot and make sure the lens is clear.':'Move away from glare so the camera can see your hands.'},
      {label:'Hands in frame',value:'In view',pass:true},
      {label:'Task completion',value:'Complete',pass:true}
    ];
    const media=demo()?sceneImage(task):`<video muted playsinline preload="auto" src="${url}"></video>`;
    showPanel(`${heading('AI review')}
      <div class="panel-body centered">
        <div class="viewfinder analyzing">${media}<div class="scan-beam"></div>${guideCorners()}</div>
        <h2>Checking your clip…</h2><p class="sim-label">Simulated review · ${task.title}</p>
        <div class="checks" aria-live="polite">${checks.map(c=>`<div>${ico('Circle',19)}${c.label}<span></span></div>`).join('')}</div>
      </div>`,'capture-panel');
    let index=0;
    const rows=$$('.checks>div');
    rows[0].className='working';
    reviewTimer=setInterval(()=>{
      if(phase!=='checking'){clearInterval(reviewTimer);return}
      if(index===checks.length){clearInterval(reviewTimer);award(light);return}
      const check=checks[index];
      const row=rows[index];
      row.className=check.pass?'passed':'failed';
      row.innerHTML=`${ico(check.pass?'CircleCheck':'CircleAlert',19)}${check.label}<span>${check.pass?check.value:'Retry'}</span>`;
      if(!check.pass){
        clearInterval(reviewTimer);panelTimer=setTimeout(()=>failed(check),670);return;
      }
      if(index+1<rows.length)rows[index+1].className='working';
      index++;
    },620);
  }
  function failed(check){
    if(phase!=='checking')return;
    phase='failed';
    showPanel(`${heading('Try another take')}
      <div class="panel-body centered">
        <div class="panel-illustration peach">${art('framing')}</div>
        <h2>${check.label==='Clip length'?'Clip too short':'Adjust the lighting'}</h2><p>${check.reason}</p>
        <p class="sim-label">No rewards were deducted. You can try again.</p>
      </div>${foot(button(ico('RotateCcw',18)+'Record again','retake','','primary full')+button('Back to review','previousReview','','text-btn full'))}`);
  }
  function animatePrize(row){
    const labels=$$('.prize-totals>span');
    const started=performance.now()+140;
    const set=(el,text)=>{
      const node=[...el.childNodes].find(c=>c.nodeType===Node.TEXT_NODE);
      if(node)node.textContent=text;
    };
    if(!user.motion||labels.length!==2)return;
    const frame=time=>{
      if(!labels[0].isConnected)return;
      const t=Math.max(0,Math.min(1,(time-started)/740)),v=1-(1-t)**3;
      set(labels[0],'+'+number(Math.round(row.tokens*v)));
      set(labels[1],'+'+number(Math.round(row.xp*v))+' XP');
      if(t<1)requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  async function award(light){
    if(phase!=='checking')return;
    phase='reward';
    const outcome=K.complete(task.id,{
      seconds:Math.floor(seconds),quality:Math.min(99,95+Math.round(seconds)%4)-Math.round(Math.abs(light-125)/34),
      mode:demo()?'Demo':'Camera'
    });
    if(!outcome){closePanel();render();toast('This mission was already credited today.');return}
    const {row,bonus,prevLevel,unlocks,badges}=outcome;
    let clipMessage='',retainForDownload=false;
    if(keepClip){
      const token=generation;
      const title=$('.analyzing + h2');
      if(title)title.textContent='Saving on this device…';
      try{
        await Clips.save(row,clip,{...details,duration_seconds:Math.round(seconds*100)/100});
        clipMessage=button(ico('CirclePlay',18)+'View saved clip','openClip',row.key,'soft full');
      }catch{
        retainForDownload=true;
        clipMessage=note('Your browser could not store this clip. Save the video now to keep it.','CircleAlert')+Clips.downloadLink(url,clip,row);
      }
      if(token!==generation){render();return}
    }
    if(!retainForDownload)resetClip();
    render();
    const levelled=prevLevel<K.level();
    const nextTask=[...K.picks(),...K.catalog].find(m=>!K.done(m.id)&&!K.locked(m));
    const extra=[
      ...(bonus?[[art('chest'),'Daily goal bonus',token(K.BONUS,'+')]]:[]),
      ...unlocks.map(m=>[art(m.id),'Unlocked',m.title]),
      ...badges.map(b=>[art(b.id),'New badge',b.title])
    ];
    showPanel(`${closeButton()}
      <div class="panel-body centered prize-body">
        <div class="prize-art ${levelled?'butter':'lilac'}">${art(levelled?'trophy':'kvitka')}${sparks()}</div>
        <h2 id="dialog-title">${levelled?'Level '+K.level()+' unlocked!':'Mission complete!'}</h2>
        <p>${task.title} · ${row.quality}% quality score</p>
        <div class="prize-totals" role="group" aria-label="Earned ${row.tokens} tokens and ${row.xp} XP">${token(row.tokens,'+')}<i></i>${xpLabel(row.xp,'+')}</div>
        <div class="prize-progress">
          <div class="row"><strong>Level ${K.level()}</strong><span>${number(K.levelXP())} / ${number(K.LEVEL_XP)} XP</span></div>
          ${meter(K.levelXP(),K.LEVEL_XP,'Experience points')}
        </div>
        ${extra.map(([icon,label,value])=>`<div class="extra-reward">${icon}${label}<b>${value}</b></div>`).join('')}
        ${clipMessage}
        <span class="sim-label">${ico('CircleCheck',15)}Demo rewards added to your wallet</span>
      </div>${foot(button(nextTask?'Next mission':'All missions',nextTask?'nextMission':'go',nextTask?.id||'missions','primary full')+
        button('View wallet','go','wallet','text-btn full'))}`,'reward-panel');
    animatePrize(row);celebrate();
  }
  function retake(){
    clearConfirm();resetClip();
    if(demo())prepare();
    else enableCamera('prepare');
  }
  function backToMission(){
    const id=task?.id;
    cleanup();
    if(id)missionPanel(id);else closePanel();
  }
  Object.assign(actions,{
    spoken:(_,el)=>{
      K.sync();user.spoken=!user.spoken;K.save();
      el.setAttribute('aria-checked',String(user.spoken));
      if(user.spoken)cue('Spoken instructions on.');else stopSpeech();
    },
    setup:()=>startSetup(),realSetup:id=>startSetup(id),
    startMission:openMission,demo:demoMission,
    enableCamera:()=>enableCamera(),toLive:()=>enableCamera('prepare'),setupDemo,
    mountSlide:n=>{mountStep=+n;fitMount()},
    nextMount:()=>{if(mountStep===0){mountStep=1;fitMount()}else checkFrame()},
    mountBack:()=>{if(mountStep===1){mountStep=0;fitMount()}else startSetup(task?.id)},
    flip:()=>{
      const next=phase==='frame'?'frame':'prepare';
      facing=facing==='user'?'environment':'user';
      enableCamera(next);
    },
    fitMount,finishSetup,beginCapture:begin,
    cancelCount:()=>{clearInterval(countdown);prepare()},
    pauseCapture:pause,resumeCapture:resume,stopCapture,keepRecording,
    discard:()=>{clearConfirm();closePanel()},retake,previousReview:review,validate,
    backToMission,nextMission:id=>{cleanup();missionPanel(id)}
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return;
    if(phase==='recording')pause();
    if(phase==='countdown'){clearInterval(countdown);prepare()}
  });
  window.addEventListener('pagehide',()=>{
    if(phase!=='idle')closePanel();
  });
  return {cleanup:()=>{clearConfirm();cleanup()},requestClose};
})();
