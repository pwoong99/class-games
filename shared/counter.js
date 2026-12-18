/* =========================================================
   수업 게임 모음 — 방문자 카운터 (만든이 푸르이든)
   Firebase webapp-hub 프로젝트의 classGames_ 컬렉션을 함께 씀
   - classGames_visits/{페이지}        전체 방문 수
   - classGames_daily/{페이지}_{날짜}   그날 방문 수 (한국 날짜)
   같은 창에서 하루에 여러 번 새로고침해도 한 번만 셉니다.
   사용: visitCounter('ratio-house', 붙일 곳, 'corner')

   v2 (2026-12-18) 가끔 안 뜨던 문제 고침
   - 알약은 처음부터 보이게("…"), 숫자가 오면 채움 (예전: 다 받기 전까지 투명)
   - 저장이 끝나길 기다리지 않고 바로 실시간으로 받아 옴(onSnapshot) → 연결이 늦어도 이어지면 저절로 뜸
   - 연결이 끊기거나 Firebase를 못 불러오면 지우지 않고 몇 번 다시 시도
   ========================================================= */
const FB_VER = '10.12.2';
const CONFIG = {
  apiKey: 'AIzaSyD4CIUitbAtrNVc9rwnojFrTPlljwzp1l4',
  authDomain: 'webapp-hub-64b0d.firebaseapp.com',
  projectId: 'webapp-hub-64b0d',
  storageBucket: 'webapp-hub-64b0d.firebasestorage.app',
  messagingSenderId: '114748294567',
  appId: '1:114748294567:web:306ff643b1c06c282fe282'
};

const dayKey = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function addStyle() {
  if (document.getElementById('visitPillStyle')) return;
  const st = document.createElement('style');
  st.id = 'visitPillStyle';
  st.textContent = `
  .visit-pill{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.9);color:#3b2f2a;border-radius:999px;padding:6px 15px;font:700 14px 'Noto Sans KR',sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.12);white-space:nowrap}
  .visit-pill.wait span{opacity:.55}
  .visit-pill svg{width:18px;height:18px;color:#e8590c}
  .visit-pill b{color:#e8590c;font-weight:900}
  .visit-pill i{width:1px;height:14px;background:#d8c8b8;display:inline-block}
  .visit-corner{position:absolute;left:18px;bottom:12px;z-index:3}`;
  document.head.appendChild(st);
}

// Firebase는 필요할 때 불러옴 (못 불러오면 다음 시도 때 다시)
let fbPromise = null;
function loadFirebase() {
  if (!fbPromise) {
    fbPromise = Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore.js`)
    ]).then(([A, F]) => {
      const app = A.getApps().find((a) => a.name === 'classGames') || A.initializeApp(CONFIG, 'classGames');
      return { F, db: F.getFirestore(app) };
    }).catch((e) => { fbPromise = null; throw e; });
  }
  return fbPromise;
}

export function visitCounter(page, mount, mode) {
  if (!mount) return;
  addStyle();
  const el = document.createElement('div');
  el.className = 'visit-pill wait' + (mode === 'corner' ? ' visit-corner' : '');
  el.title = '방문한 사람 수';
  el.innerHTML = EYE + '<span>방문 수 …</span>';
  mount.appendChild(el);
  run(page, el);
}

async function run(page, el) {
  // 1) Firebase 불러오기: 3번까지 다시 시도
  let fb = null;
  for (let i = 0; i < 4 && !fb; i++) {
    try { fb = await loadFirebase(); } catch (e) { await sleep(2000 * (i + 1)); }
  }
  if (!fb) { el.querySelector('span').textContent = '방문 수 –'; return; }
  const { F, db } = fb;
  const day = dayKey();
  const totalRef = F.doc(db, 'classGames_visits', page);
  const dayRef = F.doc(db, 'classGames_daily', `${page}_${day}`);

  // 2) 세기: 같은 창에서 오늘 처음 연 페이지만. 저장은 기다리지 않음(실패하면 다음에 다시 셀 수 있게 표시 지움)
  const k = `cg_visit_${page}_${day}`;
  let count = true;
  try { if (sessionStorage.getItem(k)) count = false; else sessionStorage.setItem(k, '1'); } catch (e) { /* 저장소를 못 쓰면 그냥 셈 */ }
  if (count) {
    Promise.all([
      F.setDoc(totalRef, { visits: F.increment(1) }, { merge: true }),
      F.setDoc(dayRef, { visits: F.increment(1) }, { merge: true })
    ]).catch(() => { try { sessionStorage.removeItem(k); } catch (e) { /* 무시 */ } });
  }

  // 3) 보여 주기: 서버에서 확인된 값만 실시간으로 (아직 저장 중인 값·캐시 값은 건너뜀)
  const val = { total: null, today: null };
  const draw = () => {
    if (val.total == null || val.today == null) return;
    el.classList.remove('wait');
    el.querySelector('span').innerHTML = `오늘 <b>${val.today.toLocaleString()}</b> <i></i> 전체 <b>${val.today > val.total ? val.today.toLocaleString() : val.total.toLocaleString()}</b>`;
  };
  const listen = (ref, key, tries = 0) => {
    const stop = F.onSnapshot(ref, { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
      val[key] = (snap.exists() && snap.data().visits) || 0;
      draw();
    }, () => {
      // 연결 오류: 잠시 뒤 다시 듣기 (규칙이 막혀 있으면 몇 번 뒤 멈춤)
      stop && stop();
      if (tries < 4) setTimeout(() => listen(ref, key, tries + 1), 3000 * (tries + 1));
      else if (val.total == null) el.querySelector('span').textContent = '방문 수 –';
    });
  };
  listen(totalRef, 'total');
  listen(dayRef, 'today');
}
