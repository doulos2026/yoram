const $ = id => document.getElementById(id);
const el = (c, t) => { const e = document.createElement('div'); e.className = c; if (t) e.textContent = t; return e; };
// 교역자는 담임목사 / 목사 / 강도사·전도사 줄로, 교역자 부인은 첫 분만 따로 한 줄 (A5 인쇄 예시 6의 모양)
function rows(gs) {
  const g = gs[0], cut = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
  if (g.g === '교역자') {
    const all = gs.flatMap(x => x.p), kind = p => /담임/.test(p.s) ? 0 : /목사/.test(p.s) ? 1 : 2;
    return { big: true, r: [0, 1, 2].flatMap(k => cut(all.filter(p => kind(p) === k), 3)) };
  }
  if (g.g === '교역자 사모') return { big: true, r: [g.p.slice(0, 1), ...cut(g.p.slice(1), 3)].filter(x => x.length) };
  return { big: false, r: cut(g.p, 4) };
}
window.printer.on(data => {
  const box = $('pages'); box.textContent = ''; let no = 0, people = 0;
  const past = data.filter(x => x.g === '교역자'), sets = (past.length ? [past] : []).concat(data.filter(x => x.g !== '교역자').map(x => [x]));
  for (const gs of sets) {
    const { big, r } = rows(gs), title = gs[0].g === '교역자' ? '교역자' : gs[0].t;
    for (let i = 0; i < r.length; i += 3) {
      const pg = el('pg'), hd = el('hd'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = title; s.textContent = '2027 서울보은교회 요람'; hd.append(b, s); pg.append(hd);
      for (const line of r.slice(i, i + 3)) {
        const row = el('row' + (big ? ' big' : ''));
        for (const p of line) {
          people++;
          const c = el('c'), f = el('f', p.img ? '' : '사진 준비 중');
          if (p.img) { const m = new Image(); m.onerror = () => { f.textContent = '사진 준비 중'; }; m.src = p.img; f.append(m); }
          c.append(f, el('n', p.n), el('j', p.s));
          if (!big) c.append(el('z', [p.z, p.o].filter(Boolean).join(' · ')));
          row.append(c);
        }
        pg.append(row);
      }
      pg.append(el('no', `- ${++no} -`)); box.append(pg);
    }
  }
  const imgs = [...document.images], info = `${people}명 · A5 ${no}쪽`; let left = imgs.filter(m => !m.complete).length;
  const step = () => { $('info').textContent = left > 0 ? `${info} · 사진 불러오는 중 (${left}장 남음)` : info; $('go').disabled = $('pdf').disabled = left > 0; };
  imgs.filter(m => !m.complete).forEach(m => { const d = () => { left--; step(); }; m.addEventListener('load', d); m.addEventListener('error', d); });
  step(); $('go').onclick = () => window.printer.go();
  $('pdf').onclick = async () => { const r = await window.printer.pdf(); if (r) $('info').textContent = info + (r === 'ok' ? ' · PDF로 저장했습니다' : ' · 저장하지 못했습니다'); };
});
