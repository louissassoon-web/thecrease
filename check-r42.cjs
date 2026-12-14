// R42. The bowler's action, shaped on a film. Presentation only: the engine and the manual release read what they read before.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {C,host,pointer,copy}=require('./check-display-input.cjs');
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(__dirname+'/review-fixtures/core-v40.js','utf8'),box);const O=box.Cricket;
let groups=0;async function check(name,fn){await fn();groups++;console.log('PASS '+name);}
const R=C.BatterRig,B=C.Bowl,len=(a,b)=>R.length(R.sub(a,b)),plain=x=>JSON.parse(JSON.stringify(x));
const balls=[{arm:'right',releaseX:.43,releaseH:2.14},{arm:'left',releaseX:-.60,releaseH:2.14},{arm:'right',releaseX:.54,releaseH:1.96},{arm:'right',releaseX:-.93,releaseH:2.14}];
const side=ball=>ball.arm==='left'?0:1;
// The figure as the interface draws it t seconds from release, with its joints in the world.
function figure(ball,t,more={}){
 const root=B.root(ball,t),p=C.FielderRig.pose({id:'bowler',...root,bowling:true,bowlingPhase:1,delivery:ball,moving:true,motion:42,deliver:t,...more},0),w=q=>({x:root.x+q.x,y:q.y,z:root.z+q.z});
 return{root,p,w,joints:[p.pelvis,p.shoulders,p.head,...p.hips,...p.knees,...p.ankles,...p.roots,...p.elbows,...p.wrists].map(w)};
}
const held=(ball,age)=>figure(ball,B.clock.held(age),{held:true,bowlingPhase:C.BowlingControl.phase(age)});
function fixture(format,batting){
 for(let seed=1;seed<200;seed++){const league=C.Season.create(seed,format,'eng'),contest=C.Season.begin(league);if(C.Contest.ownTurn(contest)!==batting)continue;
  return C.CareerSave.pack({schema:5,active:format,sessions:{[format]:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view()}}});}
}
// Figures the interface hands to the rig while it draws one frame.
function drawn(h,now=0){const seen=[],real=C.FielderRig.pose;C.FielderRig.pose=function(f,t){seen.push(f);return real.call(this,f,t);};try{h.u.drawField(now);}finally{C.FielderRig.pose=real;}return seen;}
async function start(h){await h.n('resumeBtn').click();const n=h.n('swipePad');h.u.pointerDown(pointer(n,180,360));while(h.u.get().fieldBrief)h.step();if(!h.u.gesture())h.u.pointerDown(pointer(n,180,360));for(let i=0;i<180&&!h.u.get().bowlingAction?.running;i++){h.step();if(!h.u.get().fieldBrief&&!h.u.gesture())h.u.pointerDown(pointer(n,180,360));}return n;}
(async()=>{
await check('Without `deliver` the bowler is posed as he was, and the pose the release reads is revision 40\'s to the last digit',()=>{
 for(const ball of balls)for(let phase=0;phase<=1.14;phase+=.01){
  const f={id:'bowler',x:.4,z:19,bowling:true,moving:true,bowlingPhase:phase,delivery:ball};
  assert.deepEqual(plain(C.FielderRig.pose(f,phase*2)),plain(O.FielderRig.pose(f,phase*2)));
  assert.deepEqual(plain(C.FielderRig.pose({...f,motion:42},phase*2)),plain(O.FielderRig.pose(f,phase*2)));
 }
 // Everyone else passes through this revision's wrapper untouched, with or without a delivery clock.
 for(let t=0;t<4;t+=.13)for(const f of [{id:'cover',x:10,z:8,moving:true,gait:1,travel:t,heading:{x:.6,z:.8},teamVersion:10},{id:'point',x:-12,z:6},{id:'umpire',x:0,z:21.8,umpire:true},{id:'non-striker',x:.9,z:17,batting:true,moving:true,direction:-1,progress:t/4,travel:t*2.6,tip:{x:.9,z:16}}])
  assert.deepEqual(plain(C.FielderRig.pose({...f,motion:42,deliver:t-.5},t)),plain(C.FielderRig.pose({...f,motion:41},t)));
});
await check('While the ball is held the drawn hand is at the height the release reads, exactly, and on the line of the release point',()=>{
 for(const ball of balls){let near=9,far=-9;
  for(let age=450;age<=1400;age++){
   const phase=C.BowlingControl.phase(age),{p,root}=held(ball,age),hand=p.wrists[side(ball)],reads=O.FielderRig.pose({id:'bowler',x:0,z:0,bowling:true,moving:true,bowlingPhase:phase,delivery:ball},phase*2).wrists[side(ball)];
   assert.equal(hand.y,reads.y,'height at '+age);assert.ok(Math.abs(root.x+hand.x-ball.releaseX)<1e-12,'line at '+age);
   if(age>=690&&age<=1135){near=Math.min(near,root.z+hand.z-18.4);far=Math.max(far,root.z+hand.z-18.4);}
  }
  // Along the pitch the hand is where the arm is: within 0.4 m of the release point for anything from a yorker to a long hop.
  assert.ok(near>-.4&&far<.4,JSON.stringify({near,far}));
 }
});
await check('A ball bowled by hand leaves from where it left before: the release reads revision 40\'s pose, not the figure',async()=>{
 for(const wait of [470,700,933,1120]){
  const h=host('T20',fixture('T20',false)),n=await start(h),s=h.u.get();
  while(s.bowlingAction.age<wait)h.step(4);
  const age=s.bowlingAction.age,before=copy(s.pending),phase=C.BowlingControl.phase(age),i=before.arm==='left'?0:1,
   reads=O.FielderRig.pose({id:'bowler',x:0,z:0,bowling:true,moving:true,bowlingPhase:phase,delivery:before},phase*2).wrists[i];
  // During the action the interface draws the new figure, holding the ball.
  const f=drawn(h).find(f=>f.id==='bowler');assert.equal(f.motion,42);assert.equal(f.held,true);assert.ok(Math.abs(f.deliver-B.clock.held(age))<1e-12);
  assert.deepEqual({x:f.x,z:f.z},B.root(before,f.deliver));
  h.u.pointerMove(pointer(n,180,300));h.u.pointerUp(pointer(n,180,300));
  assert.equal(s.bowlingAction.released,true,'released at '+age);
  const rootX=before.releaseX-reads.x;
  assert.equal(s.pending.releaseH,reads.y);assert.equal(s.pending.releaseX,rootX+reads.x);assert.deepEqual(copy(s.pending.manualBowling.root),{x:rootX,z:18.4-reads.z});
  assert.equal(s.pending.manualBowling.phase,phase);
  // After it he follows through: the clock carries on from the moment of release and the hand is let go.
  const g=drawn(h).find(f=>f.id==='bowler');assert.equal(g.held,false);assert.ok(Math.abs(g.letGo-(phase-1)*B.turn)<1e-12);assert.ok(Math.abs(g.deliver-B.clock.released(phase,s.elapsed))<1e-12);
  for(let i=0;i<30;i++)h.step(10);const later=drawn(h).find(f=>f.id==='bowler');assert.ok(later.deliver>g.deliver+.1,JSON.stringify([g.deliver,later.deliver,s.elapsed]));
 }
});
await check('Batting, the bowler runs in on the clock of the ball, lets go where and when the ball leaves, and then stands at ease',async()=>{
 const h=host('TEST');await h.n('resumeBtn').click();const s=h.u.get();
 // Waiting for the ball he stands at ease where he stood before.
 const waiting=drawn(h).find(f=>f.id==='bowler');assert.equal(waiting.deliver,9);assert.equal(waiting.z,17.1);
 await h.n('bowlBtn').click();await h.n('readyBallBtn').click();assert.equal(s.phase,'flight');
 const seen=[];for(let i=0;i<200&&s.phase==='flight'&&s.elapsed<700;i++){const f=drawn(h).find(f=>f.id==='bowler');if(f)seen.push({elapsed:s.elapsed,f});h.step(8);}
 assert.ok(seen.length>50&&seen[0].elapsed<-700);
 for(const {elapsed,f} of seen){assert.equal(f.motion,42);assert.ok(Math.abs(f.deliver-elapsed/1000)<1e-12);assert.deepEqual({x:f.x,z:f.z},B.root(s.pending,f.deliver));assert.equal(f.held,undefined);}
 for(const ball of balls){
  const {p,root}=figure(ball,0),hand=p.wrists[side(ball)];
  assert.ok(Math.abs(root.x+hand.x-ball.releaseX)<1e-9&&Math.abs(hand.y-ball.releaseH)<1e-9&&Math.abs(root.z+hand.z-18.4)<.12,JSON.stringify({hand,root}));
  // At ease he is the standing fielder, where the bowler stands once the ball is dead.
  const rest=C.FielderRig.pose({id:'bowler',x:ball.releaseX,z:17.1,bowling:true,delivery:ball,motion:42,deliver:9},0),stand=O.FielderRig.pose({id:'bowler',x:ball.releaseX,z:17.1,heading:{x:0,z:-1}},0);
  assert.deepEqual(plain(rest),plain(stand));const end=B.root(ball,1.2);assert.ok(Math.hypot(end.x-ball.releaseX,end.z-17.1)<1e-9,JSON.stringify(end));
 }
});
await check('The action holds together: feet stay where they are planted, limbs keep their length, nothing goes under the ground and nothing jumps',()=>{
 for(const ball of balls){
  const b=side(ball),f=1-b,back=[],front=[];
  let last=null,lastZ=99;
  for(let t=-.85;t<=1.1;t+=.002){
   const fig=figure(ball,t),{p,w}=fig;
   for(let i=0;i<2;i++){assert.ok(Math.abs(len(p.hips[i],p.knees[i])-.45)<1e-9&&Math.abs(len(p.knees[i],p.ankles[i])-.43)<1e-9&&Math.abs(len(p.roots[i],p.elbows[i])-.31)<1e-9&&Math.abs(len(p.elbows[i],p.wrists[i])-.28)<1e-9,'limb at '+t);assert.ok(p.ankles[i].y>=.054,'foot at '+t);}
   assert.ok(Math.abs(len(p.pelvis,p.shoulders)-.49)<.012,'trunk at '+t);assert.ok(p.head.y>p.pelvis.y-.05);
   if(t>-.34&&t<-.2)back.push(w(p.ankles[b]));if(t>-.12&&t<.15)front.push(w(p.ankles[f]));
   // He always goes towards the batter, and no joint moves more than 9 cm in two thousandths of a second: 45 m/s, faster than a bowling hand.
   assert.ok(fig.root.z<lastZ+1e-9,'forward at '+t);lastZ=fig.root.z;
   if(last)for(let k=0;k<fig.joints.length;k++)assert.ok(len(fig.joints[k],last[k])<.09,'jump of joint '+k+' at '+t.toFixed(3));last=fig.joints;
  }
  const spread=a=>Math.max(...a.map(q=>Math.hypot(q.x-a[0].x,q.z-a[0].z)));
  assert.ok(spread(back)<1e-9,'back foot '+spread(back));assert.ok(spread(front)<.012,'front foot '+spread(front));
  // The front foot lands behind the popping crease: a fair delivery. R44: the stride between the feet is the side
  // film's, 1.35 m for this figure where the hand-set one was 1.02 m, so the back foot now lands some way behind the
  // bowling crease where it used to land on it (this line asked for within 0.25 m of the crease until revision 44).
  assert.ok(back[0].z-C.Rules.wickets[1]>.25&&back[0].z-C.Rules.wickets[1]<.55&&front[0].z>C.Rules.crease[1]+.1&&Math.abs(back[0].z-front[0].z-1.35)<.02,JSON.stringify({back:back[0],front:front[0]}));
  // Held, then let go at any moment the game allows: no joint jumps as the hand is released.
  for(const age of [450,690,933,1135,1400]){let was=held(ball,age).joints;const phase=C.BowlingControl.phase(age);
   for(let ms=0;ms<=900;ms+=2){const now=figure(ball,B.clock.released(phase,ms),{letGo:(phase-1)*B.turn,bowlingPhase:phase}).joints;for(let k=0;k<now.length;k++)assert.ok(len(now[k],was[k])<.09,'release at '+age+', joint '+k+', '+ms+' ms');was=now;}}
  let was=null;for(let age=0;age<=1400;age+=2){const now=held(ball,age).joints;if(was)for(let k=0;k<now.length;k++)assert.ok(len(now[k],was[k])<.09,'held at '+age+', joint '+k);was=now;}
 }
});
await check('The clocks run forward without a break, and a left-armer is the mirror image of a right-armer',()=>{
 let t=-9;for(let age=0;age<=1400;age++){const now=B.clock.held(age);assert.ok(now>t);t=now;}
 assert.ok(Math.abs(B.clock.held(449.999)-B.clock.held(450))<1e-6);assert.equal(B.clock.held(0),-.85);assert.ok(Math.abs(B.clock.held(933.3333333333334))<1e-9);
 for(const phase of [.855,.93,1,1.1]){assert.equal(B.clock.released(phase,0),(phase-1)*B.turn);let was=-9;for(let ms=0;ms<1500;ms+=5){const now=B.clock.released(phase,ms);assert.ok(now>was);was=now;}assert.ok(B.clock.released(phase,1000)-B.clock.released(phase,0)>.8);}
 assert.equal(B.clock.flight(-850),-.85);
 const right={arm:'right',releaseX:.43,releaseH:2.14},left={arm:'left',releaseX:-.43,releaseH:2.14},flip=q=>({x:-q.x,y:q.y,z:q.z});
 // While the hand's height rules, the two differ by what revision 40's own hands differ by: its left and right hands are not quite mirror images.
 let worst=0;
 for(let t=-.8;t<1;t+=.01){const a=figure(right,t).p,b=figure(left,t).p,near=t>-.085&&t<.07?.03:1e-9;
  // In the run-up the captured stride is not mirrored: the other foot leads, half a stride on.
  if(t>-.36){for(const k of ['pelvis','shoulders','head']){worst=Math.max(worst,len(a[k],flip(b[k])));assert.ok(len(a[k],flip(b[k]))<near,k+' at '+t);}for(const k of ['hips','knees','ankles','roots','elbows','wrists'])for(let i=0;i<2;i++)assert.ok(len(a[k][i],flip(b[k][1-i]))<near,k+' at '+t);}}
 assert.ok(worst<.03);
});
await check('The action keeps to the film: the same order of events at the same times, and the same shape from behind',()=>{
 const film=JSON.parse(fs.readFileSync(path.join(__dirname,'tools/motion/bowl-film.json'),'utf8')),yaw=film.yaw*Math.PI/180,ball={arm:'left',releaseX:-.60,releaseH:2.14},T=.49,
  across=p=>-p.x*Math.cos(yaw)-p.z*Math.sin(yaw),deg=r=>r*180/Math.PI,seen=t=>{const p=figure(ball,t).p,rel=(q,o)=>[(across(q)-across(o))/T,(q.y-o.y)/T];
   return{lean:deg(Math.atan2(across(p.shoulders)-across(p.pelvis),p.shoulders.y-p.pelvis.y)),tilt:deg(Math.atan2(p.roots[1].y-p.roots[0].y,across(p.roots[1])-across(p.roots[0]))),bowl:rel(p.wrists[0],p.shoulders),lead:rel(p.wrists[1],p.shoulders),p};};
 let lean=0,tilt=0,lead=0,bowl=0,n=0,m=0;
 for(const s of film.samples){if(s.t<-.35||s.t>.05)continue;const r=seen(s.t);lean+=Math.abs(r.lean-s.lean);tilt+=Math.abs(r.tilt-s.tilt);lead+=Math.hypot(r.lead[0]-s.lead[0],r.lead[1]-s.lead[1]);n++;if(s.t<=-.05){bowl+=Math.hypot(r.bowl[0]-s.bowl[0],r.bowl[1]-s.bowl[1]);m++;}}
 // Mean differences from landing to just after release: lean and shoulder tilt in degrees, wrists in trunk lengths.
 assert.ok(lean/n<6&&tilt/n<6&&lead/n<.12&&bowl/m<.3,JSON.stringify({lean:lean/n,tilt:tilt/n,lead:lead/n,bowl:bowl/m}));
 // The bowling arm is level behind him 0.07 s before release and upright at release; he leans away most after it.
 const level=seen(-.07),up=seen(0),hand=r=>r.p.wrists[0].y-r.p.roots[0].y;
 assert.ok(Math.abs(hand(level))<.08&&hand(up)>.57,JSON.stringify([hand(level),hand(up)]));
 assert.ok(seen(.15).lean>seen(0).lean+8&&seen(-.3).lean<-5);
 // Events: both feet off the ground after take-off, the back foot down from -0.35 s, the front foot from -0.15 s, the back foot gone by release.
 const feet=t=>{const p=figure(ball,t).p;return[p.ankles[0].y,p.ankles[1].y];};
 assert.ok(Math.min(...feet(-.40))>.15);assert.ok(feet(-.34)[0]<.065&&feet(-.25)[0]<.065&&feet(-.25)[1]>.3);assert.ok(feet(-.14)[1]<.075&&feet(.1)[1]<.1);assert.ok(feet(0)[0]>.2);
});
console.log(`All ${groups} R42 groups passed.`);
})().catch(e=>{console.error(e);process.exit(1);});
