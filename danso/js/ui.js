/* 단소 도우미 — 작은 화면 도우미 */
export const $ = id => document.getElementById(id);
export function toast(msg, ms = 2000) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
export function modal(id, on = true) { $(id).classList.toggle('on', on); }
export function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]); }
/* 결과 창 */
export function showResult({ title, stars, text, onAgain }) {
  $('resTitle').textContent = title;
  $('resStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('resText').innerHTML = text;
  $('resAgain').onclick = () => { modal('result', false); onAgain && onAgain(); };
  $('resClose').onclick = () => modal('result', false);
  modal('result');
}
/* 캔버스를 상자 크기에 맞추고 화면 배율을 돌려줌 */
export function fitCanvas(cv) {
  const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  const w = Math.max(10, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return d;
}
