/* =========================================================
   수업 게임 모음 — 방문자 카운터 (만든이 푸르이든)
   Firebase webapp-hub 프로젝트의 classGames_ 컬렉션을 함께 씀
   - classGames_visits/{페이지}        전체 방문 수
   - classGames_daily/{페이지}_{날짜}   그날 방문 수 (한국 날짜)
   같은 창에서 하루에 여러 번 새로고침해도 한 번만 셉니다.
   사용: visitCounter('ratio-house', 붙일 곳, 'corner')
   ========================================================= */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, doc, getDoc, setDoc, increment } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyD4CIUitbAtrNVc9rwnojFrTPlljwzp1l4',
  authDomain: 'webapp-hub-64b0d.firebaseapp.com',
  projectId: 'webapp-hub-64b0d',
  storageBucket: 'webapp-hub-64b0d.firebasestorage.app',
  messagingSenderId: '114748294567',
  appId: '1:114748294567:web:306ff643b1c06c282fe282'
}, 'classGames');
const db = getFirestore(app);

const dayKey = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';

function addStyle() {
  if (document.getElementById('visitPillStyle')) return;
  const st = document.createElement('style');
  st.id = 'visitPillStyle';
  st.textContent = `
  .visit-pill{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.9);color:#3b2f2a;border-radius:999px;padding:6px 15px;font:700 14px 'Noto Sans KR',sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.12);white-space:nowrap;transition:opacity .4s;opacity:0}
  .visit-pill.ready{opacity:1}
  .visit-pill svg{width:18px;height:18px;color:#e8590c}
  .visit-pill b{color:#e8590c;font-weight:900}
  .visit-pill i{width:1px;height:14px;background:#d8c8b8;display:inline-block}
  .visit-corner{position:absolute;left:18px;bottom:12px;z-index:3}`;
  document.head.appendChild(st);
}

export async function visitCounter(page, mount, mode) {
  if (!mount) return;
  addStyle();
  const el = document.createElement('div');
  el.className = 'visit-pill' + (mode === 'corner' ? ' visit-corner' : '');
  el.title = '방문한 사람 수';
  el.innerHTML = EYE + '<span>세는 중…</span>';
  mount.appendChild(el);

  const totalRef = doc(db, 'classGames_visits', page);
  const dayRef = doc(db, 'classGames_daily', `${page}_${dayKey()}`);

  // 같은 창에서 오늘 이미 센 페이지면 다시 세지 않음
  let count = true;
  try {
    const k = `cg_visit_${page}_${dayKey()}`;
    if (sessionStorage.getItem(k)) count = false; else sessionStorage.setItem(k, '1');
  } catch (e) { /* 저장소를 못 쓰면 그냥 셈 */ }
  if (count) {
    await Promise.all([
      setDoc(totalRef, { visits: increment(1) }, { merge: true }),
      setDoc(dayRef, { visits: increment(1) }, { merge: true })
    ]).catch(() => {});
  }

  try {
    const [t, d] = await Promise.all([getDoc(totalRef), getDoc(dayRef)]);
    const total = (t.exists() && t.data().visits) || 0, today = (d.exists() && d.data().visits) || 0;
    el.querySelector('span').innerHTML = `오늘 <b>${today.toLocaleString()}</b> <i></i> 전체 <b>${total.toLocaleString()}</b>`;
    el.classList.add('ready');
  } catch (e) {
    el.remove();   // 규칙이 아직 없거나 연결이 안 되면 조용히 숨김
  }
}
