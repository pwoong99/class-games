/* =========================================================
   단소 단짝 — 학생 계정 (Firebase eco-sea 프로젝트, danso_ 로 시작하는 컬렉션)
   - 첫 화면에서 이름 + 숫자 4자리 비밀번호로 들어와요.
   - 처음 쓰는 이름이면 그 비밀번호로 새 계정을 만들어요.
   - 관리는 Firebase 콘솔에서: danso_profiles(점수·꾸미기), danso_pins(비밀번호), danso_users(이름)
   ========================================================= */
const BASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const CONFIG = {
  apiKey:'AIzaSyD6DLt2d733TzM_zreFYOq2zcq0_2NHx0E',
  authDomain:'eco-sea.firebaseapp.com',
  projectId:'eco-sea',
  storageBucket:'eco-sea.firebasestorage.app',
  messagingSenderId:'789221829863',
  appId:'1:789221829863:web:50319ca7929c655b708642',
};
export const FB_BASE = BASE, FB_CONFIG = CONFIG;
let F = null, A = null, auth = null, db = null, ready = null;

export function nameKey(name) {
  return String(name || '').trim().replace(/\s+/g, '').replace(/[\/.#$\[\]]/g, '').slice(0, 12);
}

/* Firebase 불러오고 익명 로그인 */
export function connect() {
  if (ready) return ready;
  ready = (async () => {
    const [appM, authM, fsM] = await Promise.all([
      import(BASE + 'firebase-app.js'), import(BASE + 'firebase-auth.js'), import(BASE + 'firebase-firestore.js')]);
    A = authM; F = fsM;
    const app = appM.initializeApp(CONFIG, 'danso');
    auth = A.getAuth(app); db = F.getFirestore(app);
    await new Promise(res => { const off = A.onAuthStateChanged(auth, u => { off(); res(u); }); });
    if (!auth.currentUser) await A.signInAnonymously(auth);
    return true;
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

const sesRef = () => F.doc(db, 'danso_sessions', auth.currentUser.uid);

/* 이 기기에 남은 로그인이 있으면 {key, name} */
export async function restore() {
  await connect();
  const s = await F.getDoc(sesRef());
  if (!s.exists()) return null;
  const key = s.data().key;
  const u = await F.getDoc(F.doc(db, 'danso_users', key));
  if (!u.exists()) { await F.deleteDoc(sesRef()).catch(() => {}); return null; }
  return { key, name:u.data().name };
}

/* 들어가기: 처음 이름이면 새로 만들기(confirmNew로 확인) */
export async function login(name, pin, confirmNew) {
  await connect();
  const key = nameKey(name);
  if (!key) throw new Error('이름을 써 주세요');
  if (!/^\d{4}$/.test(pin)) throw new Error('비밀번호는 숫자 4자리예요');
  const uRef = F.doc(db, 'danso_users', key);
  const u = await F.getDoc(uRef);
  let isNew = false;
  if (!u.exists()) {
    if (!(await confirmNew(name.trim()))) return null;
    const b = F.writeBatch(db);
    b.set(uRef, { name:name.trim().slice(0, 12), createdAt:F.serverTimestamp() });
    b.set(F.doc(db, 'danso_pins', key), { pin, createdAt:F.serverTimestamp() });
    try { await b.commit(); }
    catch (e) { throw new Error('계정을 만들지 못했어요. 잠시 뒤 다시 해 주세요'); }
    isNew = true;
  }
  try { await F.setDoc(sesRef(), { key, pin, at:F.serverTimestamp() }); }
  catch (e) {
    if (String(e.code || '').includes('permission')) throw new Error('비밀번호가 맞지 않아요');
    throw e;
  }
  return { key, name:(u.exists() ? u.data().name : name.trim().slice(0, 12)), isNew };
}

export async function logout() {
  if (!auth || !auth.currentUser) return;
  await F.deleteDoc(sesRef()).catch(() => {});
}

/* 점수·꾸미기 */
export async function loadProfile(key) {
  const s = await F.getDoc(F.doc(db, 'danso_profiles', key));
  return s.exists() ? s.data() : null;
}
let saveT = null, pending = null;
export function saveProfile(key, data) {
  pending = { key, data };
  clearTimeout(saveT);
  saveT = setTimeout(flush, 1500);
}
export async function flush() {
  clearTimeout(saveT);
  if (!pending || !db) return;
  const { key, data } = pending; pending = null;
  const d = { name:data.name || '', xp:data.xp | 0, day:data.day || '', got:data.got || {}, stats:data.stats || {}, avatar:data.avatar || {}, updatedAt:F.serverTimestamp() };
  try { await F.setDoc(F.doc(db, 'danso_profiles', key), d); }
  catch (e) { console.warn('저장 실패', e); }
}
window.addEventListener('pagehide', () => { flush(); });
