'use strict';

/* Every sheet is opened on the same native dialog so keyboard focus,
   Escape and resource cleanup behave consistently. */
let panelTimer, panelType='', returnFocus=null;
const closeButton = () => circle('X','Close','close','','panel-close');
const backButton = (action,param='')=>circle('ChevronLeft','Back',action,param,'panel-back');
const heading = (title,action,param='')=>`<div class="panel-head">${action?backButton(action,param):''}<h2 id="dialog-title">${title}</h2>${closeButton()}</div>`;
const foot = (content,cls='')=>`<div class="panel-foot ${cls}">${content}</div>`;
const note = (text,icon='Info')=>`<div class="notice">${ico(icon,18)}<span>${text}</span></div>`;
const metrics = (...pairs)=>`<div class="metrics">${pairs.map(([label,value])=>`<div><span>${label}</span><b>${value}</b></div>`).join('')}</div>`;
const sceneImage = (m,cls='',frame=1)=>art('views/'+m.id+'-'+frame,'example '+cls,`First-person view for step ${frame+1} of ${m.title.toLowerCase()}`);
function sampleFrames(m,active=1){
  return `<div class="samples" data-step="${active}">${[0,1,2].map(i=>sceneImage(m,'sample',i)).join('')}</div>`;
}
function sampleSteps(m,action,active=1){
  return `<div class="sample-steps" aria-label="Recording preview" role="group">${m.steps.map((s,i)=>`<button type="button" ${act(action,i)} aria-pressed="${i===active}">${sceneImage(m,'',i)}<span>Step ${i+1}</span></button>`).join('')}</div>`;
}
function selectFrame(i,el){
  const frames=$('.samples');
  if(!frames)return;
  frames.dataset.step=i;
  if(el)selectChip(el);
}
function showPanel(html,type='default'){
  Clips.release();
  clearTimeout(panelTimer);
  $('#burst').replaceChildren();
  $('#announcement').textContent='';
  $('#toast').classList.remove('visible');
  if(!dialog.open)returnFocus=document.activeElement;
  panelType=type;
  dialog.className=type;
  panel.innerHTML=html;
  panel.scrollTop=0;
  panel.classList.remove('opening');void panel.offsetWidth;panel.classList.add('opening');
  if(!dialog.open){dialog.showModal();document.documentElement.classList.add('sheet-open')}
  panel.setAttribute('tabindex','-1');
  panel.focus({preventScroll:true});
  if($('#dialog-title'))$('#announcement').textContent=$('#dialog-title').textContent;
}
function closePanel(){
  clearTimeout(panelTimer);
  Clips.release();
  Capture.cleanup();
  $('#burst').replaceChildren();
  if(dialog.contains($('#toast')))document.body.appendChild($('#toast'));
  if(dialog.open)dialog.close();
  panel.replaceChildren();
  panelType='';
  document.documentElement.classList.remove('sheet-open');
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  if(dayRendered!==K.day())render();
}
function dismiss(){
  if(!Capture.requestClose())closePanel();
}
dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
let clickedOutside=false;
dialog.addEventListener('pointerdown',e=>{clickedOutside=e.target===dialog});
dialog.addEventListener('click',e=>{if(clickedOutside&&e.target===dialog)dismiss();clickedOutside=false});
function celebrate(){
  haptic([30,45,20,45,40]);
  if(!user.motion)return;
  const colors=['#ffc035','#7452f7','#ff759b','#49d6aa','#8dc5ff','#b98aff'];
  const layer=$('#burst');
  for(let i=0;i<42;i++){
    const p=document.createElement('i');
    p.style.cssText=`--x:${Math.random()*100}%;--drift:${Math.round(Math.random()*200-100)}px;--spin:${Math.round(Math.random()*980-490)}deg;--delay:${Math.random()*.55}s;--speed:${1.3+Math.random()*1.7}s;background:${colors[i%colors.length]}`;
    layer.append(p);
    p.addEventListener('animationend',()=>p.remove(),{once:true});
  }
}
function missionPanel(id){
  const m=K.mission(id), done=K.done(id);
  if(done)return receipt(done.key);
  const locked=K.locked(m);
  showPanel(`<div class="mission-banner ${m.tone}">${closeButton()}${bookmark(m)}
    ${art(m.id)}${diffTag(m)}</div>
    <div class="panel-body">
      <div class="mission-head"><h2 id="dialog-title">${m.title}</h2>${token(m.tokens,'+')}</div>
      ${meta(m)}
      <p class="why">${m.why}</p>
      ${locked?`<div class="lock-block">
        <h3>${ico('LockKeyhole',20)}Unlock at level ${m.level}</h3>
        ${meter(K.xp(),(m.level-1)*K.LEVEL_XP,'Required XP')}
        <p>Earn ${number((m.level-1)*K.LEVEL_XP-K.xp())} more XP to try this rare mission.</p>
      </div>`:
      `<div class="row"><h3>What to capture</h3><button class="text-btn" ${act('example',id)}>${ico('Eye',16)} Example</button></div>
        <ol class="steps">${m.steps.map(step=>`<li>${step}</li>`).join('')}</ol>`}
    </div>
    ${foot(locked?button('Find available missions','allMissions','', 'primary full'):button(ico('Video',19)+'Start mission','startMission',id,'primary full')+button(ico('Play',15)+'Try a 12-second demo','demo',id,'text-btn full'))}`,'mission-panel');
}
function examplePanel(id){
  const m=K.mission(id);
  showPanel(`${heading('Framing example','mission',id)}
    <div class="panel-body">
      <div class="example-frame">${sampleFrames(m)}<div class="guide-corners"><i></i><i></i><i></i><i></i></div></div>
      ${sampleSteps(m,'chooseFrame')}<h3>${m.title}</h3><p class="why">Aim down just enough to see both hands. Keep the whole task in the center, with light falling on the work surface.</p>
      ${note('Keep faces, addresses, screens and private details out of the frame.','ShieldCheck')}
    </div>${foot(button('Back to mission','mission',id,'primary full'))}`);
}
function streakPanel(){
  const n=K.streak(),done=K.today().length>0;
  showPanel(`${heading('Your streak')}<div class="panel-body">
    <div class="centered"><div class="panel-illustration peach">${art('fire')}${sparks()}</div>
      <h2>${n?n+'-day streak':'Start a new streak'}</h2>
      <p>${done?'Today counts! Finish a mission tomorrow to keep your streak going.':'Complete a mission before midnight to '+(n?'keep your streak going.':'start your streak.')}</p>
    </div>${week()}
    ${metrics(['Best streak',plural(K.streak(true),'day')],['Next reset','Local midnight'])}
    </div>${foot(button('Explore missions','allMissions','','primary full'))}`);
}
function goalPanel(){
  const list=K.today(), hit=list.length>=K.GOAL;
  showPanel(`${heading('Daily goal')}
    <div class="panel-body">
      <div class="centered"><div class="panel-illustration lilac">${art('chest')}${sparks()}</div>
        <h2>${hit?'Bonus unlocked!':'Complete 3 missions'}</h2>
        <p>${hit?'You earned 100 extra tokens today. A new goal starts at midnight.':'Finish any three different missions today for a 100-token bonus.'}</p>
      </div>
      <div class="goal-rows">${Array.from({length:K.GOAL},(_,i)=>{
        const m=list[i]?K.mission(list[i].id):null;
        return m?`<div>${entryIcon(list[i])}${m.title}${ico('CircleCheck',20,'success')}</div>`:`<div><span class="entry-icon slate">${i+1}</span>Choose a mission</div>`;
      }).join('')}</div>
    </div>${foot(button(hit?'View wallet':'Browse missions',hit?'go':'allMissions',hit?'wallet':'','primary full'))}`);
}
function badgePanel(id){
  const b=K.badges().find(a=>a.id===id);
  showPanel(`${heading('Achievement')}
    <div class="panel-body"><div class="centered">
      <div class="panel-illustration ${b.unlocked?'butter':'lilac'}">${art(b.id)}${sparks()}</div>
      <h2>${b.title}</h2><p>${b.text}</p>
      <span class="status-text ${b.unlocked?'success':''}">${b.unlocked?ico('CircleCheck',18)+' Unlocked':ico('LockKeyhole',18)+' Locked'}</span>
    </div>
    <div class="row badge-value"><strong>Progress</strong>${number(b.value)} / ${number(b.target)}</div>${meter(b.value,b.target,b.title)}
    </div>${foot(b.unlocked?button('Done','close','','primary full'):button(id==='phone'?'Start setup':'Browse missions',id==='phone'?'setup':'allMissions','','primary full'))}`);
}
let draftFilters;
function filtersPanel(reset=false){
  draftFilters=reset?defaultFilters():{...filters};
  const groups=[
    ['category','Skill',['All',...Object.keys(K.skills)]],
    ['difficulty','Difficulty',['Any','Easy','Medium','Hard']],
    ['time','Duration',['Any','5 min or less','6–10 min','Over 10 min']],
    ['sort','Sort by',['Recommended','Highest reward','Shortest time']]
  ];
  showPanel(`${heading('Filter missions')}<div class="panel-body filters-body">
    ${groups.map(([key,title,values])=>`<section class="choice" data-key="${key}"><h3>${title}</h3>
      ${chips(values,draftFilters[key],'filterPick')}</section>`).join('')}
    </div>${foot(button('Reset','resetFilters','','soft')+button('Apply filters','applyFilters'),'inline')}`);
}
function selectChip(el){
  $$('[aria-pressed]',el.parentElement).forEach(item=>item.setAttribute('aria-pressed',String(item===el)));
}
/* Wallet transfers use fictional destinations only. */
function receipt(key){
  const row=user.log.find(r=>r.key===key);
  if(!row)return;
  const payout=row.kind==='withdrawal',amount=Math.abs(row.tokens),m=K.mission(row.id);
  const fields=[
    ['Status',`<span class="success">${ico('CircleCheck',16)} ${payout?'Simulated':m?'Approved':'Earned'}</span>`],
    ['Date',getDate(row.at,true)+' · '+getTime(row.at)],
    ['Token value',dollars(amount)+' USD']
  ];
  if(m) fields.push(['XP earned',xpLabel(row.xp,'+')],['Duration',clockText(row.seconds)],['Quality score',row.quality+'%'],['Recording',row.mode]);
  if(payout)fields.push(['Destination',methodFor(row.method).label]);
  showPanel(`${heading(m?'Mission details':payout?'Withdrawal details':'Reward details')}
    <div class="panel-body">
      <div class="centered receipt">${entryIcon(row)}<h2>${entryTitle(row)}</h2>${token(amount,payout?'−':'+')}</div>
      ${row.hasClip?Clips.buttonFor(row):''}
      ${metrics(...fields)}
      ${note(payout?'Demo withdrawal. No funds were transferred.':m?(row.day===K.day()?'Completed for today. This mission reopens at midnight.':'This is a past activity. AI checks and rewards are simulated.'):'Three different missions completed in one day.',m?'CircleCheck':'Info')}
    </div>${foot(m&&!K.done(m.id)?button('Do this mission again','mission',m.id,'primary full'):button('Done','close','','primary full'))}`);
}
function walletHelp(){
  showPanel(`${heading('How rewards work')}<div class="panel-body">
    <div class="panel-illustration butter">${art('token')}${sparks()}</div>
    ${metrics(['100 tokens','$1.00 USD'],['Minimum withdrawal','500 tokens'],['Daily goal bonus','100 tokens'],['Processing fee','$0.00'])}
    <p>Every approved mission earns tokens. Complex and rare tasks pay more. Each mission pays once per day.</p>
    ${note('Kvitka is a demo. Tokens and withdrawals are simulated and have no cash value.','Info')}
    </div>${foot(button('Got it','close','','primary full'))}`);
}
let transfer;
function withdrawPanel(restore=false){
  if(K.balance()<K.MIN_PAYOUT){
    showPanel(`${heading('Withdraw')}<div class="panel-body centered">
      <div class="panel-illustration butter">${art('token')}${sparks()}</div>
      <h2>${number(K.MIN_PAYOUT-K.balance())} more tokens</h2>
      <p>The minimum withdrawal is 500 tokens ($5.00). Complete a mission to grow your demo balance.</p>
      </div>${foot(button('Find a mission','allMissions','','primary full'))}`);
    return;
  }
  if(!restore)transfer={amount:500,method:'card'};
  showPanel(`${heading('Withdraw')}
    <form id="withdraw-form" novalidate>
      <div class="panel-body">
        <div class="row amount-label"><label for="amount">Token amount</label><span>${number(K.balance())} available</span></div>
        <div class="amount-field">${art('token')}<input id="amount" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="10" value="${transfer.amount}" aria-describedby="estimate amount-error"><button type="button" class="text-btn" ${act('maxAmount')}>Max</button></div>
        <div id="estimate" aria-live="polite"></div><div class="error" id="amount-error" role="alert"></div>
        <h3 class="method-title">Demo destination</h3>
        <div class="methods">${K.receipts.map(m=>`<button type="button" class="method" ${act('method',m.id)} aria-pressed="${transfer.method===m.id}">${ico(m.icon,22)}<span><b>${m.name}</b>${m.label}</span>${ico('Check',18)}</button>`).join('')}</div>
        ${note('Simulated withdrawal. No real money will move.','ShieldCheck')}
      </div>
      ${foot('<button type="submit" class="btn primary full">Review withdrawal</button>')}
    </form>`);
  amountChanged();
  $('#amount').addEventListener('input',amountChanged);
  $('#withdraw-form').addEventListener('submit',e=>{e.preventDefault();if(amountChanged())reviewTransfer();else $('#amount').focus()});
}
function amountChanged(){
  const raw=$('#amount').value.trim(),n=Number(raw);
  const error=!/^\d+$/.test(raw)?'Enter a whole number of tokens.':n>K.balance()?'Amount exceeds your available balance.':n<K.MIN_PAYOUT?'The minimum is 500 tokens.':'';
  $('#amount-error').textContent=error;
  $('#amount').setAttribute('aria-invalid',String(!!error));
  $('#estimate').textContent=error?'100 tokens = $1.00':dollars(n)+' USD · 100 tokens = $1.00';
  if(!error)transfer.amount=n;
  return !error;
}
function reviewTransfer(){
  const {amount,method}=transfer;
  showPanel(`${heading('Review withdrawal','editTransfer')}<div class="panel-body">
    <div class="centered transfer"><h2>${dollars(amount)}</h2>${token(amount)}</div>
    ${metrics(['To',methodFor(method).label],['Fee','$0.00'],['Remaining balance',token(K.balance()-amount)])}
    ${note('This will deduct tokens from your demo balance. No money will be sent.','ShieldCheck')}</div>
    ${foot(button('Confirm withdrawal','confirmTransfer','','primary full'))}`);
}
function confirmTransfer(){
  if(!transfer)return;
  const row=K.withdraw(transfer.amount,transfer.method);
  transfer=null;
  if(!row){closePanel();render();toast('Balance changed. Check the amount and try again.');return}
  transactions='All';entryCount=6;render();
  showPanel(`${heading('Withdrawal')}<div class="panel-body">
    <div class="centered">
      <div class="panel-illustration mint">${art('phone')}${sparks()}</div>
      <h2>Withdrawal simulated</h2>
      <p>${dollars(-row.tokens)} to ${methodFor(row.method).label}. No real money was transferred.</p>
    </div>${metrics(['Tokens deducted',token(-row.tokens)],['New balance',token(K.balance())])}
    </div>${foot(button('Back to wallet','close','','primary full'))}`);
  haptic([20,30,30]);
}
let profileDraft;
function editProfile(){
  profileDraft={avatar:user.avatar,skills:[...user.skills]};
  showPanel(`${heading('Edit profile')}<form id="profile-form" novalidate>
      <div class="panel-body">
        <label for="display-name" class="field-label">Display name</label>
        <input id="display-name" maxlength="32" class="input" value="${esc(user.name)}" autocomplete="off" required aria-describedby="name-error">
        <div class="error" id="name-error" role="alert"></div>
        <h3 class="choice-h">Your avatar</h3>
        <div class="avatar-choices">${[0,1,2,3].map(i=>`<button type="button" ${act('selectAvatar',i)} aria-label="Avatar ${i+1}" aria-pressed="${user.avatar===i}">${avatar(i)}</button>`).join('')}</div>
        <h3 class="choice-h">Skills</h3>
        <div class="chips">${Object.entries(K.skills).map(([skill,icon])=>`<button type="button" class="chip" ${act('toggleSkill',skill)} aria-pressed="${user.skills.includes(skill)}">${ico(icon,16)}${skill}</button>`).join('')}</div>
      </div>${foot('<button class="btn primary full" type="submit">Save changes</button>')}
    </form>`);
  $('#profile-form').addEventListener('submit',e=>{
    e.preventDefault();
    const name=$('#display-name').value.trim().replace(/\s+/g,' ');
    if(!name){
      $('#name-error').textContent='Enter a display name.';
      $('#display-name').focus();return;
    }
    K.sync();Object.assign(user,profileDraft,{name});K.save();closePanel();render();toast('Profile saved');
  });
}
function settings(){
  showPanel(`${heading('Settings')}<div class="panel-body">
    <h3>Game feel</h3>
    <div class="setting-list">
      ${[['haptics','Vibrate','Haptic feedback','On supported devices'],['motion','Sparkles','Animations','Include reward confetti']].map(([key,icon,label,desc])=>`<button role="switch" aria-checked="${user[key]}" ${act('togglePref',key)}>
        ${ico(icon,21)}<span><strong>${label}</strong>${desc}</span><i></i>
      </button>`).join('')}
    </div>
    <h3>Recording</h3>
    <div class="setting-list">
      <button ${act('setup')}>${ico('Video',21)}<span><strong>Camera &amp; head mount</strong>${user.setup?'Repeat setup':'Set up your device'}</span>${chevron}</button>
      <button ${act('privacy')}>${ico('ShieldCheck',21)}<span><strong>Privacy &amp; demo data</strong>Where your data goes</span>${chevron}</button>
    </div></div>${foot(button('Done','close','','primary full'))}`);
}
function privacy(){
  showPanel(`${heading('Privacy &amp; demo data','settings')}
    <div class="panel-body privacy">
      <h3>Recording stays on this device</h3>
      <p>Kvitka only opens the camera when you choose it. Audio is off. By default, the clip is cleared when you leave. Select “Keep a copy on this device” to save an approved video in this browser. You can export or delete it from your profile.</p>
      <h3>Simulated AI and rewards</h3>
      <p>The demo uses sample images. Live clips get basic light and duration checks. Task recognition, scores, tokens and payouts are simulated. No video is uploaded or used for training.</p>
      <h3>Progress is local</h3>
      <p>Your profile, preferences and history live in this browser. Clearing site data removes them and any saved clips. Other devices have their own progress.</p>
    </div>${foot(button('Got it','settings','','primary full'))}`);
}
Object.assign(actions,{
  close:dismiss,mission:missionPanel,example:examplePanel,chooseFrame:selectFrame,streak:streakPanel,goal:goalPanel,badge:badgePanel,
  filters:()=>filtersPanel(),resetFilters:()=>filtersPanel(true),
  filterPick:(value,el)=>{draftFilters[el.closest('[data-key]').dataset.key]=value;selectChip(el)},
  applyFilters:()=>{filters={...draftFilters,scope:filters.scope,q:filters.q};closePanel();render()},
  receipt,walletHelp,withdraw:()=>withdrawPanel(),editTransfer:()=>withdrawPanel(true),
  maxAmount:()=>{$('#amount').value=K.balance();amountChanged()},
  method:(key,el)=>{transfer.method=key;selectChip(el)},confirmTransfer,
  editProfile,settings,privacy,
  selectAvatar:(id,el)=>{profileDraft.avatar=+id;selectChip(el)},
  toggleSkill:(skill,el)=>{
    const selected=profileDraft.skills.includes(skill);
    profileDraft.skills=selected?profileDraft.skills.filter(s=>s!==skill):[...profileDraft.skills,skill];
    el.setAttribute('aria-pressed',String(!selected));
  },
  togglePref:(key,el)=>{
    K.sync();user[key]=!user[key];K.save();
    el.setAttribute('aria-checked',String(user[key]));
    document.documentElement.classList.toggle('still',!user.motion);
    if(key==='haptics')haptic(25);
  }
});
