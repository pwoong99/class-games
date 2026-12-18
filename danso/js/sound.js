/* =========================================================
   단소 도우미 — 소리 (단소 합성음 · 장구 · 장단 반주 스케줄러)
   ========================================================= */
import { NOTES, JANGDAN } from './data.js';

let ctx = null, noiseBuf = null, master = null;
export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const len = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const now = () => audio().currentTime;
export function noteFreq(key, high) { return NOTES[key].freq * (high ? 2 : 1); }

/* ---------- 단소 음색 ---------- */
let held = null;
export function stopDanso() {
  if (!held) return;
  const t = ctx.currentTime;
  held.g.gain.cancelScheduledValues(t); held.g.gain.setValueAtTime(held.g.gain.value, t); held.g.gain.linearRampToValueAtTime(0, t + 0.05);
  held.nodes.forEach(n => { try { n.stop(t + 0.08); } catch (_) {} });
  held = null;
}
/* when: ctx 시간(없으면 지금), dur: 초 */
export function playDanso(freq, dur = 1, when, vol = 0.45, solo = true) {
  const c = audio(); const t = when ?? c.currentTime;
  if (solo && when === undefined) stopDanso();
  const rel = Math.min(0.15, dur * 0.25);
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.connect(master);
  g.gain.linearRampToValueAtTime(vol, t + 0.05);
  g.gain.setValueAtTime(vol, t + Math.max(0.06, dur - rel));
  g.gain.linearRampToValueAtTime(0, t + dur);
  const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
  const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(freq * 0.005, t + Math.min(0.6, dur));
  lfo.connect(lg);
  const mk = (type, mul, gain) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq * mul; lg.connect(o.frequency);
    const og = c.createGain(); og.gain.value = gain; o.connect(og).connect(g); return o; };
  const o1 = mk('sine', 1, 0.75), o2 = mk('sine', 2, 0.13), o3 = mk('triangle', 3, 0.04);
  const nz = c.createBufferSource(); nz.buffer = noiseBuf; nz.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq * 2; bp.Q.value = 1.2;
  const ng = c.createGain(); ng.gain.setValueAtTime(0.16, t); ng.gain.linearRampToValueAtTime(0.04, t + 0.2);
  nz.connect(bp).connect(ng).connect(g);
  const nodes = [o1, o2, o3, lfo, nz];
  nodes.forEach(n => { n.start(t); n.stop(t + dur + 0.05); });
  if (solo && when === undefined) held = { g, nodes };
}

/* ---------- 알림음 ---------- */
function tone(freq, at, dur, type = 'sine', vol = 0.16) {
  const c = audio(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export function chime(kind) {
  if (kind === 'ok') [784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle'));
  else if (kind === 'win') [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.1, 0.35, 'triangle'));
  else if (kind === 'bad') { tone(150, 0, 0.2, 'sawtooth', 0.1); }
  else if (kind === 'tick') tone(1500, 0, 0.05, 'square', 0.07);
  else if (kind === 'tickHi') tone(2000, 0, 0.07, 'square', 0.09);
  else if (kind === 'breathIn') tone(523, 0, 0.18);
  else if (kind === 'go') { tone(880, 0, 0.12); tone(1175, 0.12, 0.2); }
}

/* ---------- 장구 ---------- */
let jangguVol = 0.8;
export function setJangguVol(v) { jangguVol = v; }
function kung(t, v = 1) {             // 북편(왼손) 낮은 울림
  const c = ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.25);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9 * v * jangguVol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.55);
}
function deok(t, v = 1) {             // 채편(오른손 채) 날카로운 소리
  const c = ctx;
  const nz = c.createBufferSource(); nz.buffer = noiseBuf;
  const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 0.9;
  const g = c.createGain(); g.gain.setValueAtTime(0.7 * v * jangguVol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  nz.connect(hp).connect(g).connect(master); nz.start(t, Math.random()); nz.stop(t + 0.1);
  const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.value = 420;
  og.gain.setValueAtTime(0.35 * v * jangguVol, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  o.connect(og).connect(master); o.start(t); o.stop(t + 0.08);
}
function click(t, hi) {
  const c = ctx, o = c.createOscillator(), g = c.createGain();
  o.type = 'square'; o.frequency.value = hi ? 2000 : 1400;
  g.gain.setValueAtTime(0.12 * jangguVol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.06);
}
/* 구음 하나를 소박 길이 step 안에서 치기 */
function strike(word, t, step) {
  if (!word) return;
  if (word === '덩') { kung(t); deok(t); }
  else if (word === '쿵') kung(t);
  else if (word === '덕') deok(t);
  else if (word === '기덕') { deok(t, 0.45); deok(t + step * 0.33); }
  else if (word === '더러러러') { const n = 5; for (let i = 0; i < n; i++) deok(t + i * step / n, 0.35 + 0.1 * (i % 2)); }
}

/* =========================================================
   반주 진행기: 칸(정간)마다 시간을 맞춰 소리·장단·화면 갱신
   opts = { cells, events, dg, jg, bpm, jangdan, from, to, loop,
            playNotes, countIn, onCell(i), onEvent(ev), onEnd(), onLoop() }
   ========================================================= */
let tr = null;
export function isPlaying() { return !!tr; }
export function stopTransport() {
  if (!tr) return;
  clearInterval(tr.iv); tr.timeouts.forEach(clearTimeout); tr = null; stopDanso();
}
export function startTransport(o) {
  stopTransport();
  const c = audio();
  const cellDur = 60 / o.bpm / o.jg;                 // bpm = 1분에 대강 수
  const gakCells = o.dg * o.jg;
  const jd = JANGDAN[o.jangdan] || JANGDAN.none;
  const pattern = jd.pattern;
  const t0 = c.currentTime + 0.15;
  const countCells = o.countIn ? gakCells : 0;      // 한 각 동안 예비 박
  const state = { iv:null, timeouts:[], next:0, cellDur, t0, startCell:o.from, from:o.from, to:o.to, loop:o.loop, countCells, gakCells, pass:0 };
  tr = state;
  const at = (time, fn) => { const ms = Math.max(0, (time - c.currentTime) * 1000); state.timeouts.push(setTimeout(fn, ms)); };
  const total = () => state.to - state.from + 1;
  /* k번째 칸 예약 (k<0 이면 예비 박) */
  function schedule(k) {
    const time = t0 + (k + countCells) * cellDur;
    if (k < 0) {                                       // 예비 박: 대강마다 딱, 마지막 대강은 높게
      const j = k + countCells;
      if (j % o.jg === 0) { const hi = j === countCells - o.jg; click(time, hi); at(time, () => o.onCount && o.onCount((countCells - j) / o.jg)); }
      return true;
    }
    const pass = Math.floor(k / total()), idx = state.from + (k % total());
    if (pass > 0 && !state.loop) return false;
    const gakPos = idx % gakCells;
    /* 장단 */
    if (pattern === null) { if (gakPos % o.jg === 0) click(time, gakPos === 0); }
    else if (pattern.length) {
      const steps = pattern.length, per = steps / gakCells;   // 한 칸에 들어가는 소박 수
      for (let s = 0; s < Math.max(1, Math.round(per)); s++) {
        const si = Math.round(gakPos * per) + s; if (si >= steps) break;
        const stepDur = cellDur / Math.max(1, per);
        if (per >= 1) strike(pattern[si], time + s * stepDur, stepDur);
        else if (Math.abs(gakPos * per - Math.round(gakPos * per)) < 1e-6) strike(pattern[Math.round(gakPos * per)], time, cellDur / per);
      }
    }
    /* 단소 소리 (이 칸에서 시작하는 사건) */
    o.events.forEach(ev => {
      if (Math.floor(ev.start + 1e-6) !== idx) return;
      const st = time + (ev.start - idx) * cellDur;
      const endCell = Math.min(ev.start + ev.len, state.to + 1);
      const dur = Math.max(0.12, (endCell - ev.start) * cellDur - 0.03);
      if (o.playNotes) playDanso(noteFreq(ev.key, ev.high), dur, st, 0.42, false);
      at(st, () => o.onEvent && o.onEvent(ev, st, dur));
    });
    at(time, () => { o.onCell && o.onCell(idx, pass); if (pass > 0 && idx === state.from) o.onLoop && o.onLoop(pass); });
    return true;
  }
  let k = -countCells;
  state.iv = setInterval(() => {
    const horizon = c.currentTime + 0.25;
    while (t0 + (k + countCells) * cellDur < horizon) {
      if (!schedule(k)) {
        const endT = t0 + (k + countCells) * cellDur;
        clearInterval(state.iv);
        at(endT + 0.05, () => { if (tr === state) { tr = null; o.onEnd && o.onEnd(); } });
        return;
      }
      k++;
    }
  }, 30);
}
