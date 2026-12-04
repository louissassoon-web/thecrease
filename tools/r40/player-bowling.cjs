// The player bowls a Test innings with one plan; the opposition bats. Measures runs and wickets by
// intended length, and how often a run-out comes from choosing the right end.
//   node player-bowling.cjs <core.js> [innings] [noiseMs] [format] [maxBalls]
const H=require('./harness.cjs');
const C=H.load(process.argv[2]),N=+process.argv[3]||24,noise=+(process.argv[4]??25),format=process.argv[5]||'TEST',maxBalls=+process.argv[6]||(format==='TEST'?300:120);
const all={
 pace:[['yorker',690,.14],['full',790,.14],['good off stump',930,.14],['good 4th stump',930,.34],['good 4th outswing',930,.34,'Outswinger'],['good off outswing',930,.14,'Outswinger'],['good off inswing',930,.14,'Inswinger'],['good middle',930,0],['good wide',930,1],['back of a length',1000,.14],['short',1080,.14],['wide yorker',690,1]],
 spin:[['very full',690,.14],['overpitched',745,.14],['full',800,.14],['good',905,.14],['good 4th stump',905,.34],['good middle',905,0],['short',975,.14]]
};
const only=process.env.PLANS?process.env.PLANS.split(','):null,plans=Object.fromEntries(Object.entries(all).map(([k,v])=>[k,only?v.filter(p=>only.includes(p[0])):v]));
const out={engine:process.argv[2],innings:N,noiseMs:noise,format};
function run(family,name,age,line,variation){
 const t=H.tally(),landed={},seen={runOutChances:0,runOuts:0};
 for(let k=0;k<N;k++){
  let c=H.fieldingFirst(C,4000+k*613,format,k);const rng=C.RNG.stream(k*31+7);let n=0;
  while(c.phase==='play'&&!C.Contest.ownTurn(c)&&n<maxBalls){
   let m=C.Contest.current(c);
   if(m.balls%6===0&&!m.history.some(r=>r.over===Math.floor(m.balls/6))){
    const el=C.BowlingControl.eligible(m).filter(b=>b.allowed),want=el.filter(b=>(C.Strokes.spin(m.bowlers[b.index])?'spin':'pace')===family).sort((a,b)=>a.balls-b.balls)[0]||el.sort((a,b)=>a.balls-b.balls)[0];
    try{m=C.BowlingControl.choose(m,want.index);c={...c,innings:[...c.innings.slice(0,-1),m]};}catch(e){}
   }
   const owner=m.bowlers[C.Innings.bowler(m)],fam=C.Strokes.spin(owner)?'spin':'pace';
   const usePlan=fam===family?{age,line}:{age:fam==='spin'?905:930,line:.14};
   const options=C.BowlingControl.options(owner),pick=fam===family&&variation&&options.some(o=>o.name===variation)?variation:options[0].name,r=bowlWithReturn(c,{line:usePlan.line,variation:pick,field:'balanced'},usePlan.age+H.gauss(rng)*noise,seen,fam===family);
   c=r.c;n++;
   if(fam===family){H.add(t,r.res,r.shot);const label=r.ball.manualBowling?.releaseLabel||r.ball.lengthName;landed[label]=(landed[label]||0)+1;}
  }
 }
 const r=H.rate(t);
 return{plan:name,balls:r.balls,runsPer100:r.runsPer100,ballsPerWicket:r.ballsPerWicket,average:H.r2(t.runs/Math.max(1,t.wickets)),dotPct:r.dotPct,boundaryPct:r.boundaryPct,defendPct:r.defendPct,leavePct:r.leavePct,edgePct:r.edgePct,missPct:r.missPct,kinds:r.kinds,grades:r.grades,landed:Object.fromEntries(Object.entries(landed).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,H.pct(v,t.balls)])),runOutChancesPer100:H.r2(100*seen.runOutChances/Math.max(1,t.balls))};
}
// As the UI: the chosen end is thrown to when either end offers a run-out.
function bowlWithReturn(c,plan,age,seen,count){
 const m=C.Contest.current(c),d=C.BowlingControl.prepare(m,plan);let ball=C.BowlingControl.release(d.ball,age,0);
 let c2=C.Contest.withPrepared(c,d.rngState);
 const bot=C.Opposition.input(C.Contest.current(c2),ball,c2);c2=C.Contest.withPrepared(c2,bot.rngState);
 const mm=C.Contest.current(c2);let res=C.Shot.resolve(ball,bot.shot,mm.batters[mm.striker],C.Innings.field(mm,ball),mm.rngState);
 const p=res.play;
 if(p?.returnChoice&&p.returnChoice.end===undefined&&p.throw&&p.running?.legs.length){
  const t=p.event.time+.15;
  if(C.ReturnControl.available(res,t)){
   const options=[0,1].map(end=>C.ReturnControl.choose(res,end,t)),hit=options.find(o=>o.dismissalKind==='runOut');
   if(hit){res=hit;if(count)seen.runOutChances++;}
  }
 }
 c2=C.Contest.apply(c2,ball,res);if(c2.phase==='play'&&C.Contest.shouldDeclare(c2))c2=C.Contest.declare(c2);
 return{c:c2,ball,shot:bot.shot,res};
}
for(const family of Object.keys(plans)){
 if(process.env.FAMILY&&process.env.FAMILY!==family)continue;
 if(!plans[family].length)continue;out[family]=plans[family].map(([name,age,line,variation])=>run(family,name,age,line,variation));
}
if(process.env.FULL)console.log(JSON.stringify(out,null,1));
else for(const family of Object.keys(plans)){if(!out[family])continue;console.log('--- '+family+' ('+format+', '+N+' innings, release noise '+noise+' ms)');
 for(const r of out[family])console.log(r.plan.padEnd(18)+' n='+String(r.balls).padEnd(6)+' r/100='+String(r.runsPer100).padEnd(7)+' b/w='+String(r.ballsPerWicket).padEnd(7)+' avg='+String(r.average).padEnd(7)+' dot%='+String(r.dotPct).padEnd(6)+' bdry%='+String(r.boundaryPct).padEnd(6)+' def%='+String(r.defendPct).padEnd(6)+' leave%='+String(r.leavePct).padEnd(6)+' edge%='+String(r.edgePct).padEnd(5)+' miss%='+String(r.missPct).padEnd(5)+' | '+JSON.stringify(r.kinds)+' | landed '+JSON.stringify(r.landed));}
