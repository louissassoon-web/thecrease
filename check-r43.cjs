// R43. The striker, shaped on films of batters, under scoring version 43.
// A ball that beats the bat is judged against the figure as he is drawn, so moving the figure is a rule change and is
// gated by version: a ball of version 41 or earlier keeps the figure, and the verdicts, it was bowled with.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {C,host,copy}=require('./check-display-input.cjs');
// The engine as revision 42 shipped it: scoring version 41.
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(__dirname+'/review-fixtures/core-v41.js','utf8'),box);const O=box.Cricket;
let groups=0;async function check(name,fn){await fn();groups++;console.log('PASS '+name);}
const R=C.BatterRig,plain=x=>JSON.parse(JSON.stringify(x)),len=(a,b)=>R.length(R.sub(a,b)),deg=180/Math.PI;
const bend=(a,b,c)=>{const u=R.sub(a,b),w=R.sub(c,b);return 180-Math.acos(Math.max(-1,Math.min(1,R.dot(u,w)/(R.length(u)*R.length(w)))))*deg;};
const between=(a,b)=>Math.acos(Math.max(-1,Math.min(1,R.dot(R.unit(a),R.unit(b)))))*deg;
const pose=(E,version,more={})=>E.BatterRig.pose({angle:0,mode:'ground',archetype:'swing',height:.45,line:.1,lengthName:'full',age:0,scoringVersion:version,effort:1,ballT:1,duration:1300,...more});
const knees=p=>[bend(p.leftHip,p.leftKnee,p.leftAnkle),bend(p.rightHip,p.rightKnee,p.rightAnkle)];
const lean=p=>Math.acos((p.shoulders.y-p.pelvis.y)/len(p.shoulders,p.pelvis))*deg;
const strokes={drive:{},'off drive':{angle:20,line:.5},'on drive':{angle:-30,line:-.1},'cover drive':{angle:35,line:.35},'leg-side drive':{angle:-25,line:-.25},loft:{mode:'loft'},'high loft':{mode:'loft',height:.8,lengthName:'good'},
 defence:{mode:'defend',lengthName:'good'},'back defence':{mode:'defend',lengthName:'short',height:.9},cut:{angle:70,lengthName:'short',height:.9},pull:{angle:-80,lengthName:'short',height:1},punch:{angle:20,lengthName:'short',height:.8},
 sweep:{angle:-70,lengthName:'good',archetype:'offspin',height:.3},yorker:{lengthName:'yorker',height:.1},glance:{angle:-60,lengthName:'good',line:-.2}};
const frontFoot=['drive','off drive','on drive','cover drive','leg-side drive','loft'],legs=['pelvis','leftHip','rightHip','leftKnee','rightKnee','leftAnkle','rightAnkle'];
function fixture(E,format,batting,more=()=>({})){
 for(let seed=1;seed<200;seed++){const league=E.Season.create(seed,format,'eng'),contest=E.Season.begin(league);if(E.Contest.ownTurn(contest)!==batting)continue;
  return E.CareerSave.pack({schema:5,active:format,wallet:E.Economy.create(),sessions:{[format]:{league,contest,match:E.Contest.current(contest),recorded:false,...E.Restart.view(),...more(E,contest)}}});}
}
const inFlight=version=>(E,contest)=>{const d=E.Innings.delivery(E.Contest.current(contest));return{pending:version?{...d.ball,scoringVersion:version}:d.ball,phase:'flight',elapsed:0};};
// What the interface hands to the batter's rig while it draws one frame.
function posed(h,now=0){const seen=[],real=C.BatterRig.pose;C.BatterRig.pose=function(o){seen.push(o);return real.call(this,o);};try{h.u.drawField(now);}finally{C.BatterRig.pose=real;}return seen;}
(async()=>{
await check('New deliveries carry scoring version 43 and are otherwise the balls revision 42 bowled; a ball prepared under 41 is read, struck, missed, left alone and fielded exactly as revision 42 did; saves holding a ball of 41 or of 43 are accepted and one of 42 or 44 is refused',()=>{
 assert.equal(C.R43.scoringVersion,43);
 for(const format of ['TEST','T20']){
  const league=O.Season.create(4,format,'eng');let c=O.Season.begin(league),n=0,left=0,missed=0;
  for(;n<260&&c.phase==='play';n++){
   const m=O.Contest.current(c),d=O.Innings.delivery(m),ball=d.ball,mine=C.Innings.delivery(copy(m));
   assert.equal(ball.scoringVersion,41);assert.equal(mine.ball.scoringVersion,43);assert.deepEqual(plain({...mine.ball,scoringVersion:41}),plain(ball));assert.deepEqual(plain(mine.rngState),plain(d.rngState));
   const prepared={...m,rngState:d.rngState},bot=O.Opposition.input(prepared,ball,c);assert.deepEqual(copy(C.Opposition.input(copy(prepared),copy(ball),copy(c))),copy(bot));
   const late=bot.shot?{...bot.shot,error:Math.abs(bot.shot.error)+110,rawError:Math.abs(bot.shot.error)+110}:{angle:20,mode:'ground',effort:.7,error:150,rawError:150},early={...late,error:-170,rawError:-170};
   for(const input of [bot.shot,late,early,null]){
    const now=copy(C.Shot.resolve(copy(ball),input,m.batters[m.striker],C.Innings.field(prepared,ball),bot.rngState)),then=copy(O.Shot.resolve(ball,input,m.batters[m.striker],O.Innings.field(prepared,ball),bot.rngState));
    assert.deepEqual(now,then);assert.deepEqual(plain(C.Rules.pad(copy(ball),input)),plain(O.Rules.pad(ball,input)));
    if(!input)left++;else if(!then.contact)missed++;
   }
   const next=O.Opposition.ball(c);if(!next||next.contest===c)break;c=next.contest;
  }
  assert.ok(n>100&&left>100&&missed>30,JSON.stringify({format,n,left,missed}));
  for(const [E,version] of [[O,41],[C,43]]){const kept=C.CareerSave.validate(JSON.parse(JSON.stringify(fixture(E,format,true,inFlight()))));assert.equal(kept.sessions[format].pending.scoringVersion,version);}
  for(const version of [40,41,43])assert.equal(C.CareerSave.validate(JSON.parse(JSON.stringify(fixture(C,format,true,inFlight(version))))).sessions[format].pending.scoringVersion,version);
  for(const version of [42,44])assert.throws(()=>C.CareerSave.validate(JSON.parse(JSON.stringify(fixture(C,format,true,inFlight(version))))),/Invalid pending delivery/);
 }
});
await check('A ball of version 41 or earlier is posed as revision 42 posed it, to the last digit, for every stroke, hand and age, with a salute as it was; a ball of version 43 is not',()=>{
 const extras=[{},{footLead:120},{contactZ:.3,contactHeight:.5},{miss:{x:.1,h:.05}},{age:null,ballT:-1,aiming:true},{age:null,ballT:.4},{avoid:1,age:null,ballT:.9,lengthName:'short',height:1.6}];
 for(const version of [4,8,15,17,22,34,40,41])for(const s of Object.values(strokes))for(const hand of ['right','left'])for(let age=-900;age<=1500;age+=80)
  assert.deepEqual(plain(pose(C,version,{...s,hand,age})),plain(pose(O,version,{...s,hand,age})));
 for(const version of [22,41])for(const s of Object.values(strokes))for(const more of extras)assert.deepEqual(plain(pose(C,version,{...s,...more})),plain(pose(O,version,{...s,...more})));
 for(const k of [.2,.6,1])for(const hand of ['right','left']){const p=pose(C,41,{age:1500,hand});assert.deepEqual(plain(C.BatterRig.salute(p,k,hand)),plain(O.BatterRig.salute(pose(O,41,{age:1500,hand}),k,hand)));}
 // Revision 42's engine knows nothing of version 43 and draws its own figure for it, so it stands for "as before" here.
 let moved=0,all=0;for(const s of Object.values(strokes))for(let age=-900;age<=1500;age+=80){all++;if(len(pose(C,43,{...s,age}).shoulders,pose(O,43,{...s,age}).shoulders)>.01)moved++;}
 assert.ok(moved>all*.9,moved+' of '+all);
});
await check('Under version 43 he stands bent over a bat grounded by his back foot with his hips back, taps it on the ground, and lifts it straight back for every stroke but a sweep; every bone keeps its length, both feet stay on the ground and the bat never goes into it',()=>{
 let n=0;
 for(const s of Object.values(strokes))for(const hand of ['right','left'])for(const height of [.25,1.2])for(const line of [-.3,.5])for(const footLead of [0,160])for(let age=-900;age<=1500;age+=30){
  const p=pose(C,43,{...s,hand,line,footLead,height:s.height??height,age});n++;
  for(const side of ['left','right']){
   assert.ok(Math.abs(len(p[side+'Hip'],p[side+'Knee'])-.45)<1e-9&&Math.abs(len(p[side+'Knee'],p[side+'Ankle'])-.43)<1e-9&&Math.abs(len(p[side+'Shoulder'],p[side+'Elbow'])-.31)<1e-9&&Math.abs(len(p[side+'Elbow'],p[side+'Wrist'])-.28)<1e-9,'a bone changed length');
   assert.ok(p[side+'Ankle'].y>.06-1e-9&&p[side+'Ankle'].y<.17,'a foot left the ground: '+p[side+'Ankle'].y);
  }
  assert.ok(p.toe.y>-1e-9,'the bat went into the ground: '+p.toe.y+' '+JSON.stringify({s,hand,line,age}));
 }
 assert.ok(n>19000,String(n));
 // The stance. Revision 42's figure stood nearly upright with the bat hanging in front of him, clear of the ground.
 const rest=pose(C,43,{age:-900}),was=pose(O,41,{age:-900});
 assert.ok(rest.toe.y<.03&&was.toe.y>.07,JSON.stringify([rest.toe.y,was.toe.y]));
 assert.ok(Math.abs(rest.toe.z-rest.rightAnkle.z)<.12&&rest.toe.x-rest.rightAnkle.x>.25&&rest.toe.x-rest.rightAnkle.x<.5&&was.toe.z-was.rightAnkle.z>.25,'the bat is not by the back foot');
 assert.ok(rest.pelvis.x<-.05&&was.pelvis.x===0,'hips not back');
 assert.ok(lean(rest)>40&&lean(rest)<52&&lean(was)<27,JSON.stringify([lean(rest),lean(was)]));
 // The trunk bends from the hips: the rig may shorten it a little as he reaches down, but no longer squashes it.
 assert.ok(len(rest.shoulders,rest.pelvis)>.41&&len(rest.shoulders,rest.pelvis)<.5,'trunk '+len(rest.shoulders,rest.pelvis));
 assert.ok(knees(rest).every(k=>k>25&&k<42),JSON.stringify(knees(rest)));
 assert.ok(rest.head.x-rest.pelvis.x>.3&&rest.head.y<was.head.y-.03);
 // Once the bat is up he stands as the films' batters do while the ball is on its way: leaning about 26 degrees.
 const waiting=pose(C,43,{age:-240});assert.ok(lean(waiting)>22&&lean(waiting)<30,String(lean(waiting)));
 // The tap: the interface rocks the age between -900 and -828 ms. The toe leaves the ground and comes back to it.
 const tap=[-900,-864,-828].map(age=>pose(C,43,{age}).toe.y);assert.ok(tap[0]<.03&&tap[1]>tap[0]+.02&&tap[2]>tap[1]+.02&&tap[2]<.14,JSON.stringify(tap));
 // The lift. Every stroke but a sweep goes back along the drive's line at first, then turns to its own backlift.
 for(const age of [-760,-700,-640]){
  const drive=pose(C,43,{age}).direction;assert.ok(drive.z<-.45&&drive.y<0);
  for(const name of ['cut','pull','defence','loft'])assert.ok(between(pose(C,43,{...strokes[name],age}).direction,drive)<.01,name+' at '+age);
  for(const name of ['punch','cover drive'])assert.ok(between(pose(C,43,{...strokes[name],age}).direction,drive)<25,name+' at '+age);
 }
 assert.ok(between(pose(C,43,{...strokes.sweep,age:-640}).direction,pose(C,43,{age:-640}).direction)>30);
 for(const name of ['cut','pull']){assert.ok(between(pose(C,43,{...strokes[name],age:-560}).direction,pose(C,43,{age:-560}).direction)>10);assert.ok(between(pose(O,41,{...strokes[name],age:-700}).direction,pose(O,41,{age:-700}).direction)>20);}
 // After the stroke he comes back down to the same stance.
 assert.ok(len(pose(C,43,{age:1500}).toe,rest.toe)<1e-9&&len(pose(C,43,{age:1500}).shoulders,rest.shoulders)<1e-9);
});
await check('On a front-foot drive his weight goes through onto a bent front knee as the film shows, his hands come up in front of his chest without a lurch and the bat finishes over his shoulder; back-foot strokes, sweeps and yorkers keep the legs they had',()=>{
 // The side-on film at contact: front knee bent 60 degrees, back knee 32, ankles 1.08 leg lengths (0.95 m) apart,
 // hips at 0.86 of standing height and the trunk 28 degrees from upright. Revision 42 had the knees at 44 and 30.
 const hit=pose(C,43),was=pose(O,41),k=knees(hit),w=knees(was);
 assert.ok(k[0]>52&&k[0]<66&&k[1]>20&&k[1]<40&&k[0]-k[1]>20&&k[0]>w[0]+8&&w[0]-w[1]<20,JSON.stringify({k,w}));
 assert.ok(len(hit.leftAnkle,hit.rightAnkle)>.9&&len(hit.leftAnkle,hit.rightAnkle)<1);
 assert.ok(hit.pelvis.y>.77&&hit.pelvis.y<.82&&hit.pelvis.z>was.pelvis.z+.05&&lean(hit)>24&&lean(hit)<33,JSON.stringify([hit.pelvis,lean(hit)]));
 for(const name of frontFoot){const p=knees(pose(C,43,strokes[name]));assert.ok(p[0]>52&&p[0]>p[1]+15,name+' '+JSON.stringify(p));}
 // A forward defence takes half of it.
 const block=knees(pose(C,43,strokes.defence)),blockWas=knees(pose(O,41,strokes.defence));assert.ok(block[0]>blockWas[0]+4&&block[0]<k[0]-3,JSON.stringify([block,blockWas]));
 // No transfer where the weight stays back or the stroke is dug out: the legs are revision 42's to the last digit.
 for(const name of ['cut','pull','punch','sweep','yorker','back defence'])for(let age=-80;age<=600;age+=20){const p=pose(C,43,{...strokes[name],age}),q=pose(O,41,{...strokes[name],age});for(const j of legs)assert.ok(len(p[j],q[j])<1e-9,name+' '+j+' at '+age);}
 // The finish: over the shoulder, where the bat used to stop upright in front of him.
 const end=pose(C,43,{age:480}).direction,endWas=pose(O,41,{age:480}).direction,lofted=pose(C,43,{mode:'loft',age:480}).direction;
 assert.ok(end.y>.85&&end.z<-.15&&endWas.z>.2&&lofted.z<-.5&&lofted.y>.5,JSON.stringify({end,endWas,lofted}));
 for(const name of ['cut','pull','punch','sweep','defence'])assert.ok(between(pose(C,43,{...strokes[name],age:480}).direction,pose(O,41,{...strokes[name],age:480}).direction)<1e-6,name);
 // The hands after a drive. His chest is lower than it was, and the guard that keeps the hands out of the shoulders
 // shoved them aside at up to 10 cm in a hundredth of a second; they are now carried up in front of the chest.
 for(const name of [...frontFoot,'high loft','glance']){
  let prev=null,hands=0,elbows=0;
  for(let age=-200;age<=700;age+=10){const p=pose(C,43,{...strokes[name],age});if(prev){hands=Math.max(hands,len(p.grip,prev.grip));elbows=Math.max(elbows,len(p.leftElbow,prev.leftElbow),len(p.rightElbow,prev.rightElbow));}prev=p;}
  assert.ok(hands<.06&&elbows<.08,name+' '+JSON.stringify({hands,elbows}));
 }
 for(const name of frontFoot)for(const age of [100,140,180,220,260]){const p=pose(C,43,{...strokes[name],age});assert.ok(p.grip.x-p.shoulders.x>.1,name+' at '+age+': '+(p.grip.x-p.shoulders.x));}
 // Nowhere does the body move faster than it did by more than a sixth.
 const body=[...legs,'shoulders','head','leftShoulder','rightShoulder','leftElbow','rightElbow'],fastest=(E,version)=>{let worst=0;for(const s of Object.values(strokes))for(const footLead of [0,120]){let prev=null;for(let age=-900;age<=1500;age+=10){const p=pose(E,version,{...s,footLead,age});if(prev)for(const j of body)worst=Math.max(worst,len(p[j],prev[j]));prev=p;}}return worst;};
 const now=fastest(C,43),then=fastest(O,41);assert.ok(now<then*1.17,JSON.stringify({now,then}));
});
await check('What the change does to a ball that beats the bat: on balls from simulated innings the same part of him is found in the way, or nothing is, as under version 41 for at least 85 balls in 100 whether the stroke is on time, late or early and 93 in 100 when nothing is offered; something is in the way up to 10 balls in 100 more often, because he is further forward and lower',()=>{
 const tally={};let balls=0;
 for(const [format,seed] of [['TEST',2],['T20',5],['TEST',7],['T20',9]]){
  const league=C.Season.create(seed,format,'eng');let c=C.Season.begin(league);
  for(let n=0;n<220&&c.phase==='play';n++){
   const m=C.Contest.current(c),d=C.Innings.delivery(m),ball=d.ball,prepared={...m,rngState:d.rngState},bot=C.Opposition.input(copy(prepared),copy(ball),copy(c));
   if(!ball.noBall){balls++;
    const stroke=bot.shot||{angle:10,mode:'ground',effort:.7,error:0},cases={nothing:null,stroke,late:{...stroke,error:120,rawError:120},early:{...stroke,error:-150,rawError:-150}};
    for(const [name,input] of Object.entries(cases)){const a=C.Rules.pad({...ball,scoringVersion:41},input),b=C.Rules.pad({...ball,scoringVersion:43},input),t=tally[name]??={n:0,same:0,before:0,now:0};t.n++;if((a?.part||null)===(b?.part||null))t.same++;if(a)t.before++;if(b)t.now++;}
   }
   const next=C.Opposition.ball(c);if(!next||next.contest===c)break;c=next.contest;
  }
 }
 assert.ok(balls>600,String(balls));if(process.env.R43_TALLY)console.log(balls,JSON.stringify(tally));
 for(const [name,t] of Object.entries(tally)){
  assert.ok(t.same/t.n>=.85,name+' '+JSON.stringify(t));
  assert.ok(t.now>=t.before-t.n*.01&&t.now<=t.before+t.n*.10,name+' '+JSON.stringify(t));
 }
 assert.ok(tally.nothing.same/tally.nothing.n>.93&&tally.stroke.now/tally.stroke.n>.5&&tally.nothing.now/tally.nothing.n<.25,JSON.stringify(tally));
});
await check('In a match the striker is drawn as the ball in hand is judged: in the new stance before the first ball of an innings, batting or in the field, and for a ball of version 43; a ball saved under version 41 keeps the figure it was bowled at; and a batter who raises his bat stands up to do it',async()=>{
 for(const batting of [true,false]){
  const h=await host('T20',fixture(C,'T20',batting));await h.n('resumeBtn').click();
  assert.equal(h.u.get().pending,null);let seen=posed(h);assert.equal(seen.length,1);assert.equal(seen[0].scoringVersion,43);assert.equal(seen[0].age,null);
  assert.ok(R.pose(seen[0]).toe.y<.03,'he is not in his stance');
  if(!batting)continue;
  await h.n('bowlBtn').click();await h.n('readyBallBtn').click();assert.equal(h.u.get().pending.scoringVersion,43);
  seen=posed(h);assert.equal(seen.length,1);assert.equal(seen[0].scoringVersion,43);assert.ok(seen[0].age>=-900&&seen[0].age<=-828,'he is not waiting: '+seen[0].age);
 }
 const h=await host('T20',JSON.parse(JSON.stringify(fixture(O,'T20',true,inFlight()))));await h.n('resumeBtn').click();
 assert.equal(h.u.get().pending.scoringVersion,41);const seen=posed(h);assert.equal(seen.length,1);assert.equal(seen[0].scoringVersion,41);
 // The salute. Asked to stand, the bent figure straightens as the bat goes up; without the flag the salute is what it was.
 for(const hand of ['right','left']){
  const p=pose(C,43,{age:1500,hand}),up=R.salute(p,1,hand,true),half=R.salute(p,.5,hand,true),sign=hand==='left'?-1:1;
  assert.ok(Math.abs(len(up.shoulders,up.pelvis)-.495)<.01&&lean(up)<10&&up.head.y>p.head.y+.15&&up.toe.y>2,JSON.stringify([len(up.shoulders,up.pelvis),lean(up),up.head.y,up.toe.y]));
  assert.ok(lean(half)<lean(p)-10&&lean(half)>lean(up)+5&&(up.shoulders.x-up.pelvis.x)*sign>0);
  for(const q of [up,half])for(const side of ['left','right'])assert.ok(Math.abs(len(q[side+'Shoulder'],q[side+'Elbow'])-.31)<1e-9&&Math.abs(len(q[side+'Elbow'],q[side+'Wrist'])-.28)<1e-9);
  assert.deepEqual(plain(R.salute(p,0,hand,true)),plain(p));assert.deepEqual(plain(R.salute(p,.7,hand)),plain(R.salute(p,.7,hand,false)));
 }
});
console.log(`All ${groups} R43 groups passed.`);
})().catch(e=>{console.error(e);process.exit(1);});
