/* =========================================================
   손가락 단소 — 공통 코드 (만든이 푸르이든)
   학생 화면(danso/)과 TV 악보 화면(danso/board/)이 함께 씀
   - 운지 데이터, 기본 연습곡, 악보 해석, 악보 저장·공유, 합성 소리
   ========================================================= */
const DANSO = (() => {
  /* 운지: 1공=뒷구멍(왼손 엄지), 2~5공=앞구멍 (1=막음) */
  const NOTES = [
    { key:'협', hanja:'浹', west:'파 (낮은 음)', holes:[1,1,1,1,1], freq:369.99 },
    { key:'중', hanja:'仲', west:'솔', holes:[1,1,1,1,0], freq:415.30 },
    { key:'임', hanja:'林', west:'라', holes:[1,1,1,0,0], freq:466.16 },
    { key:'무', hanja:'無', west:'도', holes:[1,1,0,0,0], freq:554.37 },
    { key:'황', hanja:'潢', west:'레', holes:[1,0,0,0,0], freq:622.25 },
    { key:'태', hanja:'汰', west:'미', holes:[0,0,0,0,0], freq:698.46 },
  ];
  const BY_KEY = Object.fromEntries(NOTES.map(n => [n.key, n]));
  const HANJA_TO_KEY = Object.fromEntries(NOTES.map(n => [n.hanja, n.key]));
  const CHART_KEYS = ['중','임','무','황','태','협'];
  const findNote = st => NOTES.find(n => n.holes.every((v, i) => v === st[i])) || null;

  /* 기본 연습곡 (교과서 곡은 여기에 추가) */
  const BUILTIN = [
    { id:'b1', title:'[연습1] 중·임 주고받기', text:'중 임 중 임 / 중 임 중-' },
    { id:'b2', title:'[연습2] 계단 올라가기', text:'중 임 무 황 / 태---' },
    { id:'b3', title:'[연습3] 계단 내려가기', text:'태 황 무 임 / 중---' },
    { id:'b4', title:'[연습4] 오르고 내리기', text:'중 임 무 황 태- / 황 무 임 중--' },
    { id:'b5', title:'[연습5] 엄지 떼기 (황·태)', text:'황 태 황 태 / 무 황 태-' },
    { id:'b6', title:'[연습6] 건너뛰기', text:'중 무 임 황 / 무 태 황- / 무 임 중--' },
    { id:'b7', title:'[연습7] 낮은 협까지', text:'임 중 협- / 중 임 무- / 임 중 협--' },
    { id:'b8', title:'[연습8] 같은 음 두 번', text:'임 임 무 무 / 황 황 태-' },
  ];

  /* 악보 해석: "중 임 무- / 황 태--" → [{key,beats,br}] */
  function parseScore(text) {
    const notes = [], bad = [];
    String(text).replace(/\//g, ' / ').split(/\s+/).filter(Boolean).forEach(tok => {
      if (tok === '/') { if (notes.length) notes[notes.length - 1].br = true; return; }
      const m = tok.match(/^([^\-]+)(-*)$/);
      let k = m && m[1]; if (k && HANJA_TO_KEY[k]) k = HANJA_TO_KEY[k];
      if (!k || !BY_KEY[k]) { bad.push(tok); return; }
      notes.push({ key:k, beats:1 + m[2].length });
    });
    return { notes, bad };
  }

  /* 이 기기에 저장한 악보 */
  function loadMine() { try { return JSON.parse(localStorage.getItem('danso_scores') || '[]'); } catch (_) { return []; } }
  function saveMine(list) { try { localStorage.setItem('danso_scores', JSON.stringify(list)); return true; } catch (_) { return false; } }
  function allSongs(mine) { return [...BUILTIN, ...mine.map(s => ({ ...s, title:'★ ' + s.title }))]; }

  /* 공유 링크 (UTF-8 → base64url, QR이 짧아지도록) */
  function enc(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function dec(str) {
    const s = str.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '==='.slice((s.length + 3) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  }
  function shareUrl(studentPageUrl, r) { return studentPageUrl.split('#')[0] + '#s=' + enc({ title:r.title, text:r.text }); }
  /* 주소의 #s=… 악보를 내 악보로 가져오고 그 id를 돌려줌 */
  function importFromHash(mine) {
    const m = location.hash.match(/^#s=(.+)$/); if (!m) return null;
    let r = null;
    try { r = /^(%7B|\{)/i.test(m[1]) ? JSON.parse(decodeURIComponent(m[1])) : dec(m[1]); } catch (_) { return null; }
    if (!r || !r.title || !r.text || parseScore(r.text).bad.length) return null;
    let ex = mine.find(s => s.title === r.title && s.text === r.text);
    if (!ex) { ex = { id:'m' + Date.now(), title:String(r.title).slice(0, 60), text:String(r.text) }; mine.push(ex); saveMine(mine); }
    try { history.replaceState(null, '', location.href.split('#')[0]); } catch (_) {}
    return ex.id;
  }

  /* ===== 소리 (Web Audio 합성 단소 음색) ===== */
  let ctx = null, cur = null, noiseBuf = null;
  const hooks = { onPlay:null, onStop:null };
  function initAudio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function stop() {
    if (!cur || !ctx) return;
    const t = ctx.currentTime, { master, nodes } = cur;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 0.05);
    nodes.forEach(n => { try { n.stop(t + 0.1); } catch (_) {} });
    cur = null; hooks.onStop && hooks.onStop();
  }
  function play(note, dur = 1.6, vol = 0.5) {
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    stop();
    const t = ctx.currentTime, rel = Math.min(0.5, dur * 0.3);
    const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(vol, t + 0.06);
    master.gain.setValueAtTime(vol, t + Math.max(0.07, dur - rel));
    master.gain.linearRampToValueAtTime(0, t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5;
    const lfoGain = ctx.createGain(); lfoGain.gain.setValueAtTime(0, t); lfoGain.gain.linearRampToValueAtTime(note.freq * 0.006, t + 0.6);
    lfo.connect(lfoGain);
    const mk = (type, mul, gain) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = note.freq * mul; lfoGain.connect(o.frequency);
      const g = ctx.createGain(); g.gain.value = gain; o.connect(g).connect(master); return o; };
    const o1 = mk('sine', 1, 0.75), o2 = mk('sine', 2, 0.12), o3 = mk('triangle', 3, 0.04);
    const nz = ctx.createBufferSource(); nz.buffer = noiseBuf; nz.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = note.freq * 2; bp.Q.value = 1.2;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.18, t); ng.gain.linearRampToValueAtTime(0.05, t + 0.25);
    nz.connect(bp).connect(ng).connect(master);
    const nodes = [o1, o2, o3, lfo, nz];
    nodes.forEach(n => { n.start(t); n.stop(t + dur + 0.05); });
    cur = { master, nodes }; hooks.onPlay && hooks.onPlay(note);
    const me = cur; setTimeout(() => { if (cur === me) { cur = null; hooks.onStop && hooks.onStop(); } }, dur * 1000);
  }
  function tone(freq, at, dur, type = 'sine', vol = 0.18) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function buzz() { if (!ctx) return; tone(140, 0, 0.22, 'sawtooth', 0.12); tone(110, 0.04, 0.2, 'sawtooth', 0.08); }
  /* 알림음: tick(박자) · turn(내 차례) · ok(맞음) · win(곡 완성·단계 오름) */
  function chime(kind) {
    if (!ctx) return;
    if (kind === 'tick') tone(1500, 0, 0.06, 'square', 0.08);
    else if (kind === 'tickHi') tone(2000, 0, 0.08, 'square', 0.1);
    else if (kind === 'turn') { tone(1046, 0, 0.12); tone(1318, 0.13, 0.16); }
    else if (kind === 'ok') { [784, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.16)); }
    else if (kind === 'win') { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.16)); }
  }
  function now() { return ctx ? ctx.currentTime : 0; }

  return { NOTES, BY_KEY, CHART_KEYS, BUILTIN, findNote, parseScore, loadMine, saveMine, allSongs,
           shareUrl, importFromHash, initAudio, play, stop, buzz, chime, hooks, now };
})();
