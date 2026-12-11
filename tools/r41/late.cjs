// late.cjs <core.js> [format]: what a player's stroke brings, by how late it is, against spin and against pace.
const fs=require('node:fs'),vm=require('node:vm'),box={};vm.createContext(box);vm.runInContext(fs.readFileSync(process.argv[2]||require('node:path').join(__dirname,'../../src/core.js'),'utf8'),box);const C=box.Cricket;
const format=process.argv[3]||'TEST',league=C.Season.create(1,format,'eng'),contest=C.Season.begin(league);let m=C.Contest.current(contest);
const balls={spin:[],pace:[]};
// collect deliveries of each kind from simulated play
let c=contest,guard=0;
while((balls.spin.length<400||balls.pace.length<400)&&guard++<60000){
 const cur=C.Contest.current(c);if(c.phase!=='play')break;
 const d=C.Innings.delivery(cur),b=d.ball,kind=/spin/.test(b.family||b.archetype||'')?'spin':'pace';
 if(balls[kind].length<400&&!b.noBall)balls[kind].push({ball:b,m:cur,seed:d.rngState});
 const r=C.Opposition.ball(c);if(!r||r.contest===c)break;c=r.contest;
}
const errors=[-120,-60,0,40,80,120,160,200,240,280];
for(const kind of ['spin','pace']){
 console.log(kind+': '+balls[kind].length+' balls, mean '+(balls[kind].reduce((s,x)=>s+x.ball.speed,0)/balls[kind].length).toFixed(0)+' km/h. Columns: timing error ms -> contact % | off the body % | lbw % | bowled % | window ms');
 for(const mode of ['defend','ground']){
  const row=[];
  for(const error of errors){
   let n=0,contact=0,pad=0,lbw=0,bowled=0,win=0;
   for(const {ball,m,seed} of balls[kind])for(const angle of mode==='defend'?[0]:[-60,0,60]){
    const input={angle,mode,effort:mode==='defend'?.2:.7,error,rawError:error},batter=m.batters[m.striker],r=C.Shot.resolve(ball,input,batter,C.Innings.field(m,ball),seed);
    n++;if(r.contact)contact++;if(r.padEvidence)pad++;if(r.dismissalKind==='lbw')lbw++;if(r.dismissalKind==='bowled')bowled++;win+=C.Contact.window(ball,batter,input);
   }
   row.push(String(error).padStart(4)+': '+(100*contact/n).toFixed(0).padStart(3)+'|'+(100*pad/n).toFixed(0).padStart(2)+'|'+(100*lbw/n).toFixed(0).padStart(2)+'|'+(100*bowled/n).toFixed(0).padStart(2)+'|'+(win/n).toFixed(0));
  }
  console.log('  '+mode.padEnd(7)+row.join('   '));
 }
}
