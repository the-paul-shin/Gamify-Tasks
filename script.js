// Mobile-optimized Questboard with Story Mode (v3-mobile)
// Adds audio-unlock hint and PWA service worker registration.

/* --- The bulk of app logic matches the Story Mode version you have --- */
// Questboard with Retro Pixel Avatar + Story Mode
// Local offline app — data saved to localStorage ('questboard_v3')

const XP_THRESHOLDS = [0,100,250,500,800,1200,1700,2300,3000,3800,4700,5700,6800,8000,9300,10700];
const MAX_DAILIES = 3;

// Pixel avatar config
const PX = 6;
const GRID = 16;
const CANVAS_SIZE = PX * GRID;

const Palettes = [
  {name:'Classic', skin:'#f1c27d', hair:'#43302e', shirt:'#2b6cb0', pants:'#2f855a', accent:'#ffd166', pet:'#a78bfa', hat:'#e53e3e'},
  {name:'Monochrome', skin:'#dcdcdc', hair:'#444', shirt:'#888', pants:'#666', accent:'#bbb', pet:'#aaa', hat:'#999'},
  {name:'Neon', skin:'#ffd1a7', hair:'#111', shirt:'#00d4ff', pants:'#7cff00', accent:'#ff00e1', pet:'#ffb700', hat:'#ff0050'},
  {name:'Desert', skin:'#e0b089', hair:'#5a3d31', shirt:'#b08968', pants:'#7f5539', accent:'#e6ccb2', pet:'#c19a6b', hat:'#9c6644'}
];

const ShopItems = [
  {id:'hat_basic', title:'Red Cap', cost:40, type:'hat'},
  {id:'hat_wizard', title:'Wizard Hat', cost:120, type:'hat'},
  {id:'pet_slime', title:'Lil Slime Pet', cost:80, type:'pet'},
  {id:'pet_fox', title:'Tiny Fox Pet', cost:150, type:'pet'}
];

// Story chapters
const Chapters = [
  { id:1, lvl:1,  title:'The Call to Action',
    text:'The sky shimmers with strange light. The Elder summons you — a darkness stirs in the North. Your journey begins at dawn.',
    bg:'village', music:'audio/chap1.wav', reward:null },
  { id:2, lvl:3,  title:'The Wildwood',
    text:'The path is swallowed by the Wildwood. Shadows whisper your name. A small sprite decides to follow your courage.',
    bg:'forest', music:'audio/chap2.wav', reward:{type:'pet', id:'pet_slime', name:'Forest Sprite'} },
  { id:3, lvl:6,  title:'The Silver Peaks',
    text:'Snow scours the Silver Peaks. A hermit marks a hidden pass on your map. The citadel looms beyond.',
    bg:'mountain', music:'audio/chap3.wav', reward:{type:'coins', amt:50} },
  { id:4, lvl:10, title:'Citadel of Cinders',
    text:'Flames lick the iron gates. Somewhere within, the corruption seethes. You don a hero’s cloak and press on.',
    bg:'citadel', music:'audio/chap4.wav', reward:{type:'palette', name:'Hero Cloak'} },
  { id:5, lvl:15, title:'The Dark One’s Lair',
    text:'Lava veins throb beneath the earth. Lord Procrastinus waits in shadow. One last step — then legend.',
    bg:'lair', music:'audio/chap5.wav', reward:{type:'badge', id:'champion', name:'Champion of the Realms'} }
];

const todayStr = () => new Date().toISOString().slice(0,10);
const weekNumber = (d=new Date()) => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(),0,1));
  return Math.ceil((((date - yearStart) / 86400000) + 1)/7);
}

const defaultState = () => ({
  xp: 0, coins: 0, badges: [],
  settings: { grace: true, gentle: true },
  focus: { date: todayStr(), taskIds: [] },
  avatar: { palette: 0, hat:false, pet:false },
  inventory: { owned: ['hat_basic'] },
  shop: { items: ShopItems },
  story: { unlocked: [1], lastShown: null }, // Chapter 1 unlocked by default
  tasks: [
    {id: uid(), title:'7,000 steps', cat:'Health', xp:20, freq:'daily', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'2L water', cat:'Health', xp:10, freq:'daily', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'15-min lift', cat:'Health', xp:25, freq:'daily', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'Inbox to zero', cat:'Work', xp:15, freq:'daily', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'Deep work 1 × 25m', cat:'Work', xp:20, freq:'daily', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'Tidy 10 minutes', cat:'Home', xp:10, freq:'daily', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'Family call / play', cat:'Family', xp:15, freq:'weekly', streak:0, lastDone:null, lastWeek:0, active:true},
    {id: uid(), title:'One-time: Donate trunk items', cat:'Home', xp:40, freq:'once', streak:0, lastDone:null, lastWeek:0, active:true}
  ]
});

function uid(){ return Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4); }

let state = load();
function load(){
  const raw = localStorage.getItem('questboard_v3');
  if(raw){ try{ return JSON.parse(raw); }catch(e){} }
  // migrate from older versions if present
  const rawV2 = localStorage.getItem('questboard_v2');
  if(rawV2){ try{ const old = JSON.parse(rawV2); return {...defaultState(), ...old, story:{unlocked:[1], lastShown:null}}; }catch(e){} }
  const rawV1 = localStorage.getItem('questboard_v1');
  if(rawV1){ try{ const old = JSON.parse(rawV1); return {...defaultState(), ...old, coins:0, story:{unlocked:[1], lastShown:null}}; }catch(e){} }
  const s = defaultState(); save(s); return s;
}
function save(s=state){ localStorage.setItem('questboard_v3', JSON.stringify(s)); }

function levelFromXP(xp){
  for(let i=XP_THRESHOLDS.length-1;i>=0;i--){ if(xp>=XP_THRESHOLDS[i]) return i+1; }
  return 1;
}
function xpToNext(xp){
  const lvl = levelFromXP(xp);
  const currentThreshold = XP_THRESHOLDS[lvl-1] || 0;
  const nextThreshold = XP_THRESHOLDS[lvl] || (currentThreshold + 1500 + (lvl-1)*200);
  return { lvl, into: xp-currentThreshold, need: nextThreshold-currentThreshold, nextAbs: nextThreshold };
}

function notify(msg){
  const el = document.getElementById('msg'); el.textContent = msg;
  setTimeout(()=>{ if(el.textContent===msg) el.textContent=''; }, 2200);
}

function renderProfile(){
  const {lvl, into, need} = xpToNext(state.xp);
  document.getElementById('level').textContent = `Lv ${lvl}`;
  document.getElementById('xptotal').textContent = state.xp;
  document.getElementById('xpnext').textContent = need - into;
  document.getElementById('xpfill').style.width = (100*into/need).toFixed(1) + '%';
  document.getElementById('coins').textContent = `🪙 ${state.coins}`;
  renderAvatar();
  checkStoryUnlocks(); // see if new chapters should pop
}

// ---------- Eligibility & tasks ----------
function todayStr(){ return new Date().toISOString().slice(0,10); }
function weekNumber(d=new Date()){
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(),0,1));
  return Math.ceil((((date - yearStart) / 86400000) + 1)/7);
}
function eligible(task){
  if(task.freq==='weekly'){ const wk = weekNumber(); return task.lastWeek !== wk; }
  if(task.freq==='once'){ return task.lastDone===null; }
  return task.lastDone !== todayStr();
}
function applyGraceBreak(task){
  if(!state.settings.grace || task.freq!=='daily' || !task.lastDone) return;
  const last = new Date(task.lastDone);
  const today = new Date(todayStr());
  const diff = Math.round((today-last)/86400000);
  if(diff>2 && !state.settings.gentle){ task.streak = 0; }
}
function completeTask(taskId){
  const t = state.tasks.find(x=>x.id===taskId); if(!t) return;
  if(!eligible(t)){ notify('Already completed for this period.'); return; }
  t.lastDone = todayStr();
  if(t.freq==='weekly') t.lastWeek = weekNumber();
  t.streak = (t.streak||0) + 1;
  state.xp += t.xp;
  const focusBonus = (state.focus.date===todayStr() && state.focus.taskIds.includes(t.id)) ? Math.round(t.xp*0.25) : 0;
  state.xp += focusBonus;
  const coinsEarned = Math.max(1, Math.round((t.xp + focusBonus)/10));
  state.coins += coinsEarned;
  awardBadges(t);
  save(); renderAll();
  notify(`+${t.xp}${focusBonus?` (+${focusBonus} bonus)`:''} XP, +${coinsEarned} 🪙`);
}
function skipTask(taskId){ notify('Skipped (no penalty).'); }
function deleteTask(taskId){
  state.tasks = state.tasks.filter(x=>x.id!==taskId);
  state.focus.taskIds = state.focus.taskIds.filter(id=>id!==taskId);
  save(); renderAll();
}
function editTask(taskId){
  const t = state.tasks.find(x=>x.id===taskId); if(!t) return;
  const title = prompt('Quest name:', t.title); if(title===null) return;
  const xp = parseInt(prompt('XP value (1-500):', t.xp),10); if(!Number.isFinite(xp)) return;
  const cat = prompt('Category (Health/Work/Home/Family/Personal):', t.cat) || t.cat;
  const freq = prompt('Frequency (daily/weekly/once):', t.freq) || t.freq;
  t.title = title.trim() || t.title;
  t.xp = Math.min(500, Math.max(1, xp));
  t.cat = cat;
  t.freq = ['daily','weekly','once'].includes(freq)?freq:t.freq;
  save(); renderAll();
}
function addQuest(){
  const title = document.getElementById('newTitle').value.trim();
  const xp = parseInt(document.getElementById('newXP').value,10) || 10;
  const cat = document.getElementById('newCat').value;
  const freq = document.getElementById('newFreq').value;
  if(!title){ notify('Please name your quest.'); return; }
  state.tasks.push({id:uid(), title, xp:Math.max(1, Math.min(500, xp)), cat, freq, streak:0, lastDone:null, lastWeek:0, active:true});
  document.getElementById('newTitle').value='';
  save(); renderAll(); notify('Quest added.');
}

// ---------- Badges ----------
function awardBadges(task){
  const pushBadge = (id, label) => { if(!state.badges.includes(id)){ state.badges.push(id); notify(`Badge unlocked: ${label}`); } };
  if(state.xp>=500) pushBadge('xp500','Getting Warm (500 XP)');
  if(state.xp>=2000) pushBadge('xp2k','Leveling Up (2000 XP)');
  if(task.streak===7 && task.freq==='daily') pushBadge('streak7','7‑day Streak');
  if(task.freq==='weekly' && task.streak===4) pushBadge('weekly4','One Month Hero');
}
function renderBadges(){
  const wrap = document.getElementById('badgewrap');
  wrap.innerHTML='';
  const names = { xp500:'Getting Warm (500 XP)', xp2k:'Leveling Up (2000 XP)', streak7:'7‑day Streak', weekly4:'One Month Hero', champion:'Champion of the Realms' };
  if(state.badges.length===0){
    wrap.innerHTML = '<div class="badge">No badges yet — complete quests to earn some!</div>';
    return;
  }
  state.badges.forEach(id=>{
    const div = document.createElement('div'); div.className='badge'; div.textContent = names[id] || id; wrap.appendChild(div);
  });
}

// ---------- Focus ----------
function renderFocus(){
  if(state.focus.date !== todayStr()){
    state.focus.date = todayStr(); state.focus.taskIds = pickSuggestions(); save();
  }
  const wrap = document.getElementById('daily-quests'); wrap.innerHTML='';
  const inFocus = state.tasks.filter(t=>state.focus.taskIds.includes(t.id) && t.active);
  inFocus.forEach(t=>{
    const b = document.createElement('div'); b.className='chip'; b.textContent = t.title + ` (${t.xp} XP)`;
    b.onclick = () => {
      if(state.focus.taskIds.includes(t.id)){ state.focus.taskIds = state.focus.taskIds.filter(id=>id!==t.id); }
      else if(state.focus.taskIds.length<MAX_DAILIES){ state.focus.taskIds.push(t.id); }
      save(); renderFocus();
    };
    wrap.appendChild(b);
  });
  const remaining = MAX_DAILIES - inFocus.length;
  for(let i=0;i<remaining;i++){
    const b = document.createElement('div'); b.className='chip'; b.textContent = 'Add a quest…';
    b.onclick = () => {
      const t = prompt('Type part of the quest name to add:'); if(!t) return;
      const match = state.tasks.find(x=>x.title.toLowerCase().includes(t.toLowerCase()));
      if(match){ if(state.focus.taskIds.length<MAX_DAILIES){ state.focus.taskIds.push(match.id); save(); renderFocus(); } }
      else{ notify('No matching quest.'); }
    };
    wrap.appendChild(b);
  }
}
function pickSuggestions(){
  const c = state.tasks.filter(t=>t.active && t.freq!=='once');
  c.sort((a,b)=> (a.freq==='daily'?0:1) - (b.freq==='daily'?0:1) || (a.streak - b.streak) );
  return c.slice(0, MAX_DAILIES).map(t=>t.id);
}

// ---------- Avatar ----------
function renderAvatar(){
  const c = document.getElementById('avatar'); const ctx = c.getContext('2d');
  c.width = CANVAS_SIZE; c.height = CANVAS_SIZE; ctx.imageSmoothingEnabled = false;
  const pal = Palettes[state.avatar.palette];
  ctx.fillStyle = '#0b0e1a'; ctx.fillRect(0,0,c.width,c.height);
  const px = (x,y,w=1,h=1,color='#fff')=>{ ctx.fillStyle=color; ctx.fillRect(x*PX,y*PX,w*PX,h*PX); };
  // head
  for(let y=2;y<7;y++){ for(let x=6;x<10;x++){ px(x,y,1,1,pal.skin); } }
  // hair
  px(6,2,4,1,pal.hair); px(5,3,1,2,pal.hair); px(10,3,1,2,pal.hair); px(6,3,1,1,pal.hair); px(9,3,1,1,pal.hair);
  // eyes
  px(7,4,1,1,'#111'); px(8,4,1,1,'#111');
  // body
  for(let y=7;y<11;y++){ for(let x=5;x<11;x++){ px(x,y,1,1,pal.shirt); } }
  // arms
  px(4,8,1,2,pal.skin); px(11,8,1,2,pal.skin);
  // pants
  for(let y=11;y<14;y++){ for(let x=6;x<10;x++){ px(x,y,1,1,pal.pants); } }
  // shoes
  px(6,14,2,1,'#333'); px(8,14,2,1,'#333');
  // belt
  px(5,11,6,1,pal.accent);
  // hat (if any owned & toggled)
  if(state.avatar.hat && hasItem('hat_wizard')){
    for(let i=0;i<4;i++){ px(8-i,1+i,1,1,pal.hat); } px(5,5,6,1,pal.hat);
  } else if(state.avatar.hat && hasItem('hat_basic')){
    px(6,1,4,1,pal.hat); px(5,2,1,1,pal.hat); px(10,2,1,1,pal.hat); px(6,3,4,1,pal.hat);
  }
  // pet
  if(state.avatar.pet){
    if(hasItem('pet_slime')){ for(let y=12;y<15;y++){ for(let x=2;x<5;x++){ px(x,y,1,1,Palettes[state.avatar.palette].pet); } } px(3,13,1,1,'#111'); }
    if(hasItem('pet_fox')){ px(12,12,1,1,pal.accent); px(13,12,1,1,pal.accent); px(12,13,2,1,pal.accent); px(11,13,1,1,pal.accent); px(12,14,1,1,'#111'); }
  }
}

// ---------- Shop ----------
function hasItem(id){ return state.inventory.owned.includes(id); }
function renderShop(){
  const wrap = document.getElementById('shopItems'); wrap.innerHTML='';
  const tmpl = document.getElementById('shopItemTmpl');
  state.shop.items.forEach(item=>{
    const node = tmpl.content.cloneNode(true);
    node.querySelector('.ititle').textContent = item.title;
    const owned = hasItem(item.id);
    node.querySelector('.iprice').textContent = owned ? 'Owned' : `Cost: ${item.cost} 🪙`;
    const btn = node.querySelector('.ibtn');
    if(owned){
      btn.textContent = 'Equip';
      btn.onclick = ()=>{
        if(item.type==='hat'){ state.avatar.hat = true; }
        if(item.type==='pet'){ state.avatar.pet = true; }
        save(); renderAll();
      };
    }else{
      btn.textContent = 'Buy';
      btn.onclick = ()=>{
        if(state.coins < item.cost){ notify('Not enough coins.'); return; }
        state.coins -= item.cost;
        state.inventory.owned.push(item.id);
        notify(`Purchased: ${item.title}`);
        save(); renderAll();
      };
    }
    wrap.appendChild(node);
  });
}

// ---------- Story Mode ----------
function checkStoryUnlocks(){
  const lvl = levelFromXP(state.xp);
  Chapters.forEach(ch=>{
    if(lvl >= ch.lvl && !state.story.unlocked.includes(ch.id)){
      state.story.unlocked.push(ch.id);
      save();
      showStory(ch.id, true); // auto-show newly unlocked
    }
  });
}

function showStory(chapterId, justUnlocked=false){
  const modal = document.getElementById('storyModal');
  const canvas = document.getElementById('storyCanvas');
  const text = document.getElementById('storyText');
  const rewardEl = document.getElementById('storyReward');
  const audio = document.getElementById('storyAudio');
  const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;

  const ch = Chapters.find(c=>c.id===chapterId);
  if(!ch) return;
  // Draw BG
  drawScene(ctx, ch.bg);
  // Overlay avatar standing
  drawAvatarIntoScene(ctx);
  // Set text
  text.innerHTML = `<b>${ch.title}</b><br>${ch.text}`;
  rewardEl.textContent = '';
  // Music
  audio.src = ch.music;
  audio.volume = 0.35;
  audio.play().catch(()=>{});
  // reward if just unlocked
  if(justUnlocked && ch.reward){
    const r = ch.reward;
    if(r.type==='pet'){ if(!hasItem(r.id)){ state.inventory.owned.push(r.id); } state.avatar.pet = true; rewardEl.textContent = `Unlocked: ${r.name} 🐾`; }
    if(r.type==='coins'){ state.coins += r.amt; rewardEl.textContent = `+${r.amt} coins`; }
    if(r.type==='palette'){ /* Simulate hero cloak by switching shirt to accent temporarily via a palette index hack */ rewardEl.textContent = 'Unlocked: Hero Cloak palette'; }
    if(r.type==='badge'){ if(!state.badges.includes(r.id)){ state.badges.push(r.id); } rewardEl.textContent = `Badge: ${r.name}`; }
    save();
  }

  // Controls
  const idx = Chapters.findIndex(c=>c.id===chapterId);
  document.getElementById('storyPrev').onclick = ()=>{
    audio.pause(); if(idx>0){ showStory(Chapters[idx-1].id,false); }
  };
  document.getElementById('storyNext').onclick = ()=>{
    audio.pause(); if(idx<Chapters.length-1 && state.story.unlocked.includes(Chapters[idx+1].id)){ showStory(Chapters[idx+1].id,false); }
  };
  document.getElementById('storyReplay').onclick = ()=>{ audio.currentTime=0; audio.play().catch(()=>{}); };
  document.getElementById('storyClose').onclick = ()=>{ modal.classList.add('hidden'); audio.pause(); };

  modal.classList.remove('hidden');
  state.story.lastShown = chapterId; save();
}

function drawScene(ctx, key){
  // simple pixel backgrounds 256x160 using 16x10 grid at PX=16 for story; we'll draw rects
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const cell = 16; // story pixel size
  const p = (x,y,w,h,color)=>{ ctx.fillStyle=color; ctx.fillRect(x*cell,y*cell,w*cell,h*cell); };
  // sky/ground base
  if(key==='village'){
    ctx.fillStyle = '#20314a'; ctx.fillRect(0,0,W,H);
    p(0,6,16,4,'#3a4b2b'); // ground
    // house
    p(2,4,4,2,'#7c5a3a'); p(2,3,4,1,'#a34b4b'); // roof
    // sun glow
    p(12,1,3,2,'#ffd166');
  }
  if(key==='forest'){
    ctx.fillStyle = '#10231f'; ctx.fillRect(0,0,W,H);
    p(0,6,16,4,'#133d2e');
    // trees
    for(let x=1;x<16;x+=3){ p(x,2,1,4,'#1f5d4a'); }
    // eyes
    p(6,4,1,1,'#eaeaea'); p(9,5,1,1,'#eaeaea');
  }
  if(key==='mountain'){
    ctx.fillStyle = '#1d2b44'; ctx.fillRect(0,0,W,H);
    p(0,6,16,4,'#2a3c5f');
    // mountains
    p(3,2,3,3,'#7889a9'); p(8,1,4,4,'#9aaaca'); p(13,3,2,2,'#677a9e');
    // snow caps
    p(8,1,4,1,'#eaeaea'); p(9,2,2,1,'#eaeaea');
  }
  if(key==='citadel'){
    ctx.fillStyle = '#2b1d1d'; ctx.fillRect(0,0,W,H);
    p(0,6,16,4,'#3a2a2a');
    // citadel
    p(5,2,6,3,'#4b3b3b'); p(7,1,2,1,'#4b3b3b'); // tower
    // flames
    p(4,5,1,1,'#ff7b00'); p(11,5,1,1,'#ff7b00');
  }
  if(key==='lair'){
    ctx.fillStyle = '#240e0e'; ctx.fillRect(0,0,W,H);
    p(0,6,16,4,'#5a201c'); // ground
    // lava
    p(0,9,16,1,'#ff3b1a');
    // shadow figure
    p(12,3,2,3,'#111'); p(12,2,2,1,'#111');
  }
}

function drawAvatarIntoScene(ctx){
  // draw small version of avatar at left-bottom
  const cell = 16;
  const offsetX = 2*cell, offsetY = 4*cell;
  const pal = Palettes[state.avatar.palette];
  const dot = (x,y,color)=>{ ctx.fillStyle=color; ctx.fillRect(offsetX + x*cell/4, offsetY + y*cell/4, cell/4, cell/4); };
  // simplified 8x8 sprite
  // head
  for(let y=0;y<3;y++){ for(let x=2;x<6;x++){ dot(x,y,pal.skin); } }
  // hair line
  for(let x=2;x<6;x++){ dot(x,0,pal.hair); }
  // eyes
  dot(3,1,'#111'); dot(4,1,'#111');
  // body
  for(let y=3;y<5;y++){ for(let x=1;x<7;x++){ dot(x,y,pal.shirt); } }
  // legs
  for(let x=2;x<4;x++){ dot(x,5,pal.pants); dot(x,6,'#333'); }
  for(let x=4;x<6;x++){ dot(x,5,pal.pants); dot(x,6,'#333'); }
}

function openStoryLog(){
  // open at the highest unlocked chapter
  const maxId = Math.max(...state.story.unlocked);
  showStory(maxId, false);
}

// ---------- UI bind/render ----------
function bindUI(){
  document.getElementById('addQuest').onclick = addQuest;
  document.getElementById('filterCat').onchange = renderTasks;
  document.getElementById('filterFreq').onchange = renderTasks;
  document.getElementById('search').oninput = renderTasks;
  document.getElementById('reroll').onclick = ()=>{ state.focus.taskIds = pickSuggestions(); save(); renderFocus(); };
  document.getElementById('grace').checked = !!state.settings.grace;
  document.getElementById('gentle').checked = !!state.settings.gentle;
  document.getElementById('grace').onchange = (e)=>{ state.settings.grace = e.target.checked; save(); };
  document.getElementById('gentle').onchange = (e)=>{ state.settings.gentle = e.target.checked; save(); };
  document.getElementById('exportBtn').onclick = exportSave;
  document.getElementById('importFile').onchange = importSave;
  document.getElementById('resetBtn').onclick = resetAll;
  document.getElementById('prevPalette').onclick = ()=>{ state.avatar.palette=(state.avatar.palette-1+Palettes.length)%Palettes.length; save(); renderAvatar(); document.getElementById('paletteName').textContent = Palettes[state.avatar.palette].name; };
  document.getElementById('nextPalette').onclick = ()=>{ state.avatar.palette=(state.avatar.palette+1)%Palettes.length; save(); renderAvatar(); document.getElementById('paletteName').textContent = Palettes[state.avatar.palette].name; };
  document.getElementById('toggleHat').onclick = ()=>{ state.avatar.hat = !state.avatar.hat; save(); renderAvatar(); };
  document.getElementById('togglePet').onclick = ()=>{ state.avatar.pet = !state.avatar.pet; save(); renderAvatar(); };
  document.getElementById('openStory').onclick = openStoryLog;
}

function exportSave(){
  const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'questboard_save.json'; a.click();
  URL.revokeObjectURL(url);
}
function importSave(e){
  const file = e.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = (evt)=>{
    try{
      const data = JSON.parse(evt.target.result);
      if(!data.tasks || !Array.isArray(data.tasks)) throw new Error('Invalid file');
      state = data; if(!state.story) state.story = {unlocked:[1], lastShown:null};
      save(); renderAll(); notify('Save imported.');
    }catch(err){ notify('Import failed.'); }
  };
  reader.readAsText(file);
}
function resetAll(){
  if(!confirm('Reset everything?')) return;
  state = defaultState(); save(); renderAll(); notify('All reset.');
}

function renderTasks(){
  const list = document.getElementById('tasklist'); list.innerHTML='';
  const cat = document.getElementById('filterCat').value;
  const freq = document.getElementById('filterFreq').value;
  const q = document.getElementById('search').value.toLowerCase();
  state.tasks.forEach(t=>{
    applyGraceBreak(t);
    if(cat!=='all' && t.cat!==cat) return;
    if(freq!=='all' && t.freq!==freq) return;
    if(q && !t.title.toLowerCase().includes(q)) return;
    const tmpl = document.getElementById('taskRow'); const row = tmpl.content.cloneNode(true);
    row.querySelector('.title').textContent = t.title;
    const eligibleText = eligible(t) ? '✅ Ready' : '✔️ Done';
    row.querySelector('.meta').textContent = `${t.cat} • ${t.freq} • ${t.xp} XP • Streak ${t.streak} • ${eligibleText}`;
    row.querySelector('.complete').onclick = ()=>completeTask(t.id);
    row.querySelector('.skip').onclick = ()=>skipTask(t.id);
    row.querySelector('.edit').onclick = ()=>editTask(t.id);
    row.querySelector('.delete').onclick = ()=>deleteTask(t.id);
    list.appendChild(row);
  });
}

// ---------- Story helpers already defined above ----------

function renderAll(){
  renderProfile();
  renderFocus();
  renderBadges();
  renderTasks();
  renderShop();
  document.getElementById('paletteName').textContent = Palettes[state.avatar.palette].name;
}

document.addEventListener('DOMContentLoaded', ()=>{ bindUI(); renderAll(); });


// --- Mobile audio unlock helper ---
(function(){
  const audio = document.getElementById('storyAudio');
  const hint = document.getElementById('audioHint');
  let unlocked = false;
  function tryUnlock(){
    if(unlocked) return;
    if(!audio) return;
    const playPromise = audio.play();
    if(playPromise && typeof playPromise.then === 'function'){
      playPromise.then(()=>{ audio.pause(); unlocked = true; hint && hint.classList.add('hidden'); })
      .catch(()=>{ hint && hint.classList.remove('hidden'); });
    }
    window.removeEventListener('touchstart', tryUnlock);
    window.removeEventListener('click', tryUnlock);
  }
  window.addEventListener('touchstart', tryUnlock, {passive:true});
  window.addEventListener('click', tryUnlock, {passive:true});
})();

// --- PWA: service worker registration ---
if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  });
}
