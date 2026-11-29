import {ROSTER,EVENTS,SKILLS} from './config.js';
import {amount,compare,ratio,format} from './amount.js';
import {
  vendorPowers,totalPower,income,currentEvent,playerTitle,
  activeSkills,isBossStage,bossInfo,unlockedMilestones,milestoneMultiplier,MILESTONES
} from './game.js';

const VENDOR_LABELS = {
  chatgpt: 'OpenAI',
  deepseek: 'DeepSeek',
  claude: 'Anthropic',
  gemini: 'Google',
  qwen: 'Qwen',
  doubao: 'Doubao',
  glm: 'Zhipu',
  grok: 'xAI',
  kimi: 'Moonshot',
  minimax: 'MiniMax'
};

function topModelForVendor(s, vendor) {
  const owned = new Set(s.models || []);
  return ROSTER.models
    .filter(m => m.vendor === vendor && owned.has(m.id))
    .sort((a, b) => (a.tier - b.tier) || (a.power - b.power) || (a.unlockStage - b.unlockStage))
    .at(-1)?.name || '';
}

function formatPercent(r, hasPower = r > 0) {
  if (hasPower && r < 0.001) return '<0.1%';
  return (r * 100).toFixed(1).replace(/\.0$/, '') + '%';
}

function formatMult(x) {
  return '×' + Number(x.toFixed(2));
}

function buildLineup(s) {
  const byVendor = vendorPowers(s);
  const total = totalPower(s);
  const ownedSet = new Set(s.models || []);
  const rows = [];
  for (const vendor of ROSTER.enabledVendors) {
    const models = ROSTER.models.filter(m => m.vendor === vendor && ownedSet.has(m.id));
    if (!models.length) continue;
    const pwr = byVendor[vendor] || amount(0);
    const shareRatio = total[0] ? Math.max(0, Math.min(1, ratio(pwr, total))) : 0;
    rows.push({
      vendor,
      vendorName: VENDOR_LABELS[vendor] || vendor,
      power: pwr,
      powerText: format(pwr),
      shareRatio,
      sharePercentText: formatPercent(shareRatio, pwr[0] > 0),
      modelCount: models.length,
      topModelName: topModelForVendor(s, vendor)
    });
  }
  rows.sort((a, b) => {
    const c = compare(b.power, a.power);
    if (c !== 0) return c;
    return ROSTER.enabledVendors.indexOf(a.vendor) - ROSTER.enabledVendors.indexOf(b.vendor);
  });
  return rows;
}

function resolveStamp(s, lineup, mvp, vendorsOwned) {
  if (s.maxStage < 20 && s.generation <= 1) {
    return {
      id: 'rookie-slacker',
      title: '刚装插件就开始摸鱼',
      subtitle: '主会话 Agent 还没跑完第一轮，侧栏印钞机已经先转起来了。'
    };
  }
  if ((s.models?.length || 0) >= ROSTER.models.length) {
    return {
      id: 'hex-warlord',
      title: '六边形算力军阀',
      subtitle: '十家厂商 60 个型号全员到齐，今天也是赛博包工头满编的一天。'
    };
  }
  if (s.generation >= 6) {
    return {
      id: 'veteran-miner',
      title: '电子包浆老矿工',
      subtitle: `已经历 ${s.generation - 1} 次蒸馏重开，权重滚得比技术债还厚实。`
    };
  }
  if (vendorsOwned >= 2 && mvp && mvp.shareRatio >= 0.65) {
    return {
      id: 'pure-blood',
      title: `${mvp.vendorName} 纯血护城河验证员`,
      subtitle: `一家独大吃下 ${mvp.sharePercentText} 算力，其余厂商工位围观。`
    };
  }
  if (lineup.length >= 2) {
    const pair = new Set([lineup[0].vendor, lineup[1].vendor]);
    if (pair.has('claude') && pair.has('deepseek')) {
      return {
        id: 'dual-claude-deepseek',
        title: '高配思考·低配搬砖精算师',
        subtitle: 'Claude 负责架构与道德说教，DeepSeek 负责通宵批量写代码。'
      };
    }
    if (pair.has('chatgpt') && pair.has('claude')) {
      return {
        id: 'dual-openai-claude',
        title: '美系双旗舰钞能力包工头',
        subtitle: '两边订阅卡一起刷，额度烧得比推关进度还让人清醒。'
      };
    }
    if (pair.has('qwen') && pair.has('deepseek')) {
      return {
        id: 'dual-qwen-deepseek',
        title: '开源权重本土双修党',
        subtitle: '凌晨三点蹲开源权重，本地显卡风扇转成直升机也要把活干完。'
      };
    }
    if (pair.has('gemini') && pair.has('claude')) {
      return {
        id: 'dual-gemini-claude',
        title: '百万上下文精读缝合怪',
        subtitle: '先用大窗口吞完整仓库，再拉着写长文补丁，主打一个全都要。'
      };
    }
  }
  if (vendorsOwned >= ROSTER.enabledVendors.length && mvp && mvp.shareRatio < 0.25) {
    return {
      id: 'water-balancer',
      title: '赛博端水大师·哪家限流切哪家',
      subtitle: '十家厂商雨露均沾，429 报错弹出来之前备胎已经无缝接管。'
    };
  }
  return {
    id: 'sidebar-foreman',
    title: '侧边栏摸鱼总包工头',
    subtitle: '看着 Agent 跑任务的间隙，把模型军团安排得明明白白。'
  };
}

function buildQuotes(s, { boss, isBoss, title, mvp, slacker, stamp, counts, totalPowerText, incomeText }) {
  const ev = currentEvent(s);
  const lastEventId = s.seenEvents?.length ? s.seenEvents[s.seenEvents.length - 1] : null;
  const lastEvent = ev || (lastEventId ? EVENTS.find(e => e.id === lastEventId) : null);
  const nextBossStage = isBoss ? s.stage : Math.ceil(s.stage / 10) * 10;
  const nextBoss = isBoss ? boss : bossInfo(nextBossStage);
  const activeTasks = (s.tasks || []).filter(t => t.level > 0).length;

  const lines = [];
  if (isBoss && boss) {
    lines.push(`正在第 ${s.stage} 关死磕 Boss「${boss.name}」——对方放狠话：「${boss.taunt}」`);
  } else if (nextBoss) {
    lines.push(`当前稳推第 ${s.stage} 关，前方第 ${nextBossStage} 关 Boss「${nextBoss.name}」已在热身：「${nextBoss.taunt}」`);
  }

  if (ev) {
    lines.push(`刚撞上「${ev.name}」，${ev.desc}`);
  } else if (lastEvent) {
    lines.push(`最近吃瓜目击「${lastEvent.name}」：${lastEvent.bubble || lastEvent.desc}`);
  } else {
    lines.push(`今天服务器异常安静，十家厂商暂时没整活，全军都在老实敲键盘。`);
  }

  if (mvp && slacker) {
    lines.push(`本局销冠 ${mvp.vendorName}（${mvp.topModelName}）扛走 ${mvp.sharePercentText} 输出；${slacker.vendorName} 仅贡献 ${slacker.sharePercentText}，建议查查工位监控。`);
  } else if (mvp) {
    lines.push(`🌱 全村独苗 ${mvp.vendorName}（${mvp.topModelName}）单枪匹马扛起 100% 算力，连个凑羁绊的搭子都没有。`);
  } else {
    lines.push(`军团目前还没开张，先从任务工厂印第一桶 Token 再说。`);
  }

  lines.push(`主会话 Agent 还在思考人生，我这边已悄悄传到第 ${s.generation} 代、最高打穿第 ${s.maxStage} 关（累计蒸馏 ${s.distillCount} 次）。`);
  lines.push(`赛博假账单结算：累计印出 ${format(s.earned)} Token，当前秒产 +${incomeText}/s、军团总算力 ${totalPowerText}——幸好不用掏真美元。`);
  lines.push(`挂着「${title.name}」头衔巡视流水线：${activeTasks}/20 项任务昼夜不停，已激活 ${counts.bondsActive} 组羁绊与 ${counts.combosActive} 组连携。`);
  lines.push(`今日成分盖章【${stamp.title}】：${stamp.subtitle}`);
  lines.push(`图鉴进度 ${counts.eventsSeen}/${counts.eventsTotal}、毕业里程碑 ${counts.milestonesUnlocked}/${counts.milestonesTotal}，等代码跑完测试刚好再来收一轮菜。`);

  return lines;
}

/** Build a pure, immutable share-report view model from game state. */
export function buildShareReport(s, { roll = 0, preferredTitleId = null } = {}) {
  const isBoss = isBossStage(s.stage);
  const boss = bossInfo(s.stage);
  const title = playerTitle(s, preferredTitleId);
  const skills = activeSkills(s);
  const milestones = unlockedMilestones(s);
  const lineup = buildLineup(s);
  const mvp = lineup.length > 0 ? lineup[0] : null;
  const slacker = lineup.length >= 2 ? lineup[lineup.length - 1] : null;
  const vendorsOwned = lineup.length;
  const totalPowerText = format(totalPower(s));
  const incomeText = format(income(s));
  const counts = {
    modelsOwned: s.models?.length || 0,
    modelsTotal: ROSTER.models.length,
    vendorsOwned,
    vendorsTotal: ROSTER.enabledVendors.length,
    combosActive: skills.combos.length,
    combosTotal: SKILLS.combos.length,
    bondsActive: skills.bonds.length,
    bondsTotal: SKILLS.bonds.length,
    eventsSeen: s.seenEvents?.length || 0,
    eventsTotal: EVENTS.length,
    milestonesUnlocked: milestones.length,
    milestonesTotal: MILESTONES.length
  };
  const stamp = resolveStamp(s, lineup, mvp, vendorsOwned);
  const quotes = buildQuotes(s, {
    boss,
    isBoss,
    title,
    mvp,
    slacker,
    stamp,
    counts,
    totalPowerText,
    incomeText
  });
  const step = Number.isFinite(roll) ? Math.trunc(roll) : 0;
  const quote = quotes[((step % quotes.length) + quotes.length) % quotes.length];

  return {
    generation: s.generation,
    generationText: 'GEN ' + String(s.generation).padStart(3, '0'),
    distillCount: Math.max(0, s.generation - 1),
    stage: s.stage,
    maxStage: s.maxStage,
    isBoss,
    boss,
    title,
    totalPowerText,
    incomeText,
    milestoneBonusText: formatMult(milestoneMultiplier(s)),
    counts,
    mvp,
    slacker,
    lineup,
    stamp,
    quotes,
    quote
  };
}
