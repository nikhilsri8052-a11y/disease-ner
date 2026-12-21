wire(d => {
  const n = d.mentions, u = d.found.length;
  $('answer').textContent = n ? `${n} disease mention${n > 1 ? 's' : ''} found` : 'No disease names found';
  $('note').textContent = `${d.words} words read${n ? `, ${u} different name${u > 1 ? 's' : ''}` : ''}.`;
  $('text-out').innerHTML = d.parts.map(([t, hit]) => hit ? `<mark>${esc(t)}</mark>` : esc(t)).join('');
  $('has').hidden = !n;
  if (n) bars('freq', {title: 'Frequency in open dataset', f: v => String(v), rows: d.found.slice(0, 12).map(r => [r[0], r[2], true])});
  histogram('hist', {title: 'Disease names per 100 words', edges: d.hist.edges, xl: 'Disease names per 100 words (last column: all higher)', yl: 'Share of passages',
    series: [{name: 'Open dataset', color: '#b9b9b9', v: d.hist.v}], lines: [[d.rate, `Your text ${fmt(d.rate)}`]]});
});
