'use strict';

/* Local, opt-in collection. Store media separately from the small game ledger.
   No device IDs, account details, face or hand detections are exported. */
const Clips=(()=>{
  let previewUrl='',current=null,revision=0;
  const available=()=>{
    try{return K.persistent&&!!window.indexedDB}catch{return false}
  };
  const displaySize=blob=>blob.size<1024*1024?Math.ceil(blob.size/1024)+' KB':(blob.size/1024/1024).toFixed(1)+' MB';
  function transaction(mode,operation){
    return new Promise((resolve,reject)=>{
      const open=indexedDB.open('kvitka.device.1',1);
      open.onupgradeneeded=()=>open.result.createObjectStore('clips');
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result;
        try{
          const tx=db.transaction('clips',mode);
          const req=operation(tx.objectStore('clips'));
          tx.oncomplete=()=>{db.close();resolve(req.result)};
          tx.onabort=()=>{db.close();reject(tx.error)};
        }catch(error){db.close();reject(error)}
      };
    });
  }
  function mark(key,value){
    K.sync();
    const row=user.log.find(r=>r.key===key);
    if(row){
      if(value)row.hasClip=true;
      else delete row.hasClip;
      K.save();
    }
  }
  async function save(row,video,details){
    const m=K.mission(row.id);
    const metadata={
      schema:'kvitka-sample-v1',
      task:{id:row.id,title:m.title,skill:m.skill,instructions:m.steps},
      capture:{
        perspective:'first-person',audio:false,
        video_type:video.type,bytes:video.size,
        ...details
      },
      review:{simulated:true,quality_score:row.quality,status:'approved'},
      notes:'Task steps are prompts, not verified or time-aligned annotations. Check the recording before any training use.'
    };
    await transaction('readwrite',store=>store.put({video,metadata},row.key));
    mark(row.key,true);
  }
  function release(){
    revision++;
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl='';current=null;
  }
  function choose(blob){
    if(!available())return '';
    return `<label class="save-local">
      <input id="keep-clip" type="checkbox">
      <span><b>Keep a copy on this device</b>Replay or export from Profile · ${displaySize(blob)}</span>
    </label>`;
  }
  function downloadLink(url,video,row){
    const ext=video.type.includes('mp4')?'mp4':'webm';
    return `<a class="save-video" href="${url}" download="kvitka-${row.id}-${row.day}.${ext}">${ico('Download',16)}Save video</a>`;
  }
  function buttonFor(row){
    return `<button class="watch-clip" ${act('openClip',row.key)}>
      ${ico('CirclePlay',23)}<span><b>View recording</b>Saved on this device</span>${chevron}
    </button>`;
  }
  async function openClip(key){
    const row=user.log.find(r=>r.key===key);
    if(!row)return;
    const token=++revision;
    let data;
    try{data=await transaction('readonly',store=>store.get(key))}
    catch{return toast('This device can’t access its saved clips right now.')}
    if(token!==revision)return;
    if(!data){
      mark(key,false);render();receipt(key);toast('The browser no longer has this clip.');return;
    }
    const {video,metadata}=data;
    const playURL=URL.createObjectURL(video);
    const {width,height}=metadata.capture;
    showPanel(`${heading('Saved recording','receipt',key)}
      <div class="panel-body">
        <div class="viewfinder clip"><video src="${playURL}" playsinline controls preload="metadata"></video></div>
        <div class="review-line"><h3>${entryTitle(row)}</h3><span>${ico('Clock3',15)}${clockText(row.seconds)}</span></div>
        <div class="clip-meta">${getDate(row.at,true)} · ${width&&height?width+' × '+height+' · ':''}${displaySize(video)}</div>
        <div class="clip-actions">${downloadLink(playURL,video,row)}
        ${button(ico('Trash2',16)+'Delete clip','confirmDeleteClip',key,'text-btn')}</div>
        ${note('Export a ZIP with the video and a JSON file containing the mission steps, camera settings and simulated review.','FileVideo')}
      </div>
      ${foot(button(ico('Download',18)+'Export sample','exportSample',key,'primary full'))}`,'clip-panel');
    previewUrl=playURL;
    current=data;
  }
  function confirmDeleteClip(key){
    showPanel(`${heading('Delete this clip?')}
      <div class="panel-body"><p>The saved video will be removed from this browser. You’ll keep the mission history, XP and tokens. This can’t be undone.</p></div>
      ${foot(button('Keep clip','openClip',key,'soft')+button(ico('Trash2',17)+'Delete clip','deleteClip',key,'danger'),'inline')}`);
  }
  async function deleteClip(key){
    const token=revision;
    try{
      await transaction('readwrite',store=>store.delete(key));
      mark(key,false);render();
      if(revision===token){receipt(key);toast('Clip deleted')}
    }catch{toast('Couldn’t delete this clip. Please retry.')}
  }
  async function exportSample(key,el){
    if(!current||el.disabled)return;
    const {video,metadata}=current;
    const token=revision;
    const normal=el.innerHTML;
    el.disabled=true;el.textContent='Preparing ZIP…';
    try{
      const data=new JSZip();
      const filename='recording.'+(video.type.includes('mp4')?'mp4':'webm');
      data.file(filename,video);
      data.file('sample.json',JSON.stringify({...metadata,file:filename},null,2));
      const bundle=await data.generateAsync({type:'blob',compression:'STORE',streamFiles:true});
      if(revision!==token)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(bundle);
      link.download='kvitka-'+key+'.zip';
      panel.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }catch{
      toast('This device couldn’t package the sample. You can still save the video.');
    }finally{if(el.isConnected){el.disabled=false;el.innerHTML=normal}}
  }
  Object.assign(actions,{openClip,confirmDeleteClip,deleteClip,exportSample});
  return {available,save,release,choose,downloadLink,buttonFor};
})();
