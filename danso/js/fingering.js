/* =========================================================
   단소 도우미 — 운지 그림 (SVG)
   ========================================================= */
import { NOTES } from './data.js';

/* key: 율명, high: 청(높은 음) 여부
   그림: 세로 단소, 위에 취구, 왼쪽 옆에 뒷구멍(1공), 앞구멍 2~5공 */
export function fingeringSVG(key, { high = false, label = true, compact = false } = {}) {
  const n = NOTES[key]; if (!n) return '';
  const H = compact ? 150 : 230, W = compact ? 64 : 100;
  const tubeX = W * 0.5, tubeW = compact ? 22 : 34;
  const ys = compact ? [36, 58, 80, 106, 128] : [56, 92, 124, 164, 196];
  const r = compact ? 7.5 : 11.5;
  const holes = n.holes.map((v, i) => {
    const cx = i === 0 ? tubeX - tubeW / 2 - r - 3 : tubeX, cy = ys[i];
    const id = `h${Math.random().toString(36).slice(2, 7)}`;
    let fill;
    if (v === 1) fill = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#c8553d"/>`;
    else if (v === 0.5) fill = `<defs><clipPath id="${id}"><rect x="${cx - r}" y="${cy}" width="${2 * r}" height="${r}"/></clipPath></defs><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#c8553d" clip-path="url(#${id})"/>`;
    else fill = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`;
    const stroke = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#5b4520" stroke-width="2" ${i === 0 ? 'stroke-dasharray="3 2.5"' : ''}/>`;
    const lab = i === 0 ? `<text x="${cx}" y="${cy - r - 4}" text-anchor="middle" font-size="${compact ? 9 : 11}" fill="#7a6234" font-weight="700">뒤</text>` : '';
    return fill + stroke + lab;
  }).join('');
  const tube = `<rect x="${tubeX - tubeW / 2}" y="8" width="${tubeW}" height="${H - 20}" rx="${tubeW / 2}" fill="url(#bam)" stroke="#b99a4e"/>
    <path d="M${tubeX - tubeW / 4} 8 q${tubeW / 4} ${compact ? 12 : 16} ${tubeW / 2} 0" fill="#f6f1e7" stroke="#b99a4e"/>`;
  const defs = `<defs><linearGradient id="bam" x1="0" x2="1"><stop offset="0" stop-color="#c9ab5e"/><stop offset=".45" stop-color="#ecd9a3"/><stop offset="1" stop-color="#c9ab5e"/></linearGradient></defs>`;
  const strong = high ? `<text x="${W - 2}" y="18" text-anchor="end" font-size="${compact ? 10 : 12}" fill="#b35a2c" font-weight="800">세게</text>` : '';
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="fsvg" aria-label="${key} 운지">${defs}${tube}${holes}${strong}</svg>`;
  if (!label) return svg;
  return `<div class="fing">${svg}<div class="fl"><b>${high ? '청' : ''}${key}</b><span>${n.hanja}</span></div></div>`;
}
export function holesText(key) {
  const n = NOTES[key]; if (!n) return '';
  const names = ['뒷구멍(1공)', '2공', '3공', '4공', '5공'];
  const closed = n.holes.map((v, i) => v === 1 ? names[i] : v === 0.5 ? names[i] + ' 반' : null).filter(Boolean);
  return closed.length ? closed.join('·') + ' 막기' : '모두 열기';
}
