// Shared audit helpers: load any engine file and play balls the way the UI does.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
// R40='{"misjudge":{"base":0.05}}' overrides tuning constants for one run.
function load(file){
 let src=fs.readFileSync(path.resolve(file),'utf8');
 if(process.env.R40){const at=src.indexOf(' // --- A Test has a rhythm.');if(at<0)throw Error('no R40 block');
  src=src.slice(0,at)+' (function merge(a,b){for(const k of Object.keys(b)){if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k]))merge(a[k],b[k]);else a[k]=b[k];}})(R40,'+process.env.R40+');\n'+src.slice(at);}
 const box={};vm.createContext(box);vm.runInContext(src,box);return box.Cricket;
}
const mean=a=>a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);
const pct=(a,b)=>+(100*a/Math.max(1,b)).toFixed(2),r2=x=>+(+x).toFixed(2);
function gauss(rng){let u=0,v=0;while(u===0)u=rng.next();while(v===0)v=rng.next();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
function tally(){return{balls:0,legal:0,runs:0,batRuns:0,wickets:0,kinds:{},grades:{},fours:0,sixes:0,dots:0,leaves:0,defends:0,attacks:0,lofts:0,edges:0,misses:0,absErr:[],byes:0};}
function add(t,res,shot){
 t.balls++;if(res.legal!==false&&!res.wide&&!res.noBall)t.legal++;t.runs+=res.runs;t.batRuns+=res.batRuns||0;
 if(res.wicket){t.wickets++;const k=res.dismissalKind==='caught'?(res.edge?(res.play?.event?.id==='keeper'?'caught behind':'caught edge'):'caught in field'):res.dismissalKind||'other';t.kinds[k]=(t.kinds[k]||0)+1;}
 if(res.batRuns===4)t.fours++;if(res.batRuns===6)t.sixes++;if(!res.runs)t.dots++;
 if(!shot)t.leaves++;else if(shot.mode==='defend')t.defends++;else{t.attacks++;if(shot.mode==='loft')t.lofts++;}
 if(shot&&Number.isFinite(shot.error))t.absErr.push(Math.abs(shot.error));
 if(res.edge)t.edges++;if(shot&&!res.contact)t.misses++;
 const g=!shot?'LEFT':!res.contact?'MISSED':res.contactGrade||'?';t.grades[g]=(t.grades[g]||0)+1;
 t.byes+=res.extrasDetail?.byes||0;
}
function rate(t){
 const o={balls:t.balls,runsPer100:r2(100*t.runs/Math.max(1,t.legal)),runsPerOver:r2(6*t.runs/Math.max(1,t.legal)),ballsPerWicket:r2(t.legal/Math.max(1,t.wickets)),wickets:t.wickets,
  dotPct:pct(t.dots,t.balls),boundaryPct:pct(t.fours+t.sixes,t.balls),leavePct:pct(t.leaves,t.balls),defendPct:pct(t.defends,t.balls),attackPct:pct(t.attacks,t.balls),edgePct:pct(t.edges,t.balls),missPct:pct(t.misses,t.balls)};
 o.kinds=Object.fromEntries(Object.entries(t.kinds).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,v+' ('+pct(v,t.wickets)+'%)']));
 o.grades=Object.fromEntries(Object.entries(t.grades).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,pct(v,t.balls)]));
 return o;
}
// One ball bowled by the player with the opposition batting, as src/ui.js does it.
function bowl(C,c,plan,age){
 const m=C.Contest.current(c),d=C.BowlingControl.prepare(m,plan);let ball=C.BowlingControl.release(d.ball,age,0);
 let c2=C.Contest.withPrepared(c,d.rngState);
 const bot=C.Opposition.input(C.Contest.current(c2),ball,c2);c2=C.Contest.withPrepared(c2,bot.rngState);
 const mm=C.Contest.current(c2),res=C.Shot.resolve(ball,bot.shot,mm.batters[mm.striker],C.Innings.field(mm,ball),mm.rngState);
 c2=C.Contest.apply(c2,ball,res);if(c2.phase==='play'&&C.Contest.shouldDeclare(c2))c2=C.Contest.declare(c2);
 return{c:c2,ball,shot:bot.shot,res,m:mm};
}
// A contest in which the named side is in the field first.
function fieldingFirst(C,seed,format,k,days){
 const teams=C.Squad.teams(format),mine=teams[k%8],theirs=teams[(k+3)%8];
 for(let j=0;j<60;j++){const c=days?C.Contest.create(seed+j*17,format,mine,theirs,mine.id,days):C.Contest.create(seed+j*17,format,mine,theirs,mine.id);if(!C.Contest.ownTurn(c))return c;}
 throw Error('no fielding-first contest');
}
function battingFirst(C,seed,format,k,days){
 const teams=C.Squad.teams(format),mine=teams[k%8],theirs=teams[(k+3)%8];
 for(let j=0;j<60;j++){const c=days?C.Contest.create(seed+j*17,format,mine,theirs,mine.id,days):C.Contest.create(seed+j*17,format,mine,theirs,mine.id);if(C.Contest.ownTurn(c))return c;}
 throw Error('no batting-first contest');
}
module.exports={load,mean,pct,r2,gauss,tally,add,rate,bowl,fieldingFirst,battingFirst};
