// Before-and-after measures for revision 40. Run from the repository root:
//   node tools/measure-r40.cjs review-fixtures/core-v39.js   (the frozen revision 39 engine)
//   node tools/measure-r40.cjs                               (src/core.js)
// QUICK=1 runs a quarter of each sample. The parts are in tools/r40/ and can be run on their own:
//   contract-ai.cjs <core> TEST|T20 [matches]   the balance contract's computer matches (DAYS=3 for three-day Tests)
//   player-bowling.cjs <core> [innings] [noiseMs] TEST [maxBalls]   the player's bowling by plan (PLANS=..., FAMILY=pace|spin)
//   false-strokes.cjs <core> [matches]          edges, mishits, misses and weak contact by the computer's batters
//   reverse-share.cjs <core>                    how much of the ball's life is spent reversing (revision 40 only)
const cp=require('node:child_process'),path=require('node:path');
const core=path.resolve(process.argv[2]||path.join(__dirname,'../src/core.js')),old=/core-v\d+\.js$/.test(core),q=process.env.QUICK?.25:1,n=x=>String(Math.max(4,Math.round(x*q)));
const run=(file,args,env={})=>{console.log('\n# '+file+' '+args.join(' ')+(Object.keys(env).length?' '+JSON.stringify(env):''));const r=cp.spawnSync(process.execPath,[path.join(__dirname,'r40',file),core,...args],{stdio:'inherit',env:{...process.env,...env}});if(r.status)process.exitCode=r.status;};
run('contract-ai.cjs',['TEST',n(120)]);run('contract-ai.cjs',['T20',n(120)]);
if(!old)run('contract-ai.cjs',['TEST',n(72)],{DAYS:'3'});
run('false-strokes.cjs',[n(10)]);
run('player-bowling.cjs',[n(16),'25','TEST'],{PLANS:'yorker,full,good off stump,good 4th stump,good wide,short,wide yorker,very full,good'});
if(!old)run('reverse-share.cjs',[]);
