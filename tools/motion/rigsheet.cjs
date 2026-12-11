// rigsheet.cjs <out.json>: the rig's poses for a running fielder and a running batter over one pair of strides, as revision 40 drew
// them and with the captured gait. rigsheet.py draws them. Run after `node tools/build.mjs`; it reads dist/index.html.
const path=require('node:path'),fs=require('node:fs'),{C}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const R=C.BatterRig,{v,add,sub,mul,unit}=R,rows=[];
const who={fielder:t=>({id:'cover',x:0,z:0,moving:true,gait:1,travel:t,heading:{x:0,z:1},teamVersion:10}),
 batter:t=>({id:'striker',x:0,z:0,batting:true,moving:true,direction:1,progress:.4,travel:t,tip:{x:0,z:.3}})};
for(const [name,make] of Object.entries(who))for(const motion of [0,41]){
 const frames=[];
 for(let k=0;k<12;k++){
  const f={...make(k/12*C.Gait.run.stride),...(motion?{motion}:{})},p=C.FielderRig.pose(f,0),pts={};
  for(const key of ['pelvis','shoulders','head','hips','knees','ankles','roots','elbows','wrists'])pts[key]=p[key];
  // The bat as the interface hangs it from the right hand.
  if(f.batting){const grip=p.wrists[1];pts.bat=[grip,add(grip,mul(unit(add(mul(p.front,.21),v(0,-.80,0))),.83))];}
  frames.push({front:p.front,side:p.side,pts});
 }
 rows.push({name,motion,frames});
}
fs.writeFileSync(process.argv[2],JSON.stringify(rows));console.log(rows.length+' rows of '+rows[0].frames.length+' poses');
