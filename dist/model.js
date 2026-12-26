'use strict';

/* Kvitka's demo economy. Ledger rows are the single source of balances,
   today's goal, activity history, streaks and achievement progress. */
const Kvitka = (() => {
  const STORAGE = 'kvitka.player.1';
  const RATE = 100, MIN_PAYOUT = 500, GOAL = 3, BONUS = 100, LEVEL_XP = 1000;
  const skills = {
    'Household':'House', 'Cooking':'CookingPot', 'Organizing':'LayoutGrid',
    'DIY':'Wrench', 'Crafts':'Scissors', 'Gardening':'Sprout'
  };
  const now = () => Date.now();
  function day(date=now(), offset=0) {
    const d = new Date(date);
    d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function timeOnDay(daysAgo, hours, minutes) {
    const d = new Date();
    d.setDate(d.getDate()-daysAgo);
    d.setHours(hours,minutes,0,0);
    return Math.min(+d,now()-1000);
  }
  const catalog = [
    // Art, title, skill, effort, minutes, tokens, XP, level, palette, robot skill, recording guide
    ['dishes','Wash dishes','Household','Easy',5,120,100,1,'sky',
      'Show how you handle slippery dishes and switch between scrubbing and rinsing.',
      'Start with three dishes in the sink.|Wash each one with a soapy sponge.|Rinse and place them on a rack.'],
    ['chop','Chop vegetables','Cooking','Medium',8,220,150,2,'peach',
      'Help a robot learn how a vegetable changes shape with each cut.',
      'Show a carrot and chopping board.|Slice the carrot at your normal pace.|Gather the pieces into a bowl.'],
    ['laundry','Fold laundry','Household','Easy',5,100,80,1,'lilac',
      'Teach a robot to find the edges of soft fabric and make a tidy stack.',
      'Lay three clean shirts on a flat surface.|Smooth and fold each shirt.|Stack the shirts and show the result.'],
    ['plant','Water plants','Gardening','Easy',3,80,60,1,'mint',
      'Show a robot how you aim a pour and stop before the pot overflows.',
      'Show the plants and watering can.|Pour into the soil of each thirsty plant.|Set down the can and show the pots.'],
    ['stool','Assemble a stool','DIY','Hard',20,550,320,5,'butter',
      'Teach a robot how separate parts line up and fit together.',
      'Lay out the seat, legs and hardware.|Fit the legs according to the instructions.|Show each joint and the finished stool.'],
    ['coffee','Brew coffee','Cooking','Medium',6,180,120,2,'mint',
      'Show how you set up a pour-over and control a steady stream.',
      'Set a filter in the dripper.|Add grounds and pour in slow circles.|Remove the filter and show the coffee.'],
    ['desk','Organize a desk','Organizing','Easy',6,140,100,1,'pink',
      'Show how you group small objects by their shape and purpose.',
      'Start with a cluttered work surface.|Group similar supplies together.|Put them away and show the clear desk.'],
    ['pack','Pack a backpack','Organizing','Easy',4,90,70,1,'sky',
      'Help a robot judge how much room each item needs inside a bag.',
      'Lay out the bag and your items.|Pack each item into a compartment.|Close the zippers and lift the bag.'],
    ['bike','Fit a bike wheel','DIY','Hard',25,750,450,7,'sky',
      'Show the precise hand movements of a bicycle mechanic. Choose this if you already know the repair.',
      'Show the frame and wheel separately.|Record how you align the axle and fasten it.|Finish with a view of the mounted wheel.'],
    ['flowers','Arrange flowers','Gardening','Medium',10,270,180,3,'pink',
      'Show how you position delicate stems without crushing the petals.',
      'Set out a vase and a few stems.|Arrange the stems one at a time.|Turn the vase to show the arrangement.'],
    ['dough','Mix batter','Cooking','Medium',10,240,170,3,'peach',
      'Demonstrate how you move a whisk as a mixture thickens.',
      'Show measured ingredients and a bowl.|Add each ingredient and whisk.|Lift the whisk to show the texture.'],
    ['sew','Sew a button','Crafts','Hard',15,480,280,6,'aqua',
      'Give a robot a close view of fine, two-handed needlework.',
      'Show the button, needle and fabric.|Stitch through each hole several times.|Tie off the thread and show the button.'],
    ['books','Sort books','Organizing','Easy',4,90,70,1,'butter',
      'Teach a robot to compare sizes and stack books in order.',
      'Show at least three books.|Arrange them from largest to smallest.|Build a stack and show the edges.'],
    ['bed','Make the bed','Household','Easy',6,150,120,1,'peach',
      'Show a robot how to smooth a broad sheet and align its corners.',
      'Start with the unmade bed.|Smooth the sheet and spread the duvet.|Arrange the pillows and show the bed.'],
    ['table','Set the table','Household','Easy',5,110,80,1,'mint',
      'Show how you repeat a place setting with consistent spacing.',
      'Lay out two napkins.|Place a plate at each setting.|Add cutlery and show both places.'],
    ['wrap','Wrap a gift','Crafts','Medium',8,200,140,3,'pink',
      'Show how to make folds, hold a crease and tie a bow.',
      'Center a small box on wrapping paper.|Fold the sides and tape the edges.|Tie a ribbon and show the gift.']
  ].map(([id,title,skill,difficulty,minutes,tokens,xp,level,tone,why,steps])=>({
    id,title,skill,difficulty,minutes,tokens,xp,level,tone,why,
    steps:steps.split('|'),rare:difficulty==='Hard'
  }));
  const mission = id => catalog.find(m=>m.id===id);
  const receipts = [
    {id:'card',name:'Debit card',label:'Visa •••• 4242',icon:'CreditCard'},
    {id:'bank',name:'Bank account',label:'Bank •••• 0182',icon:'Landmark'}
  ];
  const sum = (list,key) => list.reduce((total,row)=>total+(row[key]||0),0);
  function seed(){
    const log=[];
    const history = {
      0:['coffee'],1:['laundry','pack','plant'],2:['chop','desk'],3:['dishes','flowers'],
      4:['bed','books','dough'],5:['chop'],6:['laundry','desk'],9:['coffee','books'],
      10:['dishes','table'],12:['plant','chop','pack'],13:['wrap','desk'],16:['dough','laundry'],
      17:['flowers','coffee'],21:['plant','pack'],22:['books','dishes'],23:['table','bed'],
      25:['laundry','desk'],26:['coffee','plant'],28:['dishes','books']
    };
    Object.entries(history).forEach(([ago,ids])=>{
      ids.forEach((id,i)=>{
        const m=mission(id), at=timeOnDay(+ago,8+i*4+(+ago%3),(+ago*7+13*i+17)%60);
        log.push({key:day(at)+'-'+id,at,day:day(at),kind:'mission',id,tokens:m.tokens,xp:m.xp,
          quality:92+(+ago+i)%8,seconds:m.minutes*60-(+ago*5+i)%38,mode:'Sample'});
      });
      if(ids.length>=GOAL){
        const at=log.at(-1).at+100;
        log.push({key:'bonus-'+day(at),at,day:day(at),kind:'bonus',tokens:BONUS});
      }
    });
    let withdrawal=sum(log,'tokens')-2480;
    for(const [amount,ago,method] of [[1500,12,'bank'],[withdrawal-1500,3,'card']]){
      const at=timeOnDay(ago,20,45);
      log.push({key:'sample-'+ago,at,day:day(at),kind:'withdrawal',method,tokens:-amount});
    }
    return {
      name:'Alex Morgan',avatar:0,skills:['Cooking','Household','Organizing'],
      log:log.sort((a,b)=>b.at-a.at), saved:[],setup:null, start:day(),
      spoken:false,haptics:true, motion:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      initialXP:4750-sum(log,'xp')
    };
  }
  let persistent=true;
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(STORAGE));
      if(data && Array.isArray(data.log)&&Array.isArray(data.saved)&&typeof data.name==='string')return data;
    } catch { persistent=false; }
  }
  const user=read()||seed();
  function sync(){
    if(!persistent)return;
    const remote=read();
    if(remote)Object.assign(user,remote);
  }
  function save() {
    try{localStorage.setItem(STORAGE,JSON.stringify(user));persistent=true}
    catch {persistent=false}
  }
  save();
  const activity = () => user.log.filter(r=>r.kind==='mission');
  const today = () => activity().filter(r=>r.day===day());
  const done = id => today().find(r=>r.id===id);
  const balance = () => sum(user.log,'tokens');
  const earned = () => sum(user.log.filter(r=>r.tokens>0),'tokens');
  const xp = () => sum(user.log,'xp')+user.initialXP;
  const level = () => Math.floor(xp()/LEVEL_XP)+1;
  const levelXP = () => xp()%LEVEL_XP;
  function streak(longest=false){
    const dates = new Set(activity().map(r=>r.day));
    if(longest){
      let len=0,best=0,previous='';
      [...dates].sort().forEach(date=>{
        const before=day(new Date(date+'T12:00:00'),-1);
        len=previous===before?len+1:1;
        best=Math.max(len,best);previous=date;
      });
      return best;
    }
    let i=dates.has(day())?0:1,n=0;
    while(dates.has(day(now(),-i++))) n++;
    return n;
  }
  const locked = m => level()<m.level;
  const badgeDefinitions = [
    ['rocket','Liftoff','Complete your first mission.',1,()=>activity().length],
    ['fire','On fire','Keep a 7-day streak.',7,()=>streak(true)],
    ['medal','Rising star','Reach level 5.',5,level],
    ['token','Big earner','Earn 5,000 tokens in total.',5000,earned],
    ['phone','Ready to roll','Complete the setup guide.',1,()=>+!!user.setup],
    ['gem','Rare find','Complete a rare mission.',1,()=>activity().filter(r=>mission(r.id).rare).length],
    ['chest','Goal getter','Hit your daily goal on 4 days.',4,()=>user.log.filter(r=>r.kind==='bonus').length],
    ['trophy','High five','Complete 50 missions.',50,()=>activity().length]
  ];
  function badges(){
    return badgeDefinitions.map(([id,title,text,target,count])=>{
      const value=Math.min(count(),target);
      return {id,title,text,target,value,unlocked:value>=target};
    });
  }
  const unlocked = () => badges().filter(b=>b.unlocked);
  function complete(id,details){
    sync();
    const m=mission(id), at=now(), date=day(at), prevLevel=level(), old=unlocked();
    if(!m||locked(m)||done(id))return null;
    const row={...details,key:date+'-'+id,at,day:date,id,kind:'mission',tokens:m.tokens,xp:m.xp};
    user.log.unshift(row);
    const bonus=today().length===GOAL && !user.log.some(x=>x.key==='bonus-'+date);
    if(bonus) user.log.unshift({key:'bonus-'+date,at,day:date,kind:'bonus',tokens:BONUS});
    save();
    return {row,bonus,prevLevel,
      unlocks:catalog.filter(t=>t.level>prevLevel&&!locked(t)),
      badges:unlocked().filter(b=>!old.some(o=>o.id===b.id))};
  }
  function withdraw(amount,method){
    sync();
    if(!Number.isSafeInteger(amount)||amount<MIN_PAYOUT||amount>balance()||!receipts.some(r=>r.id===method))return;
    const at=now();
    const row={key:'payout-'+at,at,day:day(at),kind:'withdrawal',tokens:-amount,method};
    user.log.unshift(row);
    save();
    return row;
  }
  function picks(){
    const options=catalog.filter(m=>!m.rare);
    const diff=Math.round((Date.parse(day())-Date.parse(user.start))/86400000);
    const start=((diff*5)%options.length+options.length)%options.length;
    return [...options.slice(start),...options.slice(0,start)].slice(0,4);
  }
  return {STORAGE,GOAL,BONUS,LEVEL_XP,RATE,MIN_PAYOUT,user,day,save,sync,level,levelXP,xp,activity,today,done,streak,balance,earned,mission,catalog,receipts,skills,locked,badges,unlocked,complete,withdraw,picks,get persistent(){return persistent}};
})();
