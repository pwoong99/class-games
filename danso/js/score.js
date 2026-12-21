/* =========================================================
   단소 단짝 — 악보 연습 (정간보 보기 · 본보기 · 반주 맞춰 불기 · 기다려 주는 연습 · 구간 반복 · 녹음)
   ========================================================= */
import { NOTES, JANGDAN, BUILTIN, parseScore, buildEvents, loadMine, saveMine, importFromHash, shareUrl, getSetting, setSetting } from './data.js';
import { playDanso, noteFreq, startTransport, stopTransport, audio } from './sound.js';
import { mic, onPitch, startMic, muteFor, startRecording, stopRecording, isRecording } from './pitch.js';
import { fingeringSVG } from './fingering.js';
import { $, toast, modal, esc, showResult } from './ui.js';
import { award, stat } from './game.js';

let mine = loadMine();
let song = null;              // { ...정보, cells, events }
let cursor = 0, range = null, rangeMode = false, loop = false;
let mode = 'idle';            // idle | demo | beat | follow
let labelMode = getSetting('label', 'hangul'), dir = getSetting('dir', 'v');
const hooks = { onRecChange:null, ensureMic:null };
export function scoreHooks(h) { Object.assign(hooks, h); }

const allSongs = () => [...BUILTIN, ...mine.map(s => ({ ...s, mine:true }))];
function songById(id) {
  const s = allSongs().find(x => x.id === id); if (!s) return null;
  const { cells } = parseScore(s.text);
  return { ...s, cells, events:buildEvents(cells) };
}
function fillSongs(selId) {
  const sel = $('songSel'); sel.innerHTML = '';
  const g1 = document.createElement('optgroup'); g1.label = '연습 가락';
  const g2 = document.createElement('optgroup'); g2.label = '내가 만든 악보 (이 기기)';
  allSongs().forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.title; (s.mine ? g2 : g1).appendChild(o); });
  sel.appendChild(g1); if (g2.children.length) sel.appendChild(g2);
  if (selId && allSongs().some(s => s.id === selId)) sel.value = selId;
}
function pick() {
  stopAll();
  song = songById($('songSel').value); if (!song) return;
  cursor = 0; range = null; rangeMode = false; $('rangeBtn').classList.remove('on');
  $('jdSel').value = song.jangdan;
  $('bpm').value = song.bpm; $('bpmVal').textContent = song.bpm;
  setSetting('lastSong', song.id);
  render(); showDock(evAtCell(0));
}

/* ---------- 정간보 그리기 ---------- */
function noteHTML(s) {
  if (s.t === 'hold') return `<div class="sub hold">ㅡ</div>`;
  if (s.t === 'rest') return `<div class="sub rest">△</div>`;
  const n = NOTES[s.key], hi = s.high ? '<span class="hi">청</span>' : '';
  if (labelMode === 'hanja') return `<div class="sub">${hi}<span class="hj">${n.hanja}</span></div>`;
  if (labelMode === 'both') return `<div class="sub"><span class="k">${hi}${n.key}</span><span class="hjs">${n.hanja}</span></div>`;
  return `<div class="sub"><span class="k">${hi}${n.key}</span></div>`;
}
export function render() {
  if (!song) return;
  const sheet = $('sheet'), wrap = $('sheetWrap');
  sheet.className = dir;
  const per = song.dg * song.jg, gaks = Math.max(1, Math.ceil(song.cells.length / per));
  const W = wrap.clientWidth, H = wrap.clientHeight;
  if (dir === 'v') {
    const cellH = (H - 30) / per;
    const colW = Math.max(62, Math.min(120, cellH * 1.55, (W - 30) / Math.min(gaks, 4)));
    const fs = Math.max(14, Math.min(cellH * (labelMode === 'both' ? 0.42 : 0.6), colW * 0.42));
    sheet.style.setProperty('--colW', colW + 'px'); sheet.style.setProperty('--noteFs', fs + 'px');
  } else {
    const cellW = (W - 30) / per;
    const rowH = Math.max(54, Math.min(130, Math.max(cellW * 1.15, (H - 30) / gaks)));
    const fs = Math.max(14, Math.min(cellW * 0.42, rowH * (labelMode === 'both' ? 0.38 : 0.5)));
    sheet.style.setProperty('--rowH', rowH + 'px'); sheet.style.setProperty('--noteFs', fs + 'px');
  }
  let html = '';
  for (let g = 0; g < gaks; g++) {
    html += `<div class="gak" data-g="${g}">`;
    for (let d = 0; d < song.dg; d++) {
      html += '<div class="dg">';
      for (let j = 0; j < song.jg; j++) {
        const i = g * per + d * song.jg + j, c = song.cells[i];
        html += c ? `<div class="cell" data-i="${i}">${c.subs.map(noteHTML).join('')}</div>` : `<div class="cell" style="cursor:default"></div>`;
      }
      html += '</div>';
    }
    html += '</div>';
  }
  sheet.innerHTML = html;
  sheet.scrollTop = 0; sheet.scrollLeft = dir === 'v' ? sheet.scrollWidth : 0;
  paintRange(); markCur(cursor, false);
}
const cellEl = i => $('sheet').querySelector(`.cell[data-i="${i}"]`);
function paintRange() {
  const [a, b] = rangeAB();
  $('sheet').querySelectorAll('.cell[data-i]').forEach(c => {
    const i = +c.dataset.i;
    c.classList.toggle('inRange', !!range && i >= a && i <= b);
    c.classList.toggle('rStart', !!range && i === a);
  });
  $('rangeInfo').textContent = range ? `구간: ${a + 1}~${b + 1}번째 칸` + (range.b === null ? ' (끝 칸을 눌러요)' : '') : (rangeMode ? '시작 칸을 눌러요' : '');
}
function rangeAB() {
  if (range) { const b = range.b ?? range.a; return [Math.min(range.a, b), Math.max(range.a, b)]; }
  return [cursor, song.cells.length - 1];
}
function markCur(i, scroll = true) {
  $('sheet').querySelectorAll('.cell.cur').forEach(c => c.classList.remove('cur'));
  [].concat(i).forEach(k => { const c = cellEl(k); if (c) c.classList.add('cur'); });
  const c = cellEl([].concat(i)[0]);
  if (c && scroll) c.scrollIntoView({ block:'nearest', inline:'center', behavior:'smooth' });
}
function clearMarks() { $('sheet').querySelectorAll('.cell.hit,.cell.miss').forEach(c => c.classList.remove('hit', 'miss')); }
function mark(ev, cls) { ev.cells.forEach(i => { const c = cellEl(i); if (c) { c.classList.remove('hit', 'miss'); c.classList.add(cls); } }); }

/* 칸 → 그 칸에 소리 나는 사건 */
function evAtCell(i) {
  return song.events.find(e => i >= Math.floor(e.start) && i < Math.ceil(e.start + e.len - 1e-6)) || song.events.find(e => e.start >= i) || null;
}
function showDock(ev) {
  const nx = ev ? song.events[ev.idx + 1] : null;
  $('fNow').innerHTML = ev ? fingeringSVG(ev.key, { high:ev.high }) : '';
  $('fNext').innerHTML = nx ? fingeringSVG(nx.key, { high:nx.high, compact:true }) : '';
}
function say(html) { $('say').innerHTML = html; }

/* ---------- 칸 누르기 ---------- */
function onCellTap(e) {
  const c = e.target.closest('.cell[data-i]'); if (!c || mode !== 'idle') return;
  const i = +c.dataset.i;
  if (rangeMode) {
    if (!range || range.b !== null) range = { a:i, b:null };
    else { range.b = i; rangeMode = false; $('rangeBtn').classList.remove('on'); toast('구간을 정했어요. 🔁 반복을 켜면 계속 되풀이해요'); }
    paintRange(); return;
  }
  cursor = i; paintRange();
  $('sheet').querySelectorAll('.cell.sel').forEach(x => x.classList.remove('sel')); c.classList.add('sel');
  const ev = evAtCell(i); showDock(ev);
  if (ev) { muteFor(900); playDanso(noteFreq(ev.key, ev.high), 0.8); say(`<b>${ev.high ? '청' : ''}${ev.key}</b> (${NOTES[ev.key].hanja}) — 여기부터 시작해요`); }
}

/* ---------- 연주 ---------- */
let offPitch = null, beatState = null, fol = null;
function setMode(m) {
  mode = m;
  ['demoBtn', 'beatBtn', 'followBtn'].forEach(id => $(id).classList.toggle('on', ({ demo:'demoBtn', beat:'beatBtn', follow:'followBtn' })[m] === id));
}
export function stopAll() {
  stopTransport(); mic.muteUntil = 0;
  if (fol) { fol = null; }
  beatState = null;
  $('countIn').classList.remove('on');
  setMode('idle');
}
function transportOpts(extra) {
  const [a, b] = rangeAB();
  return { cells:song.cells, events:song.events, dg:song.dg, jg:song.jg, bpm:+$('bpm').value, jangdan:$('jdSel').value, from:a, to:b, loop, ...extra };
}
function demo() {
  if (mode === 'demo') { stopAll(); return; }
  stopAll(); audio(); setMode('demo'); clearMarks();
  mic.muteUntil = Infinity;                          // 본보기 소리를 내 소리로 착각하지 않게
  say('🔊 본보기를 들어요. 아래 운지를 눈으로 따라가요');
  startTransport(transportOpts({
    playNotes:true, countIn:false,
    onCell:i => markCur(i),
    onEvent:ev => showDock(ev),
    onEnd:() => { stopAll(); say('본보기가 끝났어요. 이제 🎯 기다려 주는 연습이나 🥁 반주 맞춰 불기를 해 봐요'); },
  }));
}

/* 🥁 반주 맞춰 불기: 장단에 맞춰 칸이 움직이고, 음마다 맞았는지 색으로 */
async function beat() {
  if (mode === 'beat') { stopAll(); return; }
  if (!(await hooks.ensureMic())) return;
  stopAll(); setMode('beat'); clearMarks();
  if ($('jdSel').value === 'none') toast('장단이 "반주 없음"이에요. 박을 듣고 싶으면 장단을 골라요');
  const st = beatState = { hits:0, total:0, active:null };
  say('하나 둘 셋… 들어가요!');
  startTransport(transportOpts({
    playNotes:false, countIn:true,
    onCount:n => { const ci = $('countIn'); ci.textContent = n; ci.classList.add('on'); },
    onCell:i => { $('countIn').classList.remove('on'); markCur(i); },
    onLoop:() => { clearMarks(); st.hits = 0; st.total = 0; },
    onEvent:(ev, t, dur) => {
      if (beatState !== st) return;
      showDock(ev); say(`<b>${ev.high ? '청' : ''}${ev.key}</b> 불어요`);
      const a = { ev, match:0, n:0, t0:performance.now(), dur:dur * 1000 };
      st.active = a;
      setTimeout(() => {
        if (beatState !== st) return;
        const ok = a.n > 2 && a.match / a.n >= 0.35;
        st.total++; if (ok) st.hits++;
        mark(ev, ok ? 'hit' : 'miss');
        if (st.active === a) st.active = null;
      }, Math.max(150, dur * 1000 - 40));
    },
    onEnd:() => {
      const s = st; stopAll();
      const pct = s.total ? Math.round(s.hits / s.total * 100) : 0;
      if (s.total) { award('score', Math.round(pct / 10) + 5 + (pct >= 90 ? 10 : 0), '반주 맞춰 불기'); stat('beat', 1); }
      showResult({ title:pct >= 90 ? '완벽해요! 🎉' : pct >= 60 ? '잘했어요! 👏' : '끝까지 해냈어요! 💪', stars:pct >= 90 ? 3 : pct >= 60 ? 2 : 1,
        text:`${esc(song.title)}<br>맞게 분 음 ${s.hits} / ${s.total} (${pct}%)<br><span class="hint">빨간 칸은 다시 연습해 봐요. ✂️ 구간 + 🔁 반복이 도움이 돼요</span>`, onAgain:beat });
    },
  }));
}
function beatPitch(r) {
  const a = beatState && beatState.active; if (!a) return;
  const el = performance.now() - a.t0;
  if (el < a.dur * 0.15 || el > a.dur) return;
  a.n++;
  if (r.key === a.ev.key && r.high === a.ev.high && (r.status === 'tone' || r.status === 'high')) a.match++;
}

/* 🎯 기다려 주는 연습: 맞는 음을 불어야 다음 칸으로 */
async function follow() {
  if (mode === 'follow') { stopAll(); return; }
  if (!(await hooks.ensureMic())) return;
  stopAll(); setMode('follow'); clearMarks();
  const [a, b] = rangeAB();
  const list = song.events.filter(e => e.start >= a - 1e-6 && e.start < b + 1 - 1e-6);
  if (!list.length) { stopAll(); toast('이 구간에는 불 음이 없어요'); return; }
  fol = { list, i:0, mistakes:0, wrongKey:null, wrongSince:0, t0:0, lastOk:null };
  followShow();
}
function followShow() {
  const ev = fol.list[fol.i];
  markCur(ev.cells); showDock(ev);
  const same = fol.i > 0 && fol.list[fol.i - 1].key === ev.key && fol.list[fol.i - 1].high === ev.high;
  say(`<b style="font-size:1.3em">${ev.high ? '청' : ''}${ev.key}</b> (${NOTES[ev.key].hanja}) 불어요${same ? '<br><span class="hint">같은 음이 또 나와요. 혀로 끊어(“투”) 다시 불어요</span>' : ''}`);
}
function followPitch(r) {
  if (!fol || mode !== 'follow') return;
  const ev = fol.list[fol.i]; if (!ev) return;
  const tag = r.key ? r.key + (r.high ? '^' : '') : null, want = ev.key + (ev.high ? '^' : '');
  const prev = fol.i > 0 ? fol.list[fol.i - 1] : null;
  const prevTag = prev ? prev.key + (prev.high ? '^' : '') : null;
  if (r.stable && tag === want && (tag !== prevTag || r.onset)) {
    if (!fol.t0) fol.t0 = performance.now();
    mark(ev, 'hit'); fol.i++; fol.wrongKey = null;
    if (fol.i >= fol.list.length) {
      if (loop) { clearMarks(); fol.i = 0; followShow(); toast('🔁 처음부터 다시'); return; }
      const sec = Math.round((performance.now() - fol.t0) / 1000), m = fol.mistakes;
      award('score', 10 + (m === 0 ? 3 : m <= 2 ? 2 : 1) * 5, '기다려 주는 연습'); stat('follow', 1);
      stopAll();
      showResult({ title:m === 0 ? '완벽해요! 🎉' : m <= 2 ? '잘했어요! 👏' : '끝까지 해냈어요! 💪', stars:m === 0 ? 3 : m <= 2 ? 2 : 1,
        text:`${esc(song.title)}<br>틀린 횟수 ${m}번 · 걸린 시간 ${sec}초`, onAgain:follow });
      return;
    }
    followShow(); return;
  }
  /* 틀린 음이 0.4초 넘게 이어지면 한 번 셈 (앞 음이 남아 있는 건 봐 줌) */
  if (r.stable && tag && tag !== want && tag !== prevTag) {
    if (fol.wrongKey !== tag) { fol.wrongKey = tag; fol.wrongSince = performance.now(); fol.counted = false; }
    else if (!fol.counted && performance.now() - fol.wrongSince > 400) {
      fol.counted = true; fol.mistakes++;
      ev.cells.forEach(i => { const c = cellEl(i); if (c) { c.classList.add('miss'); setTimeout(() => c.classList.remove('miss'), 600); } });
    }
  }
}

/* 내 소리 보여 주기 (모든 모드 공통) */
function heardPitch(r) {
  const h = $('heard');
  if (!mic.on) { h.innerHTML = ''; return; }
  if (r.status === 'muted') { h.innerHTML = '🔊 본보기 재생 중'; return; }
  if (r.status === 'noise') { h.innerHTML = '<span class="no">🌬️ 바람 소리만 나요 — 입김이 취구 끝에 닿게 각도를 조금 바꿔 봐요</span>'; return; }
  if (!r.key) { h.innerHTML = '<span class="hint">🎤 듣고 있어요…</span>'; return; }
  const n = NOTES[r.key];
  const tgt = mode === 'follow' && fol && fol.list[fol.i];
  const ok = tgt ? (tgt.key === r.key && tgt.high === r.high) : null;
  const hiTxt = r.high ? ' <span class="no">⬆️ 높은 소리 — 너무 세게 불었는지 봐요</span>' : '';
  h.innerHTML = `내 소리: <b class="${ok === null ? '' : ok ? 'ok' : 'no'}">${r.high ? '청' : ''}${r.key} ${n.hanja}</b>${ok === true ? ' ✅' : ''}${hiTxt}`;
}

/* ---------- 녹음 ---------- */
async function toggleRec() {
  if (isRecording()) { const it = await stopRecording(song ? song.title : '녹음'); $('recBtn').classList.remove('on'); $('recBtn').textContent = '● 녹음'; hooks.onRecChange && hooks.onRecChange(it); toast('녹음했어요. 🎙️ 녹음 화면에서 들어 봐요'); return; }
  if (!(await hooks.ensureMic())) return;
  if (startRecording()) { $('recBtn').classList.add('on'); $('recBtn').textContent = '■ 녹음 멈춤'; hooks.onRecChange && hooks.onRecChange(); }
}

/* ---------- 악보 만들기 ---------- */
let editingId = null;
function openEditor() {
  stopAll();
  const s = allSongs().find(x => x.id === $('songSel').value);
  editingId = s && s.mine ? s.id : null;
  const src = s || { title:'', jangdan:'semachi', dg:3, jg:3, bpm:50, text:'' };
  $('edTitle').value = s ? (s.mine ? s.title : s.title + ' (내 악보)') : '';
  $('edJd').value = src.jangdan; $('edDg').value = src.dg; $('edJg').value = src.jg; $('edBpm').value = src.bpm; $('edText').value = src.text;
  $('edDel').style.display = editingId ? '' : 'none';
  $('edErr').textContent = s && !s.mine ? '연습 가락은 고칠 수 없어서, 저장하면 "내 악보"로 새로 만들어져요' : '';
  preview(); modal('editor');
}
function preview() {
  const { cells, bad } = parseScore($('edText').value);
  const per = (+$('edDg').value || 1) * (+$('edJg').value || 1);
  const tok = c => c.subs.map(s => s.t === 'hold' ? '-' : s.t === 'rest' ? '△' : (s.high ? '청' : '') + s.key).join(',');
  let out = '';
  cells.forEach((c, i) => { if (i && i % per === 0) out += '<span class="pg">|</span> '; out += esc(tok(c)) + ' '; });
  $('edPrev').innerHTML = cells.length ? '<b>한글로 바꾸면:</b> ' + out + `<br><span class="hint">${cells.length}칸 · ${Math.ceil(cells.length / per)}각</span>` : '<span class="hint">정간보를 쓰면 여기에 한글 율명으로 바뀌어 보여요</span>';
  $('edErr').textContent = bad.length ? '알 수 없는 칸: ' + bad.join(', ') : '';
  return { cells, bad };
}
function readEditor() {
  const title = $('edTitle').value.trim(); const p = preview();
  if (!title) { $('edErr').textContent = '곡 제목을 써 주세요'; return null; }
  if (p.bad.length) return null;
  if (!p.cells.length) { $('edErr').textContent = '정간보를 써 주세요'; return null; }
  return { title, jangdan:$('edJd').value, dg:Math.max(1, Math.min(8, +$('edDg').value || 3)), jg:Math.max(1, Math.min(6, +$('edJg').value || 3)),
           bpm:Math.max(20, Math.min(120, +$('edBpm').value || 50)), text:$('edText').value.trim() };
}

/* ---------- 시작 ---------- */
export function initScore() {
  Object.entries(JANGDAN).forEach(([k, v]) => {
    ['jdSel', 'edJd'].forEach(id => { const o = document.createElement('option'); o.value = k; o.textContent = v.name; $(id).appendChild(o); });
  });
  const shared = importFromHash(mine); mine = loadMine();
  fillSongs(shared || getSetting('lastSong', 'b1'));
  $('songSel').onchange = pick;
  $('sheet').addEventListener('click', onCellTap);
  $('demoBtn').onclick = demo; $('beatBtn').onclick = beat; $('followBtn').onclick = follow;
  $('stopBtn').onclick = () => { stopAll(); say('멈췄어요'); };
  $('bpm').oninput = () => { $('bpmVal').textContent = $('bpm').value; };
  $('rangeBtn').onclick = () => {
    if (range && !rangeMode) { range = null; paintRange(); $('rangeBtn').classList.remove('on'); toast('구간을 지웠어요'); return; }
    rangeMode = !rangeMode; range = null; $('rangeBtn').classList.toggle('on', rangeMode); paintRange();
  };
  $('loopBtn').onclick = () => { loop = !loop; $('loopBtn').classList.toggle('on', loop); };
  $('recBtn').onclick = toggleRec;
  const segs = (id, cur, fn) => { const box = $(id); box.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === cur); b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v); }; }); };
  segs('labelSeg', labelMode, v => { labelMode = v; setSetting('label', v); render(); });
  segs('dirSeg', dir, v => { dir = v; setSetting('dir', v); render(); });
  window.addEventListener('resize', () => { clearTimeout(initScore.rt); initScore.rt = setTimeout(render, 200); });

  /* 편집기 */
  $('editBtn').onclick = openEditor;
  ['edText', 'edDg', 'edJg'].forEach(id => $(id).addEventListener('input', preview));
  $('edJd').onchange = () => { const j = JANGDAN[$('edJd').value]; if ($('edJd').value !== 'none' && $('edJd').value !== 'beat') { $('edDg').value = j.dg; $('edJg').value = j.jg; } preview(); };
  $('edCancel').onclick = () => modal('editor', false);
  $('edSave').onclick = () => {
    const r = readEditor(); if (!r) return;
    if (editingId) Object.assign(mine.find(s => s.id === editingId), r);
    else { editingId = 'm' + Date.now(); mine.push({ id:editingId, ...r }); }
    if (!saveMine(mine)) toast('이 브라우저에는 저장되지 않아요. 링크 복사로 남겨 두세요');
    fillSongs(editingId); pick(); modal('editor', false); toast('저장했어요');
  };
  $('edDel').onclick = () => {
    if (!editingId || !confirm('이 악보를 지울까요?')) return;
    mine = mine.filter(s => s.id !== editingId); saveMine(mine);
    fillSongs('b1'); pick(); modal('editor', false);
  };
  $('edShare').onclick = async () => {
    const r = readEditor(); if (!r) return;
    const url = shareUrl(r);
    try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요. 학생 태블릿에서 열면 이 악보가 들어가요'); }
    catch (_) { prompt('이 링크를 복사해 주세요', url); }
  };

  onPitch(r => { heardPitch(r); beatPitch(r); followPitch(r); });
  pick();
  if (shared) toast('받은 악보를 불러왔어요');
}
export function onShow() { render(); }
export const _test = { get song() { return song; }, get fol() { return fol; }, get mode() { return mode; } };
