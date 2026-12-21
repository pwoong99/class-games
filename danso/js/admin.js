/* =========================================================
   단소 단짝 — 선생님 관리 페이지
   eco-sea 관리자 계정(이메일 로그인)으로 학생 계정·비밀번호·점수를 관리
   ========================================================= */
import { FB_BASE, FB_CONFIG, nameKey } from './cloud.js';
import { levelOf, TITLES } from './game.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
function toast(m, ms = 2200) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const randPin = () => String(Math.floor(Math.random() * 10000)).padStart(4, '0');

let A, F, auth, db;
let users = [], pins = {}, profs = {}, showPins = false;

async function init() {
  const [appM, authM, fsM] = await Promise.all([
    import(FB_BASE + 'firebase-app.js'), import(FB_BASE + 'firebase-auth.js'), import(FB_BASE + 'firebase-firestore.js')]);
  A = authM; F = fsM;
  const app = appM.initializeApp(FB_CONFIG, 'danso-admin');     // 학생 화면 로그인과 따로
  auth = A.getAuth(app); db = F.getFirestore(app);
  A.onAuthStateChanged(auth, u => {
    if (u && !u.isAnonymous) { $('adWho').textContent = u.email; $('adLogout').hidden = false; $('adLogin').hidden = true; $('adPanel').hidden = false; loadAll(); }
    else { $('adWho').textContent = ''; $('adLogout').hidden = true; $('adLogin').hidden = false; $('adPanel').hidden = true; }
  });
}

async function doLogin() {
  const e = $('adEmail').value.trim(), p = $('adPw').value, err = $('adErr');
  err.textContent = '확인하는 중…';
  try { await A.signInWithEmailAndPassword(auth, e, p); err.textContent = ''; }
  catch (x) {
    const c = x.code || '';
    err.textContent = c.includes('invalid') || c.includes('wrong') || c.includes('user-not-found') ? '이메일이나 비밀번호가 맞지 않아요'
      : c.includes('too-many') ? '잠시 뒤 다시 해 주세요' : '로그인하지 못했어요 (' + c + ')';
  }
}

/* ---------- 불러오기 ---------- */
async function loadAll() {
  try {
    const [u, p, pr] = await Promise.all([
      F.getDocs(F.collection(db, 'danso_users')), F.getDocs(F.collection(db, 'danso_pins')), F.getDocs(F.collection(db, 'danso_profiles'))]);
    users = u.docs.map(d => ({ key:d.id, ...d.data() }));
    pins = {}; p.docs.forEach(d => pins[d.id] = d.data().pin);
    profs = {}; pr.docs.forEach(d => profs[d.id] = d.data());
    render();
  } catch (e) {
    console.error(e);
    $('adRows').innerHTML = '';
    $('adEmpty').hidden = false;
    $('adEmpty').innerHTML = String(e.code || '').includes('permission')
      ? '이 계정은 관리자가 아니에요.<br><span class="hint">Firestore 규칙의 isAdmin() 이메일과 로그인한 이메일이 같아야 해요.</span>'
      : '불러오지 못했어요: ' + esc(e.message);
  }
}
function toDate(v) { if (!v) return null; if (v.toDate) return v.toDate(); if (typeof v === 'number') return new Date(v); return null; }
function ago(d) {
  if (!d) return '—';
  const m = Math.round((Date.now() - d) / 60000);
  if (m < 1) return '방금'; if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60); if (h < 24) return `${h}시간 전`;
  const dd = Math.round(h / 24); if (dd < 8) return `${dd}일 전`;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
function rowsData() {
  const q = $('adSearch').value.trim();
  let list = users.map(u => {
    const pr = profs[u.key] || null, xp = pr ? pr.xp | 0 : 0, lv = levelOf(xp);
    const todayPts = pr && pr.day === today() ? Object.values(pr.got || {}).reduce((a, b) => a + (b | 0), 0) : 0;
    return { ...u, pr, xp, lv, todayPts, at:toDate(pr && pr.updatedAt) };
  });
  if (q) list = list.filter(r => r.name.includes(q) || r.key.includes(q));
  const s = $('adSort').value;
  list.sort((a, b) => s === 'name' ? a.name.localeCompare(b.name, 'ko') : s === 'recent' ? (b.at || 0) - (a.at || 0) : b.xp - a.xp);
  return list;
}
function render() {
  const list = rowsData();
  const all = users.length, active = users.filter(u => { const d = toDate(profs[u.key] && profs[u.key].updatedAt); return d && Date.now() - d < 7 * 864e5; }).length;
  const todayN = users.filter(u => profs[u.key] && profs[u.key].day === today()).length;
  const avgXp = all ? Math.round(users.reduce((a, u) => a + ((profs[u.key] && profs[u.key].xp) | 0), 0) / all) : 0;
  $('adSummary').innerHTML = `<div><b>${all}명</b><span>등록한 학생</span></div><div><b>${todayN}명</b><span>오늘 연습</span></div>
    <div><b>${active}명</b><span>최근 7일 연습</span></div><div><b>${avgXp}점</b><span>평균 점수 (Lv.${levelOf(avgXp)})</span></div>`;
  $('adEmpty').hidden = list.length > 0;
  if (!users.length) $('adEmpty').textContent = '아직 학생이 없어요. 학생이 첫 화면에서 이름과 비밀번호를 정해 들어오거나, “+ 학생 추가”로 만들 수 있어요.';
  $('adRows').innerHTML = list.map(r => {
    const st = r.pr && r.pr.stats ? r.pr.stats : null;
    const stTxt = st ? `완주 ${st.follow | 0} · 반주 ${st.beat | 0} · 목표 음 ${st.notes | 0}<br>긴 소리 최고 ${st.breathBest || 0}초 · 녹음 ${st.rec | 0} · 출석 ${st.days | 0}일` : '<span class="noProf">아직 연습 기록 없음</span>';
    return `<tr data-k="${esc(r.key)}">
      <td class="nm">${esc(r.name)}</td>
      <td class="lv">Lv.${r.lv}<small>${TITLES[r.lv]}</small></td>
      <td class="num">${r.xp}</td>
      <td class="num">${r.todayPts || ''}</td>
      <td class="st">${stTxt}</td>
      <td>${ago(r.at)}</td>
      <td class="pin">${showPins ? esc(pins[r.key] || '없음') : '••••'}</td>
      <td><div class="acts">
        <button class="btn ghost" data-a="pin">비밀번호 바꾸기</button>
        <button class="btn ghost" data-a="score">점수 초기화</button>
        <button class="btn ghost danger" data-a="del">삭제</button>
      </div></td></tr>`;
  }).join('');
  $('adRows').querySelectorAll('button[data-a]').forEach(b => b.onclick = () => act(b.dataset.a, b.closest('tr').dataset.k));
}

/* ---------- 창 ---------- */
let amOk = null;
function openModal(title, html, okText, onOk) {
  $('amTitle').textContent = title; $('amBody').innerHTML = html; $('amErr').textContent = '';
  $('amOk').textContent = okText; amOk = onOk; $('adModal').classList.add('on');
  const f = $('amBody').querySelector('input,textarea'); if (f) f.focus();
}
const closeModal = () => $('adModal').classList.remove('on');
$('amCancel').onclick = closeModal;
$('amOk').onclick = async () => {
  if (!amOk) return;
  $('amOk').disabled = true;
  try { const ok = await amOk(); if (ok !== false) closeModal(); }
  catch (e) { console.error(e); $('amErr').textContent = '저장하지 못했어요: ' + (e.code || e.message); }
  finally { $('amOk').disabled = false; }
};

/* ---------- 학생 만들기 ---------- */
async function createStudent(name, pin) {
  const key = nameKey(name);
  if (!key) throw new Error('이름이 비었어요');
  if (users.some(u => u.key === key)) return { key, skipped:true };
  const b = F.writeBatch(db);
  b.set(F.doc(db, 'danso_users', key), { name:name.trim().slice(0, 12), createdAt:F.serverTimestamp() });
  b.set(F.doc(db, 'danso_pins', key), { pin, createdAt:F.serverTimestamp() });
  await b.commit();
  return { key };
}
$('adAdd').onclick = () => openModal('학생 추가', `
  <label>이름<input id="amName" maxlength="12" placeholder="예: 홍길동"></label>
  <label>비밀번호 (숫자 4자리)<input id="amPin" inputmode="numeric" maxlength="4" value="${randPin()}"></label>
  <p class="hint">학생은 이 이름과 비밀번호로 첫 화면에서 들어와요.</p>`, '추가', async () => {
  const name = $('amName').value, pin = $('amPin').value.trim();
  if (!nameKey(name)) { $('amErr').textContent = '이름을 써 주세요'; return false; }
  if (!/^\d{4}$/.test(pin)) { $('amErr').textContent = '비밀번호는 숫자 4자리예요'; return false; }
  const r = await createStudent(name, pin);
  if (r.skipped) { $('amErr').textContent = '이미 있는 이름이에요'; return false; }
  toast(`${name.trim()} 학생을 추가했어요`); await loadAll();
});
$('adBulk').onclick = () => openModal('여러 명 추가', `
  <label>한 줄에 한 명씩 — “이름” 또는 “이름 비밀번호”<textarea id="amList" placeholder="홍길동 1234&#10;김단소&#10;이대금 0412"></textarea></label>
  <p class="hint">비밀번호를 안 쓰면 숫자 4자리를 자동으로 만들어요. 이미 있는 이름은 건너뛰어요. 추가한 뒤 “비밀번호 쪽지 인쇄”로 나눠 주세요.</p>`, '모두 추가', async () => {
  const lines = $('amList').value.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) { $('amErr').textContent = '이름을 한 명 이상 써 주세요'; return false; }
  let added = 0, skipped = 0;
  for (const l of lines) {
    const m = l.match(/^(.*?)[\s,\t]+(\d{4})$/);
    const name = m ? m[1] : l, pin = m ? m[2] : randPin();
    if (!nameKey(name)) continue;
    const r = await createStudent(name, pin);
    if (r.skipped) skipped++; else { added++; users.push({ key:r.key, name:name.trim() }); }
  }
  toast(`${added}명 추가${skipped ? `, ${skipped}명은 이미 있어서 건너뜀` : ''}`, 3000); await loadAll();
});

/* ---------- 학생별 관리 ---------- */
async function act(a, key) {
  const u = users.find(x => x.key === key); if (!u) return;
  if (a === 'pin') {
    openModal(`${u.name} — 비밀번호 바꾸기`, `<label>새 비밀번호 (숫자 4자리)<input id="amPin" inputmode="numeric" maxlength="4" value="${randPin()}"></label>
      <p class="hint">지금 비밀번호: <b>${esc(pins[key] || '없음')}</b><br>바꾼 뒤에는 새 비밀번호로 들어와야 해요. 점수와 꾸미기는 그대로예요.</p>`, '바꾸기', async () => {
      const pin = $('amPin').value.trim();
      if (!/^\d{4}$/.test(pin)) { $('amErr').textContent = '비밀번호는 숫자 4자리예요'; return false; }
      await F.setDoc(F.doc(db, 'danso_pins', key), { pin, createdAt:F.serverTimestamp() });
      toast(`${u.name}의 비밀번호를 ${pin}(으)로 바꿨어요`, 3000); await loadAll();
    });
  } else if (a === 'score') {
    if (!confirm(`${u.name} 학생의 점수·레벨·연습 기록을 처음부터 다시 시작할까요?\n(꾸미기는 남겨 둬요)`)) return;
    const pr = profs[key] || {};
    await F.setDoc(F.doc(db, 'danso_profiles', key), { name:u.name, xp:0, day:'', got:{}, stats:{}, avatar:pr.avatar || {}, updatedAt:F.serverTimestamp() });
    toast('점수를 처음부터로 바꿨어요'); await loadAll();
  } else if (a === 'del') {
    if (!confirm(`${u.name} 학생 계정을 지울까요?\n이름·비밀번호·점수·꾸미기가 모두 지워지고 되돌릴 수 없어요.`)) return;
    const b = F.writeBatch(db);
    b.delete(F.doc(db, 'danso_users', key)); b.delete(F.doc(db, 'danso_pins', key)); b.delete(F.doc(db, 'danso_profiles', key));
    const ses = await F.getDocs(F.query(F.collection(db, 'danso_sessions'), F.where('key', '==', key)));
    ses.docs.forEach(d => b.delete(d.ref));
    await b.commit();
    toast(`${u.name} 학생을 지웠어요`); await loadAll();
  }
}

/* ---------- 내려받기·인쇄 ---------- */
$('adCsv').onclick = () => {
  const head = ['이름', '레벨', '칭호', '점수', '오늘 점수', '완주', '반주', '목표 음', '긴 소리 최고(초)', '녹음', '출석(일)', '최근 연습'];
  const lines = rowsData().map(r => { const s = (r.pr && r.pr.stats) || {};
    return [r.name, r.lv, TITLES[r.lv], r.xp, r.todayPts, s.follow | 0, s.beat | 0, s.notes | 0, s.breathBest || 0, s.rec | 0, s.days | 0, r.at ? r.at.toLocaleString('ko-KR') : ''];
  });
  const csv = '\ufeff' + [head, ...lines].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv' }));
  const d = new Date(); a.download = `단소단짝_점수_${d.getMonth() + 1}월${d.getDate()}일.csv`; a.click();
};
$('adPrint').onclick = () => {
  const list = rowsData().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  $('printArea').innerHTML = list.map(r => `<div class="slip"><small>🎋 단소 단짝</small><b>${esc(r.name)}</b><div class="p">${esc(pins[r.key] || '----')}</div><small>첫 화면에 이름과 비밀번호를 써요</small></div>`).join('');
  window.print();
};

$('adLoginBtn').onclick = doLogin;
['adEmail', 'adPw'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); }));
$('adLogout').onclick = () => A.signOut(auth);
$('adReload').onclick = loadAll;
$('adShowPins').onclick = () => { showPins = !showPins; $('adShowPins').classList.toggle('on', showPins); $('adShowPins').textContent = showPins ? '비밀번호 숨기기' : '비밀번호 보기'; render(); };
$('adSearch').oninput = render; $('adSort').onchange = render;
init().catch(e => { console.error(e); $('adErr').textContent = '인터넷(Firebase)에 연결하지 못했어요'; });
