// bowlside.cjs [film.json] [out.json]: the rig's right-arm bowler as the side film's camera would see him, beside what was
// measured from that film (tools/motion/bowl-side-film.json). Run after `node tools/build.mjs`. With out.json, both are
// written for bowlsidesheet.py to draw one over the other.
// The camera stands on his non-bowling side, `angle` degrees in front of square, so what it sees along the picture is
// distance along the pitch times the cosine, plus the sine's share of how far a joint is over towards his bowling side.
// Film distances are scaled by the rig's leg (0.88 m) over the bowler's. The film's own moments (take-off, back foot,
// front foot, release) are laid on the rig's, so each row compares the same point in the action.
const path=require('node:path'),fs=require('node:fs'),{C}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const film=JSON.parse(fs.readFileSync(process.argv[2]||path.resolve(__dirname,'bowl-side-film.json'),'utf8')),a=film.angle*Math.PI/180,k=.88/film.leg,B=C.Bowl,ball={arm:'right',releaseX:.43,releaseH:2.14};
const marks=[[film.events.takeoff,B.takeoff],[film.events.back,B.back],[film.events.front,B.front],[0,0]];
const clock=t=>{if(t<=marks[0][0])return t-marks[0][0]+marks[0][1];if(t>=0)return t;let i=0;while(marks[i+1][0]<t)i++;return marks[i][1]+(t-marks[i][0])/(marks[i+1][0]-marks[i][0])*(marks[i+1][1]-marks[i][1]);};
const seen=t=>{const root=B.root(ball,t),p=C.FielderRig.pose({id:'bowler',...root,bowling:true,bowlingPhase:1,delivery:ball,moving:true,motion:42,deliver:t},0),
 at=q=>{const x=ball.releaseX-(root.x+q.x),z=18.4-(root.z+q.z);return[z*Math.cos(a)+x*Math.sin(a),q.y];};
 // The rig's first of each pair is the non-bowling side for a right-armer.
 return{pelvis:at(p.pelvis),chest:at(p.shoulders),head:at(p.head),backHip:at(p.hips[1]),frontHip:at(p.hips[0]),backAnkle:at(p.ankles[1]),frontAnkle:at(p.ankles[0]),backKnee:at(p.knees[1]),frontKnee:at(p.knees[0]),bowlElbow:at(p.elbows[1]),bowlWrist:at(p.wrists[1]),leadWrist:at(p.wrists[0]),bowlShoulder:at(p.roots[1]),leadShoulder:at(p.roots[0])};};
const home=seen(-.05).frontAnkle,f=n=>(n>=0?' ':'')+n.toFixed(2),keys=['pelvis','backAnkle','frontAnkle','chest','bowlWrist','leadWrist'],sum={},count={},both=[];
console.log(' film t   rig t | '+keys.map(n=>(n+': film       rig      ').slice(0,27)).join(' | '));
for(const s of film.samples){
 const t=clock(s.t),r=seen(t);both.push({film:s.t,rig:t,seen:Object.fromEntries(Object.keys(r).filter(n=>s[n]).map(n=>[n,[s[n][0]*k,s[n][1]*k]])),drawn:Object.fromEntries(Object.entries(r).map(([n,q])=>[n,[q[0]-home[0],q[1]-home[1]]]))});
 const cells=keys.map(n=>{const m=[s[n][0]*k,s[n][1]*k],g=[r[n][0]-home[0],r[n][1]-home[1]];
  if(t>=B.back-.001&&t<=.001){sum[n]=(sum[n]||0)+Math.hypot(m[0]-g[0],m[1]-g[1]);count[n]=(count[n]||0)+1;}
  return`${f(m[0])} ${f(m[1])} | ${f(g[0])} ${f(g[1])}`;});
 console.log(`${f(s.t)}  ${f(t)}  | ${cells.join('  | ')}`);
}
console.log('mean distance between film and rig from the back foot\'s landing to release, m: '+keys.map(n=>n+' '+(sum[n]/count[n]).toFixed(3)).join(', '));
const stride=seen(-.05).frontAnkle[0]-seen(-.3).backAnkle[0],was=film.samples.filter(s=>s.t>film.events.back+.02&&s.t<film.events.back+.1).map(s=>s.backAnkle[0]);
console.log(`stride as that camera sees it: film ${(-was.reduce((x,y)=>x+y,0)/was.length*k).toFixed(2)} m at the rig's size, rig ${stride.toFixed(2)} m; along the pitch the rig's is ${(B.at(B.feet[1],-.05)[2]-B.at(B.feet[0],-.3)[2]).toFixed(2)} m`);
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({stumps:film.stumps*k,rows:both}));
