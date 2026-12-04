// False strokes by the computer's batters, both sides computer: an edge, a mishit, a miss or weak contact.
//   node tools/r40/false-strokes.cjs <core.js> [matches]
const {load}=require('./harness.cjs');const C=load(process.argv[2]),N=+process.argv[3]||10;
function contest(format,k){const teams=C.Squad.teams(format);return C.Contest.create(900+k*31,format,teams[k%8],teams[(k+3)%8],teams[k%8].id);}
for(const format of ['TEST','T20']){let n=0,strokes=0,leaves=0,runs=0,w=0;const f={edge:0,mishit:0,miss:0,weak:0,any:0};
 for(let k=0;k<N;k++){let c=contest(format,k);for(let i=0;i<(format==='TEST'?900:240)&&c.phase!=='complete';){if(c.phase!=='play'){c=c.phase==='followOn'?C.Contest.chooseFollowOn(c,true):C.Contest.advance(c);continue;}
  const r=C.Opposition.ball(c),o=r.result;c=r.contest;i++;n++;runs+=o.runs;if(o.wicket)w++;if(!r.shot){leaves++;continue;}strokes++;
  const edge=!!o.edge,mishit=!!o.mishit&&!o.edge,miss=!o.contact,weak=o.contact&&!o.edge&&!o.mishit&&o.quality<.5;if(edge)f.edge++;if(mishit)f.mishit++;if(miss)f.miss++;if(weak)f.weak++;if(edge||mishit||miss||weak)f.any++;}}
 console.log(format.padEnd(5),'balls',n,'left alone',(100*leaves/n).toFixed(1)+'%','false strokes per 100 balls',(100*f.any/n).toFixed(1),'of strokes',(100*f.any/strokes).toFixed(1)+'%',JSON.stringify(f),'runs an over',(6*runs/n).toFixed(2),'balls per wicket',(n/w).toFixed(1));}
