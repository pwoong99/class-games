/* =========================================================
   단소 도우미 — 마이크 음 인식 (YIN) · 상태 판정 · 녹음
   상태: silent(조용) · noise(바람 소리만) · tone(음이 남) · high(너무 세게 → 높은 음)
   ========================================================= */
import { NOTES, DETECT_KEYS, getSetting, setSetting } from './data.js';
import { audio } from './sound.js';

let stream = null, src = null, analyser = null, buf = null, timer = null;
const listeners = new Set();
export const mic = {
  on:false, offsetCents:getSetting('tune', 0), sens:getSetting('sens', 0.5),
  muteUntil:0,                       // 앱이 소리를 낼 때 잠깐 듣지 않기
  last:null,
};
export function onPitch(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function startMic() {
  if (mic.on) return true;
  const c = audio();
  stream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:false, noiseSuppression:false, autoGainControl:false } });
  src = c.createMediaStreamSource(stream);
  analyser = c.createAnalyser(); analyser.fftSize = 2048;
  src.connect(analyser);
  buf = new Float32Array(analyser.fftSize);
  mic.on = true;
  timer = setInterval(tick, 30);
  return true;
}
export function stopMic() {
  clearInterval(timer); timer = null;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null; mic.on = false;
}
export function getStream() { return stream; }

/* ---------- YIN 음높이 찾기 ---------- */
export function yin(x, sr, fmin = 300, fmax = 2000) {
  const tauMin = Math.floor(sr / fmax), tauMax = Math.min(Math.floor(sr / fmin), x.length >> 1);
  const W = x.length - tauMax;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const v = x[i] - x[i + tau]; s += v * v; }
    d[tau] = s;
  }
  // 누적 평균 정규화
  const cm = new Float32Array(tauMax + 1); cm[0] = 1; let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run ? d[tau] * tau / run : 1; }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (cm[t] < 0.15) { while (t + 1 <= tauMax && cm[t + 1] < cm[t]) t++; tau = t; break; }
  }
  if (tau < 0) {               // 뚜렷한 음이 없으면 가장 낮은 값만 알려 줌
    let best = tauMin; for (let t = tauMin; t <= tauMax; t++) if (cm[t] < cm[best]) best = t;
    return { freq:0, clarity:1 - cm[best] };
  }
  // 포물선 보간
  const a = cm[tau - 1] ?? cm[tau], b = cm[tau], c2 = cm[tau + 1] ?? cm[tau];
  const shift = (a - c2) / (2 * (a - 2 * b + c2) || 1);
  const t2 = tau + (Number.isFinite(shift) && Math.abs(shift) < 1 ? shift : 0);
  return { freq:sr / t2, clarity:1 - b };
}

/* 주파수 → 가장 가까운 율명 (보정 반영) */
export function classify(freq) {
  const f = freq / Math.pow(2, mic.offsetCents / 1200);
  let best = null;
  for (const k of DETECT_KEYS) for (const high of [false, true]) {
    const ref = NOTES[k].freq * (high ? 2 : 1);
    const cents = 1200 * Math.log2(f / ref);
    if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { key:k, high, cents };
  }
  return best;
}

/* ---------- 매 30ms 분석 ---------- */
const hist = [];               // 최근 판정 (흔들림 줄이기)
let noiseSince = 0, stableKey = null, stableCount = 0, peak = 0, dipped = true, lastOnsetKey = null;
function tick() {
  if (!analyser) return;
  analyser.getFloatTimeDomainData(buf);
  let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  const rms = Math.sqrt(s / buf.length);
  const thr = 0.004 + (1 - mic.sens) * 0.03;           // 민감도 높을수록 작은 소리도 들음
  const nowT = performance.now();
  const r = { rms, level:Math.min(1, rms / 0.15), status:'silent', freq:0, key:null, high:false, cents:0, onset:false, t:nowT };
  if (nowT < mic.muteUntil) { r.status = 'muted'; emit(r); return; }
  if (rms >= thr) {
    const y = yin(buf.subarray(0, 1400), audio().sampleRate);
    if (y.freq && y.clarity > 0.8 && y.freq > 330 && y.freq < 1700) {
      const c = classify(y.freq);
      r.freq = y.freq; r.key = c.key; r.high = c.high; r.cents = c.cents;
      r.status = c.high ? 'high' : 'tone';
      noiseSince = 0;
    } else {
      if (!noiseSince) noiseSince = nowT;
      r.status = nowT - noiseSince > 250 ? 'noise' : 'silent';
    }
  } else noiseSince = 0;

  /* 같은 음이 3번(약 90ms) 이어지면 '안정된 음'으로 보고, 새로 시작한 음이면 onset */
  const tag = r.key ? r.key + (r.high ? '^' : '') : null;
  hist.push(tag); if (hist.length > 5) hist.shift();
  if (tag && tag === stableKey) stableCount++; else { stableKey = tag; stableCount = tag ? 1 : 0; }
  r.stable = stableCount >= 3;
  /* 다시 불기(같은 음 반복) 알아채기: 소리가 크게 줄었다가 다시 커짐 */
  if (rms > peak) peak = rms; else peak *= 0.97;
  if (!tag || rms < peak * 0.35) dipped = true;
  if (r.stable && (dipped || tag !== lastOnsetKey)) { r.onset = true; dipped = false; lastOnsetKey = tag; peak = rms; }
  emit(r);
}
function emit(r) { mic.last = r; listeners.forEach(fn => { try { fn(r); } catch (e) { console.error(e); } }); }

/* 보정: 정한 음을 길게 불면 평균 차이를 저장 */
export function calibrate(key, ms = 2000) {
  return new Promise((resolve, reject) => {
    const vals = [];
    const off = onPitch(r => {
      if (!r.freq) return;
      const raw = 1200 * Math.log2(r.freq / NOTES[key].freq);
      // 옥타브 맞추기
      const cents = raw - 1200 * Math.round(raw / 1200);
      vals.push(cents);
    });
    setTimeout(() => {
      off();
      if (vals.length < 15) { reject(new Error('소리가 충분히 들리지 않았어요')); return; }
      vals.sort((a, b) => a - b);
      const med = vals[vals.length >> 1];
      if (Math.abs(med) > 450) { reject(new Error('정한 음과 너무 달라요. 운지를 확인하고 다시 해 봐요')); return; }
      mic.offsetCents = Math.round(med); setSetting('tune', mic.offsetCents); resolve(mic.offsetCents);
    }, ms);
  });
}
export function resetTune() { mic.offsetCents = 0; setSetting('tune', 0); }
export function setSens(v) { mic.sens = v; setSetting('sens', v); }
export function muteFor(ms) { mic.muteUntil = performance.now() + ms; }

/* ---------- 녹음 ---------- */
let rec = null, chunks = [];
export const recordings = [];
export function isRecording() { return !!rec; }
export function startRecording() {
  if (!stream || rec) return false;
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  const mimeType = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
  rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.start();
  rec._t0 = Date.now();
  return true;
}
export function stopRecording(label) {
  return new Promise(resolve => {
    if (!rec) { resolve(null); return; }
    const r = rec; rec = null;
    r.onstop = () => {
      const blob = new Blob(chunks, { type:r.mimeType || 'audio/webm' });
      const item = { id:Date.now(), label:label || '녹음', secs:Math.round((Date.now() - r._t0) / 1000), url:URL.createObjectURL(blob), type:blob.type, at:new Date() };
      recordings.unshift(item); resolve(item);
    };
    r.stop();
  });
}
export function deleteRecording(id) {
  const i = recordings.findIndex(x => x.id === id);
  if (i >= 0) { URL.revokeObjectURL(recordings[i].url); recordings.splice(i, 1); }
}
