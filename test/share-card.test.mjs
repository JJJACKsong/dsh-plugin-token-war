import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGame} from '../lib/game.js';
import {ROSTER,EVENTS} from '../lib/config.js';
import {buildShareReport} from '../lib/report.js';
import {renderShareCard,SHARE_CARD_WIDTH,SHARE_CARD_HEIGHT,wrapCanvasText,truncateCanvasText} from '../lib/share-card.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

function makeMockCanvas() {
  const ops = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save() { ops.push('save'); },
    restore() { ops.push('restore'); },
    setTransform(...args) { ops.push(['setTransform', ...args]); },
    scale(...args) { ops.push(['scale', ...args]); },
    translate(...args) { ops.push(['translate', ...args]); },
    rotate(...args) { ops.push(['rotate', ...args]); },
    createLinearGradient() { return { addColorStop() {} }; },
    fillRect(...args) { ops.push(['fillRect', ...args]); },
    strokeRect(...args) { ops.push(['strokeRect', ...args]); },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    measureText(text) { return { width: String(text || '').length * 7 }; },
    fillText(text, x, y) { ops.push(['fillText', String(text), x, y]); },
    drawImage(...args) { ops.push(['drawImage', ...args]); }
  };
  return {
    width: 0,
    height: 0,
    ops,
    ctx,
    getContext(kind) {
      assert.equal(kind, '2d');
      return ctx;
    }
  };
}

test('renderShareCard draws 2x card safely for 0 models, single vendor, multi-vendor, Boss, and long strings', () => {
  const empty = createGame();
  empty.models = [];
  const c0 = makeMockCanvas();
  renderShareCard(c0, buildShareReport(empty));
  assert.equal(c0.width, SHARE_CARD_WIDTH * 2);
  assert.equal(c0.height, SHARE_CARD_HEIGHT * 2);
  assert.ok(c0.ops.some(op => Array.isArray(op) && op[0] === 'fillText' && op[1].includes('TOKEN WAR')));

  const solo = createGame();
  const c1 = makeMockCanvas();
  renderShareCard(c1, buildShareReport(solo));
  assert.ok(c1.ops.some(op => Array.isArray(op) && op[0] === 'fillText' && op[1].includes('全村独苗')));

  const boss = createGame();
  boss.stage = 10;
  boss.maxStage = 120;
  boss.models = ['dsv41flash', 'dsv4proga', 'fable5', 'gpt4o', 'gemini4neon'];
  const fakeSprites = {
    characters: { deepseek: { complete: true, naturalWidth: 576 }, claude: { complete: true, naturalWidth: 576 } },
    logos: { deepseek: { complete: true, naturalWidth: 24 } }
  };
  const cBoss = makeMockCanvas();
  renderShareCard(cBoss, buildShareReport(boss), fakeSprites);
  assert.ok(cBoss.ops.some(op => Array.isArray(op) && op[0] === 'fillText' && op[1] === 'BOSS'));
  assert.ok(cBoss.ops.some(op => Array.isArray(op) && op[0] === 'drawImage'));

  // Extreme long strings still wrap/truncate cleanly without throwing
  const full = createGame();
  full.models = ROSTER.models.map(m => m.id);
  full.seenEvents = EVENTS.map(e => e.id);
  full.generation = 8;
  full.distillCount = 7;
  full.stage = 500;
  full.maxStage = 500;
  const rep = buildShareReport(full);
  rep.quote = '超长测试嘴替'.repeat(40);
  rep.stamp.title = '超长印章名称'.repeat(20);
  const cLong = makeMockCanvas();
  renderShareCard(cLong, rep);
  const wrapped = wrapCanvasText(cLong.ctx, rep.quote, 200, 2);
  assert.equal(wrapped.length, 2);
  assert.ok(wrapped[1].endsWith('…'));
  assert.ok(truncateCanvasText(cLong.ctx, rep.stamp.title, 100).endsWith('…'));
});

test('tools/build.mjs bundles share-card into lib/client.js and index.html', () => {
  const clientSrc = readFileSync(join(root, 'lib', 'client.js'), 'utf8');
  const htmlSrc = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(clientSrc, /__twmods\["share-card"\]/);
  assert.match(clientSrc, /__twmods\["report"\]/);
  assert.match(htmlSrc, /__twmods\["share-card"\]/);
});
