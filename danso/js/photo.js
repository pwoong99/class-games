/* =========================================================
   단소 단짝 — 자세 사진 (자세 코치 탭)
   사진 찍기 → 봐 줬으면 하는 곳 고르기 → 친구들과 선생님 / 선생님께만 보내기
   친구 사진에 별(3가지 기준)과 칭찬 스티커로 평가하기, 내 사진에 온 친구·선생님 평가 보기
   ========================================================= */
import { $, toast, modal, esc } from './ui.js';
import { award, getAccount, onGame } from './game.js';
import { currentChecks } from './posture.js';
import { sendPhoto, myPhotos, listGallery, reviewsBy, sendReview, deletePhoto, claimTeacher, tsMillis } from './cloud.js';

export const CRIT = ['바른 몸 (허리·어깨)', '단소 잡기 (각도·손)', '입 모양·표정'];
export const WORDS = ['👍 자세가 멋져요', '🎋 단소가 똑바로예요', '✋ 손 모양이 좋아요', '😊 표정이 편안해요',
  '📏 허리를 펴 봐요', '💪 어깨 힘을 빼 봐요', '↕️ 단소를 몸 가운데로', '👄 입술을 편하게'];
const ASK = ['허리·어깨', '단소 각도', '손 모양', '입 모양'];

let shot = null, ask = new Set(), to = 'all', galTab = 'friends', gallery = [], given = new Set(), busy = false;
const when = v => { const t = tsMillis(v); if (!t) return '방금'; const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours() < 12 ? '오전' : '오후'} ${(d.getHours() + 11) % 12 + 1}:${String(d.getMinutes()).padStart(2, '0')}`; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/* ---------- 찍기 ---------- */
async function take() {
  const v = $('pVideo');
  if (!v.srcObject || !v.videoWidth) { toast('먼저 카메라를 켜요'); return; }
  if (!getAccount()) { toast('로그인해야 사진을 보낼 수 있어요'); return; }
  if (busy) return; busy = true;
  const c = $('pCount');
  for (let n = 3; n > 0; n--) { c.textContent = n; c.className = 'pCount on'; await sleep(900); }
  c.textContent = ''; c.className = 'pCount flash'; setTimeout(() => c.className = 'pCount', 400);
  const W = 560, H = Math.round(W * v.videoHeight / v.videoWidth), cv = document.createElement('canvas');
  cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.translate(W, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, W, H);       // 화면처럼 거울 모양
  shot = { img:cv.toDataURL('image/jpeg', 0.72), checks:currentChecks().slice(0, 12) };
  busy = false; ask = new Set(); openShot();
}
function openShot() {
  $('shotImg').src = shot.img;
  $('shotChecks').innerHTML = shot.checks.length
    ? '<h3>AI 자세 점검</h3>' + shot.checks.map(k => `<span class="ckc ${k.s}">${k.s === 'ok' ? '✅' : k.s === 'warn' ? '⚠️' : '➖'} ${esc(k.t)}</span>`).join('')
    : '<p class="hint">AI 점검 결과 없이 사진만 보내요</p>';
  $('shotAsk').innerHTML = ASK.map(a => `<button class="chip ${ask.has(a) ? 'on' : ''}" data-a="${a}">${a}</button>`).join('');
  $('shotAsk').querySelectorAll('button').forEach(b => b.onclick = () => { ask.has(b.dataset.a) ? ask.delete(b.dataset.a) : ask.add(b.dataset.a); b.classList.toggle('on'); });
  $('shotTo').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.to === to); b.onclick = () => { to = b.dataset.to; openShot(); }; });
  $('shotSend').disabled = false;
  modal('shotBox');
}
async function send() {
  const acc = getAccount(); if (!acc || !shot) return;
  $('shotSend').disabled = true; $('shotSend').textContent = '보내는 중…';
  try {
    await sendPhoto(acc, { to, img:shot.img, checks:shot.checks, ask:[...ask] });
    modal('shotBox', false); shot = null;
    toast(to === 'all' ? '친구들과 선생님께 보냈어요!' : '선생님께 보냈어요!');
    award('photo', 5, '자세 사진 보내기');
  } catch (e) { console.error(e); toast('보내지 못했어요. 인터넷 연결을 확인해 주세요'); }
  $('shotSend').disabled = false; $('shotSend').textContent = '보내기';
}
function download() {
  if (!shot) return;
  const d = new Date(), a = document.createElement('a');
  a.href = shot.img; a.download = `단소자세_${d.getMonth() + 1}월${d.getDate()}일_${d.getHours()}시${d.getMinutes()}분.jpg`; a.click();
}

/* ---------- 사진 모음 ---------- */
async function openGallery(tab = galTab) {
  galTab = tab;
  $('galTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.g === tab));
  modal('galBox');
  $('galBody').innerHTML = '<p class="hint galMsg">불러오는 중…</p>';
  const acc = getAccount();
  if (!acc) { $('galBody').innerHTML = '<p class="hint galMsg">로그인하면 볼 수 있어요</p>'; return; }
  try { tab === 'friends' ? await renderFriends(acc) : await renderMine(acc); }
  catch (e) { console.error(e); $('galBody').innerHTML = '<p class="hint galMsg">불러오지 못했어요. 잠시 뒤 다시 해 주세요</p>'; }
}
async function refreshFriends(acc) {
  const [g, r] = await Promise.all([listGallery(), reviewsBy('from', acc.key)]);
  gallery = g.filter(p => p.key !== acc.key); given = new Set(r.map(x => x.photo));
  const n = gallery.filter(p => !given.has(p.id)).length;
  $('pGalNew').textContent = n ? n : '';
}
async function renderFriends(acc) {
  await refreshFriends(acc);
  if (!gallery.length) { $('galBody').innerHTML = '<p class="hint galMsg">아직 친구들이 보낸 사진이 없어요</p>'; return; }
  $('galBody').innerHTML = `<p class="hint">친구 자세를 보고 별과 칭찬 스티커를 보내 주세요. 평가하면 +3점 (하루 5번까지)</p><div class="galGrid">${gallery.map(p => `
    <div class="gCard ${given.has(p.id) ? 'done' : ''}"><img src="${p.img}" alt="">
      <div class="gInfo"><b>${esc(p.name)}</b><span>${when(p.at)}</span></div>
      ${p.ask && p.ask.length ? `<div class="gAsk">봐 줘요: ${p.ask.map(esc).join(', ')}</div>` : ''}
      <button class="btn ${given.has(p.id) ? 'ghost' : 'main'}" data-id="${p.id}">${given.has(p.id) ? '✓ 평가했어요' : '평가하기'}</button></div>`).join('')}</div>`;
  $('galBody').querySelectorAll('.gCard button').forEach(b => b.onclick = () => {
    const p = gallery.find(x => x.id === b.dataset.id); if (!given.has(p.id)) reviewView(p);
  });
}
function reviewView(p) {
  const st = [0, 0, 0], words = new Set();
  $('galBody').innerHTML = `<div class="revWrap"><img class="revImg" src="${p.img}" alt="">
    <div class="revSide"><h3>${esc(p.name)}의 자세 <span class="hint">${when(p.at)}</span></h3>
    ${p.ask && p.ask.length ? `<div class="gAsk">이 부분을 봐 달래요: <b>${p.ask.map(esc).join(', ')}</b></div>` : ''}
    ${CRIT.map((c, i) => `<div class="revRow"><span>${c}</span><span class="starBtns" data-i="${i}">${[1, 2, 3].map(n => `<button data-n="${n}">☆</button>`).join('')}</span></div>`).join('')}
    <h3>칭찬·도움 스티커 <span class="hint">(2개까지)</span></h3>
    <div class="pickRow" id="revWords">${WORDS.map(w => `<button class="chip" data-w="${w}">${w}</button>`).join('')}</div>
    <div class="err" id="revErr"></div>
    <div class="btns"><button class="btn ghost" id="revBack">← 목록</button><span style="flex:1"></span><button class="btn main" id="revSend">평가 보내기</button></div></div></div>`;
  $('galBody').querySelectorAll('.starBtns').forEach(sb => sb.querySelectorAll('button').forEach(b => b.onclick = () => {
    const i = +sb.dataset.i; st[i] = +b.dataset.n;
    sb.querySelectorAll('button').forEach(x => { const on = +x.dataset.n <= st[i]; x.textContent = on ? '★' : '☆'; x.classList.toggle('on', on); });
  }));
  $('revWords').querySelectorAll('button').forEach(b => b.onclick = () => {
    const w = b.dataset.w;
    if (words.has(w)) words.delete(w); else { if (words.size >= 2) { toast('스티커는 2개까지 고를 수 있어요'); return; } words.add(w); }
    b.classList.toggle('on', words.has(w));
  });
  $('revBack').onclick = () => openGallery('friends');
  $('revSend').onclick = async () => {
    if (st.some(x => !x)) { $('revErr').textContent = '세 가지 모두 별을 골라 주세요'; return; }
    const acc = getAccount(); $('revSend').disabled = true;
    try {
      await sendReview(acc, p, st, [...words]);
      given.add(p.id); award('review', 3, '친구 자세 평가'); toast(`${p.name}에게 평가를 보냈어요!`);
      openGallery('friends');
    } catch (e) { console.error(e); $('revErr').textContent = '보내지 못했어요. 다시 해 주세요'; $('revSend').disabled = false; }
  };
}
async function renderMine(acc) {
  const [ps, rv] = await Promise.all([myPhotos(acc.key), reviewsBy('owner', acc.key)]);
  await claimAll(ps);
  if (!ps.length) { $('galBody').innerHTML = '<p class="hint galMsg">아직 보낸 사진이 없어요. 📸 내 자세 사진 찍기로 찍어 보내 봐요!</p>'; return; }
  $('galBody').innerHTML = `<div class="mineList">${ps.map(p => {
    const rs = rv.filter(r => r.photo === p.id);
    const avg = i => rs.length ? (rs.reduce((a, r) => a + (r.stars[i] || 0), 0) / rs.length) : 0;
    const wc = {}; rs.forEach(r => (r.words || []).forEach(w => wc[w] = (wc[w] || 0) + 1));
    const t = p.tfb;
    return `<div class="mineCard"><img src="${p.img}" alt="">
      <div class="mineInfo">
        <div class="mineTop"><b>${when(p.at)}</b><span class="tag">${p.to === 'all' ? '친구들과 선생님' : '선생님께만'}</span><button class="chip" data-del="${p.id}">지우기</button></div>
        ${t ? `<div class="tfb"><b>🧑‍🏫 선생님 평가 ${stars(t.stars || 0)}</b>${t.pts ? ` <span class="ptsTag">+${t.pts}점</span>` : ''}${t.msg ? `<p>${esc(t.msg)}</p>` : ''}</div>`
            : '<div class="tfb wait">🧑‍🏫 선생님 평가를 기다리는 중</div>'}
        ${p.to === 'all' ? (rs.length ? `<div class="peer"><b>친구 ${rs.length}명이 평가했어요</b>
            ${CRIT.map((c, i) => `<span class="pc">${c} <em>${'★'.repeat(Math.round(avg(i)))}</em> ${avg(i).toFixed(1)}</span>`).join('')}
            <div class="pw">${Object.entries(wc).sort((a, b) => b[1] - a[1]).map(([w, n]) => `<span class="chip on">${esc(w)} ×${n}</span>`).join('')}</div>
            <div class="pnames hint">${rs.map(r => esc(r.fromName)).join(', ')}</div></div>`
          : '<div class="peer hint">아직 친구 평가가 없어요</div>') : ''}
      </div></div>`; }).join('')}</div>`;
  $('galBody').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('이 사진을 지울까요? 받은 평가도 함께 지워져요.')) return;
    const p = ps.find(x => x.id === b.dataset.del);
    try { await deletePhoto(acc.key, p); toast('사진을 지웠어요'); renderMine(acc); } catch (e) { toast('지우지 못했어요'); }
  });
}
/* 선생님이 주신 점수 받기 (한 번만) */
async function claimAll(ps) {
  for (const p of ps) {
    if (p.tfb && p.tfb.pts > 0 && !p.claimed) {
      try { await claimTeacher(p); p.claimed = true; award('teacher', Math.min(20, p.tfb.pts | 0), '선생님 평가'); } catch (e) { console.warn(e); }
    }
  }
}

export function initPhoto() {
  $('pShot').onclick = take;
  $('pGal').onclick = () => openGallery('friends');
  $('shotSend').onclick = send;
  $('shotSave').onclick = download;
  $('shotRetake').onclick = () => { modal('shotBox', false); take(); };
  $('shotClose').onclick = () => modal('shotBox', false);
  $('galClose').onclick = () => modal('galBox', false);
  $('galTabs').querySelectorAll('button').forEach(b => b.onclick = () => openGallery(b.dataset.g));
  onGame(async e => {
    if (e.type !== 'reset') return;
    const acc = getAccount(); $('pGalNew').textContent = '';
    if (!acc) return;
    try { await claimAll(await myPhotos(acc.key)); await refreshFriends(acc); } catch (er) { console.warn(er); }
  });
}
