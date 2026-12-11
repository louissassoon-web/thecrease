// R41. Running from motion capture, the owner's nine notes of 10 December 2026, and scoring version 41.
// The rig is presentation only. The one engine rule, the late side of the player's window against spin, is gated by version.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {C,host,pointer,copy}=require('./check-display-input.cjs');
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(__dirname+'/review-fixtures/core-v40.js','utf8'),box);const O=box.Cricket;
let groups=0;async function check(name,fn){await fn();groups++;console.log('PASS '+name);}
const R=C.BatterRig,len=(a,b)=>R.length(R.sub(a,b)),runner=(travel,more={})=>({id:'cover',x:10,z:8,moving:true,gait:1,travel,heading:{x:.6,z:.8},teamVersion:10,...more});
function fixture(format,batting,more={},stadium=null){
 for(let seed=1;seed<200;seed++){const league=C.Season.create(seed,format,'eng'),contest=C.Season.begin(league);if(C.Contest.ownTurn(contest)!==batting)continue;
  const wallet=C.Economy.create();if(stadium){wallet.stadium=stadium;wallet.stadiums=[...new Set([...wallet.stadiums,stadium])];}
  return C.CareerSave.pack({schema:5,active:format,wallet,sessions:{[format]:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view(),...more}}});}
}
function mount(h,sample,t=0){
 const s=h.u.get(),{r,ball,input}=copy(sample);
 Object.assign(s,{pending:ball,live:{...r,batter:s.match.striker,nonStriker:s.match.nonStriker,presentationVersion:18},phase:'inPlay',resultAge:t*1000,elapsed:ball.duration,shot:input,fieldBrief:false,motionVersion:29,ballBridge:null});
 h.u.renderUI();return s;
}
const view=h=>h.u.presentation().camera,W=390,H=400;
function inFrame(cam,p,why=''){const q=C.View.project(p.x,p.z,p.h??0,cam,W,H);assert.ok(q.depth>.6&&q.x>=0&&q.x<=W&&q.y>=0&&q.y<=H,why+' '+JSON.stringify({q,p}));}
// Figures the interface hands to the rig while it draws one frame.
function drawn(h,time){const seen=[],real=C.FielderRig.pose;C.FielderRig.pose=function(f,t){seen.push(f);return real.call(this,f,t);};try{h.u.get().resultAge=time*1000;h.u.drawField(time*1000);}finally{C.FielderRig.pose=real;}return seen;}
(async()=>{
await check('Without `motion: 41` every pose is the one revision 40 drew, and with it the bowler, the umpires, a ceremony, a standing fielder and a batter grounding the bat keep theirs',()=>{
 for(let t=0;t<7;t+=.07){
  for(const f of [runner(t),runner(t,{teamVersion:undefined}),{id:'point',x:-12,z:6},{id:'keeper',x:0,z:-3,moving:true,travel:t},{id:'non-striker',x:.9,z:17,batting:true,moving:true,direction:-1,progress:t/7,travel:t*2.6,tip:{x:.9,z:16}}])
   assert.deepEqual(copy(C.FielderRig.pose(f,t)),copy(O.FielderRig.pose(f,t)));
  for(const f of [{id:'bowler',x:.4,z:18,bowling:true,bowlingPhase:t/7,moving:true},{id:'umpire',x:.65,z:21,umpire:true,signal:'four',signalAge:t,signalBlend:1,moving:true},runner(t,{ceremony:'cheer'}),{id:'point',x:-12,z:6},
   {id:'striker',x:.9,z:1,batting:true,moving:true,direction:1,progress:.9,travel:t,tip:{x:.9,z:1.2}},{id:'striker',x:.9,z:1,batting:true,grounding:true,turnProgress:.4,direction:1,travel:t,tip:{x:.9,z:1.2}}])
   assert.deepEqual(copy(C.FielderRig.pose({...f,motion:41},t)),copy(C.FielderRig.pose(f,t)));
 }
});
await check('The captured run keeps every bone its length and both feet on or above the ground, closes after one 3.2 m pair of strides, mirrors left and right half a stride apart, and gives way to a throw, a pick-up and the slide of the bat',()=>{
 const g=C.Gait.run;assert.equal(g.n,24);assert.equal(g.stride,3.2);for(const a of Object.values(g.centre))assert.equal(a.length,36);for(const a of Object.values(g.left))assert.equal(a.length,72);
 let lift=0,bend=9,differs=0;
 for(let t=0;t<6.4;t+=.04){
  const f=runner(t,{motion:41}),p=C.FielderRig.pose(f,0),old=C.FielderRig.pose(runner(t),0);
  for(const i of [0,1]){
   assert.ok(Math.abs(len(p.hips[i],p.knees[i])-.45)<1e-9&&Math.abs(len(p.knees[i],p.ankles[i])-.43)<1e-9&&Math.abs(len(p.roots[i],p.elbows[i])-.31)<1e-9&&Math.abs(len(p.elbows[i],p.wrists[i])-.28)<1e-9);
   assert.ok(p.ankles[i].y>=.05,'a foot went through the ground');lift=Math.max(lift,p.ankles[i].y);bend=Math.min(bend,len(p.roots[i],p.wrists[i]));
  }
  assert.ok(p.head.y>1.5&&p.head.y<1.8&&p.pelvis.y>.8&&p.pelvis.y<.97);if(len(p.ankles[0],old.ankles[0])>.08)differs++;
  // One pair of strides on, the pose is the same; half a pair on, it is the mirror image.
  const again=C.FielderRig.pose({...f,travel:t+g.stride},0),half=C.FielderRig.pose({...f,travel:t+g.stride/2,heading:{x:0,z:1}},0),here=C.FielderRig.pose({...f,heading:{x:0,z:1}},0);
  assert.ok(len(again.wrists[0],p.wrists[0])<1e-9&&len(again.ankles[1],p.ankles[1])<1e-9);
  for(const key of ['ankles','knees','wrists','elbows'])assert.ok(Math.abs(half[key][0].x+here[key][1].x)<2e-3&&Math.abs(half[key][0].y-here[key][1].y)<2e-3&&Math.abs(half[key][0].z-here[key][1].z)<2e-3,key+' is not mirrored');
 }
 assert.ok(lift>.35,'no heel recovery: '+lift);assert.ok(bend<.47,'the arms never bend: '+bend);assert.ok(differs>100);
 // A throwing arm keeps the path the engine gave it; a pick-up takes the body over as the hands reach the ball; the bat arm swings less.
 const throwing=runner(2,{action:'throw',throwStage:1.2,hands:{x:10.3,z:8.4,h:1.1},actionBlend:0}),a=C.FielderRig.pose({...throwing,motion:41},0),b=C.FielderRig.pose(throwing,0);assert.deepEqual(copy(a.targets),copy(b.targets));
 const reach=runner(2,{action:'pickup',hands:{x:10.4,z:8.5,h:.08},actionBlend:1});assert.deepEqual(copy(C.FielderRig.pose({...reach,motion:41},0)),copy(C.FielderRig.pose(reach,0)));
 const batter=t=>({id:'striker',x:.9,z:6,batting:true,moving:true,direction:1,progress:.4,travel:t,tip:{x:.9,z:6.3},motion:41});const swing=who=>{let low=9,high=-9;for(let t=0;t<3.2;t+=.05){const z=C.FielderRig.pose(who(t),0).wrists[1].z;low=Math.min(low,z);high=Math.max(high,z);}return high-low;};
 assert.ok(swing(batter)<swing(t=>({...batter(t),batting:false,heading:{x:0,z:1}}))*.75,'the bat arm swings as far as a free arm');
 // The bat hangs from the right hand as the interface draws it. Its blade stays clear of both legs, and clearer than revision 40 left it.
 const at=(a,b,s)=>({x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s,z:a.z+(b.z-a.z)*s}),clearance=motion=>{let near=9;for(let k=0;k<48;k++){const p=C.FielderRig.pose({...batter(k/48*3.2),motion},0),grip=p.wrists[1],toe=R.add(grip,R.mul(R.unit(R.add(R.mul(p.front,.21),R.v(0,-.80,0))),.83));assert.ok(toe.y>.1,'the bat reaches the ground');for(const i of [0,1])for(const [a,b] of [[p.hips[i],p.knees[i]],[p.knees[i],p.ankles[i]]])for(let s=.3;s<=1;s+=.05)for(let u=0;u<=1;u+=.05)near=Math.min(near,len(at(grip,toe,s),at(a,b,u)));}return near;};
 assert.ok(clearance(41)>.15&&clearance(41)>clearance(undefined),'the blade passes through a leg');
});
await check('A fielder under a catch faces the ball once he has pulled up, where revision 40 turned him in the last half second; without the flag he is drawn as before',()=>{
 const m=C.Contest.current(C.Season.begin(C.Season.create(1,'TEST','eng')));let waited=0,old=0,now=0,catches=0;
 for(let i=1;i<=6000&&catches<60;i++){
  const d=C.Innings.delivery({...m,rngState:i*571}),ball=d.ball,r=C.Shot.resolve(ball,[{angle:-95,mode:'loft',effort:.95,error:30},{angle:25,mode:'loft',effort:.8,error:60},{angle:0,mode:'loft',effort:1,error:20}][i%3],m.batters[m.striker],C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event;
  if(e.type!=='catch'||e.id==='keeper')continue;catches++;const field=C.Innings.field(m,ball);
  for(let t=Math.max(0,e.time-2.5);t<e.time-.02;t+=.1){
   const f=C.Fielding.frame(r,t,field,ball).fielders.find(x=>x.id===e.id),b=C.Fielding.ballAt(p,t),to={x:b.x-f.x,z:b.z-f.z},L=Math.hypot(to.x,to.z)||1,facing=fig=>{const front=C.FielderRig.pose(fig,t).front;return(front.x*to.x+front.z*to.z)/L;};
   assert.deepEqual(copy(C.FielderRig.pose(f,t)),copy(O.FielderRig.pose(f,t)));
   if((f.gait??(f.moving?1:0))>.02)continue;waited++;if(facing(f)<0)old++;if(facing({...f,motion:41})<0)now++;
  }
  // At the catch he faces it either way.
  const f=C.Fielding.frame(r,e.time,field,ball).fielders.find(x=>x.id===e.id),b=C.Fielding.ballAt(p,e.time-.2),front=C.FielderRig.pose({...f,motion:41},e.time).front;assert.ok(front.x*(b.x-f.x)+front.z*(b.z-f.z)>0);
 }
 assert.ok(catches>=40&&waited>200,'too few catches: '+catches+', '+waited);assert.ok(old>waited*.3,'revision 40 already faced the ball: '+old+' of '+waited);assert.equal(now,0);
});
await check('New deliveries carry the current scoring version (41 when this was written, 43 since revision 43); a ball prepared under 40 is read, struck and fielded exactly as revision 40 did, by the computer and by the player, and saves of either kind are accepted',()=>{
 for(const format of ['TEST','T20']){
  const league=O.Season.create(3,format,'eng');let c=O.Season.begin(league),spin=0;
  for(let n=0;n<420&&c.phase==='play';n++){
   const m=O.Contest.current(c),d=O.Innings.delivery(m),ball=d.ball;assert.equal(ball.scoringVersion,40);assert.equal(C.Innings.delivery(copy(m)).ball.scoringVersion,43);
   const prepared={...m,rngState:d.rngState},bot=O.Opposition.input(prepared,ball,c);assert.deepEqual(copy(C.Opposition.input(copy(prepared),copy(ball),copy(c))),copy(bot));
   const mine=bot.shot?{...bot.shot,error:Math.abs(bot.shot.error)+90,rawError:Math.abs(bot.shot.error)+90}:{angle:20,mode:'ground',effort:.7,error:150,rawError:150};
   for(const input of [bot.shot,mine])assert.deepEqual(copy(C.Shot.resolve(copy(ball),input,m.batters[m.striker],C.Innings.field(prepared,ball),bot.rngState)),copy(O.Shot.resolve(ball,input,m.batters[m.striker],O.Innings.field(prepared,ball),bot.rngState)));
   if(C.Strokes.spin(ball))spin++;const next=O.Opposition.ball(c);if(!next||next.contest===c)break;c=next.contest;
  }
  if(format==='TEST')assert.ok(spin>40,'no spin was bowled: '+spin);
  for(const E of [O,C]){
   const lg=E.Season.create(5,format,'eng'),ct=E.Season.begin(lg),m=E.Contest.current(ct),d=E.Innings.delivery(m),app={schema:5,active:format,wallet:E.Economy.create(),sessions:{[format]:{league:lg,contest:E.Contest.withPrepared(ct,d.rngState),match:E.Contest.current(E.Contest.withPrepared(ct,d.rngState)),recorded:false,...E.Restart.view(),pending:d.ball,phase:'flight',elapsed:0}}};
   const kept=C.CareerSave.validate(JSON.parse(JSON.stringify(E.CareerSave.pack(app))));assert.equal(kept.sessions[format].pending.scoringVersion,E===O?40:43);
  }
 }
});
await check('The player can play a spinner late: his attacking stroke has 1.3 times the window on the late side, and nothing else moves: the early side, defence, pace, and the computer\'s batters',()=>{
 const league=C.Season.create(1,'TEST','eng');let c=C.Season.begin(league);const spin=[],pace=[];
 for(let n=0;n<4000&&c.phase==='play'&&(spin.length<160||pace.length<160);n++){const m=C.Contest.current(c),d=C.Innings.delivery(m);if(!d.ball.noBall)(C.Strokes.spin(d.ball)?spin:pace).push({ball:d.ball,m,seed:d.rngState});const next=C.Opposition.ball(c);if(!next||next.contest===c)break;c=next.contest;}
 assert.ok(spin.length>=100&&pace.length>=100);assert.equal(C.R41.late,1.3);
 const rate=(set,input,mark)=>{let hit=0,body=0;for(const {ball,m,seed} of set){const r=C.Shot.resolve(mark?{...ball,scoringVersion:mark}:ball,input,m.batters[m.striker],C.Innings.field(m,ball),seed);if(r.contact)hit++;if(r.padEvidence)body++;}return{hit:hit/set.length,body:body/set.length};};
 for(const {ball,m} of spin.slice(0,40)){
  const b=m.batters[m.striker],base=C.Contact.window(ball,b,{mode:'ground'});
  assert.ok(Math.abs(C.Contact.window(ball,b,{mode:'ground',error:120,rawError:120})-base*1.3)<1e-9);assert.ok(Math.abs(C.Contact.window(ball,b,{mode:'loft',error:1,rawError:1})-C.Contact.window(ball,b,{mode:'loft'})*1.3)<1e-9);
  for(const same of [{mode:'ground',error:-120,rawError:-120},{mode:'ground',error:0,rawError:0},{mode:'ground',error:120},{mode:'defend',error:120,rawError:120}])assert.equal(C.Contact.window(ball,b,same),C.Contact.window(ball,b,{mode:same.mode}));
  assert.equal(C.Contact.window({...ball,scoringVersion:40},b,{mode:'ground',error:120,rawError:120}),base);
 }
 for(const {ball,m} of pace.slice(0,40)){const b=m.batters[m.striker];assert.equal(C.Contact.window(ball,b,{mode:'ground',error:120,rawError:120}),C.Contact.window(ball,b,{mode:'ground'}));}
 // Revision 43 moved the figure the ball is judged against, so the rule of revision 41 is compared on balls marked 41 and 40.
 const late={angle:20,mode:'ground',effort:.7,error:240,rawError:240},now=rate(spin,late,41),was=rate(spin,late,40),bot=rate(spin,{...late,rawError:undefined},41);
 assert.ok(now.hit>.8&&was.hit<.3&&now.body<was.body/3,JSON.stringify({now,was}));assert.deepEqual(bot,rate(spin,{...late,rawError:undefined},40));
 // Very late is still a miss, and a miss still meets the pad.
 const missed=rate(spin,{...late,error:340,rawError:340},41);assert.ok(missed.hit<.05&&missed.body>.2,JSON.stringify(missed));
 assert.deepEqual(rate(pace,late,41),rate(pace,late,40));assert.deepEqual(rate(spin,{...late,error:-200,rawError:-200},41),rate(spin,{...late,error:-200,rawError:-200},40));
});
await check('A stroke let go more than half a second early does not count and can be played again; one let go 400 ms early is a stroke, as it was',async()=>{
 const h=host('TEST',fixture('TEST',true));await h.n('resumeBtn').click();await h.n('bowlBtn').click();await h.n('readyBallBtn').click();
 const s=h.u.get(),surface=h.n('fieldCanvas'),seed=s.match.rngState,swipe=()=>{h.u.pointerDown(pointer(surface,160,350));h.u.pointerMove(pointer(surface,230,300));h.u.pointerUp(pointer(surface,230,300));};
 assert.equal(s.phase,'flight');
 for(const early of [1000,501]){s.elapsed=s.pending.duration-early;swipe();assert.equal(s.shot,null,'a stroke '+early+' ms early was played');assert.equal(h.n('feedbackTitle').textContent,'Too early to count');assert.equal(h.u.gesture(),null);assert.equal(s.match.rngState,seed);}
 s.elapsed=s.pending.duration-400;swipe();assert.ok(s.shot);assert.ok(Math.abs(s.shot.error+400)<1e-6);assert.equal(h.n('feedbackTitle').textContent,'Released too early');
 // The stroke is played once: a second swipe changes nothing.
 const first=copy(s.shot);s.elapsed=s.pending.duration-20;swipe();assert.deepEqual(copy(s.shot),first);
 // After a slip he can still play it on time.
 const g=host('TEST',fixture('TEST',true));await g.n('resumeBtn').click();await g.n('bowlBtn').click();await g.n('readyBallBtn').click();const t=g.u.get(),field=g.n('fieldCanvas');
 t.elapsed=t.pending.duration-900;g.u.pointerDown(pointer(field,160,350));g.u.pointerUp(pointer(field,230,300));assert.equal(t.shot,null);
 t.elapsed=t.pending.duration-60;g.u.pointerDown(pointer(field,160,350));g.u.pointerMove(pointer(field,230,300));g.advance(60);g.u.pointerUp(pointer(field,230,300));assert.ok(Math.abs(t.shot.error)<1e-6);
});
await check('The pitch report and the forecast are read before the toss, can be reopened until the choice is made, and are not repeated as a banner before the first ball',async()=>{
 for(const format of ['TEST','T20']){
  const h=host(format,fixture(format,true,{needsToss:true}));await h.n('resumeBtn').click();await h.n('bowlBtn').click();assert.equal(h.n('tossDialog').open,true);
  assert.equal(h.n('tossBrief').hidden,false);assert.equal(h.n('tossCall').hidden,true);assert.equal(h.n('tossTitle').textContent,'Before the toss');
  const report=C.Conditions.report(h.u.get().match);assert.equal(h.n('tossSurface').textContent,report.surface);assert.equal(h.n('tossLines').children.length,report.lines.length);assert.ok(h.n('tossForecast').children.length>=1);assert.match(h.n('tossForecast').children[0].children.map(c=>c.textContent).join(' '),/Rain \d+%/);
  await h.n('tossBriefBtn').click();assert.equal(h.n('tossBrief').hidden,true);assert.equal(h.n('tossCall').hidden,false);assert.equal(h.n('tossTitle').textContent,'The toss');assert.match(h.n('tossConditions').textContent,/Rain \d+%/);
  await h.n('tossReportBtn').click();assert.equal(h.n('tossBrief').hidden,false);await h.n('tossBriefBtn').click();
  const s=h.u.get(),rng=s.match.rngState;await h.n('headsBtn').click();assert.match(h.n('tossText').textContent,/in the air/);h.advance(2500);h.u.frame(1e6);assert.equal(s.toss30.revealed,true);
  if(!s.toss30.choice){assert.equal(h.n('tossReportBtn').hidden,false);await h.n('tossReportBtn').click();assert.equal(h.n('tossBrief').hidden,false);assert.equal(h.n('tossBriefBtn').textContent,'Back to the toss');await h.n('tossBriefBtn').click();await h.n('tossBatBtn').click();}
  assert.equal(h.n('tossReportBtn').hidden,true);await h.n('tossContinueBtn').click();assert.equal(s.needsToss,false);assert.equal(s.banners.pitch,true);
  assert.doesNotThrow(()=>C.CareerSave.validate(JSON.parse(h.storage.get('cricket.career.v5'))));
  // A match with no toss to make still opens with the report as a banner.
  const g=host(format,fixture(format,true));await g.n('resumeBtn').click();g.u.maybeBanner();assert.equal(g.u.banner()?.cards[0].kind,'pitch');
 }
});
await check('A running batter cannot run on the spot: his stride follows the ground he has covered, and when the ball is dead mid-run he holds his place and pulls up within half a second',async()=>{
 const h=host('TEST',fixture('TEST',false));await h.n('resumeBtn').click();const m=h.u.get().match;let sample=null;
 for(let i=1;i<=4000&&!sample;i++){
  const d=C.BowlingControl.prepare({...m,rngState:i*571},{line:[0,.14,.7,1.1,-.7][i%5]}),ball=C.BowlingControl.release(d.ball,[690,890,1130][i%3]),input={angle:25,mode:'ground',effort:.7,error:130,callRuns:true};
  let r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),d.rngState);const p=r.play;
  if(!(p.returnChoice&&p.throw&&p.running&&p.event.time>1.8&&Math.hypot(p.event.x,p.event.z)>25))continue;
  // The batters set off so that the throw beats one of them by a tenth of a second: the ball is dead with him still short.
  r=C.Running.finish(r,[C.Running.leg(p.throw.breakTime-C.Running.duration-.12+.09,0)],p.throw);if(r.dismissalKind==='runOut')sample={r,ball,input};
 }
 assert.ok(sample);const s=mount(h,sample,0),dead=s.live.decisionTime,leg=s.live.play.running.legs[0];assert.ok(leg.start<dead&&leg.end>dead);
 const runners=t=>drawn(h,t).filter(f=>String(f.id).startsWith('runner-'));
 const a=runners(dead-.6),b=runners(dead-.3);assert.equal(a.length,2);
 for(const i of [0,1]){assert.equal(a[i].gait,1);assert.ok(b[i].travel>a[i].travel+.5,'the stride did not follow the ground');assert.ok(Math.abs((b[i].travel-a[i].travel)-Math.abs(b[i].z-a[i].z))<.4);}
 const c=runners(dead+.2),d=runners(dead+.6),e=runners(dead+1.4);
 for(const i of [0,1]){assert.ok(c[i].gait>0&&c[i].gait<1);assert.equal(d[i].gait,0);assert.equal(d[i].travel,e[i].travel);assert.equal(d[i].z,e[i].z);
  // Drawn at two later moments, he is the same still figure.
  assert.deepEqual(copy(C.FielderRig.pose({...d[i],motion:41},dead+.6)),copy(C.FielderRig.pose({...e[i],motion:41},dead+1.4)));}
});
await check('The picture follows a ball to the rope only for a chase: smoothly, in front of the wicket or behind it, with the ball always in frame; a boundary nobody is near keeps the usual views',async()=>{
 const h=host('TEST',fixture('TEST',true));await h.n('resumeBtn').click();const m=h.u.get().match,found={};
 const inputs=[{angle:25,mode:'ground',effort:.8,error:40},{angle:-50,mode:'ground',effort:.9,error:-20},{angle:160,mode:'ground',effort:.9,error:70},{angle:-150,mode:'ground',effort:.9,error:60},{angle:70,mode:'ground',effort:1,error:10},{angle:0,mode:'ground',effort:1,error:0}];
 for(let i=1;i<=30000&&Object.keys(found).length<3;i++){
  const d=C.Innings.delivery({...m,rngState:i*571}),ball=d.ball,input=inputs[i%inputs.length],r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event;
  if(e.type!=='four'||!r.contact||!e.chaser||e.time<3)continue;const gap=e.chaser.arrival-e.time;
  if(gap<=1.6&&e.z>p.keeper.z+4)found.front??={r,ball,input};if(gap<=1.6&&e.z<p.keeper.z-2)found.behind??={r,ball,input};if(gap>4&&e.z<p.keeper.z-2)found.alone??={r,ball,input};
 }
 assert.deepEqual(Object.keys(found).sort(),['alone','behind','front']);
 for(const kind of ['front','behind','alone']){
  const s=mount(h,found[kind],0),p=s.live.play,e=p.event,from=Math.max(.8,e.time-3.4);let prev=null,step=null,rough=0,near=0,frames=0,closest=1e9;
  for(let n=0;n<2000;n++){
   h.step(1000/60);h.u.drawField(0);const age=C.Fielding.playback(p,s.resultAge);if(age>e.time+.4)break;
   const cam=view(h),ball=C.Fielding.ballAt(p,Math.min(age,e.time)),gap=Math.hypot(cam.x-ball.x,cam.z-ball.z);closest=Math.min(closest,gap);
   if(kind==='alone'){prev=null;continue;}
   if(age<from+.9)continue;inFrame(cam,ball,kind+' at '+age.toFixed(2));frames++;if(gap<45&&Math.hypot(cam.tx-ball.x,cam.tz-ball.z)<25)near++;
   const v=[cam.x,cam.y,cam.z,cam.tx,cam.ty,cam.tz];
   if(prev){const move=v.map((x,i)=>x-prev[i]);assert.ok(Math.hypot(...move)<2.5,kind+': the camera jumped '+Math.hypot(...move).toFixed(1)+' m at '+age.toFixed(2));if(step&&Math.hypot(...move.map((x,i)=>x-step[i]))>.25)rough++;step=move;}
   prev=v;
  }
  if(kind==='alone')assert.ok(closest>30,'a boundary nobody chased was followed: '+closest.toFixed(0)+' m');
  else{assert.ok(frames>60&&near===frames,kind+': followed in '+near+' of '+frames+' frames');assert.ok(rough<=3,kind+': '+rough+' rough frames');}
 }
});
await check('In the field, a run-out chance takes the picture round behind the fielder in a second, the end is chosen from there with both wickets in view, and the camera goes in with the throw; batting, no return is followed',async()=>{
 const find=(h,manual)=>{const m=h.u.get().match;
  for(let i=1;i<=30000;i++){
   const d=manual?C.BowlingControl.prepare({...m,rngState:i*571},{line:[0,.14,.7,1.1,-.7][i%5]}):C.Innings.delivery({...m,rngState:i*571}),ball=manual?C.BowlingControl.release(d.ball,[690,890,1130,930,800][i%5]):d.ball;
   const input=[{angle:25,mode:'ground',effort:.7,error:130,callRuns:true},{angle:40,mode:'ground',effort:.85,error:10,callRuns:true},{angle:-50,mode:'ground',effort:.9,error:-20,callRuns:true},{angle:-110,mode:'ground',effort:.8,error:40,callRuns:true},{angle:100,mode:'ground',effort:.8,error:-30,callRuns:true}][i%5];
   const r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event;
   if(!(p.throw&&p.running&&e.type==='pickup'&&e.time>2.6&&Math.hypot(e.x,e.z)>28))continue;
   if(manual?p.returnChoice&&h.u.runoutChance(r,e.time+1e-6):p.running.legs.some(l=>l.start<e.time&&l.end>e.time))return{r,ball,input};
  }};
 const h=host('TEST',fixture('TEST',false));await h.n('resumeBtn').click();const sample=find(h,true);assert.ok(sample);
 const s=mount(h,sample,0),p=s.live.play,e=p.event,mid=(C.Rules.wickets[0]+C.Rules.wickets[1])/2;let before=null,half=null,there=null;
 for(let n=0;n<3000&&!there;n++){
  h.step(1000/60);h.u.drawField(0);const age=C.Fielding.playback(p,s.resultAge),cam=copy(view(h));
  if(age<e.time-1.02)before=cam;else if(!half&&age>=e.time-.5)half=cam;if(age>=e.time-.01)there=cam;
 }
 const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);assert.ok(before&&half&&there);assert.ok(apart(before,there)>8,'the picture did not move');assert.ok(apart(half,before)>1.5&&apart(half,there)>1.5,'the move was not a second long');
 for(let n=0;n<30&&!h.u.returnChoiceWaiting();n++){h.step(1000/60);h.u.drawField(0);}assert.equal(h.u.returnChoiceWaiting(),true);there=copy(view(h));
 for(const z of C.Rules.wickets)inFrame(there,{x:0,z,h:.72},'wicket');inFrame(there,{x:e.x,z:e.z,h:0},'fielder');inFrame(there,{x:e.x,z:e.z,h:1.9},'fielder');
 assert.ok((there.x-e.x)*e.x+(there.z-e.z)*(e.z-mid)>0,'the camera is not behind the fielder');
 const q=C.Rules.wickets.map(z=>C.View.project(0,z,.72,there,W,H));assert.ok(Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y)>44,'the wickets are too close to tap apart');
 h.u.chooseReturn(1);assert.equal(s.live.play.returnChoice.end,1);for(let n=0;n<30;n++){h.step(1000/60);h.u.drawField(0);}
 assert.ok(Math.abs(view(h).tz-C.Rules.wickets[1])<.5&&Math.abs(view(h).tx)<.5,'the camera did not go in with the throw');
 // Batting: the same kind of return, and the picture never closes on a wicket or on the fielder.
 const g=host('TEST',fixture('TEST',true));await g.n('resumeBtn').click();const other=find(g,false);assert.ok(other);const t=mount(g,other,0),live=t.live,play=live.play;let watched=0;
 for(let n=0;n<3000;n++){g.step(1000/60);if(t.live!==live)break;g.u.drawField(0);const age=C.Fielding.playback(play,t.resultAge);if(age>play.throw.breakTime+.1)break;if(age<play.event.time)continue;
  const cam=view(g),ball=C.TeamField.frame(live,age).ball;watched++;assert.ok(Math.hypot(cam.x-ball.x,cam.z-ball.z)>22,'a return was followed while batting, at '+age.toFixed(2));}
 assert.ok(watched>20,'the return was not watched: '+watched);
});
await check('The lifted camera never has a stand between it and the play: at the MCG it comes inside the rope and rises where it must, and on the open club ground it keeps its place',async()=>{
 const pitch=v=>Math.atan2(v.y-v.ty,Math.hypot(v.x-v.tx,v.z-v.tz))*180/Math.PI,count={};
 for(const stadium of ['mcg','lords','club'])for(const batting of [true,false]){
  const h=host('T20',fixture('T20',batting,{},stadium));await h.n('resumeBtn').click();h.u.drawField(0);const s=h.u.get(),d=C.Innings.delivery(s.match);s.pending=d.ball;
  const rope=C.Ground.axes(d.ball),model=h.u.groundModel(h.u.activeEnd()),tall=new Float32Array(48);
  for(const f of model.faces)for(const p of f.points){const r=Math.hypot(p.x,p.z);if(r>70&&r<97){const i=Math.floor((Math.atan2(p.x,p.z)/(2*Math.PI)+1)*48)%48;tall[i]=Math.max(tall[i],p.h);}}
  const height=(x,z)=>{const i=Math.floor((Math.atan2(x,z)/(2*Math.PI)+1)*48)%48;return Math.max(tall[i],tall[(i+1)%48],tall[(i+47)%48]);};
  count[stadium]??={inside:0,outside:0};
  for(const mode of ['ground','loft'])for(let angle=-170;angle<=170;angle+=20){
   const r=C.Shot.resolve(d.ball,{angle,mode,error:0,effort:1},s.match.batters[s.match.striker],C.Innings.field(s.match,d.ball),d.rngState),v=h.u.fieldCamera(r.play),inside=(v.x/rope.x)**2+(v.z/rope.z)**2<1;
   count[stadium][inside?'inside':'outside']++;if(!inside)assert.ok(Math.abs(pitch(v)-Math.atan(.55)*180/Math.PI)<.01,'a camera outside the rope changed its angle');else assert.ok(pitch(v)>=28.8);
   for(let i=0;i<=16;i++){
    const p=C.Fielding.freeBall(r.play,r.play.event.time*i/16);inFrame(v,p,stadium+' '+angle);if(Math.hypot(p.x,p.z)>70.5)continue;
    for(let k=0;k<=80;k++){const u=k/80,x=v.x+(p.x-v.x)*u,z=v.z+(p.z-v.z)*u,rr=Math.hypot(x,z);assert.ok(!(rr>70.5&&rr<97&&v.y+((p.h+.5)-v.y)*u<height(x,z)+1),stadium+': a stand hides the ball at '+angle+' degrees');}
   }
  }
 }
 assert.ok(count.mcg.inside>=8&&count.lords.inside>=4,JSON.stringify(count));assert.ok(count.club.outside>=count.club.inside,JSON.stringify(count));
});
console.log('All '+groups+' revision 41 groups passed.');
})().catch(e=>{console.error(e);process.exit(1);});
