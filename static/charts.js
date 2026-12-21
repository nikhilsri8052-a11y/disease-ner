// Small SVG charts and page helpers. No external libraries.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = (v, d = 1) => Number(v).toFixed(d);
let W = 780;            // set to the page width before each draw, so text stays readable on phones
const L = 48, Rt = 12, T = 26, B = 42;

function ticks(lo, hi, n = 5) {
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), m = [1, 2, 5, 10].find(k => k * p >= raw) * p;
  const out = []; for (let v = Math.ceil(lo / m) * m; v <= hi + 1e-9; v += m) out.push(+v.toFixed(6)); return out;
}
function frame(o) {
  const H = o.h || 280, x = v => L + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - L - Rt), y = v => H - B - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - T - B);
  let s = '';
  if (!o.noTicks) {
    ticks(...o.y, 4).forEach(v => s += `<line x1="${L}" x2="${W - Rt}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e4e4"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}${o.yu || ''}</text>`);
    ticks(...o.x, W < 500 ? 4 : 7).forEach(v => s += `<text x="${x(v)}" y="${H - B + 17}" text-anchor="middle">${v}${o.xu || ''}</text>`);
  }
  s += `<text x="${(L + W) / 2}" y="${H - 5}" text-anchor="middle">${esc(o.xl)}</text><text x="${L - 40}" y="12">${esc(o.yl)}</text>`;
  return {H, x, y, s};
}
function mount(id, H, s, title, legend, table) {
  $(id).innerHTML = (legend || []).length ? `<div class="legend">${legend.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>` : '';
  $(id).innerHTML += `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${s}</svg><div class="tip"></div></div>` +
    (table ? `<details><summary>Show as table</summary><div class="scroll"><table><tr>${table[0].map(h => `<th>${esc(h)}</th>`).join('')}</tr>${table.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></details>` : '');
  const box = $(id).querySelector('.chart'), tip = box.querySelector('.tip');
  box.addEventListener('pointermove', e => {
    const t = e.target.closest('[data-t]'); if (!t) { tip.style.display = 'none'; return; }
    const r = box.getBoundingClientRect(); tip.textContent = t.dataset.t; tip.style.display = 'block';
    const half = tip.offsetWidth / 2; tip.style.left = Math.min(Math.max(e.clientX - r.left, half), r.width - half) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
  });
  box.addEventListener('pointerleave', () => tip.style.display = 'none');
}
const vline = (f, v, label, dash) => {
  const X = f.x(v), end = X > W * .7;
  return `<line x1="${X}" x2="${X}" y1="${dash ? T + 16 : T}" y2="${f.H - B}" stroke="${dash ? '#666' : '#191919'}" stroke-width="${dash ? 1.5 : 2}" ${dash ? 'stroke-dasharray="6 4"' : ''}/><text class="${dash ? '' : 'strong'}" x="${X + (end ? -6 : 6)}" y="${dash ? T + 26 : T + 8}" text-anchor="${end ? 'end' : 'start'}" stroke="#fff" stroke-width="4" paint-order="stroke">${esc(label)}</text>`;
};
// Columns: series = [{name,color,v:[% per bin]}], edges = bin edges, lines = [[value,label,dashed]]
function histogram(id, o) {
  const top = Math.max(...o.series.flatMap(s => s.v)) * 1.25, f = frame({...o, x: [o.edges[0], o.edges.at(-1)], y: [0, top], yu: '%'});
  let s = f.s; const n = o.series.length;
  for (let i = 0; i < o.edges.length - 1; i++) {
    const a = f.x(o.edges[i]), slot = f.x(o.edges[i + 1]) - a, w = Math.min(24, slot / n - 2), off = (slot - n * (w + 2)) / 2;
    o.series.forEach((q, k) => { const h = f.y(0) - f.y(q.v[i]); if (h > 0) { const r = Math.min(4, h, w / 2), X = a + off + k * (w + 2) + 1; s += `<path fill="${q.color}" d="M${X},${f.y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z"/>`; } });
    s += `<rect x="${a}" y="${T}" width="${slot}" height="${f.H - B - T}" fill="transparent" data-t="${esc(`${o.edges[i]}–${o.edges[i + 1]}${o.xu || ''}: ` + o.series.map(q => `${q.name} ${fmt(q.v[i])}%`).join(', '))}"/>`;
  }
  (o.lines || []).forEach(l => s += vline(f, Math.min(Math.max(l[0], o.edges[0]), o.edges.at(-1)), l[1], l[2]));
  mount(id, f.H, s, o.title, n > 1 ? o.series.map(q => [q.color, q.name]) : [],
    [[o.xl, ...o.series.map(q => q.name)], ...o.edges.slice(0, -1).map((e, i) => [`${e}–${o.edges[i + 1]}`, ...o.series.map(q => fmt(q.v[i]) + '%')]), ...(o.lines || []).map(l => [l[1], ...o.series.map(() => '')])]);
}
// Horizontal bars: rows = [[label, value, highlighted]]
function bars(id, o) {
  const bh = 32, H = o.rows.length * bh + 8, x0 = W < 500 ? 130 : 230, cut = W < 500 ? 17 : 30, max = o.max || Math.max(1, ...o.rows.map(r => r[1]));
  mount(id, H, o.rows.map(([n, v, hi], i) => {
    const w = Math.max(v / max * (W - x0 - 70), 0), y = i * bh + 6, r = Math.min(4, w), t = n.length > cut ? n.slice(0, cut - 1) + '…' : n;
    return `<g data-t="${esc(n)}: ${esc(o.f(v))}"><rect x="0" y="${y - 4}" width="${W}" height="${bh}" fill="transparent"/><text class="${hi ? 'strong' : ''}" x="${x0 - 10}" y="${y + 14}" text-anchor="end">${esc(t)}</text><path fill="${hi ? '#257de0' : '#b9b9b9'}" d="M${x0},${y}h${w - r}q${r},0 ${r},${r}v${20 - 2 * r}q0,${r} ${-r},${r}h${-(w - r)}z"/><text class="strong" x="${x0 + w + 8}" y="${y + 14}">${esc(o.f(v))}</text></g>`;
  }).join(''), o.title);
}
function wire(run) {
  let last; const width = () => Math.min(780, $('result').clientWidth), draw = () => { W = width(); run(last); };
  addEventListener('resize', () => { if (last && !$('result').hidden && width() !== W) draw(); });
  const form = $('form'), send = async body => {
    $('error').hidden = true; document.querySelectorAll('button').forEach(b => b.disabled = true);
    try {
      const r = await fetch('api/predict', {method: 'POST', body}), j = await r.json().catch(() => ({error: 'The server did not respond properly. Please try again.'}));
      if (!r.ok) throw Error(j.error); $('result').hidden = false; last = j; draw(); $('result').scrollIntoView({behavior: 'smooth'});
    } catch (e) { $('result').hidden = true; $('error').textContent = e.message || 'Something went wrong.'; $('error').hidden = false; }
    document.querySelectorAll('button').forEach(b => b.disabled = false);
  };
  form.onsubmit = e => { e.preventDefault(); send(new FormData(form)); };
  document.querySelectorAll('[data-sample]').forEach(b => b.onclick = () => { const d = new FormData(); d.append('sample', b.dataset.sample); send(d); });
}
