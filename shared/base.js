/* =========================================================
   수업 게임 모음 — 공통 틀 (만든이 푸르이든)
   시작 화면(이름·색), 무작위 순서, 위쪽 바, 확인·끝·변경 기록 창, 소리, 전체 화면, 키패드, 주사위
   각 게임은 Base.init({...})로 설정을 넘김
   ========================================================= */
const $ = (id) => document.getElementById(id);
const COLORS = [
  { c: '#e5484d', n: '빨강' }, { c: '#3e7bfa', n: '파랑' }, { c: '#2fae60', n: '초록' },
  { c: '#f59f00', n: '주황' }, { c: '#9c4ddb', n: '보라' }, { c: '#e93d82', n: '분홍' }
];
const G = {
  players: [{ name: '친구 1', color: 0, score: 0 }, { name: '친구 2', color: 1, score: 0 }],
  turn: 0, first: 0, over: true, sound: true, busy: false
};
const pcolor = (i) => COLORS[G.players[i].color].c;
const pname = (i) => G.players[i].name;
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 수 뒤에 붙는 조사: josa(20, '을', '를') → '을' (이십: 받침 있음)
function josa(n, withB, noB) {
  const t = String(n).replace(/[^0-9]/g, ''); const last = t.slice(-1);
  const has = ['0', '1', '3', '6', '7', '8'].includes(last);
  return has ? withB : noB;
}
// 수 뒤의 '로/으로': 받침이 없거나 ㄹ 받침(1·7·8)이면 '로'
function ro(n) { const last = String(n).replace(/[^0-9]/g, '').slice(-1); return ['3', '6', '0'].includes(last) ? '으로' : '로'; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const Base = { cfg: null };
const FS_ICON = '<svg class="i-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><svg class="i-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
const SND_ICON = '<svg class="i-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg><svg class="i-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
const END_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5" fill="currentColor"/></svg>';
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

/* ---------- 화면·창 ---------- */
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); if (Base.cfg && Base.cfg.onShow) Base.cfg.onShow(id); }
function openM(id) { $(id).classList.add('on'); }
function closeM(id) { $(id).classList.remove('on'); }

/* ---------- 소리 ---------- */
let AC = null;
function beep(f, d = 0.12, type = 'sine', vol = 0.15, delay = 0) {
  if (!G.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) { /* 소리를 못 내도 게임은 계속 */ }
}
const sfx = {
  tap() { beep(800, 0.04, 'sine', 0.06); },
  good() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.18, 'triangle', 0.14, i * 0.09)); },
  bad() { beep(300, 0.2, 'sawtooth', 0.08); beep(220, 0.3, 'sawtooth', 0.08, 0.15); },
  pass() { beep(440, 0.12, 'sine', 0.1); beep(330, 0.16, 'sine', 0.1, 0.1); },
  dice() { for (let i = 0; i < 6; i++) beep(300 + Math.random() * 300, 0.04, 'square', 0.04, i * 0.07); },
  step() { beep(660, 0.05, 'triangle', 0.08); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => beep(f, 0.25, 'triangle', 0.15, i * 0.12)); }
};
function toggleSound() { G.sound = !G.sound; document.querySelectorAll('.snd').forEach((b) => { b.classList.toggle('off', !G.sound); b.title = G.sound ? '소리 끄기' : '소리 켜기'; }); }

/* ---------- 전체 화면 ---------- */
function toggleFull() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) f.call(el); }
}

/* ---------- 배경 별 ---------- */
function drawBgStars() {
  const c = $('stars'); if (!c) return;
  const x = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const a = Base.cfg && Base.cfg.starAlpha != null ? Base.cfg.starAlpha : 0.7;
  if (a <= 0) return;
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * a + 0.15})`; x.beginPath(); x.arc(Math.random() * c.width, Math.random() * c.height, Math.random() * 1.6 + 0.3, 0, 7); x.fill(); }
}

/* ---------- 시작 화면 ---------- */
function buildChips() {
  [0, 1].forEach((p) => {
    const box = $('c' + p); if (!box) return;
    box.innerHTML = '';
    COLORS.forEach((col, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (G.players[p].color === i ? ' sel' : '') + (G.players[1 - p].color === i ? ' dis' : '');
      b.style.background = col.c; b.title = col.n;
      b.onclick = () => { G.players[p].color = i; buildChips(); sfx.tap(); };
      box.appendChild(b);
    });
  });
}
// 선택 버튼 묶음: <div class="seg" id="..."><button data-v="..">..</button></div>
function segInit(id, cb) {
  const box = $(id); if (!box) return;
  box.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    box.querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b)); cb(b.dataset.v); sfx.tap();
  }));
  const sel = box.querySelector('button.sel'); if (sel) cb(sel.dataset.v);
}
function readNames() { [0, 1].forEach((p) => (G.players[p].name = ($('n' + p).value.trim() || '친구 ' + (p + 1)))); }

/* ---------- 순서 정하기(무작위) + 시작 ---------- */
function startGame() {
  readNames();
  const w = Math.random() < 0.5 ? 0 : 1;
  G.first = w; G.turn = w; G.over = false; G.busy = true;
  G.players.forEach((p) => (p.score = 0));
  Base.cfg.onNewGame(w);
  show('game');
  renderCards();
  let k = 0; const total = 12 + w;
  const spin = () => {
    const who = k % 2; G.turn = who; renderCards(); sfx.tap();
    toast(pname(who), '누가 먼저 할까요?', 400);
    k++;
    if (k <= total) setTimeout(spin, 70 + k * 12);
    else {
      G.turn = w; renderCards(); sfx.good();
      toast(`${pname(w)} 먼저 시작!`, Base.cfg.startHint || '', 1700);
      setTimeout(() => { G.busy = false; Base.cfg.onReady && Base.cfg.onReady(); }, 1500);
    }
  };
  spin();
}
function renderCards() {
  const unit = Base.cfg.unit || '점';
  $('pcards').innerHTML = G.players.map((p, i) => `
    <div class="pcard ${G.turn === i && !G.over ? 'turn' : ''}">
      <div class="dot" style="background:${pcolor(i)}"></div>
      <div><div class="tt">지금 차례</div><div class="nm">${esc(p.name)}</div></div>
      <div class="sc">${Base.cfg.scoreText ? Base.cfg.scoreText(i) : `${p.score}<small>${unit}</small>`}</div>
    </div>`).join('');
}
function nextTurn(msg) {
  if (G.over) return;
  G.turn = 1 - G.turn; renderCards();
  toast(`${pname(G.turn)} 차례`, msg || '', 1100);
}

/* ---------- 알림 ---------- */
let toastTimer = null;
function toast(a, b, ms = 1500) {
  const t = $('toast'); t.querySelector('.t1').textContent = a; t.querySelector('.t2').textContent = b || '';
  t.querySelector('.t2').style.display = b ? '' : 'none';
  t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

/* ---------- 끝내기·처음으로 ---------- */
let quitAction = () => {};
function setQuit(t, txt, ok, fn) { $('quitTitle').textContent = t; $('quitText').textContent = txt; $('quitOk').textContent = ok; quitAction = fn; openM('quitModal'); }
function confirmEnd() { if (!G.over) setQuit('놀이를 끝낼까요?', '지금까지의 점수로 결과를 보여 줘요.', '끝내기', () => endGame()); }
function askHome() {
  if (G.over) { show('start'); return; }
  setQuit('처음 화면으로 갈까요?', '지금 하던 놀이는 사라져요.', '처음으로', () => { G.over = true; Base.cfg.onAbort && Base.cfg.onAbort(); show('start'); });
}
// 결과 창: title을 주지 않으면 점수로 승패를 정함
function endGame(title, sub) {
  if (G.over && !title) return;
  G.over = true; renderCards();
  const [a, b] = G.players;
  const unit = Base.cfg.unit || '점';
  $('endTitle').textContent = title || (a.score === b.score ? '비겼어요!' : `${(a.score > b.score ? a : b).name} 승리!`);
  $('endSub').textContent = sub || '';
  $('endScores').innerHTML = G.players.map((p, i) => `<div style="border:4px solid ${pcolor(i)}"><div class="nm" style="color:${pcolor(i)}">${esc(p.name)}</div><div class="n">${Base.cfg.endScoreText ? Base.cfg.endScoreText(i) : p.score}</div><div>${Base.cfg.endUnit || unit}</div></div>`).join('');
  sfx.win();
  setTimeout(() => openM('endModal'), 700);
}
function openLog() {
  $('logList').innerHTML = Base.cfg.changelog.map((c) => `<li><b>${c[0]}</b> (${c[1]}) — ${c[2]}</li>`).join('');
  openM('logModal');
}

/* ---------- 숫자 키패드 ---------- */
// keypadHTML(true) → 소수점 있는 키패드. 누르면 onKey('7' | '.' | '⌫' | 'C')
function keypadHTML(dot = true) {
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', dot ? '.' : 'C', '0', '⌫'];
  return `<div class="keypad">${keys.map((k) => `<button data-k="${k}" class="${k === '⌫' || k === 'C' ? 'fn' : ''}">${k}</button>`).join('')}</div>`;
}
function bindKeypad(root, onKey) {
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b || !root.contains(b)) return; sfx.tap(); onKey(b.dataset.k); });
}
// 입력 글자에 키 하나 적용 (자릿수 제한)
function typeKey(str, k, max = 7) {
  if (k === '⌫') return str.slice(0, -1);
  if (k === 'C') return '';
  if (k === '.') return str.includes('.') ? str : (str === '' ? '0.' : str + '.');
  if (str.replace('.', '').length >= max) return str;
  if (str === '0') return k;
  return str + k;
}
function shakeEl(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

/* ---------- 주사위 ---------- */
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function diceHTML(n, id) { return `<div class="dice" ${id ? `id="${id}"` : ''}>${Array.from({ length: 9 }, (_, i) => `<i class="${(PIPS[n] || []).includes(i) ? 'on' : ''}"></i>`).join('')}</div>`; }
function setDice(el, n) { el.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', (PIPS[n] || []).includes(i))); }
// 주사위 굴리는 모습 → 결과 돌려줌
async function rollDice(els) {
  sfx.dice();
  els.forEach((el) => el.classList.add('rolling'));
  const t0 = Date.now(); let res = els.map(() => rand(1, 6));
  while (Date.now() - t0 < 700) { res = els.map(() => rand(1, 6)); els.forEach((el, i) => setDice(el, res[i])); await sleep(80); }
  els.forEach((el) => el.classList.remove('rolling'));
  return res;
}

/* ---------- 공통 창 넣기 + 시작 ---------- */
Base.init = function (cfg) {
  Base.cfg = cfg;
  document.title = cfg.title + ' — 수업 게임 모음';
  // 위쪽 바
  const tb = document.createElement('div');
  tb.className = 'topbar';
  tb.innerHTML = `<button class="iconbtn" onclick="askHome()">← 처음으로</button>
    <div class="logo">${cfg.logoHTML || cfg.title}</div>
    <div class="pcards" id="pcards"></div>
    <button class="iconbtn" onclick="openM('rulesModal')">놀이 방법</button>
    <button class="iconbtn ico snd" id="soundBtn" onclick="toggleSound()" title="소리 끄기" aria-label="소리">${SND_ICON}</button>
    <button class="iconbtn fs-toggle" id="fsBtn" onclick="toggleFull()" title="전체 화면" aria-label="전체 화면">${FS_ICON}</button>
    <button class="iconbtn ico" onclick="confirmEnd()" title="끝내기" aria-label="끝내기">${END_ICON}</button>`;
  $('game').prepend(tb);
  // 공통 창들
  const wrap = document.createElement('div');
  wrap.innerHTML = `
  <div class="toast" id="toast"><div class="t1"></div><div class="t2"></div></div>
  <div class="modal" id="quitModal" onclick="if(event.target===this)closeM('quitModal')">
    <div class="mbox endbox" style="width:520px">
      <h2 style="font-size:34px" id="quitTitle"></h2>
      <p style="margin:14px 0 6px;font-size:18px" id="quitText"></p>
      <div class="btnrow"><button class="btn small gray" onclick="closeM('quitModal')">계속하기</button>
      <button class="btn small" id="quitOk" onclick="closeM('quitModal');quitAction()"></button></div>
    </div>
  </div>
  <div class="modal" id="endModal">
    <div class="mbox endbox">
      <h2 id="endTitle"></h2><div class="sub" id="endSub"></div>
      <div class="scores" id="endScores"></div>
      <div class="btnrow"><button class="btn small gray" onclick="closeM('endModal');show('start')">처음으로</button>
      <button class="btn" onclick="closeM('endModal');startGame()">한 판 더</button></div>
    </div>
  </div>
  <div class="modal" id="logModal" onclick="if(event.target===this)closeM('logModal')">
    <div class="mbox log"><button class="close-x" onclick="closeM('logModal')">×</button><h2>변경 기록</h2><ul id="logList"></ul></div>
  </div>`;
  document.body.append(...wrap.children);
  document.querySelectorAll('.ver').forEach((e) => (e.textContent = cfg.version));
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => {
    document.querySelectorAll('.fs-toggle').forEach((b) => { b.classList.toggle('on', isFull()); b.title = isFull() ? '전체 화면 끄기' : '전체 화면'; });
    cfg.onResize && setTimeout(cfg.onResize, 150);
  }));
  // 시작 화면 오른쪽 위 도구 모음: 놀이 방법 · 소리 · 전체 화면 · 끝내기(게임 모음으로 나가기)
  const tools = document.createElement('div');
  tools.className = 'starttools';
  tools.innerHTML = `<button class="iconbtn" onclick="openM('rulesModal')">놀이 방법</button>
    <button class="iconbtn ico snd" onclick="toggleSound()" title="소리 끄기" aria-label="소리">${SND_ICON}</button>
    <button class="iconbtn ico fs-toggle" onclick="toggleFull()" title="전체 화면" aria-label="전체 화면">${FS_ICON}</button>
    <button class="iconbtn ico" onclick="location.href='../'" title="끝내기(게임 모음으로)" aria-label="끝내기">${END_ICON}</button>`;
  $('start').appendChild(tools);
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) document.querySelectorAll('.fs-toggle').forEach((b) => (b.style.display = 'none'));
  buildChips(); drawBgStars();
  window.addEventListener('resize', () => { drawBgStars(); cfg.onResize && cfg.onResize(); });
};
