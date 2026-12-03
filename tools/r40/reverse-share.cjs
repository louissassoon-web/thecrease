// How much of a Test ball's life is spent reversing, by pitch. Revision 40 engines only.
//   node tools/r40/reverse-share.cjs <core.js>
const {load}=require('./harness.cjs');const C=load(process.argv[2]);
for(const days of [3,5]){const by={};
 for(let k=0;k<60;k++){const teams=C.Squad.teams('TEST'),c=C.Contest.create(900+k*31,'TEST',teams[k%8],teams[(k+3)%8],teams[k%8].id,days),m=C.Contest.current(c),interval=C.Conditions.interval(m);
  for(const day of [0,1,2])for(let balls=0;balls<interval;balls+=6){const p=C.Conditions.at({...m,balls,pitchBalls:day*540+balls}),s=by[p.id]??={n:0,rev:0};s.n++;if(p.reverse>.3)s.rev++;}}
 console.log(days+'-day Tests: share of overs with the old ball reversing:',Object.entries(by).map(([id,s])=>id+' '+(100*s.rev/s.n).toFixed(0)+'%').join(', '));}
