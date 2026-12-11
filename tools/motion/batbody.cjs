// batbody.cjs: what moving the batter changes for the engine. Every ball of several simulated innings is judged against the figure of
// version 41 and of version 43: when nothing is offered, with the computer's own stroke, and with that stroke played late and early.
// Run after `node tools/build.mjs`: node tools/motion/batbody.cjs
const path=require('node:path'),{C,copy}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const tally={};const note=(k,a,b)=>{const t=tally[k]??={n:0,same:0,hit41:0,hit43:0,parts41:{},parts43:{}};t.n++;const pa=a?a.part:null,pb=b?b.part:null;if(pa===pb)t.same++;if(a){t.hit41++;t.parts41[pa]=(t.parts41[pa]||0)+1;}if(b){t.hit43++;t.parts43[pb]=(t.parts43[pb]||0)+1;}};
let balls=0;
for(const format of ['TEST','T20'])for(const seed of [2,5,9]){
 const league=C.Season.create(seed,format,'eng');let c=C.Season.begin(league);
 for(let n=0;n<700&&c.phase==='play';n++){
  const m=C.Contest.current(c),d=C.Innings.delivery(m),ball=d.ball,prepared={...m,rngState:d.rngState},bot=C.Opposition.input(copy(prepared),copy(ball),copy(c));
  if(!ball.noBall){balls++;
   const cases={'nothing offered':null,"the computer's stroke":bot.shot||null,'played 120 ms late':bot.shot?{...bot.shot,error:120,rawError:120}:null,'played 150 ms early':bot.shot?{...bot.shot,error:-150,rawError:-150}:null,'played 260 ms late':bot.shot?{...bot.shot,error:260,rawError:260}:null};
   for(const [k,input] of Object.entries(cases)){if(k!=='nothing offered'&&!input)continue;note(k,C.Rules.pad({...ball,scoringVersion:41},input),C.Rules.pad({...ball,scoringVersion:43},input));}
  }
  const next=C.Opposition.ball(c);if(!next||next.contest===c)break;c=next.contest;
 }
}
console.log(balls+' balls');
for(const [k,t] of Object.entries(tally))console.log(k.padEnd(24),'cases',String(t.n).padStart(5),'| same verdict',(100*t.same/t.n).toFixed(1)+'%','| in the way of the ball: version 41',(100*t.hit41/t.n).toFixed(1)+'%','version 43',(100*t.hit43/t.n).toFixed(1)+'%','|',JSON.stringify(t.parts41),'->',JSON.stringify(t.parts43));
