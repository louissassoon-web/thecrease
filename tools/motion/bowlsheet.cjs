// bowlsheet.cjs <out.json> [left]: the bowler through his action, in the world, for the batting view (real time) and for the
// bowling view (by the age of the player's touch). bowlsheet.py draws them. Run after `node tools/build.mjs`.
const path=require('node:path'),fs=require('node:fs'),{C}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const arm=process.argv[3]==='left'?'left':'right',ball={arm,releaseX:arm==='left'?-.60:.43,releaseH:2.14},rows=[];
const frame=(extra,t,label)=>{const root=C.Bowl.root(ball,t),f={id:'bowler',...root,bowling:true,bowlingPhase:extra.bowlingPhase??1,delivery:ball,moving:true,motion:42,deliver:t,...extra},p=C.FielderRig.pose(f,0),pts={};
 for(const k of ['pelvis','shoulders','head','hips','knees','ankles','roots','elbows','wrists'])pts[k]=p[k];return{label,t,root,pts,arm};};
rows.push({name:'batting view, real time (seconds from release)',frames:[-.6,-.5,-.45,-.4,-.35,-.3,-.25,-.2,-.15,-.1,-.05,0,.03,.06,.1,.15,.2,.27,.35,.45,.55,.7].map(t=>frame({},t,t.toFixed(2)))});
rows.push({name:'bowling view, held (ms since the touch)',frames:[60,120,160,183,220,260,307,340,358,400,450,550,650,750,850,933,1050,1200,1400].map(age=>frame({held:true,bowlingPhase:C.BowlingControl.phase(age)},C.Bowl.clock.held(age),age+''))});
const phase=C.BowlingControl.phase(933);
rows.push({name:'bowling view, after letting go at 933 ms (ms since release)',frames:[0,30,60,100,150,200,260,330,420,520,650,800].map(ms=>frame({letGo:(phase-1)*.4,bowlingPhase:phase},C.Bowl.clock.released(phase,ms),ms+''))});
fs.writeFileSync(process.argv[2],JSON.stringify({ball,rows}));console.log(rows.map(r=>r.frames.length).join(' + ')+' poses');
