/* =========================================================
   단소 도우미 — 데이터 (율명·한자 변환·운지·정간보 해석·저장)
   만든이: 푸르이든
   ========================================================= */

/* 운지: [1공(뒷구멍·왼손 엄지), 2공, 3공, 4공, 5공]  1=막음, 0=엶, 0.5=반만 막음 */
export const NOTES = {
  협: { key:'협', hanja:'浹', west:'파',  freq:369.99, holes:[1,1,1,1,1] },
  중: { key:'중', hanja:'仲', west:'솔',  freq:415.30, holes:[1,1,1,1,0] },
  임: { key:'임', hanja:'林', west:'라',  freq:466.16, holes:[1,1,1,0,0] },
  남: { key:'남', hanja:'南', west:'시♭', freq:493.88, holes:[1,1,0.5,0,0] },
  무: { key:'무', hanja:'無', west:'도',  freq:554.37, holes:[1,1,0,0,0] },
  황: { key:'황', hanja:'潢', west:'레',  freq:622.25, holes:[1,0,0,0,0] },
  태: { key:'태', hanja:'汰', west:'미',  freq:698.46, holes:[0,0,0,0,0] },
};
export const ORDER = ['협','중','임','남','무','황','태'];
/* 음 인식에 쓰는 음(남은 반 구멍이라 소리 점검에서는 제외하지 않음) */
export const DETECT_KEYS = ORDER;

/* 한자 → 율명 한글 (청성 한자도 같은 율명으로) */
export const HANJA = {
  '黃':'황','潢':'황','太':'태','汰':'태','夾':'협','浹':'협','姑':'고',
  '仲':'중','㳞':'중','林':'임','淋':'임','南':'남','湳':'남','無':'무','㶂':'무','應':'응',
};

export const noteName = (key, high) => (high ? '청' : '') + key;

/* ---------- 장단 (한 장단의 소박 수와 장구 구음) ----------
   구음: 덩(합장단) 쿵(북편) 덕(채편) 기덕(꾸밈) 더러러러(굴림), ''=쉼
   학교에서 흔히 쓰는 기본형. 필요하면 여기만 고치면 됩니다. */
export const JANGDAN = {
  semachi:  { name:'세마치',   dg:3, jg:3, pattern:['덩','','','덩','','덕','쿵','덕',''] },
  gutgeori: { name:'굿거리',   dg:4, jg:3, pattern:['덩','','기덕','쿵','','더러러러','쿵','','기덕','쿵','','더러러러'] },
  beat:     { name:'박만 치기', dg:4, jg:3, pattern:null },   // 대강마다 딱
  none:     { name:'반주 없음', dg:4, jg:3, pattern:[] },
};

/* ---------- 정간보 글 해석 ----------
   정간(칸) 하나 = 띄어쓰기로 구분된 낱말 하나
   仲 / 중 : 음,  청중 또는 ^중 : 높은(청) 음
   -  ㅡ   : 앞 음 이어 내기,  △ ㅿ 0 : 쉼
   林,無  : 한 칸을 둘로 나눔,  | : 보기 편하라고 넣는 각 구분(무시) */
export function parseCellToken(tok) {
  const parts = tok.split(/[,.·]/).filter(Boolean);
  const subs = [];
  for (const p of parts) {
    if (/^[-ㅡ─—~]+$/.test(p)) { subs.push({ t:'hold' }); continue; }
    if (/^[△ㅿ0쉼]$/.test(p)) { subs.push({ t:'rest' }); continue; }
    let s = p, high = false;
    if (s.startsWith('^')) { high = true; s = s.slice(1); }
    if (s.length === 2 && s[0] === '청') { high = true; s = s.slice(1); }
    let key = HANJA[s] || s;
    if (!NOTES[key]) return null;
    // 청 한자(㳞 淋 㶂 湳)는 높은 음으로 (潢·汰는 단소에서 보통 음으로 씀)
    if ('㳞淋㶂湳'.includes(s)) high = true;
    subs.push({ t:'note', key, high });
  }
  return subs.length ? { subs } : null;
}
export function parseScore(text) {
  const cells = [], bad = [];
  String(text || '').split(/\s+/).filter(Boolean).forEach(tok => {
    if (/^\|+$/.test(tok) || tok === '/') return;
    const c = parseCellToken(tok);
    if (c) cells.push(c); else bad.push(tok);
  });
  return { cells, bad };
}

/* 칸 목록 → 소리 사건 목록 (이음은 앞 음에 붙이고, 쉼은 빼기)
   start·len 단위: 정간 */
export function buildEvents(cells) {
  const ev = [];
  let last = null;
  cells.forEach((c, ci) => {
    const n = c.subs.length;
    c.subs.forEach((s, si) => {
      const start = ci + si / n, len = 1 / n;
      if (s.t === 'note') { last = { key:s.key, high:s.high, start, len, cells:[ci] }; ev.push(last); }
      else if (s.t === 'hold' && last) { last.len = start + len - last.start; if (!last.cells.includes(ci)) last.cells.push(ci); }
      else { last = null; }
    });
  });
  ev.forEach((e, i) => e.idx = i);
  return ev;
}

/* ---------- 기본 연습곡 (선생님이 만든 곡은 이 기기에 저장) ----------
   교과서 곡은 저작권 때문에 넣지 않고, 연습용 가락만 넣었어요. 한자로 써 두어 한글 변환이 보이게 했어요. */
export const BUILTIN = [
  { id:'b1', title:'[연습1] 仲·林 주고받기', jangdan:'semachi', dg:3, jg:3, bpm:50,
    text:'仲 - - 林 - - 仲 - - | 林 - - 仲 - - 林 - - | 仲 - - 林 - - 仲 - - | 林 - - - - - △ - -' },
  { id:'b2', title:'[연습2] 계단 오르내리기', jangdan:'semachi', dg:3, jg:3, bpm:50,
    text:'仲 - - 林 - - 無 - - | 潢 - - 汰 - - - - - | 汰 - - 潢 - - 無 - - | 林 - - 仲 - - - - -' },
  { id:'b3', title:'[연습3] 엄지 떼기 (潢·汰)', jangdan:'semachi', dg:3, jg:3, bpm:50,
    text:'潢 - - 汰 - - 潢 - - | 無 - - 潢 - - 汰 - - | 汰 - - 潢 - - 無 - - | 潢 - - - - - △ - -' },
  { id:'b4', title:'[연습4] 굿거리 가락', jangdan:'gutgeori', dg:4, jg:3, bpm:56,
    text:'林 - 無 潢 - 無 林 - 仲 林 - - | 無 - 潢 汰 - 潢 無 - 林 無 - - | 潢 - 無 林 - 仲 林 - 無 潢 - - | 無 - 林 仲 - - - - - △ - -' },
  { id:'b5', title:'[연습5] 한 칸 나눔 박', jangdan:'semachi', dg:3, jg:3, bpm:46,
    text:'林 - 無,潢 汰 - - 潢 - 無 | 林 - - 仲 - 林,無 林 - - | 無 - 潢,無 林 - 仲 林 - - | 仲 - - - - - △ - -' },
];

/* ---------- 저장 (이 기기) ---------- */
const KEY = 'danso2_scores';
export function loadMine() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (_) { return []; } }
export function saveMine(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (_) { return false; } }
export function getSetting(k, d) { try { const v = localStorage.getItem('danso2_' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } }
export function setSetting(k, v) { try { localStorage.setItem('danso2_' + k, JSON.stringify(v)); } catch (_) {} }

/* ---------- 공유 링크 (#s=…) ---------- */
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
export function shareUrl(score) {
  const { title, jangdan, dg, jg, bpm, text } = score;
  return location.href.split('#')[0] + '#s=' + enc({ v:2, title, jangdan, dg, jg, bpm, text });
}
export function importFromHash(mine) {
  const m = location.hash.match(/^#s=(.+)$/); if (!m) return null;
  let r; try { r = dec(m[1]); } catch (_) { return null; }
  if (!r || r.v !== 2 || !r.title || !r.text || parseScore(r.text).bad.length) return null;
  let ex = mine.find(s => s.title === r.title && s.text === r.text);
  if (!ex) {
    ex = { id:'m' + Date.now(), title:String(r.title).slice(0, 60), jangdan:JANGDAN[r.jangdan] ? r.jangdan : 'none',
           dg:+r.dg || 4, jg:+r.jg || 3, bpm:+r.bpm || 50, text:String(r.text) };
    mine.push(ex); saveMine(mine);
  }
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch (_) {}
  return ex.id;
}
