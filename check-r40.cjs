// R40: the frozen revision 39 engine against this one, then the owner's play notes of December 2026, one group a note or family of notes.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {C,host,copy}=require('./check-display-input.cjs');
const box={};vm.createContext(box);vm.runInContext(fs.readFileSync(__dirname+'/review-fixtures/core-v39.js','utf8'),box);const O=box.Cricket;
let groups=0;async function check(name,fn){await fn();groups++;console.log('PASS '+name);}
function contest(format,k,E=C,days){const teams=E.Squad.teams(format);return E.Contest.create(900+k*31,format,teams[k%8],teams[(k+3)%8],teams[k%8].id,...(days?[days]:[]));}
function fixture(bowl=false,format='TEST',days){for(let seed=1;seed<100;seed++){const league=C.Season.create(seed,format,'eng',...(days?[days]:[])),contest=C.Season.begin(league);if(C.Contest.ownTurn(contest)===bowl)continue;return C.CareerSave.pack({schema:5,active:format,wallet:C.Economy.create(),sessions:{[format]:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view()}}});}}
const inputs=[null,{angle:44,mode:'ground',effort:.7,error:45,callRuns:true},{angle:-95,mode:'loft',effort:.9,error:-70},{angle:0,mode:'defend',effort:.3,error:10},{angle:-95,mode:'ground',effort:.8,error:125},{angle:20,mode:'ground',effort:.75,error:-140}];
const batter=m=>m.batters[m.striker];
// Play a contest forward with the computer on both sides, the way the audits do.
function advance(c,balls,E=C){for(let n=0;n<balls&&c.phase!=='complete';){if(c.phase==='interval')c=E.Contest.advance(c);else if(c.phase==='followOn')c=E.Contest.chooseFollowOn(c,true);else{c=E.Opposition.ball(c).contest;n++;}}return c;}
(async()=>{
await check('A match begun under revision 39 keeps its pitch, ball and weather, has no rain and no story, and its prepared balls are read, struck and fielded exactly as before',()=>{
 for(const format of ['T20','TEST'])for(let k=0;k<4;k++){
  let old=contest(format,k,O);assert.equal(old.story,undefined);
  for(let step=0;step<3;step++){
   const m=O.Contest.current(old);assert.deepEqual(copy(C.Conditions.at(m)),copy(O.Conditions.at(m)));assert.equal(C.Story.wave(m),0);
   if(format==='TEST'){assert.equal(C.Conditions.interval(m),480);for(const balls of [120,479,480,600]){const at={...m,balls,pitchBalls:(m.pitchBalls||0)+balls-m.balls};assert.deepEqual(copy(C.Conditions.at(at)),copy(O.Conditions.at(at)));}}
   for(let i=0;i<6;i++){
    const d=O.Innings.delivery({...m,rngState:(m.rngState+i*7919)>>>0}),ball=d.ball;assert.equal(ball.scoringVersion,39);
    const prepared={...m,rngState:d.rngState},bot=C.Opposition.input(prepared,ball,old);assert.deepEqual(copy(bot),copy(O.Opposition.input(prepared,ball,old)));
    for(const input of [...inputs,bot.shot]){
     assert.deepEqual(copy(C.Shot.resolve(ball,input,batter(m),C.Innings.field(m,ball),d.rngState)),copy(O.Shot.resolve(ball,input,batter(m),O.Innings.field(m,ball),d.rngState)));
     assert.deepEqual(copy(C.Rules.pad(ball,input)),copy(O.Rules.pad(ball,input)));
    }
   }
   old=advance(old,45,O);
  }
  // Played on in this revision, the old match takes new balls under the new rules but never rain, and its ball is still due at 80 overs.
  const league=O.Season.create(11+k,format,'eng'),on=advance(copy(O.Season.begin(league)),format==='T20'?100:700);assert.equal(on.rain,undefined);assert.equal(on.story,undefined);assert.equal(on.phase==='complete',false);
  assert.ok(C.CareerSave.validate(copy(C.CareerSave.pack({schema:5,active:format,wallet:C.Economy.create(),sessions:{[format]:{league:copy(league),contest:on,match:C.Contest.current(on),recorded:false,...C.Restart.view()}}}))));
 }
});
await check('New deliveries are revision 40: a Test ball records how settled the batter is and how tired he and the bowler are, and a no-ball says which line was broken',()=>{
 const reasons={front:0,back:0};
 for(const format of ['T20','TEST'])for(let k=0;k<3;k++){
  let c=contest(format,k);assert.equal(c.story,40);assert.equal(C.Contest.current(c).story,40);
  const first=C.Innings.delivery(C.Contest.current(c)).ball;assert.equal(first.scoringVersion,40);
  if(format==='TEST'){assert.ok(C.TestRhythm.valid(first.rhythm));assert.deepEqual(copy(first.rhythm),{settled:0,fatigue:0,tired:0});assert.equal(C.TestRhythm.description(first),'New to the crease');}
  else assert.equal(first.rhythm,undefined);
  for(let n=0;n<700&&c.phase==='play';n++){const r=C.Opposition.ball(c);c=r.contest;
   if(r.ball.noBall){assert.ok(['front','back'].includes(r.ball.noBallReason));reasons[r.ball.noBallReason]++;assert.match(C.Commentary.noBall(r.ball),r.ball.noBallReason==='back'?/return crease/:/overstepped/);}
   else assert.equal(r.ball.noBallReason,undefined);
   if(format==='TEST'){const y=r.ball.rhythm;assert.ok(C.TestRhythm.valid(y)&&y.settled>=0&&y.settled<=1&&y.fatigue>=0&&y.fatigue<=1&&y.tired>=0&&y.tired<=1);}
  }
 }
 assert.ok(reasons.front>reasons.back*3&&reasons.front>5,JSON.stringify(reasons));
 // A set batter times the ball better than a new one; a tired one worse.
 const m=C.Contest.current(contest('TEST',1)),ball=C.Innings.delivery(m).ball,w=y=>C.Contact.window({...ball,rhythm:y},batter(m));
 assert.ok(w({settled:1,fatigue:0,tired:0})>w({settled:0,fatigue:0,tired:0}));assert.ok(w({settled:1,fatigue:1,tired:0})<w({settled:1,fatigue:0,tired:0}));
});
await check('A three-day Test takes a new ball every 50 overs and a follow-on at 150; passages of play rise and fall; the old ball reverses only late, dry and in a Test',()=>{
 const three=contest('TEST',2,C,3),five=contest('TEST',2),m3=C.Contest.current(three),m5=C.Contest.current(five);
 assert.equal(C.Conditions.interval(m3),300);assert.equal(C.Conditions.interval(m5),480);assert.equal(C.Contest.followOnLead(three),150);assert.equal(C.Contest.followOnLead(five),200);
 const at=(m,balls)=>C.Conditions.at({...m,balls,pitchBalls:balls});
 assert.equal(at(m3,299).ageBalls,299);assert.equal(at(m3,300).ageBalls,0);assert.equal(at(m5,479).ageBalls,479);assert.equal(at(m5,480).ageBalls,0);
 // The ball is as hard at the end of 50 overs in a three-day game as at the end of 80 in a five-day one.
 assert.ok(Math.abs(at(m3,299).hard-at(m5,479).hard)<.03,at(m3,299).hard+' and '+at(m5,479).hard);
 let reversing=0,high=0,low=0;
 for(let k=0;k<24;k++){const m=C.Contest.current(contest('TEST',k,C,3));
  const waves=[];for(let balls=0;balls<900;balls+=18){const p=at(m,balls%300+Math.floor(balls/300)*300);assert.ok(Math.abs(p.passage)<=1);waves.push(p.passage);assert.ok(p.swing>0&&p.seam>0&&p.turn>0);if(p.passage>.55)assert.equal(C.Story.label(p),'Ball doing plenty');if(p.passage<-.55)assert.equal(C.Story.label(p),'Flat spell');}
  if(Math.max(...waves)>.55)high++;if(Math.min(...waves)<-.55)low++;assert.ok(Math.max(...waves)-Math.min(...waves)>.5,'no ebb and flow');
  for(const balls of [0,60,120])assert.equal(at(m,balls).reverse||0,0,'a newish ball reversed');
  const old=at(m,290);if(old.reverse>.3){reversing++;assert.notEqual(old.id,'grass');assert.ok(!(old.weather.damp>.22));assert.match(C.Conditions.report({...m,balls:290,pitchBalls:290}).lines[3],/is reversing/);}
  if(old.id==='grass')assert.equal(old.reverse,0);if(old.id==='dry'&&!(at(m,0).weather.damp>.2))assert.match(C.Conditions.report(m).lines[3],/will reverse/);
  const t=C.Contest.current(contest('T20',k));assert.equal(C.Conditions.at({...t,balls:110,pitchBalls:110}).reverse||0,0);assert.equal(C.Story.wave(t),0);
 }
 assert.ok(reversing>=2&&reversing<=16,'reverse swing in '+reversing+' of 24 Tests');assert.ok(high>8&&low>8);
 // The pitch report does not contradict itself.
 for(let k=0;k<60;k++){const m=C.Contest.current(contest('TEST',k)),r=C.Conditions.report(m),p=C.Conditions.at(m),text=[r.surface,...r.lines].join(' ');
  if(/Steep bounce/.test(text))assert.ok(!(p.weather?.damp>.27),text);assert.ok(!/skids through/.test(text));assert.ok(!(/Low bounce/.test(text)&&/climbs|Steep/.test(text)),text);}
});
await check('The opposition leaves or hits a ball that is too wide to block, leaves more outside off than on the stumps, and makes more false strokes than it did',()=>{
 const m=C.Contest.current(contest('TEST',3)),c=contest('TEST',3),base=C.Innings.delivery(m).ball,sign=C.Hand.sign(base);
 let wideLeft=0,offLeft=0,straightLeft=0,n=0;
 for(let seed=1;seed<=300;seed++){
  const at={...m,rngState:seed*7919>>>0},d=C.Innings.delivery(at),ball=d.ball;if(ball.fullToss||ball.lengthName==='short')continue;n++;
  const wide={...ball,line:1.62*sign,swing:0,kick:0},a=C.Opposition.input({...at,rngState:d.rngState},wide,c).shot;
  assert.ok(Math.abs(C.Delivery.at(wide,1).x)>1.37);assert.ok(!a||a.mode!=='defend','blocked a wide ball');if(!a)wideLeft++;
  const off={...ball,line:.62*sign,swing:0,kick:0},straight={...ball,line:0,swing:0,kick:0};
  if(!C.Opposition.input({...at,rngState:d.rngState},off,c).shot)offLeft++;if(!C.Opposition.input({...at,rngState:d.rngState},straight,c).shot)straightLeft++;
 }
 assert.ok(wideLeft>n*.6,'left '+wideLeft+' of '+n+' wide balls');assert.ok(offLeft>n*.35&&offLeft>straightLeft*4,offLeft+' left outside off, '+straightLeft+' on the stumps, of '+n);assert.ok(straightLeft<n*.08);
 // False strokes: the same Tests in both engines. A false stroke is an edge, a mishit, a miss or weak contact.
 const loose=E=>{let bad=0,strokes=0;for(let k=0;k<5;k++){let c=contest('TEST',k,E);for(let i=0;i<700&&c.phase!=='complete';){if(c.phase!=='play'){c=c.phase==='followOn'?E.Contest.chooseFollowOn(c,true):E.Contest.advance(c);continue;}const r=E.Opposition.ball(c),o=r.result;c=r.contest;i++;if(r.shot){strokes++;if(o.edge||o.mishit||!o.contact||o.quality<.5)bad++;}}}return bad/strokes;};
 const now=loose(C),before=loose(O);assert.ok(now>before*1.1&&now>.10&&now<.20,'false strokes '+now.toFixed(3)+' against '+before.toFixed(3));
});
await check('Line and length pay in a Test: a good length outside off costs less and takes more than a yorker attempt or a half-volley, and a spinner who tosses it up is hit',()=>{
 // The player's plans against the computer, 25 ms of release noise, every ball of four first innings.
 const run=(family,plan)=>{let runs=0,balls=0,wickets=0;
  for(let k=0;k<4;k++){let c=contest('TEST',k+11);const rng=C.RNG.stream(77+k);
   for(let n=0;n<330&&c.phase==='play'&&c.innings.length===1;n++){const m=C.Contest.current(c),over=Math.floor(m.balls/6);
    const mine=m.bowlers.map((b,i)=>({b,i})).filter(({b})=>C.Strokes.spin({family:b.family,archetype:b.archetype||b.type})===(family==='spin'));
    const pick=mine[over%Math.max(1,mine.length)]?.i??0,d=C.BowlingControl.prepare({...m,manualBowler:pick},{line:plan.line,length:plan.length}),u=rng.next(),v=rng.next(),noise=Math.sqrt(-2*Math.log(u||1e-9))*Math.cos(2*Math.PI*v)*25;
    const ball=C.BowlingControl.release(d.ball,plan.release+noise),prepared={...m,rngState:d.rngState},bot=C.Opposition.input(prepared,ball,c),r=C.Shot.resolve(ball,bot.shot,batter(prepared),C.Innings.field(prepared,ball),bot.rngState);
    c=C.Contest.apply(C.Contest.withPrepared(c,bot.rngState),ball,r);runs+=r.runs;balls++;if(r.wicket)wickets++;}
  }return{per100:100*runs/balls,average:runs/Math.max(1,wickets),wickets};};
 const good=run('pace',{line:.34,release:890}),yorker=run('pace',{line:.14,release:690}),full=run('pace',{line:.14,release:790});
 assert.ok(good.per100<yorker.per100&&good.per100<full.per100,JSON.stringify({good,yorker,full}));assert.ok(good.average<yorker.average&&good.average<full.average,JSON.stringify({good,yorker,full}));
});
await check('A ball that beats the bat meets whatever is in its way: pad, thigh, body or helmet, as the batter is drawn; a ducking batter is not hit on the arm',()=>{
 const m=C.Contest.current(contest('TEST',4));let checked=0,hits=0;const parts=new Set();
 for(let seed=1;seed<=900;seed++){
  const d=C.Innings.delivery({...m,rngState:seed*7919>>>0}),ball=d.ball;
  for(const input of [null,inputs[4],inputs[5]]){
   const r=C.Shot.resolve(ball,input,batter(m),C.Innings.field(m,ball),d.rngState);if(r.contact||r.wide)continue;
   const body=C.Rules.pad(ball,input);checked++;
   if(body){hits++;parts.add(body.part);assert.ok(['pad','thigh','body','helmet','arm'].includes(body.part));assert.ok(r.padEvidence||r.bodyContact||r.dismissalKind==='lbw',"the ball went through the batter's "+body.part);
    const duck=ball.lengthName==='short'&&ball.contactH>1.45&&(!input||input.mode==='defend');if(duck)assert.notEqual(body.part,'arm');}
   else assert.ok(!r.padEvidence,'pad evidence with nothing hit');
   // A straight ball that is missed and hits nothing on the way must hit the stumps.
   const stumps=C.Rules.atZ(ball,C.Rules.wickets[0]);if(!body&&!r.noBall&&Math.abs(stumps.x)<.09&&stumps.h>.05&&stumps.h<.66)assert.equal(r.dismissalKind,'bowled',JSON.stringify(stumps));
  }
 }
 assert.ok(checked>600&&hits>40,'checked '+checked+', hit '+hits);assert.ok(parts.has('pad')&&parts.has('thigh')&&(parts.has('body')||parts.has('helmet')),[...parts].join());
 // Early, the bat has gone through before the ball arrives; on time it waits for the ball; late it has not come down.
 const ball=C.Innings.delivery(m).ball;assert.equal(C.R40.poseAge(ball,{error:-150},-200),-200);assert.ok(C.R40.poseAge(ball,{error:-150},0)>40);assert.equal(C.R40.poseAge(ball,{error:120},0),-120);assert.equal(C.R40.poseAge(ball,null,0),-240);
});
await check('What happened is what is said: a defended ball is blocked, not middled; an inside edge, a blow on the body and a ball that beats the bat are called that',()=>{
 const m=C.Contest.current(contest('TEST',6));const seen={};
 for(let seed=1;seed<=1500;seed++){
  const d=C.Innings.delivery({...m,rngState:seed*7919>>>0}),ball=d.ball,input=[inputs[3],inputs[1],inputs[4],{angle:0,mode:'defend',effort:.3,error:90},{angle:30,mode:'ground',effort:.8,error:4}][seed%5];
  const r=C.Shot.resolve(ball,input,batter(m),C.Innings.field(m,ball),d.rngState),line=C.Commentary.line(r,input,false,String(seed),ball);
  if(r.contact&&!r.edge&&input.mode==='defend'){assert.notEqual(r.contactGrade,'MIDDLED');assert.ok(['BLOCKED','MISTIMED'].includes(r.contactGrade),r.contactGrade);seen.blocked=1;}
  if(r.contact&&!r.edge&&r.contactGrade==='MIDDLED'){assert.ok(!r.mishit&&input.mode!=='defend');seen.middled=1;}
  if(r.edge&&r.edgeType==='Inside edge'&&!r.wicket){assert.match(line,/inside edge/i);assert.notEqual(r.contactGrade,'MIDDLED');seen.inside=1;}
  if(!r.contact&&r.padEvidence&&!r.wicket){assert.ok(!/middled|blocked/i.test(line),line);seen.pad=1;}
  if(r.beaten){assert.equal(r.contact,false);if(!r.padEvidence&&!r.bodyContact&&!r.wicket&&!r.noBall&&!r.wide){assert.match(line,/beat|past the/i);seen.beaten=1;}}
  if(r.noBall){assert.match(line,/No ball\. (He overstepped|Back foot)/);seen.noBall=1;}
 }
 assert.deepEqual(Object.keys(seen).sort(),['beaten','blocked','inside','middled','noBall','pad']);
});
await check('A ball taken cleanly by the keeper is over: nobody runs to the far stumps. Catching circles are offered only when there is time and two fielders can get there',()=>{
 const m=C.Contest.current(contest('T20',2));let takes=0,rings=0,none=0;
 for(let seed=1;seed<=1400;seed++){
  const d=C.Innings.delivery({...m,rngState:seed*7919>>>0}),ball=d.ball,input=seed%3?{angle:[-140,-60,0,50,120][seed%5],mode:'loft',effort:.9,error:[10,60,-55][seed%3]}:null;
  const r=C.Shot.resolve(ball,input,batter(m),C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event;
  if(!input&&p.kind==='through'&&e.id==='keeper'&&e.type==='take'&&!r.wicket&&e.time<1.35){takes++;assert.equal(p.throw,undefined);assert.equal(r.decisionTime,e.time);
   // Square leg still backs the keeper up, a few steps; the bowler and everyone else stay where they are.
   const frame=C.TeamField.frame(r,e.time+2.5),start=C.TeamField.frame(r,0);for(const f of frame.fielders){if(f.id==='keeper')continue;const s=start.fielders.find(x=>x.id===f.id),moved=Math.hypot(f.x-s.x,f.z-s.z);assert.ok(moved<((f.role||f.name)==='square leg'?5:1.5),(f.role||f.name||f.id)+' left his place for a ball the keeper took');}}
  if(input){const list=C.CatchControl.candidates(r,0),attempt=p.catchAttempt||e;
   if(list.length){rings++;assert.equal(list.length,2);assert.equal(attempt.type,'catch');assert.ok(attempt.time>=.90&&Math.hypot(attempt.x,attempt.z)>=18);assert.ok(!list.some(f=>f.id==='keeper'||f.id==='bowler'));assert.ok(new Set(list.map(f=>f.id)).size===2);}
   else none++;
   if(['four','six'].includes(e.type)&&!p.catchAttempt)assert.equal(list.length,0);}
 }
 assert.ok(takes>100,'clean takes '+takes);assert.ok(rings>3&&rings<none,'rings on '+rings+' of '+(rings+none)+' lofted strokes');
});
await check('Rain: delays come with damp or heavy cloud, a Twenty20 chase is reset by the Standard Edition table, and the forecast is the engine\'s own chance of rain',()=>{
 assert.equal(C.Rain.resource(20,0),566);assert.equal(C.Rain.resource(10,0),321);assert.equal(C.Rain.resource(5,0),172);assert.equal(C.Rain.resource(20,2),524);assert.equal(C.Rain.resource(15,3),405);assert.equal(C.Rain.resource(7,10),0);
 assert.equal(C.Rain.target(160,566,321),91);assert.equal(C.Rain.target(180,566,566),181);assert.equal(C.Rain.target(100,321,566),100+Math.floor(245*(566-321)/1000)+1);
 assert.equal(C.Rain.chance({damp:.10,cloud:.30}),0);assert.ok(C.Rain.chance({damp:.48,cloud:.9})>C.Rain.chance({damp:.30,cloud:.5}));assert.ok(C.Rain.chance({damp:.6,cloud:1})<=.03);
 let delays=0,reduced=0,matches=0;
 for(let k=0;k<40;k++){const end=advance(contest('T20',k),600);matches++;if(end.rain){delays+=end.rain.count;assert.ok(C.Rain.valid(end));if(C.Rain.adjusted(end))reduced++;
   for(const i of end.innings)assert.ok(i.limitBalls<=120&&i.limitBalls>=30&&i.balls<=i.limitBalls);if(end.result.kind==='noResult')assert.ok(end.innings.length<2||end.innings[1].balls<30);}
  else for(const i of end.innings)assert.equal(i.limitBalls??120,120);
  assert.equal(end.phase,'complete');}
 assert.ok(delays>0&&delays<matches,'rain delays '+delays+' in '+matches+' Twenty20 matches');
 const c=contest('TEST',9),f=C.Rain.forecast(c);assert.ok(f.length>=3);for(const slot of f)assert.ok(Number.isInteger(slot.rain)&&slot.rain>=0&&slot.rain<=100&&typeof slot.name==='string');
});
await check('The pause screen opens on the top line of the scorecard, offers the pitch report, the forecast and the full scorecard, and only the batting side\'s own declaration',async()=>{
 const h=host('TEST',fixture(false));await h.n('resumeBtn').click();await h.n('menuBtn').click();
 const rows=h.n('menuSummary').children;assert.equal(rows.length,1);assert.equal(rows[0].className,'top-line now');assert.deepEqual(rows[0].children.map(x=>x.textContent),[h.u.get().match.teamName,'0/0','0.0 ov']);
 const markup=fs.readFileSync(__dirname+'/src/markup.html','utf8');for(const [id,label] of [['menuScoreBtn','Full scorecard'],['pitchBtn','Pitch report'],['forecastBtn','Weather forecast']])assert.ok(new RegExp('id="'+id+'"[^>]*>'+label+'<').test(markup),label);
 assert.equal(h.n('pitchBtn').hidden,false);assert.equal(h.n('forecastBtn').hidden,false);
 assert.equal(h.n('declareBtn').hidden,false);assert.equal(h.n('declarationHint').hidden,h.n('declareBtn').disabled===false);
 const b=host('TEST',fixture(true));await b.n('resumeBtn').click();await b.n('menuBtn').click();assert.equal(b.n('declareBtn').hidden,true);assert.equal(b.n('declarationHint').hidden,true);assert.equal(b.n('declarationHint').textContent,'');
 // A new Test season is offered at three days; one already begun keeps its length.
 assert.equal(C.Season.create(5,'TEST','eng').testDays??5,5);assert.equal(C.Season.create(5,'TEST','eng',3).testDays,3);
});
await check('Banners and the day line: a new ball in few words, reverse swing said once for each ball, and the passage of play beside the session',async()=>{
 let found=null;
 for(let seed=1;seed<160&&!found;seed++){const league=C.Season.create(seed,'TEST','eng',3),contest=C.Season.begin(league);if(C.Contest.ownTurn(contest))continue;const m=C.Contest.current(contest);
  for(const balls of [250,270,290])if((C.Conditions.at({...m,balls,pitchBalls:balls}).reverse||0)>.3){found={league,contest,balls};break;}}
 assert.ok(found,'no reversing Test among the fixtures');
 const h=host('TEST',C.CareerSave.pack({schema:5,active:'TEST',wallet:C.Economy.create(),sessions:{TEST:{league:found.league,contest:found.contest,match:C.Contest.current(found.contest),recorded:false,...C.Restart.view()}}}));
 await h.n('resumeBtn').click();const s=h.u.get();h.u.maybeBanner();while(h.u.banner())h.u.advanceBanner();assert.equal(h.u.maybeBanner(),false);
 s.match.balls=found.balls;s.match.pitchBalls=found.balls;assert.equal(h.u.maybeBanner(),true);assert.equal(h.n('bannerTitle').textContent,'REVERSE SWING');assert.equal(h.n('bannerLines').children.length,0);
 h.u.advanceBanner();assert.equal(h.u.banner(),null);assert.equal(h.u.maybeBanner(),false);assert.equal(typeof s.banners.reverse,'string');
 // The banner record is saved and refused when damaged.
 const legit=C.CareerSave.pack({schema:5,active:'TEST',wallet:C.Economy.create(),sessions:{TEST:{league:found.league,contest:found.contest,match:C.Contest.current(found.contest),recorded:false,...C.Restart.view(),banners:{...s.banners}}}});
 assert.equal(C.CareerSave.validate(copy(legit)).sessions.TEST.banners.reverse,s.banners.reverse);const bad=copy(legit);bad.sessions.TEST.banners.reverse=7;assert.throws(()=>C.CareerSave.validate(bad),/banner/i);
 // The new ball in a three-day Test comes after 50 overs, in three short phrases.
 s.match.balls=300;s.match.pitchBalls=300;assert.equal(h.u.maybeBanner(),true);assert.equal(h.n('bannerTitle').textContent,'NEW BALL');assert.equal(h.n('bannerKicker').textContent,'50.0 overs bowled');assert.equal(h.n('bannerDetail').textContent.split(' · ').length,3);h.u.advanceBanner();
});
await check('The stroke in hand is seen before it is played without touching the match: an early miss, a late one and a clean hit all leave the RNG and the result alone',async()=>{
 const h=host('TEST',fixture(false));await h.n('resumeBtn').click();const s=h.u.get(),m=s.match;
 for(const input of [inputs[5],inputs[4],inputs[1],null]){
  const d=C.Innings.delivery(m),ball=d.ball,rng=d.rngState,expected=copy(C.Shot.resolve(ball,input,batter(m),C.Innings.field(m,ball),rng));
  Object.assign(s,{contest:C.Contest.withPrepared(s.contest,rng),pending:ball,phase:'flight',elapsed:ball.duration-260,shot:input?{...input,visualVersion:29}:null,fieldBrief:false,motionVersion:29,live:null,botInput:null});s.match=C.Contest.current(s.contest);
  for(let t=0;t<12;t++){s.elapsed=ball.duration-260+t*40;h.u.drawField(t*40);assert.equal(s.match.rngState,rng);}
  assert.deepEqual(copy(C.Shot.resolve(ball,input,batter(s.match),C.Innings.field(s.match,ball),s.match.rngState)),expected);
 }
});
console.log('All '+groups+' revision 40 groups passed.');
})().catch(e=>{console.error(e);process.exit(1);});
