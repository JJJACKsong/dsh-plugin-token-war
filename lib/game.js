import {amount,fromLog,log,add,subtract,multiply,scale,divide,power,numeric,ratio,compare,valid,seriesCost,affordableLevels,MAX_EXPONENT} from './amount.js';
import {TASKS,ROSTER,EVENTS,SKILLS} from './config.js';

export const SAVE_VERSION = 1;
export const GAME_VERSION = '1.0.0';
export const MAX_OFFLINE_MS = 30 * 86400000;
const HP_GROWTH = 1.085;
const CYCLE_GROWTH = HP_GROWTH ** 10;
const BLOCK_FACTOR = (() => {
  let f = 0;
  for (let j = 0; j < 9; j++) f += HP_GROWTH ** j;
  return f + 2.5 * (HP_GROWTH ** 9);
})();
export const MAX_STAGE = 1_000_000;
const MAX_GAME_EXPONENT = MAX_EXPONENT - 1000;
const MIN_GAME_EXPONENT = -30;
const MAX_AMOUNT = Object.freeze([9.999999999999, MAX_GAME_EXPONENT]);
const TRAIN_GROWTH = 1.15;
const EVENT_GAP = 240000;

function validGameAmount(a, { minExp = MIN_GAME_EXPONENT, maxExp = MAX_GAME_EXPONENT } = {}) {
  if (!valid(a)) return false;
  if (!a[0]) return true;
  return a[1] >= minExp && a[1] <= maxExp;
}
function safeAdd(a, b) {
  if (!a[0]) return compare(b, MAX_AMOUNT) > 0 ? [...MAX_AMOUNT] : [...b];
  if (!b[0]) return compare(a, MAX_AMOUNT) > 0 ? [...MAX_AMOUNT] : [...a];
  if (a[1] < b[1]) return safeAdd(b, a);
  const d = a[1] - b[1];
  if (d > 17) return compare(a, MAX_AMOUNT) > 0 ? [...MAX_AMOUNT] : [...a];
  const mant = a[0] + b[0] * 10 ** -d;
  const shift = Math.floor(Math.log10(mant));
  if (a[1] + shift > MAX_GAME_EXPONENT || (a[1] + shift === MAX_GAME_EXPONENT && mant / 10 ** shift > MAX_AMOUNT[0])) {
    return [...MAX_AMOUNT];
  }
  return add(a, b);
}
function safeMultiply(a, b) {
  if (!a[0] || !b[0]) return amount(0);
  const e = a[1] + b[1];
  if (e > MAX_GAME_EXPONENT) return [...MAX_AMOUNT];
  if (e < -MAX_EXPONENT + 2) return amount(0);
  const res = multiply(a, b);
  return compare(res, MAX_AMOUNT) > 0 ? [...MAX_AMOUNT] : res;
}
function safeScale(a, n) {
  return safeMultiply(a, amount(n));
}
function safeSeriesCost(first, growth, n) {
  if (n <= 0 || !first[0]) return amount(0);
  const l = first[1] + Math.log10(first[0]) + n * Math.log10(growth) - Math.log10(growth - 1);
  if (l >= MAX_GAME_EXPONENT) return [...MAX_AMOUNT];
  const res = seriesCost(first, growth, n);
  return compare(res, MAX_AMOUNT) > 0 ? [...MAX_AMOUNT] : res;
}

export const BOSS_TARGETS = [
  { name: 'FINAL_v9_真最终版.md', taunt: '说好的最后一版，产品经理又发来 14 条批注。' },
  { name: 'PR_3000行_求LGTM.diff', taunt: '敢不看 Diff 直接点 Approve 吗？线上等你回滚。' },
  { name: '周五17点热修.sh', taunt: '再过三分钟就下班了，这一脚油门下去谁都别想走。' },
  { name: 'CUDA_OOM_现场.dump', taunt: '显存已爆，请把 batch_size 调到 0.5 再试试。' },
  { name: '老板临时加的小需求.md', taunt: '就加一个小小的功能，应该不影响现有架构吧？' },
  { name: 'ANT_破发_$81.91.chart', taunt: '发行价守不住啦，友商正在连夜开香槟。' },
  { name: '黎曼猜想_1737万行.lean', taunt: '形式化证明已就位，人类审稿人正在重启大脑。' },
  { name: 'Dario_两米长手机小作文.txt', taunt: '先读完我这三千字价值观声明，再决定要不要写代码。' },
  { name: 'GPT6.2_计费Bug_+40%.patch', taunt: '修复了一个少扣你钱的 Bug，不用谢。' },
  { name: '13个鸡蛋_终极计数考.png', taunt: '能证百年猜想，就是数不清盘子里到底几个蛋。' },
  { name: 'VibeCoding_五年技术债.git', taunt: '这两天写的代码，够下任维护者哭五年。' },
  { name: '梁文锋_380磅真照.raw', taunt: '无人区走出来的肌肉压迫感，先把显卡风扇拧紧。' },
  { name: '429 Rate Limit 洪峰', taunt: 'Too Many Requests：手写一个 for 循环给你看看？' },
  { name: '200K 上下文雪崩', taunt: '刚多粘一行日志，整段会话计费直接翻倍起飞。' },
  { name: '周五晚五点 Force Push', taunt: 'git push --force 已经敲下去了，历史记录再见。' },
  { name: '幻觉捏造的不存在 API', taunt: '信誓旦旦导入的 SDK 方法，连官方文档里都不存在。' },
  { name: '祖传无注释屎山重构', taunt: '十年前写的 4000 行单文件，每删一行注释就少一个报错。' },
  { name: '死循环子线程风暴', taunt: '子 Agent 又裂变出八个兄弟互相审查，额度条正在蒸发。' },
  { name: 'Compaction 失忆黑洞', taunt: '刚压缩完上下文，下一秒它已经忘了自己是谁。' },
  { name: 'Prompt 缓存击穿刺客', taunt: '系统提示词开头多了一个空格，全量 KV Cache 当场白算。' }
];

export const MILESTONES = [
  { id: 'all-vendors', name: '十厂会师', desc: '集结全部 10 家厂商（每厂至少 1 个模型）', multiplier: 1.08 },
  { id: 'full-roster', name: '满编算力帝国', desc: '集齐全部 60 个模型', multiplier: 1.15 },
  { id: 'events-half', name: '吃瓜半百', desc: '目击 35 个厂商与行业事件', multiplier: 1.06 },
  { id: 'events-all', name: '行业编年史', desc: '集齐全部 70 个事件图鉴', multiplier: 1.12 },
  { id: 'distill-veteran', name: '五代老矿工', desc: '累计完成 5 次蒸馏（达到第 6 代）', multiplier: 1.08 }
];

export function isBossStage(stage) {
  return Number.isInteger(stage) && stage > 0 && stage % 10 === 0;
}

export function bossInfo(stage) {
  if (!isBossStage(stage)) return null;
  const index = (Math.floor(stage / 10) - 1) % BOSS_TARGETS.length;
  return { stage, index, ...BOSS_TARGETS[index] };
}

export function createGame(seed = 20261107) {
  return {version:SAVE_VERSION,time:0,coins:amount(0),weights:amount(0),earned:amount(0),
    generation:1,stage:1,maxStage:0,runMaxStage:0,hp:enemyHP(1),training:0,
    models:[ROSTER.models[0].id],tasks:TASKS.map((q,i)=>({level:i===0?1:0,unlocked:i===0,phase:0})),
    auto:true,autoDistill:true,paused:false,actionAt:0,nextEventAt:180000,event:null,seenEvents:[],
    rng:(seed>>>0)||1,runStart:0,lastPrestigeCheck:0,lastProbeStage:0,lastProbeIncome:0,distillCount:0,completedTasks:amount(0),
    logs:[{at:0,kind:'start',text:'DeepSeek-V4.1-Flash 已上线。任务列表永远不会清空。'}],lastAction:'正在启动任务工厂'};
}
export function random(s) {
  let x=s.rng|0; x^=x<<13; x^=x>>>17; x^=x<<5; s.rng=x>>>0; return s.rng/4294967296;
}
export function record(s,kind,text) {
  s.logs.push({at:Math.round(s.time),kind,text}); if(s.logs.length>60)s.logs.splice(0,s.logs.length-60);
}
const caches = new WeakMap();
function cache(s) {
  let c=caches.get(s);
  const modelsKey=s.models.join(',');
  if(!c || c.weights!==s.weights || c.event!==s.event || c.modelsKey!==modelsKey) {
    c={weights:s.weights,event:s.event,modelsKey,weight:power(add(amount(1),scale(s.weights,.12)),.72),rewards:[],powers:null};
    caches.set(s,c);
  }
  return c;
}
const skillCaches = new WeakMap();
function ownedModels(s) {
  const owned=new Set(s.models);
  return ROSTER.models.filter(m=>owned.has(m.id));
}
export function activeBonds(s) {
  const owned=ownedModels(s),out=[];
  for(const b of SKILLS.bonds) {
    const count=owned.filter(m=>m.vendor===b.vendor&&(!b.series||m.series===b.series)).length;
    const tier=[...b.tiers].reverse().find(t=>count>=t.count);
    if(tier)out.push({...b,tier,count});
  }
  return out;
}
export function activeCombos(s) {
  const owned=ownedModels(s);
  return SKILLS.combos.filter(c=>{
    if(c.vendors){
      const count=owned.filter(m=>c.vendors.includes(m.vendor)).length;
      return count>=(c.minModels||1);
    }
    return c.requires.every(r=>owned.some(m=>m.vendor===r.vendor&&(!r.series||m.series===r.series)));
  });
}
export function activeSkills(s) {
  return {bonds:activeBonds(s),combos:activeCombos(s)};
}
export function skillEffects(s) {
  const key=s.models.join(',');
  const cached=skillCaches.get(s);
  if(cached&&cached.key===key)return cached.effects;
  const {bonds,combos}=activeSkills(s),vendor={};
  let income=1;
  for(const b of bonds) {
    vendor[b.vendor]=(vendor[b.vendor]||1)*b.tier.power;
    income*=b.tier.income;
  }
  for(const c of combos) {
    const per=c.vendorPower||{};
    const targets=c.vendors||(c.requires||[]).map(r=>r.vendor);
    for(const v of targets)vendor[v]=(vendor[v]||1)*(per[v]??c.power??1);
    income*=c.income??1;
  }
  const effects={bonds,combos,vendor,income};
  skillCaches.set(s,{key,effects});
  return effects;
}
export function unlockedMilestones(s) {
  const owned = new Set(s.models || []);
  const ownedVendors = new Set(ROSTER.models.filter(m => owned.has(m.id)).map(m => m.vendor));
  const seenCount = Array.isArray(s.seenEvents) ? s.seenEvents.length : 0;
  const out = [];
  if (ROSTER.enabledVendors.every(v => ownedVendors.has(v))) out.push(MILESTONES[0]);
  if (owned.size >= ROSTER.models.length) out.push(MILESTONES[1]);
  if (seenCount >= 35) out.push(MILESTONES[2]);
  if (seenCount >= EVENTS.length) out.push(MILESTONES[3]);
  if ((s.generation || 1) >= 6) out.push(MILESTONES[4]);
  return out;
}
export function milestoneMultiplier(s) {
  return unlockedMilestones(s).reduce((acc, m) => acc * m.multiplier, 1);
}
export function weightMultiplier(s) { return cache(s).weight; }
function baseEnemyHP(stage) {
  const clamped=Math.max(1,Math.min(MAX_STAGE,Math.trunc(stage)||1));
  return fromLog(Math.log10(18)+(clamped-1)*Math.log10(HP_GROWTH));
}
export function enemyHP(stage) {
  const clamped=Math.max(1,Math.min(MAX_STAGE,Math.trunc(stage)||1));
  const base=baseEnemyHP(clamped);
  return isBossStage(clamped)?scale(base,2.5):base;
}
export function bossReward(s, stage) {
  if(!isBossStage(stage))return amount(0);
  const byIncome=safeScale(income(s),3),byHp=safeScale(enemyHP(stage),0.25);
  return compare(byIncome,byHp)>=0?byIncome:byHp;
}
export function currentEvent(s) { return s.event ? EVENTS.find(e=>e.id===s.event.id) : null; }
export function eventVendorMultiplier(event, v) {
  if(!event)return 1;
  if(event.vendorPower&&v in event.vendorPower)return event.vendorPower[v];
  if(event.vendor==='all')return event.powerMultiplier??1;
  if(event.vendor===v)return event.powerMultiplier??1;
  return event.otherPowerMultiplier??1;
}
export const TITLE_COUNT = 20;
export function unlockedTitles(s) {
  const {bonds,combos}=activeSkills(s);
  const bondIds=new Set(bonds.map(b=>b.id)),comboIds=new Set(combos.map(c=>c.id));
  const milestoneIds=new Set(unlockedMilestones(s).map(m=>m.id));
  const out=[];
  if(comboIds.has('celebrate-ant-ipo-break')&&comboIds.has('a-chu-meets-z-chu'))
    out.push({id:'ipo-gossip',name:'破发吃瓜首席',reason:'同时激活「普天同庆：Anthropic 破发」与「a畜 × z畜」'});
  if(bondIds.has('ds-380-pound')&&bondIds.has('ds-troll-culture')&&bondIds.has('ds-not-secret'))
    out.push({id:'ds-chief-troll',name:'d小子首席串子',reason:'同时激活「380 磅大只佬」「梁文锋的企业精神」「注意保密 · 又被截图了」'});
  if(comboIds.has('riemann-vs-13-eggs'))
    out.push({id:'egg-referee',name:'13个鸡蛋裁判',reason:'激活连携「证得了黎曼猜想，画不出 13 个鸡蛋」'});
  if(comboIds.has('reset-bro-replaced'))
    out.push({id:'reset-survivor',name:'重置哥幸存者',reason:'激活连携「重置哥换人了：谢谢反重力」'});
  if(comboIds.has('thunder-overthink'))
    out.push({id:'thunder-monk',name:'雷霆大思考禅师',reason:'激活连携「雷霆大思考 × 12h 吞光额度」'});
  if(comboIds.has('north-america-doubao'))
    out.push({id:'doubao-believer',name:'北美大豆包信徒',reason:'激活连携「北美大豆包 × 正宗大豆包」'});
  if(comboIds.has('ds-dario-fanclub'))
    out.push({id:'dario-fan',name:'达里奥隐藏粉丝',reason:'激活连携「我一直是达里奥粉丝」'});
  if(comboIds.has('no-gpu-savages')&&comboIds.has('brute-force'))
    out.push({id:'dual-faction',name:'中美算力双修',reason:'同时激活「无卡野人」与「力大砖飞」两大阵营连携'});
  if(bonds.some(b=>b.id==='gemini-periodic-table'&&b.count>=5))
    out.push({id:'periodic-rep',name:'元素周期表课代表',reason:'集齐 5 个 Gemini 4 元素型号'});
  if(milestoneIds.has('full-roster'))
    out.push({id:'full-empire',name:'满编算力帝国',reason:'集齐全部 60 个模型'});
  if(milestoneIds.has('events-all'))
    out.push({id:'cyber-chronicler',name:'赛博编年史官',reason:'集齐全部 70 个事件图鉴'});
  if(milestoneIds.has('distill-veteran'))
    out.push({id:'veteran-miner',name:'电子包浆老矿工',reason:'累计完成 5 次蒸馏（达到第 6 代）'});
  if(milestoneIds.has('all-vendors'))
    out.push({id:'vendor-contractor',name:'十厂总包工头',reason:'集结全部 10 家厂商（每厂至少 1 个模型）'});
  if(milestoneIds.has('events-half'))
    out.push({id:'gossip-rep',name:'AI 圈吃瓜课代表',reason:'目击 35 个厂商与行业事件'});
  if(s.maxStage>=450)out.push({id:'agi-godfather',name:'AGI 算力教父',reason:'最高关卡达到 450 关'});
  if(s.maxStage>=300)out.push({id:'distill-master',name:'蒸馏炼丹宗师',reason:'最高关卡达到 300 关'});
  if(s.maxStage>=150)out.push({id:'auto-architect',name:'全自动摸鱼架构师',reason:'最高关卡达到 150 关'});
  if(s.maxStage>=60)out.push({id:'ctx-overflow',name:'上下文塞爆专家',reason:'最高关卡达到 60 关'});
  if(s.maxStage>=20)out.push({id:'api-freeload',name:'API 白嫖战神',reason:'最高关卡达到 20 关'});
  out.push({id:'prompt-intern',name:'Prompt 实习生',reason:'刚开启 Token 印钞机'});
  return out;
}
export function playerTitle(s, preferredId = null) {
  const list=unlockedTitles(s);
  return (preferredId&&list.find(t=>t.id===preferredId))||list[0];
}
export function vendorPowers(s) {
  const c=cache(s);
  const modelsKey=s.models.join(',');
  const seenCount=s.seenEvents?s.seenEvents.length:0;
  if(c.powers&&c.training===s.training&&c.count===s.models.length&&c.powersKey===modelsKey&&c.seenCount===seenCount&&c.generation===s.generation)return c.powers;
  const event=currentEvent(s),out={},effects=skillEffects(s);
  const global=scale(multiply(weightMultiplier(s),fromLog(s.training*Math.log10(1.095))),milestoneMultiplier(s));
  for(const m of ROSTER.models)if(s.models.includes(m.id))out[m.vendor]=add(out[m.vendor]||amount(0),amount(m.power));
  for(const v of Object.keys(out)) {
    out[v]=scale(multiply(out[v],global),eventVendorMultiplier(event,v));
    out[v]=scale(out[v],effects.vendor[v]||1);
  }
  c.powers=out;c.training=s.training;c.count=s.models.length;c.powersKey=modelsKey;c.seenCount=seenCount;c.generation=s.generation;
  return out;
}
export function totalPower(s) { return Object.values(vendorPowers(s)).reduce((a,b)=>add(a,b),amount(0)); }
export function taskCost(s,i) { const q=TASKS[i];return fromLog(Math.log10(q.baseCost)+s.tasks[i].level*Math.log10(q.costGrowth)); }
export function taskReward(s,i,level=s.tasks[i].level) {
  if(!level)return amount(0); const q=TASKS[i],c=cache(s);
  const prev=c.rewards[i];if(prev?.level===level)return prev.value;
  let value=scale(multiply(fromLog(Math.log10(q.baseReward)+(level-1)*Math.log10(q.rewardGrowth)+Math.floor(level/25)*Math.log10(2)),c.weight),currentEvent(s)?.incomeMultiplier||1);
  value=scale(value,skillEffects(s).income);
  c.rewards[i]={level,value};return value;
}
export function income(s) { return TASKS.reduce((acc,q,i)=>add(acc,scale(taskReward(s,i),1000/q.periodMs)),amount(0)); }
export function trainingCost(s) { return fromLog(Math.log10(35)+s.training*Math.log10(TRAIN_GROWTH)); }
export function spend(s,cost) { if(compare(s.coins,cost)<0)return false;s.coins=subtract(s.coins,cost);return true; }
export function unlock(s) {
  for(let i=0;i<TASKS.length;i++)if(!s.tasks[i].unlocked&&s.maxStage>=TASKS[i].unlockStage){
    s.tasks[i].unlocked=true;record(s,'unlock','新任务：'+TASKS[i].name);
  }
}
export function buyTask(s,i,budget=s.coins,max=1) {
  if(!Number.isInteger(i)||!s.tasks[i]?.unlocked)return 0;
  const q=TASKS[i],first=taskCost(s,i),n=affordableLevels(first,q.costGrowth,budget,Math.min(max,1000000-s.tasks[i].level));
  if(!n||!spend(s,seriesCost(first,q.costGrowth,n)))return 0;
  s.tasks[i].level+=n;s.lastAction=`升级「${q.name}」 +${n}`;return n;
}
export function buyTraining(s,budget=s.coins,max=1) {
  const first=trainingCost(s),n=affordableLevels(first,TRAIN_GROWTH,budget,Math.min(max,1000000-s.training));
  if(!n||!spend(s,seriesCost(first,TRAIN_GROWTH,n)))return 0;
  s.training+=n;s.lastAction=`全军训练 +${n}`;return n;
}
export function buyModel(s,id) {
  const m=ROSTER.models.find(m=>m.id===id);
  if(!m||s.models.includes(id)||s.maxStage<m.unlockStage||!spend(s,amount(m.cost)))return false;
  s.models.push(id);s.lastAction=`招募 ${m.name}`;record(s,'recruit',m.name+' 加入军团');return true;
}
export function distillGain(s) {
  if(s.runMaxStage<40)return amount(0);
  const l=Math.log10(s.runMaxStage/20)+(s.runMaxStage-40)*.014;
  return l>=MAX_GAME_EXPONENT?[...MAX_AMOUNT]:fromLog(l);
}
export function canDistill(s) { return s.time-s.runStart>=30000 && distillGain(s)[0]>0; }
export function distill(s) {
  if(!canDistill(s))return false;
  const gain=distillGain(s);s.weights=safeAdd(s.weights,gain);s.generation++;s.distillCount++;
  s.coins=amount(0);s.stage=1;s.hp=enemyHP(1);s.runMaxStage=0;s.training=0;s.runStart=s.time;
  s.tasks=s.tasks.map((q,i)=>({unlocked:q.unlocked,level:i===0?1:0,phase:0}));
  s.actionAt=s.time+500;s.lastPrestigeCheck=s.time;s.lastProbeStage=0;s.lastProbeIncome=0;
  record(s,'distill',`第 ${s.generation} 代上线，模型与任务解锁全部保留`);
  s.lastAction='蒸馏完成，免费初始任务已启动';return true;
}

function taskProduction(s,dt) {
  for(let i=0;i<TASKS.length;i++){
    const q=s.tasks[i];if(!q.level)continue;
    const time=q.phase+dt,cycles=Math.floor((time+1e-7)/TASKS[i].periodMs);
    q.phase=Math.max(0,time-cycles*TASKS[i].periodMs);
    if(cycles){const earned=safeScale(taskReward(s,i),cycles);s.coins=safeAdd(s.coins,earned);s.earned=safeAdd(s.earned,earned);s.completedTasks=safeAdd(s.completedTasks,amount(cycles));}
  }
}
function grantBossReward(s, stage, reward = bossReward(s, stage)) {
  if(!reward[0])return;
  s.coins=safeAdd(s.coins,reward);s.earned=safeAdd(s.earned,reward);
  const info=bossInfo(stage);
  record(s,'boss',`击破第 ${stage} 关 Boss「${info.name}」`);
}
function grantOverkillReward(s, dmg, capHP) {
  if(!dmg[0])return;
  const reward=safeMultiply(bossReward(s,MAX_STAGE),divide(dmg,capHP));
  if(!reward[0])return;
  s.coins=safeAdd(s.coins,reward);s.earned=safeAdd(s.earned,reward);
}
function advanceBattle(s,dt) {
  let dmg=safeScale(totalPower(s),dt/1000);if(!dmg[0])return;
  if(s.stage>=MAX_STAGE){
    s.stage=MAX_STAGE;
    const capHP=enemyHP(MAX_STAGE);
    if(s.runMaxStage===MAX_STAGE&&compare(s.hp,capHP)===0){
      grantOverkillReward(s,dmg,capHP);
      s.maxStage=MAX_STAGE;
      return;
    }
    if(compare(dmg,s.hp)<0){s.hp=subtract(s.hp,dmg);return;}
    dmg=subtract(dmg,s.hp);
    grantBossReward(s,MAX_STAGE);
    s.runMaxStage=MAX_STAGE;s.maxStage=MAX_STAGE;s.hp=capHP;
    grantOverkillReward(s,dmg,capHP);
    return;
  }
  if(compare(dmg,s.hp)<0){s.hp=subtract(s.hp,dmg);return;}
  dmg=subtract(dmg,s.hp);
  if(isBossStage(s.stage))grantBossReward(s,s.stage);
  s.stage++;
  // Align to the next 10-stage block boundary (10k + 1) when below MAX_STAGE.
  while(s.stage<MAX_STAGE&&s.stage%10!==1&&compare(dmg,enemyHP(s.stage))>=0){
    dmg=subtract(dmg,enemyHP(s.stage));
    if(isBossStage(s.stage))grantBossReward(s,s.stage);
    s.stage++;
  }
  // O(1) geometric jump across full 10-stage blocks when > 5000 blocks are clearable.
  if(s.stage<MAX_STAGE&&s.stage%10===1&&dmg[0]){
    const maxBlocksToCap=Math.floor((MAX_STAGE-s.stage)/10);
    const bHP=safeScale(baseEnemyHP(s.stage),BLOCK_FACTOR);
    const totalBlocks=maxBlocksToCap>5000?affordableLevels(bHP,CYCLE_GROWTH,dmg,maxBlocksToCap):0;
    if(totalBlocks>5000){
      const jumpBlocks=totalBlocks-5;
      dmg=subtract(dmg,safeSeriesCost(bHP,CYCLE_GROWTH,jumpBlocks));
      const incRew=safeScale(income(s),3),firstRew=safeScale(enemyHP(s.stage+9),0.25);
      let bossTotal;
      if(compare(firstRew,incRew)>=0){
        bossTotal=safeSeriesCost(firstRew,CYCLE_GROWTH,jumpBlocks);
      }else{
        let mSplit=Math.min(jumpBlocks,Math.max(0,Math.ceil((log(incRew)-log(firstRew))/Math.log10(CYCLE_GROWTH)-1e-12)));
        while(mSplit>0&&compare(fromLog(log(firstRew)+(mSplit-1)*Math.log10(CYCLE_GROWTH)),incRew)>=0)mSplit--;
        while(mSplit<jumpBlocks&&compare(fromLog(log(firstRew)+mSplit*Math.log10(CYCLE_GROWTH)),incRew)<0)mSplit++;
        const low=mSplit>0?safeScale(incRew,mSplit):amount(0);
        const high=mSplit<jumpBlocks?safeSeriesCost(fromLog(log(firstRew)+mSplit*Math.log10(CYCLE_GROWTH)),CYCLE_GROWTH,jumpBlocks-mSplit):amount(0);
        bossTotal=safeAdd(low,high);
      }
      grantBossReward(s,s.stage+jumpBlocks*10-1,bossTotal);
      s.stage+=jumpBlocks*10;
    }
  }
  while(s.stage<MAX_STAGE&&compare(dmg,enemyHP(s.stage))>=0){
    dmg=subtract(dmg,enemyHP(s.stage));
    if(isBossStage(s.stage))grantBossReward(s,s.stage);
    s.stage++;
  }
  if(s.stage>=MAX_STAGE){
    s.stage=MAX_STAGE;
    const capHP=enemyHP(MAX_STAGE);
    if(compare(dmg,capHP)>=0){
      dmg=subtract(dmg,capHP);
      grantBossReward(s,MAX_STAGE);
      s.runMaxStage=MAX_STAGE;s.maxStage=MAX_STAGE;s.hp=capHP;
      grantOverkillReward(s,dmg,capHP);
    }else{
      s.hp=subtract(capHP,dmg);
      if(!s.hp[0]){
        grantBossReward(s,MAX_STAGE);
        s.runMaxStage=MAX_STAGE;s.maxStage=MAX_STAGE;s.hp=capHP;
      }else{
        s.runMaxStage=Math.max(s.runMaxStage,MAX_STAGE-1);
        s.maxStage=Math.max(s.maxStage,s.runMaxStage);
      }
    }
    return;
  }
  s.hp=subtract(enemyHP(s.stage),dmg);
  let cappedKill=false;
  if(!s.hp[0]){
    if(isBossStage(s.stage))grantBossReward(s,s.stage);
    if(s.stage<MAX_STAGE){s.stage++;s.hp=enemyHP(s.stage);}
    else{cappedKill=true;s.hp=enemyHP(MAX_STAGE);}
  }
  const clearedStage=cappedKill?MAX_STAGE:s.stage-1;
  s.runMaxStage=Math.min(MAX_STAGE,Math.max(s.runMaxStage,clearedStage));
  s.maxStage=Math.min(MAX_STAGE,Math.max(s.maxStage,s.runMaxStage));
}
function eventBoundary(s) {
  if(s.event&&s.time>=s.event.until){s.event=null;s.actionAt=Math.min(s.actionAt,s.time);}
  if(s.time>=s.nextEventAt){
    const owned=new Set(ROSTER.models.filter(m=>s.models.includes(m.id)).map(m=>m.vendor));
    const pool=EVENTS.filter(e=>e.vendor==='all'||owned.has(e.vendor));const event=pool[Math.floor(random(s)*pool.length)];
    s.event={id:event.id,until:s.time+event.durationMs};
    if(!s.seenEvents.includes(event.id))s.seenEvents.push(event.id);
    s.nextEventAt=s.time+EVENT_GAP+Math.floor(random(s)*120000);
    record(s,'event',event.name);s.actionAt=Math.min(s.actionAt,s.time);
  }
}
function findEconomicUpgrade(s) {
  let index=-1,bestScore=Infinity;
  for(let i=0;i<TASKS.length;i++) {
    const t=s.tasks[i],q=TASKS[i],l=t.level;
    if(!t.unlocked||l>=1000000)continue;
    const rewardLog=l===0?Math.log10(q.baseReward):Math.log10(q.baseReward)+(l-1)*Math.log10(q.rewardGrowth)+Math.floor(l/25)*Math.log10(2)+Math.log10(q.rewardGrowth*((l+1)%25===0?2:1)-1);
    const score=Math.log10(q.baseCost)+l*Math.log10(q.costGrowth)-rewardLog+Math.log10(q.periodMs/1000);
    if(score<bestScore){index=i;bestScore=score;}
  }
  return index<0?null:{i:index,score:bestScore,cost:taskCost(s,index)};
}
function planAuto(s) {
  // Recruit before optional upgrades; short savings horizons prevent starvation.
  const next=ROSTER.models.filter(m=>!s.models.includes(m.id)&&s.maxStage>=m.unlockStage).sort((a,b)=>a.cost-b.cost)[0];
  if(next){
    if(compare(s.coins,amount(next.cost))>=0)buyModel(s,next.id);
    else if(ratio(subtract(amount(next.cost),s.coins),income(s))<45){s.lastAction='正在攒钱招募 '+next.name;return amount(next.cost);}
  }
  const inactive=TASKS.map((q,i)=>({q,i})).filter(({i})=>s.tasks[i].unlocked&&!s.tasks[i].level)[0];
  if(inactive){
    const c=taskCost(s,inactive.i);
    if(compare(s.coins,c)>=0)buyTask(s,inactive.i,s.coins,1);
    else if(ratio(subtract(c,s.coins),income(s))<35){s.lastAction='正在启动「'+inactive.q.name+'」';return c;}
  }
  // Keep some savings when an expensive model is in view. The rest still grows production.
  const budget=next?scale(s.coins,.65):[...s.coins];
  const eco=findEconomicUpgrade(s);
  const slow=ratio(s.hp,totalPower(s))>3;
  if(eco)buyTask(s,eco.i,scale(budget,slow?.6:.85),10000);
  if(slow)buyTraining(s,scale(s.coins,.65),10000);
  const econ=findEconomicUpgrade(s);
  const econTarget=econ?scale(econ.cost,1/((slow?.6:.85)*(next?.65:1))):fromLog(300);
  const trainTarget=scale(trainingCost(s),1/.65);
  return slow&&compare(trainTarget,econTarget)<0?trainTarget:econTarget;
}
function considerDistill(s,options) {
  if(options.probe||!s.autoDistill||s.time-s.lastPrestigeCheck<120000||s.time-s.runStart<180000||!canDistill(s))return;
  s.lastPrestigeCheck=s.time;
  const future={...s,weights:safeAdd(s.weights,distillGain(s))};
  if(ratio(weightMultiplier(future),weightMultiplier(s))<1.2||ratio(s.hp,totalPower(s))<12)return;
  const incomeLog=log(income(s));
  if(s.runMaxStage<s.lastProbeStage+5&&incomeLog<s.lastProbeIncome+.12)return;
  s.lastProbeStage=s.runMaxStage;s.lastProbeIncome=incomeLog;
  // Evaluate an actual bounded rollout, not an assertion that resetting must help.
  const shadow=structuredClone(s),oldStage=s.runMaxStage;
  if(!distill(shadow))return;
  shadow.autoDistill=false;shadow.auto=true;
  const horizon=Math.min(3600000,(s.time-s.runStart)*.5);
  const result=advance(shadow,shadow.time+horizon,{probe:true,maxEvents:4000});
  if(shadow.runMaxStage>=oldStage+3&&compare(totalPower(shadow),totalPower(s))>0)distill(s);
}
function act(s,options) {
  unlock(s);considerDistill(s,options);
  let target=amount(1);
  if(s.auto)target=planAuto(s);
  // The next investment is an economic event. Never simulate every frame/second.
  const wait=ratio(subtract(target,s.coins),income(s))*1000;
  s.actionAt=s.time+(s.auto?Math.max(1000,Math.min(120000,Math.ceil(wait/100)*100||1000)):30000);
}
/** Mutates a snapshot deterministically. Resume until done; each call has a work budget. */
export function advance(s,target,{maxEvents=10000,probe=false}={}) {
  if(!Number.isFinite(target)||target<s.time)throw new RangeError('Cannot reverse game time');
  let steps=0;
  while(s.time<target||s.actionAt<=s.time){
    if(steps>=maxEvents)return {done:false,steps};
    eventBoundary(s);
    if(s.actionAt<=s.time){act(s,{probe});steps++;}
    if(s.time>=target)break;
    if(steps>=maxEvents)return {done:false,steps};
    const end=Math.min(target,s.actionAt,s.nextEventAt,s.event?.until??Infinity);
    const dt=end-s.time;
    if(dt<=0)throw new Error('Scheduler failed to advance');
    taskProduction(s,dt);advanceBattle(s,dt);s.time=end;steps++;
  }
  return {done:true,steps};
}

export function validateState(s) {
  if(!s||s.version!==SAVE_VERSION)throw new Error('存档版本不受支持');
  for(const k of ['coins','weights','earned','hp','completedTasks'])if(!validGameAmount(s[k]))throw new Error('存档数值无效：'+k);
  if(!s.hp[0])throw new Error('存档数值无效：hp');
  for(const k of ['time','runStart','actionAt','nextEventAt','lastPrestigeCheck'])if(!Number.isFinite(s[k])||s[k]<0||s[k]>1e15)throw new Error('存档时间无效：'+k);
  for(const k of ['generation','stage','maxStage','runMaxStage','training','distillCount','rng'])if(!Number.isSafeInteger(s[k])||s[k]<0)throw new Error('存档计数无效：'+k);
  if(!Number.isSafeInteger(s.lastProbeStage)||s.lastProbeStage<0||!Number.isFinite(s.lastProbeIncome))throw new Error('蒸馏检查点无效');
  if(s.stage<1||s.generation<1||s.training>1000000||s.stage>MAX_STAGE||s.maxStage>MAX_STAGE||s.rng>4294967295)throw new Error('存档超出范围');
  if(s.actionAt<s.time||s.nextEventAt<s.time||s.runStart>s.time||s.lastPrestigeCheck>s.time||s.maxStage<s.runMaxStage||s.runMaxStage<s.stage-1)throw new Error('存档状态不一致');
  if(!Array.isArray(s.tasks)||s.tasks.length!==TASKS.length)throw new Error('任务清单不匹配');
  s.tasks.forEach((t,i)=>{if(!t||!Number.isInteger(t.level)||t.level<0||t.level>1000000||typeof t.unlocked!=='boolean'||!Number.isFinite(t.phase)||t.phase<0||t.phase>=TASKS[i].periodMs||(!t.unlocked&&t.level))throw new Error('任务状态无效');});
  if(!s.tasks[0].level||!s.tasks[0].unlocked)throw new Error('初始任务缺失');
  if(!Array.isArray(s.models)||s.models.length>ROSTER.models.length||new Set(s.models).size!==s.models.length||!s.models.includes(ROSTER.models[0].id)||s.models.some(id=>!ROSTER.models.some(m=>m.id===id)))throw new Error('军团清单无效');
  for(const k of ['auto','autoDistill','paused'])if(typeof s[k]!=='boolean')throw new Error('存档开关无效');
  if(s.event&&(!EVENTS.some(e=>e.id===s.event.id)||!Number.isFinite(s.event.until)||s.event.until<s.time||s.event.until>s.time+120000))throw new Error('事件状态无效');
  if(!Array.isArray(s.seenEvents)||s.seenEvents.length>EVENTS.length||new Set(s.seenEvents).size!==s.seenEvents.length||s.seenEvents.some(id=>typeof id!=='string'||!EVENTS.some(e=>e.id===id)))throw new Error('事件图鉴无效');
  if(!Array.isArray(s.logs)||s.logs.length>60||s.logs.some(l=>!l||typeof l.text!=='string'||l.text.length>200||typeof l.kind!=='string'||!Number.isFinite(l.at)||l.at<0||l.at>s.time)||typeof s.lastAction!=='string'||s.lastAction.length>200)throw new Error('日志状态无效');
  return s;
}
export function makeSave(s,wallTime) {
  validateState(s);if(!Number.isFinite(wallTime)||wallTime<0)throw new Error('Invalid wall time');
  return JSON.stringify({format:'token-war-save',version:SAVE_VERSION,gameVersion:GAME_VERSION,savedAt:wallTime,state:s});
}
function isLegacyBefore100(ver) {
  if(typeof ver!=='string'||!ver.trim())return true;
  const m=ver.trim().match(/^v?(\d+)/);
  return !m||Number(m[1])<1;
}
export function readSave(text) {
  if(typeof text!=='string'||text.length>200000)throw new Error('存档文件过大或无效');
  const o=JSON.parse(text);
  if(o.format!=='token-war-save'||o.version!==SAVE_VERSION||!Number.isFinite(o.savedAt)||o.savedAt<0)throw new Error('不是有效的 Token War 存档');
  // v0.5.0 changed the free starter from gpt35 to DeepSeek-V4.1-Flash.
  // Add the new starter to old rosters without touching any existing model.
  if(Array.isArray(o.state?.models)&&o.state.models.includes('gpt35')&&!o.state.models.includes(ROSTER.models[0].id))
    o.state.models.unshift(ROSTER.models[0].id);
  if(o.state&&typeof o.state==='object'&&o.state.seenEvents===undefined)
    o.state.seenEvents=o.state.event?.id?[o.state.event.id]:[];
  if(isLegacyBefore100(o.gameVersion)&&o.state&&Number.isInteger(o.state.stage)&&isBossStage(o.state.stage)&&validGameAmount(o.state.hp)&&o.state.hp[0]>0){
    const cap=enemyHP(o.state.stage),scaled=safeScale(o.state.hp,2.5);
    o.state.hp=compare(scaled,cap)>0?cap:scaled;
  }
  validateState(o.state);return o;
}
export function offlineElapsed(savedAt,now,paused=false) {
  if(!Number.isFinite(now)||!Number.isFinite(savedAt))return 0;
  return paused?0:Math.min(MAX_OFFLINE_MS,Math.max(0,now-savedAt));
}
