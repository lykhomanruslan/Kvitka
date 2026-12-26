'use strict';

const $ = (selector,root=document) => root.querySelector(selector);
const $$ = (selector,root=document) => [...root.querySelectorAll(selector)];
const K = Kvitka, user = K.user;
const topbar=$('#top'), main=$('#main'), tabs=$('#tabs'), dialog=$('#dialog'), panel=$('#panel');
const actions = Object.create(null);
const number = n => Number(n).toLocaleString('en-US');
const dollars = n => (n/K.RATE).toLocaleString('en-US',{style:'currency',currency:'USD'});
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico = (name,size=20,cls='') => `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||''}</svg>`;
const art = (name,cls='',alt='',lazy=false)=>`<img draggable="false" alt="${esc(alt)}" class="art ${cls}" src="./assets/${name}.webp" ${lazy?'loading="lazy"':''}>`;
const avatar = (index=user.avatar)=>`<span class="avatar av${index}">${art('avatar'+index)}</span>`;
const token = (amount,prefix='')=>`<span class="reward">${art('token','coin','')}${prefix}${number(amount)}<span class="sr"> tokens</span></span>`;
const xpLabel = (n,prefix='')=>`<span class="xp">${ico('Zap',16,'zap')}${prefix}${number(n)} XP</span>`;
const act = (action,param='')=>`data-action="${action}" data-param="${esc(param)}"`;
const button = (label,action,param='',cls='primary',more='')=>`<button type="button" class="btn ${cls}" ${act(action,param)} ${more}>${label}</button>`;
const circle = (icon,label,action,param='',cls='',more='')=>`<button type="button" class="circle ${cls}" aria-label="${esc(label)}" ${act(action,param)} ${more}>${ico(icon,20)}</button>`;
const chevron = ico('ChevronRight',18,'chevron');
const meter = (amt,max,label,cls='')=>`<span class="meter ${cls}" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${Math.min(max,amt)}" aria-valuemin="0" aria-valuemax="${max}"><i style="--pct:${Math.min(100,amt/max*100)}%"></i></span>`;
const clockText = seconds => [Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':');
const plural = (n,word)=>`${number(n)} ${word}${n===1?'':'s'}`;
const methodFor=id=>K.receipts.find(m=>m.id===id);
const getDate = (at,full=false)=>{
  const d=new Date(at);
  if(!full && K.day(at)===K.day()) return 'Today';
  if(!full && K.day(at)===K.day(Date.now(),-1)) return 'Yesterday';
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:full||d.getFullYear()!==new Date().getFullYear()?'numeric':undefined});
};
const getTime = at => new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const routes={missions:['Missions','LayoutGrid'],progress:['Progress','Trophy'],wallet:['Wallet','Wallet'],profile:['Profile','UserRound']};
function routeFromUrl(){
  const key=location.hash.slice(1);
  if(Object.hasOwn(routes,key))return key;
  if(key)history.replaceState({route:'missions'},'','#missions');
  return 'missions';
}
const defaultFilters=()=>({q:'',category:'All',scope:'All',sort:'Recommended',difficulty:'Any',time:'Any'});
let route=routeFromUrl(), filters=defaultFilters(), transactions='All', entryCount=6,profileCount=4, clipFilter=false, dayRendered='', toastTimer;
function haptic(n=10){
  if(user.haptics && navigator.vibrate && document.visibilityState==='visible'){
    try{ navigator.vibrate(n); }catch{}
  }
}
function toast(message){
  const el=$('#toast');
  if(dialog.open)dialog.appendChild(el);
  else document.body.appendChild(el);
  el.textContent=message;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('visible'),2300);
}
function header(){
  const navigation=Object.entries(routes).map(([id,[label,icon]])=>`<button type="button" class="nav-item nav-${id}" ${act('go',id)} ${route===id?'aria-current="page"':''}>${ico(icon,21)}${label}</button>`).join('');
  topbar.innerHTML=`<div class="container bar">
    <button class="brand" ${act('allMissions')} aria-label="Kvitka missions"><img src="./assets/kvitka.svg" width="40" height="40" alt="">Kvitka</button>
    <nav class="desktop-nav" aria-label="Main">${navigation}</nav>
    <div class="resources">
      <button class="resource streak" aria-label="${K.streak()} day streak" ${act('streak')}>${art('fire')}${K.streak()}</button>
      <button class="resource cash" aria-label="Wallet, ${number(K.balance())} tokens" ${act('go','wallet')}>${art('token')}${number(K.balance())}</button>
      <button class="profile-button" ${act('go','profile')} aria-label="Your profile" ${route==='profile'?'aria-current="page"':''}>${avatar()}</button>
    </div>
  </div>`;
  tabs.innerHTML=navigation;
}
function sparkle(cls){
  return `<svg aria-hidden="true" viewBox="0 0 32 32" class="twinkle ${cls}"><path fill="currentColor" d="M14.4 2Q16-2 17.6 2C19.8 11 21 12.2 30 14.4Q34 16 30 17.6C21 19.8 19.8 21 17.6 30Q16 34 14.4 30C12.2 21 11 19.8 2 17.6Q-2 16 2 14.4C11 12.2 12.2 11 14.4 2Z" /></svg>`;
}
const sparks = ()=> ['s1','s2','s3','s4','s5','s6'].map(sparkle).join('');
function diffTag(m,past=false){
  if(past||K.done(m.id))return `<span class="diff completed">${ico('Check',14)}Done</span>`;
  if(K.locked(m))return `<span class="diff locked">${ico('LockKeyhole',13)}Level ${m.level}</span>`;
  return `<span class="diff ${m.difficulty.toLowerCase()}"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>${m.difficulty}</span>`;
}
function bookmark(m,cls=''){
  const saved=user.saved.includes(m.id);
  return circle('Bookmark',`${saved?'Unsave':'Save'} ${m.title}`,'bookmark',m.id,'bookmark '+cls,`aria-pressed="${saved}"`);
}
function meta(m){
  return `<span class="meta"><span>${ico('Clock3',16)}${m.minutes} min</span><i></i>${xpLabel(m.xp,'+')}</span>`;
}
function taskCard(m,i=0){
  const past=route==='missions'&&filters.scope==='Completed'?K.activity().find(r=>r.id===m.id):null;
  const done=past||K.done(m.id), locked=K.locked(m);
  return `<article class="mission-card surface ${done?'done':''} ${locked?'is-locked':''}" style="--index:${i%4}">
    <button type="button" class="task-hit" ${past?act('receipt',past.key):act('mission',m.id)}>
      <span class="scene ${m.tone}">${diffTag(m,past)}${art(m.id,'task-art')}</span>
      <span class="task-info">
        <span class="task-title">${m.title}</span>
        ${past?`<span class="meta"><span>${ico('CalendarCheck',16)}${getDate(past.at)}</span><i></i><span>${clockText(past.seconds)}</span></span>`:meta(m)}
        <span class="task-bottom">${token(m.tokens)}<span class="start-pill">${done?'View':locked?ico('LockKeyhole',15)+' Locked':'Start'}</span></span>
      </span>
    </button>
    ${bookmark(m)}
  </article>`;
}
function updateClock(){
  const node=$('#timer'),date=new Date();
  if(dayRendered!==K.day()&&!dialog.open){render();return}
  if(!node)return;
  const midnight=new Date();
  midnight.setHours(24,0,0,0);
  const remaining=Math.ceil((midnight-date)/1000);
  node.textContent=`${String(Math.floor(remaining/3600)).padStart(2,'0')}:${clockText(remaining%3600)}`;
}
const chips=(options,selected,action,cls='',format=e=>esc(e))=>`<div class="chips ${cls}">${options.map(value=>`<button class="chip" ${act(action,value)} aria-pressed="${value===selected}">${format(value)}</button>`).join('')}</div>`;
const filterCount = () => +(filters.difficulty!=='Any')+(filters.time!=='Any')+(filters.sort!=='Recommended')+(filters.category!=='All');
function missions(){
  return `<div class="page-head"><h1>Missions</h1>${button(ico('Video',18)+'Setup guide','setup','','soft small')}</div>
    <div class="tools">
      <div class="switcher">${chips(['All','Saved','Completed'],filters.scope,'scope','scope',v=>(v==='Saved'?ico('Bookmark',16):'')+(v==='All'?'All missions':v))}</div>
      <div class="search-tools">
        <label class="search">${ico('Search',19)}<input type="search" enterkeyhint="search" aria-label="Search missions" id="search" placeholder="Search missions" value="${esc(filters.q)}"></label>
        ${button(ico('SlidersHorizontal',18)+'Filters'+(filterCount()?`<b class="filter-count">${filterCount()}</b>`:''),'filters','','outline small filter-button')}
      </div>
    </div>
    <div id="results"></div>`;
}
function showResults(){
  if(!$('#results'))return;
  let list=K.catalog.filter(m=>
    (filters.scope==='All'||(filters.scope==='Saved'?user.saved.includes(m.id):K.activity().some(r=>r.id===m.id))) &&
    (filters.category==='All'||m.skill===filters.category) &&
    (filters.difficulty==='Any'||m.difficulty===filters.difficulty) &&
    (filters.time==='Any'||(filters.time==='5 min or less'?m.minutes<=5:filters.time==='6–10 min'?m.minutes>5&&m.minutes<=10:m.minutes>10)) &&
    (m.title+' '+m.skill+' '+m.difficulty+' '+(m.rare?'rare':'')).toLowerCase().includes(filters.q.trim().toLowerCase()));
  if(filters.sort==='Highest reward')list.sort((a,b)=>b.tokens-a.tokens);
  else if(filters.sort==='Shortest time')list.sort((a,b)=>a.minutes-b.minutes);
  else if(filters.scope==='Completed')list.sort((a,b)=>K.activity().find(r=>r.id===b.id).at-K.activity().find(r=>r.id===a.id).at);
  else {
    const daily=new Set(K.picks());
    const rank=m=>K.done(m.id)?3:K.locked(m)?2:daily.has(m)?0:1;
    list.sort((a,b)=>rank(a)-rank(b));
  }
  const emptySaved=filters.scope==='Saved'&&!user.saved.length;
  $('#results').innerHTML=`<div class="results-label"><span role="status">${plural(list.length,'mission')}${filters.scope==='Completed'?' · Latest completion for each':''}</span>${filters.scope==='All'?'<span class="refresh" title="Missions refresh at local midnight">'+ico('Timer',16)+'Resets in <span id="timer"></span></span>':''}</div>`+
    (list.length?`<div class="cards">${list.map(taskCard).join('')}</div>`:
    `<section class="empty">${art(emptySaved?'pack':'desk')}<h2>${emptySaved?'No saved missions yet':'No matches yet'}</h2>
    <p>${emptySaved?'Tap the bookmark on a mission to save it here.':'Try a different search or clear the filters.'}</p>
    ${button(emptySaved?'Browse missions':'Clear filters','allMissions','','soft')}</section>`);
  updateClock();
}
function week(){
  const dates=new Set(K.activity().map(a=>a.day));
  const today=new Date(),start=(today.getDay()+6)%7;
  return `<div class="week">${Array.from({length:7},(_,i)=>{
    const date=K.day(today,i-start),done=dates.has(date);
    return `<div class="week-day ${done?'checked':''} ${i===start?'current':''}" aria-label="${date} ${done?'complete':''}">
      <span>${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</span><b>${done?ico('Check',18):Number(date.slice(-2))}</b></div>`;
  }).join('')}</div>`;
}
function levelPanel(){
  const next=K.catalog.filter(K.locked).sort((a,b)=>a.level-b.level)[0];
  return `<div class="level-panel lilac">
    ${art('medal','level-art')}
    <div><h2>Level ${K.level()}</h2><p>${number(K.LEVEL_XP-K.levelXP())} XP to level ${K.level()+1}</p></div>
    <div class="level-track">${meter(K.levelXP(),K.LEVEL_XP,'Level')}
      <span>${xpLabel(K.levelXP())}<span>${number(K.LEVEL_XP)} XP</span></span>
    </div>
    ${next?`<button class="next-unlock" ${act('mission',next.id)}>${ico('LockKeyhole',16)}${next.title} · Level ${next.level} ${chevron}</button>`:
    `<span class="next-unlock">${ico('CircleCheck',17)}All missions unlocked</span>`}
  </div>`;
}
function progress(){
  return `<div class="page-head"><h1>Your progress</h1>${button(ico('Target',18)+'Daily goal','goal','','soft small')}</div>
    <div class="pairs">
      ${levelPanel()}
      <button class="surface streak-panel" ${act('streak')}>
        <span class="head-bit">${art('fire')}<span><strong>${K.streak()}-day streak</strong>
        <span>${K.today().length?'You’ve kept your streak today.':'Complete a mission to extend your streak.'}</span></span>${chevron}</span>
        ${week()}
      </button>
    </div>
    <section class="section">
      <div class="section-head"><h2>Achievements</h2><span class="counter">${K.unlocked().length} / ${K.badges().length}</span></div>
      <div class="badges">${K.badges().map(b=>`<button class="badge surface ${b.unlocked?'':'muted'}" ${act('badge',b.id)}>
        <span class="badge-img">${art(b.id)}${b.unlocked?'':ico('LockKeyhole',22)}</span>
        <strong>${b.title}</strong><span>${b.text}</span>
        ${b.unlocked?`<span class="unlocked">${ico('CircleCheck',15)}Unlocked</span>`:`<span class="badge-track">${meter(b.value,b.target,b.title)}${number(b.value)} / ${number(b.target)}</span>`}
      </button>`).join('')}</div>
    </section>`;
}
function entryTitle(row){
  return row.kind==='mission'?K.mission(row.id).title:row.kind==='bonus'?'Daily goal bonus':'Withdrawal';
}
function entryIcon(row){
  const m=K.mission(row.id);
  return `<span class="entry-icon ${m?m.tone:row.kind==='bonus'?'lilac':'slate'}">${m?art(m.id):row.kind==='bonus'?art('chest'):ico(methodFor(row.method).icon,22)}</span>`;
}
function entry(row,profile=false){
  const withdrawal=row.kind==='withdrawal';
  return `<button class="entry" ${act('receipt',row.key)}>
    ${entryIcon(row)}<span class="entry-info"><strong>${entryTitle(row)} ${row.hasClip?ico('Video',16,'saved-marker')+'<span class="sr">Saved video</span>':''}</strong>
    <span>${getDate(row.at)} · ${profile?clockText(row.seconds):withdrawal?methodFor(row.method).name:getTime(row.at)}</span></span>
    <span class="entry-value">${token(Math.abs(row.tokens),withdrawal?'−':'+')}${profile?xpLabel(row.xp,'+'):`<span>${dollars(Math.abs(row.tokens))}</span>`}</span>${chevron}
  </button>`;
}
function showLedger(){
  if(!$('#ledger'))return;
  const list=user.log.filter(row=>transactions==='All'||(transactions==='Earnings'?row.tokens>0:row.kind==='withdrawal'));
  $('#ledger').innerHTML=list.slice(0,entryCount).map(row=>entry(row)).join('')+
    (list.length>entryCount?button('Show more','moreRows','','text-btn list-more'):'');
}
function wallet(){
  return `<div class="page-head"><h1>Wallet</h1>${button(ico('CircleHelp',18)+'How it works','walletHelp','','soft small')}</div>
    <div class="overview wallet-overview">
      <section class="balance lilac">
        <div class="wallet-art">${sparks()}${art('chest')}</div>
        <div class="balance-content"><span>Available balance</span>
          <strong>${token(K.balance())}</strong>
          <p>${dollars(K.balance())} USD</p>
          ${button(ico('Banknote',19)+'Withdraw','withdraw')}
        </div>
      </section>
      <section class="surface earnings">
        <div>${ico('Coins',24)}<span>Lifetime earnings<b>${dollars(K.earned())}</b></span></div>
        <div>${ico('Landmark',23)}<span>Total withdrawn<b>${dollars(K.earned()-K.balance())}</b></span></div>
        <span class="fineprint">${ico('Info',16)}Demo balance · 100 tokens = $1.00</span>
      </section>
    </div>
    <section class="section">
      <div class="section-head ledger-head"><h2>History</h2>${chips(['All','Earnings','Withdrawals'],transactions,'transactions','scope end')}</div>
      <div class="surface row-list" id="ledger"></div>
    </section>`;
}
function showActivity(){
  if(!$('#activity'))return;
  if(!K.activity().some(r=>r.hasClip))clipFilter=false;
  const list=K.activity().filter(r=>!clipFilter||r.hasClip);
  $('#activity').innerHTML=list.slice(0,profileCount).map(row=>entry(row,true)).join('')+
    (list.length>profileCount?button('Show more','moreActivity','','text-btn list-more'):'');
}
function profile(){
  return `<div class="page-head"><h1>Profile</h1>${button(ico('Settings',18)+'Settings','settings','','soft small')}</div>
    <div class="profile-layout">
      <div class="profile-left">
        <section class="surface user-card">
          ${avatar()}
          <h2>${esc(user.name)}</h2>
          <button class="user-level" ${act('go','progress')}>${art('medal')}Level ${K.level()} <i></i> ${number(K.xp())} XP ${chevron}</button>
          <div class="profile-stats">
            <span><b>${K.activity().length}</b>Missions</span><span><b>${K.streak()}</b>Day streak</span>
            <span><b>${K.unlocked().length}</b>Badges</span>
          </div>
          ${button(ico('Pencil',16)+'Edit profile','editProfile','','soft full')}
        </section>
        <section class="surface skill-card">
          <div class="row"><h3>My skills</h3>${circle('Pencil','Edit skills','editProfile')}</div>
          <div class="skill-tags">${user.skills.map(skill=>`<span>${ico(K.skills[skill],16)}${esc(skill)}</span>`).join('')||'Add skills to your profile.'}</div>
        </section>
        <button class="surface setup-line" ${act('setup')}>${art('mount')}<span><b>Head mount setup</b><span>${user.setup?'Review the guide':'Check your device'}</span></span>${chevron}</button>
      </div>
      <section class="surface activity-panel">
        <div class="section-head"><h2>Completed activities</h2><span class="counter">${K.activity().length}</span></div>
        ${K.activity().some(r=>r.hasClip)?chips(['All activities','Saved clips'],clipFilter?'Saved clips':'All activities','activityScope','scope activity-switch'):''}
        <div class="row-list" id="activity"></div>
      </section>
    </div>`;
}
function render(animate=false){
  document.documentElement.classList.toggle('still',!user.motion);
  dayRendered=K.day();
  header();
  document.title=`Kvitka · ${routes[route][0]}`;
  main.innerHTML=({missions,progress,wallet,profile})[route]();
  if(animate){main.classList.remove('arrive'); void main.offsetHeight;main.classList.add('arrive')}
  if(!K.persistent)main.insertAdjacentHTML('beforeend','<p class="storage-notice">Storage is unavailable. Progress lasts until you close this page.</p>');
  showResults();showLedger();showActivity();
}
function navigate(id,save=true){
  if(!Object.hasOwn(routes,id))return;
  if(dialog.open) closePanel();
  if(id!==route && save) history.pushState({route:id},'', '#'+id);
  if(id==='wallet' && route!==id){transactions='All';entryCount=6}
  if(id==='profile' && route!==id){profileCount=4;clipFilter=false}
  route=id;
  render(true);
  window.scrollTo({top:0,behavior:'instant'});
  main.focus({preventScroll:true});
}
Object.assign(actions,{
  go:id=>navigate(id),
  allMissions:()=>{filters=defaultFilters();navigate('missions')},
  scope:value=>{filters.scope=value;render()},
  transactions:value=>{transactions=value;entryCount=6;render()},
  moreRows:()=>{entryCount+=10;showLedger()},
  activityScope:value=>{clipFilter=value==='Saved clips';profileCount=4;render()},
  moreActivity:()=>{profileCount+=10;showActivity()},
  bookmark:(id,el)=>{
    K.sync();
    const m=K.mission(id),saved=user.saved.includes(id);
    user.saved=saved?user.saved.filter(v=>v!==id):[...user.saved,id];K.save();
    $$('[data-action="bookmark"]').filter(b=>b.dataset.param===id).forEach(b=>{
      b.setAttribute('aria-pressed',String(!saved));
      b.setAttribute('aria-label',(saved?'Save ':'Unsave ')+m.title);
    });
    if(filters.scope==='Saved'&&route==='missions')showResults();
    toast(saved?'Removed from saved missions':'Saved to Missions');
  }
});
document.addEventListener('click',event=>{
  const target=event.target.closest('button[data-action]');
  if(!target||target.disabled||!actions[target.dataset.action])return;
  haptic();
  actions[target.dataset.action](target.dataset.param,target);
});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){filters.q=e.target.value;showResults()}
});
window.addEventListener('popstate',()=>{
  if(dialog.open)closePanel();
  navigate(routeFromUrl(),false);
});
window.addEventListener('storage',e=>{
  if(e.key===K.STORAGE){
    K.sync();
    if(!dialog.open)render();
  }
});
document.addEventListener('DOMContentLoaded',()=>{
  render();
  setInterval(updateClock,1000);
});
