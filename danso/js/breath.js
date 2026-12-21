/* =========================================================
   단소 단짝 — 긴 소리 내기 (호흡 연습)
   들이마시기(3초) → 불기: 한 음이 이어지는 시간과 고르기를 잼
   ========================================================= */
import { NOTES, ORDER, getSetting, setSetting } from './data.js';
import { onPitch, muteFor, mic } from './pitch.js';
import { chime } from './sound.js';
import { fingeringSVG } from './fingering.js';
import { $, toast, fitCanvas } from './ui.js';
import { award, stat } from './game.js';

let target = 'any', phase = 'idle', timers = [], t0 = 0, lastSound = 0, waitStart = 0, samples = [], noteKey = null, offKey = 0;
const GOALS = [5, 10, 15, 20];
let best = getSetting('breathBest', {});
const hooks = { ensureMic:null };
export function breathHooks(h) { Object.assign(hooks, h); }

function renderBtns() {
  const box = $('breathBtns'); box.innerHTML = '';
  [['any', '아무 음', ''], ...ORDER.filter(k => k !== '남').map(k => [k, k, NOTES[k].hanja])].forEach(([k, l, s]) => {
    const b = document.createElement('button'); b.innerHTML = l + (s ? `<small>${s}</small>` : '');
    b.classList.toggle('on', target === k);
    b.onclick = () => { if (phase !== 'idle') return; target = k; renderBtns(); renderSide(); };
    box.appendChild(b);
  });
}
function renderSide() {
  $('bFing').innerHTML = target === 'any' ? '' : fingeringSVG(target);
  const b = best[target];
  $('bBest').innerHTML = `내 최고 기록 (${target === 'any' ? '아무 음' : target}) : <b>${b ? b.toFixed(1) + '초' : '없음'}</b>`;
}
function setCircle(cls, msg) { const c = $('bCircle'); c.className = 'circle ' + (cls || ''); $('bMsg').innerHTML = msg; }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

async function start() {
  if (phase !== 'idle') { finish('stop'); return; }
  if (!(await hooks.ensureMic())) return;
  samples = []; noteKey = null; $('bResult').innerHTML = ''; drawGraph();
  phase = 'in'; $('bStart').textContent = '■ 그만';
  $('bTime').textContent = '0.0';
  let n = 3;
  const step = () => {
    if (phase !== 'in') return;
    if (n === 0) {
      phase = 'wait'; waitStart = performance.now(); muteFor(350); chime('go');
      setCircle('blow', '후~ 길게 불어요!'); return;
    }
    muteFor(300); chime('breathIn');
    setCircle('in', `코로 숨을 깊게 들이마셔요<br><b style="font-size:2em">${n}</b>`); n--;
    later(step, 1000);
  };
  step();
}
function finish(why) {
  clearTimers();
  const wasBlow = phase === 'blow';
  phase = 'idle'; $('bStart').textContent = '▶ 시작';
  if (!wasBlow) { setCircle('', why === 'stop' ? '멈췄어요' : '소리가 나지 않았어요. 다시 해 봐요'); return; }
  const dur = (lastSound - t0) / 1000;
  $('bTime').textContent = dur.toFixed(1);
  const cs = samples.map(s => s.c).filter(c => c !== null).sort((a, b) => a - b);
  const med = cs.length ? cs[cs.length >> 1] : 0;
  const steady = cs.length ? Math.round(cs.filter(c => Math.abs(c - med) <= 20).length / cs.length * 100) : 0;
  const k = target;
  const isBest = !best[k] || dur > best[k];
  if (isBest && dur >= 1) { best[k] = dur; setSetting('breathBest', best); }
  if (dur >= 1) { award('breath', Math.min(20, Math.floor(dur)) + (isBest ? 10 : 0), isBest ? '긴 소리 새 기록' : '긴 소리'); stat('breathBest', Math.round(dur * 10) / 10, 'max'); }
  const badges = GOALS.map(g => `<span class="badge ${dur >= g ? 'got' : ''}">${g}초</span>`).join('');
  const word = steady >= 80 ? '아주 고르게 불었어요' : steady >= 55 ? '꽤 고르게 불었어요' : '소리가 많이 흔들렸어요 — 같은 세기로 가늘게 불어 봐요';
  $('bResult').innerHTML = `<h3>${isBest && dur >= 1 ? '🏆 새 기록! ' : ''}${dur.toFixed(1)}초 동안 불었어요${noteKey ? ` (${noteKey})` : ''}</h3>
    <div class="badges">${badges}</div><p>고르기: <b>${steady}점</b> — ${word}${why === 'changed' ? '<br><span class="hint">중간에 다른 음으로 바뀌어서 멈췄어요</span>' : ''}</p>`;
  setCircle('', dur >= 10 ? '대단해요! 🎉' : '잘했어요! 한 번 더?');
  if (dur >= 5) { muteFor(800); chime(dur >= 10 ? 'win' : 'ok'); }
  renderSide();
}
function onR(r) {
  if (phase === 'wait') {
    const okKey = r.key && !r.high && (target === 'any' || r.key === target);
    if (r.stable && okKey) { phase = 'blow'; t0 = r.t; lastSound = r.t; noteKey = r.key; offKey = 0; samples = []; setCircle('blow', '좋아요, 계속!'); }
    else if (r.stable && r.key && target !== 'any' && r.key !== target) setCircle('blow', `지금은 ${r.key} 소리예요.<br>${target} 운지로 불어요`);
    else if (r.status === 'noise') setCircle('blow', '🌬️ 바람 소리만 나요');
    if (performance.now() - waitStart > 7000 && phase === 'wait') finish('none');
    return;
  }
  if (phase !== 'blow') return;
  const same = r.key === noteKey && !r.high;
  if (same) { lastSound = r.t; offKey = 0; samples.push({ t:r.t - t0, c:r.cents }); }
  else if (r.key && r.stable && !same) { offKey += 30; if (offKey > 300) { finish('changed'); return; } }
  const el = (r.t - t0) / 1000;
  $('bTime').textContent = el.toFixed(1);
  if (same) {
    const recent = samples.slice(-10).map(s => s.c), m = recent.reduce((a, b) => a + b, 0) / recent.length;
    $('bCircle').classList.toggle('wob', Math.abs(r.cents - m) > 25);
  }
  if (r.t - lastSound > 450) { finish('end'); return; }
  drawGraph();
}
function drawGraph() {
  const cv = $('bGraph'), d = fitCanvas(cv), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#e3f1ec'; g.fillRect(0, H / 2 - H * 0.18, W, H * 0.36);
  g.strokeStyle = '#1f7a45'; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  const span = Math.max(10, samples.length ? samples[samples.length - 1].t / 1000 + 1 : 10);
  g.fillStyle = '#a59e8f'; g.font = (12 * d) + 'px sans-serif';
  for (let s = 0; s <= span; s += 5) { const x = s / span * W; g.fillRect(x, H - 6 * d, d, 6 * d); g.fillText(s + '초', x + 3 * d, H - 8 * d); }
  if (!samples.length) return;
  const cs = samples.map(s => s.c), m = cs.slice(0, 15).reduce((a, b) => a + b, 0) / Math.min(15, cs.length);
  g.strokeStyle = '#b35a2c'; g.lineWidth = 3 * d; g.beginPath();
  samples.forEach((s, i) => { const x = s.t / 1000 / span * W, y = H / 2 - Math.max(-60, Math.min(60, s.c - m)) / 60 * (H / 2 - 6); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();
}
export function initBreath() { renderBtns(); renderSide(); drawGraph(); onPitch(onR); $('bStart').onclick = start; }
export function redrawBreath() { drawGraph(); }
export function stopBreath() { if (phase !== 'idle') finish('stop'); }
