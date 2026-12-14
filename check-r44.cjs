// R44. Presentation only. A batter's milestone is shown beneath him in a close shot, the wicketkeeper is shaped on a
// film of one, and the bowler's delivery stride is measured from a film taken from the side. Nothing a ball does has
// changed: the engine is compared, ball for ball, with revision 43's.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {C,host,pointer,copy}=require('./check-display-input.cjs');
// The engine as revision 43 shipped it: scoring version 43.
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(__dirname+'/review-fixtures/core-v43.js','utf8'),box);const O=box.Cricket;
let groups=0;async function check(name,fn){await fn();groups++;console.log('PASS '+name);}
const R=C.BatterRig,K=C.Keeper,B=C.Bowl,plain=x=>JSON.parse(JSON.stringify(x)),len=(a,b)=>R.length(R.sub(a,b)),deg=180/Math.PI,html=fs.readFileSync(__dirname+'/dist/index.html','utf8');
const bend=(a,b,c)=>{const u=R.sub(a,b),w=R.sub(c,b);return 180-Math.acos(Math.max(-1,Math.min(1,R.dot(u,w)/(R.length(u)*R.length(w)))))*deg;};
const lean=p=>Math.acos((p.shoulders.y-p.pelvis.y)/len(p.shoulders,p.pelvis))*deg,apart=p=>Math.hypot(p.ankles[0].x-p.ankles[1].x,p.ankles[0].z-p.ankles[1].z);
const reduced={window:{matchMedia:()=>({matches:true,addEventListener(){}})}};
const strokes=[{angle:25,mode:'ground',effort:.7,error:10,callRuns:true},{angle:40,mode:'ground',effort:.85,error:10,callRuns:true},{angle:-50,mode:'ground',effort:.9,error:0,callRuns:true},{angle:0,mode:'loft',effort:1,error:5},{angle:-95,mode:'loft',effort:.95,error:30},{angle:60,mode:'ground',effort:.8,error:20,callRuns:true},{angle:10,mode:'ground',effort:.45,error:15,callRuns:true}];
const edges=[{angle:25,mode:'ground',effort:.7,error:130},{angle:40,mode:'ground',effort:.85,error:90},{angle:10,mode:'ground',effort:.8,error:-70},{angle:60,mode:'ground',effort:.8,error:110}];
// A career save with a ball in flight and the stroke already chosen: the page resolves the same outcome itself.
const mounted=(format,league,contest,seed,ball,input,elapsed)=>{const now=C.Contest.withPrepared(contest,seed);
 return C.CareerSave.pack({schema:5,active:format,wallet:C.Economy.create(),sessions:{[format]:{league,contest:now,match:C.Contest.current(now),recorded:false,...C.Restart.view(),pending:ball,phase:'flight',elapsed,shot:input?{...input,visualVersion:29}:null,fieldBrief:false,motionVersion:29,live:null,botInput:null}}});};
// The striker is within a boundary of fifty and hits one: a four or a six brings it up, with no hundred for the team on the same ball.
function fifty(format){
 for(let seed=1;seed<80;seed++){
  const league=C.Season.create(seed,format,'eng');let c=C.Season.begin(league);if(!C.Contest.ownTurn(c))continue;
  for(let n=0;n<700&&c.phase==='play';n++){
   const m=C.Contest.current(c),b=m.batters[m.striker];
   if(C.Contest.ownTurn(c)&&b.runs>=44&&b.runs<=49)for(let i=1;i<=3000;i++){
    const d=C.Innings.delivery({...m,rngState:i*571}),input=strokes[i%strokes.length],r=C.Shot.resolve(d.ball,input,b,C.Innings.field(m,d.ball),d.rngState),events=C.Crowd.events(m,r);
    if(r.wicket||!r.contact||r.batRuns!==4||events.length!==2||events[0].kind!=='four'||events[1].kind!=='fifty')continue;
    return{saved:mounted(format,league,c,d.rngState,d.ball,input,Math.max(0,C.BallView.impactTime(d.ball,input)-260)),name:b.name};
   }
   const next=C.Opposition.ball(c);if(next.contest.phase!=='play')break;c=next.contest;
  }
 }
 throw Error('no fifty found');
}
// The striker edges the ball in flight to the wicketkeeper.
function caughtBehind(format){
 for(let seed=1;seed<60;seed++){
  const league=C.Season.create(seed,format,'eng'),c=C.Season.begin(league);if(!C.Contest.ownTurn(c))continue;const m=C.Contest.current(c);
  for(let i=1;i<=20000;i++){
   const d=C.Innings.delivery({...m,rngState:i*571}),input=edges[i%edges.length],r=C.Shot.resolve(d.ball,input,m.batters[m.striker],C.Innings.field(m,d.ball),d.rngState),e=r.play?.event;
   if(e?.id==='keeper'&&r.dismissalKind==='caught'&&r.edge&&e.h>.35&&e.h<1.4)return{saved:mounted(format,league,c,d.rngState,d.ball,input,Math.max(0,C.BallView.impactTime(d.ball,input)-260)),height:e.h};
  }
 }
 throw Error('no catch behind found');
}
function bowlingFixture(format){
 for(let seed=1;seed<200;seed++){const league=C.Season.create(seed,format,'eng'),contest=C.Season.begin(league);if(C.Contest.ownTurn(contest))continue;
  return C.CareerSave.pack({schema:5,active:format,sessions:{[format]:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view()}}});}
}
async function startBowling(h){await h.n('resumeBtn').click();const n=h.n('swipePad');h.u.pointerDown(pointer(n,180,360));while(h.u.get().fieldBrief)h.step();if(!h.u.gesture())h.u.pointerDown(pointer(n,180,360));for(let i=0;i<180&&!h.u.get().bowlingAction?.running;i++){h.step();if(!h.u.get().fieldBrief&&!h.u.gesture())h.u.pointerDown(pointer(n,180,360));}return n;}
// One frame: what the interface hands each rig, and what the fielders' rig gives back.
function frame(h,now){
 const out={fielders:[],poses:[],salutes:[]},pose=C.FielderRig.pose,salute=C.BatterRig.salute;
 C.FielderRig.pose=function(f,t){const p=pose.call(this,f,t);out.fielders.push(f);out.poses.push(p);return p;};C.BatterRig.salute=function(p,k,hand,stand){out.salutes.push({k,stand});return salute.call(this,p,k,hand,stand);};
 try{h.u.drawField(now);}finally{C.FielderRig.pose=pose;C.BatterRig.salute=salute;}return out;
}
const batPose=(E,more={})=>E.BatterRig.pose({angle:0,mode:'ground',archetype:'swing',height:.45,line:.1,lengthName:'full',age:1500,scoringVersion:43,effort:1,ballT:1,duration:1300,...more});
(async()=>{
await check('A batter who reaches fifty is shown raising his bat in a close shot of his own, with the banner beneath him; the four before it, and the picture afterwards, are as they were',async()=>{
 // The banner's rule: beneath the batter while he salutes, and where it was otherwise.
 const base=html.indexOf('.celebration{'),rule=html.indexOf(".arena[data-salute='true'] .celebration{top:auto;bottom:8px;");
 assert.ok(base>0&&rule>base,'the lower-third rule follows the banner\'s own');
 const {saved,name}=fifty('T20'),h=host('T20',saved);await h.n('resumeBtn').click();h.u.drawField(0);const s=h.u.get(),arena=h.n('fieldArena'),home=plain(h.u.presentation().camera);
 assert.equal(arena.dataset.salute,'false');
 const seen={four:0,fifty:0,after:0,tall:0,full:0};let close=null,shown='';
 for(let i=0;i<1200;i++){
  h.step(32);const drawn=frame(h,i*32),res=s.live||s.match.history.at(-1),e=['inPlay','result','finished'].includes(s.phase)&&!h.n('celebration').hidden?C.Presentation.celebration(res,s.celebrationAge):null,cam=h.u.presentation().camera;
  if(e?.kind==='four'){seen.four++;assert.equal(arena.dataset.salute,'false');assert.equal(drawn.salutes.length,0);assert.equal(h.n('celebrationTitle').textContent,'FOUR');}
  if(e?.kind==='fifty'){
   seen.fifty++;assert.equal(arena.dataset.salute,'true');assert.equal(arena.dataset.celebrating,'true');assert.equal(h.n('celebrationValue').textContent,'50');shown=h.n('celebrationDetail').textContent;
   // He salutes for as long as the banner shows, standing tall: he has run and is not in his stance.
   assert.equal(drawn.salutes.length,1);assert.equal(drawn.salutes[0].stand,'tall');assert.ok(Math.abs(drawn.salutes[0].k-e.alpha)<1e-9);seen.tall++;if(e.alpha>=1)seen.full++;
   // One shot for the whole salute. It looks at him from within 8 m, where the view from the crease is 23 m away from the far end.
   close??=plain(cam);assert.deepEqual(plain(cam),close);
   const striker=drawn.fielders.find(f=>f.id==='runner-striker'),at={x:cam.tx,z:cam.tz},feet=C.View.project(at.x,at.z,0,cam,390,400),top=C.View.project(at.x,at.z,2.65,cam,390,400),far=Math.hypot(cam.x-at.x,cam.y-.8,cam.z-at.z);
   assert.ok(far>5&&far<8,'distance '+far);assert.ok(feet.depth>1&&top.y>400*.04&&feet.y<400*.74&&feet.y>top.y+400*.4&&feet.x>390*.25&&feet.x<390*.75,JSON.stringify({feet,top}));
  }
  if(seen.fifty&&!e){seen.after++;assert.equal(arena.dataset.salute,'false');assert.equal(drawn.salutes.length,0);if(seen.after>60)assert.deepEqual(plain(h.u.presentation().camera),home);}
  if(seen.after>70)break;
 }
 assert.ok(seen.four>40&&seen.fifty>90&&seen.full>30&&seen.after>70,JSON.stringify(seen));assert.ok(shown.startsWith(name),shown);
 // The shot is taken from the side on which nobody stands between the camera and the batter, and it is not the view from the crease.
 assert.ok(Math.hypot(close.x-home.x,close.z-home.z)>10);
});
await check('A hundred for the team, and any milestone with motion reduced, keep the banner and the picture where they were',async()=>{
 // With motion reduced he does not salute, so the picture stays and the banner is not moved.
 const {saved}=fifty('T20'),h=host('T20',saved,reduced);assert.equal(h.u.presentation().reducedMotion,true);await h.n('resumeBtn').click();h.u.drawField(0);const s=h.u.get(),arena=h.n('fieldArena'),home=plain(h.u.presentation().camera);let fiftyFrames=0;
 for(let i=0;i<1200;i++){
  h.step(32);const drawn=frame(h,i*32),res=s.live||s.match.history.at(-1),e=['inPlay','result','finished'].includes(s.phase)&&!h.n('celebration').hidden?C.Presentation.celebration(res,s.celebrationAge):null;
  assert.equal(arena.dataset.salute,'false');assert.equal(drawn.salutes.length,0);
  if(e?.kind==='fifty'){fiftyFrames++;assert.equal(h.n('celebrationValue').textContent,'50');assert.deepEqual(plain(h.u.presentation().camera),home);}
  if(fiftyFrames&&!e)break;
 }
 assert.ok(fiftyFrames>90,String(fiftyFrames));
 // A team's hundred is not one batter's moment: no salute, no close shot.
 const g=host('T20',fifty('T20').saved);await g.n('resumeBtn').click();const t=g.u.get();let team=0,swapped=false;
 for(let i=0;i<1200;i++){
  g.step(32);const res=t.live||t.match.history.at(-1);
  if(['result','finished'].includes(t.phase)&&res?.celebrations&&!swapped){res.celebrations=[{kind:'team',label:'England 100',value:100}];t.celebrationAge=0;swapped=true;}
  if(!['result','finished'].includes(t.phase)||!res?.celebrations)continue;
  const drawn=frame(g,i*32),e=!g.n('celebration').hidden?C.Presentation.celebration(res,t.celebrationAge):null;
  if(e){team++;assert.equal(e.kind,'team');assert.equal(g.n('celebrationTitle').textContent,'TEAM TOTAL');assert.equal(g.n('fieldArena').dataset.salute,'false');assert.equal(drawn.salutes.length,0);}
  if(team>60)break;
 }
 assert.ok(team>60,String(team));
});
await check('A batter who salutes away from his crease stands tall with the bat at his side and raises it from there; in his crease the salute is revision 43\'s',()=>{
 for(const hand of ['right','left']){
  const p=batPose(C,{hand}),sign=hand==='left'?-1:1,start=R.salute(p,.001,hand,'tall'),up=R.salute(p,1,hand,'tall'),crease=R.salute(p,.3,hand,true),away=R.salute(p,.3,hand,'tall');
  // The stance he is drawn in bends him 40 degrees or more over his bat.
  assert.ok(lean(p)>35,String(lean(p)));
  for(const q of [start,away,up]){assert.ok(lean(q)<10&&Math.abs(len(q.shoulders,q.pelvis)-.495)<.01,JSON.stringify([lean(q),len(q.shoulders,q.pelvis)]));
   for(const side of ['left','right'])assert.ok(Math.abs(len(q[side+'Shoulder'],q[side+'Elbow'])-.31)<1e-9&&Math.abs(len(q[side+'Elbow'],q[side+'Wrist'])-.28)<1e-9);}
  // At his side: the bat hangs from a hand below the shoulder, its toe off the ground. Raised: above his head.
  assert.ok(start.toe.y<start.grip.y-.6&&start.toe.y>.1&&start.toe.y<.4&&start.grip.y<start.rightShoulder.y-.4&&(start.grip.x-start.pelvis.x)*sign>.1,JSON.stringify([start.toe,start.grip]));
  assert.ok(up.toe.y>2&&up.toe.y>up.head.y+.3&&away.toe.y>start.toe.y&&away.toe.y<up.toe.y);
  // In his crease he still rises with the bat, as revision 43 had it, and without the flag the salute is older still.
  assert.ok(lean(crease)>lean(away)+10);
  for(const k of [.2,.6,1]){const was=batPose(O,{hand});assert.deepEqual(plain(R.salute(p,k,hand,true)),plain(O.BatterRig.salute(was,k,hand,true)));assert.deepEqual(plain(R.salute(p,k,hand)),plain(O.BatterRig.salute(was,k,hand)));}
  assert.deepEqual(plain(R.salute(p,0,hand,'tall')),plain(p));
 }
});
await check('Without `keeping` the wicketkeeper is posed as revision 43 posed him, and nobody else is touched by it',()=>{
 const hands={x:.3,h:.9,z:-8.7},figures=[{id:'keeper',x:0,z:-9},{id:'keeper',x:0,z:-9,ready:.6},{id:'keeper',x:.2,z:-9,moving:true,gait:1,travel:1.3,heading:{x:.6,z:.8}},{id:'keeper',x:0,z:-9,hands,action:'catch',actionBlend:.7},{id:'keeper',x:0,z:-9,hands,action:'take',actionBlend:1,jump:.2},
  {id:'keeper',x:0,z:-9,action:'throw',throwStage:1.2,hands},{id:'slip',x:1.6,z:-10,ready:1},{id:'point',x:-12,z:6,hands:{x:-11.8,h:.4,z:6.2},action:'pickup',actionBlend:.8},{id:'umpire',x:0,z:21.8,umpire:true}];
 for(const f of figures)for(const t of [0,.37,1.9]){
  assert.deepEqual(plain(C.FielderRig.pose(f,t)),plain(O.FielderRig.pose(f,t)),f.id);
  // Only the wicketkeeper keeps wicket; a ceremony, a throw and breaking the stumps are left to the figure that had them.
  if(f.id!=='keeper')assert.deepEqual(plain(C.FielderRig.pose({...f,keeping:44,alert:1,ready:1},t)),plain(C.FielderRig.pose({...f,alert:1,ready:1},t)));
 }
 for(const more of [{ceremony:true},{action:'throw',throwStage:1.2,hands},{action:'break',hands,actionBlend:1},{batting:true}]){const f={id:'keeper',x:0,z:-9,alert:1,ready:1,...more};assert.deepEqual(plain(C.FielderRig.pose({...f,keeping:44},.4)),plain(C.FielderRig.pose(f,.4)));}
 // Standing easy he is the figure he was, and running he is the runner he was.
 const easy={id:'keeper',x:0,z:-9,keeping:44,alert:0,ready:0};assert.deepEqual(plain(C.FielderRig.pose(easy,0)),plain(O.FielderRig.pose({id:'keeper',x:0,z:-9},0)));
 const run={id:'keeper',x:0,z:-9,moving:true,gait:1,travel:2,heading:{x:1,z:0},alert:1,ready:1};assert.deepEqual(plain(C.FielderRig.pose({...run,keeping:44},0)),plain(C.FielderRig.pose(run,0)));
});
await check('The wicketkeeper goes down as the film\'s keeper does: feet wide, hips low, trunk well forward, gloves together near the ground; set, he is half way up',()=>{
 const film=JSON.parse(fs.readFileSync(path.join(__dirname,'tools/motion/keeper-film.json'),'utf8')),mean=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)/rows.length,
  low=film.rows.filter(r=>r.t>5.45&&r.t<5.62),tall=film.rows.filter(r=>r.t>6.55&&r.t<6.67),stand=mean(tall,'hipsUp');
 // The film, in the rig's measure: his standing hips are the rig's 0.88 m above the ankle.
 const filmFeet=mean(low,'feetApart')/stand*.88,filmHips=.055+mean(low,'hipsUp')/stand*.88,filmShoulders=mean(low,'shouldersUp')/mean(tall,'shouldersUp');
 assert.ok(low.length>=3&&tall.length>=3&&Math.abs(filmFeet-.82)<.03&&Math.abs(filmHips-.59)<.02&&Math.abs(filmShoulders-.575)<.02,JSON.stringify({filmFeet,filmHips,filmShoulders}));
 const pose=more=>C.FielderRig.pose({id:'keeper',x:0,z:-9,keeping:44,...more},0),down=pose({alert:1,ready:1}),set=pose({alert:1,ready:0}),easy=pose({alert:0,ready:0}),standing=.88+.49;
 assert.ok(Math.abs(apart(down)-K.down.feet)<.01&&Math.abs(apart(down)-filmFeet)<.05,String(apart(down)));assert.ok(Math.abs(down.pelvis.y-K.down.hips)<.005&&Math.abs(down.pelvis.y-filmHips)<.03,String(down.pelvis.y));
 // His shoulders come down to under 0.6 of the height they are at when he stands straight (legs and trunk, 1.37 m above the
 // ankle), as the film's do; the trunk is 50 to 60 degrees from upright.
 assert.ok(Math.abs((down.shoulders.y-.055)/standing-filmShoulders)<.03,JSON.stringify([(down.shoulders.y-.055)/standing,filmShoulders]));assert.ok(lean(down)>50&&lean(down)<60,String(lean(down)));
 const front=q=>R.dot(R.sub(q,down.pelvis),down.front),glove=down.wrists.map(w=>({up:w.y,ahead:front(w)}));
 assert.ok(glove.every(g=>g.up>.2&&g.up<.4&&g.ahead>.35)&&len(down.wrists[0],down.wrists[1])<.2,JSON.stringify(glove));
 for(const i of [0,1])assert.ok(bend(down.hips[i],down.knees[i],down.ankles[i])>85&&bend(down.hips[i],down.knees[i],down.ankles[i])<110,'knee '+bend(down.hips[i],down.knees[i],down.ankles[i]));
 // Set: feet apart, knees bent, gloves together in front of him at thigh height.
 assert.ok(Math.abs(apart(set)-K.set.feet)<.01&&Math.abs(set.pelvis.y-K.set.hips)<.005&&lean(set)>20&&lean(set)<32&&set.wrists.every(w=>w.y>.55&&w.y<.8)&&len(set.wrists[0],set.wrists[1])<.2,JSON.stringify([apart(set),set.pelvis.y,lean(set),set.wrists]));
 assert.ok(apart(easy)<.35&&easy.pelvis.y>.68);
 // Every posture between holds together. From easy to set his feet spread and his gloves come down in front of him at
 // much the same height of hip; from set to down he sinks steadily.
 let was=9,spread=0,gloves=9;
 for(let k=0;k<=40;k++){const alert=Math.min(1,k/20),ready=Math.max(0,k/20-1),q=pose({alert,ready});
  for(const i of [0,1])assert.ok(Math.abs(len(q.hips[i],q.knees[i])-.45)<1e-9&&Math.abs(len(q.knees[i],q.ankles[i])-.43)<1e-9&&Math.abs(len(q.roots[i],q.elbows[i])-.31)<1e-9&&Math.abs(len(q.elbows[i],q.wrists[i])-.28)<1e-9&&q.ankles[i].y>=.054&&q.ankles[i].y<.07,'bones at '+k);
  assert.ok(Math.abs(len(q.pelvis,q.shoulders)-.49)<.002,'trunk at '+k+' '+len(q.pelvis,q.shoulders));assert.ok((k<=20?q.pelvis.y>.70&&q.pelvis.y<.745:q.pelvis.y<was)&&q.head.y>q.pelvis.y+.4,'height at '+k);was=q.pelvis.y;
  assert.ok(apart(q)>=spread-1e-9&&q.wrists[0].y<=gloves+1e-9,'feet and gloves at '+k);spread=apart(q);gloves=q.wrists[0].y;}
});
await check('He takes the ball on a wide base with his hips at its height, gives with his hands, and is driven by the interface: down as the bowler runs in, up with the ball',async()=>{
 for(const [h,hips,angle] of [[.25,.56,60],[.9,.76,25],[1.5,.86,8]]){
  const f={id:'keeper',x:0,z:-9,keeping:44,alert:1,ready:0,hands:{x:.1,h,z:-8.72},action:'catch',actionBlend:1},at=C.FielderRig.pose({...f,taken:-.2},0),held=C.FielderRig.pose({...f,taken:0},0),given=C.FielderRig.pose({...f,taken:K.giveTime},0),ball=R.v(.1,h,.28);
  assert.deepEqual(plain(at),plain(held));assert.ok(Math.abs(K.take(h).hips-hips)<.005&&Math.abs(K.take(h).lean*deg-angle)<.5);
  assert.ok(Math.abs(at.pelvis.y-hips)<.005&&apart(at)>.74&&apart(at)<.8,JSON.stringify([at.pelvis.y,apart(at)]));
  // Both gloves are on the ball, a hand's width apart.
  const middle=R.mul(R.add(at.wrists[0],at.wrists[1]),.5);assert.ok(len(middle,ball)<.03&&Math.abs(len(at.wrists[0],at.wrists[1])-.15)<.02,JSON.stringify([middle,ball]));
  // The give: a quarter of a second after it the gloves have come back towards his body, by no more than `give`, and he has begun to rise.
  const after=R.mul(R.add(given.wrists[0],given.wrists[1]),.5),moved=len(after,middle),body=R.add(given.pelvis,R.v(0,.22,0));
  assert.ok(moved>.06&&moved<=K.give+.02&&len(after,body)<len(middle,R.add(at.pelvis,R.v(0,.22,0)))-.04,JSON.stringify({h,moved}));assert.ok(given.pelvis.y>=at.pelvis.y&&given.pelvis.y<=.86+1e-9);
  for(const q of [at,given])for(const i of [0,1])assert.ok(Math.abs(len(q.hips[i],q.knees[i])-.45)<1e-9&&Math.abs(len(q.knees[i],q.ankles[i])-.43)<1e-9&&Math.abs(len(q.roots[i],q.elbows[i])-.31)<1e-9&&Math.abs(len(q.elbows[i],q.wrists[i])-.28)<1e-9);
 }
 // Bowling, the keeper is in the picture. He goes down as the bowler runs in, and comes up as the ball comes to him.
 const run=async options=>{const h=host('T20',bowlingFixture('T20'),options),n=await startBowling(h),s=h.u.get(),rows=[];
  const look=()=>{const drawn=frame(h,0),i=drawn.fielders.findIndex(f=>f.id==='keeper');if(i>=0)rows.push({f:drawn.fielders[i],p:drawn.poses[i],released:!!s.bowlingAction?.released,phase:s.phase});};
  look();while(s.bowlingAction.age<933){h.step(20);look();}h.u.pointerMove(pointer(n,180,300));h.u.pointerUp(pointer(n,180,300));assert.equal(s.bowlingAction.released,true);
  for(let i=0;i<80&&s.phase==='flight';i++){h.step(20);look();}return rows;};
 const rows=await run({}),held=rows.filter(r=>!r.released),flight=rows.filter(r=>r.released&&r.phase==='flight');
 assert.ok(held.length>20&&flight.length>15,JSON.stringify([held.length,flight.length]));
 for(const r of rows){assert.equal(r.f.keeping,44);assert.ok(r.f.ready>=0&&r.f.ready<=1&&r.f.alert>=r.f.ready-1e-9);}
 assert.equal(held[0].f.ready,0);assert.ok(held.at(-1).f.ready>.9&&held.every((r,i)=>!i||r.f.ready>=held[i-1].f.ready-1e-9));
 assert.ok(Math.abs(held.at(-1).p.pelvis.y-K.down.hips)<.03&&apart(held.at(-1).p)>.76,JSON.stringify([held.at(-1).p.pelvis.y,apart(held.at(-1).p)]));
 assert.ok(flight.every(r=>r.f.alert===1)&&flight.at(-1).f.ready<.05&&Math.abs(flight.at(-1).p.pelvis.y-K.set.hips)<.03,JSON.stringify([flight.at(-1).f.ready,flight.at(-1).p.pelvis.y]));
 // With motion reduced he waits as he always did (and, standing still, is posed once and drawn from that).
 const still=(await run(reduced)).filter(r=>!r.released);assert.ok(still.length>=1);for(const r of still){assert.equal(r.f.ready,0);assert.equal(r.f.alert,0);assert.deepEqual(plain(r.p),plain(C.FielderRig.pose({...r.f,keeping:undefined},0)));}
 // Batting, he is seen when he catches one: the replay shows the take on a wide base and the give after it.
 const {saved,height}=caughtBehind('TEST'),h=host('TEST',saved);await h.n('resumeBtn').click();const s=h.u.get(),takes=[];
 for(let i=0;i<700;i++){h.step(16);const drawn=frame(h,i*16),k=drawn.fielders.findIndex(f=>f.id==='keeper');if(k>=0&&drawn.fielders[k].taken!==undefined)takes.push({f:drawn.fielders[k],p:drawn.poses[k]});if(s.phase==='result'&&s.resultAge>6500)break;}
 const before=takes.filter(t=>t.f.taken<0&&t.f.taken>-.05&&t.f.actionBlend>.9),after=takes.filter(t=>t.f.taken>K.giveTime*.6);
 assert.ok(before.length>0&&after.length>0,JSON.stringify([takes.length,before.length,after.length]));
 for(const t of takes)assert.equal(t.f.keeping,44);
 for(const t of before)assert.ok(t.f.action==='catch'&&apart(t.p)>.7&&Math.abs(t.p.pelvis.y-K.take(height).hips)<.03,JSON.stringify([apart(t.p),t.p.pelvis.y,height]));
});
await check('The bowler\'s delivery stride is the side film\'s: longer, with the hips carried further over the back foot and a straight front leg at landing; the release and what follows are untouched',()=>{
 const balls=[{arm:'right',releaseX:.43,releaseH:2.14},{arm:'left',releaseX:-.60,releaseH:2.14}];
 const figure=(E,ball,t)=>{const root=E.Bowl.root(ball,t),p=E.FielderRig.pose({id:'bowler',...root,bowling:true,bowlingPhase:1,delivery:ball,moving:true,motion:42,deliver:t},0),side=ball.arm==='left'?0:1,z=q=>18.4-(root.z+q.z);
  return{root,p,pelvis:z(p.pelvis),back:z(p.ankles[side]),front:z(p.ankles[1-side]),height:p.pelvis.y,backKnee:bend(p.hips[side],p.knees[side],p.ankles[side]),frontKnee:bend(p.hips[1-side],p.knees[1-side],p.ankles[1-side]),joints:[p.pelvis,p.shoulders,p.head,...p.hips,...p.knees,...p.ankles,...p.roots,...p.elbows,...p.wrists]};};
 for(const ball of balls){
  const now=t=>figure(C,ball,t),was=t=>figure(O,ball,t),land=now(B.back),plant=now(-.05),stride=plant.front-now(-.3).back;
  // Along the pitch, about the release point: a stride of 1.35 m where it was 1.02 m; 1.5 legs of this rig, as the film's bowler's is of his.
  assert.ok(Math.abs(stride-1.35)<.01&&Math.abs(was(-.05).front-was(-.3).back-1.02)<.01,String(stride));assert.ok(stride/.88>1.45&&stride/.88<1.6);
  // He lands with his hips behind the back foot and carries them a metre and a half to the release, half a metre further than he did.
  assert.ok(land.back-land.pelvis>.24&&land.back-land.pelvis<.32,String(land.back-land.pelvis));
  const carried=now(0).pelvis-land.pelvis,before=was(0).pelvis-was(B.back).pelvis;assert.ok(Math.abs(carried-1.5)<.02&&Math.abs(before-1.12)<.02,JSON.stringify([carried,before]));
  // He keeps his run through the stride and is braked by the front foot: over 4.4 m/s to its landing, under 3.2 after it.
  const speed=(a,b)=>(now(b).pelvis-now(a).pelvis)/(b-a);
  assert.ok(speed(B.back,B.front)>4.4&&speed(B.back,B.front)<B.speed+.2&&speed(B.front+.05,0)<3.2&&speed(B.front+.05,0)>2.4,JSON.stringify([speed(B.back,B.front),speed(B.front+.05,0)]));
  // The back knee gives on landing; the front leg lands straight at full reach with the hips at their lowest, gives, and braces for the release.
  assert.ok(land.backKnee<25&&now(-.27).backKnee>50&&now(-.27).backKnee<65,JSON.stringify([land.backKnee,now(-.27).backKnee]));
  const touch=now(B.front);assert.ok(touch.frontKnee<8&&touch.front-touch.pelvis>.6&&touch.front-touch.pelvis<.66&&touch.height<.75,JSON.stringify(touch));
  for(let t=-.34;t<=.05;t+=.01)assert.ok(now(t).height>=touch.height-.012,'lowest at landing, not at '+t);
  assert.ok(now(-.10).frontKnee>25&&now(-.10).frontKnee<40&&now(-.01).frontKnee<6&&now(.03).frontKnee<6,JSON.stringify([now(-.10).frontKnee,now(-.01).frontKnee]));
  // At the release, and from 0.05 s after it, he is the figure revision 43 drew, to a hair; in the run-up he is that figure 0.38 m further back.
  for(const t of [0,.05,.08,.12,.2,.33,.5,.8,1.1]){const a=now(t),b=was(t);assert.ok(Math.abs(a.root.x-b.root.x)<1e-12&&Math.abs(a.root.z-b.root.z)<1e-12);a.joints.forEach((q,i)=>assert.ok(len(q,b.joints[i])<1e-9,'joint '+i+' at '+t));}
  for(const t of [-.85,-.7,-.6,-.5,-.47]){const a=now(t),b=was(t);assert.ok(Math.abs(a.root.x-b.root.x)<1e-12&&Math.abs(a.root.z-b.root.z-.38)<1e-9,'root at '+t);a.joints.forEach((q,i)=>assert.ok(len(q,b.joints[i])<1e-9,'joint '+i+' at '+t));}
 }
 // Through the side film's camera the rig is now nearer the film than it was, from the back foot's landing to the front foot's.
 const film=JSON.parse(fs.readFileSync(path.join(__dirname,'tools/motion/bowl-side-film.json'),'utf8')),a=film.angle*Math.PI/180,k=.88/film.leg,ball=balls[0],marks=[[film.events.takeoff,B.takeoff],[film.events.back,B.back],[film.events.front,B.front],[0,0]];
 const clock=t=>{if(t<=marks[0][0])return t-marks[0][0]+marks[0][1];if(t>=0)return t;let i=0;while(marks[i+1][0]<t)i++;return marks[i][1]+(t-marks[i][0])/(marks[i+1][0]-marks[i][0])*(marks[i+1][1]-marks[i][1]);};
 const seen=(E,t)=>{const f=figure(E,ball,t),at=q=>{const x=ball.releaseX-(f.root.x+q.x),z=18.4-(f.root.z+q.z);return[z*Math.cos(a)+x*Math.sin(a),q.y];};return{pelvis:at(f.p.pelvis),backAnkle:at(f.p.ankles[1]),frontAnkle:at(f.p.ankles[0])};};
 const fit=E=>{const home=seen(E,-.05).frontAnkle,sum={pelvis:0,backAnkle:0,frontAnkle:0};let n=0;
  for(const s of film.samples){if(s.t<film.events.back||s.t>film.events.front)continue;const r=seen(E,clock(s.t));n++;for(const key in sum)sum[key]+=Math.hypot(s[key][0]*k-(r[key][0]-home[0]),s[key][1]*k-(r[key][1]-home[1]));}
  assert.ok(n>10);return Object.fromEntries(Object.entries(sum).map(([key,v])=>[key,v/n]));};
 const mine=fit(C),old=fit(O);
 assert.ok(film.slowed===5&&film.angle===34&&Math.abs(film.events.back+.354)<.01&&Math.abs(film.events.front+.142)<.01,'the film\'s own moments are within a frame of the rig\'s');
 assert.ok(mine.pelvis<.19&&mine.backAnkle<.14&&mine.pelvis<old.pelvis*.5&&mine.backAnkle<old.backAnkle*.4&&mine.frontAnkle<old.frontAnkle,JSON.stringify({mine,old}));
});
await check('Nothing a ball does has changed: deliveries, the computer\'s strokes, every outcome and every save are revision 43\'s',()=>{
 assert.equal(C.R43.scoringVersion,43);
 for(const format of ['TEST','T20']){
  const league=O.Season.create(4,format,'eng');let c=O.Season.begin(league),mine=C.Season.begin(C.Season.create(4,format,'eng')),n=0;
  assert.deepEqual(plain(mine),plain(c));
  for(;n<240&&c.phase==='play';n++){
   const m=O.Contest.current(c),d=O.Innings.delivery(m),now=C.Innings.delivery(copy(m));assert.equal(now.ball.scoringVersion,43);assert.deepEqual(plain(now),plain(d));
   const prepared={...m,rngState:d.rngState},bot=O.Opposition.input(prepared,d.ball,c);assert.deepEqual(copy(C.Opposition.input(copy(prepared),copy(d.ball),copy(c))),copy(bot));
   const late=bot.shot?{...bot.shot,error:Math.abs(bot.shot.error)+110,rawError:Math.abs(bot.shot.error)+110}:{angle:20,mode:'ground',effort:.7,error:150,rawError:150};
   for(const input of [bot.shot,late,null]){
    assert.deepEqual(copy(C.Shot.resolve(copy(d.ball),input,m.batters[m.striker],C.Innings.field(prepared,d.ball),bot.rngState)),copy(O.Shot.resolve(d.ball,input,m.batters[m.striker],O.Innings.field(prepared,d.ball),bot.rngState)));
    assert.deepEqual(plain(C.Rules.pad(copy(d.ball),input)),plain(O.Rules.pad(d.ball,input)));
   }
   const next=O.Opposition.ball(c),same=C.Opposition.ball(copy(c));assert.deepEqual(plain(same),plain(next));c=next.contest;
  }
  assert.ok(n>100,format+' '+n);
  // This build packs a career as revision 43 packed it and accepts what revision 43 saved; a ball of a version this build does not know is still refused.
  const session={league,contest:c,match:O.Contest.current(c),recorded:false,...O.Restart.view()},app=()=>({schema:5,active:format,wallet:O.Economy.create(),sessions:{[format]:copy(session)}}),saved=O.CareerSave.pack(app());
  assert.equal(saved.schema,5);assert.deepEqual(plain(C.CareerSave.pack(app())),plain(saved));C.CareerSave.validate(JSON.parse(JSON.stringify(saved)));
  if(c.phase==='play'){const d=C.Innings.delivery(C.Contest.current(c)),flight=v=>C.CareerSave.pack({schema:5,active:format,wallet:C.Economy.create(),sessions:{[format]:{...session,pending:{...d.ball,scoringVersion:v},phase:'flight',elapsed:0}}});
   C.CareerSave.validate(JSON.parse(JSON.stringify(flight(43))));assert.throws(()=>C.CareerSave.validate(JSON.parse(JSON.stringify(flight(44)))));}
 }
});
console.log(`All ${groups} R44 groups passed.`);
})().catch(e=>{console.error(e);process.exit(1);});
