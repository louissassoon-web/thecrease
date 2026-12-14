// keepsheet.cjs <out.json>: the wicketkeeper as revision 43 drew him and as revision 44 does: standing easy, set and down as the
// bowler runs in, a take at three heights from set, and the give after it. rigsheet.py draws the rows. Run after `node tools/build.mjs`.
const path=require('node:path'),fs=require('node:fs'),{C}=require(path.resolve(__dirname,'../../check-display-input.cjs'));
const rows=[],keys=['pelvis','shoulders','head','hips','knees','ankles','roots','elbows','wrists'];
const figure=(f,time=0)=>{const p=C.FielderRig.pose({id:'keeper',x:0,z:-9,motion:42,...f},time),pts={};for(const key of keys)pts[key]=p[key];return{front:p.front,side:p.side,pts};};
const take=(h,blend,more={})=>({action:'catch',hands:{x:.25,z:-9+.35,h},actionBlend:blend,...more});
const twelve=make=>Array.from({length:12},(_,k)=>make(k/11));
rows.push({name:'waiting',motion:43,frames:twelve(k=>figure({}))});
rows.push({name:'easy, set, down',motion:44,frames:twelve(k=>figure({keeping:44,alert:Math.min(1,k*2.2),ready:Math.max(0,k*2.2-1.2)}))});
for(const h of [.25,.9,1.5]){
 rows.push({name:'take at '+h+' m',motion:43,frames:twelve(k=>figure(take(h,Math.min(1,k*1.6))))});
 rows.push({name:'take at '+h+' m',motion:44,frames:twelve(k=>figure({keeping:44,alert:1,...take(h,Math.min(1,k*1.6)),ready:Math.max(0,.4-k),taken:k>.625?(k-.625)*.9:undefined}))});
}
fs.writeFileSync(process.argv[2],JSON.stringify(rows));console.log(rows.length+' rows of '+rows[0].frames.length+' poses');
