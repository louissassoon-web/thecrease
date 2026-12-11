// Recreate the live decisions and inspect the coordinates passed to the canvas.
const assert=require('node:assert/strict');
const {C,host,copy}=require('./check-display-input.cjs');
function fixture(){
 const format='TEST',league=C.Season.create(1,format,'eng'),contest=C.Season.begin(league);
 return C.CareerSave.pack({schema:5,active:format,wallet:C.Economy.create(),sessions:{TEST:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view()}}});
}
const inputs=[null,{angle:0,mode:'defend',effort:.2,error:65},{angle:-95,mode:'loft',effort:.95,error:30},{angle:25,mode:'ground',effort:.7,error:130,callRuns:true}];
function examples(m){
 const found={};
 for(let i=1;i<=7000;i++){
  const d=C.BowlingControl.prepare({...m,rngState:i*571},{line:[0,.14,.7,1.1,-.7][i%5]}),ball=C.BowlingControl.release(d.ball,[690,890,1130][i%3]),input=inputs[i%4];
  const r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event,example={r,ball,input};
  if(r.dismissalKind==='bowled')found.bowled??=example;
  if(r.dismissalKind==='caught'&&e.h>.5)found[r.edge?'edge':'caught']??=example;
  if(r.dismissalKind==='caught'&&e.h>=.16&&e.h<.43)found.low??=example;
  if(r.extrasDetail.byes===4&&e.z<p.keeper.z-2)found.byes??=example;
  if(p.returnChoice&&p.throw&&p.running&&e.time>1.8&&Math.hypot(e.x,e.z)>25)found.pickup??=example;
  if(Object.keys(found).length===6)break;
 }
 const base=C.Innings.delivery(m).ball,input={angle:35,mode:'ground',error:400,effort:.8};
 for(const h of [.10,.25,.32])for(let line=-.12;line<.13&&!found.lbw;line+=.015){
  const ball={...base,noBall:false,freeHit:false,fullToss:false,battingHand:'right',line,releaseX:0,swing:0,kick:0,length:3,lengthName:'full',contactH:h};
  ball.preTime=(18.4-ball.length)/(ball.speed/3.6);ball.postTime=ball.length/(ball.speed/3.6*.79);ball.duration=(ball.preTime+ball.postTime)*2600;ball.bounceT=ball.preTime/(ball.preTime+ball.postTime);
  const r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),71);if(r.dismissalKind==='lbw')found.lbw={r,ball,input};
 }
 assert.equal(Object.keys(found).length,7,Object.keys(found).join(', '));return found;
}
function mount(h,sample,t=0){
 const s=h.u.get(),{r,ball,input}=copy(sample);
 Object.assign(s,{pending:ball,live:{...r,batter:s.match.striker,nonStriker:s.match.nonStriker,presentationVersion:18},phase:'inPlay',resultAge:t*1000,elapsed:ball.duration,shot:input,fieldBrief:false,motionVersion:29,ballBridge:null});
 h.u.renderUI();return s;
}
function inFrame(cam,p){
 const q=C.View.project(p.x,p.z,p.h??0,cam,390,400);
 assert.ok(q.depth>.6&&q.x>=0&&q.x<=390&&q.y>=0&&q.y<=400,JSON.stringify({q,p,cam}));
}
async function open(){const h=host('TEST',fixture());await h.n('resumeBtn').click();return h;}
function untilFilm(h){for(let n=0;h.n('wicketFilm').hidden&&n<300;n++)h.step(100);assert.equal(h.n('wicketFilm').hidden,false);}
function finish(h){for(let n=0;!h.n('wicketFilm').hidden&&n<100;n++)h.step(100);assert.equal(h.n('wicketFilm').hidden,true);}
function closeExample(source,delta){
 const a=copy(source),r=a.r,p=r.play,leg=C.Running.leg(p.throw.breakTime-C.Running.duration-.12+delta,0);
 a.r=C.Running.finish(r,[leg],p.throw);return a;
}
(async()=>{
 const initial=await open(),shots=examples(initial.u.get().match);
 const b=mount(initial,shots.byes),p=b.live.play,end=p.event.time;
 // The clock runs, as it does in play: the main view is kept while the ball is in it. R41, on the owner's decision of
 // 10 December 2026: the picture goes to the ball only when a fielder is close behind it. Byes with nobody near are seen
 // out from the main view, which from the bowler's end looks straight at them (check-r41.cjs has the chases).
 const chased=p.event.chaser&&p.event.chaser.arrival-end<=1.6;let held=0,followed=0,first=null;
 for(let n=0;n<900;n++){
  initial.step(50);initial.u.drawField(0);const age=C.Fielding.playback(p,b.resultAge);if(age>end+.5)break;
  const cam=initial.u.presentation().camera,ball=C.Fielding.ballAt(p,age);inFrame(cam,ball);first??=copy(cam);
  if(age<.2){assert.ok(cam.tz>p.keeper.z,'The main view was left while the ball was still in it');held++;}
  if(age>end+.1){if(chased)assert.ok(cam.tz<p.keeper.z-5,'Camera returned to the pitch at the boundary');else assert.deepEqual(copy(cam),first,'The main view was left for byes nobody was chasing');followed++;}
 }
 assert.ok(held>0&&followed>0);
 console.log('PASS Four byes stay visible from contact to the rope, followed only if a fielder is close behind them.');
 for(const selected of [0,1]){
  const h=await open(),a=copy(shots.pickup),p=a.r.play,t=p.event.time;
  a.r=C.Running.finish(a.r,[C.Running.leg(t-.32,0)],p.throw);
  const chosen=C.ReturnControl.choose(a.r,selected,t+.012);assert.equal(chosen.play.returnChoice.end,selected);
  const s=mount(h,{...a,r:chosen},t+.012);let firstScale,lastScale;
  for(let time=t+.012;time<=chosen.play.throw.breakTime+.02;time+=.037){
   s.resultAge=time*1000;h.u.drawField(time*1000);const cam=h.u.presentation().camera,frame=C.TeamField.frame(s.live,time),target=chosen.play.throw.target;
   // R40: the batter running to the chosen end stays in shot; the other is let go so the picture can close on the stumps.
   inFrame(cam,frame.ball);inFrame(cam,target);const r=frame.runners[selected===1?0:1];inFrame(cam,r.tip);inFrame(cam,{...r,h:1.85});
   const scale=C.View.project(target.x,target.z,target.h,cam,390,400).unit;firstScale??=scale;lastScale=scale;
  }
  assert.ok(lastScale>firstScale*1.3,'The camera did not close in at the '+selected+' end: '+firstScale+' to '+lastScale);
 }
 console.log('PASS Both selected return ends close in on the stumps while the ball, the wicket and the batter running to it stay in frame.');
 for(const name of ['bowled','caught','edge','lbw','low','runOut','safe']){
  const h=await open(),sample=name==='runOut'||name==='safe'?closeExample(shots.pickup,name==='runOut'?.09:-.09):shots[name];
  const s=mount(h,sample),oldBalls=s.match.balls,oldWickets=s.match.wickets;untilFilm(h);
  const review=['low','runOut','safe'].includes(name);assert.equal(h.n('filmTitle').textContent,review?'Umpire review':'Wicket replay');
  if(review)assert.equal(s.match.history.length,0);
  // R40: the replay is a close shot, so the ball may come into it a moment after the film starts.
  let first;for(let n=0;n<60&&!first;n++){h.u.drawField(0);first=h.u.takePaintedBalls().at(-1);if(!first)h.step(50);}assert.ok(first,'Replay drew no ball for '+name);
  await h.n('menuBtn').click();const age=s.resultAge;h.step(100);assert.equal(s.resultAge,age);
  const restored=C.CareerSave.validate(JSON.parse(h.storage.get('cricket.career.v5'))).sessions.TEST;
  assert.equal(restored.match.history.length,review?0:1);
  await h.n('resumeBtn').click();
  if(name==='edge'){assert.match(h.n('filmEvidence').textContent,/edge/i);for(let n=0;n<25&&!/taken by/i.test(h.n('filmEvidence').textContent);n++)h.step(100);assert.match(h.n('filmEvidence').textContent,/taken by/i);}
  if(name==='safe'||name==='caught'||name==='lbw'){finish(h);}
  else{await h.n('filmSkip').click();await h.n('filmSkip').dispatch('click');}
  assert.equal(h.n('wicketFilm').hidden,true);assert.equal(s.match.history.length,1);assert.equal(s.match.balls,oldBalls+Number(C.Rules.legal(sample.r)));
  assert.equal(s.match.wickets,oldWickets+Number(sample.r.wicket));h.step(80);assert.equal(s.match.history.length,1);
 }
 console.log('PASS Bowled, caught, edged catches, LBW and both close crease decisions use recorded play. Pause, skip and natural completion score once.');
 const h=await open();h.n('reducedMotionToggle').checked=true;await h.n('reducedMotionToggle').dispatch('change',{target:h.n('reducedMotionToggle')});
 mount(h,shots.edge);untilFilm(h);h.u.drawField(0);const camera=copy(h.u.presentation().camera);for(let i=0;i<6;i++){h.step(70);h.u.drawField(i);assert.deepEqual(copy(h.u.presentation().camera),camera);}
 await h.n('filmSkip').click();console.log('PASS Reduced motion holds one angle; the replay can be skipped immediately.');
})().catch(e=>{console.error(e);process.exitCode=1;});
