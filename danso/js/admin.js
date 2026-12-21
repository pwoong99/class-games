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
    if (u && !u.isAnonymous) { $('adWho').textContent = u.email; $('adLogout').hidden = false; $('adLogin').hidden = true; $('adPanel').hidden = false; loadAll(); loadSettings(); loadPhotos(); }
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
    if (!confirm(`${u.name} 학생 계정을 지울까요?\n이름·비밀번호·점수·꾸미기·자세 사진이 모두 지워지고 되돌릴 수 없어요.`)) return;
    for (const col of ['danso_photos', 'danso_photos_t']) {
      const ps = await F.getDocs(F.query(F.collection(db, col), F.where('key', '==', key)));
      for (const d of ps.docs) await F.deleteDoc(d.ref);
    }
    for (const f of ['owner', 'from']) {
      const rs = await F.getDocs(F.query(F.collection(db, 'danso_reviews'), F.where(f, '==', key)));
      for (const d of rs.docs) await F.deleteDoc(d.ref).catch(() => {});
    }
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

/* ---------- 설정: 아바타 꾸미기 모두 열기 ---------- */
async function loadSettings() {
  try {
    const s = await F.getDoc(F.doc(db, 'danso_settings', 'app'));
    setAvUI(!s.exists() || s.data().avatarOpen !== false);
  } catch (e) { $('adAvTxt').textContent = '(규칙 확인 필요)'; }
}
function setAvUI(open) { $('adAvOpen').checked = open; $('adAvTxt').textContent = open ? '모두 열림' : '레벨에 따라 열림'; }
$('adAvOpen').onchange = async () => {
  const open = $('adAvOpen').checked;
  try {
    await F.setDoc(F.doc(db, 'danso_settings', 'app'), { avatarOpen:open, updatedAt:F.serverTimestamp() });
    setAvUI(open); toast(open ? '아바타 꾸미기를 모두 열었어요 (학생이 다시 들어오면 적용)' : '이제 레벨에 따라 열려요 (학생이 다시 들어오면 적용)', 3200);
  } catch (e) { setAvUI(!open); toast('바꾸지 못했어요: ' + (e.code || e.message)); }
};

/* ---------- 탭 ---------- */
document.querySelectorAll('.adTabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.adTabs button').forEach(x => x.classList.toggle('on', x === b));
  $('adStudents').hidden = b.dataset.t !== 'students'; $('adPhotos').hidden = b.dataset.t !== 'photos';
  if (b.dataset.t === 'photos') loadPhotos();
});

/* ---------- 자세 사진 평가 ---------- */
const CRIT = ['바른 몸', '단소 잡기', '입 모양·표정'];
const T_MSGS = ['자세가 아주 바르구나! 👍', '단소를 몸 가운데로 똑바로 잡아 보자', '허리를 쭉 펴고 어깨 힘을 빼 보자', '왼손이 위, 오른손이 아래로 잡아 보자', '입술을 편하게 다물고 취구에 대 보자', '손가락으로 구멍을 꼭 막아 보자'];
let photos = [], reviews = [];
const tms = v => (v && v.toMillis ? v.toMillis() : 0);
const when = v => { const t = tms(v); if (!t) return ''; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function loadPhotos() {
  try {
    const [a, t, r] = await Promise.all(['danso_photos', 'danso_photos_t', 'danso_reviews'].map(c => F.getDocs(F.collection(db, c))));
    photos = [...a.docs.map(d => ({ id:d.id, col:'danso_photos', ...d.data() })), ...t.docs.map(d => ({ id:d.id, col:'danso_photos_t', ...d.data() }))]
      .sort((x, y) => tms(y.at) - tms(x.at));
    reviews = r.docs.map(d => ({ id:d.id, ...d.data() }));
    const names = [...new Set(photos.map(p => p.name))].sort((a, b) => a.localeCompare(b, 'ko'));
    const cur = $('phWho').value;
    $('phWho').innerHTML = '<option value="">모든 학생</option>' + names.map(n => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const todo = photos.filter(p => !p.tfb).length; $('adPhNew').textContent = todo || '';
    renderPhotos();
  } catch (e) { console.error(e); $('phGrid').innerHTML = `<div class="empty">사진을 불러오지 못했어요 (${esc(e.code || e.message)})<br><span class="hint">Firestore 규칙에 자세 사진 부분이 들어갔는지 확인해 주세요.</span></div>`; }
}
function renderPhotos() {
  const f = $('phFilter').value, who = $('phWho').value;
  const list = photos.filter(p => (!who || p.name === who) && (f === 'all' || (f === 'todo' && !p.tfb) || (f === 'done' && p.tfb) || (f === 'teacher' && p.col === 'danso_photos_t')));
  if (!list.length) { $('phGrid').innerHTML = '<div class="empty">보여 줄 사진이 없어요</div>'; return; }
  $('phGrid').innerHTML = list.map(p => {
    const rs = reviews.filter(r => r.photo === p.id), t = p.tfb || {};
    const avg = i => rs.length ? (rs.reduce((a, r) => a + (r.stars[i] || 0), 0) / rs.length).toFixed(1) : '-';
    const wc = {}; rs.forEach(r => (r.words || []).forEach(w => wc[w] = (wc[w] || 0) + 1));
    const ok = (p.checks || []).filter(c => c.s === 'ok').length, warn = (p.checks || []).filter(c => c.s === 'warn');
    return `<div class="phCard ${p.tfb ? 'done' : ''}" data-id="${p.id}">
      <img src="${p.img}" alt="">
      <div class="phInfo">
        <div class="phTop"><b>${esc(p.name)}</b><span class="hint">${when(p.at)}</span><span class="tag">${p.col === 'danso_photos' ? '친구·선생님' : '선생님께만'}</span></div>
        ${p.ask && p.ask.length ? `<div class="phAsk">봐 주세요: <b>${p.ask.map(esc).join(', ')}</b></div>` : ''}
        <div class="phAi">${(p.checks || []).length ? `AI 점검: ✅ ${ok}${warn.length ? ` · ⚠️ ${warn.map(c => esc(c.t)).join(', ')}` : ''}` : 'AI 점검 결과 없음'}</div>
        ${p.col === 'danso_photos' ? `<div class="phPeer">친구 평가 ${rs.length}명${rs.length ? ' · ' + CRIT.map((c, i) => `${c} ★${avg(i)}`).join(' · ') : ''}
          ${Object.keys(wc).length ? `<br><span class="hint">${Object.entries(wc).map(([w, n]) => `${esc(w)}×${n}`).join('  ')}</span>` : ''}</div>` : ''}
        <div class="phForm">
          <span class="phStars">${[1, 2, 3].map(n => `<button data-n="${n}" class="${(t.stars || 0) >= n ? 'on' : ''}">★</button>`).join('')}</span>
          <select class="phPts">${[0, 5, 10, 15, 20].map(n => `<option value="${n}" ${(t.pts || 0) === n ? 'selected' : ''}>${n ? '+' + n + '점' : '점수 없음'}</option>`).join('')}</select>
          ${p.claimed ? '<span class="hint">학생이 점수 받음</span>' : ''}
        </div>
        <div class="phMsgs">${T_MSGS.map(m => `<button class="chip" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>
        <textarea class="phMsg" maxlength="120" placeholder="학생에게 한마디 (120자까지)">${esc(t.msg || '')}</textarea>
        <div class="phBtns"><button class="btn ghost danger" data-a="del">사진 지우기</button><span style="flex:1"></span><button class="btn main" data-a="save">${p.tfb ? '평가 고치기' : '평가 저장'}</button></div>
      </div></div>`;
  }).join('');
  $('phGrid').querySelectorAll('.phCard').forEach(card => {
    const p = photos.find(x => x.id === card.dataset.id); let st = (p.tfb && p.tfb.stars) || 0;
    card.querySelectorAll('.phStars button').forEach(b => b.onclick = () => { st = +b.dataset.n; card.querySelectorAll('.phStars button').forEach(x => x.classList.toggle('on', +x.dataset.n <= st)); });
    card.querySelectorAll('.phMsgs button').forEach(b => b.onclick = () => { const ta = card.querySelector('.phMsg'); ta.value = (ta.value ? ta.value + ' ' : '') + b.dataset.m; });
    card.querySelector('[data-a="save"]').onclick = async () => {
      if (!st) { toast('별을 1~3개 골라 주세요'); return; }
      const tfb = { stars:st, msg:card.querySelector('.phMsg').value.trim().slice(0, 120), pts:+card.querySelector('.phPts').value, at:F.serverTimestamp() };
      try { await F.updateDoc(F.doc(db, p.col, p.id), { tfb }); toast(`${p.name}에게 평가를 남겼어요`); await loadPhotos(); }
      catch (e) { toast('저장하지 못했어요: ' + (e.code || e.message)); }
    };
    card.querySelector('[data-a="del"]').onclick = async () => {
      if (!confirm(`${p.name}의 이 사진을 지울까요?`)) return;
      for (const r of reviews.filter(r => r.photo === p.id)) await F.deleteDoc(F.doc(db, 'danso_reviews', r.id)).catch(() => {});
      await F.deleteDoc(F.doc(db, p.col, p.id)); toast('사진을 지웠어요'); await loadPhotos();
    };
  });
}
$('phFilter').onchange = renderPhotos; $('phWho').onchange = renderPhotos; $('phReload').onclick = loadPhotos;
