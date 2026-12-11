// lateangle.cjs <core.js>: against spin, what each direction of stroke brings on time and late.
const fs=require('node:fs'),vm=require('node:vm'),box={};vm.createContext(box);vm.runInContext(fs.readFileSync(process.argv[2]||require('node:path').join(__dirname,'../../src/core.js'),'utf8'),box);const C=box.Cricket;
const league=C.Season.create(1,'TEST','eng'),contest=C.Season.begin(league);const balls=[];let c=contest,guard=0;
while(balls.length<300&&guard++<60000){const cur=C.Contest.current(c);if(c.phase!=='play')break;const d=C.Innings.delivery(cur),b=d.ball;if(/spin/.test(b.family||b.archetype||'')&&!b.noBall)balls.push({ball:b,m:cur,seed:d.rngState});const r=C.Opposition.ball(c);if(!r||r.contest===c)break;c=r.contest;}
console.log(balls.length+' spin balls; lengths '+JSON.stringify(balls.reduce((a,x)=>(a[x.ball.lengthName]=(a[x.ball.lengthName]||0)+1,a),{}))+'. Each cell: contact % / off the body % / lbw %');
for(const error of [0,100,180]){
 const row=[];
 for(const angle of [-165,-135,-100,-60,-25,0,25,60,100,135,165]){
  let n=0,contact=0,pad=0,lbw=0;const names={};
  for(const {ball,m,seed} of balls){const input={angle,mode:'ground',effort:.7,error,rawError:error},r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),seed);n++;if(r.contact)contact++;if(r.padEvidence)pad++;if(r.dismissalKind==='lbw')lbw++;const nm=C.Shot.describe(angle,'ground',ball);names[nm]=(names[nm]||0)+1;}
  const top=Object.entries(names).sort((a,b)=>b[1]-a[1])[0][0];
  row.push((error===0?top+' ':'')+(100*contact/n).toFixed(0)+'/'+(100*pad/n).toFixed(0)+'/'+(100*lbw/n).toFixed(0));
 }
 console.log((error+' ms late').padEnd(12)+row.join(' | '));
}
