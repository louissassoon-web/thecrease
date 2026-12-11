// waiting.cjs <repo>: how long a catcher who has pulled up stands with his back to the ball, as revision 40 drew it and now.
const path=require('node:path'),repo=path.resolve(process.argv[2]||path.join(__dirname,'../..')),{C}=require(path.join(repo,'check-display-input.cjs'));
const league=C.Season.create(1,'TEST','eng'),contest=C.Season.begin(league),m=C.Contest.current(contest);
const inputs=[{angle:-95,mode:'loft',effort:.95,error:30},{angle:25,mode:'loft',effort:.8,error:60},{angle:140,mode:'loft',effort:.9,error:-40},{angle:0,mode:'loft',effort:1,error:20},{angle:60,mode:'loft',effort:.7,error:90},{angle:-30,mode:'loft',effort:.9,error:-60}];
const sum={old:{wait:0,away:0,n:0},now:{wait:0,away:0,n:0}};let catches=0;
for(let i=1;i<=9000&&catches<300;i++){
 const d=C.Innings.delivery({...m,rngState:i*571}),ball=d.ball,r=C.Shot.resolve(ball,inputs[i%inputs.length],m.batters[m.striker],C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event;
 if(e.type!=='catch'||e.id==='keeper')continue;catches++;const field=C.Innings.field(m,ball);let seen={old:false,now:false};
 for(let t=Math.max(0,e.time-2.5);t<e.time-.02;t+=.05){
  const f=C.Fielding.frame(r,t,field,ball).fielders.find(x=>x.id===e.id),b=C.Fielding.ballAt(p,t),to={x:b.x-f.x,z:b.z-f.z},L=Math.hypot(to.x,to.z)||1;
  if((f.gait??(f.moving?1:0))>.05)continue;
  for(const [key,fig] of [['old',f],['now',{...f,motion:41}]]){const front=C.FielderRig.pose(fig,t).front,dot=(front.x*to.x+front.z*to.z)/L;sum[key].wait+=.05;if(dot<0){sum[key].away+=.05;seen[key]=true;}}
 }
 for(const key of ['old','now'])if(seen[key])sum[key].n++;
}
for(const [key,name] of [['old','revision 40'],['now','now']])console.log(name+': of '+catches+' catches, '+sum[key].n+' had the catcher standing with his back to the ball; '+(sum[key].away/catches).toFixed(2)+' s a catch on average, of '+(sum[key].wait/catches).toFixed(2)+' s spent waiting');
