/* =========================================================
   단소 단짝 — 내 단짝 (아바타 꾸미기 · 레벨 · 점수 알림)
   그림(img/avatar/…)이 아직 없으면 기본 캐릭터 그림과 이름 카드로 보여 줘요.
   ========================================================= */
import { CATS, CAT, SKINS, LAYERS, HAIRBACK, partSrc, thumbSrc } from './avatar-data.js?v=2.5';
import { flags, profile, progress, onGame, setAvatar, RULES, CAPS, LEVELS, TITLES } from './game.js';
import { $, modal, esc } from './ui.js';

const UI_CATS = [{ id:'skin', name:'피부색' }, ...CATS.map(c => ({ id:c.id, name:c.name }))];
let curCat = 'face';
const okCache = {};             // 그림 파일이 있는지 기억

function probe(src) {
  if (src in okCache) return Promise.resolve(okCache[src]);
  return new Promise(res => { const im = new Image(); im.onload = () => res(okCache[src] = true); im.onerror = () => res(okCache[src] = false); im.src = src; });
}

/* ---------- 기본 캐릭터 (그림이 준비되기 전) ---------- */
function fallbackSVG(av) {
  const skin = (SKINS.find(s => s.id === av.skin) || SKINS[0]).color;
  return `<svg viewBox="0 0 200 200" class="avSvg" aria-label="기본 캐릭터">
    <rect x="48" y="120" width="104" height="80" rx="34" fill="#f2c94c" stroke="#5b3a1e" stroke-width="3"/>
    <path d="M48 150 h18 v40 h-18z M134 150 h18 v40 h-18z" fill="#e2564b"/><path d="M48 160 h18 v8 h-18z M134 160 h18 v8 h-18z" fill="#3a7bd5"/>
    <path d="M88 122 l12 22 l12 -22" fill="#fff" stroke="#5b3a1e" stroke-width="3"/>
    <ellipse cx="100" cy="78" rx="52" ry="50" fill="${skin}" stroke="#5b3a1e" stroke-width="3"/>
    <path d="M48 74 q4 -50 52 -50 q48 0 52 50 q-14 -26 -52 -26 q-38 0 -52 26z" fill="#2b2320" stroke="#5b3a1e" stroke-width="3"/>
    <path d="M76 80 q8 -8 16 0 M108 80 q8 -8 16 0" stroke="#2b2320" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="70" cy="96" r="7" fill="#f4a3a3" opacity=".7"/><circle cx="130" cy="96" r="7" fill="#f4a3a3" opacity=".7"/>
    <rect x="94" y="100" width="12" height="96" rx="6" fill="#d8b46a" stroke="#5b3a1e" stroke-width="3"/>
    <circle cx="100" cy="140" r="9" fill="${skin}" stroke="#5b3a1e" stroke-width="3"/><circle cx="100" cy="168" r="9" fill="${skin}" stroke="#5b3a1e" stroke-width="3"/>
  </svg>`;
}

/* ---------- 아바타 그리기 (겹쳐 쌓기) ---------- */
export async function renderAvatar(box, av = profile.avatar, { note = true } = {}) {
  const layers = LAYERS.map(cat => {
    if (cat === 'hands') return { cat, src:partSrc('hands', null, av.skin) };
    const id = cat === 'hairback' ? (HAIRBACK.includes(av.hair) ? av.hair : null) : av[cat];
    if (!id || id === 'none') return null;
    return { cat, src:partSrc(cat, id, av.skin) };
  }).filter(Boolean);
  const ok = await Promise.all(layers.map(l => probe(l.src)));
  const body = layers.filter((l, i) => l.cat !== 'bg' && ok[i]);
  const needBody = ['face', 'clothes', 'hands'];
  const full = needBody.every(c => layers.some((l, i) => l.cat === c && ok[i]));
  const bgL = layers.find(l => l.cat === 'bg'), bgOk = bgL && ok[layers.indexOf(bgL)];
  let html = bgOk ? `<img src="${bgL.src}" alt="">` : '<div class="avBgPh"></div>';
  if (full) html += body.map(l => `<img src="${l.src}" alt="">`).join('');
  else html += fallbackSVG(av) + (note ? '<div class="avNote">그림 준비 중이에요</div>' : '');
  box.innerHTML = html;
}

/* ---------- 머리 위 레벨 칩 ---------- */
export function renderChip() {
  const p = progress();
  $('lvChip').innerHTML = `<b>Lv.${p.lv}</b><span class="chipName">${esc(profile.name || '')}</span><i><u style="width:${p.pct}%"></u></i>`;
  $('lvChip').title = `${p.title} — ${p.need ? `다음 레벨까지 ${p.need - p.cur}점` : '최고 레벨'}`;
}

/* ---------- 내 단짝 화면 ---------- */
function renderInfo() {
  const p = progress();
  $('meLv').textContent = `Lv.${p.lv}`;
  $('meTitle').textContent = p.title;
  $('meBar').style.width = p.pct + '%';
  $('meXp').textContent = p.need ? `${profile.xp}점 · 다음 레벨까지 ${p.need - p.cur}점` : `${profile.xp}점 · 최고 레벨!`;
  const got = profile.day && profile.got ? Object.entries(profile.got).reduce((a, [, v]) => a + v, 0) : 0;
  $('meToday').textContent = `오늘 얻은 점수 ${got}점`;
  $('meName').textContent = profile.name || '손님';
}
function renderCats() {
  $('avCats').innerHTML = UI_CATS.map(c => `<button data-c="${c.id}" class="${c.id === curCat ? 'on' : ''}">${c.name}</button>`).join('');
  $('avCats').querySelectorAll('button').forEach(b => b.onclick = () => { curCat = b.dataset.c; renderCats(); renderItems(); });
}
async function renderItems() {
  const lv = progress().lv, grid = $('avItems');
  if (curCat === 'skin') {
    grid.innerHTML = SKINS.map(s => `<button class="it ${profile.avatar.skin === s.id ? 'on' : ''}" data-id="${s.id}"><span class="sw" style="background:${s.color}"></span><b>${s.name}</b></button>`).join('');
  } else {
    const c = CAT[curCat];
    grid.innerHTML = c.items.map(it => {
      const locked = !flags.avatarOpen && lv < it.lv, src = it.id === 'none' ? '' : thumbSrc(curCat, it.id, profile.avatar.skin);
      return `<button class="it ${profile.avatar[curCat] === it.id ? 'on' : ''} ${locked ? 'locked' : ''}" data-id="${it.id}" ${locked ? 'disabled' : ''}>
        <span class="th" data-src="${src}">${it.id === 'none' ? '✕' : ''}</span><b>${esc(it.name)}</b>${locked ? `<small>🔒 Lv.${it.lv}</small>` : ''}</button>`;
    }).join('');
    grid.querySelectorAll('.th[data-src]').forEach(async el => {
      const src = el.dataset.src; if (!src) return;
      if (await probe(src)) el.innerHTML = `<img src="${src}" alt="">`; else el.classList.add('ph');
    });
  }
  grid.querySelectorAll('.it:not(.locked)').forEach(b => b.onclick = () => {
    setAvatar(curCat, b.dataset.id); renderItems(); renderAvatar($('avBig'));
  });
}
function renderRules() {
  $('rulesList').innerHTML = `<table class="rules"><tr><th>활동</th><th>언제</th><th>점수</th></tr>${RULES.map(r => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>
    <p class="hint">같은 활동으로 하루에 얻을 수 있는 점수에는 한도가 있어요 (악보 ${CAPS.score} · 목표 음 ${CAPS.tuner} · 긴 소리 ${CAPS.breath} · 자세 ${CAPS.pose} · 녹음 ${CAPS.rec}점). 여러 활동을 골고루 해 봐요!</p>
    <h3 style="margin-top:.8em">레벨과 칭호</h3><div class="lvList">${TITLES.slice(1).map((t, i) => `<span>Lv.${i + 1} ${t} <small>${LEVELS[i + 1]}점</small></span>`).join('')}</div>`;
}

/* 점수 알림 · 레벨 업 창 */
let popT = null;
function pop(text, cls = '') {
  const e = $('xpPop'); e.className = 'xpPop on ' + cls; e.innerHTML = text;
  clearTimeout(popT); popT = setTimeout(() => e.classList.remove('on'), 2200);
}
function levelUp(e) {
  $('luLv').textContent = `Lv.${e.lv}`;
  $('luTitle').textContent = e.title;
  renderAvatar($('luAv'), profile.avatar, { note:false });
  $('luItems').innerHTML = e.items.length ? '<b>새로 열린 꾸미기</b><div>' + e.items.map(i => `<span>${i.cat} · ${esc(i.name)}</span>`).join('') + '</div>' : '';
  modal('levelUp');
}

export function initMe(goTab) {
  renderCats(); renderItems(); renderInfo(); renderChip(); renderRules();
  renderAvatar($('avBig'));
  $('rulesBtn').onclick = () => modal('rules');
  $('rulesClose').onclick = () => modal('rules', false);
  $('lvChip').onclick = () => goTab('me');
  $('luGo').onclick = () => { modal('levelUp', false); goTab('me'); };
  $('luClose').onclick = () => modal('levelUp', false);
  onGame(e => {
    if (e.type === 'xp') {
      pop(`+${e.gained}점 <small>${esc(e.label || '')}${e.bonus ? ' · 출석 +' + e.bonus : ''}${e.capped ? ' · 오늘 한도' : ''}</small>`);
      renderChip(); renderInfo();
    } else if (e.type === 'capped') pop(`오늘은 ${esc(e.label || '이 활동')} 점수를 다 받았어요`, 'dim');
    else if (e.type === 'levelup') { renderItems(); setTimeout(() => levelUp(e), 900); }
    else if (e.type === 'reset') { renderCats(); renderItems(); renderInfo(); renderChip(); renderAvatar($('avBig')); }
  });
}
export function showMe() { renderInfo(); renderItems(); renderAvatar($('avBig')); }
