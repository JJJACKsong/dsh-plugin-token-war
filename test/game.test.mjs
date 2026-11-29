import test from 'node:test';
import assert from 'node:assert/strict';
import {amount,fromLog,format,log,add,subtract,multiply,divide,numeric,ratio,compare,valid,seriesCost,affordableLevels,MAX_EXPONENT} from '../lib/amount.js';
import {createGame,advance,validateState,totalPower,vendorPowers,income,distillGain,distill,canDistill,buyTask,buyModel,buyTraining,taskCost,taskReward,makeSave,readSave,offlineElapsed,MAX_OFFLINE_MS,activeBonds,activeCombos,skillEffects,eventVendorMultiplier,unlockedTitles,playerTitle,TITLE_COUNT,BOSS_TARGETS,isBossStage,bossInfo,bossReward,enemyHP,MAX_STAGE,MILESTONES,unlockedMilestones,milestoneMultiplier} from '../lib/game.js';
import {buildShareReport} from '../lib/report.js';
import {TASKS,ROSTER,EVENTS} from '../lib/config.js';
const run=(s,t,budget=10000)=>{let result;do{result=advance(s,t,{maxEvents:budget});}while(!result.done);return s;};
const close=(a,b,tolerance=1e-6)=>{
 if(!a[0]&&!b[0])return;
 if(!a[0]||!b[0]||Math.abs(a[1]-b[1])>2)assert.fail(`${format(a)} != ${format(b)}`);
 const rel=Math.abs(numeric(divide(a,b))-1);
 assert.ok(rel<tolerance,`${format(a)} != ${format(b)} (rel=${rel})`);
};

test('scientific amounts work beyond floating-point range',()=>{
 const x=fromLog(1000),y=fromLog(998);assert.deepEqual(x,[1,1000]);assert.ok(valid(add(x,y)));close(subtract(add(x,y),y),x);close(divide(multiply(x,y),y),x);assert.equal(format(x),'1.00e1000');
});
test('amounts reject invalid inputs and division by zero',()=>{
 for(const n of [-1,Infinity,NaN])assert.throws(()=>amount(n));assert.throws(()=>divide(amount(1),amount(0)));assert.equal(valid([10,1]),false);assert.equal(valid([1,Infinity]),false);
});
test('geometric bulk purchases match enumerated costs',()=>{
 for(const n of [1,2,10,25,100]){let sum=0;for(let i=0;i<n;i++)sum+=35*1.15**i;close(seriesCost(amount(35),1.15,n),amount(sum));const count=affordableLevels(amount(35),1.15,amount(sum*1.000000001));assert.equal(count,n);}
});
test('exactly one task period pays once; fractional progress survives',()=>{
 const s=createGame();s.auto=false;s.autoDistill=false;run(s,1999);assert.equal(s.coins[0],0);run(s,2000);close(s.coins,amount(5));run(s,4500);close(s.coins,amount(10));assert.equal(s.tasks[0].phase,500);
});
test('idle task cycles batch into one long settlement',()=>{
 const s=createGame();s.auto=false;s.autoDistill=false;s.nextEventAt=1e9;run(s,60000);close(s.coins,amount(150));close(s.completedTasks,amount(30));
});
test('task costs increase and milestone income doubles',()=>{
 const s=createGame();const before=taskCost(s,0);s.coins=amount(1e9);assert.equal(buyTask(s,0),1);assert.ok(compare(taskCost(s,0),before)>0);const q=ratio(taskReward(s,0,25),taskReward(s,0,24));assert.ok(Math.abs(q-2*TASKS[0].rewardGrowth)<1e-10);
});
test('locked tasks and models cannot be purchased',()=>{
 const s=createGame();s.coins=amount(1e100);assert.equal(buyTask(s,10),0);assert.equal(buyModel(s,'fable5'),false);assert.equal(buyModel(s,'does-not-exist'),false);
});
test('models cannot be bought twice, training increases output',()=>{
 const s=createGame();s.maxStage=100;s.coins=amount(1e6);assert.equal(buyModel(s,'dsv2'),true);assert.equal(buyModel(s,'dsv2'),false);const d=totalPower(s);assert.ok(buyTraining(s));assert.ok(compare(totalPower(s),d)>0);
});
test('ten minutes of no-click play progresses economy and roster',()=>{
 const game=createGame();game.autoDistill=false;const s=run(game,600000);validateState(s);assert.ok(s.maxStage>40);assert.ok(s.models.length>=3);assert.ok(s.tasks.filter(t=>t.level>0).length>=2);assert.ok(s.training>0);
});
test('one-hour no-click run has autonomous distillation and continued growth',()=>{
 const s=run(createGame(),3600000);validateState(s);assert.ok(s.generation>1);assert.ok(s.maxStage>200);assert.ok(s.weights[0]>0);assert.ok(s.models.length<=ROSTER.models.length);assert.ok(s.logs.length<=60);
});
test('manual distillation preserves models and unlocks but resets current run',()=>{
 const s=run(createGame(),900000);const models=[...s.models],unlocks=s.tasks.map(t=>t.unlocked),best=s.maxStage,gen=s.generation;assert.ok(canDistill(s));assert.ok(distill(s));assert.deepEqual(s.models,models);assert.deepEqual(s.tasks.map(t=>t.unlocked),unlocks);assert.equal(s.maxStage,best);assert.equal(s.generation,gen+1);assert.equal(s.stage,1);assert.equal(s.training,0);assert.equal(s.tasks[0].level,1);assert.ok(income(s)[0]>0);assert.equal(canDistill(s),false);assert.equal(distill(s),false);validateState(s);
});
test('restart cannot immediately farm prestige weights',()=>{const s=createGame();assert.equal(distillGain(s)[0],0);assert.equal(distill(s),false);});
test('deterministic seed and resumable chunk budgets match',()=>{
 const a=run(createGame(77),3600000),b=run(createGame(77),3600000,3);assert.deepEqual(a,b);
});
test('short front-end updates and one offline catchup agree',()=>{
 const a=run(createGame(31),600000),b=createGame(31);for(let t=250;t<=600000;t+=250)run(b,t);
 assert.equal(a.generation,b.generation);assert.equal(a.maxStage,b.maxStage);assert.deepEqual(a.models,b.models);assert.deepEqual(a.tasks.map(t=>t.level),b.tasks.map(t=>t.level));close(a.coins,b.coins,1e-9);close(totalPower(a),totalPower(b),1e-9);
});
test('one-hour online and offline paths agree within floating point tolerance',()=>{
 const a=run(createGame(18),3600000),b=createGame(18);for(let t=1000;t<=3600000;t+=1000)run(b,t);
 assert.equal(a.generation,b.generation);assert.equal(a.maxStage,b.maxStage);assert.deepEqual(a.tasks.map(t=>t.level),b.tasks.map(t=>t.level));close(a.coins,b.coins,1e-9);close(a.weights,b.weights,1e-9);
});
test('an old save with the old starter gains the new starter and advances',()=>{
 const s=createGame();s.nextEventAt=1e9;s.auto=false;s.autoDistill=false;run(s,10000);
 const oldSave=JSON.parse(makeSave(s,Date.now()));oldSave.state.models=['gpt35'];
 const loaded=readSave(JSON.stringify(oldSave));
 assert.equal(loaded.state.models[0],ROSTER.models[0].id);
 assert.ok(loaded.state.models.includes('gpt35'));
 run(loaded.state,60000);validateState(loaded.state);
});
test('same-series bonds and cross-vendor meme combos activate',()=>{
 const s=createGame();s.models=['dsv41flash','dsv2'];
 assert.ok(activeBonds(s).some(b=>b.id==='ds-380-pound'));
 const base=skillEffects(s).vendor.deepseek;
 s.models.push('kimik3turbo','fable5');
 assert.ok(activeCombos(s).some(c=>c.id==='kimi-distill-claude'));
 assert.ok(activeCombos(s).some(c=>c.id==='kimi-dog-kick'));
 assert.ok(skillEffects(s).vendor.deepseek<base);
});
test('MiniMax score-farm bond raises speed but cuts income',()=>{
 const s=createGame();s.models=['dsv41flash','minimaxm3','minimaxm35'];
 assert.ok(activeBonds(s).some(b=>b.id==='minimax-score-farm'));
 assert.ok(skillEffects(s).vendor.minimax>1);
 assert.ok(skillEffects(s).income<1);
});
test('faction combos trade power against income',()=>{
 const s=createGame();
 s.models=['dsv41flash','dsv2','dsv41','dsv4pro','qwen2','qwen3','qwen3827b','kimik3','kimik3turbo','glm5'];
 const cn=skillEffects(s);
 assert.ok(activeCombos(s).some(c=>c.id==='no-gpu-savages'));
 assert.ok(cn.income>1);
 assert.ok(cn.vendor.deepseek<2);
 const f=createGame();
 f.models=['gpt35','gpt56turbo','sonnet46','opus46','gemini15','grokbuild','grok5','grok6'];
 const us=skillEffects(f);
 assert.ok(activeCombos(f).some(c=>c.id==='brute-force'));
 assert.ok(us.income<1);
 assert.ok(us.vendor.chatgpt>1.1);
});
test('negative vendor event only changes its vendor and expires',()=>{
 const s=createGame();s.models.push('dsv2');const baseline=totalPower(s);s.event={id:'ds-busy',until:30000};assert.ok(compare(totalPower(s),baseline)<0);s.auto=false;s.autoDistill=false;run(s,30001);assert.equal(s.event,null);close(totalPower(s),baseline);
});
test('new meme bonds and combos activate for Claude, GLM, and Gemini periodic table',()=>{
 const s=createGame();
 s.models=['dsv41flash','claude2','sonnet55','glm5','glm5air','gpt4o','gemini42ultra','gemini4flash','gemini4pro','gemini25','gemini4neon'];
 const bonds=activeBonds(s),combos=activeCombos(s);
 assert.ok(bonds.some(b=>b.id==='claude-a-chu'));
 assert.ok(bonds.some(b=>b.id==='glm-z-chu'));
 assert.ok(bonds.some(b=>b.id==='gemini-periodic-table'&&b.count===5));
 assert.ok(combos.some(c=>c.id==='a-chu-meets-z-chu'));
 assert.ok(combos.some(c=>c.id==='celebrate-ant-ipo-break'));
 assert.equal(playerTitle(s).name,'破发吃瓜首席');
});
test('Anthropic IPO break event cuts Claude power while boosting rival vendors and income',()=>{
 const s=createGame();s.models=['dsv41flash','claude2'];
 const basePower=vendorPowers(s),baseIncome=income(s);
 s.event={id:'claude-ipo-break',until:50000};
 const duringPower=vendorPowers(s),duringIncome=income(s);
 assert.ok(compare(duringPower.claude,basePower.claude)<0);
 assert.ok(compare(duringPower.deepseek,basePower.deepseek)>0);
 assert.ok(compare(duringIncome,baseIncome)>0);
 s.auto=false;s.autoDistill=false;run(s,50001);
 assert.equal(s.event,null);
 close(vendorPowers(s).claude,basePower.claude);
});
test('global industry events apply per-vendor multipliers and expire cleanly',()=>{
 const s=createGame();s.models=['dsv41flash','gpt35'];
 const base=vendorPowers(s);
 s.event={id:'all-export-ban',until:40000};
 const during=vendorPowers(s);
 assert.ok(compare(during.chatgpt,base.chatgpt)>0);
 assert.ok(compare(during.deepseek,base.deepseek)<0);
 assert.equal(eventVendorMultiplier({vendor:'all',powerMultiplier:1.38},'deepseek'),1.38);
 s.auto=false;s.autoDistill=false;run(s,40001);
 assert.equal(s.event,null);
});
test('save roundtrip resumes same deterministic history',()=>{
 const s=run(createGame(),600000),save=makeSave(s,1000000),loaded=readSave(save);assert.deepEqual(loaded.state,s);assert.equal(loaded.savedAt,1000000);run(s,900000);run(loaded.state,900000);assert.deepEqual(loaded.state,s);
});
test('malformed and excessively large saves are rejected',()=>{
 assert.throws(()=>readSave('{'));assert.throws(()=>readSave('x'.repeat(200001)));
 const s=createGame();s.coins=[Infinity,0];assert.throws(()=>makeSave(s,0));
 for(const mutate of [s=>s.models.push('evil'),s=>s.tasks.pop(),s=>s.training=-1,s=>s.tasks[0].level=0,s=>s.paused='yes',s=>s.event={id:'fake',until:10},s=>s.stage=MAX_STAGE+1,s=>s.actionAt=-1]){const s=createGame();mutate(s);assert.throws(()=>validateState(s));}
});
test('offline policy handles pause, clock rollback and long gaps',()=>{
 assert.equal(offlineElapsed(100,50),0);assert.equal(offlineElapsed(0,500,true),0);assert.equal(offlineElapsed(0,90*86400000),MAX_OFFLINE_MS);assert.equal(offlineElapsed(100,600),500);
});
test('chunked replay saves intermediate progress safely',()=>{
 const s=createGame();const r=advance(s,86400000,{maxEvents:10});assert.equal(r.done,false);assert.ok(s.time<86400000);const restored=readSave(makeSave(s,1000+s.time)).state;run(restored,600000);const reference=run(createGame(),600000);close(restored.coins,reference.coins);assert.equal(restored.stage,reference.stage);
});
test('seenEvents records unique triggered events and survives distill',()=>{
 const s=createGame(42);s.auto=false;s.autoDistill=false;
 run(s,900000);
 assert.ok(s.seenEvents.length>=2);
 assert.equal(new Set(s.seenEvents).size,s.seenEvents.length);
 for(const id of s.seenEvents)assert.ok(EVENTS.some(e=>e.id===id));
 const seenBefore=[...s.seenEvents];
 s.runMaxStage=50;s.maxStage=Math.max(s.maxStage,50);
 assert.ok(distill(s));
 assert.deepEqual(s.seenEvents,seenBefore);
 validateState(s);
});
test('legacy saves without seenEvents migrate and invalid seenEvents are rejected',()=>{
 const s=createGame();s.nextEventAt=1e9;s.auto=false;s.autoDistill=false;run(s,10000);
 const raw=JSON.parse(makeSave(s,Date.now()));
 delete raw.state.seenEvents;
 const migratedEmpty=readSave(JSON.stringify(raw));
 assert.deepEqual(migratedEmpty.state.seenEvents,[]);
 raw.state.event={id:'ds-busy',until:25000};
 const migratedWithEvent=readSave(JSON.stringify(raw));
 assert.deepEqual(migratedWithEvent.state.seenEvents,['ds-busy']);
 for(const bad of ['not-array',null,['unknown-event'],['ds-busy','ds-busy'],[123],EVENTS.map(e=>e.id).concat('ds-busy')]){
  const invalid=createGame();invalid.seenEvents=bad;
  assert.throws(()=>validateState(invalid));
  const rawBad=JSON.parse(makeSave(createGame(),0));rawBad.state.seenEvents=bad;
  assert.throws(()=>readSave(JSON.stringify(rawBad)));
 }
});
test('new DeepSeek bonds and 2026-11 combos activate with expected effects',()=>{
 const s=createGame();
 s.models=['dsv41flash','dsv2','dsv41','dsv4pro','dsv41pro'];
 const bonds=activeBonds(s);
 assert.ok(bonds.some(b=>b.id==='ds-troll-culture'&&b.count===5));
 assert.ok(bonds.some(b=>b.id==='ds-not-secret'&&b.count===5));
 s.models.push('claude2','kimik3','gpt4o','glm5','gemini4pro','doubao2pro','grok5');
 const comboIds=new Set(activeCombos(s).map(c=>c.id));
 for(const id of ['ds-dario-fanclub','ds-not-troll-kimi','ds-inviting-astra','reset-bro-replaced','north-america-doubao','thunder-overthink','essay-vs-interesting','riemann-vs-13-eggs']){
  assert.ok(comboIds.has(id),`missing combo ${id}`);
 }
});
test('multi-vendor events apply per-vendor multipliers and expire cleanly',()=>{
 const cases=[
  {id:'ds-dario-fan',models:['dsv41flash','claude2','gpt35'],boosted:['deepseek','claude'],cut:[],untouched:['chatgpt']},
  {id:'ds-tang-astra',models:['dsv41flash','gpt35','glm5','claude2'],boosted:['deepseek'],cut:['chatgpt','glm'],untouched:['claude']},
  {id:'claude-dario-essay',models:['dsv41flash','claude2','grok5'],boosted:['grok'],cut:['claude'],untouched:['deepseek']},
  {id:'gemini-antigravity-reset',models:['dsv41flash','gemini15','gpt35'],boosted:['gemini'],cut:['chatgpt'],untouched:['deepseek']},
 ];
 for(const tc of cases){
  const s=createGame();s.models=tc.models;s.auto=false;s.autoDistill=false;s.nextEventAt=1e9;
  const baseP=vendorPowers(s),baseI=income(s);
  const ev=EVENTS.find(e=>e.id===tc.id);
  s.event={id:tc.id,until:ev.durationMs};
  const duringP=vendorPowers(s),duringI=income(s);
  for(const v of tc.boosted)assert.ok(compare(duringP[v],baseP[v])>0,`${tc.id} should boost ${v}`);
  for(const v of tc.cut)assert.ok(compare(duringP[v],baseP[v])<0,`${tc.id} should cut ${v}`);
  for(const v of tc.untouched)close(duringP[v],baseP[v]);
  assert.ok(compare(duringI,baseI)>0,`${tc.id} should boost income`);
  run(s,ev.durationMs+1);
  assert.equal(s.event,null);
  for(const v of tc.models.map(id=>ROSTER.models.find(m=>m.id===id).vendor))close(vendorPowers(s)[v],baseP[v]);
 }
});
test('unlockedTitles exposes all 20 titles in order and playerTitle respects preferredId',()=>{
 assert.equal(TITLE_COUNT,20);
 const fresh=createGame();
 assert.deepEqual(unlockedTitles(fresh).map(t=>t.id),['prompt-intern']);
 assert.equal(playerTitle(fresh).id,'prompt-intern');
 assert.equal(playerTitle(fresh,'agi-godfather').id,'prompt-intern');
 const full=createGame();
 full.models=ROSTER.models.map(m=>m.id);
 full.seenEvents=EVENTS.map(e=>e.id);
 full.generation=6;
 full.distillCount=5;
 full.maxStage=500;
 const all=unlockedTitles(full);
 assert.equal(all.length,TITLE_COUNT);
 assert.equal(all[0].id,'ipo-gossip');
 assert.equal(all[0].name,'破发吃瓜首席');
 assert.equal(all[1].id,'ds-chief-troll');
 assert.equal(all[1].name,'d小子首席串子');
 assert.equal(all.at(-1).id,'prompt-intern');
 for(const id of ['vendor-contractor','full-empire','gossip-rep','cyber-chronicler','veteran-miner']){
  assert.ok(all.some(t=>t.id===id),`missing milestone title ${id}`);
 }
 assert.equal(playerTitle(full).id,'ipo-gossip');
 assert.equal(playerTitle(full,'thunder-monk').id,'thunder-monk');
 assert.equal(playerTitle(full,'thunder-monk').name,'雷霆大思考禅师');
 assert.equal(playerTitle(full,'nonexistent').id,'ipo-gossip');
});

test('Boss stages have 2.5x HP, taunt metadata, and defeat rewards',()=>{
 assert.equal(BOSS_TARGETS.length,20);
 for(const b of BOSS_TARGETS){assert.ok(b.name&&b.taunt);}
 assert.equal(isBossStage(9),false);
 assert.equal(isBossStage(10),true);
 assert.equal(bossInfo(9),null);
 assert.equal(bossInfo(10).name,BOSS_TARGETS[0].name);
 assert.equal(bossInfo(210).name,BOSS_TARGETS[0].name);
 const hp9=enemyHP(9),hp10=enemyHP(10);
 close(hp10,scaleRatio(hp9,1.085*2.5));
 function scaleRatio(a,k){return multiply(a,amount(k));}
 const s=createGame();s.auto=false;s.autoDistill=false;s.nextEventAt=1e9;
 s.tasks[0].level=0;
 close(bossReward(s,10),multiply(hp10,amount(0.25)));
 s.tasks[0].level=100;
 close(bossReward(s,10),multiply(income(s),amount(3)));
});

test('chunked and single-shot advance agree strictly across multiple Boss stages',()=>{
 const a=createGame(2026);const b=createGame(2026);
 a.models=['dsv41flash','dsv4pro'];b.models=['dsv41flash','dsv4pro'];
 a.auto=false;b.auto=false;a.autoDistill=false;b.autoDistill=false;
 a.nextEventAt=1e9;b.nextEventAt=1e9;
 run(a,180000);
 for(let t=250;t<=180000;t+=250)run(b,t);
 assert.ok(a.stage>30);
 assert.equal(a.stage,b.stage);
 assert.equal(a.maxStage,b.maxStage);
 close(a.coins,b.coins,1e-9);
 close(a.hp,b.hp,1e-9);
 assert.ok(a.logs.some(l=>l.kind==='boss'));

 // Extreme power spike skipping many Boss cycles in one dt matches step-by-step Boss rewards
 const fastA=createGame(9),fastB=createGame(9);
 fastA.models=['dsv41flash','dsv4proga'];fastB.models=['dsv41flash','dsv4proga'];
 fastA.auto=false;fastB.auto=false;fastA.autoDistill=false;fastB.autoDistill=false;
 fastA.nextEventAt=1e9;fastB.nextEventAt=1e9;
 run(fastA,30000);
 for(let t=500;t<=30000;t+=500)run(fastB,t);
 assert.ok(fastA.stage>50);
 assert.equal(fastA.stage,fastB.stage);
 close(fastA.coins,fastB.coins,1e-9);
 close(fastA.hp,fastB.hp,1e-9);
});

test('extreme power saves (exponent > 500 and near MAX_EXPONENT - 1000) advance 30 days in <50ms without RangeError and cap at MAX_STAGE',()=>{
 assert.equal(MAX_STAGE,1000000);
 assert.equal(MAX_STAGE%10,0);
 assert.ok(valid(enemyHP(MAX_STAGE)));
 for(const tc of [
  {weights:fromLog(800),startStage:1,hp:null,expectStage:null},
  {weights:[9,MAX_EXPONENT-1000],startStage:1,hp:null,expectStage:null},
  {weights:[9,MAX_EXPONENT-1000],startStage:MAX_STAGE-1,hp:amount(1),expectStage:MAX_STAGE},
  {weights:[9,MAX_EXPONENT-1000],startStage:MAX_STAGE,hp:amount(1),expectStage:MAX_STAGE},
 ]){
  const s=createGame(11);
  s.models=ROSTER.models.map(m=>m.id);
  s.weights=tc.weights;
  s.stage=tc.startStage;s.runMaxStage=tc.startStage-1;s.maxStage=tc.startStage-1;
  s.hp=tc.hp||enemyHP(tc.startStage);
  s.auto=false;s.autoDistill=false;s.actionAt=1e15;s.nextEventAt=1e15;
  assert.ok(totalPower(s)[1]>500);
  const start=performance.now();
  const r=advance(s,30*86400000,{maxEvents:10000});
  const elapsed=performance.now()-start;
  assert.equal(r.done,true);
  assert.ok(elapsed<50,`expected <50ms, took ${elapsed.toFixed(2)}ms`);
  assert.ok(s.stage<=MAX_STAGE);
  validateState(s);
  if(tc.expectStage!==null)assert.equal(s.stage,tc.expectStage);
 }
});

test('legacy (<1.0.0) Boss stage save scales remaining HP by 2.5x once; 1.0.0 save does not',()=>{
 const base10=fromLog(Math.log10(18)+9*Math.log10(1.085));
 const halfBase10=multiply(base10,amount(0.5));
 const legacyState=createGame();
 legacyState.stage=10;legacyState.runMaxStage=9;legacyState.maxStage=9;
 legacyState.hp=halfBase10;
 const legacyJson=JSON.stringify({format:'token-war-save',version:1,gameVersion:'0.9.1',savedAt:1000,state:legacyState});
 const migrated=readSave(legacyJson).state;
 close(migrated.hp,multiply(enemyHP(10),amount(0.5)),1e-9);

 const v1State=createGame();
 v1State.stage=10;v1State.runMaxStage=9;v1State.maxStage=9;
 v1State.hp=multiply(enemyHP(10),amount(0.5));
 const v1Restored=readSave(makeSave(v1State,1000)).state;
 close(v1Restored.hp,multiply(enemyHP(10),amount(0.5)),1e-9);
});

test('5 graduation milestones unlock purely from existing state and boost vendorPowers',()=>{
 assert.equal(MILESTONES.length,5);
 const s=createGame();
 assert.deepEqual(unlockedMilestones(s),[]);
 assert.equal(milestoneMultiplier(s),1);
 const base=vendorPowers(s).deepseek;

 s.seenEvents=EVENTS.slice(0,35).map(e=>e.id);
 assert.deepEqual(unlockedMilestones(s).map(m=>m.id),['events-half']);
 close(milestoneMultiplier(s)===1.06?amount(1):amount(0),amount(1));
 close(vendorPowers(s).deepseek,multiply(base,amount(1.06)));

 s.seenEvents=EVENTS.map(e=>e.id);
 s.generation=6;
 s.models=ROSTER.models.map(m=>m.id);
 assert.equal(unlockedMilestones(s).length,5);
 const expectedMult=1.08*1.15*1.06*1.12*1.08;
 assert.ok(Math.abs(milestoneMultiplier(s)-expectedMult)<1e-9);

 // Legacy save without new fields loads and unlocks milestones cleanly
 const legacy=JSON.parse(makeSave(s,1000));
 const restored=readSave(JSON.stringify(legacy)).state;
 assert.equal(unlockedMilestones(restored).length,5);
});

test('high stage (800k) and >500-block jumps agree between single-shot and 250ms chunks',()=>{
 for(const cfg of [
  {startStage:800000,weights:fromLog(40500)},
  {startStage:1,weights:fromLog(320)},
 ]){
  const a=createGame(55),b=createGame(55);
  for(const g of [a,b]){
   g.models=['dsv41flash','dsv4proga'];
   g.weights=cfg.weights;
   g.stage=cfg.startStage;g.runMaxStage=cfg.startStage-1;g.maxStage=cfg.startStage-1;
   g.hp=enemyHP(cfg.startStage);
   g.auto=false;g.autoDistill=false;g.actionAt=1e15;g.nextEventAt=1e15;
  }
  run(a,28000);
  for(let t=250;t<=28000;t+=250)run(b,t);
  assert.ok(a.stage>cfg.startStage);
  assert.equal(a.stage,b.stage);
  assert.equal(a.maxStage,b.maxStage);
  close(a.hp,b.hp,1e-9);
  close(a.coins,b.coins,1e-9);
 }
});

test('validateState rejects extreme out-of-bounds exponents and avoids RangeError across edge states',()=>{
 for(const bad of [
  s=>{s.coins=[1,-MAX_EXPONENT];},
  s=>{s.earned=[1,-31];},
  s=>{s.weights=[1,-50];},
  s=>{s.completedTasks=[1,MAX_EXPONENT];},
  s=>{s.coins=[1,MAX_EXPONENT-999];},
  s=>{s.hp=[1,-31];},
  s=>{s.hp=[0,0];},
 ]){
  const s=createGame();bad(s);
  assert.throws(()=>validateState(s));
 }
 assert.equal(ratio([1,MAX_EXPONENT-1000],[1,-30]),Infinity);
 assert.equal(ratio([1,-30],[1,MAX_EXPONENT-1000]),0);

 const edge=createGame(12);
 edge.coins=[1,-30];edge.weights=[9,MAX_EXPONENT-1000];edge.earned=[1,-30];edge.completedTasks=[1,-30];edge.hp=[1,-30];
 validateState(edge);
 run(edge,60000);
 buyTask(edge,0);buyTraining(edge);
 const report=buildShareReport(edge);
 assert.ok(report.totalPowerText);
 validateState(edge);
 edge.runMaxStage=100;edge.maxStage=Math.max(edge.maxStage,100);
 assert.equal(distill(edge),true);
 validateState(edge);
});

test('advance strictly obeys maxEvents step budget on every call',()=>{
 const s=createGame(77);
 let totalSteps=0;
 while(s.time<60000||s.actionAt<=s.time){
  const r=advance(s,60000,{maxEvents:1});
  assert.ok(r.steps<=1,`expected steps <= 1, got ${r.steps}`);
  totalSteps+=r.steps;
  if(r.done)break;
  assert.equal(r.steps,1);
 }
 assert.ok(totalSteps>1);
 const ref=run(createGame(77),60000);
 assert.deepEqual(s,ref);
});

test('MAX_STAGE endless overkill mode keeps single-shot and 250ms chunks strictly consistent',()=>{
 for(const tc of [
  {runMax:MAX_STAGE,weights:[4.427824550316523,49217],hpRatio:0.75},
  {runMax:MAX_STAGE-1,weights:[4.427824550316523,49217],hpRatio:0.75},
  {runMax:MAX_STAGE,weights:[1,300000000000],hpRatio:1},
 ]){
  const a=createGame(2026),b=createGame(2026);
  for(const g of [a,b]){
   g.stage=MAX_STAGE;g.runMaxStage=tc.runMax;g.maxStage=MAX_STAGE;
   g.weights=tc.weights;
   g.hp=multiply(enemyHP(MAX_STAGE),amount(tc.hpRatio));
   g.auto=false;g.autoDistill=false;g.actionAt=1e15;g.nextEventAt=1e15;
  }
  run(a,28000);
  for(let t=250;t<=28000;t+=250)run(b,t);
  assert.equal(a.stage,b.stage);
  assert.equal(a.runMaxStage,MAX_STAGE);
  assert.equal(b.runMaxStage,MAX_STAGE);
  assert.equal(a.logs.length,b.logs.length);
  close(a.hp,b.hp,1e-11);
  close(a.coins,b.coins,1e-11);
 }
});
