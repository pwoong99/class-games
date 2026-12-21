/* =========================================================
   단소 단짝 — 시작·탭·마이크·설정·녹음 목록
   만든이: 푸르이든
   ========================================================= */
import { NOTES, ORDER } from './data.js';
import { audio, setJangguVol } from './sound.js';
import { mic, startMic, stopMic, onPitch, calibrate, resetTune, setSens, recordings, isRecording, startRecording, stopRecording, deleteRecording } from './pitch.js';
import { initScore, scoreHooks, stopAll as stopScore, onShow as showScore } from './score.js';
import { initTuner, setTunerVisible } from './tuner.js';
import { initBreath, breathHooks, stopBreath, redrawBreath } from './breath.js';
import { initPosture, stopCamera, isCameraOn } from './posture.js';
import { $, toast, modal, esc } from './ui.js';
import { getSetting, setSetting } from './data.js';
import { initMe, showMe } from './me.js?v=2.5';
import { initPhoto } from './photo.js';
import { award, stat, useAccount, clearAccount, getAccount, flags } from './game.js';
import { restore, login, logout, loadProfile, saveProfile, flush, loadSettings } from './cloud.js';

const VERSION = 'v2.6';
const CHANGELOG = [
  { v:'v2.6', date:'2026-12-21', items:['소리 점검: 낮은 소리·높은 소리 점검표와 미션 7개 (처음 성공하면 +10~25점, 하루 한 번 음역 점검 +5점)',
    '자세 코치: 내 자세 사진 찍기 → 친구들과 선생님께, 또는 선생님께만 보내기 (+5점)',
    '자세 사진 모음: 친구 사진에 별 3가지와 칭찬 스티커로 평가하기 (+3점), 내 사진에 온 친구·선생님 평가 보기',
    '선생님 관리: 자세 사진 평가(별·한마디·점수 주기), 아바타 꾸미기 모두 열기/레벨에 따라 열기 스위치',
    '아바타: 지금은 모든 꾸미기가 열려 있어요. 패랭이·초립·갓의 끈이 얼굴을 가리지 않게 고쳤어요'] },
  { v:'v2.5', date:'2026-12-21', items:['내 단짝 아바타 그림이 생겼어요: 피부색 3가지, 얼굴형 4, 눈 7, 머리 모양 9, 머리 장식 11, 옷 11, 장신구 5, 단소 장식 4','단소를 부는 모습으로 겹쳐 그려지고, 고르는 칸에도 작은 그림이 보여요 (배경 그림은 곧 올라와요)'] },
  { v:'v2.43', date:'2026-12-21', items:['메뉴 순서를 내 단짝 → 자세 코치 → 소리 점검 → 긴 소리 → 악보 연습 → 녹음으로 바꾸고, 들어가면 내 단짝부터 보여요','메뉴 글자를 단추 가운데로 맞췄어요'] },
  { v:'v2.42', date:'2026-12-21', items:['버전·바뀐 점·방문자 수·관리 톱니바퀴는 첫 화면에만 보여요. 로그인한 뒤 화면은 더 넓게 써요'] },
  { v:'v2.41', date:'2026-12-21', items:['아래 “만든이” 왼쪽에 톱니바퀴를 넣었어요. 누르면 선생님 관리 페이지로 가요'] },
  { v:'v2.4', date:'2026-12-21', items:[
    '선생님 관리 페이지(admin.html): 학생 목록·레벨·점수·오늘 점수·연습 기록 보기, 학생 추가·여러 명 추가, 비밀번호 보기·바꾸기, 점수 초기화, 학생 삭제, 점수표 CSV 내려받기, 비밀번호 쪽지 인쇄',
    '설정 창에 선생님 관리 페이지 링크를 넣었어요',
    '화면을 더 귀엽게: 동글동글한 글씨(주아·고운돋움), 파스텔 색, 통통한 단추, 대나무 친구 단짝이' ]},
  { v:'v2.3', date:'2026-12-21', items:[
    '첫 화면: 이름과 비밀번호(숫자 4자리)를 쓰고 들어와요. 처음 쓰는 이름이면 새 계정이 만들어져요',
    '점수·레벨·꾸미기가 학생 계정에 저장돼서, 다른 태블릿에서 들어와도 그대로예요',
    '내 단짝 화면과 설정에 “나가기”가 생겼어요' ]},
  { v:'v2.2', date:'2026-12-21', items:[
    '내 단짝: 나만의 아바타를 꾸며요 (피부색·얼굴형·눈·전통 머리 모양·머리 장식·한복·장신구·단소 장식·배경)',
    '점수와 레벨: 연습할 때마다 점수를 얻고, 레벨이 오르면 칭호와 새 꾸미기가 열려요 (Lv.1 새싹 소리꾼 ~ Lv.12 단소 명인)',
    '위쪽에 레벨 표시, 점수를 얻으면 알림이 떠요',
    '설정에 “점수·레벨·꾸미기 처음부터”를 넣었어요' ]},
  { v:'v2.11', date:'2026-12-18', items:['모든 화면(소리 점검·긴 소리·자세 코치·녹음)이 스크롤 없이 한 화면에 들어가도록 배치를 바꿨어요'] },
  { v:'v2.1', date:'2026-12-18', items:[
    '이름이 “단소 단짝”으로 바뀌었어요',
    '악보 연습 화면을 좌우로 나눴어요: 왼쪽에 정간보, 오른쪽에 연습 버튼과 운지 그림 — 한 화면에 다 보여요',
    '위쪽 여백을 줄이고 탭은 글자만 남겼어요',
    '오른쪽 위에 전체화면 단추를 넣었어요' ]},
  { v:'v2.01', date:'2026-12-18', items:['버전 표시를 아래 “만든이” 오른쪽으로 옮기고, 방문자 수를 맨 왼쪽 아래로 옮겼어요'] },
  { v:'v2.0', date:'2026-12-18', items:[
    '전면 새 단장: 진짜 단소를 불면서 앞에 둔 태블릿에서 도움을 받는 “단소 도우미”로 바뀌었어요',
    '🎼 악보 연습: 정간보를 크게 보여 주고, 한자 율명(仲 林 無 潢 汰 …)을 한글(중 임 무 황 태)로 바꿔 보여 줘요. 세로(전통)·가로 보기, 한글·한자·함께 표기',
    '🔊 본보기 듣기, 🥁 장단 반주에 맞춰 불기(맞은 음은 초록, 틀린 음은 빨강), 🎯 맞는 음을 불어야 넘어가는 기다려 주는 연습',
    '✂️ 구간 고르기와 🔁 반복, 빠르기 조절, 세마치·굿거리 장단 반주',
    '🎤 소리 점검: 마이크로 내가 낸 음·음 높낮이를 보여 주고, 바람 소리만 나거나 너무 세게 불면 알려 줘요. 목표 음 연습',
    '🌬️ 긴 소리 내기: 숨 들이마시기 → 한 음을 길게, 시간·고르기 점수·최고 기록',
    '📷 자세 코치: 카메라로 고개·볼·입 모양·단소 방향·왼손 위·어깨를 살펴봐요 (영상은 기기 안에서만 처리)',
    '🎙️ 녹음하고 다시 듣기·내려받기, 운지 그림, 내 단소 음높이 맞추기',
    '악보 만들기: 한자나 한글로 정간보를 쓰고, 링크로 다른 태블릿에 보내요' ]},
  { v:'v1.2', date:'2026-12-17', items:['(예전 “손가락 단소”) 화면 구멍을 눌러 운지를 익히는 책상·들고 모드, 메아리 놀이, TV 악보 화면'] },
  { v:'v1.1', date:'2026-12-17', items:['(예전 “손가락 단소”) 엄지 자리, 악보 연주, 악보 만들기'] },
  { v:'v1.0', date:'2026-12-17', items:['(예전 “손가락 단소”) 화면 구멍을 눌러 소리 내기'] },
];

/* ---------- 마이크 ---------- */
async function ensureMic() {
  if (mic.on) return true;
  try {
    audio(); await startMic(); updateMicBtn(); toast('🎤 마이크가 켜졌어요. 단소를 불어 보세요');
    try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (_) {}
    return true;
  } catch (e) {
    console.error(e); toast('마이크를 쓸 수 없어요. 브라우저에서 마이크 권한을 허용해 주세요', 3500); return false;
  }
}
function updateMicBtn() { $('micBtn').classList.toggle('on', mic.on); $('micLabel').textContent = mic.on ? '듣는 중' : '마이크 켜기'; }
$('micBtn').onclick = async () => {
  if (mic.on) { if (isRecording()) await stopRec(); stopScore(); stopBreath(); stopMic(); updateMicBtn(); $('micLvl').style.width = '0'; return; }
  ensureMic();
};
onPitch(r => { $('micLvl').style.width = Math.min(100, r.level * 140) + '%'; });

/* ---------- 탭 ---------- */
let curTab = 'score';
function showTab(t) {
  if (t === curTab) return;
  if (curTab === 'score') stopScore();
  if (curTab === 'breath') stopBreath();
  if (curTab === 'pose' && isCameraOn()) stopCamera();      // 다른 화면에서는 카메라 끄기 (배터리·속도)
  curTab = t;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  setTunerVisible(t === 'tuner');
  if (t === 'score') showScore();
  if (t === 'rec') renderRecs();
  if (t === 'me') showMe();
  if (t === 'breath') setTimeout(redrawBreath, 50);
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));

/* ---------- 녹음 목록 ---------- */
let recTimer = null, recStart = 0;
function recAward(it) { if (it && it.secs >= 5) { award('rec', 3, '녹음'); stat('rec', 1); } }
async function stopRec(label) {
  const it = await stopRecording(label || '녹음'); recAward(it);
  clearInterval(recTimer); $('recTime').textContent = '';
  $('recBig').textContent = '● 녹음 시작';
  $('recBtn').classList.remove('on'); $('recBtn').textContent = '● 녹음';
  renderRecs(); return it;
}
$('recBig').onclick = async () => {
  if (isRecording()) { await stopRec('녹음'); toast('녹음했어요'); return; }
  if (!(await ensureMic())) return;
  startRecording(); recStart = Date.now();
  $('recBig').textContent = '■ 녹음 멈춤';
  recTimer = setInterval(() => { const s = Math.round((Date.now() - recStart) / 1000); $('recTime').textContent = `● ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 300);
};
function renderRecs() {
  $('recCount').textContent = recordings.length || '';
  const box = $('recList');
  if (!recordings.length) { box.innerHTML = '<div class="empty">아직 녹음이 없어요</div>'; return; }
  box.innerHTML = recordings.map(r => {
    const ext = /mp4/.test(r.type) ? 'm4a' : /ogg/.test(r.type) ? 'ogg' : 'webm';
    const t = r.at, name = `단소_${t.getMonth() + 1}월${t.getDate()}일_${t.getHours()}시${String(t.getMinutes()).padStart(2, '0')}분.${ext}`;
    return `<div class="recItem"><b>${esc(r.label)}<br><span class="hint">${t.toLocaleTimeString('ko-KR', { hour:'2-digit', minute:'2-digit' })} · ${r.secs}초</span></b>
      <audio controls src="${r.url}"></audio><a class="btn ghost" href="${r.url}" download="${name}">⬇ 내려받기</a><button class="btn ghost danger" data-del="${r.id}">지우기</button></div>`;
  }).join('');
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { deleteRecording(+b.dataset.del); renderRecs(); });
}

/* ---------- 설정 ---------- */
ORDER.filter(k => k !== '남').forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = `${k} (${NOTES[k].hanja})`; $('calKey').appendChild(o); });
$('calKey').value = '임';
function calInfo() { $('calInfo').textContent = mic.offsetCents ? `지금 보정: ${mic.offsetCents > 0 ? '+' : ''}${mic.offsetCents} (반음의 ${Math.abs(mic.offsetCents)}%) ${mic.offsetCents > 0 ? '높게' : '낮게'}` : '보정 없음 (표준 음높이)'; }
$('setBtn').onclick = () => { $('sens').value = mic.sens; $('jvol').value = getSetting('jvol', 0.8); calInfo(); modal('settings'); };
$('setClose').onclick = () => modal('settings', false);
$('sens').oninput = () => setSens(+$('sens').value);
$('jvol').oninput = () => { setJangguVol(+$('jvol').value); setSetting('jvol', +$('jvol').value); };
$('calBtn').onclick = async () => {
  if (!(await ensureMic())) return;
  const k = $('calKey').value; $('calBtn').disabled = true;
  $('calInfo').textContent = `🎵 ${k}을(를) 2초 동안 고르게 불어요…`;
  try { await calibrate(k, 2000); toast('내 단소에 맞췄어요'); } catch (e) { toast(e.message, 3000); }
  $('calBtn').disabled = false; calInfo();
};
$('calReset').onclick = () => { resetTune(); calInfo(); };
setJangguVol(getSetting('jvol', 0.8));

/* ---------- 전체화면 ---------- */
const fsEl = document.documentElement;
const fsReq = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen;
const fsExit = document.exitFullscreen || document.webkitExitFullscreen;
const fsNow = () => document.fullscreenElement || document.webkitFullscreenElement;
if (!fsReq) $('fsBtn').style.display = 'none';
$('fsBtn').onclick = () => { try { fsNow() ? fsExit.call(document) : fsReq.call(fsEl); } catch (_) { toast('이 기기에서는 전체화면을 쓸 수 없어요'); } };
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => {
  $('fsPath').setAttribute('d', fsNow() ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
  $('fsBtn').title = fsNow() ? '전체화면 끝내기' : '전체화면';
  setTimeout(showScore, 250);
}));

/* ---------- 버전 ---------- */
$('verBtn').textContent = VERSION;
$('verList').innerHTML = CHANGELOG.map(c => `<div style="margin-bottom:1em"><b style="color:#2f6f5e">${c.v}</b> <span class="hint">${c.date}</span><ul>${c.items.map(i => '<li>' + i + '</li>').join('')}</ul></div>`).join('');
$('verBtn').onclick = () => modal('verBox');
$('verClose').onclick = () => modal('verBox', false);
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m && m.id !== 'editor') m.classList.remove('on'); }));

/* ---------- 시작 ---------- */
scoreHooks({ ensureMic, onRecChange:it => { recAward(it); renderRecs(); } });
breathHooks({ ensureMic });
initScore(); initTuner(); initBreath(); initPosture(); initPhoto(); renderRecs(); initMe(showTab);

/* ---------- 첫 화면 · 계정 ---------- */
async function enter(acc) {
  let data = null;
  try { data = await loadProfile(acc.key); } catch (e) { console.warn(e); }
  const st = await loadSettings(); flags.avatarOpen = !st || st.avatarOpen !== false;
  useAccount(acc, data, saveProfile);
  $('startScreen').classList.remove('on');
  showTab('me');
  toast(acc.isNew ? `${acc.name}, 환영해요! 계정을 만들었어요` : `${acc.name}, 반가워요!`);
}
async function doLogin() {
  const name = $('loginName').value, pin = $('loginPin').value.trim(), err = $('loginErr');
  err.textContent = '확인하는 중…'; $('loginBtn').disabled = true;
  try {
    const acc = await login(name, pin, nm => Promise.resolve(confirm(`“${nm}”은(는) 처음 보는 이름이에요.\n이 이름과 비밀번호로 새로 만들까요?`)));
    if (!acc) { err.textContent = '이름을 다시 확인해 주세요'; return; }
    err.textContent = ''; $('loginPin').value = '';
    await enter(acc);
  } catch (e) { err.textContent = e.message || '연결이 안 돼요. 잠시 뒤 다시 해 주세요'; console.warn(e); }
  finally { $('loginBtn').disabled = false; }
}
$('loginBtn').onclick = doLogin;
['loginName', 'loginPin'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); }));
$('loginPin').addEventListener('input', () => { $('loginPin').value = $('loginPin').value.replace(/\D/g, '').slice(0, 4); });
$('guestBtn').onclick = () => { clearAccount(); $('startScreen').classList.remove('on'); toast('연결 없이 연습해요. 기록은 이 태블릿에만 남아요', 3000); };
async function doLogout() {
  stopScore(); stopBreath(); if (isCameraOn()) stopCamera();
  if (isRecording()) await stopRec();
  await flush(); await logout(); clearAccount();
  modal('settings', false);
  $('loginName').value = ''; $('loginPin').value = ''; $('loginErr').textContent = '';
  $('startScreen').classList.add('on');
}
$('logoutBtn').onclick = doLogout; $('logoutBtn2').onclick = doLogout;
(async () => {
  $('loginErr').textContent = '연결하는 중…';
  try {
    const acc = await restore();
    $('loginErr').textContent = '';
    if (acc) await enter(acc);
  } catch (e) {
    console.warn(e);
    $('loginErr').textContent = '인터넷(Firebase)에 연결하지 못했어요.';
    $('guestBtn').hidden = false;
  }
})();
document.addEventListener('pointerdown', () => audio(), { once:true });
window.__danso = { mic };
