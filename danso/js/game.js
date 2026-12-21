/* =========================================================
   단소 단짝 — 점수·레벨 (이 기기에 저장)
   활동마다 점수를 얻고, 하루에 같은 활동으로 얻는 점수에는 한도가 있어요(같은 것만 반복하지 않게).
   ========================================================= */
import { CATS, DEFAULT_AVATAR } from './avatar-data.js';

const KEY = 'danso2_profile';
/* 레벨 n이 되는 누적 점수 */
export const LEVELS = [0, 0, 50, 150, 300, 500, 750, 1050, 1400, 1800, 2250, 2750, 3300];
export const MAX_LV = LEVELS.length - 1;
export const TITLES = ['', '새싹 소리꾼', '대나무 꼬마', '첫 소리 새내기', '가락 탐험가', '장단 친구', '정간보 해결사',
  '단소 소리꾼', '풍류 선비', '국악 재주꾼', '소리 명인', '바람 명인', '단소 명인'];
/* 하루 한도 (활동별) */
export const CAPS = { score:250, tuner:40, breath:60, pose:30, rec:15, daily:5, mission:200, rangeday:5, photo:10, review:15, teacher:60 };
export const RULES = [
  ['출석', '그날 처음 연습하면', '+5'],
  ['기다려 주는 연습', '곡을 끝까지 불면 (별 하나에 +5)', '+15~25'],
  ['반주 맞춰 불기', '맞게 분 비율에 따라, 90% 넘으면 보너스', '+5~25'],
  ['소리 미션', '낮은·높은 소리 미션을 처음 성공하면 (미션마다 한 번)', '+10~25'],
  ['오늘의 음역 점검', '하루 한 번, 낮은 소리와 높은 소리를 모두 내면', '+5'],
  ['목표 음 연습', '목표 음을 1.5초 유지할 때마다', '+2'],
  ['긴 소리', '1초에 1점(최대 20), 새 기록이면 +10', '+1~30'],
  ['자세 코치', '바른 자세로 10초 불 때마다', '+3'],
  ['녹음', '5초 넘게 녹음하면', '+3'],
  ['자세 사진', '자세 사진을 친구·선생님께 보내면 (하루 2장까지)', '+5'],
  ['친구 자세 평가', '친구 사진에 별과 칭찬 스티커를 보내면 (하루 5번까지)', '+3'],
  ['선생님 평가', '선생님이 내 자세 사진에 주신 점수', '+5~20'],
];

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function load() {
  let p; try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { p = null; }
  p = p || {};
  return { name:'', xp:0, day:'', got:{}, stats:{ follow:0, beat:0, notes:0, breathBest:0, rec:0, days:0 }, ...p,
           avatar:{ ...DEFAULT_AVATAR, ...(p.avatar || {}) } };
}
export const profile = load();
/* 계정으로 들어오면 Firebase에, 아니면(연결 실패 등) 이 기기에 저장 */
let account = null, remoteSave = null;
export function getAccount() { return account; }
export function save() {
  if (account && remoteSave) { remoteSave(account.key, profile); return; }
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch (_) {}
}
function replaceProfile(p) {
  Object.keys(profile).forEach(k => delete profile[k]);
  Object.assign(profile, { name:'', xp:0, day:'', got:{}, stats:{ follow:0, beat:0, notes:0, breathBest:0, rec:0, days:0 }, ...p,
    avatar:{ ...DEFAULT_AVATAR, ...((p && p.avatar) || {}) } });
}
export function useAccount(acc, data, saver) {
  account = acc; remoteSave = saver;
  replaceProfile({ ...(data || {}), name:acc.name });
  if (!data) save();                       // 새 계정이면 처음 기록 만들기
  emit({ type:'reset' });
}
export function clearAccount() { account = null; remoteSave = null; replaceProfile(load()); emit({ type:'reset' }); }

export function levelOf(xp) { let lv = 1; for (let i = 1; i <= MAX_LV; i++) if (xp >= LEVELS[i]) lv = i; return lv; }
export function progress(xp = profile.xp) {
  const lv = levelOf(xp);
  if (lv >= MAX_LV) return { lv, title:TITLES[lv], cur:xp - LEVELS[lv], need:0, pct:100 };
  const cur = xp - LEVELS[lv], need = LEVELS[lv + 1] - LEVELS[lv];
  return { lv, title:TITLES[lv], cur, need, pct:Math.round(cur / need * 100) };
}
/* 관리자 설정: 아바타 꾸미기를 레벨과 상관없이 모두 열기 (기본: 열기) */
export const flags = { avatarOpen:true };
export function unlockedAt(lv) {
  const out = []; if (flags.avatarOpen) return out;
  CATS.forEach(c => c.items.forEach(it => { if (it.lv === lv && it.id !== 'none') out.push({ cat:c.name, ...it }); }));
  return out;
}

const listeners = new Set();
export function onGame(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(e) { listeners.forEach(fn => { try { fn(e); } catch (er) { console.error(er); } }); }

/* 점수 주기: kind = 한도 묶음, pts = 점수, label = 알림 글 */
export function award(kind, pts, label) {
  pts = Math.max(0, Math.round(pts)); if (!pts) return 0;
  const t = today();
  if (profile.day !== t) { profile.day = t; profile.got = {}; }
  let bonus = 0;
  if (!profile.got.daily) { profile.got.daily = CAPS.daily; bonus = CAPS.daily; profile.stats.days = (profile.stats.days || 0) + 1; }
  const used = profile.got[kind] || 0, cap = CAPS[kind] ?? 999;
  const give = Math.min(pts, Math.max(0, cap - used));
  profile.got[kind] = used + give;
  const total = give + bonus;
  if (!total) { emit({ type:'capped', kind, label }); return 0; }
  const before = levelOf(profile.xp);
  profile.xp += total; save();
  const after = levelOf(profile.xp);
  emit({ type:'xp', gained:total, give, bonus, label, capped:give < pts });
  if (after > before) {
    const items = []; for (let l = before + 1; l <= after; l++) items.push(...unlockedAt(l));
    emit({ type:'levelup', lv:after, title:TITLES[after], items });
  }
  return total;
}
export function stat(k, v, mode = 'add') {
  if (mode === 'max') profile.stats[k] = Math.max(profile.stats[k] || 0, v);
  else profile.stats[k] = (profile.stats[k] || 0) + v;
  save();
}
export function setAvatar(cat, id) { profile.avatar[cat] = id; save(); emit({ type:'avatar' }); }
export function setName(n) { profile.name = String(n || '').slice(0, 12); save(); emit({ type:'name' }); }
export function resetProfile() {
  try { localStorage.removeItem(KEY); } catch (_) {}
  Object.keys(profile).forEach(k => delete profile[k]);
  Object.assign(profile, load()); emit({ type:'reset' });
}
