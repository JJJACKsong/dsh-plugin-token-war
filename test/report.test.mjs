import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../lib/game.js';
import {fromLog} from '../lib/amount.js';
import {ROSTER,EVENTS} from '../lib/config.js';
import {buildShareReport} from '../lib/report.js';

test('buildShareReport handles empty models state cleanly',()=>{
  const s=createGame();
  s.models=[];
  const r=buildShareReport(s);
  assert.equal(r.mvp,null);
  assert.equal(r.slacker,null);
  assert.deepEqual(r.lineup,[]);
  assert.equal(r.counts.vendorsOwned,0);
  assert.equal(r.counts.modelsOwned,0);
  assert.equal(r.stamp.id,'rookie-slacker');
  assert.ok(r.quotes.length>=8);
  assert.ok(new Set(r.quotes).size>=8);
});

test('buildShareReport handles single-vendor solo state with null slacker',()=>{
  const s=createGame();
  const r=buildShareReport(s);
  assert.equal(r.counts.vendorsOwned,1);
  assert.equal(r.mvp.vendor,'deepseek');
  assert.equal(r.mvp.sharePercentText,'100%');
  assert.equal(r.slacker,null);
  assert.ok(r.quotes.some(q=>q.includes('独苗')));
  assert.equal(r.stamp.id,'rookie-slacker');
});

test('buildShareReport computes mvp/slacker and stamps across build archetypes',()=>{
  // pure-blood (>= 65%)
  const pure=createGame();
  pure.maxStage=60;
  pure.models=['dsv41flash','dsv4proga','gpt35'];
  const rPure=buildShareReport(pure);
  assert.equal(rPure.mvp.vendor,'deepseek');
  assert.equal(rPure.slacker.vendor,'chatgpt');
  assert.ok(rPure.mvp.shareRatio>=0.65);
  assert.equal(rPure.stamp.id,'pure-blood');

  // classic dual-vendor pairs (equal tier power, both < 65%)
  const dualCases=[
    {models:['dsv41flash','dsv4proga','fable5','gpt35'],stamp:'dual-claude-deepseek'},
    {models:['dsv41flash','gpt4o','fable5','gemini15'],stamp:'dual-openai-claude'},
    {models:['dsv41flash','dsv4proga','qwen38a95b','gpt35'],stamp:'dual-qwen-deepseek'},
    {models:['dsv41flash','gemini4neon','fable5','gpt35'],stamp:'dual-gemini-claude'},
  ];
  for(const tc of dualCases){
    const s=createGame();s.maxStage=60;s.models=tc.models;
    const rep=buildShareReport(s);
    assert.equal(rep.stamp.id,tc.stamp,`expected ${tc.stamp}, got ${rep.stamp.id}`);
  }

  // water-balancer (10 vendors, mvp < 25%)
  const balanced=createGame();
  balanced.maxStage=80;
  balanced.models=['dsv41flash','dsv4proga','gpt4o','fable5','gemini4neon','qwen38a95b','doubao4ultra','glm6','grok5','kimik3turbo','minimaxm3'];
  const rBal=buildShareReport(balanced);
  assert.equal(rBal.counts.vendorsOwned,10);
  assert.ok(rBal.mvp.shareRatio<0.25);
  assert.equal(rBal.stamp.id,'water-balancer');

  // sidebar-foreman fallback
  const fb=createGame();
  fb.maxStage=30;
  fb.models=['dsv41flash','gpt4o','grok5'];
  assert.equal(buildShareReport(fb).stamp.id,'sidebar-foreman');
});

test('buildShareReport reflects Boss stage, veteran miner, hex warlord, and roll cycling',()=>{
  const bossState=createGame();
  bossState.stage=10;bossState.maxStage=10;bossState.generation=6;bossState.distillCount=5;
  const rBoss=buildShareReport(bossState);
  assert.equal(rBoss.isBoss,true);
  assert.ok(rBoss.boss&&rBoss.boss.name&&rBoss.boss.taunt);
  assert.equal(rBoss.stamp.id,'veteran-miner');
  assert.ok(rBoss.quotes.some(q=>q.includes(rBoss.boss.name)));

  const full=createGame();
  full.maxStage=500;full.stage=500;full.generation=6;full.distillCount=5;
  full.models=ROSTER.models.map(m=>m.id);
  full.seenEvents=EVENTS.map(e=>e.id);
  const rFull=buildShareReport(full,{preferredTitleId:'cyber-chronicler'});
  assert.equal(rFull.stamp.id,'hex-warlord');
  assert.equal(rFull.title.id,'cyber-chronicler');
  assert.equal(rFull.counts.modelsOwned,60);
  assert.equal(rFull.counts.eventsSeen,70);
  assert.equal(rFull.counts.combosActive,30);
  assert.equal(rFull.counts.bondsActive,13);
  assert.equal(rFull.counts.milestonesUnlocked,5);
  assert.ok(rFull.milestoneBonusText!=='×1');

  const seenQuotes=new Set();
  for(let roll=0;roll<rFull.quotes.length;roll++){
    seenQuotes.add(buildShareReport(full,{roll}).quote);
  }
  assert.equal(seenQuotes.size,rFull.quotes.length);
  assert.equal(buildShareReport(full,{roll:-1}).quote,rFull.quotes[rFull.quotes.length-1]);
});

test('buildShareReport formats tiny non-zero shareRatio (< 0.001) as <0.1%',()=>{
  const s=createGame();
  s.models=['dsv41flash','dsv4proga','glm5'];
  s.weights=fromLog(100);
  const r=buildShareReport(s);
  assert.equal(r.mvp.vendor,'deepseek');
  assert.equal(r.slacker.vendor,'glm');
  assert.ok(r.slacker.shareRatio<0.001);
  assert.equal(r.slacker.sharePercentText,'<0.1%');

  // Even when extreme power disparity underflows ratio() to 0, non-zero vendor power shows <0.1%
  const extreme=createGame();
  extreme.models=['dsv41flash','dsv4proga','glm5'];
  extreme.event={id:'ds-open-architecture',until:30000};
  extreme.weights=[1,500];
  // Construct huge power disparity via event/models: deepseek >> glm
  // When deepseek has > 1e330x power of glm (here test direct < 0.001 via training/weights + verify underflow guard)
  const tiny=buildShareReport({...extreme,models:['dsv41flash','dsv4proga','glm5']});
  assert.equal(tiny.slacker.sharePercentText,'<0.1%');
});
