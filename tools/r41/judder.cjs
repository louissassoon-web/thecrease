// judder.cjs <repo> [bat|bowl]: how smoothly the camera travels through balls that run to the rope behind the keeper with a fielder after them.
const path=require('node:path'),repo=path.resolve(process.argv[2]||path.join(__dirname,'../..')),role=process.argv[3]||'bat',{C,host,copy}=require(path.join(repo,'check-display-input.cjs'));
function fixture(){for(let seed=1;seed<60;seed++){const league=C.Season.create(seed,'TEST','eng'),contest=C.Season.begin(league);if(C.Contest.ownTurn(contest)===(role==='bat'))return C.CareerSave.pack({schema:5,active:'TEST',wallet:C.Economy.create(),sessions:{TEST:{league,contest,match:C.Contest.current(contest),recorded:false,...C.Restart.view()}}});}}
(async()=>{
 const h=host('TEST',fixture());await h.n('resumeBtn').click();const s=h.u.get(),m=s.match,manual=role==='bowl',found=[];
 const inputs=[{angle:165,mode:'ground',effort:.9,error:60},{angle:-160,mode:'ground',effort:.9,error:-50},{angle:150,mode:'ground',effort:.8,error:120},{angle:-140,mode:'ground',effort:1,error:30},{angle:175,mode:'ground',effort:1,error:150},null];
 for(let i=1;i<=6000&&found.length<8;i++){
  let d,ball;if(manual){d=C.BowlingControl.prepare({...m,rngState:i*571},{line:[0,.14,.7,1.1,-.7][i%5]});ball=C.BowlingControl.release(d.ball,[690,890,1130][i%3]);}else{d=C.Innings.delivery({...m,rngState:i*571});ball=d.ball;}
  const input=inputs[i%inputs.length],r=C.Shot.resolve(ball,input,m.batters[m.striker],C.Innings.field(m,ball),d.rngState),p=r.play,e=p.event;
  if(!p.keeper||!(e.z<p.keeper.z-2)||(e.id==='keeper'&&e.type==='take'))continue;
  const close=['four','six'].includes(e.type)?e.chaser&&e.chaser.arrival-e.time<=1.6:e.type==='pickup'&&Math.hypot(e.x/62,e.z/70)>.8;
  if(close&&e.time>2)found.push({r,ball,input});
 }
 let worst=0,jumps=0,frames=0,rough=0;const per=[];
 for(const sample of found){
  const {r,ball,input}=copy(sample);Object.assign(s,{pending:ball,live:{...r,batter:s.match.striker,nonStriker:s.match.nonStriker,presentationVersion:18},phase:'inPlay',resultAge:0,elapsed:ball.duration,shot:input,fieldBrief:false,motionVersion:29,ballBridge:null});h.u.clearDelivery?.call;h.u.renderUI();
  const p=s.live.play,end=p.event.time;let prev=null,prevStep=null,big=0,max=0,acc=0,n=0;
  for(let k=0;k<1500;k++){h.step(1000/60);h.u.drawField(0);const age=C.Fielding.playback(p,s.resultAge);if(age>end+.6)break;if(age<.6)continue;
   const c=h.u.presentation().camera,v=[c.x,c.y,c.z,c.tx,c.ty,c.tz];
   if(prev){const step=v.map((x,i)=>x-prev[i]),move=Math.hypot(step[0],step[1],step[2]),aim=Math.hypot(step[3],step[4],step[5]);n++;
    if(move>2.5||aim>2.5)big++;else{max=Math.max(max,move,aim);if(prevStep){const jerk=Math.hypot(...step.map((x,i)=>x-prevStep[i]));if(jerk>.25)acc++;}}
    prevStep=move>2.5||aim>2.5?null:step;}
   prev=v;}
  per.push(p.event.type+' '+end.toFixed(1)+'s: '+big+' jumps, '+acc+' rough frames of '+n);worst=Math.max(worst,max);jumps+=big;frames+=n;rough+=acc;
 }
 console.log(role+': '+found.length+' balls past the keeper with a chase; '+frames+' frames; jumps of over 2.5 m in one frame: '+jumps+'; frames where the camera changed speed by over 0.25 m a frame: '+rough+' ('+(100*rough/Math.max(1,frames)).toFixed(1)+'%)');
 console.log('   '+per.slice(0,8).join(' | '));
})();
