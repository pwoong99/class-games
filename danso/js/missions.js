/* =========================================================
   단소 단짝 — 낮은 소리·높은 소리 점검과 미션 (소리 점검 탭)
   낮은 소리(평취): 협~태를 부드러운 입김으로
   높은 소리(청, 역취): 같은 운지로 입김을 조금 세고 빠르게 → 한 옥타브 위
   한 음을 1.5초 이어서 내면 '낼 수 있음'으로 표시하고, 미션을 처음 성공하면 점수를 줘요.
   ========================================================= */
import { NOTES, ORDER } from './data.js';
import { onPitch, mic } from './pitch.js';
import { chime } from './sound.js';
import { $, toast } from './ui.js';
import { profile, award, save, onGame } from './game.js';

const HOLD = 1500;
export const MISSIONS = [
  { id:'low3',   title:'낮은 소리 3개 내기',        how:'낮은 소리 아무 음이나 3개를 1.5초씩 이어서 불어요', pts:10 },
  { id:'low7',   title:'낮은 소리 모두 내기',        how:'협부터 태까지 7음을 모두 낮은 소리로', pts:20 },
  { id:'hyeop3', title:'가장 낮은 협 3초 버티기',    how:'구멍을 모두 막고 입김을 아주 부드럽게 3초', pts:15 },
  { id:'high1',  title:'높은 소리 처음 내기',        how:'운지는 그대로, 입김을 조금 세고 빠르게 → 한 옥타브 위 청 소리', pts:15 },
  { id:'high3',  title:'높은 소리 3개 내기',         how:'서로 다른 높은 소리 3개를 1.5초씩', pts:25 },
  { id:'high5s', title:'높은 소리 5초 버티기',       how:'높은 소리 하나를 흔들리지 않게 5초', pts:20 },
  { id:'jump',   title:'낮은 소리 ↔ 높은 소리 오가기', how:'같은 운지로 낮은 소리 → 높은 소리 → 낮은 소리 (10초 안에, 각각 0.5초 넘게)', pts:25 },
];

let visible = false, cur = null, lastT = 0, best = { hyeop:0, high:0 };
const segs = [];           // 최근 소리 조각 {key, high, start, end}

const S = () => profile.stats;
const lowSet = () => new Set([...(S().rLow || '')]);
const highSet = () => new Set([...(S().rHigh || '')]);
const done = () => S().mis || {};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function progress(id) {
  const L = lowSet().size, H = highSet().size;
  switch (id) {
    case 'low3': return [Math.min(L, 3), 3];
    case 'low7': return [L, 7];
    case 'hyeop3': return [Math.min(30, Math.floor(best.hyeop / 100)) / 10, 3];
    case 'high1': return [Math.min(H, 1), 1];
    case 'high3': return [Math.min(H, 3), 3];
    case 'high5s': return [Math.min(50, Math.floor(best.high / 100)) / 10, 5];
    case 'jump': return [0, 1];
  }
}
function complete(id) {
  const m = MISSIONS.find(x => x.id === id); if (!m || done()[id]) return;
  S().mis = { ...done(), [id]:today() }; save();
  chime('ok'); award('mission', m.pts, '미션 성공: ' + m.title);
  render();
}
function checkAll() {
  const L = lowSet().size, H = highSet().size;
  if (L >= 3) complete('low3');
  if (L >= 7) complete('low7');
  if (best.hyeop >= 3000) complete('hyeop3');
  if (H >= 1) complete('high1');
  if (H >= 3) complete('high3');
  if (best.high >= 5000) complete('high5s');
  /* 오늘의 음역 점검: 하루 한 번 낮은 소리와 높은 소리를 모두 내면 */
  if (S().rDay !== today() && cur) {
    const tl = (S().tLow === today()), th = (S().tHigh === today());
    if (tl && th) { S().rDay = today(); save(); award('rangeday', 5, '오늘의 음역 점검'); }
  }
}
function mark(key, high) {
  const f = high ? 'rHigh' : 'rLow', set = high ? highSet() : lowSet();
  S()[high ? 'tHigh' : 'tLow'] = today();
  if (!set.has(key)) { set.add(key); S()[f] = ORDER.filter(k => set.has(k)).join(''); toast(`${high ? '높은' : '낮은'} 소리 <${high ? '청' : ''}${key}> 성공!`); }
  save(); checkAll(); render();
}
function closeSeg(t) {
  if (!cur) return;
  cur.end = t;
  if (cur.end - cur.start >= 500) { segs.push(cur); while (segs.length > 12) segs.shift(); checkJump(); }
  cur = null;
}
function checkJump() {
  if (done().jump) return;
  const n = segs.length; if (n < 3) return;
  const [a, b, c] = segs.slice(-3);
  if (a.key === b.key && b.key === c.key && !a.high && b.high && !c.high && c.end - a.start <= 10000) complete('jump');
}
function onR(r) {
  const t = r.t;
  const tone = r.status !== 'silent' && r.status !== 'noise' && r.status !== 'muted' && r.key && r.stable;
  if (!tone) { if (cur && t - cur.last > 250) closeSeg(cur.last); return; }
  if (cur && (cur.key !== r.key || cur.high !== !!r.high)) closeSeg(t);
  if (!cur) cur = { key:r.key, high:!!r.high, start:t, last:t, marked:false };
  cur.last = t;
  const dur = t - cur.start;
  if (!cur.marked && dur >= HOLD) { cur.marked = true; mark(cur.key, cur.high); }
  if (cur.high) best.high = Math.max(best.high, dur); else if (cur.key === '협') best.hyeop = Math.max(best.hyeop, dur);
  if (visible && t - lastT > 200) { lastT = t; renderLive(); }
  if ((cur.high && dur >= 5000) || (!cur.high && cur.key === '협' && dur >= 3000)) checkAll();
}

function renderLive() {
  const el = $('mLive'); if (!el) return;
  if (!mic.on) { el.innerHTML = '🎤 위의 <b>마이크 켜기</b>를 누르고 불어요'; return; }
  if (!cur) { el.innerHTML = '낮은 소리는 <b>부드럽게</b>, 높은 소리는 같은 운지로 <b>조금 세고 빠르게</b>!'; return; }
  const s = ((performance.now() - cur.start) / 1000).toFixed(1);
  el.innerHTML = `${cur.high ? '⬆️ 높은 소리' : '⬇️ 낮은 소리'} <b>${cur.high ? '청' : ''}${cur.key}</b> ${NOTES[cur.key].hanja} · ${s}초`;
  MISSIONS.forEach(m => { if (m.id === 'hyeop3' || m.id === 'high5s') updateBar(m); });
}
function updateBar(m) {
  const row = document.querySelector(`#mList [data-m="${m.id}"]`); if (!row || done()[m.id]) return;
  const [a, b] = progress(m.id); row.querySelector('u').style.width = Math.min(100, a / b * 100) + '%';
  row.querySelector('.mp').textContent = `${a}/${b}`;
}
export function render() {
  const box = $('mRange'); if (!box) return;
  const L = lowSet(), H = highSet();
  const row = (label, set, high) => `<div class="rRow"><span class="rLab">${label}<small>${set.size}/7</small></span>${ORDER.map(k =>
    `<span class="rCell ${set.has(k) ? 'ok' : ''}">${high ? '<i>청</i>' : ''}${k}</span>`).join('')}</div>`;
  box.innerHTML = row('⬆️ 높은 소리', H, true) + row('⬇️ 낮은 소리', L, false);
  const d = done(), n = MISSIONS.filter(m => d[m.id]).length;
  $('mCount').textContent = `${n}/${MISSIONS.length} 성공`;
  $('mList').innerHTML = MISSIONS.map(m => {
    const ok = !!d[m.id], [a, b] = progress(m.id);
    return `<div class="mItem ${ok ? 'ok' : ''}" data-m="${m.id}"><span class="mIc">${ok ? '🏆' : '🎯'}</span>
      <div class="mTx"><b>${m.title}</b><span>${m.how}</span>${ok || m.id === 'jump' ? '' : `<i class="mBar"><u style="width:${Math.min(100, a / b * 100)}%"></u></i>`}</div>
      <span class="mPts">${ok ? '성공!' : '+' + m.pts}${ok || m.id === 'jump' ? '' : `<small class="mp">${a}/${b}</small>`}</span></div>`;
  }).join('');
  renderLive();
}
export function initMissions() {
  onPitch(onR);
  onGame(e => { if (e.type === 'reset') { best = { hyeop:0, high:0 }; segs.length = 0; render(); } });
  render();
}
export function setMissionsVisible(v) { visible = v; if (v) render(); }
