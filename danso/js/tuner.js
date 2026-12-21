/* =========================================================
   단소 단짝 — 소리 점검 (지금 낸 음 · 음 높낮이 바늘 · 바람 소리/센 소리 알림 · 목표 음 연습)
   ========================================================= */
import { NOTES, ORDER } from './data.js';
import { onPitch, mic, muteFor } from './pitch.js';
import { chime } from './sound.js';
import { fingeringSVG, holesText } from './fingering.js';
import { $, fitCanvas } from './ui.js';
import { award, stat } from './game.js';
import { initMissions, setMissionsVisible } from './missions.js';
let mode = 'mission';

let target = null, holdMs = 0, lastT = 0, successes = 0, needRelease = false, visible = false;
const hist = [];               // {t, cents|null}
const probs = { noise:0, high:0, flat:0, sharp:0 };

const TIPS = {
  noise:'<b>바람 소리만 날 때</b> — 세게 불지 말고, 아랫입술을 취구에 살짝 대고 입김이 취구 끝(U자 홈)에 닿도록 단소 각도를 조금씩 바꿔 봐요.',
  high:'<b>높은 소리(삑)가 날 때</b> — 입김이 너무 세요. 숨을 부드럽고 가늘게 내보내요.',
  flat:'<b>음이 낮을 때</b> — 구멍이 손가락에 다 막혔는지 확인하고, 입김을 조금만 더 세게 해 봐요.',
  sharp:'<b>음이 높을 때</b> — 입김을 조금 부드럽게 하고, 막아야 할 구멍이 새지 않는지 봐요.',
  base:'<b>좋은 소리의 기본</b> — 허리를 펴고 어깨 힘을 빼요. 입술은 편하게 다물고(“음” 하듯), 같은 세기로 길게 불어요.',
};

function renderTargetBtns() {
  const box = $('targetBtns'); box.innerHTML = '';
  const add = (k, label, sub) => {
    const b = document.createElement('button'); b.innerHTML = `${label}${sub ? `<small>${sub}</small>` : ''}`;
    b.classList.toggle('on', target === k);
    b.onclick = () => { target = target === k ? null : k; holdMs = 0; successes = 0; renderTargetBtns(); renderTarget(); };
    box.appendChild(b);
  };
  ORDER.forEach(k => add(k, k, NOTES[k].hanja));
}
function renderTarget(r) {
  const box = $('targetBox');
  if (!target) { box.innerHTML = '<div class="tmsg hint">음을 고르면, 그 음을 제대로 내는지 확인해 줘요.</div>'; return; }
  const n = NOTES[target];
  let msg;
  if (!mic.on) msg = '🎤 위의 <b>마이크 켜기</b>를 눌러요';
  else if (!r || r.status === 'silent' || r.status === 'muted') msg = `<b>${target}</b>을(를) 불어 보세요<br><span class="hint">${holesText(target)}</span>`;
  else if (r.status === 'noise') msg = '🌬️ 바람 소리만 나요. 취구에 닿는 입김 각도를 바꿔 봐요';
  else if (r.key === target && !r.high) msg = holdMs > 0 ? `✅ 좋아요! 그대로 유지… ${(holdMs / 1000).toFixed(1)}초` : `✅ ${target} 소리가 나요!`;
  else if (r.key === target && r.high) msg = `⬆️ 한 옥타브 높게 났어요. 입김을 부드럽게!`;
  else msg = `지금은 <b>${r.high ? '청' : ''}${r.key}</b> 소리예요.<br>${target} 운지: <b>${holesText(target)}</b>`;
  box.innerHTML = `${fingeringSVG(target)}<div class="tmsg">${msg}</div><div class="cnt" title="성공 횟수">${successes ? '⭐×' + successes : ''}</div>`;
}

function drawGraph() {
  const cv = $('tGraph'), d = fitCanvas(cv), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#e3f1ec'; g.fillRect(0, H / 2 - H * 0.15, W, H * 0.3);
  g.strokeStyle = '#1f7a45'; g.lineWidth = 1.5 * d; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  const now = performance.now();
  g.strokeStyle = '#b35a2c'; g.lineWidth = 3 * d; g.beginPath(); let pen = false;
  hist.forEach(p => {
    const x = W - (now - p.t) / 5000 * W;
    if (p.c === null || x < 0) { pen = false; return; }
    const y = H / 2 - Math.max(-50, Math.min(50, p.c)) / 50 * (H / 2 - 4);
    if (!pen) { g.moveTo(x, y); pen = true; } else g.lineTo(x, y);
  });
  g.stroke();
}
function renderTips() {
  const order = Object.entries(probs).filter(([, v]) => v > 15).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const keys = [...order, 'base'].slice(0, 2);
  $('tTips').innerHTML = '<h3>도움말</h3><ul>' + keys.map(k => `<li>${TIPS[k]}</li>`).join('') + '</ul>';
}

function onR(r) {
  const dt = lastT ? Math.min(100, r.t - lastT) : 30; lastT = r.t;
  hist.push({ t:r.t, c:r.key && !r.high ? r.cents : null }); while (hist.length && r.t - hist[0].t > 5200) hist.shift();
  Object.keys(probs).forEach(k => probs[k] *= 0.995);
  const st = $('tStatus'), pin = $('tPin');
  $('tLvl').style.width = (r.level * 100) + '%';
  if (r.status === 'muted') return;
  let cls = '', text;
  if (r.status === 'silent') { text = mic.on ? '🎤 단소를 불어 보세요' : '마이크를 켜고 단소를 불어 보세요'; pin.classList.remove('on'); }
  else if (r.status === 'noise') { text = '🌬️ 바람 소리만 나요'; cls = 'bad'; probs.noise += 1; pin.classList.remove('on'); }
  else {
    const c = r.cents, ac = Math.abs(c);
    pin.classList.add('on'); pin.style.left = (50 + Math.max(-50, Math.min(50, c))) + '%';
    if (r.high) { text = '⬆️ 높은 소리 — 너무 세게 불었어요?'; cls = 'warn'; probs.high += 1; }
    else if (ac <= 15) { text = '✅ 맑은 소리! 음이 딱 맞아요'; cls = 'good'; }
    else if (ac <= 35) { text = c > 0 ? '조금 높아요' : '조금 낮아요'; cls = 'warn'; }
    else { text = c > 0 ? '음이 높아요 — 입김을 부드럽게' : '음이 낮아요 — 구멍이 새지 않는지 확인'; cls = 'bad'; probs[c > 0 ? 'sharp' : 'flat'] += 1; }
    if (r.stable) {
      $('tNote').innerHTML = `<b>${r.high ? '청' : ''}${r.key}</b><span>${NOTES[r.key].hanja}</span>`;
      if (visible) $('tFing').innerHTML = fingeringSVG(r.key, { high:r.high });
    }
  }
  st.className = 'tStatus ' + cls; st.textContent = text;

  /* 목표 음: 1.5초 유지하면 성공, 소리를 멈췄다가 다시 불어야 다음 성공 */
  if (target) {
    if (r.key === target && !r.high && r.stable && !needRelease) {
      holdMs += dt;
      if (holdMs >= 1500) { successes++; holdMs = 0; needRelease = true; muteFor(500); chime('ok'); award('tuner', 2, '목표 음 성공'); stat('notes', 1); }
    } else if (!r.key) { holdMs = 0; needRelease = false; }
    else if (r.key !== target) holdMs = 0;
    if (visible) renderTarget(r);
  }
  if (visible) drawGraph();
}

export function initTuner() {
  renderTargetBtns(); renderTarget(); renderTips(); initMissions();
  $('tModes').querySelectorAll('button').forEach(b => b.onclick = () => {
    mode = b.dataset.m;
    $('tModes').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    $('tmMission').hidden = mode !== 'mission'; $('tmTarget').hidden = mode !== 'target';
    if (mode !== 'target') { target = null; renderTargetBtns(); renderTarget(); }
    setMissionsVisible(visible && mode === 'mission');
  });
  onPitch(onR);
  setInterval(() => { if (visible) renderTips(); }, 2500);
}
export function setTunerVisible(v) { visible = v; setMissionsVisible(v && mode === 'mission'); if (v) { renderTarget(mic.last); drawGraph(); } }
