// batsheet.cjs <out.json> [version] [mode] [angle] [length]: the striker through a stroke, by the rig, for batsheet.py to draw.
// Ages are milliseconds from contact. Run after `node tools/build.mjs`.
const path=require('node:path'),fs=require('node:fs'),{C}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const version=+(process.argv[3]||43),mode=process.argv[4]||'ground',angle=+(process.argv[5]||0),lengthName=process.argv[6]||'full';
const ages=[-900,-760,-620,-480,-340,-240,-160,-80,0,80,180,320,480,850,1200];
const frames=ages.map(age=>{const p=C.BatterRig.pose({angle,mode,archetype:'swing',height:lengthName==='short'?1.1:.45,line:.1,lengthName,age,scoringVersion:version,effort:1,ballT:1,duration:1300});
 return{label:String(age),name:p.name,pts:{pelvis:p.pelvis,shoulders:p.shoulders,head:p.head,hips:[p.leftHip,p.rightHip],knees:[p.leftKnee,p.rightKnee],ankles:[p.leftAnkle,p.rightAnkle],roots:[p.leftShoulder,p.rightShoulder],elbows:[p.leftElbow,p.rightElbow],wrists:[p.leftWrist,p.rightWrist],knob:p.knob,toe:p.toe}};});
fs.writeFileSync(process.argv[2],JSON.stringify({version,mode,angle,lengthName,frames}));console.log(frames[8].name,'version',version,frames.length,'poses');
