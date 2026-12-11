// bowlfit.cjs: the rig's left-arm bowler as the film's camera would see him, beside what was measured from the film
// (tools/motion/bowl-film.json). Run after `node tools/build.mjs`.
const path=require('node:path'),fs=require('node:fs'),{C}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const film=JSON.parse(fs.readFileSync(path.resolve(__dirname,'bowl-film.json'),'utf8')),yaw=film.yaw*Math.PI/180,ball={arm:'left',releaseX:-.60,releaseH:2.14};
// The bowler faces -z with his right towards -x. The camera's right is his right turned a little towards the batter.
const across=p=>-p.x*Math.cos(yaw)-p.z*Math.sin(yaw),deg=r=>r*180/Math.PI,T=.49,f1=n=>(n>=0?' ':'')+n.toFixed(2),f0=n=>String(Math.round(n)).padStart(4);
console.log('   t   | lean film rig | tilt film rig | bowling wrist film      rig     | front wrist film      rig     | back ankle film      rig     | front ankle film      rig');
let sum=0,count=0;
for(const s of film.samples){
 const root=C.Bowl.root(ball,s.t),p=C.FielderRig.pose({id:'bowler',...root,bowling:true,bowlingPhase:1,delivery:ball,moving:true,motion:42,deliver:s.t},0),
  rel=(q,o)=>[(across(q)-across(o))/T,(q.y-o.y)/T],lean=deg(Math.atan2(across(p.shoulders)-across(p.pelvis),p.shoulders.y-p.pelvis.y)),
  tilt=deg(Math.atan2(p.roots[1].y-p.roots[0].y,across(p.roots[1])-across(p.roots[0]))),pt=(a,b)=>a?`${f1(a[0])} ${f1(a[1])} | ${f1(b[0])} ${f1(b[1])}`:'      -     |'+' '.repeat(12);
 const bowl=rel(p.wrists[0],p.shoulders),lead=rel(p.wrists[1],p.shoulders),back=rel(p.ankles[0],p.pelvis),front=rel(p.ankles[1],p.pelvis);
 console.log(`${f1(s.t)}  |  ${f0(s.lean)} ${f0(lean)}   |  ${s.tilt===undefined?'   -':f0(s.tilt)} ${f0(tilt)}   | ${pt(s.bowl,bowl)} | ${pt(s.lead,lead)} | ${pt(s.back,back)} | ${pt(s.front,front)}`);
 if(s.t>=-.35&&s.t<=.05){sum+=Math.abs(s.lean-lean);count++;}
}
console.log('mean difference in lean from landing to just after release: '+(sum/count).toFixed(1)+' degrees');
