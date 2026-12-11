// lifted.cjs <repo dir>: where the lifted field camera sits for strokes all round the wicket, and whether a stand lies in front of it.
const path=require('node:path'),repo=path.resolve(process.argv[2]||path.join(__dirname,'../..')),{C,host}=require(path.join(repo,'check-display-input.cjs'));
function fixture(format,stadium){
 const league=C.Season.create(1,format,'eng'),contest=C.Season.begin(league),wallet=C.Economy.create();
 if(stadium){wallet.stadium=stadium;wallet.stadiums=[...new Set([...(wallet.stadiums||[]),stadium])];}
 return C.CareerSave.pack({schema:5,active:format,wallet,sessions:{[format]:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view()}}});
}
(async()=>{
 for(const stadium of ['lords','mcg']){
  const h=host('T20',fixture('T20',stadium));await h.n('resumeBtn').click();h.u.drawField(0);
  const s=h.u.get(),d=C.Innings.delivery(s.match);s.pending=d.ball;
  const rope=C.Ground.axes(d.ball);let outside=0,beyondStand=0,n=0,far=0,steep=0;const rows=[];
  for(const mode of ['ground','loft'])for(let angle=-170;angle<=170;angle+=20){
   const r=C.Shot.resolve(d.ball,{angle,mode,error:0,effort:1},s.match.batters[s.match.striker],C.Innings.field(s.match,d.ball),d.rngState),v=h.u.fieldCamera(r.play);
   const e=(v.x/rope.x)**2+(v.z/rope.z)**2,radius=Math.hypot(v.x,v.z),pitch=Math.atan2(v.y-v.ty,Math.hypot(v.x-v.tx,v.z-v.tz))*180/Math.PI;n++;
   if(e>1)outside++;if(radius>78)beyondStand++;far=Math.max(far,radius);steep=Math.max(steep,pitch);
   for(let i=0;i<=16;i++){const p=C.Fielding.freeBall(r.play,r.play.event.time*i/16),q=C.View.project(p.x,p.z,p.h,v,390,400);if(!(q.depth>.6&&q.x>0&&q.x<390&&q.y>0&&q.y<400))throw Error('ball out of view at '+angle);}
   if(mode==='ground'&&[-150,-90,-30,30,90,150].includes(angle))rows.push(angle+'°: camera '+v.x.toFixed(0)+','+v.z.toFixed(0)+' at '+v.y.toFixed(0)+' m, '+pitch.toFixed(0)+'° down');
  }
  console.log(stadium+': '+n+' lifted views, '+outside+' with the camera outside the rope, '+beyondStand+' behind the front row of seats; farthest '+far.toFixed(0)+' m from the middle; steepest '+steep.toFixed(0)+'°');
  console.log('   '+rows.join(' | '));
 }
})();
