import {CATALOG,ROSTER} from './config.js';
import {drawFrame} from './animation.js';
import {format} from './amount.js';

export const SHARE_CARD_WIDTH = 760;
export const SHARE_CARD_HEIGHT = 456;

const VENDOR_COLORS = {
  chatgpt:'#cfbbe9',deepseek:'#6ec5ff',claude:'#e3a06a',gemini:'#bc9df8',
  qwen:'#8fabed',doubao:'#f2a7c3',glm:'#79d8c4',grok:'#d6d2c4',kimi:'#e9c17a',minimax:'#ff8a7a'
};
const VENDOR_SHORT = {
  deepseek:'DS',chatgpt:'OA',claude:'CL',gemini:'GE',
  qwen:'QW',doubao:'DB',glm:'GL',grok:'GK',kimi:'KM',minimax:'MM'
};
const FONT_SANS = "'PingFang SC','Heiti SC','Hiragino Sans GB',-apple-system,BlinkMacSystemFont,sans-serif";
const FONT_MONO = "'SFMono-Regular',Menlo,Monaco,Consolas,monospace";

function isDrawable(img) {
  if (!img) return false;
  if (img.complete === false) return false;
  if (typeof img.naturalWidth === 'number' && img.naturalWidth <= 0) return false;
  return true;
}

function lookupAsset(bag, key) {
  if (!bag || !key) return null;
  if (typeof bag.get === 'function') return bag.get(key) || null;
  return bag[key] || null;
}

export function truncateCanvasText(ctx, text, maxWidth) {
  const raw = String(text ?? '');
  if (!raw || maxWidth <= 0) return '';
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let out = raw;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

export function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!raw || maxWidth <= 0 || maxLines <= 0) return [];
  const lines = [];
  let line = '';
  for (const ch of raw) {
    const next = line + ch;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      if (lines.length === maxLines - 1) {
        lines.push(truncateCanvasText(ctx, next, maxWidth));
        return lines;
      }
      lines.push(line || ch);
      line = line ? ch : '';
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFallbackEmblem(ctx, x, y, r, vendor, accent) {
  ctx.save();
  ctx.fillStyle = '#1D2230';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(r * 0.72)}px ${FONT_MONO}`;
  ctx.fillText(VENDOR_SHORT[vendor] || 'AI', x, y + 1);
  ctx.restore();
}

function drawSpotlightCard(ctx, box, opts) {
  const { x, y, w, h } = box;
  const { badge, subMetric, vendor, vendorName, bottomSub, accent, fill, charImg, logoImg, emptyText } = opts;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = accent;
  ctx.stroke();

  // Header pill & metric
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = accent;
  ctx.font = `800 11px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, badge, w - 20), x + 10, y + 20);

  ctx.fillStyle = '#E9E3D6';
  ctx.font = `600 10px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, subMetric, w - 20), x + 10, y + 36);

  // Spotlight ellipse
  const cx = x + w / 2;
  const groundY = y + 136;
  ctx.fillStyle = '#090B10';
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 2, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent + '55';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Pixel character or geometric fallback
  const character = vendor ? CATALOG.characters.find(c => c.id === vendor) : null;
  if (vendor && character && isDrawable(charImg)) {
    const bounds = character.renderBounds || [0, 0, 192, 192];
    const contentH = Math.max(1, bounds[3] - bounds[1]);
    const targetH = 82;
    const scaleC = targetH / contentH;
    const originX = cx - ((bounds[0] + bounds[2]) / 2) * scaleC;
    const originY = groundY - bounds[3] * scaleC;
    ctx.imageSmoothingEnabled = false;
    drawFrame(ctx, charImg, CATALOG, 0, originX + CATALOG.anchorPx[0] * scaleC, originY + CATALOG.anchorPx[1] * scaleC, scaleC);
    ctx.imageSmoothingEnabled = true;
  } else if (vendor) {
    drawFallbackEmblem(ctx, cx, groundY - 44, 28, vendor, accent);
  } else {
    drawFallbackEmblem(ctx, cx, groundY - 44, 26, '', accent);
  }

  // Optional corner vendor logo
  if (isDrawable(logoImg)) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(logoImg, x + w - 26, y + 10, 16, 16);
    ctx.restore();
  }

  // Bottom labels
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F1EDE2';
  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, vendorName || emptyText || '虚位以待', w - 16), cx, y + h - 24);
  ctx.fillStyle = '#B0ACA0';
  ctx.font = `500 10px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, bottomSub || '', w - 16), cx, y + h - 9);
  ctx.restore();
}

function drawStatTile(ctx, x, y, w, h, label, mainText, subText, accent, badgeText = '') {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  roundRectPath(ctx, x, y, w, h, 5);
  ctx.fillStyle = '#151820';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#3A3D46';
  ctx.stroke();

  // Top accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(x + 1, y + 1, w - 2, 3);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9AA4B2';
  ctx.font = `700 10px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, label, w - 58), x + 11, y + 23);

  if (badgeText) {
    ctx.font = `800 9px ${FONT_MONO}`;
    const bw = Math.min(46, ctx.measureText(badgeText).width + 10);
    const bx = x + w - bw - 9;
    roundRectPath(ctx, bx, y + 11, bw, 15, 2);
    ctx.fillStyle = '#E74438';
    ctx.fill();
    ctx.fillStyle = '#FFF5F4';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, bx + bw / 2, y + 22);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#F1EDE2';
  ctx.font = `800 18px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, mainText, w - 20), x + 11, y + 60);

  ctx.fillStyle = accent;
  ctx.font = `600 10.5px ${FONT_SANS}`;
  const subLines = wrapCanvasText(ctx, subText, w - 20, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, x + 11, y + 84 + idx * 15);
  });
  ctx.restore();
}

/** Render a crisp 2x cyber share card (760x456 CSS logical px) onto canvas. */
export function renderShareCard(canvas, report, assets = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') throw new TypeError('Invalid canvas');
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');

  const charBag = assets?.characters || assets;
  const logoBag = assets?.logos || null;

  ctx.save();
  if (typeof ctx.setTransform === 'function') ctx.setTransform(2, 0, 0, 2, 0, 0);
  else if (typeof ctx.scale === 'function') ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = true;

  // 1. Cyber Dark Ink Background + Grid
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0E0F14');
  bg.addColorStop(1, '#141722');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#ffffff0a';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 24) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 24) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  // Outer Manual Frame
  ctx.strokeStyle = '#E9E3D6';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.strokeStyle = '#3A3D46';
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // 2. Top Bar: Brand + Gen/Title on left, tilted Stamp on right
  ctx.fillStyle = '#4D6BFE';
  roundRectPath(ctx, 22, 20, 108, 20, 3);
  ctx.fill();
  ctx.fillStyle = '#0E0F12';
  ctx.font = `800 10.5px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('TOKEN WAR v1.0', 76, 34);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#46E3D2';
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillText(`${report.generationText} · ${report.counts.modelsOwned}/${report.counts.modelsTotal} MODELS`, 138, 34);

  ctx.fillStyle = '#F1EDE2';
  ctx.font = `800 20px ${FONT_SANS}`;
  const headline = `Gen.${report.generation} · ${report.title?.name || 'Prompt 实习生'}`;
  ctx.fillText(truncateCanvasText(ctx, headline, 430), 22, 62);

  ctx.fillStyle = '#B0ACA0';
  ctx.font = `600 11px ${FONT_SANS}`;
  ctx.fillText(
    truncateCanvasText(ctx, `历史最高 Stage ${report.maxStage} · 已完成 ${report.distillCount} 次蒸馏 · 里程碑加成 ${report.milestoneBonusText}`, 430),
    22,
    80
  );

  // Tilted double-line stamp (-3deg)
  ctx.save();
  ctx.translate(604, 51);
  ctx.rotate((-3 * Math.PI) / 180);
  roundRectPath(ctx, -130, -30, 260, 60, 4);
  ctx.fillStyle = '#221318';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E74438';
  ctx.stroke();
  roundRectPath(ctx, -125, -25, 250, 50, 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#E9C17A';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FF8A7A';
  ctx.font = `800 9px ${FONT_SANS}`;
  ctx.fillText('◆ 包工头成分鉴定 ◆', 0, -11);
  ctx.fillStyle = '#FFE0A3';
  ctx.font = `800 13px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, report.stamp?.title || '侧边栏摸鱼总包工头', 234), 0, 7);
  ctx.fillStyle = '#E4C3BD';
  ctx.font = `500 9px ${FONT_SANS}`;
  ctx.fillText(truncateCanvasText(ctx, report.stamp?.subtitle || '', 234), 0, 20);
  ctx.restore();

  // 3. Middle Left: 「工位公开处刑台」
  ctx.save();
  roundRectPath(ctx, 20, 94, 408, 260, 5);
  ctx.fillStyle = '#12151D';
  ctx.fill();
  ctx.strokeStyle = '#3A3D46';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#E9E3D6';
  ctx.font = `800 11.5px ${FONT_SANS}`;
  ctx.fillText('工位公开处刑台', 32, 113);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#46E3D2';
  ctx.font = `700 10.5px ${FONT_SANS}`;
  ctx.fillText(`已集结 ${report.counts.vendorsOwned}/${report.counts.vendorsTotal} 大厂`, 416, 113);
  ctx.restore();

  const mvp = report.mvp;
  const slacker = report.slacker;

  drawSpotlightCard(ctx, { x: 30, y: 122, w: 188, h: 186 }, {
    badge: '👑 头号牛马',
    subMetric: mvp ? `扛下 ${mvp.sharePercentText} 脏活` : '军团待招募',
    vendor: mvp?.vendor || '',
    vendorName: mvp?.vendorName || '暂无模型',
    bottomSub: mvp ? `${mvp.topModelName} · ${mvp.powerText}` : '先开启自动招募吧',
    accent: '#E9C17A',
    fill: '#1B1813',
    charImg: mvp ? lookupAsset(charBag, mvp.vendor) : null,
    logoImg: mvp ? lookupAsset(logoBag, mvp.vendor) : null,
    emptyText: '暂无主力'
  });

  drawSpotlightCard(ctx, { x: 230, y: 122, w: 188, h: 186 }, slacker ? {
    badge: '🐟 边缘气氛组',
    subMetric: `出力 ${slacker.sharePercentText} · 围观喊666`,
    vendor: slacker.vendor,
    vendorName: slacker.vendorName,
    bottomSub: `${slacker.topModelName} · ${slacker.powerText}`,
    accent: '#46E3D2',
    fill: '#131B22',
    charImg: lookupAsset(charBag, slacker.vendor),
    logoImg: lookupAsset(logoBag, slacker.vendor),
  } : {
    badge: '🌱 全村独苗',
    subMetric: '单枪匹马踩缝纫机中',
    vendor: '',
    vendorName: mvp ? `${mvp.vendorName} 独撑全局` : '尚未开张',
    bottomSub: mvp ? '再招 1 家即可开启拉踩' : '等待招募第一台模型',
    accent: '#46E3D2',
    fill: '#131B22',
    charImg: null,
    logoImg: null,
    emptyText: '独苗模式'
  });

  // Mini lineup strip at bottom of stage box
  ctx.save();
  const stripX = 30, stripY = 316, stripW = 388, stripH = 28;
  roundRectPath(ctx, stripX, stripY, stripW, stripH, 3);
  ctx.fillStyle = '#0D1016';
  ctx.fill();
  ctx.strokeStyle = '#2A2E3A';
  ctx.stroke();

  const lineup = report.lineup || [];
  if (lineup.length === 0) {
    ctx.fillStyle = '#7F8694';
    ctx.font = `600 10px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('暂无已集结厂商', stripX + stripW / 2, stripY + 18);
  } else {
    const gap = 4;
    const chipW = Math.min(36, (stripW - 10 - gap * (lineup.length - 1)) / lineup.length);
    lineup.slice(0, 10).forEach((row, idx) => {
      const cx = stripX + 5 + idx * (chipW + gap);
      const vc = VENDOR_COLORS[row.vendor] || '#E9E3D6';
      roundRectPath(ctx, cx, stripY + 4, chipW, 20, 2);
      ctx.fillStyle = '#181C26';
      ctx.fill();
      ctx.strokeStyle = vc;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = vc;
      ctx.font = `800 8.5px ${FONT_MONO}`;
      ctx.fillText(VENDOR_SHORT[row.vendor] || row.vendor.slice(0, 2).toUpperCase(), cx + chipW / 2, stripY + 17);
    });
  }
  ctx.restore();

  // 4. Middle Right: 4 Stat Cards
  const c = report.counts;
  drawStatTile(
    ctx, 440, 94, 145, 125,
    '当前推进',
    `STAGE ${report.stage}`,
    report.isBoss && report.boss ? `最高 Stage ${report.maxStage} · ${report.boss.name}` : `历史最高 Stage ${report.maxStage}`,
    report.isBoss ? '#FF8A7A' : '#46E3D2',
    report.isBoss ? 'BOSS' : ''
  );
  drawStatTile(
    ctx, 595, 94, 145, 125,
    '总算力 / 产出',
    `${report.totalPowerText}`,
    `每秒产出 +${report.incomeText}/s`,
    '#4D6BFE'
  );
  drawStatTile(
    ctx, 440, 229, 145, 125,
    '军团构筑',
    `${c.modelsOwned} / ${c.modelsTotal}`,
    `羁绊 ${c.bondsActive}/${c.bondsTotal} · 连携 ${c.combosActive}/${c.combosTotal}`,
    '#E9C17A'
  );
  drawStatTile(
    ctx, 595, 229, 145, 125,
    '图鉴与毕业',
    `${c.eventsSeen} / ${c.eventsTotal}`,
    `毕业里程碑 ${c.milestonesUnlocked}/${c.milestonesTotal} (${report.milestoneBonusText})`,
    '#A5F0DF'
  );

  // 5. Bottom Quote Terminal Box + Footer Pill
  ctx.save();
  roundRectPath(ctx, 20, 364, 720, 54, 4);
  ctx.fillStyle = '#12151C';
  ctx.fill();
  ctx.strokeStyle = '#3A3D46';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#46E3D2';
  ctx.fillRect(21, 365, 4, 52);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F1EDE2';
  ctx.font = `600 11.5px ${FONT_SANS}`;
  const quoteLines = wrapCanvasText(ctx, `💬 ${report.quote || ''}`, 690, 2);
  quoteLines.forEach((line, i) => {
    ctx.fillText(line, 34, quoteLines.length === 1 ? 395 : 386 + i * 18);
  });

  // Footer
  ctx.fillStyle = '#9AA4B2';
  ctx.font = `600 10px ${FONT_SANS}`;
  ctx.fillText('Token War v1.0 · DSH 侧边栏摸鱼小游戏', 22, 437);

  ctx.font = `700 9.5px ${FONT_MONO}`;
  const pkgLabel = 'dsh-plugin-token-war';
  const pw = ctx.measureText(pkgLabel).width + 16;
  roundRectPath(ctx, W - 20 - pw, 424, pw, 18, 9);
  ctx.fillStyle = '#1B1F2B';
  ctx.fill();
  ctx.strokeStyle = '#4D6BFE';
  ctx.stroke();
  ctx.fillStyle = '#DCE3FF';
  ctx.textAlign = 'center';
  ctx.fillText(pkgLabel, W - 20 - pw / 2, 436);
  ctx.restore();

  ctx.restore();
  return canvas;
}
