import {amount,format,ratio,compare,scale} from './amount.js';
import {TASKS,ROSTER,EVENTS,CHATTER,CATALOG,SKILLS} from './config.js';
import {createGame,advance,enemyHP,totalPower,vendorPowers,income,taskCost,taskReward,trainingCost,buyTask,buyModel,buyTraining,weightMultiplier,distillGain,canDistill,distill,currentEvent,eventVendorMultiplier,playerTitle,unlockedTitles,TITLE_COUNT,activeSkills,bossInfo,MILESTONES,unlockedMilestones,milestoneMultiplier,makeSave,readSave,offlineElapsed,GAME_VERSION} from './game.js';
import {selectFrame,drawFrame} from './animation.js';
import {VENDOR_LOGOS} from './logos.js';
import {resolveClip} from './playback.js';
import {buildShareReport} from './report.js';
import {renderShareCard} from './share-card.js';
import {createStore,SAVE_KEY,LOCK_KEY,SIGNAL_KEY,PREFS_KEY} from './storage.js';

const STAGE_TARGETS=[
  'TODO.md','FIXME_别删.ts','祖传代码_谁动背锅.js','429_RateLimit.log','需求_最终版_改8.docx','临时方案_2024.py','上下文溢出.err','把按钮左移2px.issue',
  '画13个鸡蛋_实测14个.png','雷霆大思考_3h_路径错.log','露豆脚_忘删末尾提示.md','Vibe债_重写整个模块.diff','429_难道要手写代码.err','输入法弹出三个AI.ui','又被截图了_注意保密.png','细说梁子小号.chat','首先我不是串子.txt','打游戏被拍_气晕.jpg'
];
const GH_REPO_URL='https://github.com/JJJACKsong/dsh-plugin-token-war';
const GH_MEME_ISSUE_URL='https://github.com/JJJACKsong/dsh-plugin-token-war/issues/new?template=meme-event.yml';
const VENDOR_LABELS={chatgpt:'OpenAI',deepseek:'DeepSeek',claude:'Anthropic',gemini:'Google',qwen:'Qwen',doubao:'Doubao',glm:'Zhipu',grok:'xAI',kimi:'Moonshot',minimax:'MiniMax'};
const VENDOR_SHORT={deepseek:'DS',chatgpt:'OA',claude:'CL',gemini:'GE',qwen:'QW',doubao:'DB',glm:'GL',grok:'GK',kimi:'KM',minimax:'MM'};
const VENDOR_COLORS={chatgpt:'#cfbbe9',deepseek:'#6ec5ff',claude:'#e3a06a',gemini:'#bc9df8',qwen:'#8fabed',doubao:'#f2a7c3',glm:'#79d8c4',grok:'#d6d2c4',kimi:'#e9c17a',minimax:'#ff8a7a'};
const VENDOR_TEXT={chatgpt:'#E2C8FF',deepseek:'#7FD3FF',claude:'#FFB57C',gemini:'#D6B8FF',qwen:'#A9BEFF',doubao:'#FFC6DD',glm:'#A5F0DF',grok:'#F1EDE2',kimi:'#FFD9A0',minimax:'#FFB0A4'};
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const timeLabel=ms=>ms>=86400000?(ms/86400000).toFixed(1)+' 天':ms>=3600000?(ms/3600000).toFixed(1)+' 小时':ms>=60000?Math.floor(ms/60000)+' 分钟':Math.floor(ms/1000)+' 秒';
const clockLabel=ms=>{const m=Math.floor(ms/60000),sec=Math.floor(ms%60000/1000);if(m>=1440)return (m/1440).toFixed(1)+'d';if(m>=1000)return Math.round(m/60)+'h';return String(m).padStart(2,'0')+':'+String(sec).padStart(2,'0');};
const COMPACT_SUFFIXES=['','K','M','B','T','Qa','Qi'];
/** 行内专用压缩格式：尾数 ≤4 字符 + 单位（如 388Qa / 1.24Qa），仅影响显示。 */
const compact=value=>{
  if(!value||!value[0])return '0';
  const [m,e]=value;
  if(e<3){const n=m*10**e;return n<10?(+n.toFixed(2)).toString():n<1000?(+n.toFixed(1)).toString():String(Math.round(n));}
  const group=Math.floor(e/3),unit=COMPACT_SUFFIXES[group];
  if(!unit)return m.toFixed(1)+'e'+e;
  const mm=m*10**(e%3);
  const body=mm<10?(+mm.toFixed(2)).toString():mm<100?(+mm.toFixed(1)).toString():String(Math.round(mm));
  return body+unit;
};
/** 军团行按厂商分组展示（同厂商相邻），行内不再重复厂商标题。 */
const ARMY_MODELS=[...ROSTER.models].sort((a,b)=>ROSTER.enabledVendors.indexOf(a.vendor)-ROSTER.enabledVendors.indexOf(b.vendor)||a.unlockStage-b.unlockStage);
const TASK_ROW_H=36,ARMY_ROW_H=34,LOG_PAGE_SIZE=12;
const HELP_PAGES=[
  '<p><b>这是什么。</b>Token War 是等待 Agent 时打发时间的小游戏：任务自动循环产出 Token，自动投资任务、招募模型、训练军团并推关。默认全自动，不需要持续操作；点数几下的手动介入也随时可以。</p><p><b>为什么收益和画面无关。</b>Token、关卡、事件与蒸馏只由存档状态和经过的时间决定，画面帧率只影响绘制。切走面板或把页面放到后台后，本插件会停止绘制与经济定时器；回来时按同一套规则补算离开期间的成长（一次最多结算 30 天）。</p>',
  '<p><b>暂停与结算。</b>「暂停」暂停的是游戏时间，不是画面：暂停期间不产出也不推关。暂停状态会存档，刷新或切回面板后保持。</p><p><b>蒸馏。</b>蒸馏重置本代 Token、任务等级、关卡与本代训练，永久保留已招募模型、任务解锁、累计权重和世代编号，下一代从更强起点开始。自动蒸馏会先用有界试算确认收益再决定重启；手动蒸馏需要二次确认。</p>',
  '<p><b>存档。</b>进度只写本机 localStorage，每 10 秒、隐藏页面和关键操作时保存；多窗口时只有一个窗口可写，其他窗口只读，关闭写者后自动接管。切换入口（独立 HTML / DSH 面板）时用「导出存档 / 导入存档」转移进度。</p><p><b>隐私。</b>纯本地运行：不读取会话或工作区，不调用模型或付费 API，不发送网络请求，也不设置遥测。</p>',
  '<p><b>羁绊、连携与图鉴。</b>同厂商同系列模型凑齐 2 个以上激活「羁绊」，跨厂商凑齐特定组合激活「连携」；可在底部的「羁绊」「连携」标签查看已激活加成与未解锁提示，在右上角「存档/设置 → 图鉴」查阅已目击和未目击的厂商事件。</p><p><b>头衔、战报与战场互动。</b>在「蒸馏与传承」点击当前头衔标签可切换已解锁的成就头衔；点击顶部「📸 战报」可生成高清 PNG 战报梗图卡；点击战场角色可触发吐槽气泡。</p>',
  `<p><b>社区共创与开源仓库。</b>Token War 为纯本地免费开源的社区戏仿整活插件，非商业作品、与各厂商无官方关联。集齐 5 项「毕业里程碑」（十厂会师、满编 60 模型、图鉴 35/70、累计 5 次蒸馏）可解锁对应永久算力倍率与荣耀头衔。</p><p><b>投喂新梗与致谢。</b>欢迎在 <a href="${GH_REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub 仓库</a> Star 或通过 <a href="${GH_MEME_ISSUE_URL}" target="_blank" rel="noopener noreferrer">新梗投稿模板</a> 提交 AI 圈趣闻；被采纳的事件会在图鉴卡片与要闻中永久署名 <b>@你的ID</b>。感谢所有社区梗源与测试贡献者。</p>`
];

/** One mount owns all game work; dispose/visibility fully stop scheduling. No remote calls. */
export function mountGame(root,{assetData={},hostNotice=null}={}) {
  root.classList.add('tw-app');
  const doc=root.ownerDocument,win=doc.defaultView;
  let local;try{local=win.localStorage;}catch{local={getItem(){throw Error('unavailable');},setItem(){throw Error('unavailable');}};}
  const store=createStore(local),owner=win.crypto?.randomUUID?.()||String(Math.random());
  const loadPrefs=()=>{
    try{
      const raw=store.get(PREFS_KEY);
      if(!raw)return {titleId:null,buyMult:1};
      const p=JSON.parse(raw);
      return {titleId:typeof p?.titleId==='string'?p.titleId:null,buyMult:(p?.buyMult===10||p?.buyMult==='max')?p.buyMult:1};
    }catch{return {titleId:null,buyMult:1};}
  };
  const prefs=loadPrefs();
  const savePrefs=()=>{try{store.put(PREFS_KEY,JSON.stringify(prefs));}catch{}};
  let s=createGame(),wall=Date.now(),held=false,disposed=false,acquiring=false,releaseWeb=null;
  let visible=true,intersecting=true,catching=false,epoch=0,tabW='distill',sideTab='distill',lastRenderedStage=1;
  let taskPage=0,taskRows=6,armyPage=0,armyRows=5;
  let drawerOpen=false,drawerTab='save',logPage=0,helpPage=0,eventPage=0,lastLogKey='',lastBondsKey=null,lastCombosKey=null,lastEventCodexKey=null,lastMilestoneKey=null;
  let shareOpen=false,shareRoll=0;
  let chatter=null,nextChatterAt=performance.now()+9000;
  const lastChatterIdx={};
  const lastDrawnChars=[];
  const pickChatter=v=>{
    const quotes=CHATTER?.[v];
    if(!quotes?.length)return '';
    let idx=Math.floor(Math.random()*quotes.length);
    if(quotes.length>1&&idx===lastChatterIdx[v])idx=(idx+1+Math.floor(Math.random()*(quotes.length-1)))%quotes.length;
    lastChatterIdx[v]=idx;
    return quotes[idx];
  };
  let noticeMessage='',dismissedSession='';
  let layout={w:0,h:0,size:'wide',tall:true,battleH:0};
  let cssW=0,cssH=0,dprCur=1;
  let drawTimer=0,raf=0,logicTimer=0,catchTimer=0,lastSave=0,frameCounter=0,logicCounter=0,drawMs=0,drawMax=0;
  let animationTime=0,lastDrawAt=0,lastLease=0;
  let fps=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches?6:12;
  const images=new Map(),loadPromises=new Map(),logoImages=new Map(),logoPromises=new Map();
  let requestConfirm=null,pendingImport=null,storageWarning='';
  const renderStats={drawCount:0,logicCount:0,active:false,owner:false,catching:false,loadedAtlases:0,meanDrawMs:0,maxDrawMs:0};
  const taskRowsHtml=TASKS.map((q,i)=>`<div class="tw-task-row" data-task="${i}" data-testid="task-row" hidden><span class="tw-task-num">${String(i+1).padStart(2,'0')}</span><span class="tw-task-name" data-field="name" title="${esc(q.name)}">${esc(q.name)}</span><span class="tw-task-lv" data-field="level">待启动</span><span class="tw-task-bar" title="本周期进度"><i data-field="progress"></i></span><span class="tw-task-reward"><b data-field="reward">0</b><small>/${q.periodMs/1000}s</small></span><button class="tw-up" data-upgrade="${i}" title="升级"><span data-field="verb">启动</span><span data-field="cost">0</span></button></div>`).join('');
  const armyRowsHtml=ARMY_MODELS.map(m=>`<div class="tw-army-row" data-model="${m.id}" data-testid="army-row" hidden><span class="tw-vendor-badge" style="--vc:${VENDOR_COLORS[m.vendor]}">${m.vendor.slice(0,2).toUpperCase()}</span><span class="tw-army-name">${esc(m.name)}<small>${esc(m.tag)}</small></span><span class="tw-army-power" title="基础算力">${format(amount(m.power))}</span><button class="tw-army-btn" data-recruit="${m.id}">…</button></div>`).join('');
  const vendorJumpHtml=ROSTER.enabledVendors.map(v=>`<button type="button" data-army-vendor="${v}" style="--vc:${VENDOR_COLORS[v]}" title="${esc(VENDOR_LABELS[v]||v)}">${VENDOR_SHORT[v]||v.slice(0,2).toUpperCase()}</button>`).join('');
  root.dataset.size='wide';root.dataset.h='tall';
  root.innerHTML=`
    <header class="tw-statusbar" data-testid="status-bar">
      <div class="tw-metric tw-metric-coins"><span class="tw-metric-label">TOKEN 储备</span><strong class="tw-metric-value" data-value="coins" data-testid="token-balance">0</strong></div>
      <div class="tw-metric tw-metric-sm tw-income"><span class="tw-metric-label">收益 / 秒</span><strong class="tw-metric-value" data-value="income" data-testid="income-rate">0</strong></div>
      <div class="tw-metric tw-metric-sm tw-metric-stage"><span class="tw-metric-label">关卡</span><strong class="tw-metric-value" data-value="stage" data-testid="stage-value">1</strong><span class="tw-stage-track" title="当前关卡进度"><i data-field="stageProgress"></i></span></div>
      <div class="tw-status-actions">
        <span class="tw-run" data-role="status" data-state="running"><i class="tw-dot"></i><span data-role="statusText">自动运行</span></span>
        <button class="tw-btn-share" data-testid="share-report-btn" data-action="share-report" title="生成本代战报梗图卡">📸 战报</button>
        <button data-testid="run-toggle" data-action="pause" title="暂停 / 继续游戏时间">暂停</button>
        <button class="tw-btn-log" data-action="drawer" data-drawer="log" title="运行记录">记录</button>
        <button data-action="drawer" data-drawer="save" title="存档、设置与帮助">存档/设置</button>
      </div>
    </header>
    <div class="tw-notice-rail" data-testid="notice-rail">
      <div class="tw-rail-item" data-kind="agent" data-role="session" data-testid="agent-notice" hidden><span class="tw-rail-icon">●</span><span class="tw-rail-text" data-role="sessionText"></span><button class="tw-rail-btn primary" data-testid="agent-notice-open" data-action="session">返回会话</button><button class="tw-rail-x" data-action="dismiss-session" title="关闭提醒" aria-label="关闭提醒">×</button></div>
      <div class="tw-rail-item" data-kind="notice" data-role="notice" hidden><span class="tw-rail-icon">▲</span><span class="tw-rail-text" data-role="noticeText"></span><button class="tw-rail-btn" data-action="dismiss">知道了</button></div>
      <div class="tw-rail-item" data-kind="event" data-testid="event-label" data-role="eventLine"><span class="tw-rail-icon">◆</span><span class="tw-rail-text" data-role="eventText">自动运行中 · 暂无厂商事件</span></div>
    </div>
    <div class="tw-battlefield" data-testid="battlefield"><div class="tw-newsbar" data-testid="news-bar"><span class="tw-news-tag">要闻：</span><span class="tw-news-text" data-role="newsText">暂无厂商事件 · 军团正在自动推进</span></div><canvas class="tw-canvas" width="1024" height="300" aria-label="模型军团自动战斗画面"></canvas></div>
    <div class="tw-workspace" data-testid="workspace">
      <section class="tw-panel tw-tasks" data-testid="tasks-panel" data-role="tasksPanel">
        <div class="tw-panel-head"><span class="tw-panel-title">任务生产</span><span class="tw-panel-summary" data-testid="tasks-summary" data-value="tasksSummary">运行 1/${TASKS.length} · +0/s</span><button type="button" class="small tw-mult-btn" data-action="buy-mult" data-testid="buy-mult" title="切换手动升级/训练单次购买档位">×1</button><label class="tw-toggle"><input type="checkbox" data-control="auto" data-testid="auto-toggle" checked>自动经营</label></div>
        <div class="tw-task-list" data-role="taskList">${taskRowsHtml}</div>
        <div class="tw-task-foot"><span class="tw-next" data-role="nextTask">下一项：…</span><div class="tw-pager"><button data-task-page="prev" data-testid="task-page-prev" title="上一页">‹</button><span class="tw-page-info" data-testid="task-page-info" data-value="taskPageInfo">1 / 1</span><button data-task-page="next" data-testid="task-page-next" title="下一页">›</button></div></div>
      </section>
      <div class="tw-side-col" data-role="sideCol">
        <div class="tw-side-body" data-role="sideBody">
        <section class="tw-panel tw-army" data-testid="army-panel" data-role="armyPanel" data-open="true">
          <div class="tw-panel-head"><span class="tw-panel-title">模型军团</span><span class="tw-panel-summary" data-testid="army-summary" data-value="armySummary">已招募 1/${ROSTER.models.length} · 算力 5</span></div>
          <div class="tw-panel-body" data-role="armyBody">
            <div class="tw-army-bar"><span data-value="armyTraining">本代训练 Lv.0</span><button class="small" data-action="train" data-testid="train-button" title="用 Token 提升全军训练等级">全军训练</button></div>
            <div class="tw-army-list" data-role="armyList"><img class="tw-army-logo" data-role="armyLogo" alt="" aria-hidden="true"><div class="tw-army-group" data-role="armyGroup" hidden><b data-role="armyGroupName"></b><span data-role="armyGroupMeta"></span></div>${armyRowsHtml}</div>
            <div class="tw-task-foot"><div class="tw-vendor-jump" data-role="vendorJump" aria-label="厂商快捷跳转">${vendorJumpHtml}</div><div class="tw-pager"><button data-army-page="prev" data-testid="army-page-prev" title="上一页">‹</button><span class="tw-page-info" data-testid="army-page-info" data-value="armyPageInfo">1 / 1</span><button data-army-page="next" data-testid="army-page-next" title="下一页">›</button></div></div>
          </div>
        </section>
        <section class="tw-panel tw-distill" data-testid="distill-panel" data-role="distillPanel">
          <div class="tw-panel-head"><span class="tw-panel-title">蒸馏与传承</span><span class="tw-panel-summary" data-testid="distill-summary" data-value="distillSummary">第 1 代 · 自动开</span></div>
          <div class="tw-panel-body tw-distill-body" data-role="distillBody">
            <div class="tw-gen-line"><span class="tw-gen" data-value="gen">GEN 001</span><span class="tw-chip" data-value="multiplier">×1</span><button type="button" class="tw-chip tw-rank" data-value="rank" data-role="rankChip" data-action="cycle-title">Prompt 实习生</button></div>
            <div class="tw-kv-row"><div class="tw-kv-cell"><span>累计权重</span><b data-value="weights">0</b></div><div class="tw-kv-cell"><span>本次可获</span><b data-value="gain">+0</b></div><div class="tw-kv-cell"><span>本代训练</span><b data-value="training">Lv.0</b></div></div>
            <div class="tw-kv-row"><div class="tw-kv-cell"><span>本代最高</span><b data-value="runMaxStage">0</b></div><div class="tw-kv-cell"><span>已蒸馏</span><b data-value="distillCount">0 次</b></div><div class="tw-kv-cell"><span>累计产出</span><b data-value="earned">0</b></div></div>
            <div class="tw-milestones" data-role="milestoneList"></div>
            <p class="tw-hint" data-value="distillHint">第 40 关起开放 · 本代至少运行 30 秒</p>
            <p class="tw-hint tw-distill-desc">蒸馏重置本代 Token、任务等级、关卡与本代训练；永久保留已招募模型、任务解锁、累计权重与世代编号。</p>
            <div class="tw-distill-actions"><label class="tw-toggle"><input type="checkbox" data-control="distill" data-testid="distill-auto-toggle" checked>自动蒸馏</label><button data-action="share-report" data-testid="distill-share-btn" title="打开战报梗图卡预览">📸 生成本代战报卡</button><button class="primary" data-action="distill" title="重置本代经济，保留模型与任务解锁">蒸馏到下一代</button></div>
            <div class="tw-distill-note">
              <div class="tw-side-line"><span class="tw-side-key">本代</span><span class="tw-side-text" data-value="runDuration">—</span><span class="tw-side-meta" data-value="nextEventHint">—</span></div>
              <div class="tw-side-line"><span class="tw-side-key">最近</span><span class="tw-side-text" data-value="lastLog">—</span></div>
            </div>
          </div>
        </section>
        <section class="tw-panel tw-bonds" data-testid="bonds-panel" data-role="bondsPanel">
          <div class="tw-panel-head"><span class="tw-panel-title">羁绊</span><span class="tw-panel-summary" data-role="bondsSummary">0 组</span></div>
          <div class="tw-skills-list" data-role="bondsList"></div>
        </section>
        <section class="tw-panel tw-combos" data-testid="combos-panel" data-role="combosPanel">
          <div class="tw-panel-head"><span class="tw-panel-title">连携</span><span class="tw-panel-summary" data-role="combosSummary">0 组</span></div>
          <div class="tw-skills-list" data-role="combosList"></div>
        </section>
        </div>
        <nav class="tw-side-tabs" data-role="sideTabs" aria-label="侧栏切换"><button data-stab="distill">蒸馏</button><button data-stab="army">模型</button><button data-stab="bonds">羁绊</button><button data-stab="combos">连携</button></nav>
      </div>
      <nav class="tw-mobile-tabs" data-role="mobileTabs" aria-label="游戏区域切换"><button data-mtab="tasks">任务</button><button data-mtab="distill">蒸馏</button><button data-mtab="army">模型</button><button data-mtab="bonds">羁绊</button><button data-mtab="combos">连携</button></nav>
    </div>
    <footer class="tw-footer"><span>v${GAME_VERSION}</span></footer>
    <div class="tw-drawer-backdrop" data-role="drawerBackdrop" hidden>
      <div class="tw-drawer" data-testid="drawer" role="dialog" aria-modal="true" aria-label="存档、设置、帮助与记录">
        <div class="tw-drawer-head">
          <nav class="tw-drawer-tabs" data-role="drawerTabs"><button data-drawer-tab="save" data-testid="tab-save">存档</button><button data-drawer-tab="settings" data-testid="tab-settings">设置</button><button data-drawer-tab="help" data-testid="tab-help">帮助</button><button data-drawer-tab="log" data-testid="tab-log">记录</button><button data-drawer-tab="events" data-testid="tab-events">图鉴</button></nav>
          <button class="small" data-testid="drawer-close" data-action="close-drawer" title="关闭 (Esc)" aria-label="关闭">×</button>
        </div>
        <div class="tw-drawer-body">
          <div class="tw-drawer-pane" data-drawer-pane="save">
            <div class="tw-kv"><span>存档状态</span><b data-value="saveStatus">自动保存</b></div>
            <p class="tw-minihelp" data-value="saveHint">自动保存到本机浏览器；切换入口请用导出 / 导入。</p>
            <div class="tw-drawer-actions"><button class="primary" data-testid="save-export" data-action="save">导出存档</button><button data-testid="save-import" data-action="import">导入存档</button></div>
            <div class="tw-divider"></div>
            <div class="tw-kv"><span>游戏版本</span><b>v${GAME_VERSION}</b></div>
            <p class="tw-minihelp">重置只影响 Token War 本机进度，不影响 DSH 或任何工作文件；当前进度会保留在自动备份中。</p>
            <div class="tw-drawer-actions"><button class="danger" data-testid="reset-save" data-action="reset">重置本机存档</button><button data-action="takeover" data-role="takeover" hidden>接管运行权</button></div>
          </div>
          <div class="tw-drawer-pane" data-drawer-pane="settings" hidden>
            <label class="tw-toggle"><input type="checkbox" data-control="auto2" checked>自动经营（任务与军团自动投资）</label>
            <label class="tw-toggle"><input type="checkbox" data-control="distill2" checked>自动蒸馏（先有界试算，再决定重启）</label>
            <div class="tw-kv"><span>动画帧率</span><b><button class="small" data-testid="quality-toggle" data-action="quality">12 FPS · 节能</button></b></div>
            <p class="tw-minihelp">帧率只影响画面，不影响收益。系统开启「减少动效」时默认 6 FPS；隐藏面板会完全停止绘制与调度。</p>
            <p class="tw-minihelp">全部设置只保存在本机，不发送网络请求。</p>
          </div>
          <div class="tw-drawer-pane" data-drawer-pane="help" hidden>
            <div class="tw-help-text" data-role="helpText"></div>
            <div class="tw-pager tw-pager-right"><button data-help-page="prev" title="上一页">‹</button><span class="tw-page-info" data-value="helpPageInfo">1 / 5</span><button data-help-page="next" title="下一页">›</button></div>
          </div>
          <div class="tw-drawer-pane" data-drawer-pane="log" hidden>
            <div class="tw-log-list" data-role="logList"></div>
            <div class="tw-pager tw-pager-right"><button data-log-page="prev" title="上一页">‹</button><span class="tw-page-info" data-value="logPageInfo">1 / 1</span><button data-log-page="next" title="下一页">›</button></div>
          </div>
          <div class="tw-drawer-pane" data-drawer-pane="events" hidden>
            <div class="tw-contrib-banner"><span>欢迎提交 AI 圈新梗，采纳后图鉴卡片永久署名 @你的ID</span><a class="tw-contrib-btn" href="${GH_MEME_ISSUE_URL}" target="_blank" rel="noopener noreferrer">💡 去 GitHub 投喂新梗</a></div>
            <div class="tw-codex-head"><span>厂商事件图鉴</span><b data-value="eventCodexCount">已目击 0 / ${EVENTS.length} 个事件</b></div>
            <div class="tw-event-list" data-role="eventList"></div>
            <div class="tw-pager tw-pager-right"><button data-event-page="prev" title="上一页">‹</button><span class="tw-page-info" data-value="eventPageInfo">1 / 1</span><button data-event-page="next" title="下一页">›</button></div>
          </div>
        </div>
      </div>
    </div>
    <div class="tw-modal tw-share-modal" data-role="shareModal" data-testid="share-modal" role="dialog" aria-modal="true" aria-labelledby="tw-share-title" hidden>
      <div class="tw-modal-box tw-share-box">
        <div class="tw-share-head">
          <div><div class="tw-note-title">SHARE REPORT · @2X PNG</div><h3 id="tw-share-title">军团战报梗图卡</h3></div>
          <button class="small" data-action="close-share" data-testid="share-close" title="关闭 (Esc)" aria-label="关闭">×</button>
        </div>
        <div class="tw-share-stage"><canvas class="tw-share-canvas" data-role="shareCanvas" width="0" height="0"></canvas></div>
        <p class="tw-share-feedback" data-role="shareFeedback" hidden></p>
        <div class="tw-share-actions">
          <button data-action="share-roll" data-testid="share-roll">🎲 换句嘴替 (1/8)</button>
          <button class="primary" data-action="share-copy" data-testid="share-copy">📋 复制图片</button>
          <button data-action="share-download" data-testid="share-download">💾 下载 PNG</button>
        </div>
        <div class="tw-share-foot"><a class="tw-share-link" href="${GH_REPO_URL}" target="_blank" rel="noopener noreferrer">⭐ 觉得有意思？去 GitHub 点星或投喂新梗</a></div>
      </div>
    </div>
    <div class="tw-modal" data-role="confirm" data-testid="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="tw-dialog-title" hidden><div class="tw-modal-box"><h3 id="tw-dialog-title"></h3><p data-role="confirmText"></p><div class="tw-modal-actions"><button data-action="cancel" data-testid="confirm-cancel">取消</button><button class="primary" data-action="confirm" data-testid="confirm-ok">确认</button></div></div></div>
    <div class="tw-modal tw-catchup" data-role="catchup" hidden><div class="tw-modal-box"><div class="tw-note-title">RESTORING PROGRESS</div><h3>军团正在汇报离线成果</h3><p data-role="catchupText">正在结算经过的时间…</p><div class="tw-progress"><i></i></div><p class="tw-minihelp">采用同一套规则分段计算；不会重播战斗动画。</p></div></div>
    <input type="file" accept="application/json,.json" data-role="file" hidden>`;
  const $=q=>root.querySelector(q);
  const canvas=$('canvas'),ctx=canvas.getContext('2d');
  const values={};
  for(const el of root.querySelectorAll('[data-value]')){(values[el.dataset.value]||(values[el.dataset.value]=[])).push(el);}
  const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  const set=(k,v)=>{const list=values[k];if(!list)return;const t=String(v);for(const el of list)if(el.textContent!==t)el.textContent=t;};
  const UI={
    status:$('[data-role=status]'),statusText:$('[data-role=statusText]'),pauseBtn:$('[data-action=pause]'),
    session:$('[data-role=session]'),sessionText:$('[data-role=sessionText]'),notice:$('[data-role=notice]'),noticeText:$('[data-role=noticeText]'),eventLine:$('[data-role=eventLine]'),eventText:$('[data-role=eventText]'),
    battle:$('.tw-battlefield'),newsText:$('[data-role=newsText]'),tasksPanel:$('[data-role=tasksPanel]'),sideCol:$('[data-role=sideCol]'),sideTabs:$('[data-role=sideTabs]'),mobileTabs:$('[data-role=mobileTabs]'),bondsPanel:$('[data-role=bondsPanel]'),combosPanel:$('[data-role=combosPanel]'),bondsList:$('[data-role=bondsList]'),combosList:$('[data-role=combosList]'),bondsSummary:$('[data-role=bondsSummary]'),combosSummary:$('[data-role=combosSummary]'),
    taskList:$('[data-role=taskList]'),nextTask:$('[data-role=nextTask]'),taskPrev:$('[data-testid=task-page-prev]'),taskNext:$('[data-testid=task-page-next]'),multBtn:$('[data-testid=buy-mult]'),
    armyPanel:$('[data-role=armyPanel]'),armySummary:$('[data-testid=army-summary]'),armyBody:$('[data-role=armyBody]'),armyList:$('[data-role=armyList]'),armyLogo:$('[data-role=armyLogo]'),armyGroup:$('[data-role=armyGroup]'),armyGroupName:$('[data-role=armyGroupName]'),armyGroupMeta:$('[data-role=armyGroupMeta]'),vendorJump:$('[data-role=vendorJump]'),armyPrev:$('[data-testid=army-page-prev]'),armyNext:$('[data-testid=army-page-next]'),trainBtn:$('[data-action=train]'),
    distillPanel:$('[data-role=distillPanel]'),distillSummary:$('[data-testid=distill-summary]'),distillBody:$('[data-role=distillBody]'),distillBtn:$('[data-action=distill]'),rankChip:$('[data-role=rankChip]'),milestoneList:$('[data-role=milestoneList]'),
    backdrop:$('[data-role=drawerBackdrop]'),drawerTabs:$('[data-role=drawerTabs]'),helpText:$('[data-role=helpText]'),logList:$('[data-role=logList]'),logPrev:$('[data-log-page=prev]'),logNext:$('[data-log-page=next]'),eventList:$('[data-role=eventList]'),eventPrev:$('[data-event-page=prev]'),eventNext:$('[data-event-page=next]'),
    shareModal:$('[data-role=shareModal]'),shareCanvas:$('[data-role=shareCanvas]'),shareFeedback:$('[data-role=shareFeedback]'),shareRollBtn:$('[data-testid=share-roll]'),
    confirm:$('[data-role=confirm]'),dialogTitle:$('#tw-dialog-title'),confirmText:$('[data-role=confirmText]'),
    catchup:$('[data-role=catchup]'),catchupText:$('[data-role=catchupText]'),takeover:$('[data-role=takeover]'),qualityBtn:$('[data-testid=quality-toggle]'),stageProgress:$('[data-field=stageProgress]')
  };
  const taskNodes=[...root.querySelectorAll('[data-task]')].map(el=>({el,level:el.querySelector('[data-field=level]'),reward:el.querySelector('[data-field=reward]'),cost:el.querySelector('[data-field=cost]'),verb:el.querySelector('[data-field=verb]'),progress:el.querySelector('[data-field=progress]'),button:el.querySelector('button')}));
  const armyNodes=[...root.querySelectorAll('[data-model]')].map(el=>({el,power:el.querySelector('.tw-army-power'),button:el.querySelector('button')}));

  function showNotice(text){noticeMessage=text||'';renderRail();}
  function renderRail(){
    const notice=hostNotice?.text&&hostNotice.text!==dismissedSession?hostNotice:null;
    UI.session.hidden=!notice;if(notice)UI.sessionText.textContent=notice.text;
    UI.notice.hidden=!!notice||!noticeMessage;if(noticeMessage)UI.noticeText.textContent=noticeMessage;
    UI.eventLine.hidden=!!notice||!!noticeMessage;
  }
  function showConfirm(title,text,callback){requestConfirm=callback;UI.confirm.hidden=false;UI.dialogTitle.textContent=title;UI.confirmText.textContent=text;UI.confirm.querySelector('[data-testid=confirm-cancel]').focus();}
  function closeConfirm(clearPending=true){requestConfirm=null;if(clearPending)pendingImport=null;UI.confirm.hidden=true;}
  function applyControl(fn){if(!held||catching)return;tick();if(catching)return;fn();s.actionAt=Math.min(s.actionAt,s.time+500);save(true);updateUI();draw(performance.now());}
  function save(force=false){
    if(!held)return false;
    if(!win.navigator.locks&&!store.owns(owner,Date.now())){deactivate(false);return false;}
    const now=performance.now();if(!force&&now-lastSave<10000)return true;
    lastSave=now;try{const ok=store.save(s,wall);if(!ok)storageWarning='临时存档，请导出备份';else if(store.available)storageWarning='';return ok;}catch(e){showNotice('存档未写入：'+e.message);return false;}
  }
  const bg=doc.createElement('canvas');
  let sceneKey='',sceneDirty=true,visibleOwned=[];
  const clips=new Map();
  function releaseScene(){
    bg.width=bg.height=0;
    sceneKey='';
    sceneDirty=true;
  }
  function loadCharacter(id){
    if(images.has(id)||loadPromises.has(id))return;
    const data=assetData[id];if(!data){showNotice('角色图集缺失：'+id);return;}
    const img=new win.Image();
    const promise=new Promise(resolve=>{img.onload=()=>{if(!disposed){images.set(id,img);renderStats.loadedAtlases=images.size;if(visible)draw(performance.now());if(shareOpen)renderSharePreview();}resolve();};img.onerror=()=>{showNotice('角色图集读取失败：'+id);resolve();};});
    loadPromises.set(id,promise);img.src=data;
  }
  function loadLogo(id){
    if(logoImages.has(id)||logoPromises.has(id))return;
    const data=VENDOR_LOGOS[id];if(!data)return;
    const img=new win.Image();
    const promise=new Promise(resolve=>{img.onload=()=>{if(!disposed){logoImages.set(id,img);if(shareOpen)renderSharePreview();}resolve();};img.onerror=()=>resolve();});
    logoPromises.set(id,promise);img.src=data;
  }
  function setShareFeedback(msg){
    if(!UI.shareFeedback)return;
    UI.shareFeedback.hidden=!msg;
    UI.shareFeedback.textContent=msg||'';
  }
  function renderSharePreview(){
    if(!shareOpen||!UI.shareCanvas)return null;
    const report=buildShareReport(s,{roll:shareRoll,preferredTitleId:prefs.titleId});
    for(const row of report.lineup){loadCharacter(row.vendor);loadLogo(row.vendor);}
    renderShareCard(UI.shareCanvas,report,{characters:images,logos:logoImages});
    if(UI.shareRollBtn){
      const total=Math.max(1,report.quotes.length);
      const idx=((shareRoll%total)+total)%total+1;
      UI.shareRollBtn.textContent=`🎲 换句嘴替 (${idx}/${total})`;
    }
    return report;
  }
  function openShareModal(){
    shareOpen=true;
    setShareFeedback('');
    if(UI.shareModal)UI.shareModal.hidden=false;
    renderSharePreview();
  }
  function closeShareModal(){
    shareOpen=false;
    setShareFeedback('');
    if(UI.shareModal)UI.shareModal.hidden=true;
    if(UI.shareCanvas)UI.shareCanvas.width=UI.shareCanvas.height=0;
  }
  function canvasToPngBlob(el){
    return new Promise((resolve,reject)=>{
      if(typeof el.toBlob==='function'){
        el.toBlob(blob=>blob?resolve(blob):reject(Error('PNG 生成失败')),'image/png');
        return;
      }
      reject(Error('当前环境不支持导出 PNG'));
    });
  }
  function downloadBlob(blob,filename){
    const url=win.URL.createObjectURL(blob);
    const a=doc.createElement('a');
    a.href=url;a.download=filename;a.click();
    win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);
  }
  async function downloadSharePng(){
    const report=renderSharePreview()||buildShareReport(s,{roll:shareRoll,preferredTitleId:prefs.titleId});
    const filename=`token-war-gen${report.generation}-stage${report.stage}.png`;
    try{
      const blob=await canvasToPngBlob(UI.shareCanvas);
      downloadBlob(blob,filename);
      setShareFeedback(`已下载 ${filename}`);
    }catch(err){
      try{
        const url=UI.shareCanvas.toDataURL('image/png');
        const a=doc.createElement('a');a.href=url;a.download=filename;a.click();
        setShareFeedback(`已下载 ${filename}`);
      }catch{setShareFeedback(err.message||'下载失败');}
    }
  }
  async function copySharePng(){
    const report=renderSharePreview()||buildShareReport(s,{roll:shareRoll,preferredTitleId:prefs.titleId});
    const filename=`token-war-gen${report.generation}-stage${report.stage}.png`;
    let blob=null;
    try{blob=await canvasToPngBlob(UI.shareCanvas);}catch(err){setShareFeedback(err.message||'复制失败');return;}
    try{
      if(win.navigator?.clipboard?.write&&typeof win.ClipboardItem==='function'){
        await win.navigator.clipboard.write([new win.ClipboardItem({'image/png':blob})]);
        setShareFeedback('已复制高清战报图到剪贴板！');
        return;
      }
    }catch{}
    try{
      downloadBlob(blob,filename);
      setShareFeedback('当前环境不支持直接复制图片，已自动下载 PNG');
    }catch{
      setShareFeedback('当前环境不支持直接复制图片，请点击「下载 PNG」');
    }
  }
  function fitFontSize(ctx,text,maxW,weight,base,min=6){
      let size=base;
      while(size>min){
        ctx.font=`${weight} ${size}px 'PingFang SC','Heiti SC',system-ui,sans-serif`;
        if(ctx.measureText(String(text)).width<=maxW)break;
        size-=.5;
      }
      return Math.max(min,size);
  }
  // Rebuild only when the visible lineup, event or pixel geometry changes.
  function prepareScene(W,H,ev){
    const compactCanvas=W<520;
    const owned=ROSTER.enabledVendors.filter(v=>ROSTER.models.some(m=>m.vendor===v&&s.models.includes(m.id)));
    // 同屏尽量多放：宽屏 10 位、620 级 6 位、手机 4–5 位；其余在军团页查看
    const maxChars=compactCanvas?(W<430?4:5):(W<760?6:Math.max(1,ROSTER.maxVisibleCharacters||10));
    const byVendor=vendorPowers(s);
    const sortedOwned=[...owned].sort((a,b)=>compare(byVendor[b]||amount(0),byVendor[a]||amount(0)));
    const starterVendor=ROSTER.enabledVendors[0];
    const eventVendors=ev?[ev.vendor!=='all'?ev.vendor:null,...Object.keys(ev.vendorPower||{}),...Object.keys(ev.vendorBubbles||{})].filter(v=>v&&owned.includes(v)):[];
    const pinned=[...new Set([starterVendor,...eventVendors,...sortedOwned].filter(v=>owned.includes(v)))];
    const next=pinned.slice(0,maxChars);
    const key=[W,H,dprCur,ev?.id,next.join(','),s.models.join(',')].join('|');
    sceneDirty=false;
    if(sceneKey===key)return;
    visibleOwned=next;
    sceneKey=key;
    bg.width=canvas.width;bg.height=canvas.height;
    const ctx=bg.getContext('2d');
    ctx.setTransform(dprCur,0,0,dprCur,0,0);
    // 16-bit Manual 纸面 + 网点 + 网格
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#0F1116');sky.addColorStop(1,'#151821');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    {const pc=root.ownerDocument.createElement('canvas');pc.width=6;pc.height=6;const px=pc.getContext('2d');px.fillStyle='#ffffff10';px.fillRect(1,1,1,1);ctx.fillStyle=ctx.createPattern(pc,'repeat');ctx.fillRect(0,0,W,H);pc.width=pc.height=0;}
    ctx.strokeStyle='#ffffff0e';ctx.lineWidth=1;
    for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    const groundY=Math.round(H-34);
    // 背景建筑（少量，尺寸随区域）
    const blockW=Math.max(46,Math.min(76,W/9)),blockCount=Math.ceil(W/blockW);
    for(let i=0;i<blockCount;i++){
      const bx=i*blockW-4,bh=Math.min(groundY*0.52,16+((i*37)%Math.round(Math.max(10,groundY*0.42))));
      ctx.fillStyle=i%2?'#1A1D24':'#1D2028';ctx.fillRect(bx,groundY-bh,blockW-14,bh);
      ctx.strokeStyle='#8E887B';ctx.lineWidth=1;ctx.strokeRect(bx+.5,groundY-bh+.5,blockW-15,bh-1);
      ctx.fillStyle='#ffffff09';for(let wy=groundY-bh+5;wy<groundY-4;wy+=6)ctx.fillRect(bx+4,wy,Math.max(4,blockW-22),1);
    }
    // 地面 + 透视线
    ctx.fillStyle='#14161B';ctx.fillRect(0,groundY,W,H-groundY);
    ctx.strokeStyle='#E9E3D6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,groundY+1);ctx.lineTo(W,groundY+1);ctx.stroke();
    ctx.strokeStyle='#ffffff12';ctx.lineWidth=1;
    for(let x=-100;x<W+200;x+=90){ctx.beginPath();ctx.moveTo(W*.5+(x-W*.5)*.75,groundY+1);ctx.lineTo(x,H);ctx.stroke();}
    // 角色占满整个战场宽度；敌人状态压缩为顶部一条窄状态条，给模型名留出空间
    const slot=Math.max(24,Math.min(150,(W-12)/Math.max(1,visibleOwned.length)));
    const charH=Math.max(40,Math.min(H*0.64,groundY-14));
    // 所有角色按 alpha 实际内容高度统一到同一显示高度；只影响渲染，不改贴图。
    const targetH=Math.max(24,Math.min(charH*.82,groundY-18,slot*.95));
    const x0=(W-slot*visibleOwned.length)/2+slot/2;
    lastDrawnChars.length=0;
    visibleOwned.forEach((id,i)=>{
      loadCharacter(id);
      const character=CATALOG.characters.find(c=>c.id===id);
      if(!clips.has(id))clips.set(id,Object.fromEntries(['idle','move','attack'].map(state=>[state,resolveClip(CATALOG,character,state)])));
      const x=x0+i*slot,evMult=eventVendorMultiplier(ev,id),restricted=evMult<1;
      lastDrawnChars.push({id,character,poses:clips.get(id),center:x,x,y:groundY,slot,charH,targetH,evMult,restricted,x0:Math.max(0,x-slot/2),x1:Math.min(W,x+slot/2),y0:Math.max(0,groundY-targetH-16),y1:Math.min(H,groundY+28)});
      ctx.save();ctx.shadowColor='#000000';ctx.shadowBlur=3;ctx.shadowOffsetY=1;
      ctx.textAlign='center';ctx.fillStyle=restricted?'#B0ACA0':(VENDOR_TEXT[id]||VENDOR_COLORS[id]);
      const vendor=VENDOR_LABELS[id]||id;
      const vendorSize=fitFontSize(ctx,vendor,slot-6,'700',compactCanvas?10:11,7);
      ctx.font=`700 ${vendorSize}px 'PingFang SC','Heiti SC',system-ui,sans-serif`;
      ctx.fillText(vendor,x,groundY+14);
      if(H>=112){
        const latest=ROSTER.models.filter(m=>m.vendor===id&&s.models.includes(m.id)).sort((a,b)=>(a.tier-b.tier)||(a.power-b.power)||(a.unlockStage-b.unlockStage)).at(-1);
        const modelName=latest?latest.name:'';
        const modelSize=fitFontSize(ctx,modelName,slot-6,'400',compactCanvas?9:10,6.2);
        ctx.globalAlpha=.86;ctx.font=`${modelSize}px 'PingFang SC','Heiti SC',system-ui,sans-serif`;
        ctx.fillText(modelName,x,groundY+26);
        ctx.globalAlpha=1;
      }
      ctx.restore();
    });
  }
  function draw(now){
    if(disposed||!visible||!ctx||!cssW||!cssH)return;
    const begin=performance.now();
    if(lastDrawAt&&held&&!s.paused&&!catching)animationTime+=Math.max(0,now-lastDrawAt);lastDrawAt=now;
    const W=cssW,H=cssH,compactCanvas=W<520,groundY=Math.round(H-34);
    const ev=currentEvent(s);
    if(sceneDirty)prepareScene(W,H,ev);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(bg,0,0);
    ctx.setTransform(dprCur,0,0,dprCur,0,0);
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
    if(chatter&&now>=chatter.until)chatter=null;
    if(held&&!s.paused&&!ev&&visibleOwned.length&&now>=nextChatterAt){
      const cv=visibleOwned[Math.floor(Math.random()*visibleOwned.length)];
      const qt=pickChatter(cv);
      if(qt)chatter={vendor:cv,text:qt,until:now+4200};
      nextChatterAt=now+12000+Math.random()*6000;
    }

    const chars=lastDrawnChars;
    for(let i=0;i<chars.length;i++){
      const actor=chars[i],{id,character,center:x,slot,charH,targetH,evMult,restricted}=actor;
      const image=images.get(id);
      const t=(animationTime+i*550)%2800;
      const moving=!s.paused&&s.stage!==lastRenderedStage;
      const state=!held||s.paused?'idle':moving?'move':t<600?'attack':'idle';
      const clip=actor.poses[state];
      const frame=selectFrame(clip,state==='attack'?t:animationTime+i*350).frame;
      const bob=Math.sin((animationTime+i*340)/380)*1.1;
      const lunge=state==='attack'?4:0;
      const charX=x+lunge;

      const accent=restricted?'#B0ACA0':(VENDOR_TEXT[id]||VENDOR_COLORS[id]);
      actor.x=charX;
      ctx.fillStyle='#00000066';ctx.beginPath();ctx.ellipse(x,groundY-2,Math.max(8,charH*.20),Math.max(2,charH*.05),0,0,Math.PI*2);ctx.fill();
      if(image){
        const bounds=character.renderBounds||[0,0,192,192];
        const contentH=Math.max(1,bounds[3]-bounds[1]);
        const scaleC=targetH/contentH;
        const originX=charX-(bounds[0]+bounds[2])/2*scaleC;
        const originY=groundY+1+bob-bounds[3]*scaleC;
        if(restricted){ctx.save();ctx.filter='grayscale(1) brightness(.9)';}
        drawFrame(ctx,image,CATALOG,frame,originX+CATALOG.anchorPx[0]*scaleC,originY+CATALOG.anchorPx[1]*scaleC,scaleC);
        if(restricted)ctx.restore();
        if(state==='attack'){ctx.globalAlpha=.55;ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(charX+targetH*.24,groundY-targetH*.58);ctx.lineTo(charX+targetH*.43,groundY-targetH*.66);ctx.stroke();ctx.globalAlpha=1;}
      } else{ctx.fillStyle=restricted?'#6B6B6B':VENDOR_COLORS[id];ctx.fillRect(x-charH*.18,groundY-charH*.7,charH*.36,charH*.7);}
      let bubbleText='',bubbleFill='',bubbleStroke='',bubbleColor='';
      if(ev&&ev.vendorBubbles&&id in ev.vendorBubbles){
        bubbleText=ev.vendorBubbles[id];
        const neg=evMult<1;
        bubbleFill=neg?'#2B1618':'#14212C';
        bubbleStroke=neg?'#E74438':'#46E3D2';
        bubbleColor=neg?'#FF8A7A':'#8FF5E8';
      }else if(ev&&evMult!==1){
        const isPrimary=ev.vendor===id||ev.vendor==='all';
        bubbleText=evMult<1?(isPrimary?(ev.bubble||'暂时受限'):'受波及'):(isPrimary?(ev.bubble||'算力提升'):(ev.otherBubble||'算力提升'));
        const neg=evMult<1;
        bubbleFill=neg?'#2B1618':'#14212C';
        bubbleStroke=neg?'#E74438':'#46E3D2';
        bubbleColor=neg?'#FF8A7A':'#8FF5E8';
      }else if(chatter&&chatter.vendor===id&&now<chatter.until){
        bubbleText=chatter.text;
        bubbleFill='#1A1B22';
        bubbleStroke='#E9C17A';
        bubbleColor='#F5E6C4';
      }
      if(bubbleText){
        ctx.save();ctx.textAlign='center';
        const maxBubbleW=Math.min(W-8,Math.max(76,slot+28));
        const tagSize=fitFontSize(ctx,bubbleText,maxBubbleW-8,'700',compactCanvas?8.5:9.5,6.5);
        ctx.font=`700 ${tagSize}px 'PingFang SC','Heiti SC',system-ui,sans-serif`;
        const tw=Math.min(W-8,ctx.measureText(bubbleText).width+8),th=14,ty=Math.max(46,groundY-targetH-8);
        const bx=Math.max(4,Math.min(W-tw-4,x-tw/2));
        ctx.fillStyle=bubbleFill;
        ctx.fillRect(bx,ty-10,tw,th);
        ctx.strokeStyle=bubbleStroke;
        ctx.lineWidth=1;ctx.strokeRect(bx+.5,ty-9.5,tw-1,th-1);
        ctx.fillStyle=bubbleColor;
        ctx.fillText(fitText(bubbleText,tw-6),bx+tw/2,ty+1);
        ctx.restore();
      }
    }
    // 顶部敌人状态条：不占角色横向空间
    const hp=Math.max(0,Math.min(1,ratio(s.hp,enemyHP(s.stage))));
    const boss=bossInfo(s.stage);
    const targetName=boss?`BOSS · ${boss.name}`:STAGE_TARGETS[(s.stage-1)%STAGE_TARGETS.length];
    const statusText=`${targetName} · 剩余 ${Math.round(hp*100)}% · STAGE ${s.stage}`;
    ctx.save();ctx.textAlign='center';ctx.font="600 9px 'PingFang SC','Heiti SC',system-ui,sans-serif";
    const statusW=Math.min(W-20,Math.ceil(ctx.measureText(statusText).width)+16),statusH=20;
    const statusX=Math.round(W-statusW-8),statusY=8;
    ctx.fillStyle=boss?'#221A1A':'#1B1E26';ctx.fillRect(statusX,statusY,statusW,statusH);
    ctx.strokeStyle=boss?'#E74438':'#4D6BFE';ctx.lineWidth=1;ctx.strokeRect(statusX+.5,statusY+.5,statusW-1,statusH-1);
    ctx.fillStyle=boss?'#FF8A7A':'#DCE3FF';ctx.fillText(statusText,statusX+statusW/2,statusY+14);
    ctx.restore();
    // 敌人工作量条：让“还剩多少”一眼可读
    ctx.fillStyle='#14272A';ctx.fillRect(statusX,statusY+statusH+3,statusW,3);
    ctx.fillStyle=hp<.3?'#E74438':'#46E3D2';ctx.fillRect(statusX,statusY+statusH+3,Math.max(1,statusW*hp),3);
    if(boss&&boss.taunt&&H>=120){
      ctx.save();
      ctx.font="600 8.5px 'PingFang SC','Heiti SC',system-ui,sans-serif";
      const tauntRaw=`「${boss.taunt}」`;
      const tauntW=Math.min(W-16,Math.max(statusW,Math.ceil(ctx.measureText(tauntRaw).width)+14));
      const tauntX=Math.round(W-tauntW-8),tauntY=statusY+statusH+8;
      ctx.fillStyle='#1B1113E0';ctx.fillRect(tauntX,tauntY,tauntW,15);
      ctx.fillStyle='#E74438';ctx.fillRect(tauntX,tauntY,2,15);
      ctx.fillStyle='#FFB0A4';ctx.textAlign='right';
      ctx.fillText(fitText(tauntRaw,tauntW-10),tauntX+tauntW-6,tauntY+11);
      ctx.restore();
    }
    // 角色向 TODO 状态条发射的小型攻击火花
    if(held&&!s.paused&&chars.length){
      const shooter=chars[Math.floor(animationTime/420)%chars.length];
      const tt=(animationTime%420)/420;
      if(tt<.55){
        const sx=shooter.x+shooter.targetH*.28,sy=shooter.y-shooter.targetH*.62;
        const tx=statusX+statusW*.5,ty=statusY+statusH/2;
        const p=Math.min(1,tt/.55);
        const px=sx+(tx-sx)*p,py=sy+(ty-sy)*p-Math.sin(p*Math.PI)*18;
        const shooterAccent=shooter.restricted?'#8A857A':(VENDOR_TEXT[shooter.id]||VENDOR_COLORS[shooter.id]);
        ctx.save();ctx.globalAlpha=.22;ctx.strokeStyle=shooterAccent;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(px,py);ctx.stroke();ctx.restore();
        ctx.fillStyle=shooterAccent;ctx.beginPath();ctx.arc(px,py,2.2,0,Math.PI*2);ctx.fill();
        if(p>.82){ctx.save();ctx.globalAlpha=(1-p)*1.8;ctx.strokeStyle='#46E3D2';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(tx,ty,4+(p-.82)*26,0,Math.PI*2);ctx.stroke();ctx.restore();}
      }
    }
    // 背景扫描 + 缓慢上升的数据尘埃：静态战场也有呼吸感
    ctx.save();ctx.globalAlpha=.035;ctx.strokeStyle='#4D6BFE';ctx.lineWidth=1;
    const scan=(animationTime/120)%140;
    for(let xx=-scan;xx<W;xx+=140){ctx.beginPath();ctx.moveTo(xx,0);ctx.lineTo(xx,groundY);ctx.stroke();}
    ctx.restore();
    ctx.save();ctx.globalAlpha=.22;
    for(let k=0;k<14;k++){
      const px=((k*137+animationTime/78)%(W+100))-50;
      const py=groundY-10-((k*53+animationTime/34)%Math.max(20,groundY-20));
      ctx.fillStyle=k%3?'#4D6BFE':'#46E3D2';ctx.fillRect(px,py,2,4);
    }
    ctx.restore();
    lastRenderedStage=s.stage;
    if(s.paused||!held){
      ctx.fillStyle='#0E0F12E6';ctx.fillRect(0,0,W,H);
      ctx.textAlign='center';ctx.fillStyle='#F1EDE2';ctx.font="700 16px 'PingFang SC','Heiti SC',system-ui,sans-serif";
      const msg=s.paused?'已暂停 · 随时继续':'此页面只读 · 另一页面正在运行';
      const mw=ctx.measureText(msg).width;
      ctx.fillStyle='#17181D';ctx.fillRect(W/2-mw/2-14,H/2-24,mw+28,36);ctx.strokeStyle='#E9E3D6';ctx.lineWidth=2;ctx.strokeRect(W/2-mw/2-14,H/2-24,mw+28,36);
      ctx.fillStyle='#F1EDE2';ctx.fillText(msg,W/2,H/2+1);
      ctx.textAlign='left';
    }
    frameCounter++;drawMs+=performance.now()-begin;drawMax=Math.max(drawMax,performance.now()-begin);
    Object.assign(renderStats,{drawCount:frameCounter,meanDrawMs:drawMs/frameCounter,maxDrawMs:drawMax});
  }
  function updateUI(){
    sceneDirty=true;
    if(disposed)return;
    // 防御：面板尺寸已变但 ResizeObserver 尚未回调（DSH 侧栏收起/窗口拖动/遮挡恢复）时强制重排
    const cw=root.clientWidth,ch=root.clientHeight;
    if(cw>0&&ch>0&&(cw!==layout.w||ch!==layout.h)){relayout();return;}
    const unlocked=s.tasks.reduce((n,q)=>n+(q.unlocked?1:0),0);
    const incomeValue=income(s),powerValue=totalPower(s),ev=currentEvent(s);
    set('coins',format(s.coins));set('income',format(incomeValue));set('stage',String(s.stage));
    const hpRatio=ratio(s.hp,enemyHP(s.stage));
    const frac=Number.isFinite(hpRatio)?Math.max(0,Math.min(1,1-hpRatio)):1;
    UI.stageProgress.style.width=(frac*100).toFixed(1)+'%';
    setText(UI.statusText,!held?'只读':s.paused?'已暂停':'自动运行');
    UI.status.dataset.state=!held?'readonly':s.paused?'paused':'running';
    setText(UI.pauseBtn,s.paused?'继续':'暂停');UI.pauseBtn.disabled=!held;
    const storageLabel=!held?'只读':storageWarning?'临时存档':'自动保存';
    set('saveStatus',storageLabel);set('saveShort',storageLabel);
    set('saveHint',!held?'只读页面：另一个页面正在运行，关闭后会自动接管。':storageWarning||'自动保存到本机浏览器；切换入口请用导出 / 导入。');
    if(UI.takeover)UI.takeover.hidden=held;
    // 任务生产：全部 20 行参与分页（未解锁行置灰、不可点），只改可见行、不改变面板高度
    const multLabel=prefs.buyMult==='max'?'MAX':'×'+prefs.buyMult;
    const multStepLabel=prefs.buyMult==='max'?'最大':'+'+prefs.buyMult+' 级';
    if(UI.multBtn){if(UI.multBtn.textContent!==multLabel)UI.multBtn.textContent=multLabel;UI.multBtn.dataset.mult=String(prefs.buyMult);}
    const taskPages=Math.max(1,Math.ceil(TASKS.length/taskRows));
    if(taskPage>=taskPages)taskPage=taskPages-1;
    const tStart=taskPage*taskRows,tEnd=tStart+taskRows;
    set('tasksSummary',`运行 ${unlocked}/${TASKS.length} · +${format(incomeValue)}/s`);
    set('taskPageInfo',`${taskPage+1} / ${taskPages}`);
    UI.taskPrev.disabled=taskPage<=0;UI.taskNext.disabled=taskPage>=taskPages-1;
    if(!UI.tasksPanel.hidden)taskNodes.forEach((n,i)=>{
      const q=s.tasks[i],show=i>=tStart&&i<tEnd;
      if(n.el.hidden===show)n.el.hidden=!show;
      if(!show)return;
      if(!q.unlocked){
        n.el.dataset.locked='true';n.el.classList.add('tw-locked');
        setText(n.level,`第${TASKS[i].unlockStage}关`);
        setText(n.verb,'未解锁');setText(n.cost,'');
        setText(n.reward,'—');n.reward.title='';
        n.progress.style.width='0%';
        n.button.disabled=true;
        n.button.title=`「${TASKS[i].name}」在第 ${TASKS[i].unlockStage} 关解锁`;
        return;
      }
      n.el.dataset.locked='false';n.el.classList.remove('tw-locked');
      const cost=taskCost(s,i),reward=taskReward(s,i);
      setText(n.level,q.level?'Lv.'+q.level:'待启动');
      setText(n.verb,q.level?'升级':'启动');
      setText(n.reward,'+'+compact(reward));
      n.reward.title=`每 ${TASKS[i].periodMs/1000} 秒 +${format(reward)}（完整值）`;
      setText(n.cost,compact(cost));
      n.progress.style.width=(q.level?Math.min(100,q.phase/TASKS[i].periodMs*100):0)+'%';
      n.progress.parentElement.title=`本周期进度 ${(q.level?Math.min(100,q.phase/TASKS[i].periodMs*100):0).toFixed(0)}%`;
      n.button.disabled=!held||compare(s.coins,cost)<0;
      n.button.title=`${q.level?'升级':'启动'}「${TASKS[i].name}」(${multStepLabel}) · 下一级花费 ${format(cost)}（完整值）`;
    });
    const nextIndex=TASKS.findIndex((q,i)=>!s.tasks[i].unlocked);
    const nextText=nextIndex<0?`全部 ${TASKS.length} 项任务已解锁`:s.maxStage>=TASKS[nextIndex].unlockStage?`正在安排新任务：${TASKS[nextIndex].name}`:`下一项：${TASKS[nextIndex].name}　/　最高关卡 ${TASKS[nextIndex].unlockStage}`;
    if(UI.nextTask.textContent!==nextText){UI.nextTask.textContent=nextText;UI.nextTask.title=nextText;}
    // 模型军团：每页一家厂商，型号按厂商分组展示
    const skills=activeSkills(s);
    const armyVendors=ROSTER.enabledVendors;
    const armyPages=armyVendors.length;
    if(armyPage>=armyPages)armyPage=armyPages-1;
    const groupVendor=armyVendors[armyPage];
    if(!UI.armyPanel.hidden){
      const groupModels=ARMY_MODELS.filter(m=>m.vendor===groupVendor);
      const groupOwned=groupModels.filter(m=>s.models.includes(m.id)).length;
      const vendorTotalBonds=SKILLS.bonds.filter(b=>b.vendor===groupVendor).length;
      const vendorActiveBonds=skills.bonds.filter(b=>b.vendor===groupVendor).length;
      UI.armyGroup.hidden=false;
      const logo=VENDOR_LOGOS[groupVendor]||'';
      if(UI.armyLogo.getAttribute('src')!==logo)UI.armyLogo.src=logo;
      UI.armyLogo.hidden=!logo;
      UI.armyGroupName.textContent=VENDOR_LABELS[groupVendor]||groupVendor;
      UI.armyGroupMeta.textContent=`${groupModels.length} 个型号 · ${groupOwned}/${groupModels.length} 已加入 · 羁绊 ${vendorActiveBonds}/${vendorTotalBonds}`;
      if(UI.vendorJump){
        for(const btn of UI.vendorJump.querySelectorAll('[data-army-vendor]')){
          const v=btn.dataset.armyVendor;
          btn.classList.toggle('active',v===groupVendor);
          const vTotal=ROSTER.models.filter(m=>m.vendor===v).length;
          const vOwned=ROSTER.models.filter(m=>m.vendor===v&&s.models.includes(m.id)).length;
          btn.title=`${VENDOR_LABELS[v]||v} · ${vOwned}/${vTotal} 已加入`;
        }
      }
    }
    const armySummaryText=`${s.models.length}/${ROSTER.models.length} · 算力 ${compact(powerValue)}`;
    if(UI.armySummary.textContent!==armySummaryText)UI.armySummary.textContent=armySummaryText;
    UI.armySummary.title=`军团：已招募 ${s.models.length}/${ROSTER.models.length} · 总算力（含训练/权重/事件/羁绊加成）${format(powerValue)}（完整值）`;
    setText(UI.bondsSummary,`${skills.bonds.length}/${SKILLS.bonds.length} 组`);
    setText(UI.combosSummary,`${skills.combos.length}/${SKILLS.combos.length} 组`);
    const vendorName=v=>VENDOR_LABELS[v]||v;
    const card=(kind,name,effect,desc,issuer,negative)=>`<div class="tw-skill-card" data-kind="${kind}"${negative?' data-negative="true"':''}><div class="tw-skill-card-head"><b>${esc(name)}</b><span>${esc(effect)}</span></div><p>${esc(desc)}</p><small>发出者：${esc(issuer)}</small></div>`;
    const lockedCard=(kind,name,hint)=>`<div class="tw-skill-card tw-skill-locked" data-kind="${kind}"><div class="tw-skill-card-head"><b>${esc(name)}</b><span>未激活</span></div><p>${esc(hint)}</p></div>`;
    const bondsKey=skills.bonds.map(b=>b.id+':'+b.count+':'+b.tier.count).join('|');
    if(bondsKey!==lastBondsKey){
      lastBondsKey=bondsKey;
      const activeBondIds=new Set(skills.bonds.map(b=>b.id));
      const bondCards=skills.bonds.map(b=>{
        const maxCount=b.tiers[b.tiers.length-1].count;
        const tierLabel=b.count>=maxCount?'满档':`${b.count}/${maxCount}`;
        const eff=(b.debuff?`速度×${b.tier.power} · 收益×${b.tier.income}`:`算力×${b.tier.power} · 收益×${b.tier.income}`)+` · ${tierLabel}`;
        return card('bond',b.name,eff,b.desc,vendorName(b.vendor),b.debuff);
      });
      const lockedBonds=SKILLS.bonds.filter(b=>!activeBondIds.has(b.id)).map(b=>lockedCard('bond',b.name,`未激活 · 需 ${vendorName(b.vendor)} 同系列 ${b.tiers[0].count} 个`));
      UI.bondsList.innerHTML=[...bondCards,...lockedBonds].join('');
    }
    const combosKey=skills.combos.map(c=>c.id).join('|');
    if(combosKey!==lastCombosKey){
      lastCombosKey=combosKey;
      const activeComboIds=new Set(skills.combos.map(c=>c.id));
      const comboCards=skills.combos.map(c=>{
        const per=c.vendorPower?Object.entries(c.vendorPower).map(([v,x])=>(VENDOR_LABELS[v]||v)+'×'+x).join(' · '):((c.power??1)!==1?`算力×${c.power}`:'');
        const parts=[per,(c.income??1)!==1?`收益×${c.income}`:''].filter(Boolean);
        const issuer=c.issuer||(c.requires||[]).map(r=>vendorName(r.vendor)).join(' × ');
        return card('combo',c.name,parts.join(' · ')||'—',c.desc,issuer,c.debuff);
      });
      const lockedCombos=SKILLS.combos.filter(c=>!activeComboIds.has(c.id)).map(c=>{
        const hint=c.vendors?`未激活 · ${c.issuer||c.vendors.map(vendorName).join('/')}满 ${c.minModels||1} 个`:`未激活 · 需 ${(c.requires||[]).map(r=>vendorName(r.vendor)).join(' × ')}`;
        return lockedCard('combo',c.name,hint);
      });
      UI.combosList.innerHTML=[...comboCards,...lockedCombos].join('');
    }
    set('armyTraining',`本代训练 Lv.${s.training}`);
    set('armyPageInfo',`${armyPage+1} / ${armyPages}`);
    UI.armyPrev.disabled=armyPage<=0;UI.armyNext.disabled=armyPage>=armyPages-1;
    setText(UI.trainBtn,'全军训练 '+compact(trainingCost(s)));
    UI.trainBtn.title=`全军训练 ${multStepLabel} · 单级花费 ${format(trainingCost(s))}（完整值）`;
    UI.trainBtn.disabled=!held||compare(s.coins,trainingCost(s))<0;
    if(!UI.armyPanel.hidden)armyNodes.forEach((n,j)=>{
      const m=ARMY_MODELS[j];
      const show=m.vendor===groupVendor;
      if(n.el.hidden===show)n.el.hidden=!show;
      if(!show)return;
      const own=s.models.includes(m.id),locked=s.maxStage<m.unlockStage;
      n.el.dataset.locked=String(locked&&!own);
      const btn=n.button;
      setText(btn,own?'已加入':locked?`第 ${m.unlockStage} 关`:compact(amount(m.cost)));
      btn.disabled=own||locked||!held||compare(s.coins,amount(m.cost))<0;
      btn.classList.toggle('tw-owned',own);
      btn.title=own?m.name+' 已加入军团':locked?m.name+` 在第 ${m.unlockStage} 关解锁`:`招募 ${m.name} · 花费 ${format(amount(m.cost))}（完整值）`;
      setText(n.power,compact(amount(m.power)));
      n.power.title=`基础算力 ${format(amount(m.power))}（完整值）`;
    });
    // 蒸馏与传承
    const genText='GEN '+String(s.generation).padStart(3,'0'),multText='×'+format(weightMultiplier(s)),gainText='+'+compact(distillGain(s));
    const titles=unlockedTitles(s);
    const rank=playerTitle(s,prefs.titleId);
    set('gen',genText);set('multiplier',multText);set('rank',rank.name);set('gain',gainText);set('weights',format(s.weights));set('training','Lv.'+s.training);
    if(UI.rankChip)UI.rankChip.title=`当前头衔：${rank.name}（${rank.reason}）· 已解锁 ${titles.length}/${TITLE_COUNT}，点击切换`;
    set('runMaxStage',String(s.runMaxStage));set('distillCount',s.distillCount+' 次');set('earned',format(s.earned));
    const distillSummaryText=`第 ${s.generation} 代 · 自动${s.autoDistill?'开':'关'}`;
    if(UI.distillSummary.textContent!==distillSummaryText)UI.distillSummary.textContent=distillSummaryText;
    UI.distillSummary.title=`${genText} · 永久权重 ${multText} · 本次可获 ${gainText}（完整值）`;
    const can=canDistill(s);
    set('distillHint',can?'自动系统会先试算恢复速度，再决定是否蒸馏。':'第 40 关起开放 · 本代至少运行 30 秒');
    UI.distillBtn.disabled=!held||catching||!can;
    UI.distillBtn.title=can?'蒸馏到下一代：重置本代经济，保留模型与任务解锁':'当前还不能蒸馏';
    const msUnlocked=unlockedMilestones(s);
    const msIds=new Set(msUnlocked.map(m=>m.id));
    const msMult=milestoneMultiplier(s);
    const msKey=`${msUnlocked.length}:${[...msIds].join(',')}`;
    if(UI.milestoneList&&msKey!==lastMilestoneKey){
      lastMilestoneKey=msKey;
      const multTextMs='×'+Number(msMult.toFixed(2));
      const chips=MILESTONES.map(m=>{
        const done=msIds.has(m.id);
        return `<span class="tw-ms-chip" data-done="${done}" title="${esc(m.desc)}（算力 ×${m.multiplier}）">${done?'✓':'○'} ${esc(m.name)} <em>×${m.multiplier}</em></span>`;
      }).join('');
      UI.milestoneList.innerHTML=`<div class="tw-milestones-head"><span>1.0 毕业里程碑</span><b>${msUnlocked.length}/${MILESTONES.length} · 总算力 ${multTextMs}</b></div><div class="tw-milestone-grid">${chips}</div>`;
    }
    for(const c of root.querySelectorAll('[data-control]')){const isDistill=c.dataset.control.indexOf('distill')>=0;const want=isDistill?s.autoDistill:s.auto;if(c.checked!==want)c.checked=want;c.disabled=!held;}
    if(UI.qualityBtn)setText(UI.qualityBtn,`${fps} FPS · ${fps===24?'流畅':'节能'}`);
    // 通知行 / 右列厂商动态与最近记录 / 底栏
    const evLeft=ev?Math.max(0,Math.ceil((s.event.until-s.time)/1000)):0;
    const bossNow=bossInfo(s.stage);
    let newsText;
    if(ev){
      const prefix=ev.vendor==='all'?'全网':(VENDOR_LABELS[ev.vendor]||ev.vendor);
      const eff=ev.otherPowerMultiplier
        ? `${VENDOR_LABELS[ev.vendor]} ×${ev.powerMultiplier} · 友商 ×${ev.otherPowerMultiplier} · 收益 ×${ev.incomeMultiplier}`
        : ev.vendorPower
          ? (ev.effects||[]).join(' · ')
          : `算力 ×${ev.powerMultiplier} · 收益 ×${ev.incomeMultiplier}`;
      const contrib=ev.contributor?` · 梗源 @${ev.contributor}`:'';
      newsText=`${prefix}「${ev.name}」 · ${eff}${contrib} · 剩余 ${evLeft} 秒`;
    }else if(bossNow){
      newsText=`Boss「${bossNow.name}」挑衅：${bossNow.taunt} · 下一事件约 ${Math.max(0,Math.ceil((s.nextEventAt-s.time)/1000))} 秒后`;
    }else{
      newsText=`暂无厂商事件 · 军团正在自动推进 · 下一事件约 ${Math.max(0,Math.ceil((s.nextEventAt-s.time)/1000))} 秒后`;
    }
    if(UI.newsText&&UI.newsText.textContent!==newsText)UI.newsText.textContent=newsText;
    if(UI.newsText)UI.newsText.title=ev?.desc||(bossNow?`${bossNow.name}：${bossNow.taunt}`:newsText);
    const railText=!held?'只读页面 · 另一页面正在运行':s.paused?'已暂停 · 游戏计时冻结':s.lastAction?`自动运行中 · ${s.lastAction}`:`自动运行中 · 收益 +${format(incomeValue)}/s · 军团正在自动推进`;
    if(UI.eventText.textContent!==railText)UI.eventText.textContent=railText;
    const nextEventSec=Math.max(0,Math.ceil((s.nextEventAt-s.time)/1000));
    set('runDuration',timeLabel(Math.max(0,s.time-s.runStart)));
    set('nextEventHint',ev?'事件进行中':`下一事件约 ${nextEventSec} 秒`);
    const lastLog=s.logs[s.logs.length-1];
    set('lastLog',lastLog?`${clockLabel(lastLog.at)} · ${lastLog.text}`:'—');
    if(drawerOpen&&drawerTab==='log')renderLog();
    if(drawerOpen&&drawerTab==='events')renderEventCodex();
    renderStats.owner=held;renderStats.active=visible&&held;renderStats.catching=catching;renderStats.logicCount=logicCounter;
  }
  function renderPanels(){
    const wide=layout.size==='wide';
    const active=wide?sideTab:tabW;
    UI.tasksPanel.hidden=!wide&&tabW!=='tasks';
    UI.sideCol.hidden=!wide&&tabW==='tasks';
    UI.armyPanel.hidden=active!=='army';
    UI.distillPanel.hidden=active!=='distill';
    UI.bondsPanel.hidden=active!=='bonds';
    UI.combosPanel.hidden=active!=='combos';
    UI.armyBody.hidden=active!=='army';
    UI.armyPanel.dataset.open='true';
    UI.sideTabs.hidden=!wide;
    UI.mobileTabs.hidden=wide;
    for(const btn of UI.sideTabs.querySelectorAll('button'))btn.classList.toggle('active',btn.dataset.stab===sideTab);
    for(const btn of UI.mobileTabs.querySelectorAll('button'))btn.classList.toggle('active',btn.dataset.mtab===tabW);
  }
  function measureLists(){
    if(!UI.tasksPanel.hidden&&UI.taskList.clientHeight>16){
      const taskRowH=root.dataset.compact==='true'?40:TASK_ROW_H;
      const rows=Math.max(3,Math.min(20,Math.floor((UI.taskList.clientHeight-2)/taskRowH)));
      if(rows!==taskRows)taskRows=rows;
    }
    if(!UI.armyBody.hidden&&UI.armyList.clientHeight>16){
      const rows=Math.max(2,Math.min(10,Math.floor((UI.armyList.clientHeight-2)/ARMY_ROW_H)));
      if(rows!==armyRows)armyRows=rows;
    }
  }
  function sizeCanvas(){
    const cw=Math.max(1,Math.round(canvas.clientWidth)),ch=Math.max(1,Math.round(canvas.clientHeight));
    const dpr=Math.max(1,Math.min(2,win.devicePixelRatio||1));
    const bw=Math.round(cw*dpr),bh=Math.round(ch*dpr);
    if(canvas.width!==bw)canvas.width=bw;
    if(canvas.height!==bh)canvas.height=bh;
    cssW=cw;cssH=ch;dprCur=dpr;
  }
  function fitText(text,maxW){
    const t=String(text||'');
    if(ctx.measureText(t).width<=maxW)return t;
    let out=t;
    while(out.length>1&&ctx.measureText(out+'…').width>maxW)out=out.slice(0,-1);
    return out+'…';
  }
  function relayout(){
    if(disposed||!root.isConnected)return;
    const w=root.clientWidth,h=root.clientHeight;
    if(!w||!h)return;
    const size=w>=880?'wide':'narrow',tall=h>=780;
    layout.w=w;layout.h=h;layout.size=size;layout.tall=tall;
    root.dataset.size=size;root.dataset.h=tall?'tall':'short';
    renderPanels();
    const battleH=Math.max(150,Math.min(210,Math.round(h*0.26)));
    if(battleH!==layout.battleH){layout.battleH=battleH;UI.battle.style.flex=`0 0 ${battleH}px`;}
    root.dataset.compact=String(w<720);
    sizeCanvas();measureLists();updateUI();
  }
  function renderHelp(){
    helpPage=Math.max(0,Math.min(HELP_PAGES.length-1,helpPage));
    UI.helpText.innerHTML=HELP_PAGES[helpPage];
    set('helpPageInfo',`${helpPage+1} / ${HELP_PAGES.length}`);
  }
  function renderLog(){
    const logs=s.logs.slice().reverse();
    const pages=Math.max(1,Math.ceil(logs.length/LOG_PAGE_SIZE));
    if(logPage>=pages)logPage=pages-1;
    const slice=logs.slice(logPage*LOG_PAGE_SIZE,logPage*LOG_PAGE_SIZE+LOG_PAGE_SIZE);
    const key=slice.map(l=>l.at+':'+l.kind+':'+l.text).join('|');
    if(key!==lastLogKey){lastLogKey=key;UI.logList.innerHTML=slice.map(l=>`<div class="tw-log-row" data-kind="${esc(l.kind)}"><time>${clockLabel(l.at)}</time><span>${esc(l.text)}</span></div>`).join('');}
    set('logPageInfo',`${logPage+1} / ${pages}`);
    UI.logPrev.disabled=logPage<=0;UI.logNext.disabled=logPage>=pages-1;
  }
  function getEventPageSize(){return (layout.w<500||layout.h<560)?5:7;}
  function renderEventCodex(){
    const pageSize=getEventPageSize();
    const seen=new Set(s.seenEvents||[]);
    const pages=Math.max(1,Math.ceil(EVENTS.length/pageSize));
    if(eventPage>=pages)eventPage=pages-1;
    const slice=EVENTS.slice(eventPage*pageSize,eventPage*pageSize+pageSize);
    const key=`${eventPage}:${pageSize}:${seen.size}:${[...seen].join(',')}`;
    if(key!==lastEventCodexKey&&UI.eventList){
      lastEventCodexKey=key;
      UI.eventList.innerHTML=slice.map(ev=>{
        const vLabel=ev.vendor==='all'?'全网':(VENDOR_LABELS[ev.vendor]||ev.vendor);
        const vc=ev.vendor==='all'?'var(--primary)':(VENDOR_COLORS[ev.vendor]||'var(--edge)');
        if(!seen.has(ev.id))return `<div class="tw-event-row tw-event-locked"><span class="tw-event-badge" style="--vc:${vc}">${esc(vLabel)}</span><span class="tw-event-locked-text">尚未目击 · ${esc(vLabel)} 事件</span></div>`;
        const eff=(ev.effects&&ev.effects.length)?ev.effects.join(' · '):`算力 ×${ev.powerMultiplier??1} · 收益 ×${ev.incomeMultiplier??1}`;
        const contribTag=ev.contributor?`<span class="tw-event-contrib">梗源 @${esc(ev.contributor)}</span>`:'';
        return `<div class="tw-event-row"><div class="tw-event-row-head"><span class="tw-event-badge" style="--vc:${vc}">${esc(vLabel)}</span><b>${esc(ev.name)}</b>${contribTag}<span class="tw-event-eff">${esc(eff)}</span></div>${ev.desc?`<p>${esc(ev.desc)}</p>`:''}</div>`;
      }).join('');
    }
    set('eventCodexCount',`已目击 ${seen.size} / ${EVENTS.length} 个事件`);
    set('eventPageInfo',`${eventPage+1} / ${pages}`);
    if(UI.eventPrev)UI.eventPrev.disabled=eventPage<=0;
    if(UI.eventNext)UI.eventNext.disabled=eventPage>=pages-1;
  }
  function renderDrawer(){
    UI.backdrop.hidden=!drawerOpen;
    if(!drawerOpen)return;
    for(const btn of UI.drawerTabs.querySelectorAll('[data-drawer-tab]'))btn.classList.toggle('active',btn.dataset.drawerTab===drawerTab);
    for(const pane of UI.backdrop.querySelectorAll('[data-drawer-pane]'))pane.hidden=pane.dataset.drawerPane!==drawerTab;
    if(drawerTab==='help')renderHelp();
    if(drawerTab==='log')renderLog();
    if(drawerTab==='events')renderEventCodex();
  }
  function openDrawer(tab){drawerOpen=true;drawerTab=tab||'save';updateUI();renderDrawer();}
  function closeDrawer(){drawerOpen=false;UI.backdrop.hidden=true;}
  function scheduleDraw(){
    if(disposed||!visible||!held||s.paused||catching)return;
    drawTimer=win.setTimeout(()=>{drawTimer=0;raf=win.requestAnimationFrame(now=>{raf=0;draw(now);scheduleDraw();});},1000/fps);
  }
  function tick(){
    if(!held||!visible||catching||disposed)return;
    const now=Date.now(),dt=Math.max(0,now-wall);
    if(performance.now()-lastLease>5000){store.lease(owner,now);lastLease=performance.now();}
    if(s.paused){wall=Math.max(wall,now);save();return;}
    if(dt>5000){beginCatchup(dt);return;}
    advance(s,s.time+dt,{maxEvents:300});wall=Math.max(wall,now);logicCounter++;
    save();
  }
  function scheduleLogic(){
    if(disposed||!visible||!held||catching)return;
    logicTimer=win.setTimeout(()=>{logicTimer=0;tick();updateUI();scheduleLogic();},s.paused?5000:500);
  }
  function clearSchedules(){for(const id of [drawTimer,logicTimer,catchTimer])win.clearTimeout(id);win.cancelAnimationFrame(raf);drawTimer=logicTimer=catchTimer=raf=0;lastDrawAt=0;}
  function beginCatchup(delta){
    clearSchedules();const myEpoch=++epoch;catching=true;
    const dt=Math.min(delta,30*86400000),startTime=s.time,target=s.time+dt;
    const wallStart=Math.max(wall,Date.now()-dt);wall=wallStart;
    const startStage=s.maxStage,startGeneration=s.generation;
    UI.catchup.hidden=dt<3000;
    UI.catchupText.textContent=`离开 ${timeLabel(dt)}，自动经营、事件与蒸馏正在继续。`;
    function chunk(){
      if(disposed||!held||!visible||epoch!==myEpoch)return;
      let result;const started=performance.now();
      do{result=advance(s,target,{maxEvents:30});}while(!result.done&&performance.now()-started<8);
      wall=wallStart+(s.time-startTime);logicCounter+=result.steps;
      UI.catchup.querySelector('i').style.width=(dt?Math.min(100,(s.time-startTime)/dt*100):100)+'%';
      if(!result.done){catchTimer=win.setTimeout(()=>{catchTimer=0;chunk();},0);return;}
      catching=false;UI.catchup.hidden=true;save(true);updateUI();draw(performance.now());
      if(dt>=30000)showNotice(`离线 ${timeLabel(dt)}：最高关卡 ${startStage} → ${s.maxStage}，世代 ${startGeneration} → ${s.generation}。${delta>dt?'超过 30 天的时间按 30 天结算。':''}`);
      scheduleDraw();scheduleLogic();
    }
    catchTimer=win.setTimeout(()=>{catchTimer=0;chunk();},0);
  }
  async function claim(){
    if(disposed||held||acquiring||!visible)return;acquiring=true;
    const enter=()=>{
      if(disposed||!visible)return false;
      if(!store.lease(owner,Date.now()))return false;
      held=true;const loaded=store.load();
      if(loaded.state){s=loaded.state;wall=loaded.savedAt;}
      else if(!s.time){s=createGame();wall=Date.now();}
      if(loaded.error)showNotice(loaded.recovered?'主存档损坏，已恢复上一份自动备份。':'损坏存档已另存保留，已启动新进度。');
      if(!store.available){storageWarning='存储不可用，请定期导出存档';showNotice(storageWarning);}
      updateUI();
      if(s.paused){wall=Math.max(wall,Date.now());draw(performance.now());scheduleLogic();}
      else beginCatchup(offlineElapsed(wall,Date.now()));
      return true;
    };
    try{
      if(win.navigator.locks){
        await win.navigator.locks.request('token-war-save-owner',{ifAvailable:true},async lock=>{
          acquiring=false;
          if(!lock||!enter()){updateUI();draw(performance.now());return;}
          await new Promise(resolve=>{releaseWeb=resolve;});
        });
      }else{acquiring=false;if(!enter()){updateUI();draw(performance.now());}}
    }catch(e){acquiring=false;showNotice('无法取得存档写入锁：'+e.message);}
  }
  function deactivate(flush=true){
    if(held&&flush&&!catching)tick();
    releaseScene();
    ++epoch;clearSchedules();if(held&&flush)save(true);catching=false;UI.catchup.hidden=true;
    if(held)store.release(owner);held=false;renderStats.active=false;renderStats.owner=false;
    if(releaseWeb){const r=releaseWeb;releaseWeb=null;r();}
    if(!disposed)updateUI();
  }
  function visibility(){
    const next=!disposed&&doc.visibilityState!=='hidden'&&root.isConnected&&intersecting&&root.getClientRects().length>0;
    if(next===visible)return;
    visible=next;if(!next)deactivate(true);else{relayout();claim();}
  }
  function onStorage(e){
    if(disposed)return;
    if(e.key===LOCK_KEY&&held&&!win.navigator.locks&&!store.owns(owner,Date.now()))deactivate(false);
    if(!held&&e.key===SAVE_KEY){const load=store.load();if(load.state){s=load.state;updateUI();if(visible)draw(performance.now());}}
    if(!held&&visible&&(e.key===SIGNAL_KEY||(e.key===LOCK_KEY&&!e.newValue)))claim();
  }
  function onClick(e){
    if(shareOpen&&e.target===UI.shareModal){closeShareModal();return;}
    if(e.target===canvas){
      if(!held||s.paused)return;
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const cx=(e.clientX-rect.left)*(cssW/rect.width);
      const cy=(e.clientY-rect.top)*(cssH/rect.height);
      const hit=lastDrawnChars.find(c=>cx>=c.x0&&cx<=c.x1&&cy>=c.y0&&cy<=c.y1);
      if(hit){
        const text=pickChatter(hit.id);
        if(text){
          const now=performance.now();
          chatter={vendor:hit.id,text,until:now+4200};
          nextChatterAt=now+12000+Math.random()*6000;
          draw(now);
        }
      }
      return;
    }
    const chip=e.target.closest?.('.tw-skill-chip');
    if(chip&&root.contains(chip)){showNotice(chip.dataset.tip||chip.textContent||'');return;}
    const t=e.target.closest('button');if(!t||!root.contains(t))return;
    if(t.dataset.stab){sideTab=t.dataset.stab;tabW=t.dataset.stab;renderPanels();relayout();return;}
    if(t.dataset.mtab){tabW=t.dataset.mtab;if(tabW!=='tasks')sideTab=tabW;renderPanels();relayout();return;}
    if(t.dataset.drawerTab){drawerTab=t.dataset.drawerTab;renderDrawer();return;}
    if(t.dataset.taskPage){const dir=t.dataset.taskPage==='next'?1:-1;const pages=Math.max(1,Math.ceil(TASKS.length/taskRows));taskPage=Math.max(0,Math.min(pages-1,taskPage+dir));updateUI();return;}
    if(t.dataset.armyPage){const dir=t.dataset.armyPage==='next'?1:-1;const pages=ROSTER.enabledVendors.length;armyPage=Math.max(0,Math.min(pages-1,armyPage+dir));updateUI();return;}
    if(t.dataset.armyVendor){const idx=ROSTER.enabledVendors.indexOf(t.dataset.armyVendor);if(idx>=0){armyPage=idx;updateUI();}return;}
    if(t.dataset.helpPage){helpPage=Math.max(0,Math.min(HELP_PAGES.length-1,helpPage+(t.dataset.helpPage==='next'?1:-1)));renderHelp();return;}
    if(t.dataset.logPage){const pages=Math.max(1,Math.ceil(s.logs.length/LOG_PAGE_SIZE));logPage=Math.max(0,Math.min(pages-1,logPage+(t.dataset.logPage==='next'?1:-1)));renderLog();return;}
    if(t.dataset.eventPage){const pages=Math.max(1,Math.ceil(EVENTS.length/getEventPageSize()));eventPage=Math.max(0,Math.min(pages-1,eventPage+(t.dataset.eventPage==='next'?1:-1)));renderEventCodex();return;}
    const maxBuy=prefs.buyMult==='max'?10000:prefs.buyMult;
    if(t.dataset.upgrade!==undefined)return applyControl(()=>buyTask(s,Number(t.dataset.upgrade),s.coins,maxBuy));
    if(t.dataset.recruit)return applyControl(()=>buyModel(s,t.dataset.recruit));
    const action=t.dataset.action;
    if(action==='pause')return applyControl(()=>{s.paused=!s.paused;wall=Math.max(wall,Date.now());clearSchedules();scheduleDraw();scheduleLogic();});
    if(action==='train')return applyControl(()=>buyTraining(s,s.coins,maxBuy));
    if(action==='buy-mult'){prefs.buyMult=prefs.buyMult===1?10:prefs.buyMult===10?'max':1;savePrefs();updateUI();return;}
    if(action==='cycle-title'){
      const titles=unlockedTitles(s);
      if(titles.length){
        const cur=playerTitle(s,prefs.titleId);
        const idx=titles.findIndex(item=>item.id===cur.id);
        prefs.titleId=titles[(idx+1)%titles.length].id;
        savePrefs();
        updateUI();
      }
      return;
    }
    if(action==='distill')return showConfirm('蒸馏到下一代？','Token、任务等级、关卡与本代训练将重置；模型、任务解锁与权重永久保留。',()=>applyControl(()=>{if(distill(s))showNotice(`蒸馏完成！第 ${s.generation} 代已上线，可点击「📸 战报」生成本代战报卡。`);}));
    if(action==='share-report'){openShareModal();return;}
    if(action==='close-share'){closeShareModal();return;}
    if(action==='share-roll'){shareRoll++;setShareFeedback('');renderSharePreview();return;}
    if(action==='share-copy'){copySharePng();return;}
    if(action==='share-download'){downloadSharePng();return;}
    if(action==='drawer'){openDrawer(t.dataset.drawer);return;}
    if(action==='close-drawer'){closeDrawer();return;}
    if(action==='save'){
      if(held)tick();try{const text=makeSave(s,wall),url=win.URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=doc.createElement('a');a.href=url;a.download='token-war-save.json';a.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);}catch(err){showNotice(err.message);}return;
    }
    if(action==='import'){if(!held)return showNotice('请先在当前页面取得运行权。');$('[data-role=file]').click();return;}
    if(action==='reset')return showConfirm('重置当前设备的游戏进度？','此操作只重置 Token War，不影响 DSH 或任何工作文件。当前进度会保留在自动备份中，建议先导出存档。',()=>applyControl(()=>{s=createGame();wall=Date.now();}));
    if(action==='cancel'){closeConfirm();return;}
    if(action==='confirm'){const callback=requestConfirm;closeConfirm(false);callback?.();return;}
    if(action==='quality'){fps=fps===12?24:fps===24?6:12;updateUI();return;}
    if(action==='dismiss'){showNotice('');return;}
    if(action==='dismiss-session'){dismissedSession=hostNotice?.text||'';renderRail();return;}
    if(action==='takeover'){claim();return;}
    if(action==='session'){hostNotice?.open?.();return;}
  }
  function onChange(e){
    const control=e.target.dataset.control;
    if(control)return applyControl(()=>{if(control.indexOf('distill')>=0)s.autoDistill=e.target.checked;else s.auto=e.target.checked;});
    if(e.target.dataset.role==='file'){
      const f=e.target.files[0];e.target.value='';if(!f)return;
      if(f.size>200000){showNotice('存档超过大小限制。');return;}
      f.text().then(text=>{
        if(disposed)return;const loaded=readSave(text);if(loaded.savedAt>Date.now()+300000)throw Error('存档时间明显在未来，请检查设备时钟。');
        pendingImport=loaded;showConfirm('导入存档？',`将切换到第 ${loaded.state.generation} 代、最高 ${loaded.state.maxStage} 关。当前存档会保留一份自动备份。`,()=>{
          if(!held||!pendingImport)return;clearSchedules();++epoch;s=pendingImport.state;wall=pendingImport.savedAt;pendingImport=null;catching=false;save(true);
          if(s.paused){wall=Math.max(wall,Date.now());updateUI();draw(performance.now());scheduleLogic();}else beginCatchup(offlineElapsed(wall,Date.now()));
        });
      }).catch(err=>showNotice('导入失败，原进度未改变：'+err.message));
    }
  }
  function onResize(){if(disposed)return;relayout();visibility();}
  function onKey(e){
    const ae=doc.activeElement;
    if(ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.tagName==='SELECT'||ae.isContentEditable))return;
    if(e.key!=='Escape')return;
    if(!UI.confirm.hidden){closeConfirm();return;}
    if(shareOpen){closeShareModal();return;}
    if(drawerOpen)closeDrawer();
  }
  function updateSessionNotice(notice){hostNotice=notice;renderRail();}
  root.addEventListener('click',onClick);root.addEventListener('change',onChange);doc.addEventListener('keydown',onKey);
  doc.addEventListener('visibilitychange',visibility);win.addEventListener('pagehide',deactivate);win.addEventListener('storage',onStorage);
  const observer=typeof win.IntersectionObserver==='function'?new win.IntersectionObserver(entries=>{intersecting=entries[0]?.isIntersecting!==false;visibility();}):null;observer?.observe(root);
  const resize=typeof win.ResizeObserver==='function'?new win.ResizeObserver(()=>{relayout();visibility();}):null;resize?.observe(root);
  win.addEventListener('resize',onResize);
  // Expose read-only diagnostics useful for integration tests; no cheat controls.
  root.tokenWar={
    getSnapshot:()=>JSON.parse(makeSave(s,wall)),
    getDiagnostics:()=>({...renderStats,timers:[drawTimer,logicTimer,catchTimer,raf].filter(Boolean).length,fps,taskRows,armyRows}),
    getLayoutMetrics:()=>{const sc=doc.scrollingElement,aw=root.clientWidth,ah=root.clientHeight;return {
      appW:aw,appH:ah,appScrollW:root.scrollWidth,appScrollH:root.scrollHeight,
      docW:sc?sc.clientWidth:0,docH:sc?sc.clientHeight:0,docScrollW:sc?sc.scrollWidth:0,docScrollH:sc?sc.scrollHeight:0,
      overflowX:root.scrollWidth>root.clientWidth,overflowY:root.scrollHeight>root.clientHeight,
      /* 兼容旧字段；语义统一为插件根（不再混入 document） */ w:aw,h:ah,scrollW:root.scrollWidth,scrollH:root.scrollHeight,clientW:aw,clientH:ah,
      size:root.dataset.size,heightClass:root.dataset.h,battleH:layout.battleH,taskRows,armyRows}},
    updateSessionNotice
  };
  visible=doc.visibilityState!=='hidden'&&root.getClientRects().length>0;
  renderPanels();relayout();updateSessionNotice(hostNotice);draw(performance.now());if(visible)claim();
  return {updateSessionNotice,dispose(){if(disposed)return;deactivate(true);disposed=true;visible=false;observer?.disconnect();resize?.disconnect();root.removeEventListener('click',onClick);root.removeEventListener('change',onChange);doc.removeEventListener('keydown',onKey);doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('pagehide',deactivate);win.removeEventListener('storage',onStorage);win.removeEventListener('resize',onResize);canvas.width=canvas.height=0;closeShareModal();clips.clear();images.clear();loadPromises.clear();logoImages.clear();logoPromises.clear();root.tokenWar=undefined;root.innerHTML='';root.classList.remove('tw-app');}};
}
