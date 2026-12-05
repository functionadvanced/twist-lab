import {CubeView,thumbnail} from './viewer.js';
import {catalog,slots,faces,order,official} from './catalog.js';
import {inverseMove,scrambleMoves} from './cube.js';
import {advance,blankEntry,clone,completeEntry,home,stateError,visuallySolved} from './puzzle.js';
import {faceDiagram,icon,injectIcons} from './illustrations.js';
import {locale,L,text,chooseLanguage,localizeFrame} from './language.js';

const $=selector=>document.querySelector(selector);
const panel=$('#panel'), canvas=$('#view'), dialog=$('#modal');
const spec=()=>catalog.find(c=>c.id===id);
let id='mike', mode='sim', loading=true, busy=false, sceneToken=0, operation=0, renderVersion=0;
let view, worker, playing=false, paused=false, stepping=false, pendingDirection=0, playbackTimer;
let selectedSlot=2, candidate=null, notice='', featureData={}, speed=1;
const sessions=new Map(), storageKey='twistlab-web-v1';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const feature=()=>featureData[id]||{};
const blanks=()=>feature().blank||[];
const displayName=c=>L(c.name,c.en);
const englishSlots=['Lower front left','Lower front right','Upper front left','Upper front right','Lower back left','Lower back right','Upper back left','Upper back right'];
const englishFaces={R:'Right',U:'Top',F:'Front',L:'Left',D:'Bottom',B:'Back'};
const englishFilms={'怪兽电力公司':'Monsters, Inc.','玩具总动员':'Toy Story','机器人总动员':'WALL·E','头脑特工队':'Inside Out'};
const slotName=i=>L(slots[i],englishSlots[i]);
const faceName=k=>L(faces[k],englishFaces[k]);
const pieceName=i=>L(feature().pieces?.[i],feature().piecesEn?.[i])||slotName(i);
let messageSource='';
const session=()=>{
  if(!sessions.has(id)) sessions.set(id,{sim:home(),input:blankEntry(),history:[],inverse:false,plan:null,elapsed:0,started:0});
  return sessions.get(id);
};
function stopClock(s){if(s.started){s.elapsed+=Math.max(0,Date.now()-s.started);s.started=0;}}
function save(){
  try {
    const entries={};
    for(const [key,s] of sessions) entries[key]={...s,elapsed:s.elapsed+(s.started?Date.now()-s.started:0),started:0};
    localStorage.setItem(storageKey,JSON.stringify({id,entries}));
  }catch{}
}
function restore(){
  try{
    const cached=JSON.parse(localStorage.getItem(storageKey)||'null');
    if(!cached)return;
    for(const c of catalog){
      const s=cached.entries?.[c.id];
      if(!s || stateError(s.sim))continue;
      const token=/^[RUFLDB]'?$/;
      if(!Array.isArray(s.history)||!s.history.every(m=>token.test(m)))continue;
      const partial=s.input, validPartial=partial?.pieces?.length===8&&partial?.twists?.length===8&&partial.pieces.every((p,i)=>Number.isInteger(p)&&p>=-1&&p<8&&Number.isInteger(partial.twists[i])&&partial.twists[i]>=-1&&partial.twists[i]<3);
      if(!validPartial)continue;
      if(s.plan && (!Array.isArray(s.plan.moves)||!s.plan.moves.every(m=>token.test(m))||stateError(s.plan.start)||!Number.isInteger(s.plan.step)||s.plan.step<0||s.plan.step>s.plan.moves.length))s.plan=null;
      s.started=0;s.elapsed=Math.max(0,Number(s.elapsed)||0);
      sessions.set(c.id,s);
    }
    if(catalog.some(c=>c.id===cached.id))id=cached.id;
  }catch{}
}
const btn=(action,text,cls='secondary',attrs='')=>'<button type="button" class="'+cls+'" data-action="'+action+'" '+attrs+'>'+text+'</button>';
const disabled=flag=>flag?'disabled':'';
const prime=m=>m.replace("'","′");
function moveText(m){
  const inverse=m.endsWith("'");
  return L(faces[m[0]]+'面'+(inverse?'逆时针':'顺时针')+'转 90°',englishFaces[m[0]]+' face '+(inverse?'counterclockwise':'clockwise'));
}
function seconds(s){const t=Math.floor((s.elapsed+(s.started?Date.now()-s.started:0))/1000); return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
function setMessage(message){const el=$('#load-message');messageSource=message;el.hidden=!message;el.textContent=text(message);}
function announce(message){$('#announcer').textContent=text(message);}
function currentInput(){return completeEntry(session().input,blanks());}
function currentPose(plan){return plan.moves.slice(0,plan.step).reduce(advance,plan.start);}
function stopActivity(){
  operation++;busy=false;playing=false;paused=false;stepping=false;pendingDirection=0;
  clearTimeout(playbackTimer);worker?.terminate();worker=null;
  view?.cancelTurn();view?.setHint('');
}
function clockTick(){const el=$('#clock');if(el)el.textContent=seconds(session());}
function refreshView(orient=false){
  if(loading||!view||!modelReady)return;
  const s=session();
  if(mode==='sim'){view.setHint('');view.setState(s.sim);if(orient)view.home();}
  else if(s.plan){view.setState(currentPose(s.plan));if(orient)view.home();view.setHint(s.plan.moves[s.plan.step]||'');}
  else{
    view.setState(currentInput().state,selectedSlot);
    if(orient)view.angleForSlot(selectedSlot);
    view.setHint('');
  }
}
function updateStatus(){
  const s=session();$('#view-label').textContent=mode==='sim'?L('模型视图','Model view'):s.plan?L('还原预览','Solution preview'):L('实物预览','Physical puzzle preview');
  $('#cube-status').textContent=mode==='sim'?(visuallySolved(s.sim,blanks())?L('已还原','Solved'):L('已打乱','Scrambled')):s.plan?(s.plan.step===s.plan.moves.length?L('已还原','Solved'):L('动画演示','Playback')):L('角块录入','Picture entry');
}
function figureCard(c){
  return '<button type="button" class="figure-card" data-character="'+c.id+'" aria-pressed="'+(c.id===id)+'" style="--wash:'+c.wash+'" aria-label="'+esc(displayName(c))+'"><img src="./portraits/'+c.id+'.webp" alt=""><span>'+esc(displayName(c))+'</span></button>';
}
function header(){
  const c=spec();document.documentElement.style.setProperty('--accent',c.accent);document.documentElement.style.setProperty('--wash',c.wash);
  $('#character-name').textContent=displayName(c);
  const other=$('#character-en');
  other.textContent=L(c.en,englishFilms[c.film]);
  other.hidden=other.textContent===displayName(c);
  $('#shelf').innerHTML=catalog.map(figureCard).join('');
  $('#sim-tab').setAttribute('aria-pressed',mode==='sim');$('#solver-tab').setAttribute('aria-pressed',mode==='solver');
  const fall=$('#stage-fallback');fall.src='./portraits/'+id+'.webp';fall.alt=L(c.name+'还原外观',c.en+' in the solved position');
}
function chooseSlot(){
  const s=currentInput().state;
  const next=order.find(i=>s.pieces[i]<0);
  selectedSlot=Number.isInteger(next)&&next>=0?next:2;candidate=null;
}
async function switchCharacter(nextId){
  if(!catalog.some(c=>c.id===nextId))return;
  const previous=session();
  if(previous.started){previous.resumeClock=true;stopClock(previous);}
  stopActivity();id=nextId;loading=true;modelReady=false;notice='';const token=++sceneToken;
  chooseSlot();header();render();setMessage('正在载入模型…');
  if(view){
    try{await view.setModel(id);if(token!==sceneToken)return;modelReady=true;canvas.hidden=false;$('#stage-fallback').hidden=true;setMessage('');}
    catch(error){if(token!==sceneToken)return;canvas.hidden=true;$('#stage-fallback').hidden=false;setMessage('三维模型载入失败，请刷新后重试。');console.warn(error);}
  }else{$('#stage-fallback').hidden=false;setMessage('当前浏览器未启用 WebGL 2，仍可按图录入并查看步骤。');}
  if(token!==sceneToken)return;loading=false;
  const active=session();if(active.resumeClock){active.resumeClock=false;active.started=Date.now();}
  refreshView(true);render();save();
}
function switchMode(next){
  if(mode===next)return;
  stopActivity();mode=next;notice='';if(mode==='solver')chooseSlot();
  header();refreshView(true);render();save();
}
function renderSim(){
  const s=session(), keys=['R','U','F','L','D','B'];
  const solved=visuallySolved(s.sim,blanks());
  const history=s.history.slice(-11).map(m=>'<span class="chip">'+prime(m)+'</span>').join('');
  const moveCount=L(s.history.length+' 步',s.history.length+(s.history.length===1?' move':' moves'));
  const directionButtons=btn('normal',L('顺时针','Clockwise'),'','aria-pressed="'+!s.inverse+'"')+
    btn('inverse',L('逆时针','Counterclockwise'),'','aria-pressed="'+s.inverse+'"');
  const turnButtons=keys.map(k=>{
    const label=faceName(k)+L('面','');
    const move=k+(s.inverse?"'":'');
    return btn('turn','<strong>'+prime(move)+'</strong><span>'+esc(label)+'</span>','',
      'data-move="'+k+'" aria-label="'+esc(moveText(move))+'" '+disabled(busy||loading));
  }).join('');
  return '<div class="panel-head"><h2>'+L('魔方操作台','Puzzle controls')+'</h2><span class="meta">'+
    '2 × 2 × 2'+'</span></div>'+
    '<div class="stats"><div class="stat"><small>'+L('转动步数','Moves')+'</small><b>'+String(s.history.length).padStart(2,'0')+
    '</b></div><div class="stat"><small>'+L('用时','Time')+'</small><b id="clock">'+seconds(s)+'</b></div></div>'+
    btn('scramble',icon('shuffle')+(busy?L('转动中…','Turning…'):L('随机打乱','Scramble')),'primary',disabled(busy||loading))+
    '<div><div class="row-between"><span class="section-label">'+L('转动魔方面','Turn a face')+
    '</span><div class="dir-toggle">'+directionButtons+'</div></div><div class="face-grid">'+turnButtons+'</div></div>'+
    '<div class="actions">'+btn('undo',icon('undo')+L('撤销','Undo'),'secondary',disabled(busy||loading||!s.history.length))+
    btn('reset',icon('reset')+L('复原','Reset'),'secondary',disabled(!busy&&solved&&!s.history.length))+'</div>'+
    '<div class="history"><div class="row-between"><span class="section-label">'+L('转动记录','Move history')+
    '</span><span class="caption">'+moveCount+'</span></div>'+
    (history?'<div class="moves">'+history+'</div>':'<p>'+L('你的转动会显示在这里。','Your moves will appear here.')+'</p>')+'</div>';
}
function slotMap(state){
  const face=(name,ids)=>{
    const slotsHtml=ids.map(i=>btn('slot',String(i+1),state.pieces[i]>=0?'filled':'',
      'data-slot="'+i+'" aria-label="'+esc(L('选择','Select ')+slotName(i))+'" aria-pressed="'+(i===selectedSlot)+'"')).join('');
    return '<div><small>'+name+'</small><div class="slot-face">'+slotsHtml+'</div></div>';
  };
  return '<div class="slot-map">'+face(L('正面','Front'),[2,3,0,1])+face(L('背面','Back'),[7,6,5,4])+'</div>';
}
function imageCard(action,p,slot,t,title,cls,attrs=''){
  return btn(action,'<img alt="" data-piece="'+p+'" data-slot="'+slot+'" data-twist="'+t+'"><span>'+esc(title)+'</span>',cls,attrs);
}
function piecesGrid(raw){
  const used=raw.pieces;
  const options=order.filter(p=>!blanks().includes(p));
  const cards=options.map(p=>{
    const other=used.indexOf(p), taken=other>=0&&other!==selectedSlot;
    const name=pieceName(p);
    return imageCard('piece',p,p,0,name,'piece-card','data-piece="'+p+'" title="'+esc(name)+'" '+disabled(taken)+' aria-pressed="'+(used[selectedSlot]===p)+'"');
  });
  if(blanks().length){
    const p=blanks().find(b=>!used.includes(b)||used[selectedSlot]===b)??blanks()[0];
    cards.push(imageCard('blank',p,p,0,L('纯色空白块','Plain corner'),'piece-card','data-piece="'+p+'" '+disabled(used.includes(p)&&used[selectedSlot]!==p)));
  }
  return '<div class="piece-grid">'+cards.join('')+'</div>';
}
function renderEntry(){
  const s=session(),{state,inferred}=currentInput();
  const count=state.pieces.filter(v=>v>=0).length,total=8;
  const full=count===total,error=full?stateError(state):'';
  const quick=id==='mike'||id==='lotso';
  let body;
  const slotHeader='<div class="entry-top"><div class="slot-title">'+faceDiagram(selectedSlot,locale)+
    '<div><small>'+L('当前位置 ','Position ')+(selectedSlot+1)+'</small><h3>'+esc(slotName(selectedSlot))+
    '</h3></div></div>'+slotMap(state)+'</div>';
  const anchorGuide=id==='mike'?L('把底印朝下放在左后下角。','Hold the stamped corner at the bottom back left, with the stamp facing down.'):
    L('把鼻子在眼睛右边的那块放在左前上角，眉毛朝上、眼睛朝前。',
      'Find the eye with half a nose on its right. Hold it at the upper front left, eye facing you and brow up.');
  const guide=count===0&&quick?'<div class="quick-start">'+anchorGuide+
    btn('anchor',L('已摆好','In position'),'link-button')+'</div>':'';
  if(candidate===null){
    body=guide+slotHeader+'<div class="entry-info"><h3>'+L('这块有什么特征？','Which feature is on this corner?')+'</h3>'+
      (s.input.pieces[selectedSlot]>=0?btn('unassign',L('移除此块','Remove corner'),'link-button'):'')+'</div>'+piecesGrid(s.input);
  }else{
    const poses=[0,1,2].map(t=>imageCard('angle',candidate,selectedSlot,t,L('朝向 ','Orientation ')+(t+1),'pose-card',
      'data-twist="'+t+'"')).join('');
    body=slotHeader+'<div class="entry-info"><h3>'+L('选择实物的朝向','Match the orientation')+'</h3>'+
      btn('reselect',L('重选角块','Change corner'),'link-button')+'</div><p class="note compact">'+
      L('从图示方向看这个角，匹配三个面上的细节。','Look at the corner from the angle shown. Match the details on all three faces.')+
      '</p><div class="pose-grid">'+poses+'</div>';
  }
  const completeMessage=inferred.length?L('已补全可推断的位置，请检查预览。','The remaining positions have been filled in. Check the preview.'):
    L('已录入全部位置，请检查预览。','All positions are entered. Check the preview.');
  const entryMessage=L('全程保持同一正面和上方。点击位置可修改。','Keep the same front and top. Select a position to change it.');
  const message=error||notice?text(error||notice):(full?completeMessage:entryMessage);
  return '<div class="panel-head"><h2>'+L('实物录入','Enter your puzzle')+'</h2><span class="meta">'+count+' / '+total+
    '</span></div><div class="entry-progress"><span style="width:'+100*count/total+'%"></span></div>'+body+
    '<p class="'+(error?'errors':'note compact')+'" role="status">'+esc(message)+'</p><div class="entry-actions">'+
    btn('import',L('用模拟器状态','Use simulator'),'small-button')+btn('clear',L('清空','Clear'),'small-button',disabled(!count))+
    btn('solve',worker?L('求解中…','Solving…'):L('生成解法','Find solution'),'primary',disabled(!full||error||worker||loading))+'</div>';
}
function renderSolution(){
  const p=session().plan, done=p.step===p.moves.length&&!stepping;
  const target=pendingDirection<0?inverseMove(p.moves[Math.max(0,p.step-1)]):p.moves[p.step];
  const stepList=p.moves.map((m,i)=>btn('seek','<span>'+String(i+1).padStart(2,'0')+'</span><b>'+prime(m)+'</b>'+esc(moveText(m)),
    i===p.step?'current':'','data-index="'+i+'" aria-label="'+L('跳到第 '+(i+1)+' 步','Go to step '+(i+1))+'"')).join('');
  const n=pendingDirection<0?p.step:p.step+1;
  const stepNumber=done?L('还原完成','Solved'):L('第 '+n+' 步','Step '+n);
  const title=esc(displayName(spec()));
  const instruction=done?L(title+'已拼好',title+' is back together.'):esc(moveText(target));
  const playCaption=playing?L('暂停','Pause'):done?L('重播','Replay'):L('播放','Play');
  const speeds=[.55,1,1.8].map((n,i)=>btn('speed',[L('慢','Slow'),'1×',L('快','Fast')][i],'',
    'data-speed="'+n+'" aria-pressed="'+(speed===n)+'"')).join('');
  return '<div class="panel-head"><h2>'+L('还原动画','Solution playback')+'</h2><span class="meta">'+p.step+' / '+p.moves.length+'</span></div>'+
    '<div class="solution-callout"><strong>'+(done?'✓':prime(target||''))+'</strong><span><small>'+stepNumber+'</small>'+instruction+'</span></div>'+
    '<div class="player">'+btn('prev',icon('prev'),'','aria-label="'+L('上一步','Previous step')+'" '+disabled(!p.step||stepping))+
    btn('play',icon(playing?'pause':'play')+playCaption,'primary',disabled(loading||!p.moves.length))+
    btn('next',icon('next'),'','aria-label="'+L('下一步','Next step')+'" '+disabled(done||stepping))+'</div>'+
    '<div class="row-between"><span class="section-label">'+L('播放速度','Playback speed')+'</span><div class="dir-toggle">'+speeds+'</div></div>'+
    '<div class="history"><div class="row-between"><span class="section-label">'+L('转动顺序','Move sequence')+'</span>'+
    btn('restart',L('从头开始','Restart'),'link-button',disabled(!p.step&&!stepping))+'</div><div class="step-list">'+
    (stepList||'<p>'+L('这个状态已经还原。','Your puzzle is already solved.')+'</p>')+'</div></div>'+
    '<p class="step-foot">'+L('按录入时的方向拿稳魔方，正对标出的面判断顺逆时针。','Hold the cube as entered. Read each turn looking straight at the named face.')+
    '</p>'+btn('edit',icon('edit')+L('返回实物录入','Edit my puzzle'),'secondary');
}
function render(){
  const version=++renderVersion;
  updateStatus();
  panel.classList.toggle('entry-panel',mode==='solver'&&!session().plan);
  panel.innerHTML=mode==='sim'?renderSim():(session().plan?renderSolution():renderEntry());
  const char=id;
  panel.querySelectorAll('img[data-piece]').forEach(async img=>{
    try{const src=await thumbnail(char,+img.dataset.piece,+img.dataset.slot,+img.dataset.twist);if(version===renderVersion)img.src=src;}
    catch{if(version===renderVersion)img.alt=L('角块图片未能载入','Corner preview unavailable');}
  });
  const current=panel.querySelector('.step-list .current');
  if(current && current.offsetTop>0){const list=current.parentElement;list.scrollTop+=current.getBoundingClientRect().top-list.getBoundingClientRect().top-32;}
}
function commitEntry(raw,advanceSelection=true){
  const s=session();
  if(worker){worker.terminate();worker=null;}
  s.input=raw;s.plan=null;notice='';candidate=null;
  if(advanceSelection)chooseSlot();
  refreshView(advanceSelection);render();save();
}
async function animate(move,duration,version){
  if(view&&modelReady){
    const committed=await view.turn(move,reduced.matches?0.015:duration);
    return committed&&version===operation;
  }
  await new Promise(resolve=>setTimeout(resolve,Math.max(90,duration*600)));
  return version===operation;
}
async function simTurn(move,undo=false){
  if(busy||loading||mode!=='sim')return;
  const s=session(),version=operation;busy=true;render();
  if(await animate(move,.23,version)){
    s.sim=advance(s.sim,move);
    if(undo)s.history.pop();else s.history.push(move);
    if(visuallySolved(s.sim,blanks())){stopClock(s);if(undo&&!s.history.length)s.elapsed=0;}
    else if(!s.started)s.started=Date.now();
  }
  if(version===operation){busy=false;render();save();}
}
async function shuffle(){
  if(busy||loading)return;
  const s=session(),version=operation;busy=true;stopClock(s);s.elapsed=0;s.history=[];render();
  const moves=scrambleMoves(11);
  for(const move of moves){
    if(!await animate(move,.095,version))return;
    s.sim=advance(s.sim,move);
  }
  if(visuallySolved(s.sim,blanks())){
    const move='R';
    if(!await animate(move,.095,version))return;
    s.sim=advance(s.sim,move);
  }
  s.started=Date.now();busy=false;render();save();announce('已打乱');
}
function requestSolution(){
  if(worker||loading)return;
  const start=clone(currentInput().state),error=stateError(start);
  if(error){notice=error;render();return;}
  const owner=session(),active=id;
  try{
    worker=new Worker(new URL('./solver-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      worker?.terminate();worker=null;
      if(active!==id||mode!=='solver')return;
      if(data.error){notice=data.error;render();return;}
      owner.plan={start,moves:data.moves,step:0};notice='';refreshView(true);render();save();
      announce(data.moves.length?L('解法已就绪，共 '+data.moves.length+' 步','Solution ready, '+data.moves.length+' moves.'):L('已经还原','Already solved.'));
    };
    worker.onerror=()=>{worker?.terminate();worker=null;notice='无法启动求解器，请刷新页面后重试。';render();};
    worker.postMessage({state:start,blank:blanks()});render();
  }catch{worker=null;notice='无法启动求解器，请通过网站地址打开。';render();}
}
function seek(index){
  const p=session().plan;if(!p)return;
  stopActivity();p.step=Math.max(0,Math.min(index,p.moves.length));refreshView();render();save();
}
async function playStep(direction=1){
  const p=session().plan;
  if(!p||stepping||loading)return;
  const move=direction===1?p.moves[p.step]:(p.step>0?inverseMove(p.moves[p.step-1]):null);
  if(!move){playing=false;render();return;}
  const version=operation;stepping=true;pendingDirection=direction;view?.setHint(move);render();
  const committed=await animate(move,.68/speed,version);
  if(version!==operation)return;
  stepping=false;paused=false;pendingDirection=0;
  if(committed)p.step+=direction;
  if(!committed||p.step>=p.moves.length)playing=false;
  refreshView();render();save();
  if(playing)playbackTimer=setTimeout(()=>playStep(1),Math.max(160,470/speed));
}
function togglePlay(){
  const p=session().plan;
  if(loading||!p?.moves.length)return;
  if(playing){
    playing=false;clearTimeout(playbackTimer);
    if(stepping&&view&&modelReady){paused=true;view.setPaused(true);}
  }else{
    if(!stepping&&p.step===p.moves.length)seek(0);
    playing=true;
    if(paused){paused=false;view?.setPaused(false);}
    else if(!stepping)playStep(1);
  }
  render();
}
function action(button){
  if(button.disabled)return;
  const a=button.dataset.action,s=session(),raw=clone(s.input);
  switch(a){
    case 'normal':case 'inverse':s.inverse=a==='inverse';render();save();break;
    case 'turn':simTurn(button.dataset.move+(s.inverse?"'":''));break;
    case 'undo':if(s.history.length)simTurn(inverseMove(s.history.at(-1)),true);break;
    case 'reset':stopActivity();s.sim=home();s.history=[];s.started=0;s.elapsed=0;refreshView(true);render();save();break;
    case 'scramble':shuffle();break;
    case 'slot':selectedSlot=+button.dataset.slot;candidate=null;refreshView(true);render();break;
    case 'piece':candidate=+button.dataset.piece;render();break;
    case 'reselect':candidate=null;refreshView();render();break;
    case 'blank':raw.pieces[selectedSlot]=+button.dataset.piece;raw.twists[selectedSlot]=0;commitEntry(raw);break;
    case 'angle':{
      if(candidate===null)return;
      raw.pieces[selectedSlot]=candidate;raw.twists[selectedSlot]=+button.dataset.twist;
      commitEntry(raw);break;
    }
    case 'unassign':raw.pieces[selectedSlot]=-1;raw.twists[selectedSlot]=-1;commitEntry(raw,false);break;
    case 'clear':commitEntry(blankEntry());break;
    case 'import':commitEntry(clone(s.sim));notice='已复制这个角色在模拟器里的状态。';render();break;
    case 'anchor':{
      const slot=id==='lotso'?2:4;raw.pieces[slot]=id==='lotso'?2:5;raw.twists[slot]=0;commitEntry(raw);break;
    }
    case 'solve':requestSolution();break;
    case 'play':togglePlay();break;
    case 'next':case 'prev':playing=false;clearTimeout(playbackTimer);playStep(a==='next'?1:-1);break;
    case 'speed':speed=+button.dataset.speed;render();break;
    case 'seek':seek(+button.dataset.index);break;
    case 'restart':seek(0);break;
    case 'edit':stopActivity();s.plan=null;chooseSlot();refreshView(true);render();save();break;
  }
}
function previewOption(button){
  if(!button||mode!=='solver'||candidate===null||session().plan||!view||!modelReady)return;
  const state=clone(currentInput().state),t=Number(button.dataset.twist);
  const prior=state.pieces.indexOf(candidate);
  if(prior!==-1&&prior!==selectedSlot){state.pieces[prior]=-1;state.twists[prior]=-1;}
  state.pieces[selectedSlot]=candidate;state.twists[selectedSlot]=t;
  view.setState(state,selectedSlot);
}
function modal(title,html){
  if(playing)togglePlay();
  $('#modal-title').textContent=title;$('#modal-body').innerHTML=html;dialog.showModal();
}
function openHelp(){
  const entries=[
    [L('玩模拟器','Use the simulator'),L('在角色图鉴中选择魔方。拖动模型环绕查看，滚轮或双指缩放。点模型或面键转动，按住 Shift 可反向。键盘 R、L、U、D、F、B 对应六个面。','Select a character from the collection. Drag to orbit and scroll or pinch to zoom. Click a face or a face button to turn it. Hold Shift to reverse the direction. R, L, U, D, F and B turn the six faces.')],
    [L('录入手里的魔方','Enter your physical puzzle'),L('在「实物求解」中，先定好正面和上方。按小图选位置，再匹配角块和朝向。可推断的位置会自动补全。纯色角可互换，也可以直接从模拟器复制状态。','In Puzzle solver, choose a front and top and keep that frame of reference. Pick a position on the diagram, then match the piece and the direction it faces. The solver fills positions that can be inferred. Plain corners are interchangeable. You can also copy a position from the simulator.')],
    [L('跟着还原','Follow the solution'),L('选择「生成解法」，逐步查看或连续播放。正对标出的面判断顺逆时针。','Select Find solution, then step through the turns or press Play. Read clockwise and counterclockwise while looking straight at the named face.')]
  ];
  modal(L('操作指南','How to play'),entries.map(([title,p])=>'<h3>'+title+'</h3><p>'+p+'</p>').join(''));
}
function referenceLabel(url){
  if(url===official)return L('泡泡玛特 CUBIEC 官方系列页','Official POP MART CUBIEC collection');
  const host=new URL(url).hostname;
  if(host==='media.everytoys.com')return L('正面对照图 · Everytoys','Straight-on product photo · Everytoys');
  if(host==='prod-global-biz.popmart.com')return L('官方产品图 · POP MART','Official product photo · POP MART');
  if(host.endsWith('.bilibili.com'))return L('实物视频 · 哔哩哔哩','Hands-on video · Bilibili');
  if(host.endsWith('.douyin.com'))return L('实物视频 · 抖音','Hands-on video · Douyin');
  return L('实物参考','Physical reference')+' · '+host;
}
function references(){
  const c=spec(),f=feature(),sources=[...new Set([official,...(f.sources||[])])];
  const limitation=L(f.limitation,f.limitationEn)||L('模型尺寸和印刷按实物资料估计。','Dimensions and printed details are estimated from product references.');
  const links=sources.filter(u=>/^https?:\/\//.test(u)).map(u=>{
    return '<li><a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(referenceLabel(u))+'</a></li>';
  });
  modal(displayName(c)+' · '+L('造型参考','Model references'),'<p>'+esc(L(c.film,englishFilms[c.film]))+'</p><p>'+esc(limitation)+'</p><ul>'+links.join('')+'</ul>');
}
function switchLanguage(next){
  if(next===locale)return;
  chooseLanguage(next);localizeFrame();header();setMessage(messageSource);render();
  $('#announcer').textContent='';
}
document.addEventListener('click',e=>{
  const langButton=e.target.closest('[data-lang]');
  if(langButton){switchLanguage(langButton.dataset.lang);return;}
  const character=e.target.closest('[data-character]');
  if(character){if(dialog.open)dialog.close();if(id!==character.dataset.character)switchCharacter(character.dataset.character);return;}
  const b=e.target.closest('button[data-action]');if(b)action(b);
});
panel.addEventListener('pointerover',e=>{const b=e.target.closest('[data-action="angle"]');if(b&&!b.contains(e.relatedTarget))previewOption(b);});
panel.addEventListener('pointerout',e=>{const b=e.target.closest('[data-action="angle"]');if(b&&!b.contains(e.relatedTarget))refreshView();});
panel.addEventListener('focusin',e=>previewOption(e.target.closest('[data-action="angle"]')));
panel.addEventListener('focusout',e=>{if(e.target.closest('[data-action="angle"]'))refreshView();});
$('#sim-tab').onclick=()=>switchMode('sim');$('#solver-tab').onclick=()=>switchMode('solver');
$('#about').onclick=()=>modal(L('关于 Twist Lab','About Twist Lab'),
  '<p>'+esc($('.creator-credit').textContent)+'</p><p>'+
  L('这个工作室用皮克斯 CUBIEC 二阶魔方演示角块如何转动。你可以对照手中的魔方录入八个角块，逐步观察每一次还原转动。',
    'Twist Lab uses Pixar CUBIEC puzzles to teach how the eight corners of a 2×2 cube move. Match the pieces on your physical puzzle, then follow its solution one turn at a time.')+'</p>');
$('#show-library').onclick=()=>modal(L('切换角色','Choose a character'),'<div class="modal-figures">'+catalog.map(figureCard).join('')+'</div>');
$('#copyright').addEventListener('click',async event=>{
  event.preventDefault();
  try{
    const res=await fetch(new URL('./NOTICE.txt',import.meta.url));
    if(!res.ok)throw Error('notice');
    const paragraphs=(await res.text()).trim().split(/\n\s*\n/);
    const divider=paragraphs.findIndex(p=>p.startsWith('Twist Lab · Copyright'));
    const sections={zh:paragraphs.slice(0,divider),en:paragraphs.slice(divider)};
    const html=(locale==='en'?['en','zh']:['zh','en']).map((lang,index)=>{
      const [heading,...body]=sections[lang];
      const subtitle=index?'<h3>'+esc(heading.replace('Twist Lab · ',''))+'</h3>':'';
      return '<section lang="'+(lang==='en'?'en':'zh-CN')+'">'+subtitle+
        body.map((p,i)=>'<p'+(i===0?' class="rights-lead"':'')+'>'+esc(p)+'</p>').join('')+'</section>';
    }).join('');
    modal(L('版权与使用说明','Copyright and use notice'),'<div class="copyright-copy">'+html+'<p class="license-links"><a href="./NOTICE.txt">'+L('文本版说明','Plain-text notice')+'</a> · <a href="./vendor/three-LICENSE.txt">Three.js MIT</a> · <a href="./licenses/BricolageGrotesque-license.txt">Bricolage Grotesque OFL</a> · <a href="./licenses/DMSans-license.txt">DM Sans OFL</a></p></div>');
  }catch{location.assign(new URL('./NOTICE.txt',import.meta.url));}
});
$('#help').onclick=openHelp;$('#references').onclick=references;$('#close-modal').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
$('#zoom-in').onclick=()=>view?.zoom(1.12);$('#zoom-out').onclick=()=>view?.zoom(1/1.12);
$('#home-view').onclick=()=>mode==='solver'&&!session().plan?view?.angleForSlot(selectedSlot):view?.home();
canvas.addEventListener('cubeface',e=>{
  if(mode!=='sim')return;
  const key=e.detail.face;
  if(key)simTurn(key+(Boolean(e.detail.inverse)!==session().inverse?"'":''));
});
document.addEventListener('keydown',e=>{
  if(dialog.open||e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,textarea,select'))return;
  const k=e.key.toUpperCase();
  if(k==='?'){openHelp();return;}
  if(mode==='sim'){
    if(/^[RLUDFB]$/.test(k)){e.preventDefault();simTurn(k+(e.shiftKey!==session().inverse?"'":''));}
    else if(k==='Z'&&session().history.length){e.preventDefault();simTurn(inverseMove(session().history.at(-1)),true);}
  }else if(session().plan){
    if(k==='ARROWRIGHT'||k==='ARROWLEFT'){e.preventDefault();playing=false;clearTimeout(playbackTimer);playStep(k==='ARROWRIGHT'?1:-1);}
    else if(k===' '&&!e.target.closest('button')){e.preventDefault();togglePlay();}
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(playing)togglePlay();save();}
});
window.addEventListener('pagehide',save);
let modelReady=false;
async function start(){
  localizeFrame();injectIcons();restore();
  try{featureData=await (await fetch(new URL('./features.json',import.meta.url))).json();}
  catch{announce('部分实物特征说明未能载入，请重新打开页面。');}
  try{view=new CubeView(canvas);}catch(error){console.warn('WebGL unavailable',error);}
  await switchCharacter(id);
  setInterval(clockTick,500);
}
start();
