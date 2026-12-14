'use strict';
(() => {
 const {Broadcast,Economy,BallView,Players,Delivery,Weather,PreDelivery,Restart,Tactics,Shot,Match,Save,Gesture,Rotation,BOWLERS,FIELDS,clamp,lerp,Squad,Innings,Contest,Opposition,Season,CareerSave,Rules,Running,Hand}=Cricket;
 const $=id=>document.getElementById(id),field=$('fieldCanvas'),ctx=field.getContext('2d'),pad=$('swipePad'),inputCanvas=$('inputCanvas'),pc=inputCanvas.getContext('2d'),radar=$('radarCanvas'),rc=radar.getContext('2d');
 const backdrop=document.createElement('canvas'),bc=backdrop.getContext('2d');let backdropKey='',backdropView=null;
 const STORAGE='cricket.career.v5',OLD_STORAGE='cricket.the-crease.v2',GAME_URL='https://cricket-three-over.workspace-710372.chatgpt.site';
 // Platform services. The pure engine in cricket-core never reaches these. The UI asks
 // Platform for storage, haptics, full screen, offline install and lifecycle events, so a
 // native shell can replace them without touching cricket. A shell defines
 // window.CricketPlatform before this script runs ({storage:{get,set,remove}, haptics:{pulse},
 // fullscreen(full), native:true, name}) and dispatches cricket:back / cricket:pause on window.
 const Platform=(()=>{
  const hooks=(typeof window!=='undefined'&&window.CricketPlatform)||{},cap=(typeof window!=='undefined'&&window.Capacitor)||null;
  let native=false;try{native=!!(hooks.native??cap?.isNativePlatform?.());}catch{}
  const plugin=name=>{try{return cap?.Plugins?.[name]||null;}catch{return null;}};
  // Synchronous key/value storage. localStorage stays the hot copy so the existing load path
  // and save counts are unchanged; a shell mirrors writes into native storage and can hydrate
  // or answer reads itself. set() still throws when the device is full, which persist() reports.
  const storage={
   get(key){try{if(hooks.storage?.get){const v=hooks.storage.get(key);if(v!==undefined&&v!==null)return v;}}catch{}try{return localStorage.getItem(key);}catch{return null;}},
   set(key,value){let failed=null;try{localStorage.setItem(key,value);}catch(error){failed=error;}try{hooks.storage?.set?.(key,value);}catch{}if(failed)throw failed;},
   remove(key){try{localStorage.removeItem(key);}catch{}try{hooks.storage?.remove?.(key);}catch{}}
  };
  const vibrate=typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'?pattern=>navigator.vibrate(pattern):null;
  // R38: nothing shorter than 45 ms. Many Android motors do not move for the 24 ms and 38 ms pulses used before,
  // and the test is long enough to be unmistakable when the phone allows vibration at all.
  const patterns={light:[45],medium:[60],heavy:[85],edge:[45,55,45],catch:[70],boundary:[50,60,80],wicket:[90,70,60,70,110],test:[220,110,220]};
  // Browser acceptance is not proof that the motor ran. Native plugins may reject
  // asynchronously; handle that too, instead of reporting unconditional success.
  const haptics={
   get available(){const p=plugin('Haptics');return !!(hooks.haptics?.pulse||p?.impact||p?.notification||vibrate);},
   pulse(kind,report=()=>{}){
    const done=ok=>{report(ok);return ok;};
    try{
     if(!haptics.available||document.hidden)return done(false);
     let result;
     if(hooks.haptics?.pulse)result=hooks.haptics.pulse(kind);
     else{const p=plugin('Haptics');if(p?.notification&&['boundary','wicket','test'].includes(kind))result=p.notification({type:kind==='wicket'?'WARNING':'SUCCESS'});
      else if(p?.impact)result=p.impact({style:kind==='heavy'||kind==='test'?'HEAVY':['medium','edge','catch'].includes(kind)?'MEDIUM':'LIGHT'});
      else if(vibrate)result=vibrate(patterns[kind]||patterns.light);else return done(false);}
     if(result?.then){result.then(value=>done(value!==false),()=>done(false));return true;}
     return done(result!==false);
    }catch{return done(false);}
   },
   stop(){try{if(vibrate)vibrate(0);}catch{}}
  };
  let kept=false;function keep(){if(kept)return;kept=true;try{navigator.storage?.persist?.()?.catch?.(()=>{});}catch{}}
  function fullscreen(full){try{if(hooks.fullscreen)return hooks.fullscreen(full);const bar=plugin('StatusBar');if(bar){if(full)bar.hide?.();else bar.show?.();}}catch{}}
  function on(name,fn){try{window.addEventListener('cricket:'+name,e=>fn(e?.detail));}catch{}}
  function standalone(){try{return native||navigator.standalone===true||!!window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)')?.matches;}catch{return native;}}
  let registration=null;
  // Browser build only: a service worker caches the game for offline play. On launch and on return to
  // the foreground the page asks the worker to compare the cached game with the network copy; updates
  // wait for the player's tap, so a reload never interrupts a delivery. Native builds bundle the files.
  function offline(onStatus,onUpdate){
   if(native){onStatus('');return;}
   const sw=typeof navigator!=='undefined'?navigator.serviceWorker:null,protocol=typeof location!=='undefined'?location.protocol:'';
   if(!sw||!/^https?:$/.test(protocol)){onStatus(protocol==='file:'?'Opened as a file. Progress stays in this browser; export a copy to keep it.':'');return;}
   let top=true;try{top=window.top===window;}catch{}if(!top){onStatus('');return;}
   const ready=()=>onStatus(standalone()?'Installed. Plays offline; progress is kept on this device.':'Ready to play offline. Install it for an app-style window.');
   sw.addEventListener('message',e=>{if(e.data?.type==='update')onUpdate(()=>{location.reload();});});
   sw.register('./sw.js').then(reg=>{registration=reg;const worker=reg.active||reg.waiting||reg.installing;if(reg.active){ready();check();}else worker?.addEventListener('statechange',()=>{if(worker.state==='activated')ready();});}).catch(()=>onStatus(''));
  }
  function check(){try{registration?.active?.postMessage({type:'check'});}catch{}}
  function refresh(){try{registration?.update?.()?.catch?.(()=>{});}catch{}check();}
  // Blob downloads do not work inside a WebView; a shell saves or shares the file instead.
  function saveFile(name,text,type='application/json'){try{if(hooks.saveFile&&hooks.saveFile(name,text,type)!==false)return true;}catch{}try{const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);return true;}catch{return false;}}
  function install(onPrompt){try{window.addEventListener('beforeinstallprompt',e=>{e.preventDefault?.();onPrompt(()=>{e.prompt?.();});});window.addEventListener('appinstalled',()=>onPrompt(null));}catch{}}
  // purchases and ads are reserved for a later phase: nothing in the game reads them yet.
  return{native,shell:hooks.name||(cap?'capacitor':'web'),storage,haptics,keep,fullscreen,on,standalone,offline,refresh,install,saveFile,purchases:hooks.purchases||null,ads:hooks.ads||null};
 })();
 let hapticsOn=Platform.storage.get('cricket.haptics')!=='off',graphicsSetting=['sharp','saver'].includes(Platform.storage.get('cricket.graphics'))?Platform.storage.get('cricket.graphics'):'auto',adaptiveCap=2,frameWork=[],frameCount=0;
 // Renderer seam. The bundled build (src/ui/index.js) publishes window.CricketRenderer before this script
 // runs; ?renderer=three, or the cricket.renderer storage key, then draws the field with it and this canvas
 // becomes a transparent overlay for the 2D annotations. The plain build has no hooks and draws as before.
 // The renderer only receives what drawField has already computed; it never reads or advances match RNG.
 const Renderer=(()=>{try{const hooks=typeof window!=='undefined'&&window.CricketRenderer;if(!hooks)return null;let wanted=null;try{wanted=new URLSearchParams(location.search).get('renderer');}catch{}if(!wanted)wanted=Platform.storage.get('cricket.renderer');return wanted==='three'?hooks.create({canvas:field,Cricket})||null:null;}catch{return null;}})();
 function haptic(kind){if(hapticsOn&&kind&&!simulating)Platform.haptics.pulse(kind);}
 function outcomeHaptic(r){return r?.wicket?'wicket':r?.boundary||r?.runs>=4?'boundary':null;}
 // Canvas backing resolution. Sharp caps at 2x like before; Auto steps down once if this
 // device cannot draw live play inside its frame budget; Battery saver draws at 1x.
 function renderScale(){return Math.min(devicePixelRatio||1,graphicsSetting==='sharp'?2:graphicsSetting==='saver'?1:adaptiveCap);}
 function setGraphics(value){graphicsSetting=['sharp','saver'].includes(value)?value:'auto';try{Platform.storage.set('cricket.graphics',graphicsSetting);}catch{}adaptiveCap=2;adaptiveTarget=null;frameWork.length=0;fielderSprites.clear();backdropKey='';resize();renderSettings();}
 let viewSetting='pad',nativeFullscreen=false,displayBusy=false,restartKind=null,replaySpeed=1;try{viewSetting=Platform.storage.get('cricket.view')==='full'?'full':'pad';}catch{}
 const motionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)');let motionOverride=null;try{motionOverride=Platform.storage.get('cricket.motion');}catch{}
 let reducedMotion=motionOverride?motionOverride==='reduced':!!motionPreference?.matches,visualClock=0,cameraTween=null;
 let app,state,paused=false,gesture=null,aimPreview=null,lastFrame=performance.now(),resumeGate=0,saveOK=true,simulating=false,scoreIndex=-1,fieldSize={w:390,h:400},padSize={w:370,h:168};
 let units=Platform.storage.get('cricket.units')==='imperial'?'imperial':'metric';
 const speedValue=n=>Math.round(n*(units==='imperial'?.621371192:1));
 const speedUnit=()=>units==='imperial'?'mph':'km/h';
 const speedText=n=>speedValue(n)+' '+speedUnit();
 function measureText(value){
  if(units==='metric')return String(value??'');
  return String(value??'').replace(/(-?\d+(?:\.\d+)?)\s*km\/h/g,(_,n)=>speedText(+n))
   .replace(/(-?\d+(?:\.\d+)?)\s*°C/g,(_,n)=>Math.round(n*1.8+32)+'°F')
   .replace(/(\d+) metres?\b/g,(_,n)=>Math.round(n*1.0936133)+' yards');
 }
 const captureKey='cricket.playtest.v1',captureMax=360;
 let recording=false,recordedBalls=[],captureStorageOK=true;
 try{const saved=JSON.parse(Platform.storage.get(captureKey)||'[]');if(Array.isArray(saved))recordedBalls=saved.filter(r=>r&&typeof r.id==='string'&&['batting','bowling'].includes(r.role)).slice(-captureMax);}catch{}
 function storeRecording(){try{Platform.storage.set(captureKey,JSON.stringify(recordedBalls));captureStorageOK=true;}catch{captureStorageOK=false;}}
 function recordBall(result){
  if(!recording||!state.pending||simulating)return;
  const b=state.pending,m=state.match,c=state.contest,shot=state.shot,man=b.manualBowling;
  const id=[c?.seed??m.seed,c?.innings.length??1,m.history.length,result.rngState].join('/');
  if(recordedBalls.some(r=>r.id===id))return;
  const row={id,role:bowling()?'bowling':'batting',format:m.format,over:Match.overs(m.balls),hand:b.battingHand,
   delivery:b.variation,paceKmh:b.speed,length:b.lengthName,lengthM:+b.length.toFixed(2),lineM:+Delivery.at(b,1).x.toFixed(2),
   shot:result.shot,grade:result.contactGrade,edge:result.edgeType||null,runs:result.runs,wicket:result.dismissalKind||null,
   runsCalled:result.play?.running?.commands?.map(({kind,time})=>({kind,time}))||[],throwEnd:result.play?.returnChoice?.end??null};
  if(bowling())Object.assign(row,{aimLineM:man?.line??null,aimLength:man?.intendedLabel??null,releaseMs:man?.releaseAge??null,landedLength:man?.releaseLabel??null,releaseOffsetMs:app.bowlingOffset||0});
  else Object.assign(row,{mode:shot?.mode??'leave',angle:shot?.angle??null,effort:shot?.effort??null,rawTimingMs:shot?.rawError??null,
   timingMs:shot?.error??null,swipe:shot?.playtestSwipe??null,timingOffsetMs:app.timingOffset||0});
  recordedBalls.push(row);if(recordedBalls.length>=captureMax)recording=false;storeRecording();
 }
 function renderRecording(){
  const shots=recordedBalls.filter(r=>r.role==='batting'&&Number.isFinite(r.timingMs)),bowled=recordedBalls.filter(r=>r.role==='bowling'&&r.aimLength);
  $('recordToggle').textContent=recording?'Stop recording':'Start recording';
  $('recordToggle').disabled=!recording&&recordedBalls.length>=captureMax;
  $('recordExport').disabled=!recordedBalls.length;$('recordClear').disabled=!recordedBalls.length;
  $('recordStatus').textContent=(recording?'Recording · ':'')+recordedBalls.length+' of '+captureMax+' deliveries'+(captureStorageOK?'':' · Storage full. Export this session.');
  const summary=[];
  if(shots.length){const usual=shots.map(r=>r.timingMs).sort((a,b)=>a-b),mid=Math.floor(usual.length/2),ms=Math.round(usual.length%2?usual[mid]:(usual[mid-1]+usual[mid])/2);
   summary.push('Batting · '+shots.length+' strokes · median release '+(ms?Math.abs(ms)+' ms '+(ms<0?'early':'late'):'on time')+'.');
   // R40: what the strokes came to, so two players can compare more than a median.
   const share=n=>Math.round(100*n/shots.length)+'%',grade=k=>shots.filter(r=>!r.edge&&r.grade===k).length;
   summary.push('Middled '+share(grade('MIDDLED'))+' · mistimed '+share(grade('MISTIMED'))+' · edged '+share(shots.filter(r=>r.edge).length)+' · missed '+share(grade('NO CONTACT'))+' · early '+share(shots.filter(r=>r.timingMs<0).length)+'.');}
  if(bowled.length)summary.push('Bowling · '+bowled.length+' deliveries · '+bowled.filter(r=>r.aimLength===r.landedLength).length+' landed on the intended length.');
  $('recordSummary').textContent=summary.join(' ');
  $('recordList').replaceChildren();for(const r of recordedBalls.slice(-6).reverse()){const li=document.createElement('li');li.textContent=r.over+' ov · '+(r.role==='batting'?r.shot:r.delivery)+' · '+(r.edge||r.grade||'')+' · '+(r.wicket||r.runs+' runs');$('recordList').append(li);}
  $('recordBtn').textContent=recording?'Recorder · on':'Play-test recorder';
 }
 $('recordToggle').addEventListener('click',()=>{if(recordedBalls.length<captureMax)recording=!recording;renderRecording();});
 $('recordExport').addEventListener('click',()=>{const ok=Platform.saveFile('the-crease-playtest.json',JSON.stringify({game:'The Crease',build:40,recordingVersion:1,deliveries:recordedBalls},null,2));$('recordStatus').textContent=ok?'Recording exported.':'Export failed. Try again.';});
 $('recordClear').addEventListener('click',()=>{$('recordConfirm').hidden=false;});
 $('recordKeep').addEventListener('click',()=>{$('recordConfirm').hidden=true;});
 $('recordDelete').addEventListener('click',()=>{recordedBalls=[];recording=false;storeRecording();$('recordConfirm').hidden=true;renderRecording();});
 $('recordBack').addEventListener('click',()=>openDialog('menuDialog'));
 $('unitsSelect').addEventListener('change',e=>{units=e.target.value==='imperial'?'imperial':'metric';try{Platform.storage.set('cricket.units',units);}catch{}broadcastKey='';if(banner)banner.shown=null;renderUI();renderSettings();});


 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
 const viewState=()=>Restart.view();
 function session(format,team='eng',testDays=5){const league=Season.create(seed(),format,team,testDays),contest=Season.begin(league);return{league,contest,match:Contest.current(contest),recorded:false,needsToss:true,...viewState()};}
 function syncContest(c){state.contest=c;state.match=Contest.current(c);}
 const career=()=>!!state.contest,isTest=()=>state.match.format==='TEST',bowling=()=>career()&&!Contest.ownTurn(state.contest);
 const pack=()=>CareerSave.pack(app);
 function persist(){if(loadRecovery&&!loadRecovery.key){saveOK=false;$('saveStatus').textContent='Original save protected - export it first';return;}if(state?.contest){const r=Economy.reward(app.wallet,state);app.wallet=r.wallet;if(r.amount)state.reward=r.amount;}try{Platform.storage.set(STORAGE,JSON.stringify(pack()));saveOK=true;$('saveStatus').textContent='Progress saved';}catch{saveOK=false;$('saveStatus').textContent='Use Export to save';}}
 let firstVisit=false,loadRecovery=null,shotWriteDeferred=false;
 // R38. Fast-forward is remembered from ball to ball while the player's side is in the field. A return
 // picked before the pickup waits here; it is presentation state and is never saved.
 let returnIntent=null,simulateArmed=null;
 let savedRaw=null;
 try{savedRaw=Platform.storage.get(STORAGE);if(savedRaw){app=CareerSave.validate(JSON.parse(savedRaw));paused=true;}else{let legacy=null;try{const old=Platform.storage.get(OLD_STORAGE)||Platform.storage.get('cricket.three-over.v1');if(old)legacy=Save.validate(JSON.parse(old));}catch{}app={schema:5,active:'T20',timingOffset:0,timingErrors:[],tutorialSeen:false,wallet:Economy.create(),legacy,sessions:{T20:session('T20')}};firstVisit=true;}}catch(error){
  if(savedRaw!==null){loadRecovery={raw:savedRaw,key:null,error:String(error.message||error)};try{let key=STORAGE+'.backup.'+new Date().toISOString(),n=0;while(Platform.storage.get(key+(n?'.'+n:''))!==null)n++;key+=n?'.'+n:'';Platform.storage.set(key,savedRaw);loadRecovery.key=key;Platform.storage.set(STORAGE+'.recoveryKey',key);}catch{}}
  app={schema:5,active:'T20',timingOffset:0,timingErrors:[],tutorialSeen:false,wallet:Economy.create(),legacy:null,sessions:{T20:session('T20')}};firstVisit=true;saveOK=false;
 }
 let recoveryRecord=loadRecovery;try{if(!recoveryRecord){const key=Platform.storage.get(STORAGE+'.recoveryKey'),raw=key&&Platform.storage.get(key);if(raw!==null&&raw!==false&&key)recoveryRecord={raw,key};}}catch{}
 state=app.active==='LEGACY'?app.legacy:app.sessions[app.active];
 const lastResult=()=>state.live||state.match.history.at(-1);
 const resultPhase=()=>['inPlay','result','finished'].includes(state.phase);
 // A dismissal is filmed from the delivery and fielding records that decided it. The
 // film cursor is independent of the live ball, score, save clock and umpire's call.
 let wicketFilm=null;
 function currentFilm(){return wicketFilm?.ball===state.pending&&wicketFilm?.session===state?wicketFilm:null;}
 function closeReturn(result){
  const play=result.play,route=play.throw,legs=play.running?.legs;
  if(!route||!legs?.length)return null;
  const index=legs.findIndex(leg=>Math.abs(leg.end-route.breakTime)<=.18&&leg.start<route.breakTime);
  if(index<0)return null;
  return {runner:result.runOutRunner??(route.end===1?index%2:1-index%2),margin:legs[index].end-route.breakTime};
 }
 function beginWicketFilm(result){
  const ball=state.pending,play=result.play,event=play?.event;
  if(!ball||!event||play.teamVersion!==10||result.presentationVersion!==18)return false;
  const close=closeReturn(result),lowCatch=result.dismissalKind==='caught'&&event.h>=.16&&event.h<.43;
  if(!result.wicket&&!close)return false;
  const review=!!close||lowCatch,segments=[];
  const add=(kind,label,from,to,rate)=>segments.push({kind,label,from,to,rate:reducedMotion?Math.max(rate,.67):rate});
  if(close||result.dismissalKind==='runOut'){
   const t=play.throw.breakTime;
   add('crease','Bat and popping crease',Math.max(play.event.time,t-(reducedMotion?.48:.79)),t+.14,.36);
  }else if(result.dismissalKind==='caught'){
   const touch=Math.min(.12,event.time*.35);
   if(result.edge)add(reducedMotion?'nick':'edge',result.edgeType||'Bat contact',-.19,touch,.32);
   const from=Math.max(result.edge?touch:0,event.time-(reducedMotion?.55:.84));
   add(result.edge&&reducedMotion?'nick':'catch',lowCatch?'Ball and collecting hands':result.edge?'Edge taken by '+event.name:'Catch by '+event.name,from,event.time+.16,.38);
  }else if(result.dismissalKind==='lbw'&&result.padEvidence?.projected){
   add('pad','Pad impact and projected path',-.48,.26,.33);
  }else if(result.dismissalKind==='bowled'){
   add('stumps',result.edge?(result.edgeType||'Edge')+' onto the stumps':'Ball into the stumps',-.36,event.time+.17,.31);
  }else return false;
  const origin=result.padEvidence?.impact||result.bodyContact?.impact||play.origin;
  let lo=0,hi=ball.duration+550;
  for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(BallView.incoming(ball,mid).z>origin.z)lo=mid;else hi=mid;}
  wicketFilm={session:state,ball,result,review,close,segments,segment:0,age:0,impactMs:hi};
  replaySpeed=1;clearGesture();cameraFade=null;
  $('filmTitle').textContent=review?'Umpire review':'Wicket replay';
  $('filmSkip').textContent=review?'Skip review':'Skip replay';
  showFilmSegment();$('wicketFilm').hidden=false;$('fieldArena').dataset.film='true';
  return true;
 }
 function showFilmSegment(){const f=currentFilm();if(f){$('filmEvidence').textContent=f.segments[f.segment].label;f.camera=null;}}
 function filmMoment(f){const s=f.segments[f.segment];return Math.min(s.to,s.from+f.age*.001*s.rate);}
 function filmBall(f,t){
  if(t<0)return BallView.incoming(f.ball,Math.max(0,f.impactMs+t*1000));
  if(f.segments[f.segment].kind==='pad')return f.result.padEvidence.impact;
  return Cricket.Fielding.ballAt(f.result.play,t);
 }
 function endWicketFilm(){
  const f=currentFilm();wicketFilm=null;$('wicketFilm').hidden=true;$('fieldArena').dataset.film='false';
  if(!f)return;
  if(f.review&&state.phase==='inPlay'&&state.live===f.result){commitLive();haptic(outcomeHaptic(lastResult()));}
  renderUI();
  if(f.review){$('feedbackDetail').textContent=lastResult()?.wicket?(f.close?'The bails were broken before the bat was grounded.':'The catch carried cleanly.'):'Bat grounded before the bails came off.';}
 }
 function tickWicketFilm(dt){
  const f=currentFilm();if(!f)return;
  f.age+=dt;const s=f.segments[f.segment],last=f.segment===f.segments.length-1,duration=(s.to-s.from)*1000/s.rate+(last?(reducedMotion?230:510):0);
  if(f.age<duration)return;
  if(last){endWicketFilm();return;}
  f.age-=duration;f.segment++;showFilmSegment();
 }
 function resultRevealed(){const res=lastResult();return state.phase!=='inPlay'&&(!resultPhase()||!res?.play||Cricket.Fielding.playback(res.play,state.resultAge||0)>=(res.decisionTime??res.play.event.time));}
 const activeOver=()=>resultPhase()?lastResult()?.over??Math.floor(state.match.balls/6):Math.floor(state.match.balls/6);
 // R39: overs come from alternate ends. End 0 is the scene as it was always drawn; at end 1 the ground is seen from the other way.
 const activeEnd=()=>career()?activeOver()%2:0;
 const activeBowler=()=>Innings.bowler(state.match,Math.min(state.match.maxOvers-1,activeOver()));
 const activeOwner=()=>{const b=state.match.bowlers[activeBowler()],p=career()?Players.bowler(state.match,activeBowler()):null;return p?{...b,...BOWLERS.find(t=>t.id===p.type),name:b.name,id:b.id,player:b.player,playerId:p.id,archetype:p.type,arm:p.arm,skills:p}:b;};
 const activeType=()=>career()?BOWLERS.find(b=>b.id===activeOwner().archetype):BOWLERS[activeBowler()];
 const activeField=()=>career()?Innings.field(state.match,state.pending||{bowler:activeBowler()}):FIELDS[activeBowler()];
 const dialogs=()=>[...document.querySelectorAll('dialog')];
 const autoBat=()=>career()&&!bowling()&&state.contest.phase==='play'&&state.batUntil>state.match.balls;
 function replayEnd(r=lastResult()){return Math.max(r?.decisionTime||0,r?.play?.returnTime||r?.play?.event.time||0)+(r?.play?.event.type==='catch'?1.25:0);}
 // Presentation-only decision: ordinary returns keep their seeded automatic route.
 const returnChances=new WeakMap();
 function runoutChance(out,time=out?.play?.event.time){
  if(!out?.play?.returnChoice||out.play.returnChoice.end!==undefined)return false;
  const cached=returnChances.get(out);if(cached&&Math.abs(cached.time-time)<.000001)return cached.chance;
  const p=out.play,t=time,leg=p.running?.legs.find(l=>t>l.start&&t<l.end);
  let chance=false;
  if(leg&&Cricket.ReturnControl.available(out,t)&&[0,1].some(i=>{const at=Running.position(p.running.legs,t,i);return at.moving&&!at.grounded;})){
   // A wicket, or a return within a quarter-second of grounding, is a real contest.
   // Both routes use actual collector/receiver positions; this never draws randomness.
   chance=[0,1].some(end=>{const candidate=Cricket.ReturnControl.choose(out,end,t);return candidate.dismissalKind==='runOut'||candidate.play.throw.breakTime<=leg.end+.25;});
  }
  returnChances.set(out,{time,chance});return chance;
 }
 function returnChoiceWaiting(){return bowling()&&state.phase==='inPlay'&&runoutChance(state.live,playback())&&Cricket.ReturnControl.available(state.live,playback());}
 // R38 replay clock for a run-out chance. The opposition's running is fixed when the stroke is resolved,
 // so whether the pickup will offer a real chance is known in advance. One second of play before that
 // pickup 4× drops to normal and the choice is offered; the 0.78 s the engine allows after the pickup is
 // then shown at 0.4×, about two seconds on the clock. Runners, ball and deadline are untouched: only
 // the rate at which this replay is shown changes, and nothing here reads or advances match RNG.
 const RETURN_WARNING=1,RETURN_RATE=.4,returnAhead=new WeakMap();
 function chanceAtPickup(out){const p=out?.play,c=p?.returnChoice;if(!c||c.end!==undefined||!p.throw||!p.running)return false;if(!returnAhead.has(out))returnAhead.set(out,runoutChance(out,p.event.time+1e-6));return returnAhead.get(out);}
 function returnChanceAhead(){if(!bowling()||state.phase!=='inPlay'||!state.live?.play)return false;const p=state.live.play,t=playback();return t<p.event.time&&t>=p.event.time-RETURN_WARNING&&chanceAtPickup(state.live);}
 function ageAt(p,seconds,lo,hi){for(let n=0;n<24;n++){const mid=(lo+hi)/2;if(Cricket.Fielding.playback(p,mid)>=seconds)hi=mid;else lo=mid;}return hi;}
 function advanceReplay(dt){
  const p=state.live?.play,open=bowling()&&state.phase==='inPlay'&&!!p?.returnChoice&&p.returnChoice.end===undefined&&!!p.throw&&!!p.running;let left=dt;
  for(let pass=0;pass<4&&left>1e-9;pass++){
   const age=state.resultAge||0,t=open?Cricket.Fielding.playback(p,age):0;let rate=canSpeedReplay()?replaySpeed:1,until=Infinity;
   if(open&&t<p.returnChoice.deadline){
    if(t<p.event.time){if(chanceAtPickup(state.live)){if(t>=p.event.time-RETURN_WARNING){rate=1;replaySpeed=1;until=p.event.time;}else until=p.event.time-RETURN_WARNING;}}
    else if(runoutChance(state.live,t)){rate=RETURN_RATE;replaySpeed=1;until=p.returnChoice.deadline;}
   }
   const next=Math.min(30000,age+left*rate);
   if(until<Infinity&&Cricket.Fielding.playback(p,next)>=until){const edge=ageAt(p,until,age,next);left-=(edge-age)/rate;state.resultAge=edge;}
   else{state.resultAge=next;left=0;}
  }
  // A return chosen during the warning is thrown at the first moment the engine allows it.
  if(returnIntent){if(returnIntent.result!==state.live||state.phase!=='inPlay')returnIntent=null;else if(Cricket.ReturnControl.available(state.live,playback())){const end=returnIntent.end;returnIntent=null;applyReturn(end);}}
 }
 function canSpeedReplay(){return !currentFilm()&&!returnChoiceWaiting()&&!returnChanceAhead()&&!paused&&!simulating&&resultPhase()&&!!lastResult()?.play&&playback()<replayEnd();}
 function betweenDelay(){return lastResult()?.wicket?1800:1300;}
 function celebrationDone(){return !Number.isFinite(state.celebrationAge)||state.celebrationAge>=Cricket.Presentation.duration(lastResult());}
 function renderCelebration(){const e=!currentFilm()&&resultPhase()&&resultRevealed()&&!simulating?Cricket.Presentation.celebration(lastResult(),state.celebrationAge):null;$('celebration').hidden=!e;$('fieldArena').dataset.celebrating=String(!!e);$('fieldArena').dataset.salute=String(!reducedMotion&&!!e?.value&&e.kind!=='team');document.documentElement.dataset.motion=reducedMotion?'reduced':'calm';if(!e)return;$('celebration').style.opacity=String(reducedMotion?1:e.alpha);$('celebration').dataset.milestone=String(!!e.value);for(const [id,value]of [['celebrationValue',e.numeral],['celebrationTitle',e.caption],['celebrationDetail',e.kind==='six'&&lastResult()?.sixDistance?(units==='imperial'?Math.round(lastResult().sixDistance*1.0936133)+' yard six':lastResult().sixDistance+' metre six'):e.detail]])if($(id).textContent!==value)$(id).textContent=value;}
 // R39 banners: the pitch report before the first ball, stumps and the next morning's report in a Test, and the
 // new ball after 80 overs. One is raised when the ball is dead and nothing else is on screen, and it stays until
 // it is tapped (or a key is pressed). `state.banners` records what this match has already shown; a match in progress when this
 // revision arrives starts with everything marked as seen. Presentation only: no match RNG is read.
 let banner=null;
 const reversing=()=>isTest()&&(Cricket.Conditions.at(state.match).reverse||0)>.3;
 function ballMark(){return state.contest.innings.length+':'+Math.floor(state.match.balls/Cricket.Conditions.interval(state.match));}
 function bannerMarks(){const c=state.contest;if(state.banners?.seed!==c.seed)state.banners=c.innings.length>1||c.innings[0].balls>0||c.innings[0].history.length>0?{seed:c.seed,pitch:true,day:isTest()?Contest.clock(c).day:1,ball:ballMark()}:{seed:c.seed};return state.banners;}
 function bannerQueue(late=false){
  if(!career()||state.contest.phase==='complete')return[];const c=state.contest,m=state.match,marks=bannerMarks(),cards=[],test=isTest(),
   report=(kind,kicker,title)=>{const r=Cricket.Conditions.report(m);return{kind,kicker,title,detail:r.surface,lines:[...r.lines,r.ball+'. '+r.sky],stats:r.stats};};
  const rain=c.rain;
  if(rain&&(marks.rain||0)<rain.count){
   cards.push({kind:'rain',kicker:'Covers on',title:'RAIN DELAY',detail:rain.last.minutes+' minutes off the field',lines:[rainDetail(c)],stats:[]});
  }
  if(!marks.pitch&&!late&&!(state.needsToss&&Cricket.Toss.available(c)))cards.push(report('pitch',venue().name+(test?' · Day 1':''),'PITCH REPORT'));
  if(test){const day=Contest.clock(c).day;
   if(day>(marks.day||1)){const unbeaten=m.complete?[]:[m.striker,m.nonStriker].filter(i=>!m.batters[i].dismissal).map(i=>stripName(m.batters[i].name)+' '+m.batters[i].runs+'*');
    cards.push({kind:'stumps',kicker:'Stumps',title:'END OF DAY '+(day-1),detail:m.teamName+' '+m.runs+'/'+m.wickets+' · '+Match.overs(m.balls)+' overs',lines:[c.innings.length>1||m.target!==null?matchMessage(m):(m.number===2?'Second innings':'First innings'),unbeaten.join(' · ')].filter(Boolean),stats:[]});
    cards.push(report('day','Pitch report','DAY '+day));}
   if(c.phase==='play'&&!m.complete&&m.balls>0&&m.balls%Cricket.Conditions.interval(m)===0&&marks.ball!==ballMark())cards.push({kind:'ball',kicker:Match.overs(m.balls)+' overs bowled',title:'NEW BALL',detail:'More swing · Prouder seam · More bounce',lines:[],stats:[]});
   // R40: the old ball starts to reverse on a dry square. Said once for each ball.
   else if(c.phase==='play'&&!m.complete&&reversing()&&marks.reverse!==ballMark())cards.push({kind:'reverse',kicker:Match.overs(m.balls)+' overs · old ball',title:'REVERSE SWING',detail:'Tailing in late for the quicks',lines:[],stats:[]});
  }
  return cards;
 }
 function bannerIdle(){return career()&&!banner&&!ceremony&&!paused&&!simulating&&!gesture&&!state.fieldBrief&&resumeGate<=0&&(state.phase==='ready'||resultPhase()&&resultRevealed()&&playback()>=replayEnd()&&celebrationDone());}
 function showBanner(then=null,late=false){if(currentFilm()||banner||ceremony||paused||simulating||!career())return false;const cards=bannerQueue(late);if(!cards.length)return false;banner={cards,index:0,age:0,then,shown:null};clearGesture();haptic('light');renderBanner();return true;}
 function maybeBanner(){return bannerIdle()&&showBanner();}
 function advanceBanner(){if(!banner)return;banner.index++;banner.age=0;if(banner.index<banner.cards.length){renderBanner();return;}const then=banner.then,c=state.contest;banner=null;state.banners={seed:c.seed,pitch:true,day:isTest()?Contest.clock(c).day:1,ball:ballMark(),...(c.rain?{rain:c.rain.count}:{}),...(reversing()?{reverse:ballMark()}:{})};state.betweenAge=0;lastFrame=performance.now();persist();renderBanner();renderUI();if(then)then();}
 function tickBanner(dt){banner.age=Math.min(60000,banner.age+dt);renderBanner();}
 function renderBanner(){const card=banner?.cards[banner.index]||null;$('matchBanner').hidden=!card;$('fieldArena').dataset.banner=String(!!card);if(!card)return;
  $('matchBanner').style.opacity=String(reducedMotion?1:clamp(banner.age/260,0,1));if(banner.shown===card)return;banner.shown=card;$('bannerHint').textContent='Tap to continue'+(banner.cards.length>1?' · '+(banner.index+1)+' of '+banner.cards.length:'');
  $('matchBanner').dataset.kind=card.kind;$('bannerKicker').textContent=card.kicker;$('bannerTitle').textContent=card.title;$('bannerDetail').textContent=measureText(card.detail);$('bannerLines').replaceChildren();for(const text of card.lines){const li=document.createElement('li');li.textContent=measureText(text);$('bannerLines').append(li);}
  $('bannerChart').replaceChildren();$('bannerChart').hidden=!card.stats.length;for(const [label,value]of card.stats){const row=document.createElement('div'),name=document.createElement('span'),track=document.createElement('div'),bar=document.createElement('div'),number=document.createElement('span');row.className='rating-row';name.textContent=label;track.className='rating-track';bar.className='rating-fill';bar.style.width=value+'%';number.className='rating-value';number.textContent=value;track.append(bar);row.append(name,track,number);$('bannerChart').append(row);}
 }
 window.addEventListener('keydown',e=>{if(banner&&!paused&&['Enter',' ','Escape'].includes(e.key)){e.preventDefault();advanceBanner();}});
 let broadcastKey='';
 function briefDuration(){return state.briefCards?.some(c=>['batter','bowler'].includes(c.kind))?3000:state.briefCards?.some(c=>['weather','end'].includes(c.kind))?1800:1200;}
 function renderBrief(){
  const chosen=state.briefCards?.find(c=>c.kind==='batter')||state.briefCards?.find(c=>c.kind==='bowler')||state.briefCards?.find(c=>c.kind==='end')||state.briefCards?.[0],card=state.fieldBrief&&chosen?{...chosen,alpha:reducedMotion?1:clamp((state.briefAge||0)/220,0,1)}:null,intro=card&&['batter','bowler'].includes(card.kind),weather=state.pending?.weather;
  $('deliveryBrief').hidden=!state.fieldBrief;$('broadcast').hidden=!intro;$('fieldArena').dataset.intro=String(!!intro);
  $('briefTitle').textContent=intro?'Player introduction':card?.title||(state.pending?.fieldAdapted?'Field changed':'Field set');
  $('briefText').textContent=state.fieldBrief?(intro?'Ready? Tap to play.':card?.kind==='weather'?card.name:card?.detail||state.pending?.fieldNote?.replace(/^Field: /,'')||''):'';
  $('briefConditions').textContent=state.fieldBrief?(state.briefCards||[]).filter(c=>c!==chosen&&['bowler','weather','field','end'].includes(c.kind)).map(c=>c.kind==='bowler'?c.name:c.kind==='weather'?c.name:c.kind==='end'?c.title+' · '+c.detail:chosen?.kind==='end'&&c.kind==='field'?c.title+': '+c.detail:c.title).join(' · '):'';
  if(state.fieldBrief){$('briefText').textContent=measureText($('briefText').textContent);$('briefConditions').textContent=measureText($('briefConditions').textContent);}
  const remaining=briefDuration()-state.briefAge;$('briefCountdown').textContent=state.fieldBrief?'Tap the field to continue · '+Math.max(1,Math.ceil(remaining/1000))+' s':'';$('readyBallBtn').hidden=false;$('readyBallBtn').textContent='Continue';
  if(!intro){broadcastKey='';return;}const key=card.kind+':'+card.name+':'+card.detail;$('broadcast').style.opacity=String(reducedMotion?1:clamp(card.alpha,0,1));if(key===broadcastKey)return;broadcastKey=key;
  $('broadcastTitle').textContent=card.title;$('broadcastName').textContent=card.name;$('broadcastDetail').textContent=measureText(card.detail);$('broadcastChart').replaceChildren();
  for(const [label,value]of card.stats){const row=document.createElement('div'),name=document.createElement('span'),track=document.createElement('div'),bar=document.createElement('div'),number=document.createElement('span');row.className='rating-row';name.textContent=label;track.className='rating-track';bar.className='rating-fill';bar.style.width=value+'%';number.className='rating-value';number.textContent=value;track.append(bar);row.append(name,track,number);$('broadcastChart').append(row);}
 }
 // Result playback is a separate visual clock. Economy.reward owns payment;
 // this only animates its already-persisted amount, including after reload.
 let ceremony=null;
 function hideCeremony(){$('game').dataset.ceremony='false';ceremony=null;$('resultShow').hidden=true;$('fieldArena').dataset.ceremony='false';}
 const matchShowKey=()=>career()?Economy.key(state):'';
 const leagueShowKey=()=>career()?state.league.format+':'+state.league.seed+':'+state.league.year:'';
 function leagueTitle(){if(!career()||!state.league.complete)return null;const s=state.league;if(s.movement.champion===s.playerId)return 'LEAGUE CHAMPIONS';if(s.movement.promoted===s.playerId)return 'DIVISION 2 CHAMPIONS';return null;}
 function beginCeremony(kind){
  if(!career())return false;recordMatch();const c=state.contest,win=c.result?.winnerId===c.playerId,outcome=c.result?.kind==='win'?(win?'victory':'defeat'):'draw',side=kind==='trophy'?c.teams.findIndex(t=>t.id===c.playerId):c.result?.winner??state.match.side;
  ceremony={kind,outcome,side,age:0,from:{...camera},coinHeard:false,key:kind==='trophy'?leagueShowKey():matchShowKey()};
  clearGesture();replaySpeed=1;cameraTween=null;$('celebration').hidden=true;$('resultShow').hidden=false;$('fieldArena').dataset.ceremony='true';$('resultSkipBtn').focus();Sound.reset();Sound.unlock();Sound.play('crowd-'+(kind==='trophy'?'trophy':outcome),.7);renderResultShow();return true;
 }
 function maybeCeremony(){if(currentFilm()||ceremony||paused||simulating||!career()||state.contest.phase!=='complete'||!resultRevealed()||!celebrationDone())return false;if(state.resultSeenKey!==matchShowKey())return beginCeremony('match');if(leagueTitle()&&state.leagueSeenKey!==leagueShowKey())return beginCeremony('trophy');return false;}
 function finishCeremony(skip=false){if(!ceremony)return;const kind=ceremony.kind;if(kind==='match')state.resultSeenKey=ceremony.key;else state.leagueSeenKey=ceremony.key;hideCeremony();$('fieldArena').dataset.ceremony='false';persist();backdropKey='';cameraTween=null;if(!skip&&kind==='match'&&leagueTitle()&&state.leagueSeenKey!==leagueShowKey()){beginCeremony('trophy');return;}if(skip&&leagueTitle()){state.leagueSeenKey=leagueShowKey();persist();}openDialog('leagueDialog');}
 function renderResultShow(){$('game').dataset.ceremony=String(!!ceremony);if(!ceremony){$('resultShow').hidden=true;return;}const e=ceremony,trophy=e.kind==='trophy',reward=trophy?0:state.reward||0,progress=reducedMotion?1:clamp((e.age-1800)/1600,0,1),bank=Math.round(lerp(Math.max(0,app.wallet.coins-reward),app.wallet.coins,Cricket.BatterRig.smooth(progress)));$('resultShow').hidden=false;$('resultShow').style.opacity=String(reducedMotion?1:Cricket.BatterRig.smooth(e.age/550));$('resultShow').dataset.rewarding=String(reward>0&&progress>0&&progress<1&&!reducedMotion);$('resultTitle').textContent=trophy?leagueTitle():e.outcome==='victory'?'YOU WIN':e.outcome==='defeat'?'YOU LOSE':state.contest.result.kind==='tie'?'MATCH TIED':state.contest.result.kind==='noResult'?'NO RESULT':'MATCH DRAWN';$('resultDetail').textContent=trophy?Season.team(state.league,state.league.playerId).name+' · Season '+state.league.year:state.contest.result.detail;$('resultReward').hidden=!reward;$('resultReward').textContent=reward?'Winnings +'+reward+' coins':'';$('resultBank').hidden=!reward;$('resultBank').textContent='Bank '+bank+' coins';$('resultSkipBtn').textContent='Continue';}
 function tickCeremony(dt){if(!ceremony)return;ceremony.age+=dt;if(!ceremony.coinHeard&&ceremony.kind==='match'&&state.reward>0&&(reducedMotion||ceremony.age>=1800)){ceremony.coinHeard=true;Sound.play('coins',.70);}renderResultShow();if(ceremony.age>=(reducedMotion?2800:ceremony.kind==='trophy'?9000:6000))finishCeremony();}
 function drawResultScene(){
  const e=ceremony,w=fieldSize.w,h=fieldSize.h,t=reducedMotion?5:e.age/1000,trophy=e.kind==='trophy',team=state.contest.teams[e.side],ours=team.id===state.contest.playerId;
  camera=Cricket.Presentation.blend(e.from,{x:.25,y:2.35,z:-7,tx:0,ty:1.0,tz:2.3},reducedMotion?650:e.age,650);terrain(ctx);drawStadium(ctx);
  const actors=[];for(let i=0;i<11;i++){const front=i<5,x=front?(i-2)*1.25:(i-7.5)*1.14,z=front?2:3.6,phase=trophy&&i===2?'lift':e.outcome==='draw'?'clap':i%3===0?'cheer':'clap',f={id:'ceremony-'+i,x,z,teamSide:e.side,playerId:Players.identity(state.match.format,team.id,i,team.xi[i]?.playerId),look:{x:0,z:-8},ceremony:phase,batting:false};
   if(phase==='lift'){const height=lerp(1.10,1.98,Cricket.BatterRig.smooth((t-2.5)/1.7));f.action='catch';f.actionBlend=1;f.hands={x:0,z:z-.28,h:height};}if(!reducedMotion&&phase==='cheer')f.jump=Math.max(0,Math.sin(t*2+i))*.035;actors.push({z,draw:()=>drawFielder(f,reducedMotion?0:t+i*.3)});}
  if(trophy){const transfer=Cricket.BatterRig.smooth(t/2.5),x=lerp(-3.4,-.65,transfer),presenter={id:'presenter',x,z:.6,umpire:true,look:{x:0,z:2},action:'catch',actionBlend:1,hands:{x:lerp(-3.15,0,transfer),z:1.65,h:1.10}};actors.push({z:.6,draw:()=>drawFielder(presenter,t)});}
  actors.sort((a,b)=>b.z-a.z);for(const a of actors)a.draw();drawLight();
  if(trophy){const transfer=Cricket.BatterRig.smooth(t/2.5),lift=Cricket.BatterRig.smooth((t-2.5)/1.7),x=lerp(-3.15,0,transfer),z=1.65,y=lerp(1.18,2.06,lift),mesh=makeMesh(x,z,2),R=Cricket.BatterRig,v=R.v;mesh.box(v(0,y-.24,0),v(1,0,0),v(0,1,0),v(0,0,1),.19,.06,.12,'#3e3122');mesh.tube(v(0,y-.18,0),v(0,y+.06,0),.055,.075,'#c59d49');mesh.ellipsoid(v(0,y+.15,0),.20,.18,.14,'#dfbd65');mesh.tube(v(-.18,y+.20,0),v(.18,y+.20,0),.025,.025,'#f0d990');for(const side of [-1,1]){mesh.tube(v(side*.15,y+.2,0),v(side*.28,y+.13,0),.026,.024,'#ddbc6a');mesh.tube(v(side*.28,y+.13,0),v(side*.12,y-.02,0),.024,.024,'#ddbc6a');}mesh.paint();}
  if(trophy&&!reducedMotion){for(let i=0;i<56;i++){const x=hash(i+440)*w,y=((t*.10+hash(i+829))%1)*h*.76,drift=Math.sin(t+i)*7;ctx.save();ctx.translate(x+drift,y);ctx.rotate(t*.6+i);ctx.fillStyle=['#c2a56b','#abc2bc','#e6d8a9'][i%3];ctx.fillRect(-1.5,-3,3,6);ctx.restore();}
   // Small, slow spark fans. No white flashes, strobe or screen-wide light changes.
   for(let j=0;j<3;j++){const age=t-(1.2+j*2.3);if(age<0||age>2.2)continue;const u=age/2.2,alpha=Math.sin(u*Math.PI)*.48,x=w*(.18+j*.30),y=h*(.11+(j%2)*.08);ctx.globalAlpha=alpha;for(let i=0;i<12;i++){const a=i*Math.PI/6,r=u*30;line(ctx,{x:x+Math.cos(a)*r*.65,y:y+Math.sin(a)*r*.65},{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r+u*u*9},'#ddbd70',1.3);}ctx.globalAlpha=1;}}
 }

 function renderArrival(){const active=state.phase==='flight'&&!state.fieldBrief&&!state.shot&&state.elapsed>=0&&!bowling();$('arrivalCue').hidden=!active;if(!active)return;$('arrivalCue').dataset.hand=state.pending.battingHand||'right';const cue=BallView.cue(state.pending,state.elapsed);$('arrivalDot').style.left=(cue.progress*100).toFixed(2)+'%';const label=cue.atBat?'At the bat':cue.distance<.1?'Past the bat':units==='imperial'?(cue.distance*1.0936133).toFixed(1)+' yd away':cue.distance.toFixed(1)+' m away';if($('arrivalDistance').textContent!==label)$('arrivalDistance').textContent=label;}
 function shopAvailable(){return career()&&(state.contest.phase==='complete'||state.contest.innings.length===1&&state.match.history.length===0&&!state.pending&&state.phase==='ready');}
 let shopReturn='menuDialog';
 function closeShop(){if(shopReturn==='leagueDialog')openDialog(shopReturn);else closeDialogs();}
 function renderShop(){
  $('shopDoneBtn').textContent=shopReturn==='leagueDialog'?'Back to fixtures':'Back to the match';
  $('shopCoins').textContent=app.wallet.coins+' coins';
  for(const [kind,items,target]of [['stadium',Economy.stadiums,'stadiumShop'],['kit',Economy.kits,'kitShop']]){$(target).replaceChildren();for(const item of items){const owned=app.wallet[kind+'s'].includes(item.id),equipped=app.wallet[kind]===item.id,card=document.createElement('article'),title=document.createElement('h3'),info=document.createElement('p'),button=document.createElement('button');card.className='shop-card';title.textContent=item.name;info.textContent=(item.city?item.city+' · ':'')+item.note;button.className=equipped?'secondary':'primary';button.dataset.kind=kind;button.dataset.item=item.id;button.textContent=equipped?'Equipped':owned?'Equip':app.wallet.coins<item.price?item.price+' coins · need '+(item.price-app.wallet.coins)+' more':'Unlock · '+item.price+' coins';button.disabled=equipped||!owned&&app.wallet.coins<item.price;
    if(kind==='kit'){const swatches=document.createElement('div');swatches.className='kit-swatches';swatches.setAttribute('aria-hidden','true');for(const colour of [item.shirt,item.trousers,item.trim]){const part=document.createElement('span');part.style.background=colour;swatches.append(part);}card.append(swatches);}
    button.addEventListener('click',()=>{if(!paused||!shopAvailable())return;try{app.wallet=Economy.buy(app.wallet,kind,item.id);persist();backdropKey='';resize();renderShop();$('shopStatus').textContent=item.name+' equipped.'+(saveOK?'':' Export your save to keep this change.');}catch(e){$('shopStatus').textContent=e.message;}});card.append(title,info,button);$(target).append(card);
  }}
 }
 function teamKit(side){const team=career()?state.contest.teams[side]:null;return Economy.colours(app.wallet,state.match.format,!!team&&team.id===state.contest.playerId,team?.colour);}
 function renderTools(){const b=guideBall(),available=!ceremony&&career()&&!bowling()&&!state.fieldBrief&&['ready','flight'].includes(state.phase)&&!state.shot,choice=available&&b.scoringVersion===16,modern=available&&b.scoringVersion>=17,fast=canSpeedReplay();$('shotChoice').hidden=!choice;$('shotIntent').hidden=!modern||!gesture&&state.phase!=='ready';$('fastForwardBtn').hidden=!fast;$('battingTools').hidden=!choice&&(!modern||!gesture&&state.phase!=='ready')&&!fast;for(const [id,loft]of [['groundShotBtn',false],['loftShotBtn',true]]){$(id).setAttribute('aria-pressed',String(!!state.loftIntent===loft));$(id).disabled=paused||!!gesture;}$('fastForwardBtn').setAttribute('aria-pressed',String(replaySpeed===4));$('fastForwardBtn').textContent=replaySpeed===4?'Normal speed':'Fast-forward 4×';const guided=gesture&&['Late cut','Leg glance','Paddle sweep'].includes(Shot.describe(gesture.angle,gesture.mode,b)),loft=gesture?.backswing&&!guided;$('shotIntent').dataset.loft=String(!!loft);$('shotIntent').textContent=gesture?(guided?'GUIDED · ALONG THE GROUND':loft?'LOFT READY':gesture.mode==='defend'?'Soft hands':'Grounded stroke'):state.phase==='ready'?'Swipe to aim; lift as the ball reaches the bat.':'';$('strokeLegend').textContent=bowling()?'Swipe up · lift to release':b.scoringVersion>=17?'Defend · Push → Full':b.scoringVersion>=16?'Defend · Push → Full':'Defend · Push → Full · Loft';}
 function chooseHeight(loft){if(paused||bowling()||gesture||state.shot||state.fieldBrief||!['ready','flight'].includes(state.phase)||guideBall().scoringVersion!==16)return;state.loftIntent=loft;aimPreview=null;renderTools();persist();}
 function toggleReplaySpeed(){clock(performance.now());Sound.tick();if(!canSpeedReplay())return;replaySpeed=replaySpeed===4?1:4;renderTools();}
 // R39: fast-forward belongs to the ball it was pressed on. Every ball, in the field or at the crease, starts at normal speed.

 // Calibration is an input preference only. No match RNG is read or advanced.
 function timingKey(){return state.contest.seed+':'+state.match.side+':'+state.match.number;}
 function timingOfferPending(){return career()&&!bowling()&&state.timingLearning?.key===timingKey()&&Number.isFinite(state.timingLearning.proposal);}
 function renderTimingOffer(){const show=timingOfferPending()&&!['flight','inPlay'].includes(state.phase);$('timingOffer').hidden=!show;$('feedbackPanel').dataset.timingOffer=String(show);$('playDock').dataset.timingOffer=String(show);if(!show)return;const l=state.timingLearning,n=Math.round(Math.abs(l.median));$('timingOfferText').textContent=n===0?'Your swings are landing on time. Reset your timing offset to 0 ms?':'Your swings are landing about '+n+' ms '+(l.median<0?'early':'late')+'. Apply a '+Math.abs(l.proposal)+' ms timing offset?';}
 function learnTiming(result=null,finished=false){
  if(!career()||bowling())return;const key=timingKey();if(state.timingLearning?.key!==key)state.timingLearning={key,offered:false,median:null,proposal:null};const l=state.timingLearning;
  if(Number.isFinite(result?.rawError))app.timingErrors=[...(app.timingErrors||[]),result.rawError].slice(-40);
  const checkpoint=result&&Rules.legal(result)&&state.match.balls>0&&state.match.balls%20===0;
  if(l.offered||!finished&&!checkpoint||!app.timingErrors?.length)return;
  const a=app.timingErrors.slice().sort((x,y)=>x-y),middle=Math.floor(a.length/2),median=a.length%2?a[middle]:(a[middle-1]+a[middle])/2,proposal=clamp(Math.round(median/10)*10,-200,200);
  if(Math.abs(median-(app.timingOffset??0))<50||proposal===(app.timingOffset??0))return;
  Object.assign(l,{offered:true,median,proposal});
 }
 function setTimingOffset(value){if(!Number.isFinite(value))return;app.timingOffset=clamp(value,-200,200);if(state.timingLearning)state.timingLearning.proposal=null;state.betweenAge=0;persist();renderSettings();renderUI();}
 function dismissTimingOffer(){if(!timingOfferPending())return;state.timingLearning.proposal=null;state.betweenAge=0;persist();renderUI();}
 const idleImpactCache=new WeakMap();
 function idleImpactTime(b){
  const usual=b.duration+contactAllowance();if(b.scoringVersion<40||state.botInput?.shot)return usual;
  if(!idleImpactCache.has(b)){
   const at=Rules.pad(b,null);let impact=null;
   if(at){let lo=b.duration*.6,hi=usual;for(let k=0;k<18;k++){const mid=(lo+hi)/2;if(BallView.incoming(b,mid).z>at.z)lo=mid;else hi=mid;}impact=hi;}
   idleImpactCache.set(b,impact);
  }
  return idleImpactCache.get(b)??usual;
 }
 function contactAllowance(){const base=state.pending?.scoringVersion>=15?Cricket.Contact.allowance(state.pending,state.match.batters[state.match.striker]):285;return base+(bowling()?0:app.timingOffset??0);}

 function clock(now,settle=true){const stamp=Math.max(lastFrame,now),dt=clamp(stamp-lastFrame,0,100);lastFrame=stamp;if(paused||simulating)return;visualClock+=dt;if(currentFilm()){tickWicketFilm(dt);return;}if(ceremony){tickCeremony(dt);return;}if(banner){tickBanner(dt);return;}if(resumeGate>0){resumeGate=Math.max(0,resumeGate-dt);return;}
  if(state.fieldBrief){state.briefAge=Math.min(15000,(state.briefAge||0)+dt);const automatic=bowling()||autoBat();renderBrief();if(automatic&&state.briefAge>=briefDuration())releasePrepared();return;}
  if(gesture?.bowlingAim){const g=gesture;if(!g.lineSwipe&&!g.ballSwipe){g.holdAge+=dt;if(g.holdAge>=180){clearGesture();const e={pointerId:g.id,clientX:g.x,clientY:g.y,preventDefault(){}};startBowlingTouch(e,field);if(state.fieldBrief){gesture={...g,holdAge:180};try{field.setPointerCapture(g.id);}catch{}}}}return;}
  if(manualWaiting()&&!state.fieldBrief){const a=state.bowlingAction;if(a.running){a.age=Math.min(1400,a.age+dt);state.elapsed=-850+Math.min(849,a.age/1400*849);if(a.age>=1400){a.running=false;a.age=0;state.elapsed=-850;clearGesture();$('feedbackTitle').textContent='Lift your finger to release';}}return;}
  if(state.phase==='flight'){state.elapsed+=dt;const lead=state.pending.scoringVersion>=40&&state.botInput?.shot?BOT_STROKE_LEAD:0;if(state.botInput?.shot&&!state.shot&&state.elapsed>=state.pending.duration+state.botInput.shot.error-lead)state.shot={...state.botInput.shot,...(state.motionVersion>=29?{visualVersion:29}:{})};const impact=state.shot?(lead?Math.min(BallView.impactTime(state.pending,state.shot),state.pending.duration+contactAllowance()):BallView.impactTime(state.pending,state.shot)):lead?state.pending.duration+contactAllowance():idleImpactTime(state.pending);if(settle&&state.elapsed>=impact){const carry=state.motionVersion>=29?state.elapsed-impact:0;if(state.motionVersion>=29)state.elapsed=impact;finishBall();state.resultAge+=carry;}}
  else if(resultPhase()){const before=resultRevealed();advanceReplay(dt);if(state.phase==='inPlay'&&playback()>=state.live.decisionTime){
   const result=state.live;
   if(beginWicketFilm(result)){
    if(!wicketFilm.review){commitLive();haptic(outcomeHaptic(result));renderUI();}
    return;
   }
   commitLive();
  }if(resultRevealed()&&Number.isFinite(state.celebrationAge))state.celebrationAge=Math.min(20000,state.celebrationAge+dt);if(before!==resultRevealed()){renderUI();if(resultRevealed())haptic(outcomeHaptic(lastResult()));}renderCelebration();renderRunning();if(playback()>=replayEnd()){replaySpeed=1;state.betweenAge=Math.min(10000,(state.betweenAge||0)+dt);}renderTools();if(bowling()&&state.phase==='result'&&state.contest.phase==='play'&&playback()>=replayEnd()&&state.betweenAge>=betweenDelay()&&celebrationDone()){const retainedCamera=cameraTween,introduced=state.introducedBatters;clearDelivery();cameraTween=retainedCamera;state.introducedBatters=introduced;bowlingFormKey='';persist();renderUI();return;}if(autoBat()&&!timingOfferPending()&&resultRevealed()&&state.betweenAge>=betweenDelay()&&celebrationDone()&&!gesture)nextBall(true);else if(bowling()&&state.watchUntil>state.match.balls&&state.contest.phase==='play'&&resultRevealed()&&playback()>=replayEnd()&&state.betweenAge>=betweenDelay()&&celebrationDone())nextBall(true);}
 }
 function pause(){clock(performance.now());if(manualWaiting()){state.bowlingAction.running=false;state.bowlingAction.age=0;state.elapsed=-850;}paused=true;replaySpeed=1;clearGesture();if(galleryTouch)endGallery({pointerId:galleryTouch.id},true);state.watchUntil=0;Sound.suspend();persist();}
 function openDialog(id){if(id==='shopDialog'){if(!shopAvailable())return;shopReturn=dialogs().find(d=>d.open)?.id==='leagueDialog'?'leagueDialog':'menuDialog';}pause();for(const d of dialogs())if(d.open)d.close();if(id==='settingsDialog'){renderSettings();}if(id==='recordDialog')renderRecording();if(id==='pitchDialog'||id==='forecastDialog')renderConditionsPanel(id);if(id==='scoreDialog'){scoreIndex=-1;renderScore();}if(id==='playersDialog')renderProfiles(true);if(id==='shopDialog')renderShop();if(id==='leagueDialog'){if(career()&&state.contest.phase==='complete'){state.resultSeenKey=matchShowKey();if(leagueTitle())state.leagueSeenKey=leagueShowKey();hideCeremony();persist();}renderLeague();}if(id==='setupDialog'){document.querySelector('input[name="matchFormat"][value="'+(app.active==='LEGACY'?'T20':app.active)+'"]').checked=true;setupOptions();}if(id==='shareDialog'){$('gameLink').value=GAME_URL;$('shareStatus').textContent='';}if(id==='menuDialog'){$('recoveryOpenBtn').hidden=!recoveryRecord;$('shopBtn').hidden=!shopAvailable();$('menuCoins').textContent=app.wallet.coins+' coins';$('menuVenue').textContent=Economy.item('stadium',app.wallet.stadium).name+' · '+Economy.item('kit',app.wallet.kit).name;const m=state.match;renderTopLine(m);$('menuMatch').textContent=career()?(isTest()?'Day '+Contest.clock(state.contest).day+' · ':'T20 · ')+matchMessage(m):'Practice';$('pitchBtn').hidden=$('forecastBtn').hidden=!career();renderRecording();$('legacyBtn').hidden=!app.legacy;renderDeclaration();}$('statusMessage').textContent='';$(id).showModal();}
 function closeDialogs(){restoreFullscreen();for(const d of dialogs())if(d.open)d.close();if(career()&&!bowling()&&state.batUntil===undefined&&(['flight','inPlay'].includes(state.phase)||state.phase==='result'&&state.match.balls%6))state.batUntil=(Math.floor(state.match.balls/6)+1)*6;paused=false;replaySpeed=1;if(autoBat()&&resultPhase())state.betweenAge=0;resumeGate=!state.fieldBrief&&(state.phase==='flight'||autoBat())?850:0;lastFrame=performance.now();Sound.unlock();renderUI();}
 function releasePrepared(){if(paused||!state.fieldBrief||state.phase!=='flight')return;clearGesture();state.fieldBrief=false;state.briefAge=0;state.elapsed=-850;lastFrame=performance.now();persist();renderUI();}
 function renderSettings(){$('unitsSelect').value=units;$('bowlingGuideToggle').checked=app.bowlingGuide!==false;$('ballTrailToggle').checked=app.ballTrail!==false;$('bowlingOffsetValue').textContent=(app.bowlingOffset>0?'+':'')+(app.bowlingOffset||0)+' ms';const offset=app.timingOffset??0;$('timingOffsetValue').textContent=(offset>0?'+':'')+Math.round(offset)+' ms';$('timingMinusBtn').disabled=offset<=-200;$('timingPlusBtn').disabled=offset>=200;$('timingResetBtn').disabled=offset===0;$('reducedMotionToggle').checked=reducedMotion;$('fullScreenToggle').checked=viewSetting==='full';$('hapticsToggle').checked=hapticsOn;$('hapticsToggle').disabled=!Platform.haptics.available;$('hapticsTestBtn').disabled=!Platform.haptics.available||!hapticsOn;$('hapticsHelp').textContent=Platform.haptics.available?'Vibrate when you hit or bowl.':'This browser cannot vibrate. Try Chrome on your phone.';$('graphicsSelect').value=graphicsSetting;$('graphicsHelp').textContent=(graphicsSetting==='auto'?'Lowers the drawing resolution if this phone drops frames.':graphicsSetting==='sharp'?'Sharpest drawing, up to 2×. Uses more battery on large screens.':'Lower resolution for longer sessions on older phones.')+' Drawing at '+String(Math.round(renderScale()*100)/100)+'× resolution.';$('weatherSetting').textContent=career()?Weather.report(state.pending?.weather||Weather.at(state.match))+'. '+(r=>r.surface+'. '+r.lines.join(' '))(Cricket.Conditions.report(state.match)):'';$('weatherSetting').textContent=measureText($('weatherSetting').textContent);Sound.label();}
 function applyDisplay(){document.documentElement.dataset.view=viewSetting;document.documentElement.dataset.format=isTest()?'TEST':'T20';$('fullScreenToggle').checked=viewSetting==='full';backdropKey='';requestAnimationFrame(resize);}
 function aimNudge(g){$('galleryLineCard').style.transform=g?.lineSwipe?'translateX('+clamp((g.x-g.sx)*.2,-18,18)+'px)':'';$('galleryDeliveryCard').style.transform=g?.ballSwipe?'translateY('+clamp((g.y-g.sy)*.2,-12,12)+'px)':'';}
 function clearGesture(){const g=gesture;gesture=null;if(!g)return;if(g.bowlingAim)aimNudge(null);const surface=g.surface==='pad'?pad:field;try{if(surface.hasPointerCapture(g.id))surface.releasePointerCapture(g.id);}catch{}}
 async function chooseDisplay(full){
  if(displayBusy)return;displayBusy=true;clearGesture();aimPreview=null;
  const opened=dialogs().find(d=>d.open),focused=document.activeElement;
  // Reopen the paused dialog after the fullscreen element enters the top layer.
  if(opened)opened.close();$('fullScreenToggle').disabled=true;
  viewSetting=full?'full':'pad';try{Platform.storage.set('cricket.view',viewSetting);}catch{}
  applyDisplay();renderUI();$('displayStatus').textContent='';
  try{if(Platform.native)Platform.fullscreen(full);else if(full&&!document.fullscreenElement){if(!document.documentElement.requestFullscreen)throw Error('Unavailable');await document.documentElement.requestFullscreen();}else if(!full&&document.fullscreenElement)await document.exitFullscreen();}
  catch{$('displayStatus').textContent=full?'Expanded field enabled. Browser full screen is unavailable here.':'Use your browser’s Back or Escape control to leave full screen.';}
  finally{nativeFullscreen=!!document.fullscreenElement;displayBusy=false;$('fullScreenToggle').disabled=false;applyDisplay();if(paused&&opened&&!dialogs().some(d=>d.open)){opened.showModal();focused?.focus?.({preventScroll:true});}lastFrame=performance.now();}
 }
 function fullscreenChanged(){nativeFullscreen=!!document.fullscreenElement;if(!displayBusy){applyDisplay();renderUI();}requestAnimationFrame(resize);}
 async function restoreFullscreen(){if(Platform.native||viewSetting!=='full'||document.fullscreenElement||displayBusy||!document.documentElement.requestFullscreen)return;try{await document.documentElement.requestFullscreen();}catch{}nativeFullscreen=!!document.fullscreenElement;requestAnimationFrame(resize);}

 function askRestart(kind){restartKind=kind;openDialog('restartDialog');$('restartTitle').textContent=kind==='game'?'Restart entire game?':'Restart match?';$('restartDescription').textContent=kind==='game'?'This clears both careers, all matches, coins, stadiums, kits and saved practice on this browser. Sound and display settings are kept.':state.recorded?'Replay this fixture from the toss and remove its recorded result from the league table. Earlier fixtures are kept.':'Discard this match’s score and replay the fixture from the toss. Your other fixtures and the other format are kept.';$('confirmRestartBtn').textContent=kind==='game'?'Clear progress and restart':'Restart match';}
 function confirmRestart(){if(!paused||!restartKind)return;hideCeremony();const kind=restartKind;restartKind=null;Sound.reset();if(kind==='game'){app={schema:5,active:'T20',timingOffset:0,timingErrors:[],tutorialSeen:false,wallet:Economy.create(),legacy:null,sessions:{T20:session('T20')}};state=app.sessions.T20;for(const key of [OLD_STORAGE,'cricket.three-over.v1','cricket.before-import'])try{Platform.storage.remove(key);}catch{}}else{state=Restart.match(state);delete state.banners;banner=null;delete state.timingLearning;state.needsToss=true;delete state.toss30;if(app.active==='LEGACY')app.legacy=state;else app.sessions[app.active]=state;}gesture=null;aimPreview=null;resumeGate=0;persist();applyDisplay();if(kind==='game'){openDialog('setupDialog');renderUI();}else{closeDialogs();maybeToss();}}
 function clearDelivery(){wicketFilm=null;$('wicketFilm').hidden=true;$('fieldArena').dataset.film='false';state.bowlingAction=null;hideCeremony();Object.assign(state,viewState());clearGesture();aimPreview=null;returnIntent=null;replaySpeed=1;}
 function nextBall(auto=false){if(currentFilm())return;if(app.tutorialSeen===false){openDemo('toss');return;}if(maybeToss())return;if(maybeCeremony()||ceremony)return;if(banner){advanceBanner();return;}if(timingOfferPending()||simulating||!resultRevealed()||['flight','inPlay'].includes(state.phase))return;
  // Stumps, the morning's report and the new ball are due before the next ball even if it is asked for at once.
  if(showBanner(()=>nextBall(auto),true))return;
  if(career()){const c=state.contest;if(c.phase==='complete'){openDialog('leagueDialog');return;}if(c.phase==='followOn'){openDialog('followDialog');return;}if(c.phase==='interval'){syncContest(Contest.advance(c));clearDelivery();persist();renderUI();return;}}
  else if(state.match.complete){openDialog('scoreDialog');return;}
  if(career()&&!bowling()&&!auto)state.batUntil=(Math.floor(state.match.balls/6)+1)*6;if(state.phase!=='ready')state.loftIntent=false;state.betweenAge=0;returnIntent=null;replaySpeed=1;clearGesture();
  const previous=state.pending||(bowling()?state.match.history.at(-1)?.delivery:null),d=bowling()?Cricket.BowlingControl.prepare(state.match,bowlingPlan()):career()?Innings.delivery(state.match):Delivery.create(state.match.rngState,Math.floor(state.match.balls/6),state.match.maxOvers);state.pending=d.ball;state.briefCards=career()?Broadcast.cards(state.match,previous,d.ball,state.introducedBatters).filter(c=>c.kind!=='bowler'||!state.match.history.some(h=>h.delivery?.bowler===d.ball.bowler)).map(c=>c.kind==='end'?{...c,title:endName(+c.name)}:c):[];state.introducedBatters=[...new Set([...(state.introducedBatters||[]),...state.briefCards.filter(c=>c.kind==='batter').map(c=>c.player)])];state.fieldBrief=state.briefCards.length>0;state.briefAge=0;state.ballBridge=null;state.motionVersion=29;if(career())syncContest(Contest.withPrepared(state.contest,d.rngState));else state.match={...state.match,rngState:d.rngState};
  state.botInput=null;state.bowlingAction=bowling()?{age:0,running:false,released:false}:null;if(bowling())state.watchUntil=0;
  state.phase='flight';state.live=null;state.testCase=null;state.elapsed=-850;state.shot=null;state.resultAge=0;state.celebrationAge=0;gesture=null;aimPreview=null;paused=false;Sound.unlock();lastFrame=performance.now();persist();renderUI();
 }
 function finishBall(){if(state.phase!=='flight'||state.fieldBrief)return;state.testCase={ball:state.pending,input:state.shot,seed:state.match.rngState,batter:{attributes:state.match.batters[state.match.striker].attributes},field:activeField()};const b=state.pending,result=Shot.resolve(b,state.shot,state.match.batters[state.match.striker],activeField(),state.match.rngState);if(!bowling()){const raw=state.shot?.rawError??(b.scoringVersion<26?state.shot?.error:undefined);if(Number.isFinite(raw))result.rawError=raw;}result.presentationVersion=18;state.ballBridge=result.play?BallView.bridge(b,state.elapsed,result.play,BallView.startAt(b,result,state.elapsed)):null;if(result.play?.kind==='through'&&b.scoringVersion<10)result.play.startAt=Math.max(0,(state.elapsed-b.duration)/2600);Sound.play(Cricket.SoundDesign.contact(result));if(!bowling()&&result.contact)haptic(result.edge||result.mishit?'edge':result.contactGrade==='MIDDLED'?'medium':'light');
  if(career()&&b.scoringVersion>=10){state.live={...result,batter:state.match.striker,nonStriker:state.match.nonStriker,over:Math.floor(state.match.balls/6),ball:state.match.balls%6+1,celebrations:Cricket.Crowd.events(state.match,result)};state.phase='inPlay';state.resultAge=(state.ballBridge?.startAt||0)*1000;state.celebrationAge=0;state.botInput=null;gesture=null;if(!shotWriteDeferred)persist();renderUI();return;}
  recordBall(result);if(career()){syncContest(Contest.apply(state.contest,b,result));if(Contest.shouldDeclare(state.contest))syncContest(Contest.declare(state.contest));}else state.match=Match.apply(state.match,b,{...result,celebrations:Cricket.Crowd.events(state.match,result)});
  state.phase=state.match.complete||career()&&state.contest.phase==='complete'?'finished':'result';state.resultAge=0;state.celebrationAge=0;state.botInput=null;gesture=null;persist();renderUI();
 }
 function commitLive(){if(state.phase!=='inPlay'||!state.live)return;shotWriteDeferred=false;const result=state.live;recordBall(result);state.testCase={...state.testCase,commands:result.play.running?.commands||[]};syncContest(Contest.apply(state.contest,state.pending,result));if(Contest.shouldDeclare(state.contest))syncContest(Contest.declare(state.contest));state.live=null;state.phase=state.match.complete||state.contest.phase==='complete'?'finished':'result';learnTiming(result,state.match.complete||state.contest.phase!=='play');persist();}
 function runningCommand(kind){if(currentFilm()||paused||bowling()||state.phase!=='inPlay')return;clock(performance.now());replaySpeed=1;if(state.phase!=='inPlay'||kind==='run'&&state.live.play.running?.legs.length>=3)return;const called=Running.command(state.live,kind,playback());if(called===state.live)return;state.live=called;state.live.celebrations=Cricket.Crowd.events(state.match,state.live);persist();renderRunning();}
 function renderRunning(){renderCatch();renderReturn();const r=lastResult();if(state.phase==='inPlay'&&r?.dropped&&playback(r)>=r.play.drop.time){$('feedbackTitle').textContent='Dropped!';$('feedbackDetail').textContent='The ball is still in play.';}const active=state.phase==='inPlay'&&!bowling()&&!!r?.play?.running;$('runningPanel').hidden=!active;if(!active)return;const t=playback(r),legs=r.play.running.legs,count=Running.count(legs,t),moving=legs.some(l=>t>=l.start&&t<l.end),offer=Running.offer(r,t),capped=legs.length>=3;$('runningStatus').textContent=count+' completed · '+(moving?'Running '+(count+1):legs.length>count?'Turning for '+(count+1):'Holding the crease');$('runningHint').textContent=capped?'No further runs - watch the ball':offer.hint;$('runBtn').textContent=capped?'Three-run limit':offer.queued?'Run queued':offer.status==='late'?'No run':offer.status==='closed'?'Hold your ground':'Run '+offer.number+(offer.status==='tight'?' · tight':offer.status==='risky'?' · risky':'');$('runBtn').disabled=capped||!offer.allowed;$('runBtn').dataset.call=capped?'closed':offer.status;$('holdBtn').textContent='Cancel queued run';$('holdBtn').disabled=!offer.canHold;}
 function declarationWindow(){return career()&&isTest()&&state.contest.phase==='play'&&(state.phase==='flight'?state.elapsed<0&&!state.shot:state.phase!=='inPlay'&&resultRevealed());}
 function canDeclare(){return declarationWindow()&&!bowling();}
 function declareCurrent(){syncContest(Contest.declare(state.contest));clearDelivery();state.phase='finished';state.resultAge=30000;learnTiming(null,true);persist();}
 function renderDeclaration(){const button=$('declareBtn'),hint=$('declarationHint');button.hidden=!career()||!isTest()||bowling()||state.contest.phase!=='play';button.disabled=!canDeclare();hint.hidden=button.hidden||!button.disabled;hint.textContent=hint.hidden?'':'Wait until the ball is dead.';}
 async function simulateInnings(overOnly=false){if(currentFilm())return;if(maybeToss())return;if(banner){advanceBanner();return;}const rainCount=state.contest?.rain?.count||0,stopAt=overOnly?(Math.floor(state.match.balls/6)+1)*6:Infinity;if(!bowling()||state.contest.phase!=='play'||['flight','inPlay'].includes(state.phase)||!resultRevealed()||simulating)return;state.watchUntil=0;simulating=true;paused=false;renderUI();try{
   while(!paused&&bowling()&&state.contest.phase==='play'&&state.match.balls<stopAt&&(state.contest.rain?.count||0)===rainCount){for(let i=0;i<12&&state.contest.phase==='play'&&state.match.balls<stopAt&&(state.contest.rain?.count||0)===rainCount;i++){const r=Opposition.ball(state.contest);syncContest(r.contest);state.pending=r.ball;state.shot=r.shot;state.testCase=r.testCase;state.elapsed=r.ball.duration+(r.shot?.error||0)+700;state.phase=state.match.complete||state.contest.phase==='complete'?'finished':'result';state.resultAge=30000;state.celebrationAge=20000;state.botInput=null;state.live=null;}persist();renderUI();if(!paused&&bowling()&&state.contest.phase==='play'&&state.match.balls<stopAt)await new Promise(requestAnimationFrame);}
  }finally{simulating=false;lastFrame=performance.now();if(bowling()&&state.contest.phase==='play'){clearDelivery();state.phase='ready';}renderUI();persist();}}
 // R40: the pause screen opens on the top line of the scorecard: one row an innings, the one in progress largest.
 function renderTopLine(m){
  const box=$('menuSummary'),rows=career()?state.contest.innings:[m],last=rows.length-1;
  box.replaceChildren(...rows.map((i,n)=>{const row=document.createElement('div'),name=document.createElement('span'),score=document.createElement('b'),overs=document.createElement('small');
   row.className='top-line'+(n===last?' now':'');name.textContent=i.teamName||'Practice';score.textContent=i.runs+(i.wickets>=10&&i.complete?'':'/'+i.wickets)+(i.endReason==='declared'?'d':'');overs.textContent=Match.overs(i.balls)+' ov';row.append(name,score,overs);return row;}));
 }
 function rainDetail(c){
  const r=c.rain.last,m=Contest.current(c);
  if(c.phase==='complete')return c.result.detail;
  if(!r.lostOvers)return 'Spare time covers this delay. Full allocation retained.';
  if(c.format==='TEST')return r.lostOvers+' over'+(r.lostOvers===1?'':'s')+' of playing time lost.';
  if(c.innings.length===1)return c.phase==='interval'?'Innings closed. '+c.rain.chaseOvers+' overs for the chase.':m.maxOvers+' overs per side.';
  return 'Revised target '+m.target+' from '+m.maxOvers+' overs · DLS.';
 }
 function renderConditionsPanel(id){
  if(!career())return;
  const c=state.contest,m=state.match,clock=Contest.clock(c),place=venue().name+' · '+(isTest()?'Day '+clock.day+' · '+clock.time:'T20 · '+Match.overs(m.balls)+' overs');
  if(id==='pitchDialog'){$('pitchVenue').textContent=place;pitchInto('pitchSurface','pitchLines','pitchBall');return;}
  $('forecastVenue').textContent=place;
  $('forecastRows').replaceChildren(...forecastTiles());$('forecastDelay').hidden=!c.rain;
  $('forecastDelay').textContent=c.rain?'Last delay · '+c.rain.last.minutes+' min. '+rainDetail(c):'';
 }
 // R41: the pitch report and the forecast are also read before the toss, so each is written by one function.
 function pitchInto(surface,lines,ball){
  const r=Cricket.Conditions.report(state.match);$(surface).textContent=r.surface;
  $(lines).replaceChildren(...r.lines.map(value=>{const li=document.createElement('li');li.textContent=value;return li;}));
  $(ball).textContent=measureText(r.ball+'. '+r.sky);return r;
 }
 function forecastTiles(){
  const icons={Sunny:'☀',Overcast:'☁',Breezy:'≋',Damp:'☂'};
  return Cricket.Rain.forecast(state.contest).map(f=>{
   const tile=document.createElement('section'),when=document.createElement('b'),icon=document.createElement('span'),
    temp=document.createElement('strong'),name=document.createElement('span'),rain=document.createElement('small'),wind=document.createElement('small');
   tile.className='forecast-period';when.textContent=f.label;icon.className='forecast-icon';icon.setAttribute('aria-hidden','true');icon.textContent=icons[f.name]||'☁';
   temp.textContent=measureText(f.temp+'°C');name.textContent=f.name;rain.textContent='Rain '+f.rain+'%';wind.textContent=measureText(f.wind+' km/h wind');
   tile.append(when,icon,temp,name,rain,wind);return tile;
  });
 }
 function setupOptions(){const format=document.querySelector('input[name="matchFormat"]:checked').value,s=app.sessions[format],started=s&&(s.league.round>0||s.contest.innings.length>1||s.match.history.length>0||s.phase==='flight');$('testLengthRow').hidden=format!=='TEST';$('testDaysSelect').disabled=!!started;$('testDaysSelect').value=String(s?(s.league?.testDays||5):3);$('teamSelect').replaceChildren();for(const t of Squad.teams(format)){const o=document.createElement('option');o.value=t.id;o.textContent=t.name+(format==='T20'?' · '+t.nation:'');$('teamSelect').append(o);}if(s)$('teamSelect').value=s.league.playerId;$('teamSelect').disabled=!!started;$('startInningsBtn').textContent=started?'Resume '+(format==='TEST'?'Test':'T20')+' season':'Play '+(format==='TEST'?'Test':'T20')+' season';$('setupNote').textContent=started?'Season '+s.league.year+' · '+Math.min(6,s.league.round+1)+' of 6 fixtures. Each format saves separately.':format==='TEST'?'Two innings per side. Match length applies to this season.':'20 overs per side. Bat and bowl every over, or simulate your bowling innings.';}
 function startSeason(){hideCeremony();const format=document.querySelector('input[name="matchFormat"]:checked').value,team=$('teamSelect').value;const testDays=Number($('testDaysSelect').value)===3?3:5;
  let s=app.sessions[format];if(!s||s.league.playerId!==team||format==='TEST'&&!$('testDaysSelect').disabled&&(s.league.testDays||5)!==testDays)s=app.sessions[format]=session(format,team,testDays);app.active=format;state=s;gesture=null;aimPreview=null;closeDialogs();persist();renderUI();if(app.tutorialSeen===false)openDemo('toss');else maybeToss();}
 function recordMatch(){if(career()&&state.contest.phase==='complete'&&!state.recorded){state.league=Season.record(state.league,state.contest);state.recorded=true;persist();}}
 function renderLeague(){if(!career())return;recordMatch();const s=state.league;$('leagueSubtitle').textContent=(s.format==='TEST'?'Test championship':'T20 league')+' · Season '+s.year;$('leagueResult').textContent=state.contest.result?.detail||'Fixture '+(s.round+1)+' of 6 · '+state.contest.teams.map(t=>t.name).join(' v ');$('leagueTables').replaceChildren();
  for(let d=0;d<2;d++){const label=document.createElement('h3');label.textContent='Division '+(d+1);const table=document.createElement('table'),head=table.createTHead().insertRow();for(const title of ['Team','P','W',s.format==='TEST'?'D/T':'T/NR','L','Pts']){const th=document.createElement('th');th.textContent=title;head.append(th);}for(const r of Season.table(s,d)){const tr=table.insertRow();if(r.id===s.playerId)tr.className='your-team';for(const val of [r.name,r.played,r.won,r.drawn+r.tied+r.noResult,r.lost,r.points]){const td=tr.insertCell();td.textContent=val;}}$('leagueTables').append(label,table);}
  $('fixtureList').replaceChildren();for(const f of s.fixtures.filter(f=>f.home===s.playerId||f.away===s.playerId)){const p=document.createElement('p');p.textContent=(f.round+1)+'. '+Season.team(s,f.home).name+' v '+Season.team(s,f.away).name;const small=document.createElement('small');small.textContent=f.result?.result.detail||'To play';p.append(small);$('fixtureList').append(p);}
  $('leagueShopBtn').hidden=!shopAvailable();$('leagueShopBtn').textContent='Stadium & kit shop · '+app.wallet.coins+' coins';$('trophyReplayBtn').hidden=!leagueTitle();$('leagueMovement').textContent=s.complete?Season.team(s,s.movement.champion).name+' are champions. '+Season.team(s,s.movement.promoted).name+' promoted; '+Season.team(s,s.movement.relegated).name+' relegated.':'Six fixtures per team. First in Division 2 goes up; last in Division 1 goes down.';$('leagueRules').textContent=s.format==='TEST'?'Win 12 · tie 6 · draw 4. Equal points: wins, then aggregate scoring rate.':'Win 2 · tie or no result 1. Equal points go to wins, then net run rate.';$('nextFixtureBtn').textContent=!state.recorded?'Return to match':s.complete?'Start season '+(s.year+1):'Play next fixture';
 }
 function nextFixture(){if(career()&&state.contest.phase==='complete'&&(state.resultSeenKey!==matchShowKey()||leagueTitle()&&state.leagueSeenKey!==leagueShowKey())){closeDialogs();maybeCeremony();return;}if(!state.recorded){closeDialogs();return;}if(state.league.complete)state.league=Season.next(state.league);syncContest(Season.begin(state.league));state.recorded=false;state.needsToss=true;delete state.toss30;clearDelivery();closeDialogs();persist();maybeToss();}
 function matchMessage(m){if(!career())return'Practice';const c=state.contest;if(c.phase==='complete'&&resultRevealed())return'Match complete';if(m.target!==null)return Math.max(0,m.target-m.runs)+' needed'+(isTest()?'':' · '+Math.max(0,m.maxOvers*6-m.balls)+' balls'+(Cricket.Rain.adjusted(c)?' · DLS':'' ));if(!isTest()&&m.maxOvers<20)return m.maxOvers+' overs per side · rain';if(isTest()&&c.innings.length>1){const totals=Contest.totals(c),lead=totals[m.side]-state.match.runs+m.runs-totals[1-m.side];return lead>=0?'Lead '+lead:'Trail '+Math.abs(lead);}return isTest()?(m.number===2?'2nd innings':'1st innings'):'T20';}
 // R39: the arrow shows the wind as the main picture sees it, so up is away from the camera. In the field the
 // camera looks back down the pitch, and the arrow and the radar turn round with it; cloud shadows and drizzle
 // are drawn in the same frame, so all four agree in both views.
 function renderWind(w){$('windIndicator').hidden=!w;if(!w)return;const wind=Weather.wind(w);$('windArrow').style.transform='rotate('+(wind.angle+(bowling()?180:0))+'deg)';$('windValue').textContent=speedValue(wind.speed);$('windUnit').textContent=speedUnit();const L=lighting(),sky=w.name+(L.night>.5?' · floodlit':L.dusk>.5?' · dusk':L.gold>.5&&w.cloud<.6?' · low sun':'');if($('skyTag').textContent!==sky)$('skyTag').textContent=sky;$('windIndicator').setAttribute('aria-label',sky+'. Wind approximately '+speedText(wind.speed)+'. The arrow matches the picture and the field radar; up is away from you, down the pitch.');const radar='Field positions. Bowler at the '+(bowling()?'bottom':'top')+'.';if(radar!==radarLabel){radarLabel=radar;$('radarCanvas').setAttribute('aria-label',radar);}}
 let radarLabel='';

 function deliveryReleased(){return !!state.pending&&state.phase!=='ready'&&(resultPhase()||state.elapsed>=0)&&(!state.pending.manualBowling||state.pending.manualBowling.releaseAge!==null);}
 function renderUI(){if(wicketFilm&&!currentFilm()){wicketFilm=null;$('wicketFilm').hidden=true;$('fieldArena').dataset.film='false';}document.documentElement.dataset.format=isTest()?'TEST':'T20';document.documentElement.dataset.view=viewSetting;$('game').dataset.brief=String(!!state.fieldBrief);$('game').dataset.live=String(['flight','inPlay'].includes(state.phase));const res=lastResult(),isResult=resultPhase(),waiting=isResult&&!resultRevealed(),actual=state.match,m=waiting&&state.phase!=='inPlay'?{...actual,runs:actual.runs-res.runs,wickets:actual.wickets-(res.wicket?1:0),balls:actual.balls-(Rules.legal(res)?1:0),striker:res.batter,batters:actual.batters.map((b,i)=>i===res.batter?{...b,runs:b.runs-Rules.batterRuns(res),balls:b.balls-(res.ballsFaced??(res.wide?0:1))}:b),history:actual.history.slice(0,-1)}:actual,o=activeOver(),bi=activeBowler(),b=activeType(),owner=activeOwner(),c=state.contest;
  $('runs').textContent=m.runs;$('wickets').textContent='/ '+m.wickets;$('overs').textContent=Match.overs(m.balls);$('oversLimit').textContent=isTest()?'ov':'/ '+m.maxOvers+' ov';$('gameLabel').textContent=m.teamName||'Practice';$('gameLabel').title=bowling()?'Your team is bowling':'You are batting';$('batterName').textContent=m.batters[m.striker].name+(career()?' · '+(Hand.of(m.batters[m.striker])==='left'?'LHB':'RHB'):'');$('batterName').title=$('batterName').textContent;$('batterStats').textContent=m.batters[m.striker].runs+' ('+m.batters[m.striker].balls+')';$('matchLine').textContent=matchMessage(m);$('dayLine').hidden=!isTest();if(isTest()){const k=Contest.clock(c);$('dayLine').textContent=['Day '+k.day,k.session,Cricket.TestRhythm.description(state.pending)||Cricket.Story.label(state.pending?.conditions)].filter(Boolean).join(' · ');}
  const weather=career()?(state.pending?.weather||Weather.at(m)):null;renderBrief();renderWind(weather);renderStrip(m,waiting&&state.phase!=='inPlay'?res.nonStriker:m.nonStriker);
  $('bowlerStyle').textContent=(state.pending?.bowlerProfile?Players.bowlingStyle(state.pending.bowlerProfile):owner.style||b.style)+(deliveryReleased()?' · '+speedText(state.pending.speed):career()?' · '+endName():'');$('bowlerName').textContent=owner.name;$('feedbackTitle').className='feedback-title'+(!waiting&&isResult&&(!c||c.phase==='play')&&res?.wicket?' result-wicket':!waiting&&isResult&&res?.runs>=4?' result-boundary':'');
  if(waiting){$('feedbackTitle').textContent=res.edge?res.edgeType:res.padEvidence?'Off the '+(res.padEvidence.impact?.part||'pad'):res.contact&&(state.shot?.mode==='defend'||/defence/i.test(res.shot))?'Blocked':res.contactGrade==='MISTIMED'?'Mistimed':res.play?.kind==='through'?'Through to the keeper':res.contactGrade==='MIDDLED'?'Middled':res.loft?'In the air':'Ball in play';$('feedbackDetail').textContent=res.edge?'Watch the edge and the catching field.':res.loft?'Watch the flight and the fielder’s hands.':'Watch the gap and the chase.';}
  else if(c&&c.phase!=='play'){$('feedbackTitle').textContent=c.phase==='complete'?'Match complete':c.phase==='followOn'?'Follow-on available':'Innings complete';$('feedbackDetail').textContent=c.phase==='complete'?c.result.detail+(state.reward?' · +'+state.reward+' coins':''):c.phase==='followOn'?'Your lead qualifies for the follow-on. Choose who bats next.':m.teamName+' '+m.runs+'/'+m.wickets+' · '+m.endReason;}
  else if(isResult&&res){$('feedbackTitle').textContent=res.title;$('feedbackDetail').textContent=(bowling()?m.batters[res.batter].name+' · ':res.timing+' · ')+res.detail+' · '+(state.pending?.variation||'');}
  else if(state.phase==='flight'){$('feedbackTitle').textContent=bowling()?'Your bowler is on':'Watch the release';$('feedbackDetail').textContent=bowling()?owner.name+' to '+m.batters[m.striker].name:'';}
  else{$('feedbackTitle').textContent=bowling()?'Set the field':'Take your guard';$('feedbackDetail').textContent=bowling()?'Watch an over, or simulate the opposition innings.':'Start the over when ready.';}
  if(isResult&&res&&(!c||c.phase==='play'||waiting)){$('feedbackDetail').textContent=Cricket.Commentary.line(res,state.shot,waiting,String(m.balls)+':'+(state.pending?.seed||m.seed),state.pending);}
  const timed=!!state.shot&&!bowling()&&(isResult||state.phase==='flight');if(timed){const ms=Math.round(state.shot.error);$('quality').textContent=Math.abs(ms)+' ms '+(ms===0?'on time':ms<0?'early':'late');$('quality').hidden=false;}
  const progress=c&&c.phase!=='play';$('actionCover').hidden=['flight','inPlay'].includes(state.phase)||simulating||autoBat();$('bowlBtn').disabled=waiting;if(!timed){$('quality').hidden=state.phase!=='flight';$('quality').textContent=b.short;}$('bowlBtn').textContent=progress?(c.phase==='complete'?'League':c.phase==='followOn'?'Decide':'Next innings'):!career()&&m.complete?'Scorecard':bowling()?'Watch over':career()?(m.balls%6?'Resume over':m.balls?'Start next over':'Start over'):'Bowl';$('padLabel').textContent='';renderTools();renderCelebration();
  $('bowlingPanel').hidden=!bowling();pad.hidden=state.fieldBrief||bowling()||!!ceremony||!!c&&c.phase!=='play'&&!waiting||!career()&&m.complete||state.phase==='inPlay'&&!!res?.play?.running;renderRunning();$('watchOverBtn').disabled=['flight','inPlay'].includes(state.phase)||!!progress||waiting||simulating;$('simInningsBtn').disabled=$('watchOverBtn').disabled;$('pauseSimBtn').hidden=!simulating;$('bowlingCaption').textContent=simulating?'Simulating · '+Match.overs(m.balls)+' overs':m.bowlingName+' bowling';$('bowlingCommentary').textContent=isResult&&res&&!waiting?m.batters[res.batter].name+': '+Cricket.Commentary.line(res,state.shot,false,String(m.balls),state.pending):owner.name+' · '+(owner.style||b.style);$('leagueBtn').hidden=!career();$('playersBtn').hidden=!career();if(isResult&&!waiting&&res?.celebrations?.some(e=>e.value))$('feedbackDetail').textContent+=' · '+res.celebrations.filter(e=>e.value).map(e=>e.label).join(' · ');
  $('ballHistory').replaceChildren();const rows=m.history.filter(h=>h.over===o);for(const h of rows){const chip=document.createElement('span');chip.className='ballchip'+(h.wicket?' wicket':Object.values(Rules.extras(h)).some(Boolean)?' extra':h.boundary||h.runs>=4?' boundary':'');chip.textContent=Rules.chip(h);chip.title=h.title;$('ballHistory').append(chip);}for(let n=rows.filter(Rules.legal).length;n<6;n++){const chip=document.createElement('span');chip.className='ballchip empty';chip.textContent='·';$('ballHistory').append(chip);}const sum=document.createElement('span');sum.className='over-summary';sum.textContent=rows.reduce((n,h)=>n+h.runs,0)+' this over';$('ballHistory').append(sum);renderTimingOffer();renderBowling();renderCatch();
 }
 // R38 broadcast strip: both batters and the bowler's figures on one line under the picture. It reads the same
 // delayed innings as the header, so a result is never given away before the replay shows it.
 const stripName=name=>{const parts=String(name||'').trim().split(/\s+/);return parts.length>1?parts.slice(1).join(' '):parts[0]||'';};
 function bowlerFigures(m,index){let balls=0,runs=0,wickets=0;for(const h of m.history){if(h.delivery?.bowler!==index)continue;runs+=h.bowlerRuns??h.runs;if(Rules.legal(h))balls++;if(h.wicket&&h.dismissalKind!=='runOut')wickets++;}return{balls,runs,wickets};}
 function renderStrip(m,partner){const live=career()&&!ceremony&&state.contest.phase==='play';$('game').dataset.strip=!career()?'none':live?'live':'idle';if(!live)return;
  const a=m.batters[m.striker],b=m.batters[partner],f=bowlerFigures(m,activeBowler()),overs=Match.overs(f.balls);
  for(const [id,value]of [['stripStrikerName',stripName(a.name)],['stripStrikerScore',a.runs+' ('+a.balls+')'],['stripPartnerName',b?stripName(b.name):''],['stripPartnerScore',b?b.runs+' ('+b.balls+')':''],['stripBowlerName',stripName(activeOwner().name)],['stripFigures',f.wickets+'-'+f.runs+' ('+overs+')']])if($(id).textContent!==value)$(id).textContent=value;
  $('stripFigures').setAttribute('aria-label',f.wickets+(f.wickets===1?' wicket':' wickets')+' for '+f.runs+' from '+overs+' overs');
 }
 function renamePlayer(m,index,value,bowlingName=false){const name=value.trim().slice(0,32);if(!name)return;if(!career()){(bowlingName?m.bowlers:m.batters)[index].name=name;return;}const teamId=bowlingName?state.contest.teams[1-m.side].id:m.teamId,team=Season.team(state.league,teamId),player=bowlingName?m.bowlers[index].player:index;
  for(const t of [team,...state.contest.teams.filter(t=>t.id===teamId)]){t.xi[player].hand=Hand.of(t.xi[player]);t.xi[player].name=name;for(const b of t.attack)if(b.player===player)b.name=name;}
  for(const inn of state.contest.innings){if(inn.teamId===teamId){inn.batters[player].attributes.hand=Hand.of(inn.batters[player]);inn.batters[player].name=name;}else for(const b of inn.bowlers)if(b.player===player)b.name=name;for(const h of inn.history.filter(h=>h.wicket))inn.batters[h.dismissedBatter??h.batter].dismissal=Rules.dismissal(h,inn.bowlers[h.delivery.bowler]);}
 }
 function renderProfiles(reset=false){
  if(!career())return;const format=state.match.format,teams=state.contest.teams;
  const side=reset?state.match.side:Number($('profileTeam').value)||0,index=reset?state.match.striker:Number($('profilePlayer').value)||0,team=teams[side];
  $('profileTeam').replaceChildren();teams.forEach((t,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=t.name;$('profileTeam').append(o);});$('profileTeam').value=String(side);
  $('profilePlayer').replaceChildren();team.xi.forEach((p,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=p.name;$('profilePlayer').append(o);});$('profilePlayer').value=String(index);
  const player=team.xi[index],key=Players.identity(format,team.id,index,player.playerId),p=Players.batting(key,format),bowler=Players.data[key]?.bowling,summary=Players.summary(p);
  $('profileEditName').value=player.name;$('profileEditHand').value=Hand.of(player);$('profileEditHand').disabled=['flight','inPlay'].includes(state.phase);$('profileEditStatus').textContent='';$('profileName').textContent=player.name;$('profileRole').textContent=(format==='TEST'?'Test':'T20')+' · '+(Hand.of(player)==='left'?'Left-handed':'Right-handed')+' · '+p.style;
  $('profileStrengths').textContent='Strongest: '+summary.strengths.join(' · ');$('profileWeaknesses').textContent='Lower ratings: '+summary.weaknesses.join(' · ');
  const stat=(parent,label,value)=>{const item=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=String(value);item.append(dt,dd);parent.append(item);};
  $('profileBatting').replaceChildren();for(const [key,label]of Object.entries(Players.labels))stat($('profileBatting'),label,p[key]);
  $('profileBowlingSection').hidden=!bowler;$('profileBowling').replaceChildren();if(bowler){$('profileBowlingStyle').textContent=Players.bowlingStyle(bowler)+' · '+bowler.speed.map(speedValue).join('–')+' '+speedUnit()+' stock pace'+(team.attack.some(b=>b.player===index)?'':' · Outside this match’s five-bowler attack');for(const [label,value]of [['Control',bowler.control],['Movement',bowler.movement],['Bounce',bowler.bounce],['Variations',bowler.variation],['Yorkers',bowler.yorker],['Format skill',format==='TEST'?bowler.test:bowler.t20]])stat($('profileBowling'),label,value);}
  $('profileApplies').textContent=state.pending&&state.pending.scoringVersion<19?'Player abilities apply from the next newly prepared ball. Your saved ball keeps its original settings.':'Your player’s strengths affect timing forgiveness and shot power. The delivery, shot choice and field still matter.';
 }
 function saveProfile(){
  if(!paused||!career())return;const side=Number($('profileTeam').value),index=Number($('profilePlayer').value),team=state.contest.teams[side],name=$('profileEditName').value.trim().slice(0,32),hand=$('profileEditHand').value;
  if(!team?.xi[index]||!name)return;
  renamePlayer({teamId:team.id},index,name);
  if(!['flight','inPlay'].includes(state.phase)&&['left','right'].includes(hand)){for(const t of [Season.team(state.league,team.id),...state.contest.teams.filter(t=>t.id===team.id)])t.xi[index].hand=hand;for(const inn of state.contest.innings.filter(n=>n.teamId===team.id))inn.batters[index].attributes.hand=hand;}
  persist();renderUI();renderProfiles();$('profileEditStatus').textContent='Player updated. Handedness changes apply to the next delivery.';
 }
 function renderScore(){const innings=career()?state.contest.innings:[state.match];if(scoreIndex<0||scoreIndex>=innings.length)scoreIndex=innings.length-1;const m=innings[scoreIndex];$('scoreTitle').textContent=career()?'Match scorecard':'Saved practice';$('scoreInnings').replaceChildren();innings.forEach((inn,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(inn.teamName||'Batting')+' · '+(inn.number===2?'2nd':'1st')+' innings · '+inn.runs+'/'+inn.wickets;$('scoreInnings').append(o);});$('scoreInnings').value=scoreIndex;$('scoreSubtitle').textContent=m.complete?'INNINGS CLOSED · '+(m.endReason||'complete'):m.format==='TEST'?'TEST · IN PROGRESS':'T20 · IN PROGRESS';$('scoreHero').replaceChildren(document.createTextNode(m.runs+' / '+m.wickets+' '));const small=document.createElement('small');small.textContent=Match.overs(m.balls)+' overs';$('scoreHero').append(small);$('scoreStats').innerHTML='<span>Run rate <b>'+(m.balls?m.runs/(m.balls/6):0).toFixed(2)+'</b></span><span>Boundaries <b>'+m.batters.reduce((n,b)=>n+b.fours+b.sixes,0)+'</b></span>';
  $('battingTable').replaceChildren();m.batters.forEach((b,i)=>{const tr=document.createElement('tr'),name=document.createElement('td'),label=document.createElement('span'),status=document.createElement('small');label.textContent=b.name;status.textContent=b.dismissal||(i<m.nextBatter?(i===m.striker&&!m.complete?'On strike':'Not out'):'Did not bat');name.append(label,status);tr.append(name);for(const key of ['runs','balls','fours','sixes']){const td=document.createElement('td');td.textContent=b[key];tr.append(td);}$('battingTable').append(tr);});const extras=m.extrasDetail||{wides:m.extras,noBalls:0,byes:0,legByes:0};$('extrasLine').textContent='Extras '+m.extras+' · Wd '+extras.wides+' · Nb '+extras.noBalls+' · B '+extras.byes+' · Lb '+extras.legByes;
  $('bowlingTable').replaceChildren();m.bowlers.forEach(b=>{const tr=document.createElement('tr'),name=document.createElement('td');name.textContent=b.name;tr.append(name);for(const val of [Match.overs(b.balls),b.runs,b.wickets]){const td=document.createElement('td');td.textContent=val;tr.append(td);}$('bowlingTable').append(tr);});
  $('overRecap').replaceChildren();for(let o=0;o<=Math.floor(m.balls/6);o++){const rows=m.history.filter(h=>h.over===o);if(!rows.length)continue;const p=document.createElement('p');p.textContent='Over '+(o+1)+' · '+rows.map(h=>Rules.chip(h)).join('  ')+' · '+rows.reduce((n,h)=>n+h.runs,0)+' runs';$('overRecap').append(p);}$('scoreContinueBtn').textContent='Back to the match';
 }
 // Perspective camera sits 4.4 m behind the striker, close to shoulder height.
 // World units keep pitch, ball and body proportions consistent as they approach.
 function battingCamera(){if(bowling())return bowlingCamera();return Cricket.View.forBatter(guideBall().battingHand||Hand.of(state.match.batters[state.match.striker]),viewSetting==='full',fieldSize.w,fieldSize.h);}
 let camera=Cricket.View.batting;
 // Keep the pitch direction fixed when following a shot. The previous camera
 // orbited towards every hit, including 180-degree turns for cuts and edges.
 function fieldCamera(play){
  const base=battingCamera(),dx=base.x-base.tx,dz=base.z-base.tz,length=Math.hypot(dx,dz),points=[{x:0,z:Rules.wickets[0],h:1.8},{x:0,z:Rules.wickets[1],h:1.8}];
  for(let i=0;i<=16;i++){const at=Cricket.Fielding.freeBall(play,play.event.time*i/16);points.push({...at,h:at.h+.5});}
  if(play.throw)for(let i=0;i<=8;i++){const at=Cricket.TeamField.ballAt(play,lerp(play.throw.release,play.throw.breakTime,i/8));points.push({...at,h:at.h+.5});}
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z),tx=(Math.min(...xs)+Math.max(...xs))/2,tz=(Math.min(...zs)+Math.max(...zs))/2,ty=Math.max(...points.map(p=>p.h))*.35;
  // R41: the lifted camera backs away until the play fits, which on a narrow screen can put it behind the stands. That is
  // a broadcast position and is kept while it sees the whole play. When a stand would hide part of it, as the Media Centre
  // at Lord's hid the rope beneath it, the camera stops four metres inside the rope and goes on rising instead: the picture
  // steepens and nothing stands in front of it.
  const fit=limit=>{let distance=10,target;for(let n=0;n<45;n++){const back=Math.min(distance,limit);target={x:tx+dx/length*back,y:ty+distance*.55,z:tz+dz/length*back,tx,ty,tz};if(points.every(p=>{const q=Cricket.View.project(p.x,p.z,p.h,target,fieldSize.w,fieldSize.h);return q.depth>.6&&q.x>fieldSize.w*.08&&q.x<fieldSize.w*.92&&q.y>fieldSize.h*.14&&q.y<fieldSize.h*.90;}))break;distance*=1.12;}return target;};
  const far=fit(Infinity);if(!standsHide(far,points))return far;
  return fit(Math.max(12,Cricket.Ground.ropeDistance(state.pending||{scoringVersion:23},{x:tx,z:tz},dx/length,dz/length)-4)||12);
 }
 // The height of the stands in each direction, read once from the ground's own model, and whether any of them lies between a
 // camera and something it has to show.
 const standHeights=new WeakMap();
 function standHeight(model,x,z){
  if(!standHeights.has(model)){const h=new Float32Array(48);for(const f of model.faces)for(const p of f.points){const r=Math.hypot(p.x,p.z);if(r>70&&r<97){const i=Math.floor((Math.atan2(p.x,p.z)/(2*Math.PI)+1)*48)%48;h[i]=Math.max(h[i],p.h);}}standHeights.set(model,h);}
  const h=standHeights.get(model),i=Math.floor((Math.atan2(x,z)/(2*Math.PI)+1)*48)%48;return Math.max(h[i],h[(i+1)%48],h[(i+47)%48]);
 }
 function standsHide(view,points){
  const model=groundModel(activeEnd());
  // Only what is on the field is tested: a six that lands in the seats is in front of them.
  return points.some(p=>{if(Math.hypot(p.x,p.z)>70.5)return false;for(let k=0;k<=80;k++){const s=k/80,x=lerp(view.x,p.x,s),z=lerp(view.z,p.z,s),r=Math.hypot(x,z);if(r>70.5&&r<97&&lerp(view.y,p.h??0,s)<standHeight(model,x,z)+1)return true;}return false;});
 }
 let cameraFade=null;
 // R39: the main view is kept for as long as the ball is in it. The ball is sampled until it is fielded, and
 // along the return throw; the camera lifts only if a sample leaves the frame. However far the ball runs, it is
 // followed from the main view while it is in frame (the owner's decision, 17 November 2026). The test is made
 // when the ball is struck and again if a run or a chosen return changes the play; once lifted, it stays lifted.
 const STROKE_HOLD=550,cameraHold={ball:null,play:null,lift:false};
 // R40: the computer's stroke is in hand before it is played, so its downswing is drawn. The result is unchanged: it is
 // resolved from the same stroke at the same moment as before.
 const BOT_STROKE_LEAD=420;
 // What the stroke in hand will do is known before the ball arrives (the engine is seeded and pure), so the bat is drawn
 // where it goes: a stroke that will miss is not put on the ball's line, and one played too soon has gone through.
 const strokeSight={ball:null,shot:null,value:null};
 function strokePreview(){
  const b=state.pending,s=state.shot;if(!b||!s||!(b.scoringVersion>=40)||!Number.isFinite(b.duration))return null;
  if(resultPhase()){const r=lastResult();return r?{contact:!!r.contact}:null;}
  if(strokeSight.ball!==b||strokeSight.shot!==s){let r=null;try{r=Shot.resolve(b,s,state.match.batters[state.match.striker],activeField(),state.match.rngState);}catch{}strokeSight.ball=b;strokeSight.shot=s;strokeSight.value=r?{contact:!!r.contact}:null;}
  return strokeSight.value;
 }
 // In the right-hander's frame: a ball going away beats the outside edge, one coming in or on the stumps goes between bat and pad.
 function strokeMiss(b){const sign=Hand.sign(b),at=Delivery.at(b,1),before=Delivery.at(b,.86),move=(at.x-before.x)*sign,line=at.x*sign;return{x:(move<-.012||move<=.012&&line<.10?1:-1)*.135,h:b.lengthName==='yorker'?.10:0};}
 function staysInView(play,view){
  if(!play?.event)return false;const w=fieldSize.w,h=fieldSize.h,points=[];
  for(let i=0;i<=16;i++)points.push(Cricket.Fielding.freeBall(play,play.event.time*i/16));
  if(play.throw)for(let i=0;i<=8;i++)points.push(Cricket.TeamField.ballAt(play,lerp(play.throw.release,play.throw.breakTime,i/8)));
  return points.every(p=>{const q=Cricket.View.project(p.x,p.z,p.h,view,w,h);return q.depth>1.2&&q.x>w*.05&&q.x<w*.95&&q.y>h*.10&&q.y<h*.93;});
 }
 function cameraLifts(play){const c=cameraHold;if(c.ball!==state.pending){c.ball=state.pending;c.play=null;c.lift=false;}if(c.play!==play){c.play=play;if(!c.lift)c.lift=!staysInView(play,battingCamera());}return c.lift;}
 // Fit the subjects at a fixed angle. Pulling straight back adds the same
 // depth to every point, so each projected screen edge gives an exact distance.
 function cameraForSubjects(points,focus,side,rise,minimum){
  const flat=Math.hypot(side.x,side.z),length=Math.hypot(1,rise),dx=side.x/flat,dz=side.z/flat;
  const fx=-dx/length,fy=-rise/length,fz=-dz/length,rx=-dz,rz=dx,ux=rz*fy,uy=1/length,uz=-rx*fy;
  const ratio=fieldSize.h*.98/fieldSize.w;let distance=minimum;
  for(const p of points){
   const x=p.x-focus.x,z=p.z-focus.z,y=(p.h??0)-focus.h,along=x*fx+y*fy+z*fz;
   const across=x*rx+z*rz,up=x*ux+y*uy+z*uz;
   distance=Math.max(distance,1-along,ratio*Math.abs(across)/(across<0?.42:.38)-along,.98*Math.abs(up)/(up<0?.41:.31)-along);
  }
  return {x:focus.x-fx*distance,y:focus.h-fy*distance,z:focus.z-fz*distance,tx:focus.x,ty:focus.h,tz:focus.z};
 }
 function centreOf(points){
  const bounds=key=>{const values=points.map(p=>p[key]??0);return(Math.min(...values)+Math.max(...values))/2;};
  return {x:bounds('x'),z:bounds('z'),h:bounds('h')};
 }
 function cameraContains(view,points){return points.every(p=>{const q=Cricket.View.project(p.x,p.z,p.h??0,view,fieldSize.w,fieldSize.h);return q.depth>.6&&q.x>=fieldSize.w*.055&&q.x<=fieldSize.w*.95&&q.y>=fieldSize.h*.075&&q.y<=fieldSize.h*.91;});}
 // R40: a ball that gets past the keeper, off the bat or not, is followed. The main view is kept while the ball is in it
 // (R39). Once it has left, the picture cuts to a low camera on the pitch side of the ball, looking the way the ball is
 // running, so the chase, the rope and the stand beyond it are in shot.
 const behindKeeper=play=>{const k=play?.keeper,e=play?.event;return !!k&&!!e&&e.z<k.z-2&&!(e.id==='keeper'&&e.type==='take');};
 const chase={play:null,on:false};
 function chasing(play,ball){
  if(chase.play!==play){chase.play=play;chase.on=false;}
  if(!chase.on){const q=Cricket.View.project(ball.x,ball.z,ball.h,battingCamera(),fieldSize.w,fieldSize.h);chase.on=!(q.depth>1.2&&q.depth<40&&q.x>fieldSize.w*.05&&q.x<fieldSize.w*.95&&q.y>fieldSize.h*.10&&q.y<fieldSize.h*.93);}
  return chase.on;
 }
 const viewTurned=(a,b)=>{const ax=a.tx-a.x,az=a.tz-a.z,bx=b.tx-b.x,bz=b.tz-b.z;return(ax*bx+az*bz)/(Math.hypot(ax,az)*Math.hypot(bx,bz)||1)<.6;};
 // R41, the owner's notes of 10 December 2026. The view that follows a ball to the rope is kept for a chase and nothing
 // else: a fielder close enough behind a ball that reaches the rope, or one who has run to cut off or catch a ball that
 // would have got there. Every other ball keeps the usual views, a ball past the keeper included. With the player's side
 // in the field a run-out chance has its own sequence: the picture takes a second to move round behind the fielder, the
 // end is chosen from there, and the camera then goes in with the throw. Batting, no return is followed.
 const CHASE_CLOSE=1.6,CHASE_RUN=6,CHASE_LEAD=3.4,chases=new WeakMap();
 function boundaryChase(play){
  const e=play?.event;if(!e)return null;if(chases.has(play))return chases.get(play);
  const ball=state.pending||{scoringVersion:23};let found=null;
  if(['four','six'].includes(e.type)){if(e.chaser&&e.chaser.arrival-e.time<=CHASE_CLOSE)found={id:e.chaser.id,until:e.time+1};}
  else if(['pickup','catch'].includes(e.type)&&e.id!=='keeper'&&e.id!=='bowler'){
   const start=(play.starts||[]).find(f=>f.id===e.id),ran=start?Math.hypot(e.x-start.x,e.z-start.z):0,last=Math.max(e.time,play.stopTime??e.time);let bound=false;
   for(let i=0;i<=24&&!bound;i++)bound=Cricket.Ground.outside(ball,Cricket.Fielding.freeBall(play,lerp(e.time,last,i/24)));
   if(bound&&ran>=CHASE_RUN)found={id:e.id,until:e.time+.7};
  }
  chases.set(play,found);return found;
 }
 function followSubjects(play,time,frame){
  const choice=play.returnChoice;
  if(bowling()&&choice&&play.throw&&play.running){
   const end=choice.end;
   if(end!==undefined&&time>=choice.time){
    // The picture goes in with the throw: from behind the ball, down the line it travels, looking at the stumps it is aimed
    // at. The ball stays in front of the lens and the stumps grow as it closes on them, with the batter running to that end
    // in shot. From the thrower's side the fielder at the stumps stands beyond them and hides nothing.
    const wicket={x:0,z:Rules.wickets[end],h:.72},ball=frame.ball,points=[ball,wicket,{...wicket,h:0},{x:0,z:Rules.crease[end],h:0}];
    const legs=play.running.legs,leg=legs.findIndex(l=>time<l.end),heading=leg<0?-1:end===1?leg%2:1-leg%2;
    (frame.runners||[]).forEach((r,i)=>{if(heading<0?Math.abs(r.z-wicket.z)<3.5:i===heading)points.push(r.tip,{x:r.x,z:r.z,h:1.9});});
    const route=play.throw;
    if(reducedMotion){
     points.length=0;points.push(wicket,{...wicket,h:0});
     for(const z of Rules.crease)points.push({x:-1.55,z,h:0},{x:.65,z,h:1.9});
     points.push(play.event,route.from,{x:(route.from.x+route.error)/2,z:(route.from.z+wicket.z)/2,h:(route.from.h+.68)/2+9.81*route.flight**2/8});
    }
    if(reducedMotion)return {mode:'throw'+end,points,target:cameraForSubjects(points,centreOf(points),{x:.87,z:end?.49:-.49},.37,7.5)};
    const lx=route.from.x-wicket.x,lz=route.from.z-wicket.z,far=Math.hypot(lx,lz)||1;
    points.push({x:ball.x+lx/far*4,z:ball.z+lz/far*4,h:ball.h});
    return {mode:'throw'+end,points,target:cameraForSubjects(points,{x:wicket.x,z:wicket.z,h:clamp(.7+.45*(ball.h-.7),.7,3)},{x:lx/far,z:lz/far},.2,5.4)};
   }
   if(end===undefined&&(returnChanceAhead()||returnChoiceWaiting())){
    // The fielder's view: from beyond him, on the line from the middle of the pitch, high enough to see both wickets over
    // his shoulder and far enough apart to tap. The choice is made from here.
    const e=play.event,mid=(Rules.wickets[0]+Rules.wickets[1])/2,dx=e.x,dz=e.z-mid,far=Math.hypot(dx,dz)||1,fielder=frame.fielders.find(f=>f.id===e.id),
     points=[{x:e.x,z:e.z,h:0},{x:e.x,z:e.z,h:1.9},frame.ball];
    if(fielder)points.push({x:fielder.x,z:fielder.z,h:1.9});
    for(const z of Rules.wickets)points.push({x:0,z,h:.72},{x:0,z,h:0});
    for(const z of Rules.crease)points.push({x:-1.55,z,h:0},{x:.65,z,h:1.9});
    (frame.runners||[]).forEach(r=>points.push({x:r.x,z:r.z,h:1.9}));
    const focus=centreOf(points);focus.h=Math.max(.55,focus.h*.5);
    return {mode:'gather',points,target:cameraForSubjects(points,focus,{x:dx/far,z:dz/far},reducedMotion?.37:.34,9)};
   }
  }
  const chased=boundaryChase(play);
  if(!chased||time>chased.until||reducedMotion&&!behindKeeper(play)||!(chasing(play,frame.ball)||time>=Math.max(.8,play.event.time-CHASE_LEAD)))return null;
  const keeper=play.keeper,e=play.event,endTime=e.time,t=Math.min(time,endTime),points=[];
  if(reducedMotion){for(let i=0;i<=16;i++)points.push(Cricket.Fielding.freeBall(play,endTime*i/16));points.push({x:keeper.x,z:keeper.z,h:2});}
  else{
   // Everything the picture has to hold comes into it gradually. A fielder, or the place where the chase ends, used to be
   // added to the frame in one step, and the lens followed every hop of a bouncing ball: that was the judder. Each is now
   // a point that slides out from the ball as it starts to matter, and a hop of less than 1.2 m is not followed at all.
   const smooth=Cricket.BatterRig.smooth,low=p=>({...p,h:Math.max(0,(p.h||0)-1.2)}),ball=low(Cricket.Fielding.ballAt(play,t)),
    toward=(p,k)=>({x:lerp(ball.x,p.x,k),z:lerp(ball.z,p.z,k),h:lerp(ball.h,p.h,k)});
   for(const delta of [-.15,0,.38])points.push(low(Cricket.Fielding.ballAt(play,clamp(t+delta,0,endTime))));
   const chaser=frame.fielders.find(f=>f.id===chased.id);
   if(chaser)points.push(toward({x:chaser.x,z:chaser.z,h:1.9},smooth((26-Math.hypot(chaser.x-ball.x,chaser.z-ball.z))/10)));
   points.push(toward({x:e.x,z:e.z,h:0},smooth((2-(endTime-t))/1)));
  }
  // The aim sits above the ball, so the ball runs through the lower half of the picture with the rope and the stand ahead of it.
  const focus=centreOf(points);focus.h=Math.max(.55,focus.h)+(reducedMotion?0:1.9);
  return {mode:'keeper',points,target:cameraForSubjects(points,focus,behindKeeper(play)?{x:e.x>=0?-.77:.77,z:.64}:chaseSide(e),reducedMotion?.37:.24,reducedMotion?10.6:11.5)};
 }
 // In front of the wicket the lens sits on the pitch side of the ball, 35 degrees off the line to the middle of the pitch,
 // on whichever side is nearer the main view, so the ball is followed outwards without the picture turning round.
 function chaseSide(e){
  const main=battingCamera(),ux=-e.x,uz=(Rules.wickets[0]+Rules.wickets[1])/2-e.z,L=Math.hypot(ux,uz)||1,co=Math.cos(.61),si=Math.sin(.61),
   sides=[-1,1].map(k=>({x:(ux*co-k*uz*si)/L,z:(k*ux*si+uz*co)/L})),near=p=>p.x*(main.x-e.x)+p.z*(main.z-e.z);
  return near(sides[0])>=near(sides[1])?sides[0]:sides[1];
 }
 function filmCamera(f){
  const key=fieldSize.w+'x'+fieldSize.h;
  if(f.camera?.key===key)return f.camera.view;
  const s=f.segments[f.segment],p=f.result.play,points=[];
  // R40: the picture holds the action. The ball is framed only for the last moments before the one that decides the
  // wicket, so it comes into a close shot instead of being followed in from a distance. With motion reduced, an edge
  // and its catch still share one fixed angle.
  const moment=s.kind==='crease'?p.throw.breakTime:s.kind==='catch'?p.event.time:0,lead={stumps:.06,pad:.06,edge:.05,crease:.12,catch:.26}[s.kind];
  for(const shot of s.kind==='nick'?f.segments:[s]){
   const from=lead===undefined?shot.from:Math.max(shot.from,Math.min(shot.to,moment)-lead);
   for(let i=0;i<=15;i++)points.push(filmBall(f,lerp(from,shot.to,i/15)));
  }
  const stumps=s.kind==='crease'?p.throw.target.z:Rules.wickets[0],hand=Hand.sign(f.ball);
  let side={x:hand*.88,z:-.48},rise=.22,minimum=4.3;
  if(s.kind==='crease'){
   const end=p.throw.end,runner=f.result.runOutRunner??f.close?.runner;
   for(const t of [Math.max(s.from,p.throw.breakTime-.3),p.throw.breakTime,s.to]){const r=Running.frame(f.result,t)[runner];if(r)points.push(r.tip,{x:r.x,z:r.z,h:1.85});}
   points.push({x:0,z:stumps,h:.74},{x:0,z:Rules.crease[end],h:0});side={x:1,z:.08};rise=.17;minimum=4.6;
  }else if(s.kind==='catch'||s.kind==='nick'){
   points.push({...p.event,h:.05},{...p.event,h:Math.max(2,p.event.h+.18)});side={x:.76,z:.65};rise=.18;minimum=5;
  }else{
   points.push({x:0,z:stumps,h:.73},{x:-.47*hand,z:0,h:1.88});
   if(s.kind==='pad'){points.push(f.result.padEvidence.projected);side={x:hand*.40,z:.92};}
  }
  const view=cameraForSubjects(points,centreOf(points),side,rise,minimum);f.camera={key,view};return view;
 }
 // A tracked view is entered by a short dissolve when it looks another way or the picture in hand does not hold its
 // subjects; a swing between two views that face the same way is a move.
 function trackedCamera(mode,target,points){
  const key='focus:'+mode+':'+fieldSize.w+':'+fieldSize.h,enter=!cameraTween||cameraTween.key!==key||cameraTween.ball!==state.pending;
  if(enter){
   // R41: the move round to the fielder is always a move, a second long, however far the view turns.
   const film=mode.startsWith('film'),gather=mode==='gather',cut=film||reducedMotion||!gather&&(!cameraContains(camera,points)||viewTurned(camera,target));
   cameraFade=null;
   if(cut&&cameraTween){const canvas=document.createElement('canvas');canvas.width=field.width;canvas.height=field.height;canvas.getContext('2d').drawImage(field,0,0);cameraFade={canvas,start:visualClock,duration:film?300:240};}
   cameraTween={key,role:bowling()?'bowl':'bat',side:bowling()?bowlingCamera().x:'',end:activeEnd(),ball:state.pending,from:{...camera},to:target,start:visualClock,duration:cut?0:gather?1000:mode==='keeper'?(Math.hypot(target.x-camera.x,target.y-camera.y,target.z-camera.z)>15?650:260):320,gather};
  }
  cameraTween.tracking=Object.keys(target).some(k=>Math.abs(target[k]-camera[k])>.00001);
  cameraTween.to=target;
  const age=visualClock-cameraTween.start,view=cameraTween.duration>age?Cricket.Presentation.blend(cameraTween.from,target,age,cameraTween.duration):target;
  if(!cameraTween.gather&&!cameraContains(view,points)){cameraTween.duration=0;return target;}
  return view;
 }
 function drawFilmEvidence(f,time){
  const kind=f.segments[f.segment].kind,play=f.result.play;
  ctx.save();
  if(kind==='pad'&&time>=0){
   const pad=f.result.padEvidence;ctx.setLineDash([4,4]);
   let last=pad.impact;for(let n=1;n<=16;n++){const at=Rules.atZ(f.ball,lerp(pad.impact.z,pad.projected.z,n/16));worldLine(ctx,last,at,'#ffe794',2);last=at;}
   ctx.setLineDash([]);const q=project(last.x,last.z,last.h);ctx.strokeStyle='#ffe794';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.x,q.y,5,0,Math.PI*2);ctx.stroke();
  }
  if(kind==='crease'){
   const end=play.throw.end,z=Rules.crease[end];worldLine(ctx,{x:-2.2,z,h:.016},{x:1.6,z,h:.016},'#fff0ad',2.4);
   if(time>=play.throw.breakTime){const runner=f.result.runOutRunner??f.close?.runner,r=Running.frame(f.result,play.throw.breakTime)[runner];if(r){const q=project(r.tip.x,r.tip.z,r.tip.h);ctx.strokeStyle='#ffdf87';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.x,q.y,6,0,Math.PI*2);ctx.stroke();}}
  }
  ctx.restore();
 }
 let saluteSide=null;
 // R44: a batter who reaches a milestone raises his bat, and the picture goes to him: a close shot from in front of
 // him on the off side, with room beneath his feet for the banner. Not with motion reduced, when he does not salute.
 function saluteShot(frame,res,seconds){
  if(reducedMotion||simulating||!res||currentFilm()||!resultPhase()||!resultRevealed())return null;
  const e=Cricket.Presentation.celebration(res,state.celebrationAge);if(!e?.value||e.kind==='team')return null;
  const hand=Hand.sign(state.pending||guideBall()),runners=frame?.runners||[],running=runners.length&&res.play?.running?.legs.length&&seconds>=res.play.running.legs[0].start,
   striker=running?runners.find(r=>r.runner===0):null,at=striker?{x:striker.x,z:striker.z}:{x:-.47*hand,z:0};
  const points=[{...at,h:-1.05},{...at,h:2.65},{x:at.x+hand*.8,z:at.z,h:1},{x:at.x-hand*.45,z:at.z,h:1}],view=side=>cameraForSubjects(points,{...at,h:.8},side,.14,5.2);
  // The side is chosen once for each salute: the first from which nobody stands between the camera and the batter.
  if(saluteSide?.ball!==state.pending||saluteSide.start!==e.start){
   const others=[...(frame?.fielders||[]),{x:0,z:21.8},...runners.filter(r=>r!==striker),...(running?[]:[{x:-runSide()*1.6,z:18.4}])];if(!others.some(f=>f.id==='bowler'))others.push(bowlerFigure());
   const clear=side=>{const c=view(side),dx=at.x-c.x,dz=at.z-c.z,far=Math.hypot(dx,dz);return others.every(f=>{const depth=((f.x-c.x)*dx+(f.z-c.z)*dz)/far,off=Math.abs((f.x-c.x)*dz-(f.z-c.z)*dx)/far;return depth<.3||depth>far-.5||off>(depth<far*.85?.5*depth+.4:.6);});};
   const sides=[{x:hand*.86,z:.5},{x:hand*.86,z:-.5},{x:hand,z:0},{x:hand*.5,z:.86},{x:hand*.5,z:-.86}];
   saluteSide={ball:state.pending,start:e.start,side:sides.find(clear)||sides[0]};
  }
  return{points,target:view(saluteSide.side)};
 }
 function sceneCamera(replay,play,time,frame){
  const film=currentFilm();
  if(film)return trackedCamera('film'+film.segment,filmCamera(film),[]);
  if(replay&&frame?.ball){
   const tracking=followSubjects(play,time,frame);
   if(tracking)return trackedCamera(tracking.mode,tracking.target,tracking.points);
  }
  const shot=saluteShot(frame,lastResult(),time);if(shot)return trackedCamera('salute',shot.target,shot.points);
  // With motion reduced the move to the field view is a cut, so the cut waits until the stroke has been seen.
  const active=!!replay&&playback()<replayEnd(),shown=(state.resultAge||0)-(state.ballBridge?.startAt||0)*1000,following=active&&cameraLifts(play)&&(!reducedMotion||shown>=STROKE_HOLD),
   hand=following?(state.pending?.battingHand||'right'):Hand.of(state.match.batters[state.match.striker]),role=bowling()?'bowl':'bat',side=role==='bowl'?bowlingCamera().x:'',end=activeEnd(),key=(following?'field':role)+':'+hand+':'+side+':'+end+':'+viewSetting+':'+fieldSize.w+':'+fieldSize.h;
  if(!cameraTween||cameraTween.key!==key||following&&cameraTween.ball!==state.pending){
   const target=following?fieldCamera(play):battingCamera(),turned=!!cameraTween&&cameraTween.end!==end,moved=turned||!cameraTween||Object.keys(target).some(k=>Math.abs(target[k]-camera[k])>1e-4),
    dissolve=!!cameraTween&&moved&&(turned||reducedMotion||cameraTween.role!==role||role==='bowl'&&cameraTween.side!==side||cameraTween.key.startsWith('focus:')&&viewTurned(camera,target));
   if(dissolve){const canvas=document.createElement('canvas');canvas.width=field.width;canvas.height=field.height;canvas.getContext('2d').drawImage(field,0,0);cameraFade={canvas,start:visualClock};}
   cameraTween={key,role,side,end,ball:state.pending,from:!cameraTween||dissolve?target:{...camera},to:target,start:visualClock,duration:1500};
  }
  return Cricket.Presentation.blend(cameraTween.from,cameraTween.to,visualClock-cameraTween.start,cameraTween.duration);
 }
 function paintCameraFade(){if(!cameraFade)return;const age=visualClock-cameraFade.start,span=cameraFade.duration||400;if(age>=span){cameraFade=null;return;}ctx.save();ctx.globalAlpha=1-Cricket.BatterRig.smooth(age/span);ctx.drawImage(cameraFade.canvas,0,0,fieldSize.w,fieldSize.h);ctx.restore();}

 function project(x,z,h=0){return Cricket.View.project(x,z,h,camera,fieldSize.w,fieldSize.h);}
 function poly(c,pts,fill,stroke,width=1){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
 function line(c,a,b,colour,width=1){c.strokeStyle=colour;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
 function circle(c,x,y,r,colour){c.fillStyle=colour;c.beginPath();c.arc(x,y,Math.max(.1,r),0,Math.PI*2);c.fill();}
 function ellipse(c,x,y,rx,ry,colour){c.fillStyle=colour;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);c.fill();}
 function hash(i){return ((Math.sin(i*127.1+63.7)*43758.5453)%1+1)%1;}
 const scenery={
  grass:Array.from({length:2600},(_,i)=>({x:(hash(i+101)-.5)*(i<1400?34:166),z:hash(i+307)*(i<1400?55:166)-(i<1400?16:83),tone:i%3,size:.018+hash(i+619)*.035})),
  pitch:Array.from({length:760},(_,i)=>({x:(hash(i+514)-.5)*2.94,z:hash(i+317)*20.85-1.23,tone:i%4})),
  scuffs:Array.from({length:34},(_,i)=>({x:(hash(i+78)-.5)*1.25,z:(i%2?18.9:0)+(hash(i+97)-.5)*1.4,turn:hash(i+68)*2-1}))
 };
 function worldPoly(c,points,fill,stroke=null,width=1){const pts=Cricket.View.polygon(points,camera,fieldSize.w,fieldSize.h);if(pts.length>=3)poly(c,pts,fill,stroke,width);return pts;}
 function worldLine(c,a,b,colour,width=1){const pts=Cricket.View.segment(a,b,camera,fieldSize.w,fieldSize.h);if(pts)line(c,pts[0],pts[1],colour,width);}
 const groundPoint=(x,z,h=.006)=>({x,z,h});
 function groundOval(c,x,z,rx,rz,colour,turn=0){const co=Math.cos(turn),si=Math.sin(turn);worldPoly(c,Array.from({length:24},(_,i)=>{const a=i*Math.PI/12,xx=Math.cos(a)*rx,zz=Math.sin(a)*rz;return groundPoint(x+xx*co-zz*si,z+xx*si+zz*co);}),colour);}
 // R38: the light follows the clock and the weather. A Test runs from 11:00 to stumps. A Twenty20 is an afternoon
 // game, or a day-night game where the ground has floodlights; the fixture decides which, so it is the same on
 // every load. All of it is presentation: nothing here reaches the engine or the save.
 const SKY=[[16.4,[114,169,206],[190,209,216],[231,228,211]],[17.6,[98,146,198],[214,196,170],[246,206,150]],[18.7,[52,66,116],[164,116,124],[240,156,100]],[19.7,[14,20,42],[22,32,60],[44,56,84]]];
 const mix3=(a,b,k)=>a.map((n,i)=>lerp(n,b[i],k)),rgb=(c,alpha=1)=>'rgba('+c.map(n=>Math.round(clamp(n,0,255))).join(',')+','+clamp(alpha,0,1).toFixed(3)+')';
 function dayTime(){if(!career())return 14.5;const c=state.contest;if(isTest()){const [hours,minutes]=Contest.clock(c).time.split(':');return +hours+minutes/60;}return (venue().lights&&(c.seed>>>5)%2===1?17.75:14.25)+(state.match.pitchBalls||0)/90+(c.innings.length-1)/3;}
 let light=null,skyCache={key:'',value:null};
 function skyWeather(){if(state.pending?.conditions?.weather)return state.pending.conditions.weather;if(!career())return null;const m=state.match,key=[m.pitchSeed,m.pitchBalls,m.pitchClock,m.format].join(':');if(skyCache.key!==key)skyCache={key,value:Cricket.Conditions.at(m).weather};return skyCache.value;}
 function lighting(){const hour=dayTime(),w=skyWeather()||{name:'',cloud:0,damp:0,wind:0,windX:0,windZ:1},lamps=!!venue().lights,E=activeEnd()?-1:1,key=[hour.toFixed(2),w.cloud.toFixed(2),w.damp.toFixed(2),lamps,E].join(':');if(light?.key===key)return light;
  const night=clamp((hour-19.1)/.7,0,1),dusk=clamp((hour-18.2)/.9,0,1)*(1-night),gold=clamp((hour-16.6)/1.6,0,1)*(1-clamp((hour-18.4)/.8,0,1)),sun=(1-clamp((hour-18.3)/.9,0,1))*(1-.75*w.cloud),elevation=Math.max(30,60*Math.cos(clamp((hour-12.75)/6.6,-1,1)*Math.PI/2))*Math.PI/180,azimuth=(hour-12.75)*16*Math.PI/180,length=lerp(1/Math.tan(elevation),.3,night);
  let at=0;while(at<SKY.length-2&&hour>SKY[at+1][0])at++;const k=clamp((hour-SKY[at][0])/(SKY[at+1][0]-SKY[at][0]),0,1),dim=lerp(1,.2,night)*lerp(1,.7,dusk),grey=[[118,136,146],[171,182,183],[202,207,198]].map(c=>c.map(n=>n*dim)),sky=[1,2,3].map((i,j)=>mix3(mix3(SKY[at][i],SKY[at+1][i],k),grey[j],w.cloud));
  let flat=[1,1,1];for(const [c,amount]of [[[.80,.84,.87],w.cloud*(1-night)],[[1,.93,.80],gold*(1-.7*w.cloud)],[[.78,.72,.84],dusk],[[.93,.95,.95],w.damp]])flat=flat.map((n,i)=>n*lerp(1,c[i],amount));
  const centre=flat.map((n,i)=>255*n*lerp(1,[.86,.90,.96][i],night)),edge=flat.map((n,i)=>255*n*lerp(1,[.42,.48,.66][i],night)),shade=lerp(.3,1,sun)*(1-.4*night);
  return light={key,hour,night,dusk,gold,sun,weather:w,sx:E*Math.sin(azimuth)*length,sz:E*Math.cos(azimuth)*length,ballShadow:Math.min(1,.83/length),shade,shadowA:rgb([21,44,36],.125*shade),shadowB:rgb([21,44,36],.145*shade),sky,cloud:mix3(mix3(mix3([246,246,235],[255,226,190],gold),[228,160,150],dusk),[70,80,104],night),centre,edge,tinted:Math.min(...edge)<242,lamps:lamps?clamp(night+dusk*.6,0,1):0};}
 // The low sun, dusk, cloud and floodlights are laid over the finished field, underneath the guides and targets.
 function drawLight(){const L=light;if(!L||Renderer?.active)return;const w=fieldSize.w,h=fieldSize.h,t=reducedMotion?0:visualClock/1000,air=L.weather,E=activeEnd()?-1:1;ctx.save();ctx.globalCompositeOperation='multiply';
  if(ctx.globalCompositeOperation==='multiply'){
   // Broken cloud throws slow shadows across the outfield, carried by the wind.
   const broken=clamp(Math.min((air.cloud-.2)/.2,(.8-air.cloud)/.2),0,1)*L.sun;if(broken>.05){const speed=air.wind/3.6*.5,wrap=n=>((n%96)+96)%96-48;for(let i=0;i<4;i++){const x=wrap(E*hash(i+301)*96+air.windX*speed*t),z=wrap(E*hash(i+377)*96+air.windZ*speed*t),edge=clamp(Math.min(48-Math.abs(x),48-Math.abs(z))/10,0,1);if(edge<=.02)continue;const rx=14+hash(i+11)*6,rz=9+hash(i+17)*4,turn=hash(i+5)*3,rim=rgb(mix3([255,255,255],[226,231,236],broken*edge)),core=rgb(mix3([255,255,255],[218,224,230],broken*edge));groundOval(ctx,x,z+9,rx,rz,rim,turn);groundOval(ctx,x+Math.cos(turn)*rx*.45,z+9+Math.sin(turn)*rx*.45,rx*.62,rz*.7,rim,turn+.6);groundOval(ctx,x,z+9,rx*.7,rz*.66,core,turn);}}
   if(L.tinted){if(L.night>.02){const p=project(0,9.2,0),x=p.depth>.6?clamp(p.x,0,w):w/2,y=p.depth>.6?clamp(p.y,0,h):h/2,pool=ctx.createRadialGradient(x,y,Math.min(w,h)*.12,x,y,Math.hypot(w,h)*.62);pool.addColorStop(0,rgb(L.centre));pool.addColorStop(1,rgb(L.edge));ctx.fillStyle=pool;}else ctx.fillStyle=rgb(L.edge);ctx.fillRect(0,0,w,h);}
  }
  ctx.globalCompositeOperation='lighter';
  if(L.lamps>.05&&ctx.globalCompositeOperation==='lighter')for(const lamp of groundModel(activeEnd()).lights){const p=project(lamp.x,lamp.z,lamp.h);if(p.depth<=.6||p.x<-80||p.x>w+80||p.y<-80||p.y>h+80)continue;const r=clamp(p.unit*11,9,74),glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);glow.addColorStop(0,rgb([255,246,220],.85*L.lamps));glow.addColorStop(.25,rgb([255,236,190],.34*L.lamps));glow.addColorStop(1,rgb([255,236,190],0));ctx.fillStyle=glow;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);}
  ctx.globalCompositeOperation='source-over';
  // Drizzle when the strip is damp: thin streaks, slanted by the wind, still when motion is reduced.
  const wet=clamp((air.damp-.25)/.25,0,1);if(wet>0){ctx.strokeStyle=rgb([222,232,240],.17*wet);ctx.lineWidth=1;ctx.beginPath();const slant=clamp((bowling()?-1:1)*air.windX*air.wind/60,-.5,.5);for(let i=0;i<Math.round(40*wet);i++){const x=((hash(i+611)*1.3-.15)*w+slant*t*90)%(w*1.3),y=(hash(i+673)*h+t*(230+hash(i+29)*120))%h,len=9+hash(i+47)*7;ctx.moveTo(x,y);ctx.lineTo(x+slant*len,y+len);}ctx.stroke();}
  ctx.restore();
 }
 function terrain(c=bc){
  const selected=venue(),conditions=state.pending?.conditions||(career()?Cricket.Conditions.at(state.match):{id:'true',grass:.2,wear:0}),weather=conditions.weather||{cloud:0,damp:0},w=fieldSize.w,h=fieldSize.h,horizon=Cricket.View.horizon(camera,h),sky=c.createLinearGradient(0,0,0,Math.max(1,horizon+h*.16)),testWhites=isTest();
  // R39: E turns everything fixed to the ground and the sky through 180 degrees about the striker at the far end.
  const L=lighting(),E=activeEnd()?-1:1;sky.addColorStop(0,rgb(L.sky[0]));sky.addColorStop(.70,rgb(L.sky[1]));sky.addColorStop(1,rgb(L.sky[2]));c.fillStyle=sky;c.fillRect(0,0,w,h);
  if(L.night>.25){c.fillStyle=rgb([238,242,255],.9*L.night*(1-weather.cloud));for(let i=0;i<60;i++){const a=hash(i+901)*Math.PI*2,lift=.12+hash(i+947)*.75,p=project(E*Math.sin(a)*900*Math.cos(lift),E*Math.cos(a)*900*Math.cos(lift),900*Math.sin(lift));if(p.depth>.6&&p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h){const size=hash(i+33)>.82?1.7:1;c.fillRect(p.x,p.y,size,size);}}}
  const afterglow=(.42*L.gold+.5*L.dusk)*(1-.6*weather.cloud);if(afterglow>.02){const band=c.createLinearGradient(0,horizon-h*.22,0,horizon+h*.02);band.addColorStop(0,rgb([255,170,96],0));band.addColorStop(1,rgb([255,170,96],afterglow));c.fillStyle=band;c.fillRect(0,Math.max(0,horizon-h*.22),w,h*.24);}
  // The sky, mowing stripes, wear and markings use one scene in every camera.
  for(let i=0;i<8+Math.floor(weather.cloud*8);i++){const a=i*Math.PI/4+.3+(i>=8?.18:0),centre={x:E*Math.sin(a)*950,z:E*Math.cos(a)*950,h:150+hash(i+78)*65},p=project(centre.x,centre.z,centre.h);if(p.depth>.6&&p.x>-w&&p.x<2*w){const rx=Math.min(w*.4,p.unit*(180+weather.cloud*70)),ry=Math.min(h*.08,p.unit*(18+weather.cloud*26));if(weather.cloud>.35)ellipse(c,p.x,p.y+ry*.55,rx*.95,ry*.7,rgb(mix3([96,108,118],[26,32,48],L.night),(weather.cloud-.35)*.62));ellipse(c,p.x,p.y,rx,ry,rgb(L.cloud,(.15+weather.cloud*.30)*(1-.4*L.night)));ellipse(c,p.x+p.unit*45,p.y-p.unit*9,Math.min(w*.3,p.unit*110),Math.min(h*.06,p.unit*15),rgb([255,255,255],.094*L.sun));}}
  if(weather.cloud>.55)for(let i=0;i<7;i++){const a=i*Math.PI*2/7+.9,p=project(E*Math.sin(a)*950,E*Math.cos(a)*950,58+hash(i+207)*36);if(p.depth>.6&&p.x>-w&&p.x<2*w)ellipse(c,p.x,p.y,Math.min(w*.62,p.unit*330),Math.min(h*.07,p.unit*30),rgb(mix3(mix3([150,160,166],[196,150,150],L.dusk),[34,42,60],L.night),(weather.cloud-.55)*.9));}
  worldPoly(c,[groundPoint(-1800,-1800),groundPoint(1800,-1800),groundPoint(1800,1800),groundPoint(-1800,1800)],'#577a3e');
  for(let i=-16;i<16;i++){const x=E*i*5.5,next=E*(i+1)*5.5;worldPoly(c,[groundPoint(x,-90),groundPoint(next,-90),groundPoint(next,90),groundPoint(x,90)],selected.grass[Math.abs(i)%2]);}
  for(const g of scenery.grass){if(Cricket.NormalBall.surface(g.x,g.z).id==='pitch')continue;const p=project(g.x,g.z,.008),alpha=clamp((p.unit-1.5)/160,0,.22);if(p.depth<.6||p.x<0||p.x>w||p.y<0||p.y>h||alpha<.004)continue;c.globalAlpha=alpha;c.fillStyle=g.tone?'#bfcd81':'#243d26';c.fillRect(p.x,p.y,Math.max(.35,p.unit*g.size),Math.max(.3,p.unit*.006));}c.globalAlpha=1;
  // Compacted loam, the worn crease and small boot marks stay fixed in metres.
  worldPoly(c,[groundPoint(-1.55,-1.30),groundPoint(1.55,-1.30),groundPoint(1.55,21.55),groundPoint(-1.55,21.55)],'#9e916a');
  worldPoly(c,[groundPoint(-1.48,-1.25),groundPoint(1.48,-1.25),groundPoint(1.48,21.45),groundPoint(-1.48,21.45)],Cricket.Stadium.pitchColour(conditions,testWhites));
  worldPoly(c,[groundPoint(-.90,-1.25),groundPoint(.80,-1.25),groundPoint(.72,21.45),groundPoint(-.82,21.45)],testWhites?'#bc9c6c24':'#c7b58145');
  for(const d of scenery.pitch){const p=project(d.x,d.z,.009),alpha=clamp(p.unit/95,0,.35);if(p.depth<.6||p.x<0||p.x>w||p.y<0||p.y>h)continue;c.globalAlpha=alpha;ellipse(c,p.x,p.y,Math.max(.28,p.unit*.010),Math.max(.22,p.unit*.003),d.tone===1&&conditions.grass>.35?'#5c7439':d.tone?'#5f4b2f':'#eee0b3');}c.globalAlpha=1;
  for(let i=0;i<Math.floor(conditions.wear*32);i++){const x=(hash(i+717)-.5)*2.7,z=hash(i+114)*20;worldLine(c,groundPoint(x,z),groundPoint(x+.08,z+.35),'#5e503278',.7);worldLine(c,groundPoint(x+.08,z+.35),groundPoint(x-.035,z+.51),'#5e503278',.7);}
  if(career()&&!isTest()){for(let i=0;i<100;i++){const a=i*Math.PI/50,b=(i+1)*Math.PI/50,at=t=>groundPoint(Math.sin(t)*27.43,Math.cos(t)*27.43+(Math.cos(t)>0?18.4:0),.01);if(i%2===0)worldLine(c,at(a),at(b),'#e0e5c36b',.8);}for(const x of [-27.43,27.43])worldLine(c,groundPoint(x,0,.01),groundPoint(x,18.4,.01),'#e0e5c36b',.7);}
  for(const z of [0,18.9]){groundOval(c,-.17,z,.66,.76,'#8e765a16',.12);groundOval(c,-.08,z,.42,.48,'#69543912',-.1);}
  for(const mark of scenery.scuffs){worldLine(c,groundPoint(mark.x,mark.z),groundPoint(mark.x+.08*mark.turn,mark.z+.11),'#6d5b403d',.65);worldLine(c,groundPoint(mark.x+.025,mark.z),groundPoint(mark.x+.025+.08*mark.turn,mark.z+.08),'#ead8a438',.55);}
  for(const z of Rules.crease){worldPoly(c,[groundPoint(-1.75,z-.014),groundPoint(1.75,z-.014),groundPoint(1.75,z+.014),groundPoint(-1.75,z+.014)],'#f5f0db');for(const x of [-1.12,1.12])worldPoly(c,[groundPoint(x-.012,z-.90),groundPoint(x+.012,z-.90),groundPoint(x+.012,z+.35),groundPoint(x-.012,z+.35)],'#eae8d7');}
  for(const z of Rules.wickets)worldLine(c,groundPoint(-1.12,z),groundPoint(1.12,z),'#ece7cecc',1);
  const rope=Cricket.Ground.axes(state.pending||{scoringVersion:23});for(let i=0;i<160;i++){const a=i*Math.PI/80,b=(i+1)*Math.PI/80;worldLine(c,groundPoint(Math.sin(a)*rope.x,Math.cos(a)*rope.z,.025),groundPoint(Math.sin(b)*rope.x,Math.cos(b)*rope.z,.025),'#ede7ca',1.65);}
  const mist=mix3(mix3(mix3([224,226,199],[244,206,160],L.gold),[204,164,156],L.dusk),[40,52,78],L.night),haze=c.createLinearGradient(0,horizon,0,horizon+h*.40);haze.addColorStop(0,rgb(mist,.32));haze.addColorStop(1,rgb(mist,0));c.fillStyle=haze;c.fillRect(0,Math.max(0,horizon),w,h);
 }
 // ResizeObserver runs after painting. Only mark work here; reset and redraw
 // the canvas together in the next animation frame, never expose a cleared canvas.
 let resizePending=true,adaptiveTarget=null;
 function resize(){resizePending=true;}
 function applyResize(){
  if(!resizePending)return;resizePending=false;const dpr=renderScale();let changed=false;
  for(const [canvas,size]of [[field,fieldSize],[inputCanvas,padSize]]){const r=canvas.getBoundingClientRect();if(r.width>0&&r.height>0){size.w=r.width;size.h=r.height;const w=Math.round(size.w*dpr),h=Math.round(size.h*dpr);if(canvas.width!==w){canvas.width=w;changed=true;}if(canvas.height!==h){canvas.height=h;changed=true;}}canvas.getContext('2d').setTransform(dpr,0,0,dpr,0,0);}
  if(backdrop.width!==field.width)backdrop.width=field.width;if(backdrop.height!==field.height)backdrop.height=field.height;bc.setTransform(dpr,0,0,dpr,0,0);
  if(changed){backdropView=null;fielderSprites.clear();cameraFade=null;}
  if(radar.width!==80*dpr)radar.width=80*dpr;if(radar.height!==80*dpr)radar.height=80*dpr;rc.setTransform(dpr,0,0,dpr,0,0);Renderer?.resize(fieldSize.w,fieldSize.h,dpr);
 }
 const layoutObserver=new ResizeObserver(resize);layoutObserver.observe($('game'));layoutObserver.observe(field.parentElement);layoutObserver.observe(pad);window.addEventListener('resize',resize);

 function wickets(z,broken=false){if(Renderer?.active){Renderer.wickets(z,broken);return;}const p=project(0,z),u=p.unit;ctx.save();ctx.lineCap='round';for(let i=-1;i<=1;i++){const a=project(i*.0762,z,0),b=project(i*.0762+(broken?i*.2:0),z,.711);line(ctx,{x:a.x+2,y:a.y},{x:b.x+2,y:b.y},'#544c36a0',Math.max(1,u*.024));line(ctx,a,b,'#eae4c7',Math.max(1,u*.038));line(ctx,{x:a.x-.7,y:a.y},{x:b.x-.7,y:b.y},'#fff9db',Math.max(.5,u*.012));}if(!broken)line(ctx,project(-.1143,z,.735),project(.1143,z,.735),'#efdfb1',Math.max(1,u*.032));else for(let i=0;i<2;i++){const a=project(-.34+i*.6,z+.13,.12);line(ctx,a,{x:a.x+u*.15,y:a.y-5},'#f2e9c9',2);}ctx.restore();}
 function player(x,z,{bat=false,bowler=false,run=0,ball=null,deliver,held,letGo}={}){drawFielder({...(deliver===undefined?{}:{deliver,held,letGo}),id:bat?'non-striker':'bowler',x,z,batting:bat,bowling:bowler,bowlingPhase:ball?.manualBowling?(state.bowlingAction?.released?ball.manualBowling.phase+clamp(state.elapsed/550,0,.28):Cricket.BowlingControl.phase(state.bowlingAction?.age||0)):run,delivery:ball,moving:bowler&&state.phase==='flight'&&state.elapsed<0},ball?.manualBowling?Cricket.BowlingControl.phase(state.bowlingAction?.age||0)*2:run*2);}
 // Shared lit volumes keep every player consistent as the camera moves.
 // Reuse unit geometry. Previously each corner of every sphere face repeated
 // the same trigonometry, including joints only a few pixels across.
 const meshCircles=new Map(),meshSpheres=new Map();
 function meshCircle(count){if(!meshCircles.has(count))meshCircles.set(count,Array.from({length:count+1},(_,i)=>[Math.cos(i*Math.PI*2/count),Math.sin(i*Math.PI*2/count)]));return meshCircles.get(count);}
 function meshSphere(sides,rings){const key=sides+':'+rings;if(!meshSpheres.has(key)){const circle=meshCircle(sides),points=[],normals=[];for(let i=0;i<=rings;i++){const t=i/rings*Math.PI;points.push(circle.map(([x,z])=>[Math.sin(t)*x,Math.cos(t),Math.sin(t)*z]));}for(let i=0;i<rings;i++){const t=(i+.5)/rings*Math.PI;normals.push(Array.from({length:sides},(_,j)=>{const p=(j+.5)/sides*Math.PI*2;return{t,p,x:Math.sin(t)*Math.cos(p),y:Math.cos(t),z:Math.sin(t)*Math.sin(p)};}));}meshSpheres.set(key,{points,normals});}return meshSpheres.get(key);}
 function makeMesh(rootX,rootZ,detail=1){
  const R=Cricket.BatterRig,{v,add,sub,mul,dot,cross,length,unit}=R,faces=[],sun=unit(v(-.65,.95,-.45)),sides=detail===2?16:detail===1?10:6,rings=detail===2?9:detail===1?5:3;
  const world=p=>({x:p.x+rootX,z:p.z+rootZ,h:p.y}),screen=p=>project(p.x+rootX,p.z+rootZ,p.y);
  function face(points,colour,normal){
   const n=unit(normal||cross(sub(points[1],points[0]),sub(points[2],points[0]))),centre=points.reduce((a,p)=>add(a,mul(p,1/points.length)),v()),towards=unit(v(camera.x-rootX-centre.x,camera.y-centre.y,camera.z-rootZ-centre.z));if(dot(n,towards)<-.015)return;
   const pts=Cricket.View.polygon(points.map(world),camera,fieldSize.w,fieldSize.h);if(pts.length<3)return;
   const diffuse=Math.max(0,dot(n,sun)),hemi=.5+.5*n.y,whites=colour==='#ecebdd'||colour==='#e0e1d2',k=whites?.77+.17*diffuse+.06*hemi:.57+.35*diffuse+.08*hemi,rgb=parseInt(colour.slice(1),16),spec=Math.pow(Math.max(0,dot(n,unit(add(sun,towards)))),24)*(colour==='#173b50'?20:3),fill='rgb('+[rgb>>16,(rgb>>8)&255,rgb&255].map((x,i)=>Math.round(clamp(x*k+spec+(1-diffuse)*(i===2?5:2),0,255))).join(',')+')';
   faces.push({points:pts,fill,depth:pts.reduce((a,p)=>a+p.depth,0)/pts.length});
  }
  function stripe(a,b,colour,width=.006){const pts=Cricket.View.segment(world(a),world(b),camera,fieldSize.w,fieldSize.h);if(pts)faces.push({points:pts,stroke:colour,width:Math.max(.38,(pts[0].unit+pts[1].unit)*.5*width),depth:(pts[0].depth+pts[1].depth)/2-.003});}
  function tube(a,b,r0,r1,colour,count=sides){const pixels=Math.max(r0,r1)*screen(mul(add(a,b),.5)).unit;count=Math.min(count,pixels<2.5?6:pixels<6?8:12);const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis.z)<.85?v(0,0,1):v(1,0,0))),w=unit(cross(axis,u)),radials=meshCircle(count).map(([x,z])=>add(mul(u,x),mul(w,z))),first=radials.map(d=>add(a,mul(d,r0))),last=radials.map(d=>add(b,mul(d,r1)));
   for(let i=0;i<count;i++)face([first[i],first[i+1],last[i+1],last[i]],colour,add(radials[i],radials[i+1]));face(first.slice(0,count),colour,mul(axis,-1));face(last.slice(0,count),colour,axis);
  }
  function ellipsoid(c,rx,ry,rz,colour,side=v(1,0,0),forward=v(0,0,1),keep=null){
   const pixels=Math.max(rx,ry,rz)*screen(c).unit,cols=Math.min(sides,pixels<5?6:pixels<9?8:pixels<18?12:16),rows=Math.min(rings,pixels<5?3:pixels<9?4:pixels<18?6:8),shape=meshSphere(cols,rows),points=shape.points.map(row=>row.map(([x,y,z])=>v(c.x+side.x*rx*x+forward.x*rz*z,c.y+side.y*rx*x+ry*y+forward.y*rz*z,c.z+side.z*rx*x+forward.z*rz*z)));
   for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const q=shape.normals[i][j],n=unit(add(mul(side,q.x/rx),add(v(0,q.y/ry,0),mul(forward,q.z/rz))));if(keep&&!keep(q.t,q.p,n))continue;face([points[i][j],points[i+1][j],points[i+1][j+1],points[i][j+1]],colour,n);}
  }
  function box(c,a,b,d,ra,rb,rd,colour){const p=(x,y,z)=>add(c,add(mul(a,ra*x),add(mul(b,rb*y),mul(d,rd*z))));for(const sign of [-1,1]){face([p(sign,-1,-1),p(sign,1,-1),p(sign,1,1),p(sign,-1,1)],colour,mul(a,sign));face([p(-1,sign,-1),p(1,sign,-1),p(1,sign,1),p(-1,sign,1)],colour,mul(b,sign));face([p(-1,-1,sign),p(1,-1,sign),p(1,1,sign),p(-1,1,sign)],colour,mul(d,sign));}}
  function shadow(points,radius=.07){const sun=light||lighting(),path=[];let unit=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],pts=Cricket.View.segment(groundPoint(rootX+a.x+a.y*sun.sx,rootZ+a.z+a.y*sun.sz),groundPoint(rootX+b.x+b.y*sun.sx,rootZ+b.z+b.y*sun.sz),camera,fieldSize.w,fieldSize.h);if(pts){path.push(pts);unit+=pts[0].unit+pts[1].unit;}}
   // One stroke for the whole limb: the joints no longer print darker than the rest when the shadow is long.
   if(!path.length)return;const width=unit/path.length*radius;ctx.save();ctx.lineCap='round';ctx.lineJoin='round';for(const [colour,scale]of [[sun.shadowA,1.65],[sun.shadowB,1]]){ctx.strokeStyle=colour;ctx.lineWidth=width*scale;ctx.beginPath();for(const [from,to]of path){ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);}ctx.stroke();}ctx.restore();}
  function paint(ball=null,time=0,target=ctx){if(ball)faces.push({depth:project(ball.x,ball.z,ball.h).depth,ball});faces.sort((a,b)=>b.depth-a.depth);target.save();target.lineCap='round';target.lineJoin='round';for(const f of faces){if(f.ball){paintBall(f.ball,time);continue;}if(f.stroke)line(target,f.points[0],f.points[1],f.stroke,f.width);else poly(target,f.points,f.fill,f.fill,.25);}target.restore();}
  // Skin and cloth silhouettes from horizontal cross sections. Shoulders slope
  // toward the neck, while the cheeks break inward to a shorter, forward chin.
  function contour(c,side,front,profile,colour,width=1){
   const circle=meshCircle(detail?10:6),rows=profile.map(([h,rx,rz,shift=0])=>circle.map(([x,z])=>add(c,add(v(0,h,0),add(mul(side,x*rx*width),mul(front,rz*z+shift))))));
   for(let k=1;k<rows.length;k++)for(let j=1;j<rows[k].length;j++){
    const a=rows[k-1][j-1],b=rows[k][j-1],e=rows[k-1][j],mid=mul(add(a,e),.5);
    const outward=add(mul(side,dot(sub(mid,c),side)),mul(front,dot(sub(mid,c),front)));
    let normal=cross(sub(b,a),sub(e,a));if(dot(normal,outward)<0)normal=mul(normal,-1);
    face([a,b,rows[k][j],e],colour,normal);
   }
  }
  return{faces,screen,face,stripe,tube,ellipsoid,box,shadow,paint,contour};
 }
 const headProfile=[[-.113,.027,.040,.032],[-.081,.064,.074,.016],[-.034,.084,.092,.005],[.012,.091,.100,0],[.067,.087,.095,-.003],[.115,.044,.064,-.006]];
 const shoulderProfile=[[-.043,.208,.122],[-.009,.220,.110],[.030,.160,.088],[.061,.069,.060,.009]];
 function figureWidth(id){const word=String(id||'');let n=0;for(let i=0;i<word.length;i++)n=(n*31+word.charCodeAt(i))>>>0;return .95+(n%12)/100;}
 function drawBatter(rootX,rootZ,{aim,ball,t=-1,age=null,avoid=0,salute=0,tall=false,visualBall=null,ballTime=0,miss=null,footLead=0}={}){
  const R=Cricket.BatterRig,{v,add,sub,mul,dot,cross,length,unit,mix}=R,
   // R43: before the first ball of an innings there is no delivery to read a version from. In a match he waits as the next ball will draw him.
   rig=career()&&ball&&!Number.isFinite(ball.duration)?Cricket.R43.scoringVersion:ball?.scoringVersion||8;
  // R40: a batter who is waiting taps his bat, and picks it up as the bowler reaches the crease.
  if(age===null&&t<0&&!aim&&!avoid&&!salute&&!reducedMotion&&ball?.scoringVersion>=40){const lift=state.phase==='flight'?R.smooth((state.elapsed+320)/320):0,tap=Math.max(0,Math.sin(visualClock/1000*Math.PI*1.3))**3;age=lerp(-900+72*tap,Math.min(-240,-(ball.duration||500)),lift);}
  const contact=ball&&Number.isFinite(ball.duration)&&state.motionVersion>=29&&!avoid&&!salute&&(!resultPhase()||lastResult()?.contact)?BallView.contactTarget(ball,state.shot,state.elapsed):null;
  let pose=R.pose({hand:ball?.battingHand||'right',angle:aim?.angle||0,mode:aim?.mode||'defend',archetype:ball?.archetype||activeType().id,height:ball?.contactH||.32,line:contact?.x??(Number.isFinite(ball?.duration)?Delivery.at(ball,1).x:.05),contactZ:contact?.z??null,contactHeight:contact?.h??null,lengthName:ball?.lengthName||'full',duration:ball?.duration||1500,ballT:t,age,aiming:!!aim,avoid,scoringVersion:rig,effort:aim?.effort??(gesture&&!bowling()?Gesture.effort(gesture):.75),miss:age===null||salute?null:miss,footLead:age===null||salute?0:footLead});
  if(salute)pose=R.salute(pose,salute,ball?.battingHand,rig>=43&&(tall?'tall':true));
  const identity=Players.batter(state.match,(resultPhase()?lastResult()?.batter:undefined)??state.match.striker)?.id,shape=figureWidth(identity),kit=teamKit(state.match.side),shirt=kit.shirt,trousers=kit.trousers,skin=Cricket.Appearance.skin(identity),padColour='#f0efdf',side=pose.side,front=pose.front;
  if(Renderer?.active){Renderer.batter(rootX,rootZ,pose,{shirt,trousers,skin,hand:Hand.sign(ball)},visualBall,ballTime);return;}
  const scale=project(rootX,rootZ).unit,{faces,screen,face,stripe,tube,ellipsoid,box,shadow,paint,contour}=makeMesh(rootX,rootZ,scale>55?2:scale>25?1:0),up=v(0,1,0);
  shadow([pose.leftAnkle,pose.leftKnee,pose.pelvis,pose.rightKnee,pose.rightAnkle],.07);shadow([pose.pelvis,pose.shoulders,pose.head],.13);shadow([pose.leftWrist,pose.leftElbow,pose.shoulders,pose.rightElbow,pose.rightWrist],.042);shadow([pose.knob,pose.toe],.018);
  // Soft contact shadows remain beneath the feet throughout the stroke.
  for(const ankle of [pose.leftAnkle,pose.rightAnkle]){const p=screen(v(ankle.x,0,ankle.z));ellipse(ctx,p.x+3,p.y+1,p.unit*.18,p.unit*.025,'#233b2f35');ellipse(ctx,p.x,p.y,p.unit*.10,p.unit*.014,'#1833273d');}
  ellipsoid(add(pose.pelvis,v(0,.015,0)),.174,.105,.127,trousers,pose.hipSide,front);
  // Trousers and feet use volume and perspective, with a planted back foot.
  for(const [hip,knee,ankle,isFront]of [[pose.leftHip,pose.leftKnee,pose.leftAnkle,true],[pose.rightHip,pose.rightKnee,pose.rightAnkle,false]]){
   tube(hip,knee,.100,.075,trousers);ellipsoid(knee,.070,.076,.066,trousers);tube(knee,ankle,.068,.046,trousers);
   const bootDirection=unit(mix(v(Hand.sign(ball),0,0),v(.10,0,1),isFront?pose.weight*.8:pose.weight*.18)),bootSide=unit(cross(up,bootDirection)),boot=add(ankle,add(mul(bootDirection,.055),v(0,-.025,0)));
   ellipsoid(boot,.054,.048,.145,'#eeeedd',bootSide,bootDirection);box(add(boot,v(0,-.027,0)),bootSide,up,bootDirection,.055,.014,.137,'#b8c4be');
   for(let i=0;i<3;i++){const a=add(boot,add(mul(bootDirection,-.015+i*.023),v(0,.046,0)));stripe(add(a,mul(bootSide,-.030)),add(a,mul(bootSide,.030)),'#93a8a8',.004);}
   const padTop=add(mix(knee,ankle,.13),mul(front,.035)),padEnd=add(mix(knee,ankle,.89),mul(front,.030));tube(padTop,padEnd,.082,.065,padColour,12);ellipsoid(padTop,.085,.070,.073,padColour,side,front);
   for(let i=-2;i<=2;i++){const off=add(mul(side,i*.023),mul(front,.055));stripe(add(padTop,off),add(padEnd,off),'#c8d0c3',.003);}
   for(const k of [.26,.68]){const c=add(mix(padTop,padEnd,k),mul(front,.060));stripe(add(c,mul(side,-.064)),add(c,mul(side,.064)),'#b7c5b9',.008);}
  }
  // The waist and shoulders rotate by different amounts during weight transfer.
  const rings=[{c:add(pose.pelvis,v(0,.03,0)),r:.169*shape,d:.12*shape,axis:pose.hipSide},{c:add(mix(pose.pelvis,pose.shoulders,.52),v(0,.01,0)),r:.17*shape,d:.132*shape,axis:unit(mix(pose.hipSide,pose.side,.5))},{c:add(pose.shoulders,v(0,-.04,0)),r:.208*shape,d:.122,axis:pose.side}];
  const rp=(ring,j)=>{const a=j/18*Math.PI*2,f=unit(cross(ring.axis,up));return add(ring.c,add(mul(ring.axis,Math.cos(a)*ring.r),mul(f,Math.sin(a)*ring.d)));};
  for(let level=0;level<2;level++)for(let j=0;j<18;j++){const a=rp(rings[level],j),b=rp(rings[level],j+1),c=rp(rings[level+1],j+1),d=rp(rings[level+1],j);face([a,b,c,d],shirt,sub(mix(a,b,.5),rings[level].c));}
  contour(pose.shoulders,side,front,shoulderProfile,shirt,shape);
  const collar=add(pose.shoulders,add(v(0,.005,0),mul(front,.126))),cLeft=add(collar,mul(side,-.062)),cRight=add(collar,mul(side,.062));stripe(cLeft,add(collar,v(0,-.067,0)),kit.trim,.018);stripe(cRight,add(collar,v(0,-.067,0)),kit.trim,.018);
  for(const sign of [-1,1]){const seamA=add(rings[2].c,add(mul(pose.side,sign*.205),mul(front,.055))),seamB=add(rings[0].c,add(mul(pose.hipSide,sign*.16),mul(front,.063)));stripe(seamA,seamB,isTest()?'#b9bead':'#1e3d4b',.006);for(let i=0;i<3;i++){const fold=add(mix(seamA,seamB,.50+i*.12),mul(front,.025));stripe(fold,add(fold,add(mul(side,-sign*.052),v(-.002,.018,0))),isTest()?'#c7cab9':'#466473',.004);}}
  const crest=add(pose.shoulders,add(mul(side,-.11),add(mul(front,.133),v(0,-.105,0))));box(crest,side,up,front,.018,.025,.003,isTest()?'#476455':'#ddc68e');
  if(kit.pattern!=='plain'){const surface=(j,t)=>{const k=clamp(t*2,0,1.999),lo=Math.floor(k),p=mix(rp(rings[lo],j),rp(rings[lo+1],j),k-lo),centre=mix(rings[lo].c,rings[lo+1].c,k-lo);return add(p,mul(unit(sub(p,centre)),.0015));};for(let j=9;j<18;j++){const level=n=>kit.pattern==='chevron'?.64+.20*Math.abs(Math.cos(n/18*Math.PI*2)):.77,width=isTest()?.012:.035,a=surface(j,level(j)-width),b=surface(j+1,level(j+1)-width),c=surface(j+1,level(j+1)+width),d=surface(j,level(j)+width);face([a,b,c,d],kit.trim,sub(mix(a,b,.5),mix(pose.pelvis,pose.shoulders,.75)));}}
  const waistFront=add(rings[0].c,mul(front,.134));stripe(add(waistFront,mul(pose.hipSide,-.15)),add(waistFront,mul(pose.hipSide,.15)),'#83a3a8',.007);
  for(const [shoulder,elbow,wrist]of [[pose.leftShoulder,pose.leftElbow,pose.leftWrist],[pose.rightShoulder,pose.rightElbow,pose.rightWrist]]){
   ellipsoid(shoulder,.080,.084,.077,shirt);tube(shoulder,elbow,.051,.039,skin);tube(shoulder,mix(shoulder,elbow,.62),.068,.056,shirt);ellipsoid(elbow,.043,.043,.043,skin);const forearm=mix(elbow,wrist,.35);tube(elbow,forearm,.041,.044,skin);tube(forearm,wrist,.044,.027,skin);
   ellipsoid(wrist,.041,.034,.047,'#f1f1e3',pose.batWidth,pose.direction);const cuff=mix(elbow,wrist,.91);tube(cuff,wrist,.033,.033,'#cbd8cf',8);
   for(let i=-1;i<=1;i++){const a=add(wrist,add(mul(pose.batWidth,i*.018),mul(pose.batFace,.035)));stripe(add(a,mul(pose.direction,-.023)),add(a,mul(pose.direction,.023)),'#b8cbbf',.003);}
  }
  // Neck, a naturally proportioned head, helmet shell, brim and face guard.
  const neckBase=add(pose.shoulders,v(0,.005,0)),neckTop=add(pose.head,v(0,-.090,0));tube(neckBase,neckTop,.050,.043,skin);tube(neckBase,mix(neckBase,neckTop,.30),.063,.055,'#294f66',12);
  const look=pose.headLook,headSide=unit(cross(up,look));contour(pose.head,headSide,look,headProfile,skin,shape);
  const nose=add(pose.head,add(mul(look,.100),v(0,-.005,0)));ellipsoid(nose,.020,.030,.025,skin,headSide,look);for(const sign of [-1,1]){const brow=add(pose.head,add(mul(look,.092),add(mul(headSide,sign*.035),v(0,.026,0))));stripe(add(brow,mul(headSide,-.018)),add(brow,mul(headSide,.018)),'#573c2c',.007);}const jaw=add(pose.head,add(mul(look,.052),v(0,-.089,0)));stripe(add(jaw,mul(headSide,-.045)),add(jaw,mul(headSide,.045)),'#997052',.004);
  for(const sign of [-1,1]){const eye=add(pose.head,add(mul(look,.092),add(mul(headSide,sign*.034),v(0,.013,0))));ellipsoid(eye,.014,.006,.005,'#b3afa0',headSide,look);ellipsoid(add(eye,mul(look,.005)),.004,.005,.003,'#302a24',headSide,look);}
  const mouth=add(pose.head,add(mul(look,.094),v(0,-.047,0)));stripe(add(mouth,mul(headSide,-.023)),add(mouth,mul(headSide,.023)),'#845e49',.003);
  const shell=add(pose.head,v(0,.027,-.010));ellipsoid(shell,.105,.120,.113,'#173b50',headSide,look,(t,p)=>t<1.30||Math.sin(p)<.10);
  ellipsoid(add(shell,add(mul(look,.095),v(0,-.014,0))),.101,.012,.072,'#254f64',headSide,look);
  const shine=add(shell,add(mul(headSide,-.061),v(0,.088,0)));stripe(shine,add(shine,add(mul(look,.065),v(0,-.02,0))),'#648090',.009);
  const guard=add(pose.head,mul(look,.124));for(let i=0;i<3;i++){const c=add(guard,v(0,-.010-i*.026,0));stripe(add(c,mul(headSide,-.085)),add(c,mul(headSide,.085)),'#c5d3d1',.0032);}
  for(const sign of [-1,1]){const rail=add(guard,mul(headSide,sign*.084));stripe(add(rail,v(0,.005,0)),add(rail,v(0,-.082,-.012)),'#a8bcbf',.004);ellipsoid(add(pose.head,mul(headSide,sign*.090)),.026,.034,.020,'#1b4154',headSide,look);}
  // One rigid bat. Both gloves stay on the handle for the whole stroke.
  tube(pose.knob,pose.bladeTop,.014,.014,'#78958c',10);ellipsoid(pose.knob,.018,.017,.017,'#385c59');
  for(let i=0;i<7;i++){const a=mix(pose.knob,pose.bladeTop,(i+.5)/8);stripe(add(a,mul(pose.batWidth,-.014)),add(a,mul(pose.batWidth,.014)),'#426c63',.003);}
  const width=pose.batWidth,normal=pose.batFace,a=pose.bladeTop,b=pose.toe;
  for(const sign of [-1,1]){
   face([add(a,add(mul(width,-.041),mul(normal,sign*.017))),add(a,add(mul(width,.041),mul(normal,sign*.017))),add(b,add(mul(width,.052),mul(normal,sign*.015))),add(b,add(mul(width,-.052),mul(normal,sign*.015)))],sign>0?'#efd09b':'#d8b27a',mul(normal,sign));
   face([add(a,add(mul(width,sign*.041),mul(normal,-.017))),add(a,add(mul(width,sign*.041),mul(normal,.017))),add(b,add(mul(width,sign*.052),mul(normal,.015))),add(b,add(mul(width,sign*.052),mul(normal,-.015)))],'#b88d59',mul(width,sign));
  }
  face([add(b,add(mul(width,-.052),mul(normal,-.015))),add(b,add(mul(width,.052),mul(normal,-.015))),add(b,add(mul(width,.052),mul(normal,.015))),add(b,add(mul(width,-.052),mul(normal,.015)))],'#c29c68',pose.direction);
  for(const sign of [-1,1])for(const offset of [-.023,0,.023]){const o=add(mul(width,offset),mul(normal,sign*.018));stripe(add(mix(a,b,.04),o),add(mix(a,b,.97),o),sign>0?'#dfbd87':'#cfa571',.0017);}
  for(const sign of [-1,1]){const c=add(mix(a,b,.14),mul(normal,sign*.019));box(c,width,pose.direction,normal,.035,.031,.001,'#416878');}
  paint(visualBall,ballTime);
 }

 // R39: a clearer ball. It is drawn a little larger than life inside a dark rim, its colour dulls as it ages, and
 // until it is struck its seam is a ring in the world, not a mark on a disc: upright and angled towards the side
 // the ball will swing for a quick bowler, canted the way it will turn for a spinner, across the line for a slower
 // ball. `seamRing` gives two unit vectors spanning that ring; a struck ball tumbles and has none.
 function seamRing(){
  const b=state.pending,res=lastResult();if(!b||state.phase==='ready'||!Number.isFinite(b.swing)||resultPhase()&&res?.play?.kind!=='through')return null;
  const spin=Cricket.Strokes.spin(b),move=spin?b.kick:b.swing,dir=Math.abs(move)>(spin?.008:.015)?Math.sign(move):0;
  if(!spin&&b.variation==='Slower ball')return{u:{x:1,y:0,z:0},v:{x:0,y:.5,z:-.866},rate:5};
  const a=dir*(spin?52:12+14*clamp(Math.abs(b.swing)/.15,0,1))*Math.PI/180,tilt=dir*(spin?18:0)*Math.PI/180,u={x:Math.sin(a),y:0,z:-Math.cos(a)},dot=Math.sin(tilt)*u.x,raw={x:Math.sin(tilt)-dot*u.x,y:Math.cos(tilt),z:-dot*u.z},n=Math.hypot(raw.x,raw.y,raw.z);
  return{u,v:{x:raw.x/n,y:raw.y/n,z:raw.z/n},rate:spin?13:9};
 }
 function ballSprite(c,cx,cy,r,loc,time,ring,big=false){
  const test=isTest(),k=state.pending?.conditions,worn=clamp(1-(k?.hard??1-clamp((k?.ageBalls||0)/(test?330:96),0,1)),0,1),tone=(a,b)=>rgb(mix3(a,b,worn)),p=project(loc.x,loc.z,loc.h),light=project(loc.x-.65*.036,loc.z-.45*.036,loc.h+.95*.036),dx=light.x-p.x,dy=light.y-p.y,d=Math.max(.01,Math.hypot(dx,dy)),g=c.createRadialGradient(cx+dx/d*r*.33,cy+dy/d*r*.33,.1,cx,cy,r),size=Math.max(1e-6,p.unit*.036);
  g.addColorStop(0,test?tone([226,113,100],[198,116,100]):tone([255,254,243],[238,233,212]));g.addColorStop(.5,test?tone([185,49,59],[144,56,58]):tone([240,237,220],[216,210,186]));g.addColorStop(1,test?tone([96,34,45],[76,36,42]):tone([172,174,153],[150,150,128]));
  circle(c,cx,cy,r+Math.max(.9,r*.16),'#0b1c22d0');circle(c,cx,cy,r,g);c.save();c.lineCap='round';c.lineJoin='round';
  if(ring){
   c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.clip();
   // R40: the close-up is always seen from the crease view, so the seam holds still when the picture follows the ball or cuts to a replay.
    const R=Cricket.BatterRig,eye=big?battingCamera():camera,forward=R.unit(R.v(eye.tx-eye.x,eye.ty-eye.y,eye.tz-eye.z)),right=R.unit(R.cross(R.v(0,1,0),forward)),up=R.cross(forward,right);
   const at=t=>{const co=Math.cos(t),si=Math.sin(t);
    if(big){const n=R.add(R.mul(ring.u,co),R.mul(ring.v,si));return{x:cx+r*R.dot(n,right),y:cy-r*R.dot(n,up),near:R.dot(n,forward)<=0};}
    const q=project(loc.x+(co*ring.u.x+si*ring.v.x)*.036,loc.z+(co*ring.u.z+si*ring.v.z)*.036,loc.h+(co*ring.u.y+si*ring.v.y)*.036);return{x:cx+(q.x-p.x)/size*r,y:cy+(q.y-p.y)/size*r,near:q.depth<=p.depth+1e-9};};
   c.strokeStyle=test?'#f8e6c6':'#59633f';c.lineWidth=Math.max(1.1,r*.2);c.beginPath();let pen=false;for(let i=0;i<=32;i++){const a=at(i/32*Math.PI*2);if(!a.near){pen=false;continue;}if(pen)c.lineTo(a.x,a.y);else c.moveTo(a.x,a.y);pen=true;}c.stroke();
   // Close up, the stitches run round the ring at the rate the ball is turning.
   if(big){c.strokeStyle=test?'#7c2a30':'#eef0df';c.lineWidth=Math.max(1,r*.07);const phase=reducedMotion?0:time*ring.rate;for(let i=0;i<14;i++){const t=phase+i*Math.PI/7,a=at(t),b=at(t+.05);if(!a.near)continue;const tx=b.x-a.x,ty=b.y-a.y,len=Math.max(.001,Math.hypot(tx,ty)),nx=-ty/len*r*.13,ny=tx/len*r*.13;c.beginPath();c.moveTo(a.x-nx,a.y-ny);c.lineTo(a.x+nx,a.y+ny);c.stroke();}}
  }else{c.translate(cx,cy);c.rotate(reducedMotion?.5:time*7.5);c.strokeStyle=test?'#f8e6c6c0':'#59633fc0';c.lineWidth=Math.max(1,r*.18);c.beginPath();c.ellipse(0,0,r*.34,r*.89,.28,-Math.PI*.47,Math.PI*.53);c.stroke();}
  c.restore();
 }
 function paintBall(loc,time=0){if(Renderer?.active){Renderer.ball(loc,time);return;}
  const p=project(loc.x,loc.z,loc.h);if(p.depth<.6)return;ballSprite(ctx,p.x,p.y,Math.max(3.4,p.unit*.045),loc,time,seamRing());
 }
 // The same ball close up, under the radar, from release until it is struck or taken: the seam as it is travelling, the speed, and the ball's age.
 function drawBallRead(loc,time){const b=state.pending,ring=seamRing();if(!b||!loc||!ring||Renderer?.active||state.fieldBrief||!deliveryReleased()||b.scoringVersion>=40&&state.phase!=='flight')return;
  const small=fieldSize.h<340,R=small?12:17,cx=fieldSize.w-50,top=small?90:96,cy=top+R+7,overs=Math.floor((b.conditions?.ageBalls??-1)/6),age=overs<0?'':overs<2?'new ball':overs+' ov old';
  ctx.save();ctx.fillStyle='#10252ad9';ctx.fillRect(cx-40,top,80,R*2+(age&&!small?48:34));ballSprite(ctx,cx,cy,R,loc,time,ring,true);ctx.textAlign='center';ctx.fillStyle='#fff6dc';ctx.font=canvasFont(13);ctx.fillText(speedText(b.speed),cx,cy+R+19,76);if(age&&!small){ctx.fillStyle='#d0ddd5';ctx.font=canvasFont(11);ctx.fillText(age,cx,cy+R+33,76);}ctx.restore();
 }
 function ballShadow(loc){if(Renderer?.active)return;const sun=light||lighting(),shadow=project(loc.x+loc.h*sun.sx*sun.ballShadow,loc.z+loc.h*sun.sz*sun.ballShadow);if(shadow.depth>.6){ctx.globalAlpha=clamp(.5/(1+loc.h*.5),.09,.4)*lerp(.7,1,sun.shade);ellipse(ctx,shadow.x,shadow.y,Math.max(1.25,shadow.unit*.044),Math.max(.5,shadow.unit*.014),'#17291e');ctx.globalAlpha=1;}}
 // Fixed world coordinates keep every stand and spectator attached to the ground.
 let stadiumKey='',stadium=null,stadiumFar=null;function venue(){return Economy.item('stadium',app.wallet.stadium);}
 // The same stands seen from the other end: every point turned through 180 degrees about the striker, built once per ground.
 function groundModel(end=0){const selected=venue();if(stadiumKey!==selected.id){stadiumKey=selected.id;stadium=Cricket.Stadium.build(selected);stadiumFar=null;}if(!end)return stadium;if(!stadiumFar){const turn=p=>({...p,x:-p.x,z:-p.z});stadiumFar={...stadium,lights:stadium.lights.map(turn),faces:stadium.faces.map(f=>({...f,points:f.points.map(turn)})),people:stadium.people.map(p=>({...p,point:turn(p.point)}))};}return stadiumFar;}
 // The two ends of each ground. End 0 is the end the bowler runs in from with the pavilion behind him.
 const ENDS={club:['Pavilion End','Lane End'],newlands:['Kelvin Grove End','Wynberg End'],eden:['Pavilion End','High Court End'],mcg:['Members End','Southern Stand End'],lords:['Pavilion End','Nursery End']};
 function endName(end=activeEnd()){return (ENDS[venue().id]||['Pavilion End','Far End'])[end?1:0];}
 // Replay cameras move every frame. Reject whole sections of seating outside
 // the view before doing polygon clipping or projecting individual spectators.
 const groundSections=new WeakMap();
 function visibleSections(model){
  if(!groundSections.has(model)){
   const grid=new Map();
   function insert(kind,item,points){
    const centre=points[Math.floor(points.length/2)],key=Math.floor(centre.x/28)+','+Math.floor(centre.z/28);
    if(!grid.has(key))grid.set(key,{faces:[],people:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
    const cell=grid.get(key);cell[kind].push(item);
    for(const q of points){const coords=[q.x,q.z,q.h];for(let j=0;j<3;j++){cell.min[j]=Math.min(cell.min[j],coords[j]);cell.max[j]=Math.max(cell.max[j],coords[j]);}}
   }
   for(const f of model.faces)insert('faces',f,f.points);
   for(const person of model.people)insert('people',person,[person.point]);
   for(const cell of grid.values()){cell.corners=[];for(const x of [cell.min[0],cell.max[0]])for(const z of [cell.min[1],cell.max[1]])for(const h of [cell.min[2],cell.max[2]+.4])cell.corners.push({x,z,h});}
   groundSections.set(model,Array.from(grid.values()));
  }
  return groundSections.get(model).filter(cell=>{
   const pts=cell.corners.map(q=>project(q.x,q.z,q.h));
   if(pts.every(q=>q.depth<.6))return false;
   if(pts.some(q=>q.depth<.6))return true;
   return !(pts.every(q=>q.x< -7)||pts.every(q=>q.x>fieldSize.w+7)||pts.every(q=>q.y< -12)||pts.every(q=>q.y>fieldSize.h+12));
  });
 }
 function drawStadium(c=ctx){const stadium=groundModel(activeEnd());
  // Spectators and solid treads/risers are sorted together, so a nearer wall
  // or roof occludes people and structure behind it. Every section is closed.
  const items=[];
  for(const section of visibleSections(stadium)){
   for(const face of section.faces){const pts=Cricket.View.polygon(face.points,camera,fieldSize.w,fieldSize.h);if(pts.length>=3)items.push({pts,colour:face.colour,depth:face.points.reduce((n,p)=>n+Cricket.View.depth(p,camera),0)/face.points.length});}
   for(const person of section.people){const mood=ceremony&&!reducedMotion&&ceremony.outcome!=='draw',v=mood?{...person.point,h:person.point.h+.08*(1+Math.sin(ceremony.age/250+person.point.x))}:person.point,p=project(v.x,v.z,v.h);if(p.depth>.6&&p.x>-6&&p.x<fieldSize.w+6&&p.y>-10&&p.y<fieldSize.h+10)items.push({person,p,depth:p.depth});}
  }
  items.sort((a,b)=>b.depth-a.depth);
  for(const item of items){if(item.pts){poly(c,item.pts,item.colour,item.colour,.3);continue;}const {p,person}=item,size=clamp(p.unit*.18,.35,5);ellipse(c,p.x,p.y+size*.42,size*.54,size*.85,person.shirt);circle(c,p.x,p.y-size*.55,size*.36,person.skin);if(ceremony){const raised=ceremony.outcome!=='draw',wave=reducedMotion?0:Math.sin(ceremony.age/280+person.point.x)*size*.25;for(const sign of [-1,1])line(c,{x:p.x+sign*size*.35,y:p.y+size*.15},{x:p.x+sign*size*.8,y:p.y-(raised?size*.75+wave:0)},person.skin,Math.max(.35,size*.22));}}
  // R41: the sightscreens stand beyond the rope, in front of the boundary boards. They stood a metre inside it.
  for(const z of [-1,1].map(end=>end*Math.max(69,Cricket.Ground.axes(state.pending||{scoringVersion:23}).z+2.6))){worldPoly(c,[groundPoint(-3.8,z,.1),groundPoint(3.8,z,.1),groundPoint(3.8,z,3.9),groundPoint(-3.8,z,3.9)],isTest()?'#e9e7d9':'#273638','#acb1a5',.75);for(let i=-3;i<=3;i++)worldLine(c,groundPoint(i,z,0),groundPoint(i,z,3.8),isTest()?'#aeb6a658':'#48534b88',.5);}
 }
 function replayGround(){terrain(ctx);}
 function fielderIdentity(f){
  if(f.umpire)return 'umpire';if(!career())return null;const m=state.match,batting=f.batting||f.id==='non-striker',side=batting?m.side:1-m.side,team=state.contest.teams[side];let index;
  if(batting)index=f.runner===0?(lastResult()?.batter??m.striker):f.runner===1?(lastResult()?.nonStriker??m.nonStriker):resultPhase()?(lastResult()?.nonStriker??m.nonStriker):m.nonStriker;
  else if(f.id==='bowler')index=activeOwner().player;
  else {const keys=team.xi.map((p,i)=>Players.identity(m.format,team.id,i,p.playerId)),keeper=Math.max(0,keys.findIndex(k=>Cricket.Appearance.keepers.has(k)));if(f.id==='keeper')index=keeper;else {const slots=keys.map((_,i)=>i).filter(i=>i!==keeper&&i!==activeOwner().player),slot=Number.isInteger(f.id)?f.id:Number(String(f.id).replace('fielder-',''));index=slots[slot]??slots[0];}}
  return Players.identity(m.format,team.id,index,team.xi[index]?.playerId);
 }
 // The ground a batter covers in one run: from a bat's length inside one crease to 0.6 m short of the other.
 const RUN_LENGTH=Rules.crease[1]-Rules.crease[0]-.35;
 const fielderSprites=new Map();
 // R44: the wicketkeeper goes down as the bowler runs in, comes up with the ball once it has pitched, and gives with
 // his hands when he takes it. `alert` is how far he is in his set posture and not standing easy: with the field as
 // the bowler runs in, all of it while the ball is live, and easing off once the ball is dead. `taken` is the time
 // since the ball reached his gloves.
 function keeperFigure(f,frame,seconds,ready,flight,t,ball){
  const smooth=Cricket.BatterRig.smooth,released=flight&&state.elapsed>0,from=ball?Math.min(ball.fullToss?.55:ball.bounceT,.7):.7,rise=released?smooth((t-from)/(1-from)):0,e=frame.event;
  return{...f,keeping:44,ready:ready*(1-rise),alert:reducedMotion?0:flight?(released?1:ready):resultPhase()?1-smooth((state.betweenAge||0)/700):0,taken:e&&e.id==='keeper'&&['take','catch'].includes(e.type)?seconds-e.time:undefined};
 }
 function drawFielder(f,time,visualBall=null){
  const centre=project(f.x,f.z),scale=centre.unit;if(centre.depth<.6||centre.x< -100||centre.x>fieldSize.w+100||centre.y< -120||centre.y>fieldSize.h+120)return;
  const stable=!cameraTween?.tracking&&!ceremony&&!visualBall&&!f.moving&&!f.bowling&&!f.signal&&!f.ceremony&&!f.hands&&!(f.gait>0)&&(!cameraTween||Object.keys(camera).every(k=>Math.abs(camera[k]-cameraTween.to[k])<.00001)),identity=f.playerId||fielderIdentity(f),sideIndex=f.teamSide??(f.batting?state.match.side:1-state.match.side),kit=teamKit(sideIndex),key=stable?JSON.stringify([camera,fieldSize,renderScale(),app.wallet.kit,identity,kit,f]):null,cached=key&&fielderSprites.get(f.id),sprite=cached?.key===key?cached:null;
  const R=Cricket.BatterRig,{v,add,sub,mul,unit,mix,cross}=R,pose=sprite?.pose||Cricket.FielderRig.pose({...f,motion:42},time),{front,side,up}=pose,detail=scale>28?1:0,{faces,face,tube,ellipsoid,stripe,box,shadow,paint,contour}=makeMesh(f.x,f.z,detail),shirt=f.umpire?'#ded8c9':kit.shirt,trousers=f.umpire?'#2b3031':kit.trousers,skin=Cricket.Appearance.skin(identity),shape=figureWidth(identity);
  if(Renderer?.active){Renderer.fielder(f,pose,{shirt,trousers,skin,holding:!!f.bowling&&manualWaiting()},visualBall,time);return;}
  shadow([pose.ankles[0],pose.knees[0],pose.pelvis,pose.knees[1],pose.ankles[1]],.066);shadow([pose.pelvis,pose.shoulders,pose.head],.12);shadow([pose.wrists[0],pose.elbows[0],pose.shoulders,pose.elbows[1],pose.wrists[1]],.038);
  for(const ankle of pose.ankles)groundOval(ctx,f.x+ankle.x,f.z+ankle.z,.12,.17,'#17312333');
  if(sprite){ctx.drawImage(sprite.canvas,sprite.x,sprite.y,sprite.w,sprite.h);return;}
  for(let i=0;i<2;i++){
   const hip=pose.hips[i],knee=pose.knees[i],ankle=pose.ankles[i];tube(hip,knee,.092,.067,trousers);ellipsoid(knee,.066,.067,.062,trousers);const calf=mix(knee,ankle,.39);tube(knee,calf,.064,.073,trousers);tube(calf,ankle,.073,.044,trousers);ellipsoid(add(ankle,add(mul(front,.055),v(0,-.025,0))),.052,.039,.125,'#e7e9df',side,front);stripe(add(ankle,mul(side,-.04)),add(ankle,mul(side,.04)),'#acb9b4',.008);
   // R44: the wicketkeeper wears pads too.
   if(f.batting||f.id==='keeper'){const top=add(mix(knee,ankle,.12),mul(front,.04)),bottom=add(mix(knee,ankle,.87),mul(front,.04));tube(top,bottom,.08,.065,'#e9eddf');for(const sign of [-1,0,1])stripe(add(top,add(mul(side,sign*.023),mul(front,.06))),add(bottom,add(mul(side,sign*.023),mul(front,.06))),'#c0ccbd',.004);}
  }
  ellipsoid(add(pose.pelvis,v(0,.025,0)),.175,.11,.12,trousers,side,front);
  const waist=add(pose.pelvis,v(0,.04,0)),chest=add(pose.shoulders,v(0,-.035,0)),middle=mix(waist,chest,.54),rings=[{c:waist,w:.168*shape,d:.12},{c:middle,w:.159*shape,d:.126},{c:chest,w:.208*shape,d:.122}],count=detail?12:8,point=(r,j)=>add(r.c,add(mul(side,Math.cos(j*Math.PI*2/count)*r.w),mul(front,Math.sin(j*Math.PI*2/count)*r.d)));
  for(let k=0;k<2;k++)for(let j=0;j<count;j++){const a=point(rings[k],j),b=point(rings[k],j+1);face([a,b,point(rings[k+1],j+1),point(rings[k+1],j)],shirt,sub(mix(a,b,.5),rings[k].c));}contour(pose.shoulders,side,front,shoulderProfile,shirt,shape);
  for(const sign of [-1,1])stripe(add(chest,add(mul(side,sign*.05),mul(front,.119))),add(chest,add(v(0,-.075,0),mul(front,.126))),kit.trim,.015);
  if(!f.umpire&&kit.pattern!=='plain'){const surface=(j,t)=>{const k=clamp(t*2,0,1.999),lo=Math.floor(k),p=mix(point(rings[lo],j),point(rings[lo+1],j),k-lo),centre=mix(rings[lo].c,rings[lo+1].c,k-lo);return add(p,mul(unit(sub(p,centre)),.0015));};for(let j=0;j<count/2;j++){const level=n=>kit.pattern==='chevron'?.64+.20*Math.abs(Math.cos(n/count*Math.PI*2)):.77,width=isTest()?.012:.035,a=surface(j,level(j)-width),b=surface(j+1,level(j+1)-width),c=surface(j+1,level(j+1)+width),d=surface(j,level(j)+width);face([a,b,c,d],kit.trim,sub(mix(a,b,.5),mix(waist,chest,.75)));}}
  for(let i=0;i<2;i++){
   const root=pose.roots[i],elbow=pose.elbows[i],hand=pose.wrists[i];ellipsoid(root,.071,.080,.065,shirt);tube(root,elbow,.048,.035,skin);tube(root,mix(root,elbow,.55),.063,.048,shirt);ellipsoid(elbow,.037,.041,.036,skin);const forearm=mix(elbow,hand,.34);tube(elbow,forearm,.037,.041,skin);tube(forearm,hand,.041,.026,skin);ellipsoid(hand,f.id==='keeper'?.064:.039,f.id==='keeper'?.052:.034,.033,f.id==='keeper'||f.batting?'#e2e8d8':skin,side,front);
   if(detail)stripe(add(hand,mul(side,-.025)),add(hand,mul(side,.025)),f.id==='keeper'?'#89a79e':'#ab8061',.003);
  }
  // R42: a bowler side-on at the crease still looks down the pitch, so the head may face another way than the trunk.
  {const front=pose.look||pose.front,side=pose.look?v(pose.look.z,0,-pose.look.x):pose.side;
  const neck=add(pose.head,v(0,-.115,0));tube(pose.shoulders,neck,.046,.040,skin);contour(pose.head,side,front,headProfile,skin,shape);ellipsoid(add(pose.head,add(mul(front,.088),v(0,-.005,0))),.018,.023,.023,skin,side,front);
  const cap=add(pose.head,v(0,.042,0));
  if(f.umpire){
   ellipsoid(cap,.099,.089,.109,'#eee9d9',side,front,(t)=>t<1.6);
   ellipsoid(cap,.152,.012,.162,'#e4dfce',side,front);
   tube(add(cap,v(0,.002,0)),add(cap,v(0,.022,0)),.098,.098,'#53615b');
  }else if(!f.batting){
   ellipsoid(cap,.097,.088,.103,'#244655',side,front,(t)=>t<1.65);
   ellipsoid(add(cap,add(mul(front,.089),v(0,-.012,0))),.084,.010,.069,'#345968',side,front);
  }
  if(detail)for(const sign of [-1,1])ellipsoid(add(pose.head,add(mul(side,sign*.082*shape),v(0,-.012,0))),.018,.027,.014,skin,side,front);
  if(detail)for(const sign of [-1,1]){const eye=add(pose.head,add(mul(front,.09),add(mul(side,sign*.032),v(0,.010,0))));stripe(add(eye,mul(side,-.012)),add(eye,mul(side,.012)),'#554636',.004);}}
  if(f.bowling&&manualWaiting()){const hand=pose.wrists[f.delivery?.arm==='left'?0:1];ellipsoid(hand,.036,.036,.036,isTest()?'#a53b39':'#f5f0df');}
  if(f.batting){const grip=pose.wrists[1],grounded=f.moving&&f.progress>.86||f.grounding,target=grounded?v(f.tip.x-f.x,.025,f.tip.z-f.z):add(grip,add(mul(front,.21),v(0,-.80,0))),toe=add(grip,mul(unit(sub(target,grip)),.83));tube(grip,mix(grip,toe,.28),.013,.013,'#6b8b7d');box(mix(grip,toe,.64),side,unit(sub(grip,toe)),front,.048,.285,.020,'#dbc08e');ellipsoid(add(pose.head,v(0,.015,0)),.103,.128,.106,'#244655',side,front,(t)=>t<1.6);for(const y of [-.02,-.06])stripe(add(pose.head,add(mul(front,.115),add(mul(side,-.078),v(0,y,0)))),add(pose.head,add(mul(front,.115),add(mul(side,.078),v(0,y,0)))),'#b5c4c5',.005);}
  if(stable&&faces.length){const points=faces.flatMap(p=>p.points),x=Math.floor(Math.min(...points.map(p=>p.x)))-3,y=Math.floor(Math.min(...points.map(p=>p.y)))-3,w=Math.ceil(Math.max(...points.map(p=>p.x)))-x+3,h=Math.ceil(Math.max(...points.map(p=>p.y)))-y+3,dpr=renderScale(),canvas=document.createElement('canvas');canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);const target=canvas.getContext('2d');target.setTransform(dpr,0,0,dpr,-x*dpr,-y*dpr);paint(null,0,target);fielderSprites.set(f.id,{key,pose,canvas,x,y,w,h});ctx.drawImage(canvas,x,y,w,h);}else paint(visualBall,time);
 }
 function playback(res=lastResult()){return res?.play?Cricket.Fielding.playback(res.play,state.resultAge||0):0;}
 function bowlerWorld(){if(bowling()&&state.phase==='ready')return{x:runSide()*1.5,z:24};if(state.bowlingAction&&state.phase==='flight'){const a=state.bowlingAction,b=state.pending;if(a.released&&b.manualBowling.root)return{x:b.manualBowling.root.x,z:b.manualBowling.root.z-clamp(state.elapsed/600,0,1)};const k=Cricket.BatterRig.smooth(a.age/450),side=b.arm==='left'?-1:1,pose=Cricket.FielderRig.pose({id:'bowler',x:0,z:0,bowling:true,moving:true,bowlingPhase:Cricket.BowlingControl.phase(a.age),delivery:b},Cricket.BowlingControl.phase(a.age)*2),hand=pose.wrists[side<0?0:1];return{x:lerp(runSide()*1.5,b.releaseX-hand.x,k),z:lerp(24,18.4-hand.z,k)};}return Cricket.Presentation.bowlerPosition(state.pending,state.phase,state.elapsed);}
 // R42: where the bowler is drawn and how far through his action he is, in seconds from release. The release itself still reads
 // bowlerWorld() and the pose revision 40 drew. Waiting at his mark he stands as he did; once the ball is dead he stands at ease.
 function bowlerFigure(){
  const b=state.pending,a=state.bowlingAction,B=Cricket.Bowl;
  if(state.phase!=='flight'||!b)return bowling()&&state.phase==='ready'?bowlerWorld():{...bowlerWorld(),deliver:9};
  if(!b.manualBowling){const deliver=B.clock.flight(state.elapsed);return{...B.root(b,deliver),deliver};}
  if(!a||!a.released&&!a.running)return bowlerWorld();
  const deliver=a.released?B.clock.released(b.manualBowling.phase,state.elapsed):B.clock.held(a.age);
  return{...B.root(b,deliver),deliver,held:!a.released,letGo:a.released?(b.manualBowling.phase-1)*B.turn:undefined};
 }
 // R39: the radar is drawn the way the main picture looks. Batting, the bowler is at the top; in the field he is at the bottom.
 function drawMap(frame,res){const ctx=rc,r=31,x=40,y=40,flip=bowling()?-1:1,rope=Cricket.Ground.axes(state.pending||{scoringVersion:23}),scale=Math.max(rope.x,rope.z);ctx.clearRect(0,0,80,80);ctx.save();circle(ctx,x,y,r+8,'#122c31ed');ctx.strokeStyle='#b8c6a99c';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(x,y,r*rope.x/scale,r*rope.z/scale,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([2,3]);ctx.beginPath();ctx.arc(x,y,r*.5,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);line(ctx,{x,y:y-10*flip},{x,y:y+flip},'#ddd0a5',2.4);
  for(const f of frame.fielders){circle(ctx,x+flip*f.x/scale*r,y-flip*f.z/scale*r,f.id===frame.event?.id?3:2.3,f.id===frame.event?.id?'#e4f6bb':f.id==='keeper'?'#b6d4e6':'#edaa83');}
  if(!frame.fielders.some(f=>f.id==='bowler')){const b=bowlerFigure();circle(ctx,x+flip*b.x/scale*r,y-flip*b.z/scale*r,2,'#a8cce0');}
  const aim=bowling()?null:gesture||aimPreview;if(aim&&!resultPhase()){const a=aim.angle*Math.PI/180;line(ctx,{x,y},{x:x+Math.sin(a)*r,y:y-Math.cos(a)*r},'#e1fba4',1.8);}
  if(frame.ball){circle(ctx,x+flip*frame.ball.x/scale*r,y-flip*frame.ball.z/scale*r,2.5,'#fffce6');}circle(ctx,x,y,2,'#d8f0bc');ctx.restore();
 }
 function drawField(now){applyResize();if(ceremony){Renderer?.suspend();drawResultScene();return;}const sceneKey=(state.pending?.scoringVersion??23)+':'+app.wallet.stadium+':'+(career()?state.match.format+':'+state.match.pitchSeed+':'+Math.floor((state.match.pitchBalls||0)/6)+':'+(state.pending?.weather?.step??'')+':'+viewSetting+':'+(guideBall().battingHand||Hand.of(state.match.batters[state.match.striker])):'legacy:'+viewSetting)+':'+lighting().key+':'+activeEnd();if(sceneKey!==backdropKey){backdropView=null;backdropKey=sceneKey;}const w=fieldSize.w,h=fieldSize.h,ball=state.pending,film=currentFilm(),res=film?.result||lastResult(),flight=state.phase==='flight',t=flight?state.elapsed/ball.duration:-1,aim=bowling()?null:gesture||aimPreview,isResult=resultPhase(),replay=isResult&&res?.play,filmTime=film?filmMoment(film):0,seconds=film?Math.max(0,filmTime):replay?playback(res):0,frame=Cricket.Fielding.frame(isResult?res:null,seconds,activeField(),state.pending||{scoringVersion:career()?5:4,family:activeType().family});
  camera=sceneCamera(replay,res?.play,seconds,frame);if(Renderer){ctx.clearRect(0,0,w,h);Renderer.begin(camera,w,h,{rope:Cricket.Ground.axes(ball||{scoringVersion:23}),circle:career()&&!isTest(),test:isTest(),grass:venue().grass,conditions:ball?.conditions||(career()?Cricket.Conditions.at(state.match):null),stadium:groundModel(activeEnd())});}else{const cached=backdropView&&Object.keys(camera).every(key=>Math.abs(camera[key]-backdropView[key])<.00001);if(!cached&&!cameraTween.tracking&&Object.keys(camera).every(key=>Math.abs(camera[key]-cameraTween.to[key])<.00001)){terrain(bc);drawStadium(bc);backdropView={...camera};ctx.drawImage(backdrop,0,0,w,h);}else if(cached)ctx.drawImage(backdrop,0,0,w,h);else{replayGround();drawStadium();}}
  if(flight&&!ball.fullToss&&t>=ball.bounceT){const age=state.elapsed-ball.bounceT*ball.duration;if(age<700){const pitch=Delivery.at(ball,ball.bounceT);ctx.globalAlpha=(1-age/700)*.45;groundOval(ctx,pitch.x,pitch.z,.12,.07,'#e7dba4');ctx.globalAlpha=1;}}
  const celebration=!film&&isResult&&resultRevealed()?Cricket.Presentation.celebration(res,state.celebrationAge):null,salute=!reducedMotion&&celebration?.value&&celebration.kind!=='team'?celebration.alpha:0;
  const run=flight&&state.elapsed<0?clamp((state.elapsed+850)/850,0,1):flight?clamp(state.elapsed/600,0,1):.35;
  // R40: the field comes down as the bowler runs in and stays down until the ball is played.
  const ready=flight&&!state.fieldBrief&&!reducedMotion?Cricket.BatterRig.smooth((state.elapsed+720)/520):0;
  const actors=frame.fielders.map(f=>({depth:project(f.x,f.z).depth,draw:()=>drawFielder(f.id==='keeper'?keeperFigure(f,frame,seconds,ready,flight,t,ball):ready&&f.id!=='bowler'&&!f.umpire&&!f.moving?{...f,ready}:f,seconds,nearFielder===f.id?visualBall:null)}));
  const runners=frame.runners||[],runningNow=runners.length&&res.play.running.legs.length&&seconds>=res.play.running.legs[0].start;
  const nonStrikerX=-runSide()*1.6;if(!runningNow)actors.push({depth:project(nonStrikerX,18.4).depth,draw:()=>player(nonStrikerX,18.4,{bat:true})});else{
   // R41: a batter's stride is tied to the ground he has covered, so he cannot run on the spot. Once the ball is dead his
   // place is held, and he pulls up over the next half second where he used to go on running, as he did through a review.
   const dead=seconds-(res.decisionTime??Infinity),stride=r=>({...r,travel:(r.completed+r.progress)*RUN_LENGTH,gait:r.moving?1-Cricket.BatterRig.smooth(dead/.5):0});
   for(const runner of runners)actors.push({depth:project(runner.x,runner.z).depth,draw:()=>salute&&runner.runner===0?drawBatter(runner.x,runner.z,{ball,t:-1,age:1500,salute,tall:true}):drawFielder(stride(runner),seconds)});
  }
  for(const [end,z]of Rules.wickets.entries())actors.push({depth:project(0,z).depth,draw:()=>wickets(z,isResult&&(res?.dismissalKind==='runOut'||film?.segments[film.segment].kind==='crease'?seconds>=res.play.throw.breakTime&&res.play.throw.end===end:end===0&&(res?.title==='Bowled'&&seconds>=res.play.event.time||res?.stumpsHitTime!==undefined&&seconds>=res.stumpsHitTime)))});
  const umpire={id:'umpire',x:0,z:21.8,umpire:true,signal:!film&&isResult&&seconds>=(res?.decisionTime??Infinity)-.35&&['lbw','runOut'].includes(res?.dismissalKind)?'out':!reducedMotion&&['four','six'].includes(celebration?.kind)?celebration.kind:null,signalAge:(celebration?.time||0)/1000,signalBlend:celebration?.alpha||0};actors.push({depth:project(umpire.x,umpire.z).depth,draw:()=>drawFielder(umpire,seconds)});
  if(!frame.fielders.some(f=>f.id==='bowler')){const b=bowlerFigure();actors.push({depth:project(b.x,b.z).depth,draw:()=>player(b.x,b.z,{bowler:true,run:flight&&state.elapsed<0?run:flight?1-run*.16:.22,ball,deliver:b.deliver,held:b.held,letGo:b.letGo})});}
  const shotTime=ball&&state.shot?ball.duration+state.shot.error:0,sinceRelease=state.shot?(flight?state.elapsed-shotTime:isResult?state.elapsed+state.resultAge-shotTime:0):0,sight=strokePreview(),strokeMs=state.shot?state.elapsed+(isResult?(film?filmTime*1000:state.resultAge):0)-ball.duration:0,shotAge=state.shot?(sight&&!sight.contact&&state.shot.error<0?Cricket.R40.poseAge(ball,state.shot,strokeMs):ball.scoringVersion>=20?BallView.strokeAge(ball,state.shot,state.elapsed,isResult?(film?filmTime*1000:state.resultAge):0):Cricket.BatterRig.released(state.shot.error,sinceRelease)):null,footLead=sight&&shotAge!==null?clamp(strokeMs-shotAge,-200,320):0,miss=sight&&!sight.contact?strokeMiss(ball):null;
  const batterT=isResult&&res?.play?.kind==='through'?(state.elapsed+state.resultAge)/ball.duration:t,avoid=ball?.lengthName==='short'&&(!state.shot||state.shot.mode==='defend'&&(!isResult||!res?.contact))&&ball.contactH>1.45?Cricket.BatterRig.smooth((batterT-.65)/.30)*(1-Cricket.BatterRig.smooth(((isResult?state.resultAge:0)-500)/600)):0;
  const visualBall=film?filmBall(film,filmTime):flight&&state.elapsed>=0?BallView.incoming(ball,state.elapsed):replay&&(!frame.complete||['catch','take','pickup'].includes(frame.event.type)||frame.event.type==='four'&&seconds<=frame.event.time+.75)?BallView.replay(res.play,seconds,state.ballBridge):null,ballTime=film?film.impactMs/1000+filmTime:state.elapsed/1000+(replay?seconds:0),nearBatter=!runningNow&&visualBall&&Math.abs(visualBall.z)<2.2&&Math.abs(visualBall.x)<2;const nearFielder=visualBall&&!nearBatter?frame.fielders.filter(f=>Math.hypot(f.x-visualBall.x,f.z-visualBall.z)<.85&&visualBall.h<2.6).sort((a,b)=>Math.hypot(a.x-visualBall.x,a.z-visualBall.z)-Math.hypot(b.x-visualBall.x,b.z-visualBall.z))[0]?.id:null;if(replay&&(!film||filmTime>=0))drawAirTrail(res,seconds);if(visualBall)ballShadow(visualBall);
  const batterX=-.47*Hand.sign(ball||guideBall());if(!runningNow)actors.push({depth:project(batterX,0).depth,draw:()=>drawBatter(batterX,0,{aim:!flight&&gesture?aim:state.shot||aim,ball:ball||guideBall(),t:batterT,age:salute?1500:avoid||!flight&&gesture?null:shotAge,avoid,salute,visualBall:nearBatter?visualBall:null,ballTime,miss,footLead})});
  if(visualBall&&!nearBatter&&nearFielder==null)actors.push({depth:project(visualBall.x,visualBall.z,visualBall.h).depth,draw:()=>paintBall(visualBall,ballTime)});
  actors.sort((a,b)=>b.depth-a.depth);for(const actor of actors)if(actor.depth>.5)actor.draw();
  if(aim&&aim.mode!=='defend'&&(gesture||state.phase==='ready')){const a=aim.angle*Math.PI/180,p=project(.04,.15,.015),q=project(Math.sin(a)*3,.15+Math.cos(a)*3,.02);if(q.depth>.5){ctx.setLineDash([4,5]);line(ctx,p,q,'#f0f9ad80',1.3);ctx.setLineDash([]);}}
  if(replay){
   const e=frame.event,ep=project(e.x,e.z,e.h),label=frame.complete?(res.dismissalKind==='runOut'&&seconds>=res.decisionTime?'RUN OUT · BAT SHORT':e.type==='lbw'?'LBW · '+res.padEvidence.reason:e.type==='penalty'?res.title:e.type==='dead'?'DEAD BALL · NO LEG BYES':e.type==='take'?'COLLECTED · '+e.name:e.type==='stumps'?'BOWLED':e.type==='catch'?'CAUGHT · '+e.name:e.type==='pickup'?(frame.returned?'RETURNED · ':'FIELDED · ')+e.name:e.type==='six'?'SIX · OVER THE ROPE':'FOUR · REACHES THE ROPE'):null;
   if(label&&!film&&!resultRevealed()&&$('feedbackTitle').textContent!==label)$('feedbackTitle').textContent=label;
  }
  if(deliveryReleased())$('bowlerStyle').textContent=(ball.bowlerProfile?Players.bowlingStyle(ball.bowlerProfile):activeOwner().style||activeType().style)+' · '+speedText(ball.speed);
  drawLight();drawBowlingGuide();drawMap(frame,res);drawBallRead(visualBall,ballTime);if(film){catchTargets=[];drawFilmEvidence(film,filmTime);}else if(replay)drawCatchTargets(frame,res,seconds);else catchTargets=[];

  if(gesture?.surface==='field'&&!bowling()){const r=field.getBoundingClientRect(),sx=gesture.sx-r.left,sy=gesture.sy-r.top,x=gesture.x-r.left,y=gesture.y-r.top;line(ctx,{x:sx,y:sy},{x,y},'#e9ffc9b3',2);circle(ctx,x,y,5,'#edffce');}
  if(flight&&!state.fieldBrief&&!state.shot&&!gesture&&!manualWaiting()){const label=state.elapsed<0?'Bowler approaching':bowling()&&ball.manualBowling?.releaseLabel?releaseText(ball.manualBowling):ball.fullToss?'Full toss':t>=ball.bounceT?{yorker:'Yorker - toes',full:'Full - front foot',good:'Good length',short:'Short - back foot'}[ball.lengthName]:'Watch the release';if($('feedbackTitle').textContent!==label)$('feedbackTitle').textContent=label;const flag=ball.noBall&&deliveryReleased()?'NO BALL · '+(ball.noBallReason==='back'?'BACK FOOT':'OVERSTEPPED'):ball.freeHit?'FREE HIT':'';if($('quality').textContent!==flag)$('quality').textContent=flag;$('quality').hidden=!flag;}

  if(resumeGate>0&&!paused&&$('feedbackTitle').textContent!=='Ready…')$('feedbackTitle').textContent='Ready…';
  renderCelebration();
 }

 function canvasFont(size,score=false){return (score?'400 ':'400 ')+size+'px '+(score?(isTest()?'"Share Tech Mono"':'"Orbitron"'):(isTest()?'"Inter"':'"Russo One"'));}
 function drawPad(){if(bowling()){const w=padSize.w,h=padSize.h,ready=state.phase==='ready',waiting=manualWaiting();pc.clearRect(0,0,w,h);pc.textAlign='center';pc.font=canvasFont(25);pc.fillStyle='#cbb883';pc.fillText('↑',w/2,h*.64);if(h>=80&&(ready||waiting)){pc.font=canvasFont(12);pc.fillStyle='#b9c7bd';pc.fillText(ready?'Swipe the pitch · ↑↓ ball · ←→ aim':'Flick up as the arm comes over',w/2,h*.25,w-20);if(ready)pc.fillText('Hold, then flick up to bowl',w/2,h*.91,w-20);}return;}const w=padSize.w,h=padSize.h,x=w*.5,y=h*.58,c=pc,compact=h<150;c.clearRect(0,0,w,h);const aim=gesture||aimPreview,alpha=gesture?.mode==='loft'?'#e6f9a5':'#c1d6cc';
  c.textAlign='center';c.font=canvasFont(12);const slots=[[0,-32],[.29,-21],[.39,10],[.29,compact?28:35],[-.29,-21],[-.35,10],[-.29,compact?28:35]],guide=Cricket.Strokes.guide(guideBall(),aim?.mode||(state.loftIntent?'loft':'ground')),spots=guide.map(o=>[o.label,...slots[o.slot],o.angle]);
  for(const [text,dx,dy,angle]of spots){const selected=aim&&Math.abs(aim.angle-angle)<22&&aim.mode!=='defend';c.fillStyle=selected?'#edffc4':'#9cb8b180';c.fillText(text,x+dx*w,y+dy);}
  c.strokeStyle='#77928966';c.lineWidth=1;c.beginPath();c.arc(x,y,20,0,Math.PI*2);c.stroke();c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.stroke();
  if(aim){const rad=aim.angle*Math.PI/180,len=aim.mode==='defend'?8:aim.mode==='ground'?lerp(19,46,aim.effort??(gesture?Gesture.effort(gesture):.60)):52,xx=x+Math.sin(rad)*len,yy=y-Math.cos(rad)*len;c.strokeStyle=alpha;c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();circle(c,xx,yy,4.5,alpha);if(gesture){c.strokeStyle='#bdd6a833';c.setLineDash([2,4]);c.beginPath();c.arc(x,y,52,0,Math.PI*2);c.stroke();c.setLineDash([]);}}
 }
 // Quieter, non-periodic impact and applause palette. These are procedural
 // effects, not recordings. The small local stream varies texture only.
 const SoundPalette=(()=>{
  function samples(kind,rate=16000,variant=0){
   const crowd=kind.startsWith('crowd-'),big=/six|hundred|double|trophy|victory/.test(kind),
    duration=crowd?(big?3.4:2.3):kind==='coins'?.8:({nick:.075,middle:.16,bat:.13,glove:.14,turf:.10,stumps:.32}[kind]||.12),
    data=new Float32Array(Math.ceil(rate*duration));let seed=37+variant*7919;
   for(const ch of kind)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
   const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   if(crowd){
    // Scattered handclaps, overlapping at different times. No pitched crowd
    // oscillator, periodic whistle or repeated boo drone.
    const count=Math.round(duration*(big?42:29));
    for(let j=0;j<count;j++){
     const start=Math.floor((.03+random()*(duration-.14))*rate),size=.09+random()*.14,decay=65+random()*65;let low=0;
     for(let i=0;i<rate*.065&&start+i<data.length;i++){const t=i/rate,n=random()*2-1;low+=.24*(n-low);data[start+i]+=(n-low)*Math.exp(-t*decay)*Math.min(1,t/.0015)*size;}
    }
    let bed=0,slow=0;for(let i=0;i<data.length;i++){const t=i/rate,n=random()*2-1;bed+=.08*(n-bed);slow+=.008*(bed-slow);const fade=Math.min(1,t/.28)*Math.min(1,(duration-t)/.75);data[i]=(data[i]+(bed-slow)*.12)*fade;}
   }else if(kind==='coins'){
    for(let j=0;j<3;j++){const start=Math.floor(j*.13*rate),freq=1650+random()*180;for(let i=0;i<rate*.2&&start+i<data.length;i++){const t=i/rate;data[start+i]+=.10*Math.exp(-t*35)*(Math.sin(t*freq*2*Math.PI)+.22*Math.sin(t*freq*2.76*2*Math.PI))*Math.min(1,t/.001);}}
   }else{
    const wood=['middle','bat','nick','stumps'].includes(kind),soft=['glove','turf'].includes(kind),base=kind==='middle'?470:kind==='bat'?730:kind==='nick'?1950:kind==='stumps'?930:145,
     modes=wood?Array.from({length:5},(_,i)=>({f:base*[1,2.37,3.91,5.13,6.83][i]*(.95+random()*.10),a:(kind==='nick'?.055:.12)/(1+i*1.4),d:35+i*19+random()*18})):[];
    let low=0,slow=0;for(let i=0;i<data.length;i++){
     const t=i/rate,n=random()*2-1;low+=(soft?.13:.32)*(n-low);slow+=.035*(low-slow);
     let v=(soft?low*.8:(n-low)*.38+low*.28)*Math.exp(-t*(kind==='nick'?190:soft?65:115));
     for(const m of modes)v+=m.a*Math.sin(t*m.f*2*Math.PI)*Math.exp(-t*m.d);
     if(kind==='stumps'&&t>.06)v+=(n-slow)*.10*Math.exp(-(t-.06)*70);
     data[i]=v*Math.min(1,t/.0008)*Math.min(1,(duration-t)/.018);
    }
   }
   for(let i=0;i<data.length;i++)data[i]=clamp(data[i],-.72,.72);
   return data;
  }
  return{samples};
 })();

 const Sound=(()=>{
  let context=null,master=null,enabled=true,pending=null,result=null,pitchHeard=false,previousTime=null,eventHeard=false,returnHeard=false,celebrationHeard=false;const buffers=new Map(),sources=new Set(),variants=new Map();let volume=.55;
  try{enabled=Platform.storage.get('cricket.sound')!=='off';const saved=Platform.storage.get('cricket.volume');if(saved!==null&&Number.isFinite(+saved))volume=clamp(+saved,0,1);}catch{}
  function label(){const button=$('soundBtn');button.textContent=enabled?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',enabled?'Mute game sounds':'Enable game sounds');$('soundVolume').value=String(Math.round(volume*100));$('soundVolumeValue').textContent=Math.round(volume*100)+'%';$('soundTestBtn').disabled=!enabled;}
  function unlock(preview=false){if(!enabled||paused&&!preview)return Promise.resolve();try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!context){context=new Audio();master=context.createGain();master.gain.value=volume*.65;master.connect(context.destination);}if(context.state!=='running')return context.resume().catch(()=>{});}catch{}}
  function play(kind,volume=1){if(!enabled||!context||context.state!=='running'||!kind)return;try{const variant=(variants.get(kind)||0)%3;variants.set(kind,variant+1);const key=kind+':'+variant;let buffer=buffers.get(key);if(!buffer){const data=SoundPalette.samples(kind,16000,variant);buffer=context.createBuffer(1,data.length,16000);buffer.copyToChannel(data,0);buffers.set(key,buffer);}const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=clamp(volume,0,1)*(kind.startsWith('crowd-')?.65:1);source.connect(gain);gain.connect(master);sources.add(source);source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect();};source.start();}catch{}}
  function toggle(){enabled=!enabled;try{Platform.storage.set('cricket.sound',enabled?'on':'off');}catch{}label();if(enabled&&!paused){unlock();play('middle',.55);}else suspend();}
  function suspend(){for(const source of sources)try{source.stop();}catch{}sources.clear();if(context)context.suspend().catch(()=>{});}
  function reset(){for(const source of sources)try{source.stop();}catch{}sources.clear();pending=null;result=null;previousTime=null;pitchHeard=false;eventHeard=false;returnHeard=false;celebrationHeard=false;}
  function tick(){if(paused||simulating||ceremony||currentFilm()?.review)return;const b=state.pending;if(pending!==b){pending=b;pitchHeard=!b||b.fullToss||state.elapsed>b.duration*b.bounceT;result=null;previousTime=null;eventHeard=false;returnHeard=false;celebrationHeard=false;}
   if(state.phase==='flight'&&b&&!pitchHeard&&state.elapsed>=b.duration*b.bounceT){pitchHeard=true;play('turf',.65);}
   const r=resultPhase()?lastResult():null;if(!r?.play)return;const t=playback(r);if(!result){previousTime=state.resultAge>300?t:0;eventHeard=state.resultAge>300&&t>=r.play.event.time;returnHeard=state.resultAge>300&&t>=(r.play.throw?.breakTime??Infinity);celebrationHeard=!!r.crowdHeard||state.resultAge>300&&t>=(r.decisionTime??r.play.event.time);}result=r;
   if(r.stumpsHitTime!==undefined&&r.stumpsHitTime>previousTime&&r.stumpsHitTime<=t)play('stumps',.65);
   for(const bounce of r.play.bounces||[])if(bounce.time>previousTime&&bounce.time<=t&&bounce.time<r.play.event.time)play('turf',clamp(bounce.impact/14,.15,.70));
   if(!eventHeard&&t>=r.play.event.time){eventHeard=true;const type=r.play.event.type;if(['catch','pickup','take'].includes(type))play('glove',type==='pickup'?.35:.8);if(type==='stumps')play('stumps');if(type==='lbw')play('bat',.25);}
   if(!returnHeard&&r.play.throw&&t>=r.play.throw.breakTime){returnHeard=true;play(r.dismissalKind==='runOut'?'stumps':'glove',.7);}
   if(!celebrationHeard&&t>=(r.decisionTime??r.play.event.time)){celebrationHeard=true;if(!r.crowdHeard){r.crowdHeard=true;const response=Cricket.Crowd.response(r.celebrations);if(response)play('crowd-'+response.kind);persist();}}previousTime=t;
  }
  function setVolume(value){volume=clamp(Number(value)/100,0,1);try{Platform.storage.set('cricket.volume',String(volume));}catch{}if(master)master.gain.value=volume*.65;label();}
  async function preview(){await unlock(true);play('middle',.8);}
  return{unlock,play,toggle,tick,label,suspend,reset,setVolume,preview};
 })();

 // A short, replayable demonstration. It draws its own scene and never bowls
 // a career delivery, changes a score, or asks the match for random numbers.
 let demo=null;
 const demoSteps=[
  {title:'Watch. Swipe. Lift.',text:'Swipe towards your shot. Lift when the ball reaches the bat.',caption:'Lift as the ball reaches the bat'},
  {title:'Hold. Flick. Bowl.',text:'Swipe sideways to aim. Pick a ball. Hold, then flick up as the arm comes over.',caption:'Earlier = fuller · Later = shorter'},
  {title:'Watch the runners.',text:'The first safe run starts for you. Tap Run 2 or Run 3 for more. In the field, tap a wicket when a run-out is on.',caption:'Three runs at most. Boundaries still score 4 or 6'}
 ];
 function openDemo(returnTo='help'){openDialog('demoDialog');demo={step:0,start:performance.now(),returnTo};renderDemo();}
 function renderDemo(){if(!demo)return;const step=demoSteps[demo.step];$('demoStep').textContent=(demo.step+1)+' / 3';$('demoTitle').textContent=step.title;$('demoCopy').textContent=step.text;$('demoCaption').textContent=step.caption;$('demoNextBtn').textContent=demo.step===2?'Let’s play':'Next';$('demoBackBtn').disabled=demo.step===0;$('demoCanvas').setAttribute('aria-label',step.text);drawDemo(performance.now());}
 function finishDemo(){if(!demo)return;const returnTo=demo.returnTo;demo=null;app.tutorialSeen=true;persist();if(returnTo==='help')openDialog('helpDialog');else{closeDialogs();maybeToss();}}
 function drawDemo(now){if(!demo||!$('demoDialog').open)return;const c=$('demoCanvas').getContext('2d'),w=320,h=190,age=reducedMotion?1.75:Math.max(0,(now-demo.start)/1000)%4,u=clamp(age/2.6,0,1);c.clearRect(0,0,w,h);c.fillStyle='#183e33';c.fillRect(0,0,w,h);c.lineCap='round';
  const dot=(x,y,r,colour)=>circle(c,x,y,r,colour),stroke=(a,b,col,width=2)=>line(c,a,b,col,width),text=(v,x,y)=>{c.fillStyle='#ece9db';c.font='12px sans-serif';c.textAlign='center';c.fillText(v,x,y);},finger=(x,y,lift)=>{c.save();c.globalAlpha=lift?.45:1;dot(x,y,13,'#c8a36e');dot(x,y,6,'#f4e6c7');c.restore();};
  c.fillStyle='#b4a076';c.fillRect(133,27,30,133);stroke({x:124,y:41},{x:172,y:41},'#f3eee0');stroke({x:124,y:151},{x:172,y:151},'#f3eee0');
  for(const y of [31,163])for(let i=0;i<3;i++)stroke({x:141+i*6,y},{x:141+i*6,y:y-8},'#f6edda',2);
  if(demo.step===0){
   const t=clamp((age-.15)/1.6,0,1),hit=age>=1.75,x=hit?148+(age-1.75)*72:148,y=hit?149-(age-1.75)*47:lerp(38,149,t);dot(x,y,4,'#f5efe1');dot(127,145,9,'#a4b5c9');
   const swing=reducedMotion?.8:clamp((age-1.52)/.4,0,1),a=lerp(-1.4,.8,swing);stroke({x:131,y:151},{x:131+Math.cos(a)*28,y:151+Math.sin(a)*28},'#e0bc7b',6);
   stroke({x:242,y:153},{x:242,y:85},'#a7c4ae',2);stroke({x:242,y:85},{x:236,y:95},'#a7c4ae',2);stroke({x:242,y:85},{x:248,y:95},'#a7c4ae',2);finger(242,lerp(153,88,clamp(age/1.75,0,1)),hit);text(hit?'Lift':'Swipe',242,177);text('Ball',81,68);stroke({x:98,y:68},{x:134,y:68},'#769885',1);
  }else if(demo.step===1){
   const shoulder={x:72,y:91},theta=lerp(-Math.PI*.8,Math.PI*.6,clamp(age/1.75,0,1)),hand={x:shoulder.x+Math.sin(theta)*30,y:shoulder.y-Math.cos(theta)*30};
   dot(62,67,10,'#d2b294');stroke(shoulder,{x:72,y:129},'#a4b5c9',7);stroke(shoulder,hand,'#d2b294',5);dot(hand.x,hand.y,4,'#f4ecdb');finger(249,lerp(148,80,clamp(age/1.75,0,1)),age>=1.75);stroke({x:249,y:140},{x:249,y:70},'#a7c4ae',2);text(age>=1.75?'Lift':'Hold → flick',249,174);text('Follow the arm',72,158);dot(148,lerp(37,145,clamp((age-1.75)/.9,0,1)),4,'#f5efe1');
  }else{
   const t=reducedMotion?.5:clamp((age-.3)/2.8,0,1);dot(126,lerp(151,41,t),8,'#a4b5c9');dot(177,lerp(41,151,t),8,'#a4b5c9');dot(260,92,8,'#d2b294');dot(251,99,3,'#f5efe1');
   c.strokeStyle='#d8ba79';c.lineWidth=2;for(const y of [31,163]){c.beginPath();c.arc(147,y,17,0,Math.PI*2);c.stroke();}text('Tap a wicket',260,132);text('Play keeps moving',92,181);
  }
 }
 $('demoNextBtn').addEventListener('click',()=>{if(!demo)return;if(demo.step===2)finishDemo();else{demo.step++;demo.start=performance.now();renderDemo();}});
 $('demoBackBtn').addEventListener('click',()=>{if(demo&&demo.step>0){demo.step--;demo.start=performance.now();renderDemo();}});
 $('demoSkipBtn').addEventListener('click',finishDemo);
 $('helpDemoBtn').addEventListener('click',()=>openDemo('help'));

 function guideBall(){return state.pending||{...activeType(),archetype:activeType().id,scoringVersion:career()?17:4,battingHand:career()?Hand.of(state.match.batters[state.match.striker]):'right'};}
 function updateAim(){if(!gesture)return;aimPreview={angle:gesture.angle,mode:gesture.mode,effort:Gesture.effort(gesture)};const name=Shot.describe(gesture.angle,gesture.mode,guideBall()),strength=guideBall().scoringVersion>=8?Cricket.Strokes.strength(name,gesture.mode,aimPreview.effort):gesture.mode==='ground'&&career()?(aimPreview.effort<.45?'push':aimPreview.effort<.8?'firm ground stroke':'full ground stroke'):({defend:'soft hands',ground:'along the ground',loft:'lofted'}[gesture.mode]);$('padLabel').textContent=name+' · '+strength;if(state.phase==='flight'){$('feedbackTitle').textContent=name;$('feedbackDetail').textContent=strength;$('quality').textContent=guideBall().scoringVersion>=8&&['Late cut','Leg glance','Paddle sweep'].includes(name)?'GUIDED':gesture.mode.toUpperCase();$('quality').hidden=false;}renderTools();}
 // Track a single pointer over BOTH playing surfaces. Window listeners retain
 // moves and release beyond either element, including devices without capture.
 // Latch the release before settling the clock, avoiding a frame-boundary race.
 // A run-up gesture can aim, but only the same released ball can consume it.
 function pointerDown(e){if(currentFilm())return;if(banner){if(!paused&&e.isPrimary!==false&&(e.pointerType!=='mouse'||e.button===0)&&e.target.closest?.('#fieldArena,#swipePad')){e.preventDefault();advanceBanner();}return;}const surface=e.target.closest?.('#fieldCanvas,#swipePad');if(surface&&state.fieldBrief&&!paused&&e.isPrimary!==false&&(e.pointerType!=='mouse'||e.button===0)){e.preventDefault();releasePrepared();return;}if(surface&&bowling()&&e.isPrimary!==false&&!e.target.closest?.('button,a,input,select,textarea,dialog,.delivery-brief')&&(e.pointerType!=='mouse'||e.button===0)){if(state.phase==='inPlay'&&surface===field)startCatchTouch(e);else if(state.phase==='ready'&&surface===field)startFieldAim(e);else startBowlingTouch(e,surface);return;}if(!surface||e.isPrimary===false||e.target.closest?.('button,a,input,select,textarea,dialog,.delivery-brief')||paused||ceremony||state.fieldBrief||resumeGate>0||gesture||bowling()||state.phase==='inPlay'||resultPhase()&&autoBat()||state.match.complete||(state.phase==='flight'&&state.shot))return;if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();clock(performance.now(),false);if(state.phase==='flight'&&state.elapsed>state.pending.duration+contactAllowance()){clock(lastFrame,true);return;}gesture={...Gesture.begin(e.pointerId,e.clientX,e.clientY,fieldSize.w,guideBall().scoringVersion>=17?18:guideBall().scoringVersion,state.loftIntent),surface:surface===pad?'pad':'field',ball:state.pending};try{surface.setPointerCapture(e.pointerId);}catch{}updateAim();}
 // Android may bundle the pull-back and reversal into one pointer event.
 function gestureEvent(g,e){for(const sample of [...(e.getCoalescedEvents?.()||[]),e])if(sample.pointerId===g.id&&Number.isFinite(sample.clientX)&&Number.isFinite(sample.clientY))g=Gesture.move(g,g.id,sample.clientX,sample.clientY);return g;}
 function pointerMove(e){if(!gesture||e.pointerId!==gesture.id)return;if(gesture.bowling||gesture.bowlingAim||gesture.catchTap){if(e.cancelable)e.preventDefault();gesture.x=e.clientX;gesture.y=e.clientY;if(gesture.bowlingAim&&state.phase==='ready'){const g=gesture,dx=g.x-g.sx,dy=g.y-g.sy;if(!g.lineSwipe&&!g.ballSwipe){if(Math.abs(dx)>=18&&Math.abs(dx)>Math.abs(dy)*1.15)g.lineSwipe=true;else if(Math.abs(dy)>=18&&Math.abs(dy)>Math.abs(dx)*1.15)g.ballSwipe=true;}if(Math.hypot(g.x-g.hx,g.y-g.hy)>8){g.hx=g.x;g.hy=g.y;g.holdAge=0;}aimNudge(g);}return;}if(e.cancelable)e.preventDefault();gesture=gestureEvent(gesture,e);updateAim();}
 // R41, the owner's decision of 10 December 2026: a stroke let go more than half a second before the ball arrives is a slip
 // of the thumb, not a stroke. It is not played and the batter may go again. Half a second is beyond every contact window
 // and beyond the error a slower ball can draw, so nothing that was ever a real attempt is forgiven.
 const FALSE_START=500;
 function pointerUp(e){if(!gesture||e.pointerId!==gesture.id)return;if(gesture.bowlingAim||gesture.catchTap){if(e.cancelable)e.preventDefault();const g={...gesture,x:e.clientX,y:e.clientY};clearGesture();if(g.catchTap)finishCatchTouch(g);else if(g.lineSwipe&&Math.abs(g.x-g.sx)>=32)shiftBowlingGallery('line',Math.sign(g.x-g.sx));else if(g.ballSwipe&&Math.abs(g.y-g.sy)>=32)shiftBowlingGallery('variation',g.y<g.sy?1:-1);return;}if(gesture.bowling){if(e.cancelable)e.preventDefault();const g={...gesture,x:e.clientX,y:e.clientY};clock(performance.now(),false);clearGesture();if(!paused)releaseBowling(g);return;}if(e.cancelable)e.preventDefault();const g=gestureEvent(gesture,e);clock(performance.now(),false);aimPreview={angle:g.angle,mode:g.mode,effort:Gesture.effort(g)};clearGesture();if(state.phase==='flight'&&!paused&&!state.fieldBrief&&!state.shot&&state.elapsed>=0&&g.ball===state.pending){const released=Gesture.release(g,e.pointerId,e.clientX,e.clientY,state.elapsed,state.pending.duration,state.pending.scoringVersion);if(released.error-(app.timingOffset??0)< -FALSE_START){$('padLabel').textContent=Shot.describe(g.angle,g.mode,state.pending)+' · too early';$('feedbackTitle').textContent='Too early to count';$('feedbackDetail').textContent='Go again as the ball arrives.';$('quality').hidden=true;haptic('light');}else{state.shot={...released,...(recording?{playtestSwipe:{dx:Math.round(g.x-g.sx),dy:Math.round(g.y-g.sy),distance:Math.round(g.distance),backswing:!!g.backswing,surface:g.surface||'field'}}:{}),rawError:released.error,error:released.error-(app.timingOffset??0),...(state.motionVersion>=29?{visualVersion:29}:{})};const ms=Math.round(state.shot.error),limit=state.pending.scoringVersion>=15?Cricket.Contact.window(state.pending,state.match.batters[state.match.striker],state.shot):215;$('padLabel').textContent=Shot.describe(g.angle,g.mode,state.pending)+' · played';$('feedbackTitle').textContent=ms< -limit?'Released too early':ms>limit?'Released too late':'Shot played';$('feedbackDetail').textContent=ms< -limit?'Lift when the ball reaches the bat.':ms>limit?'The ball had already passed the bat.':'Following through…';$('quality').textContent=ms===0?'0 ms · on time':Math.abs(ms)+' ms '+(ms<0?'early':'late');$('quality').hidden=false;shotWriteDeferred=true;clock(lastFrame,true);}}else{$('padLabel').textContent=Shot.describe(g.angle,g.mode,guideBall())+' · ready';if(state.phase==='flight'&&state.elapsed<0){$('feedbackTitle').textContent='Wait for the release';$('quality').hidden=true;}}renderTools();}
 function pointerCancel(e){if(!gesture||e.pointerId!==gesture.id)return;clearGesture();if(state.phase==='flight')openDialog('menuDialog');}
 async function copyText(text){try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true;}}catch{}try{const area=document.createElement('textarea');area.value=text;area.style.position='fixed';area.style.opacity='0';$('shareDialog').append(area);area.select();const ok=document.execCommand('copy');area.remove();return ok;}catch{return false;}}
  // Bowling and fielding controls share the touch surfaces used for batting.
 const manualWaiting=()=>bowling()&&state.phase==='flight'&&!!state.bowlingAction&&!state.bowlingAction.released;
 function bowlingPlan(){const options=Cricket.BowlingControl.options(activeOwner());if(!state.bowlingPlan)state.bowlingPlan={line:0,variation:options[0].name,field:'balanced'};if(!options.some(o=>o.name===state.bowlingPlan.variation))state.bowlingPlan.variation=options[0].name;return state.bowlingPlan;}
 // R39: the plan keeps the ball as a right-hander meets it; `ballName` is what the batter on strike would call it.
 const strikerHand=()=>Hand.of(state.match.batters[state.match.striker]),ballName=(name,hand=strikerHand())=>Cricket.BowlingControl.display(name,hand);
 // Which side of the stumps the bowler runs in on: +1 is the off side of a right-hander. Round the wicket is the other side from the bowling arm's own.
 function runSide(){const b=state.phase==='ready'?null:state.pending;if(b?.releaseX)return Math.sign(b.releaseX);return (activeOwner().arm==='left'?-1:1)*(bowling()&&state.bowlingPlan?.side==='round'?-1:1);}
 function toggleSide(){if(paused||simulating||!bowling()||state.phase!=='ready')return;const plan=bowlingPlan();plan.side=plan.side==='round'?'over':'round';haptic('light');bowlingFormKey='';persist();renderUI();}
 function replaceInnings(m){syncContest({...state.contest,innings:[...state.contest.innings.slice(0,-1),m]});}
 let bowlingFormKey='',catchTargets=[];
 function renderBowling(){
  const active=bowling()&&state.contest.phase==='play',waiting=manualWaiting(),ready=active&&state.phase==='ready',plan=active?bowlingPlan():null;$('bowlingSetup').hidden=!ready;$('bowlingPanel').hidden=!active||state.fieldBrief||!ready;$('bowlingGallery').hidden=$('bowlingPanel').hidden||simulating;$('game').dataset.bowling=String(active);$('game').dataset.bowlingReady=String(ready&&!simulating);
  if(!active)return;const overStarted=state.match.history.some(r=>r.over===Math.floor(state.match.balls/6));$('bowlerChoice').hidden=!ready||overStarted;$('bowlerChoiceTitle').textContent=state.match.balls?'Next over’s bowler':'Opening bowler';const owner=activeOwner(),key=JSON.stringify([state.match.balls,state.match.history.length,owner.name,owner.arm,Hand.of(state.match.batters[state.match.striker]),plan]);if(ready&&key!==bowlingFormKey){bowlingFormKey=key;$('bowlerSelect').replaceChildren();for(const b of Cricket.BowlingControl.eligible(state.match)){const o=document.createElement('option');o.value=String(b.index);o.textContent=b.name+' · '+Match.overs(b.balls)+(state.match.format==='T20'?'/4':'')+' ov';o.disabled=!b.allowed;$('bowlerSelect').append(o);}$('bowlerSelect').value=String(activeBowler());$('bowlerSelect').disabled=state.match.history.some(r=>r.over===Math.floor(state.match.balls/6));renderBowlingGallery();$('fieldSelect').value=plan.field;}
  pad.hidden=viewSetting==='full'||state.fieldBrief||!['ready','flight'].includes(state.phase)||state.phase==='flight'&&!waiting;
  $('bowlingCaption').textContent=simulating?'Simulating · '+Match.overs(state.match.balls)+' overs':owner.name+' · '+owner.style;
  $('bowlingCommentary').textContent=waiting?'Hold. Flick up. Lift as the arm comes over.':ready?'Swipe up or down for the ball, sideways to aim. Hold, then flick up.':state.pending?.manualBowling?.releaseAge!=null?speedText(state.pending.speed)+' · '+(state.pending.manualBowling.releaseLabel||state.pending.lengthName)+' · '+state.pending.variation:'Watch the batter and the field.';
  if(simulateArmed!==null&&(!ready||performance.now()-simulateArmed>=4000))simulateArmed=null;
  $('watchOverBtn').textContent='Simulate over';$('watchOverBtn').disabled=!ready||paused||simulating;$('simInningsBtn').disabled=$('watchOverBtn').disabled;$('simInningsBtn').textContent=simulateArmed!==null?'Tap again to skip the innings':'Simulate innings';$('simInningsBtn').dataset.armed=String(simulateArmed!==null);$('bowlBtn').textContent='Bowl';$('actionCover').hidden=true;
  if(waiting||ready){$('feedbackTitle').textContent=waiting?(state.bowlingAction.running?'Release with the arm':'Ready to bowl'):'Set your delivery';$('feedbackDetail').textContent=waiting?'Earlier is fuller. Later is shorter.':ballName(plan.variation)+' · '+galleryLine().name+(plan.side==='round'?' · round the wicket':'');$('quality').hidden=true;}
  $('strokeLegend').textContent='Swipe up · lift to release';$('padLabel').textContent=waiting?'Follow the bowling arm':'Hold to start · flick up to release';
 }
 // Plan gestures have their own pointer capture and never enter batting or
 // bowling input. A hold on the field/pad begins the selected delivery.
 // R38: the wheel sits over the field. Its buttons are its only touch targets, so a swipe may begin on one,
 // and a tap on one is acted on here because a captured pointer does not reliably click its button.
 let galleryTouch=null,galleryWheelAt=-Infinity,galleryTapAt=-Infinity;
 const galleryActions={previousVariation:['variation',-1],nextVariation:['variation',1],lineLeftBtn:['line',-1],lineRightBtn:['line',1],deliveryUpBtn:['variation',-1],deliveryDownBtn:['variation',1],sideBtn:['side',0]};
 function galleryLines(){return Cricket.BowlingControl.lines(Hand.of(state.match.batters[state.match.striker]));}
 function galleryLine(){const line=bowlingPlan().line;return galleryLines().reduce((best,l)=>Math.abs(l.value-line)<Math.abs(best.value-line)?l:best);}
 function renderBowlingGallery(){const plan=bowlingPlan(),lines=galleryLines(),at=lines.findIndex(l=>l.value===galleryLine().value),items=Cricket.BowlingControl.options(activeOwner()),v=items.findIndex(v=>v.name===plan.variation),hand=Hand.of(state.match.batters[state.match.striker]);
  $('galleryLineName').textContent=lines[at].name;$('galleryLineNeighbours').textContent=[lines[at-1]?'‹ '+lines[at-1].name:'',lines[at+1]?lines[at+1].name+' ›':''].filter(Boolean).join('   ');$('galleryDeliveryName').textContent=ballName(plan.variation,hand);$('galleryDeliveryDetail').textContent=items[v].control+' control'+(/swinger/.test(plan.variation)?' · moves in the air':'');drawAimMap(plan.line,hand);
  // The arrow sits on the side the bowler would move to and points that way. In this view a right-hander's off side is on the left.
  const round=plan.side==='round',to=-runSide()>0?'left':'right';$('bowlingGallery').dataset.switch=to;$('sideBtn').setAttribute('aria-pressed',String(round));$('sideLabel').textContent=round?'Over the wicket':'Round the wicket';$('sideBtn').setAttribute('aria-label',(round?'Go back over the wicket':'Go round the wicket')+'. The bowler moves to the '+to+' of the stumps.');
  $('lineLeftBtn').disabled=at===0;$('lineRightBtn').disabled=at===lines.length-1;$('lineLeftBtn').setAttribute('aria-label','Aim '+(lines[at-1]?.name||'left'));$('lineRightBtn').setAttribute('aria-label','Aim '+(lines[at+1]?.name||'right'));$('bowlingGallery').dataset.hand=hand;$('deliveryUpBtn').disabled=v===0;$('deliveryDownBtn').disabled=v===items.length-1;
  $('deliveryIcon').getContext('2d').clearRect(0,0,48,48);drawDeliveryIcon($('deliveryIcon').getContext('2d'),24,24,22,Cricket.BowlingControl.symbol(activeOwner(),ballName(plan.variation,hand),hand,true));
  for(const [key,index]of [['previousVariation',v-1],['nextVariation',v+1]]){const item=items[index],button=$(key);button.disabled=!item;button.style.visibility=item?'visible':'hidden';$(key+'Name').textContent=item?ballName(item.name,hand):'';const c=$(key+'Icon').getContext('2d');c.clearRect(0,0,48,48);if(item)drawDeliveryIcon(c,24,24,22,Cricket.BowlingControl.symbol(activeOwner(),ballName(item.name,hand),hand,true));}
  $('galleryLineHeading').textContent='AIM · '+(hand==='left'?'LEFT':'RIGHT')+'-HANDER';$('galleryHint').textContent='Swipe up or down for the ball, sideways to aim. Hold to bowl.';
 }
 // The line against the stumps, seen from the bowler's end. Distances are compressed so that all five lines fit.
 function drawAimMap(value,hand){const c=$('aimMap').getContext('2d'),mid=72,x=mid-(hand==='left'?-1:1)*Math.sign(value)*58*Math.pow(Math.abs(value),.62);c.clearRect(0,0,144,80);c.fillStyle='#7f9a8f';c.fillRect(4,70,136,3);c.fillStyle='#efe2bd';for(const k of [-1,0,1])c.fillRect(mid+k*16-4,20,8,50);c.fillRect(mid-22,14,44,6);circle(c,x,48,14,'#0b1c22');circle(c,x,48,11,isTest()?'#c64b4b':'#f9f5e5');}
 function shiftBowlingGallery(axis,delta){if(paused||simulating||!bowling()||state.phase!=='ready')return;if(axis==='side'){toggleSide();return;}const plan=bowlingPlan(),was={...plan};if(axis==='line'){const lines=galleryLines(),at=lines.findIndex(l=>l.value===galleryLine().value);plan.line=lines[clamp(at+delta,0,lines.length-1)].value;}else{const items=Cricket.BowlingControl.options(activeOwner()),at=items.findIndex(v=>v.name===plan.variation);plan.variation=items[clamp(at+delta,0,items.length-1)].name;}if(plan.line!==was.line||plan.variation!==was.variation)haptic('light');persist();renderUI();}
 function endGallery(e,cancel=false){if(!galleryTouch||e.pointerId!==galleryTouch.id)return;const g=galleryTouch;galleryTouch=null;try{$('bowlingGallery').releasePointerCapture(e.pointerId);}catch{}$('galleryLineCard').style.transform='';$('galleryDeliveryCard').style.transform='';if(cancel)return;const dx=e.clientX-g.x,dy=e.clientY-g.y,far=Math.max(Math.abs(dx),Math.abs(dy));if(g.control&&(far<12||far>=32))galleryTapAt=performance.now();if(far<32){if(g.control&&far<12)shiftBowlingGallery(...galleryActions[g.control]);return;}shiftBowlingGallery(g.axis|| (Math.abs(dx)>Math.abs(dy)?'line':'variation'),(g.axis==='line'||!g.axis&&Math.abs(dx)>Math.abs(dy)?dx:-dy)>0?1:-1);}
 $('bowlingGallery').addEventListener('pointerdown',e=>{if(paused||simulating||!bowling()||state.phase!=='ready'||e.isPrimary===false||e.button!==0||galleryTouch)return;e.preventDefault();const control=e.target.closest?.('button');galleryTouch={id:e.pointerId,x:e.clientX,y:e.clientY,axis:null,control:control&&!control.disabled&&galleryActions[control.id]?control.id:null};try{$('bowlingGallery').setPointerCapture(e.pointerId);}catch{}});
 $('bowlingGallery').addEventListener('pointermove',e=>{const g=galleryTouch;if(!g||e.pointerId!==g.id)return;e.preventDefault();const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.axis&&Math.max(Math.abs(dx),Math.abs(dy))>=14)g.axis=Math.abs(dx)>Math.abs(dy)?'line':'variation';if(g.axis)$('gallery'+(g.axis==='line'?'Line':'Delivery')+'Card').style.transform=g.axis==='line'?'translateX('+clamp(dx*.15,-16,16)+'px)':'translateY('+clamp(dy*.15,-7,7)+'px)';});
 $('bowlingGallery').addEventListener('pointerup',e=>endGallery(e));$('bowlingGallery').addEventListener('pointercancel',e=>endGallery(e,true));$('bowlingGallery').addEventListener('lostpointercapture',e=>endGallery(e,true));
 $('bowlingGallery').addEventListener('keydown',e=>{const action={ArrowLeft:['line',-1],ArrowRight:['line',1],ArrowUp:['variation',-1],ArrowDown:['variation',1]}[e.key];if(action){e.preventDefault();shiftBowlingGallery(...action);}});
 $('bowlingGallery').addEventListener('wheel',e=>{if(paused||state.phase!=='ready')return;e.preventDefault();if(performance.now()-galleryWheelAt<180)return;galleryWheelAt=performance.now();const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY),d=horizontal?e.deltaX:e.deltaY;if(d)shiftBowlingGallery(horizontal?'line':'variation',Math.sign(d));},{passive:false});
 field.addEventListener('wheel',e=>{if(paused||simulating||!bowling()||state.phase!=='ready'||state.fieldBrief)return;e.preventDefault();if(performance.now()-galleryWheelAt<180)return;galleryWheelAt=performance.now();const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY),d=horizontal?e.deltaX:e.deltaY;if(d)shiftBowlingGallery(horizontal?'line':'variation',Math.sign(d));},{passive:false});
 for(const [id,axis,direction]of [['previousVariation','variation',-1],['nextVariation','variation',1],['lineLeftBtn','line',-1],['lineRightBtn','line',1],['deliveryUpBtn','variation',-1],['deliveryDownBtn','variation',1],['sideBtn','side',0]])$(id).addEventListener('click',()=>{if(performance.now()-galleryTapAt>=400)shiftBowlingGallery(axis,direction);});
 function renderCatch(){$('catchPanel').hidden=true;if(!state.live||paused||!bowling()||state.phase!=='inPlay')catchTargets=[];}
 function drawCatchTargets(frame,res,time){
  catchTargets=[];if(!bowling()||paused||state.phase!=='inPlay')return;
  if(returnChanceAhead()||runoutChance(res,time)&&Cricket.ReturnControl.available(res,time)){drawReturnTargets(res);return;}
  const choices=Cricket.CatchControl.candidates(res,time),targets=[];
  for(const choice of choices){
   const f=frame.fielders.find(a=>a.id===choice.id);if(!f)continue;
   const p=project(f.x,f.z,.8),radius=clamp(p.unit*.65,22,29);
   if(p.depth>.6&&p.x>=radius&&p.x<=fieldSize.w-radius&&p.y>=radius&&p.y<=fieldSize.h-radius)targets.push({id:f.id,x:p.x,y:p.y,r:radius,ball:state.pending,result:res});
  }
  const pair=targets.length>=2&&Math.hypot(targets[0].x-targets[1].x,targets[0].y-targets[1].y)>targets[0].r+targets[1].r+4;
  const legacy=res.play.controlVersion!==40,visible=legacy?targets:pair?targets.slice(0,2):[];
  const hint=$('feedbackDetail');if(!visible.length){if(hint.textContent.startsWith('Tap a ringed fielder'))hint.textContent='Watch the fielder and the ball.';return;}
  hint.textContent='Tap a ringed fielder to call the catch.';replaySpeed=1;
  const selected=res.play.catchAttempt?.id??res.play.event.chaser?.id??res.play.event.id;
  ctx.save();for(const t of visible){const active=String(t.id)===String(selected);ctx.strokeStyle=active?'#f1d589':'#e9f0e4';ctx.lineWidth=active?2.5:1.5;ctx.beginPath();ctx.arc(t.x,t.y,t.r,0,Math.PI*2);ctx.stroke();catchTargets.push(t);}ctx.restore();
 }
 function startCatchTouch(e){if(paused||gesture||resumeGate>0||!state.live)return;const rect=field.getBoundingClientRect(),x=(e.clientX-rect.left)*fieldSize.w/rect.width,y=(e.clientY-rect.top)*fieldSize.h/rect.height,target=catchTargets.filter(p=>p.ball===state.pending&&p.result===state.live&&Math.hypot(p.x-x,p.y-y)<=p.r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(!target)return;e.preventDefault();gesture={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,surface:'field',catchTap:true,target:target.id,returnEnd:target.end,ball:state.pending,result:state.live};try{field.setPointerCapture(e.pointerId);}catch{}}
 function finishCatchTouch(g){if(paused||state.phase!=='inPlay'||g.ball!==state.pending||g.result!==state.live||Math.hypot(g.x-g.sx,g.y-g.sy)>18)return;if(g.returnEnd!==undefined){chooseReturn(g.returnEnd);return;}clock(performance.now());if(state.phase!=='inPlay')return;const changed=Cricket.CatchControl.choose(state.live,state.pending,g.target,playback());if(changed===state.live)return;state.live=changed;replaySpeed=1;state.live.celebrations=Cricket.Crowd.events(state.match,state.live);persist();renderCatch();renderReturn();renderTools();}
 function renderReturn(){const waiting=!paused&&returnChoiceWaiting(),ahead=!paused&&!waiting&&returnChanceAhead(),show=waiting||ahead;$('returnPanel').hidden=!show;
  if(!show){if(/^Run-out chance/.test($('feedbackDetail').textContent))$('feedbackDetail').textContent='Watch the return.';return;}
  const p=state.live.play,c=p.returnChoice,chosen=returnIntent?.result===state.live?returnIntent.end:null;
  $('returnTitle').textContent=ahead?'Run-out chance coming':'Run-out chance!';$('returnHint').textContent=chosen!==null?'Throwing to the '+(chosen?'bowler':'striker')+'’s end at the pickup.':ahead?'Pick an end now, or wait for the pickup.':'Pick an end. Play keeps moving.';
  $('returnStrikerBtn').setAttribute('aria-pressed',String(chosen===0));$('returnBowlerBtn').setAttribute('aria-pressed',String(chosen===1));
  $('returnTimer').style.width=Math.round(100*(ahead?1:clamp((c.deadline-playback())/(c.deadline-p.event.time),0,1)))+'%';
  $('feedbackDetail').textContent=ahead?'Run-out chance coming. Pick an end.':'Run-out chance! Tap a wicket. Play keeps moving.';
 }
 function applyReturn(end){const r=Cricket.ReturnControl.choose(state.live,end,playback());if(r===state.live)return;state.live=r;replaySpeed=1;state.live.celebrations=Cricket.Crowd.events(state.match,r);haptic('medium');persist();renderReturn();renderTools();}
 function chooseReturn(end){if(currentFilm()||paused||![0,1].includes(end))return;clock(performance.now());if(returnChoiceWaiting())applyReturn(end);else if(returnChanceAhead()){returnIntent={result:state.live,end};haptic('light');renderReturn();}}
 function drawReturnTargets(res){const chosen=returnIntent?.result===res?returnIntent.end:null,pulse=reducedMotion?0:.5+.5*Math.sin(visualClock/140),spots=[0,1].map(end=>({end,...project(0,Rules.wickets[end],.65)})).filter(p=>p.depth>.5).map(p=>({end:p.end,x:clamp(p.x,34,fieldSize.w-34),y:clamp(p.y,34,fieldSize.h-34)}));
  // From the outfield the two wickets can sit on top of each other: keep the targets a clear tap apart.
  if(spots.length===2){let dx=spots[1].x-spots[0].x,dy=spots[1].y-spots[0].y;if(!dx&&!dy)dy=1;const d=Math.hypot(dx,dy),push=(62-d)/2;if(push>0)for(const [spot,side]of [[spots[0],-1],[spots[1],1]]){spot.x=clamp(spot.x+side*dx/d*push,34,fieldSize.w-34);spot.y=clamp(spot.y+side*dy/d*push,34,fieldSize.h-34);}}
  ctx.save();for(const {end,x,y}of spots){const picked=chosen===end;circle(ctx,x,y,27,picked?'#f0d6a3':'#12392edb');ctx.strokeStyle='#f0d6a3';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,27,0,Math.PI*2);ctx.stroke();if(chosen===null){ctx.globalAlpha=.55*(1-pulse);ctx.beginPath();ctx.arc(x,y,27+pulse*9,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}ctx.fillStyle=picked?'#12291f':'#fff1ce';ctx.textAlign='center';ctx.font=canvasFont(9);ctx.fillText(end===0?'STRIKER':'BOWLER',x,y+3);catchTargets.push({id:'return-'+end,end,x,y,r:30,ball:state.pending,result:res});}ctx.restore();}
 $('returnStrikerBtn').addEventListener('click',()=>chooseReturn(0));$('returnBowlerBtn').addEventListener('click',()=>chooseReturn(1));
 function startFieldAim(e){if(paused||simulating||resumeGate>0||gesture||state.fieldBrief||state.contest.phase!=='play')return;e.preventDefault();clock(performance.now(),false);gesture={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,surface:'field',bowlingAim:true,holdAge:0,lineSwipe:false,ballSwipe:false,hx:e.clientX,hy:e.clientY};try{field.setPointerCapture(e.pointerId);}catch{}Sound.unlock();}
 function startBowlingTouch(e,surface){
  if(paused||simulating||state.fieldBrief||resumeGate>0||gesture||!bowling()||state.contest.phase!=='play'||!['ready','flight'].includes(state.phase))return false;
  if(state.phase==='ready')nextBall();if(!manualWaiting()||state.fieldBrief)return false;
  e.preventDefault();clock(performance.now(),false);state.bowlingAction.running=true;state.bowlingAction.age=0;gesture={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,surface:surface===pad?'pad':'field',bowling:true,ball:state.pending};try{surface.setPointerCapture(e.pointerId);}catch{}Sound.unlock();renderBowling();return true;
 }
 function releaseBowling(g){const a=state.bowlingAction;if(!a||a.released||g.ball!==state.pending)return;const upward=g.sy-g.y,travel=Math.hypot(g.x-g.sx,g.y-g.sy);if(upward<18||travel<24||a.age<450){a.running=false;a.age=0;state.elapsed=-850;$('feedbackTitle').textContent='Swipe up through the action';$('feedbackDetail').textContent='Hold. Flick up as the arm comes over.';return;}
  const root=bowlerWorld(),pose=Cricket.FielderRig.pose({id:'bowler',...root,bowling:true,moving:true,bowlingPhase:Cricket.BowlingControl.phase(a.age),delivery:state.pending},Cricket.BowlingControl.phase(a.age)*2),hand=pose.wrists[state.pending.arm==='left'?0:1];state.pending=Cricket.BowlingControl.release(state.pending,a.age,app.bowlingOffset||0);state.pending.releaseX=root.x+hand.x;state.pending.releaseH=hand.y;state.pending.manualBowling.root=root;a.released=true;a.running=false;state.elapsed=0;haptic('light');state.botInput=Opposition.input(state.match,state.pending,state.contest);syncContest(Contest.withPrepared(state.contest,state.botInput.rngState));state.shot=null;shotWriteDeferred=true;lastFrame=performance.now();renderUI();
 }
 // The names remain fixed while the marker moves. No length text sits on the pitch.
 function drawDeliveryIcon(c,x,y,size,symbol){c.save();c.translate(x,y);c.scale(size/22,size/22);circle(c,-8,8,8,'#b94740');c.strokeStyle='#f0d7ad';c.lineWidth=1;c.beginPath();c.moveTo(-10,1);c.quadraticCurveTo(-4,8,-10,15);c.stroke();c.strokeStyle='#ecd39e';c.fillStyle='#ecd39e';c.lineWidth=2;c.lineCap='round';const d=symbol.direction||0;c.beginPath();c.moveTo(-1,11);
  let ex=d*15,ey=-15;if(symbol.kind==='swing')c.quadraticCurveTo(-d*6,-10,ex,ey);else if(symbol.kind==='turn'){c.lineTo(-1,-2);c.lineTo(ex,ey);}else if(symbol.kind==='dip'){ex=12;ey=0;c.quadraticCurveTo(0,-28,ex,ey);}else if(symbol.kind==='seam'){c.lineTo(3,-1);c.lineTo(-2,-6);c.lineTo(ex,ey);}else{c.lineTo(ex,ey);}c.stroke();const head=symbol.kind==='dip'?Math.PI/2:Math.atan2(ey-(symbol.kind==='turn'?-2:2),ex+1);c.beginPath();c.moveTo(ex,ey);c.lineTo(ex-Math.cos(head-.5)*6,ey-Math.sin(head-.5)*6);c.lineTo(ex-Math.cos(head+.5)*6,ey-Math.sin(head+.5)*6);c.closePath();c.fill();if(symbol.kind==='slow'){c.beginPath();c.arc(10,7,6,0,Math.PI*2);c.stroke();line(c,{x:10,y:3},{x:10,y:7},'#ecd39e',1);line(c,{x:10,y:7},{x:13,y:9},'#ecd39e',1);}c.restore();}
 // R38: the plan is read on the pitch. An arrow runs from the bowler to the line aimed at, and its far end bends
 // the way the ball is meant to move. The bend is drawn larger than life so that it reads on a phone. Length is
 // set by the release, and the arrow never includes the bowler's error.
 function drawAim(ball,line,hand,strong){const sign=hand==='left'?-1:1,symbol=Cricket.BowlingControl.symbol(ball,ball.variation,hand,state.phase==='ready'||ball.manualBowling?.frame==='world'),move=-(symbol.direction||0),x0=state.phase==='ready'?Cricket.BowlingControl.releaseX(ball.arm,Cricket.Strokes.spin(ball),state.bowlingPlan?.side):state.pending?.releaseX??.43,pts=[];
  for(let i=0;i<=24;i++){const t=i/24,z=lerp(16.2,.42,t),p=project(lerp(x0,line*sign,t)+(symbol.kind==='swing'?move*.55*t*t:symbol.kind==='turn'?move*.5*clamp((5.3-z)/4.88,0,1):0),z,.03);if(p.depth>.6)pts.push(p);}
  if(pts.length<4)return;const end=pts.at(-1),before=pts.at(-4),a=Math.atan2(end.y-before.y,end.x-before.x),gold=strong?'#f1d589':'#f1d589cc';ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(const [colour,width]of [['#0b1c22b0',7],[gold,3.5]]){ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.setLineDash(symbol.kind==='slow'&&width<5?[8,7]:[]);ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke();}
  ctx.setLineDash([]);ctx.fillStyle=gold;ctx.strokeStyle='#0b1c22b0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(end.x+Math.cos(a)*11,end.y+Math.sin(a)*11);ctx.lineTo(end.x+Math.cos(a+2.4)*10,end.y+Math.sin(a+2.4)*10);ctx.lineTo(end.x+Math.cos(a-2.4)*10,end.y+Math.sin(a-2.4)*10);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 }
 function drawBowlingGuide(){const ready=bowling()&&state.phase==='ready';if((!ready&&!manualWaiting())||state.fieldBrief)return;const striker=Hand.of(state.match.batters[state.match.striker]);
  if(ready){const plan=bowlingPlan();drawAim({...activeOwner(),variation:ballName(plan.variation,striker)},plan.line,striker,true);return;}
  const ball=state.pending,age=state.bowlingAction.age,w=fieldSize.w,h=fieldSize.h,phase=Cricket.BowlingControl.phase(age),spin=Cricket.Strokes.spin(ball),length=Cricket.BowlingControl.lengthAt(age-(app.bowlingOffset||0),ball.manualBowling.version);
  if(!state.bowlingAction.running)drawAim(ball,ball.manualBowling.line,striker,false);if(app.bowlingGuide!==false){const at={x:ball.manualBowling.line*Hand.sign(state.pending),z:Math.max(0,length)};groundOval(ctx,at.x,at.z,.28,.4,'#f1d5899c');}
  const height=Math.min(204,h-24),left=8,top=clamp(h*.30,12,Math.max(12,h-height-12)),x=left+48;ctx.save();ctx.fillStyle='#102b30dc';ctx.fillRect(left,top,100,height);drawDeliveryIcon(ctx,x,top+23,18,Cricket.BowlingControl.symbol(ball,ball.variation,striker,ball.manualBowling?.frame==='world'));ctx.textAlign='center';ctx.fillStyle='#f0d6a3';ctx.font=canvasFont(12);ctx.fillText(ball.variation,x,top+48,94);
  const y=top+76,theta=phase*Math.PI*2,hand={x:x+Math.sin(theta)*19,y:y-Math.cos(theta)*19};ctx.strokeStyle='#c8d6bd55';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,21,-Math.PI,0);ctx.stroke();line(ctx,{x,y:y+22},{x,y},'#e1c283',4);line(ctx,{x,y},hand,'#f3d5aa',4);circle(ctx,hand.x,hand.y,3,isTest()?'#c64b4b':'#f9f5e5');circle(ctx,x-11,y+5,5,'#ecd0ad');ctx.fillStyle='#fff2d8';ctx.font=canvasFont(12);ctx.fillText('SWIPE UP · LIFT',x,y+38,94);
  if(app.bowlingGuide!==false){const sy=y+53,span=Math.max(38,top+height-12-sy),labels=spin?[[-1,'Full toss'],[2.3,'Full'],[5.3,'Good length'],[10.8,'Drag down']]:[[-1,'Full toss'],[2.3,'Full'],[5.3,'Good length'],[10.8,'Short']];ctx.font=canvasFont(12);ctx.textAlign='left';ctx.fillStyle='#cbd6c7';const py=len=>sy+clamp((len+1)/11.8,0,1)*span;line(ctx,{x:left+8,y:sy},{x:left+8,y:sy+span},'#718f835e',2);for(const [len,label]of labels)ctx.fillText(label,left+18,py(len)+3);circle(ctx,left+8,py(length),3.5,'#f0d6a3');}ctx.restore();
 }
 // R38: say so when the ball did not go where it was aimed.
 function releaseText(c){const name=l=>({yorker:'Yorker',full:'Full',good:'Good length',short:'Short'})[l]||l,landed=name(c.releaseLabel),aimed=name(c.intendedLabel||c.releaseLabel),e=c.execution;if(e?.slip==='leg')return 'Slipped · down leg';if(e?.slip==='wide')return 'Slipped · wide of off';if(e?.slip)return 'Slipped · '+landed.toLowerCase();return aimed!==landed?landed+' · aimed '+aimed.toLowerCase():landed;}
 function drawAirTrail(res,time){if(app.ballTrail===false||!res?.play||time>=res.play.event.time)return;const points=Cricket.FlightInfo.trail(res.play,time);ctx.save();for(let i=1;i<points.length;i++){ctx.globalAlpha=points[i].alpha*.36;worldLine(ctx,points[i-1],points[i],'#fbf0c7',Math.max(1,Math.min(2.2,project(points[i].x,points[i].z,points[i].h).unit*.06)));}ctx.restore();}
 function bowlingCamera(){const b=state.phase==='ready'?null:state.pending,owner=activeOwner(),arm=b?.arm||owner.arm;return{...Cricket.BowlingControl.camera(arm),x:runSide()*1.05};}
 function maybeToss(){if(!career()||!state.needsToss||!Cricket.Toss.available(state.contest)||state.pending)return false;openDialog('tossDialog');renderToss();return true;}
 // R41: the pitch report and the forecast are read before the coin goes up, and stay a tap away until the choice is made.
 // The report is not then repeated as a banner before the first ball. Which toss has been briefed is not saved.
 let tossRevealAt=0,tossBriefed=null;
 function revealToss(){if(!state.toss30||state.toss30.revealed)return;state.toss30.revealed=true;tossRevealAt=0;persist();renderToss();}
 function renderToss(){
  const t=state.toss30,revealed=!!t&&(t.revealed||t.seen),brief=!t?.choice&&tossBriefed!==state.contest.seed;
  $('tossBrief').hidden=!brief;$('tossCall').hidden=brief;$('tossTitle').textContent=brief&&!t?'Before the toss':'The toss';$('tossReportBtn').hidden=!!t?.choice;$('tossBriefBtn').textContent=t?'Back to the toss':'To the toss';
  if(brief){$('tossVenue').textContent=venue().name+(isTest()?' · Day 1':' · T20');pitchInto('tossSurface','tossLines','tossBall');$('tossForecast').replaceChildren(...forecastTiles());}
  else{const r=Cricket.Conditions.report(state.match),f=Cricket.Rain.forecast(state.contest),later=Math.max(0,...f.slice(1).map(x=>x.rain));$('tossConditions').textContent=t?.choice?'':measureText(r.surface+' · '+r.sky+(f.length?' Rain '+f[0].rain+'%'+(later>f[0].rain?', '+later+'% later':'')+'.':''));}
  for(const id of ['headsBtn','tailsBtn'])$(id).hidden=!!t;
  if(t&&!revealed&&!tossRevealAt)tossRevealAt=performance.now()+(reducedMotion?300:1800);
  $('tossCoin').dataset.face=t?.face||'heads';$('tossCoin').dataset.revealed=String(!!revealed);$('tossCoin').dataset.called=String(!!t);$('tossCoin').setAttribute('aria-label',revealed?t.face:'Coin');
  $('tossCoin').className='toss-coin'+(t&&!revealed&&!reducedMotion?' toss-flip':'');
  $('tossText').textContent=!t?'Call heads or tails.':!revealed?'Coin in the air…':state.contest.teams[t.winner].name+' win the toss'+(t.choice?' and choose to '+t.choice+'.':'. Choose what to do.');
  $('tossDecision').hidden=!revealed||!!t.choice;$('tossContinueBtn').hidden=!revealed||!t.choice;
  for(const id of ['tossBatBtn','tossBowlBtn','tossContinueBtn'])$(id).disabled=!revealed;
 }
 function callToss(call){if(!paused||!state.needsToss||state.toss30)return;tossBriefed=state.contest.seed;tossRevealAt=0;state.toss30=Cricket.Toss.call(state.contest,call);if(state.toss30.choice)syncContest(Cricket.Toss.choose(state.contest,state.toss30,state.toss30.choice));persist();renderToss();}
 function chooseToss(choice){if(!paused||!state.toss30?.revealed||state.toss30.choice)return;state.toss30.choice=choice;syncContest(Cricket.Toss.choose(state.contest,state.toss30,choice));persist();renderToss();}
 function finishToss(){if(!state.toss30?.choice||!state.toss30.revealed)return;state.toss30.seen=true;state.needsToss=false;if(tossBriefed===state.contest.seed)state.banners={...bannerMarks(),pitch:true};persist();closeDialogs();}
 $('bowlerSelect').addEventListener('change',()=>{if(!bowling()||state.phase!=='ready')return;try{replaceInnings(Cricket.BowlingControl.choose(state.match,Number($('bowlerSelect').value)));state.bowlingPlan=null;bowlingFormKey='';persist();renderUI();}catch(e){$('feedbackDetail').textContent=e.message;}});
 $('fieldSelect').addEventListener('change',()=>{if(!bowling()||state.phase!=='ready'||paused)return;bowlingPlan().field=$('fieldSelect').value;persist();renderUI();});
 $('bowlingGuideToggle').addEventListener('change',()=>{app.bowlingGuide=$('bowlingGuideToggle').checked;persist();});$('ballTrailToggle').addEventListener('change',()=>{app.ballTrail=$('ballTrailToggle').checked;persist();});
 for(const [id,delta]of [['bowlingMinusBtn',-10],['bowlingPlusBtn',10],['bowlingResetBtn',0]])$(id).addEventListener('click',()=>{if(!paused)return;app.bowlingOffset=delta?clamp((app.bowlingOffset||0)+delta,-200,200):0;persist();renderSettings();});
 $('headsBtn').addEventListener('click',()=>callToss('heads'));$('tailsBtn').addEventListener('click',()=>callToss('tails'));$('tossBatBtn').addEventListener('click',()=>chooseToss('bat'));$('tossBowlBtn').addEventListener('click',()=>chooseToss('bowl'));$('tossContinueBtn').addEventListener('click',finishToss);$('tossBriefBtn').addEventListener('click',()=>{if(!state.needsToss)return;tossBriefed=state.contest.seed;renderToss();});$('tossReportBtn').addEventListener('click',()=>{if(!state.needsToss||state.toss30?.choice)return;tossBriefed=null;renderToss();});

 $('shareBtn').addEventListener('click',()=>openDialog('shareDialog'));
 $('shareGameBtn').addEventListener('click',async()=>{if(navigator.share){try{await navigator.share({title:'Cricket · The crease',text:'Try this cricket game and tell me what needs fixing.',url:GAME_URL});$('shareStatus').textContent='';return;}catch(e){if(e.name==='AbortError')return;}}$('shareStatus').textContent=await copyText(GAME_URL)?'Game link copied. Send it to your friends.':'Select and copy the game link above.';});
 $('copyLinkBtn').addEventListener('click',async()=>{$('shareStatus').textContent=await copyText(GAME_URL)?'Game link copied.':'Select and copy the game link above.';});
 $('copyTestBtn').addEventListener('click',async()=>{const r=lastResult(),m=state.match,report={build:40,shell:Platform.shell,format:m.format,seed:career()?state.contest.seed:m.seed,innings:career()?state.contest.innings.length:1,overs:Match.overs(m.balls),bowler:state.pending?.archetype,delivery:state.pending,shot:state.shot,testCase:resultPhase()?{...state.testCase,commands:r?.play?.running?.commands||state.testCase?.commands||[]}:{ball:state.pending,input:state.shot,seed:m.rngState,batter:{attributes:m.batters[m.striker].attributes},field:activeField()},result:r?{runs:r.runs,wicket:r.wicket,quality:r.quality,contactGrade:r.contactGrade,edgeType:r.edgeType,timingWindow:r.timingWindow,angle:r.angle,exitSpeed:r.exitSpeed,event:r.play?.event}:null,screen:{width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio,renderScale:renderScale(),graphics:graphicsSetting}};$('shareStatus').textContent=await copyText(JSON.stringify(report,null,2))?'Ball details copied. Send them with your feedback.':'Copy failed. A screen recording and the over number will help.';});
 $('reducedMotionToggle').addEventListener('change',e=>{reducedMotion=e.target.checked;motionOverride=reducedMotion?'reduced':'calm';try{Platform.storage.set('cricket.motion',motionOverride);}catch{}renderSettings();});
 motionPreference?.addEventListener?.('change',e=>{if(!motionOverride){reducedMotion=e.matches;renderSettings();}});
 $('hapticsToggle').addEventListener('change',e=>{hapticsOn=!!e.target.checked;try{Platform.storage.set('cricket.haptics',hapticsOn?'on':'off');}catch{}if(hapticsOn)testHaptics();else Platform.haptics.stop();renderSettings();});
 function testHaptics(){
  $('hapticsStatus').textContent='Testing vibration…';
  // The browser reports only that it accepted the request. Android then drops it when the ringer is on Silent or
  // Do Not Disturb, when system haptics are off, in Battery Saver, or inside another app's frame.
  Platform.haptics.pulse('test',ok=>{$('hapticsStatus').textContent=ok?'Test sent. No buzz? On the phone, check in this order: 1. The ringer is not on Silent or Do Not Disturb. 2. Settings › Sound & vibration › Vibration & haptics is on, with Touch feedback and Media vibration above zero. 3. Battery Saver is off. 4. The game is open as its own Chrome tab.':'Vibration was blocked by the browser. Open the game as its own tab in Chrome, tap the screen once, then try again.';});
 }
 $('hapticsTestBtn').addEventListener('click',testHaptics);
 $('graphicsSelect').addEventListener('change',e=>setGraphics(e.target.value));
 $('timingMinusBtn').addEventListener('click',()=>{if(paused)setTimingOffset((app.timingOffset??0)-10);});
 $('timingPlusBtn').addEventListener('click',()=>{if(paused)setTimingOffset((app.timingOffset??0)+10);});
 $('timingResetBtn').addEventListener('click',()=>{if(paused)setTimingOffset(0);});
 $('applyTimingBtn').addEventListener('click',()=>{if(timingOfferPending())setTimingOffset(state.timingLearning.proposal);});
 $('dismissTimingBtn').addEventListener('click',dismissTimingOffer);
 $('soundVolume').addEventListener('input',e=>Sound.setVolume(e.target.value));$('soundTestBtn').addEventListener('click',()=>Sound.preview());$('soundBtn').addEventListener('click',()=>Sound.toggle());Sound.label();document.addEventListener('pointerdown',()=>{Sound.unlock();Platform.keep();},{capture:true,passive:true});
 $('game').addEventListener('pointerdown',pointerDown,{passive:false});window.addEventListener('pointermove',pointerMove,{passive:false,capture:true});window.addEventListener('pointerup',pointerUp,{passive:false,capture:true});window.addEventListener('pointercancel',pointerCancel,true);
 for(const element of [field,pad])element.addEventListener('contextmenu',e=>e.preventDefault());
 $('fullScreenToggle').addEventListener('change',e=>chooseDisplay(e.target.checked));$('readyBallBtn').addEventListener('click',releasePrepared);$('deliveryBrief').addEventListener('click',e=>{if(!e.target.closest?.('button'))releasePrepared();});$('profileSaveBtn').addEventListener('click',saveProfile);$('tossCoin').addEventListener('animationend',e=>{if(e.animationName==='toss35')revealToss();});$('restartMatchBtn').addEventListener('click',()=>askRestart('match'));$('restartGameBtn').addEventListener('click',()=>askRestart('game'));$('confirmRestartBtn').addEventListener('click',confirmRestart);$('cancelRestartBtn').addEventListener('click',()=>{restartKind=null;openDialog('settingsDialog');});
 document.addEventListener('fullscreenchange',fullscreenChanged);
 $('filmSkip').addEventListener('click',()=>{if(!paused&&currentFilm())endWicketFilm();});
 $('resultSkipBtn').addEventListener('click',()=>finishCeremony());
 $('trophyReplayBtn').addEventListener('click',()=>{if(!leagueTitle())return;closeDialogs();beginCeremony('trophy');});
 $('runBtn').addEventListener('click',()=>runningCommand('run'));$('holdBtn').addEventListener('click',()=>runningCommand('hold'));
 $('groundShotBtn').addEventListener('click',()=>chooseHeight(false));$('loftShotBtn').addEventListener('click',()=>chooseHeight(true));$('fastForwardBtn').addEventListener('click',toggleReplaySpeed);
 $('bowlBtn').addEventListener('click',()=>nextBall());$('watchOverBtn').addEventListener('click',()=>simulateInnings(true));
 // Skipping a whole innings cannot be undone, so it takes two taps within four seconds.
 $('simInningsBtn').addEventListener('click',()=>{const now=performance.now();if(simulateArmed!==null&&now-simulateArmed<4000){simulateArmed=null;return simulateInnings(false);}simulateArmed=now;renderBowling();});$('pauseSimBtn').addEventListener('click',()=>{paused=true;state.watchUntil=0;});
 const opens={recordBtn:'recordDialog',pitchBtn:'pitchDialog',forecastBtn:'forecastDialog',leagueShopBtn:'shopDialog',shopBtn:'shopDialog',playersBtn:'playersDialog',settingsBtn:'settingsDialog',menuBtn:'menuDialog',menuHelpBtn:'helpDialog',menuScoreBtn:'scoreDialog',newGameBtn:'setupDialog',leagueBtn:'leagueDialog',declareBtn:'confirmDialog'};for(const [id,dialog]of Object.entries(opens))$(id).addEventListener('click',()=>openDialog(dialog));
 for(const id of ['resumeBtn','settingsResumeBtn','helpDoneBtn','scoreContinueBtn','profilesDoneBtn','cancelDeclareBtn'])$(id).addEventListener('click',closeDialogs);$('shopDoneBtn').addEventListener('click',closeShop);document.querySelectorAll('.close-dialog').forEach(b=>b.addEventListener('click',()=>b.closest('#shopDialog')?closeShop():closeDialogs()));dialogs().forEach(d=>d.addEventListener('cancel',e=>{e.preventDefault();if(d.id==='demoDialog')finishDemo();else if(d.id==='shopDialog')closeShop();else closeDialogs();}));
 $('profileTeam').addEventListener('change',()=>{$('profilePlayer').value='0';renderProfiles();});$('profilePlayer').addEventListener('change',()=>renderProfiles());
 $('pitchBackBtn').addEventListener('click',()=>openDialog('menuDialog'));
 $('forecastBackBtn').addEventListener('click',()=>openDialog('menuDialog'));
 $('startInningsBtn').addEventListener('click',startSeason);document.querySelectorAll('input[name="matchFormat"]').forEach(e=>e.addEventListener('change',setupOptions));$('nextFixtureBtn').addEventListener('click',nextFixture);$('scoreInnings').addEventListener('change',e=>{scoreIndex=Number(e.target.value);renderScore();});
 $('confirmDeclareBtn').addEventListener('click',()=>{if(canDeclare())declareCurrent();closeDialogs();});
 for(const [id,enforce]of [['enforceBtn',true],['batAgainBtn',false]])$(id).addEventListener('click',()=>{syncContest(Contest.chooseFollowOn(state.contest,enforce));persist();closeDialogs();});
 $('legacyBtn').addEventListener('click',()=>{if(!app.legacy)return;hideCeremony();Sound.reset();app.active='LEGACY';state=app.legacy;gesture=null;aimPreview=null;persist();closeDialogs();});
 $('exportBtn').addEventListener('click',()=>{persist();$('statusMessage').textContent=Platform.saveFile('cricket-career-'+app.active.toLowerCase()+'.json',JSON.stringify(pack(),null,2))?'Save exported.':'Export failed. Try again or copy the save another way.';});
 $('importBtn').addEventListener('click',()=>{$('fileInput').value='';$('fileInput').click();});$('fileInput').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>12000000)throw Error('This save is too large.');const raw=JSON.parse(await file.text());let imported;if(raw.schema===5)imported=CareerSave.validate(raw);else imported={...app,active:'LEGACY',legacy:Save.validate(raw)};try{Platform.storage.set('cricket.before-import',JSON.stringify(pack()));}catch{}hideCeremony();Sound.reset();app=imported;state=app.active==='LEGACY'?app.legacy:app.sessions[app.active];gesture=null;aimPreview=null;paused=true;persist();renderUI();$('statusMessage').textContent='Save imported. Continue when ready.';}catch(error){$('statusMessage').textContent=(error instanceof SyntaxError?'That file is not valid JSON.':error.message)+' Your progress is unchanged.';}});
 // App switching and interruptions: pause and write the save as the app leaves the foreground.
 // On return the match waits behind the menu; audio resumes from the player's next tap.
 function leaveForeground(){Platform.haptics.stop();pause();if(!dialogs().some(d=>d.open))openDialog('menuDialog');}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveForeground();else{lastFrame=performance.now();Platform.refresh();}});
 window.addEventListener('pagehide',persist);document.addEventListener('freeze',()=>{persist();Sound.suspend();});
 Platform.on('pause',leaveForeground);
 // Hardware back: close the open dialog, otherwise pause. Decisions that must be made stay open;
 // detail.handled tells the shell whether to leave the app instead.
 Platform.on('back',detail=>{const open=dialogs().find(d=>d.open),blocking=['setupDialog','recoveryDialog','tossDialog','followDialog'];let handled=true;if(open){if(open.id==='demoDialog')finishDemo();else if(open.id==='shopDialog')closeShop();else if(open.id==='restartDialog'){restartKind=null;openDialog('settingsDialog');}else if(blocking.includes(open.id))handled=false;else closeDialogs();}else if(simulating){paused=true;state.watchUntil=0;}else openDialog('menuDialog');if(detail&&typeof detail==='object')detail.handled=handled;});
 let applyUpdate=null,installPrompt=null;
 $('updateBtn').addEventListener('click',()=>{if(!applyUpdate)return;persist();$('updateBtn').disabled=true;$('updateBtn').textContent='Updating…';applyUpdate();});
 $('installBtn').addEventListener('click',()=>{const prompt=installPrompt;installPrompt=null;$('installBtn').hidden=true;if(prompt)prompt();});
 Platform.offline(text=>{$('offlineStatus').textContent=text;},apply=>{applyUpdate=apply;$('updateBtn').hidden=false;});
 Platform.install(prompt=>{installPrompt=prompt;$('installBtn').hidden=!prompt;if(!prompt)$('offlineStatus').textContent='Installed. Plays offline; progress is kept on this device.';});
 $('shareBtn').hidden=Platform.native;
 let lastFrameError='',frameErrorAt=-Infinity;
 // Auto graphics: if most live frames spend over 13 ms in our own drawing, step the canvas
 // resolution down once (2 → 1.5 → 1) instead of dropping frames for the rest of the innings.
 function adapt(now){if(graphicsSetting!=='auto'||adaptiveCap<=1||paused||simulating||!['flight','inPlay'].includes(state.phase))return;const work=performance.now()-now;if(!(work>=0&&work<1000))return;frameWork.push(work);if(frameWork.length<90)return;const slow=frameWork.filter(w=>w>13).length;frameWork.length=0;if(slow>=36)adaptiveTarget=Math.max(1,adaptiveCap-.5);}
 function frame(now){try{drawDemo(now);if(simulateArmed!==null&&performance.now()-simulateArmed>=4000)renderBowling();if(adaptiveTarget!==null&&!['flight','inPlay'].includes(state.phase)){adaptiveCap=adaptiveTarget;adaptiveTarget=null;resize();}if(tossRevealAt&&now>=tossRevealAt)revealToss();clock(now);maybeCeremony();maybeBanner();Sound.tick();const idle=paused&&!displayBusy&&frameCount++%4!==0;if(!idle){renderArrival();drawField(now);if(Renderer?.active)Renderer.render();paintCameraFade();if(viewSetting!=='full')drawPad();adapt(now);}}catch(error){
  const message=String(error?.message||error);paused=true;lastFrame=now;
  if(message!==lastFrameError||now-frameErrorAt>5000){console.error('Cricket frame:',error);lastFrameError=message;frameErrorAt=now;}
  try{$('feedbackTitle').textContent='Game paused after an error';$('feedbackDetail').textContent=message+' · Open the menu to resume or export your save.';}catch{}
 }finally{requestAnimationFrame(frame);}}
 function exportRecovery(){if(!recoveryRecord)return;const exported=Platform.saveFile('cricket-recovery-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json',recoveryRecord.raw);$('recoveryMessage').textContent=exported?'Original save exported. '+(recoveryRecord.key?'A dated backup is also kept on this device.':'Device storage is full. The original save remains protected.'):'Export failed. Try again or copy the save another way.';}
 $('recoveryExportBtn').addEventListener('click',exportRecovery);$('recoveryOpenBtn').addEventListener('click',exportRecovery);
 $('recoveryContinueBtn').addEventListener('click',()=>{openDialog('setupDialog');});
document.documentElement.dataset.view=viewSetting;document.documentElement.dataset.format=isTest()?'TEST':'T20';resize();renderUI();if(document.fonts)document.fonts.ready.then(()=>{backdropKey='';resize();});if(loadRecovery){openDialog('recoveryDialog');$('recoveryMessage').textContent='The save could not be loaded: '+loadRecovery.error+'. '+(loadRecovery.key?'The untouched original is kept in a dated backup.':'A backup could not be stored. The original will not be overwritten.');}else if(firstVisit)openDialog('setupDialog');else if(paused)openDialog('menuDialog');requestAnimationFrame(frame);
})();

