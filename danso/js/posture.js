/* =========================================================
   단소 단짝 — 자세 코치 (MediaPipe: 얼굴·손·몸, 모두 이 기기 안에서 처리)
   점검: 거리 · 고개 기울기 · 정면 보기 · 고개 숙임/듦 · 볼 부풀림 · 입 벌림
         단소 가운데 · 단소 좌우 기울기 · 단소 앞뒤 기울기 · 왼손 위 · 어깨 수평 · 어깨 힘
   '바른 자세 기준 저장'을 하면 그 자세와 비교해서 더 정확하게 봐요.
   ========================================================= */
import { getSetting, setSetting, NOTES } from './data.js';
import { onPitch, mic } from './pitch.js';
import { $, toast } from './ui.js';
import { award } from './game.js';
let goodMs = 0, lastGoodT = 0, lastShown = [];
/* 사진 찍을 때 함께 남길 지금 점검 결과 */
export function currentChecks() { return running ? lastShown.map(c => ({ t:c.title, s:c.state, m:c.msg })) : []; }

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
const MODELS = {
  face:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  hand:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  pose:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};

let vision = null, face = null, hands = null, pose = null, loading = null;
let stream = null, running = false, raf = 0, lastRun = 0, frame = 0, showDots = false;
const last = { face:null, hands:null, pose:null, handsT:0, poseT:0 };
let base = getSetting('poseBase', null);
const smooth = {};             // 점검 결과 흔들림 줄이기

async function loadModels() {
  if (face) return;
  if (loading) return loading;
  loading = (async () => {
    setMsg('🧠 AI 모델을 불러오는 중이에요… (처음 한 번은 1분쯤 걸릴 수 있어요)', '');
    const mp = await import(MP + '/vision_bundle.mjs');
    vision = await mp.FilesetResolver.forVisionTasks(MP + '/wasm');
    const make = async (Cls, path, extra) => {
      for (const delegate of ['GPU', 'CPU']) {
        try { return await Cls.createFromOptions(vision, { baseOptions:{ modelAssetPath:path, delegate }, runningMode:'VIDEO', ...extra }); }
        catch (e) { if (delegate === 'CPU') throw e; }
      }
    };
    face = await make(mp.FaceLandmarker, MODELS.face, { numFaces:1, outputFaceBlendshapes:true });
    hands = await make(mp.HandLandmarker, MODELS.hand, { numHands:2 });
    pose = await make(mp.PoseLandmarker, MODELS.pose, { numPoses:1 });
  })();
  try { await loading; } finally { loading = null; }
}

export async function startCamera() {
  if (running) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'user', width:{ ideal:960 }, height:{ ideal:720 } }, audio:false });
  } catch (e) { setMsg('📷 카메라를 쓸 수 없어요. 브라우저에서 카메라 권한을 허용해 주세요', 'warn'); return; }
  const v = $('pVideo'); v.srcObject = stream; await v.play();
  $('pOff').classList.add('hide');
  try { await loadModels(); }
  catch (e) { console.error(e); setMsg('😢 AI 자세 점검을 불러오지 못했어요. 사진은 찍을 수 있어요 (인터넷을 확인하고 카메라를 다시 켜 보세요)', 'warn'); return; }
  running = true; setMsg('얼굴과 두 손이 보이게 앉아요', '');
  loop();
}
export function stopCamera() {
  running = false; cancelAnimationFrame(raf);
  if (stream) stream.getTracks().forEach(t => t.stop()); stream = null;
  $('pVideo').srcObject = null; $('pOff').classList.remove('hide');
  const cv = $('pCanvas'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
  setMsg('카메라를 켜면 자세를 함께 살펴봐요', '');
}
export function isCameraOn() { return running; }

function loop() {
  if (!running) return;
  raf = requestAnimationFrame(loop);
  const v = $('pVideo'), t = performance.now();
  if (t - lastRun < 66 || v.readyState < 2) return;     // 1초에 약 15번
  lastRun = t; frame++;
  try {
    last.face = face.detectForVideo(v, t);
    if (frame % 2 === 0) { last.hands = hands.detectForVideo(v, t + 0.1); last.handsT = t; }
    else { last.pose = pose.detectForVideo(v, t + 0.2); last.poseT = t; }
  } catch (e) { console.error(e); return; }
  const m = measure(v.videoWidth, v.videoHeight);
  draw(v.videoWidth, v.videoHeight, m);
  if (sampling) sampling.push(m);
  report(evaluate(m));
}

/* ---------- 측정 (화면 픽셀 기준) ---------- */
const P = (l, W, H) => ({ x:l.x * W, y:l.y * H, z:(l.z || 0) * W, vis:l.visibility ?? 1 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => ({ x:(a.x + b.x) / 2, y:(a.y + b.y) / 2, z:((a.z || 0) + (b.z || 0)) / 2 });
const deg = r => r * 180 / Math.PI;
function measure(W, H) {
  const m = { W, H };
  const f = last.face && last.face.faceLandmarks && last.face.faceLandmarks[0];
  if (f) {
    const L = i => P(f[i], W, H);
    const eR = L(33), eL = L(263), nose = L(1), chin = L(152), top = L(10), ul = L(13), ll = L(14);
    m.mouth = mid(ul, ll);
    m.faceW = dist(eR, eL); m.faceH = dist(top, chin);
    m.faceRatio = m.faceH / H;
    m.roll = deg(Math.atan2(eL.y - eR.y, eL.x - eR.x));
    const em = mid(eR, eL);
    m.yaw = (nose.x - em.x) / m.faceW;
    m.pitch = (chin.z - top.z) / m.faceH;                    // 숙이면 커지고, 들면 작아짐
    const bs = last.face.faceBlendshapes && last.face.faceBlendshapes[0];
    if (bs) { const g = n => (bs.categories.find(c => c.categoryName === n) || {}).score || 0; m.cheek = g('cheekPuff'); m.jaw = g('jawOpen'); m.pucker = g('mouthPucker'); }
  }
  const h = last.hands;
  if (h && h.landmarks && h.landmarks.length === 2 && performance.now() - last.handsT < 400) {
    const hs = h.landmarks.map((lm, i) => {
      const pts = [5, 9, 13, 17].map(k => P(lm[k], W, H));
      const c = { x:pts.reduce((a, p) => a + p.x, 0) / 4, y:pts.reduce((a, p) => a + p.y, 0) / 4 };
      const lab = ((h.handedness || h.handednesses || [])[i] || [])[0];
      return { c, side:lab ? lab.categoryName : null };
    }).sort((a, b) => a.c.y - b.c.y);
    m.upper = hs[0]; m.lower = hs[1];
    m.dansoAngle = deg(Math.atan2(m.lower.c.x - m.upper.c.x, m.lower.c.y - m.upper.c.y));   // 0이면 똑바로 아래
    if (m.mouth) {
      // 입에서 단소 선까지 거리
      const a = m.upper.c, b = m.lower.c, ab = { x:b.x - a.x, y:b.y - a.y }, len = Math.hypot(ab.x, ab.y) || 1;
      const cross = Math.abs((m.mouth.x - a.x) * ab.y - (m.mouth.y - a.y) * ab.x) / len;
      m.offCenter = cross / m.faceW;
      m.drop = (m.lower.c.y - m.mouth.y) / m.faceH;
    }
  } else if (h && h.landmarks && h.landmarks.length === 1) m.oneHand = true;
  const p = last.pose && last.pose.landmarks && last.pose.landmarks[0];
  if (p && performance.now() - last.poseT < 400) {
    const sL = P(p[11], W, H), sR = P(p[12], W, H);
    if (sL.vis > 0.5 && sR.vis > 0.5) {
      m.shTilt = deg(Math.atan2(sL.y - sR.y, sL.x - sR.x));
      if (m.mouth) m.shDrop = (mid(sL, sR).y - m.mouth.y) / m.faceH;
    }
  }
  return m;
}

/* ---------- 판정 ---------- */
function ck(id, title, state, msg, prio) { return { id, title, state, msg, prio }; }
function evaluate(m) {
  const out = [], b = base;
  if (!m.mouth) {
    out.push(ck('face', '얼굴 보이기', 'warn', '얼굴이 화면에 보이게 앉아요', 0));
    return out;
  }
  // 거리
  if (m.faceRatio < 0.12) out.push(ck('dist', '알맞은 거리', 'warn', '조금 더 가까이 앉아요', 1));
  else if (m.faceRatio > 0.42) out.push(ck('dist', '알맞은 거리', 'warn', '조금 뒤로 물러나 손까지 보이게 해요', 1));
  else out.push(ck('dist', '알맞은 거리', 'ok', '좋아요', 9));
  // 고개
  out.push(Math.abs(m.roll) > 10 ? ck('roll', '고개 바로', 'warn', '고개가 옆으로 기울었어요. 똑바로 세워요', 3) : ck('roll', '고개 바로', 'ok', '고개가 바로 서 있어요', 9));
  out.push(Math.abs(m.yaw) > 0.2 ? ck('yaw', '정면 보기', 'warn', '얼굴을 정면으로 돌려요', 4) : ck('yaw', '정면 보기', 'ok', '정면을 보고 있어요', 9));
  {
    const ref = b ? b.pitch : 0.05, d = m.pitch - ref, lim = b ? 0.12 : 0.22;
    out.push(d > lim ? ck('pitch', '고개 숙이지 않기', 'warn', '고개를 숙였어요. 턱을 살짝 들고 앞을 봐요', 2)
      : d < -lim ? ck('pitch', '고개 숙이지 않기', 'warn', '고개를 너무 들었어요. 편하게 앞을 봐요', 3)
      : ck('pitch', '고개 숙이지 않기', 'ok', '고개 높이가 좋아요', 9));
  }
  // 입
  if (m.cheek !== undefined) {
    const lim = b && b.cheek !== undefined ? b.cheek + 0.25 : 0.35;
    out.push(m.cheek > lim ? ck('cheek', '볼 부풀리지 않기', 'warn', '볼에 바람이 들어갔어요. 볼은 납작하게!', 2) : ck('cheek', '볼 부풀리지 않기', 'ok', '볼이 편안해요', 9));
    const jl = b && b.jaw !== undefined ? b.jaw + 0.2 : 0.3;
    out.push(m.jaw > jl ? ck('jaw', '입술 편하게 다물기', 'warn', '입을 너무 벌렸어요. 입술을 “음” 하듯 다물어요', 2) : ck('jaw', '입술 편하게 다물기', 'ok', '입 모양이 좋아요', 9));
  }
  // 단소 (두 손)
  if (m.upper) {
    out.push(m.offCenter > 0.6 ? ck('center', '단소를 입 가운데에', 'warn', '단소가 입 가운데에서 벗어났어요', 2) : ck('center', '단소를 입 가운데에', 'ok', '단소가 입 가운데 있어요', 9));
    out.push(Math.abs(m.dansoAngle) > 18 ? ck('tilt', '단소 똑바로', 'warn', `단소가 ${m.dansoAngle > 0 ? '한쪽' : '다른 쪽'}으로 기울었어요. 몸 가운데로 곧게 내려요`, 3) : ck('tilt', '단소 똑바로', 'ok', '단소가 곧게 내려와요', 9));
    if (b && b.drop) {
      const r = m.drop / b.drop;
      out.push(r < 0.72 ? ck('angle', '단소 기울기', 'warn', '단소 끝을 너무 들었어요. 기준 자세처럼 조금 내려요', 3)
        : r > 1.35 ? ck('angle', '단소 기울기', 'warn', '단소를 몸에 너무 붙였어요. 끝을 조금 앞으로 내밀어요', 3)
        : ck('angle', '단소 기울기', 'ok', '단소 기울기가 기준 자세와 비슷해요', 9));
    } else {
      out.push(m.drop < 0.8 ? ck('angle', '단소 기울기', 'warn', '단소 끝을 너무 들었어요. 조금 내려요', 4)
        : ck('angle', '단소 기울기', 'ok', '기준 자세를 저장하면 더 정확히 봐요', 9));
    }
    if (m.upper.side) out.push(m.upper.side !== 'Left' ? ck('hand', '왼손이 위', 'warn', '왼손이 위, 오른손이 아래로 잡아요', 2) : ck('hand', '왼손이 위', 'ok', '손 위치가 맞아요', 9));
  } else {
    out.push(ck('center', '단소 잡은 두 손', 'na', m.oneHand ? '한 손만 보여요. 두 손이 다 보이게 해요' : '단소를 잡은 두 손이 보이면 단소 자세도 봐요', 8));
  }
  // 어깨
  if (m.shTilt !== undefined) {
    out.push(Math.abs(m.shTilt) > 8 ? ck('shoulder', '어깨 수평', 'warn', '어깨가 한쪽으로 기울었어요. 허리를 펴고 바르게 앉아요', 4) : ck('shoulder', '어깨 수평', 'ok', '어깨가 수평이에요', 9));
    if (b && b.shDrop && m.shDrop !== undefined) out.push(m.shDrop < b.shDrop * 0.85 ? ck('shrug', '어깨 힘 빼기', 'warn', '어깨가 올라갔어요. 어깨 힘을 빼요', 3) : ck('shrug', '어깨 힘 빼기', 'ok', '어깨가 편안해요', 9));
  }
  return out;
}

/* 같은 판정이 0.5초 이어져야 화면을 바꿈 (깜빡임 방지) */
function report(list) {
  const now = performance.now(), shown = [];
  list.forEach(c => {
    const s = smooth[c.id] || (smooth[c.id] = { state:c.state, since:now, cur:c });
    if (s.pending !== c.state) { s.pending = c.state; s.since = now; }
    if (s.pending !== s.cur.state && now - s.since > 500) s.cur = c;
    else if (s.pending === s.cur.state) s.cur = c;
    shown.push(s.cur);
  });
  lastShown = shown;
  const warns = shown.filter(c => c.state === 'warn').sort((a, b) => a.prio - b.prio);
  /* 바른 자세로 소리를 내는 동안 10초마다 +3점 */
  const blowing = mic.on && mic.last && mic.last.key && now - mic.last.t < 500;
  if (!warns.length && shown.some(c => c.id === 'center' && c.state === 'ok') && blowing) {
    if (lastGoodT) goodMs += Math.min(200, now - lastGoodT);
    if (goodMs >= 10000) { goodMs = 0; award('pose', 3, '바른 자세로 불기'); }
  }
  lastGoodT = now;
  if (warns.length) setMsg('⚠️ ' + warns[0].msg, 'warn');
  else if (shown.some(c => c.id === 'center' && c.state === 'ok')) setMsg('👍 자세가 아주 좋아요! 그대로 불어 봐요', 'good');
  else setMsg('😊 얼굴 자세는 좋아요. 단소 잡은 두 손도 보이게 해 봐요', 'good');
  $('pChecks').innerHTML = shown.map(c => `<div class="ck ${c.state}"><span class="ic">${c.state === 'ok' ? '✅' : c.state === 'warn' ? '⚠️' : '➖'}</span><div><b>${c.title}</b><span>${c.msg}</span></div></div>`).join('');
}
function setMsg(t, cls) { const e = $('pMsg'); e.textContent = t; e.className = 'poseMsg ' + cls; }

/* ---------- 그리기 (영상과 같이 좌우 반전된 캔버스) ---------- */
function draw(W, H, m) {
  const cv = $('pCanvas'); if (cv.width !== W) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
  if (showDots) {
    g.fillStyle = 'rgba(126,240,176,.7)';
    const f = last.face && last.face.faceLandmarks && last.face.faceLandmarks[0];
    if (f) for (let i = 0; i < f.length; i += 4) { g.fillRect(f[i].x * W - 1, f[i].y * H - 1, 2, 2); }
    (last.hands && last.hands.landmarks || []).forEach(lm => lm.forEach(p => { g.beginPath(); g.arc(p.x * W, p.y * H, 3, 0, 7); g.fill(); }));
    const p = last.pose && last.pose.landmarks && last.pose.landmarks[0];
    if (p) [11, 12, 13, 14].forEach(i => { g.beginPath(); g.arc(p[i].x * W, p[i].y * H, 5, 0, 7); g.fill(); });
  }
  if (m.mouth) { g.strokeStyle = '#ffd36b'; g.lineWidth = 3; g.beginPath(); g.arc(m.mouth.x, m.mouth.y, m.faceW * 0.22, 0, 7); g.stroke(); }
  if (m.upper && m.mouth) {
    // 단소 선: 입에서 아래 손을 지나 조금 더
    const ex = m.lower.c.x + (m.lower.c.x - m.mouth.x) * 0.25, ey = m.lower.c.y + (m.lower.c.y - m.mouth.y) * 0.25;
    const ok = m.offCenter <= 0.6 && Math.abs(m.dansoAngle) <= 18;
    g.strokeStyle = ok ? 'rgba(126,240,176,.85)' : 'rgba(255,170,80,.9)'; g.lineWidth = Math.max(10, m.faceW * 0.16); g.lineCap = 'round';
    g.beginPath(); g.moveTo(m.mouth.x, m.mouth.y); g.lineTo(ex, ey); g.stroke();
  }
  if (m.shTilt !== undefined && last.pose) {
    const p = last.pose.landmarks[0];
    g.strokeStyle = Math.abs(m.shTilt) > 8 ? 'rgba(255,170,80,.9)' : 'rgba(255,255,255,.6)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(p[11].x * W, p[11].y * H); g.lineTo(p[12].x * W, p[12].y * H); g.stroke();
  }
}

/* ---------- 기준 자세 저장 ---------- */
let sampling = null;
async function saveBase() {
  if (!running) { toast('먼저 카메라를 켜요'); return; }
  for (let n = 3; n > 0; n--) { setMsg(`📌 바른 자세로 단소를 잡고 있어요… ${n}`, 'good'); await new Promise(r => setTimeout(r, 1000)); }
  sampling = []; setMsg('📌 기준 자세를 재는 중…', 'good');
  await new Promise(r => setTimeout(r, 1200));
  const s = sampling; sampling = null;
  const avg = k => { const v = s.map(x => x[k]).filter(x => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; };
  const nb = { pitch:avg('pitch'), cheek:avg('cheek'), jaw:avg('jaw'), drop:avg('drop'), shDrop:avg('shDrop') };
  if (nb.pitch === undefined) { toast('얼굴이 보이지 않아 저장하지 못했어요'); return; }
  base = nb; setSetting('poseBase', base);
  toast(nb.drop ? '기준 자세를 저장했어요' : '얼굴 기준만 저장했어요. 두 손이 보이게 하면 단소 기울기도 저장돼요', 2800);
}

export function initPosture() {
  $('pStart').onclick = startCamera;
  $('pStop').onclick = stopCamera;
  $('pBase').onclick = saveBase;
  $('pBaseClear').onclick = () => { base = null; setSetting('poseBase', null); toast('기준 자세를 지웠어요'); };
  $('pDots').onclick = () => { showDots = !showDots; $('pDots').classList.toggle('on', showDots); };
  /* 소리도 함께 보여 주기 */
  onPitch(r => {
    const el = $('pSound'); if (!running || !mic.on) { el.classList.remove('on'); return; }
    el.classList.add('on');
    el.textContent = r.status === 'noise' ? '🌬️ 바람 소리만 나요' : r.key ? `🎵 ${r.high ? '청' : ''}${r.key} ${NOTES[r.key].hanja}${r.high ? ' (너무 셈)' : ''}` : '🎤 듣는 중';
  });
}
export const _poseTest = { evaluate, setBase:b => { base = b; } };
