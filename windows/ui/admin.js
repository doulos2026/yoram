const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const btn = (text, cls, f) => { const b = el('button', 'b ' + (cls || ''), text); b.onclick = f; return b; };
const HINT = {
  pw: '새 비밀번호를 정해 그분께 알려 주세요. 바꾸면 전에 쓰던 비밀번호와 로그인 유지가 풀립니다.',
  dev: '휴대폰이나 컴퓨터를 바꾼 분의 기기를 풀어 주세요. 풀린 기기는 로그아웃되고, 다음에 로그인하는 기기가 새로 등록됩니다.'
};
let mode = new URLSearchParams(location.search).get('mode') || 'pw', people = null;
// 헷갈리는 글자(0, o, 1, l 등)를 뺀 8자
const auto = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint32Array(8)); return [...r].map(n => c[n % c.length]).join(''); };

function draw() {
  document.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  $('hint').textContent = HINT[mode];
  const box = $('list'); box.textContent = '';
  if (!people) { box.append(el('p', 'hint', '불러오는 중입니다…')); return; }
  people.forEach(p => box.append(mode === 'pw' ? pwCard(p) : devCard(p)));
}
function card(p) {
  const c = el('div', 'p'), h = el('div', 'h'), m = el('div', 'm');
  h.append(el('b', '', p.name), el('span', '', p.role + (p.use ? '' : ' · 사용 안 함') + (mode === 'pw' && !p.pw ? ' · 비밀번호 없음' : '')));
  c.append(h); m.hidden = true;
  return { c, h, say: (t, cls) => { m.hidden = !t; m.textContent = t; m.className = 'm ' + (cls || ''); c.append(m); } };
}
function pwCard(p) {
  const { c, h, say } = card(p);
  const open = btn('초기화', '', () => {
    open.hidden = true; say('');
    const f = el('div', 'f'), i = el('input'); i.placeholder = '새 비밀번호 (4자 이상)'; i.spellcheck = false; i.setAttribute('aria-label', p.name + ' 새 비밀번호');
    const close = () => { f.remove(); open.hidden = false; };
    const ok = btn('바꾸기', 'main', async () => {
      const pw = i.value.trim();
      if (pw.length < 4) { say('4자 이상으로 적어 주세요.', 'bad'); return; }
      if (/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(pw)) { say('한글이 들어갔습니다. 한/영 키를 영어로 바꾸고 다시 적어 주세요.', 'bad'); return; }
      [...f.children].forEach(x => { x.disabled = true; }); say('바꾸는 중입니다…');
      const r = await window.admin.call('chiefSetPassword', p.name, pw);
      if (r.error) { [...f.children].forEach(x => { x.disabled = false; }); say(r.error, 'bad'); return; }
      close(); p.pw = true; say(`바꿨습니다. 새 비밀번호: ${pw}`, 'good');
    });
    i.onkeydown = e => { if (e.key === 'Enter') ok.click(); };
    f.append(i, btn('자동으로 만들기', '', () => { i.value = auto(); say(''); i.focus(); }), ok, btn('취소', '', () => { close(); say(''); }));
    c.append(f); i.focus();
  });
  h.append(open); return c;
}
function devCard(p) {
  const { c, h, say } = card(p);
  if (p.free) { h.append(el('span', '', '기기 제한 없음')); return c; }
  if (!p.devices.length) { h.append(el('span', '', '등록된 기기 없음')); return c; }
  p.devices.forEach(d => {
    const row = el('div', 'd'); row.append(el('span', '', d.text));
    const b = btn('풀기', '', async () => {
      if (!b.classList.contains('red')) { b.classList.add('red'); b.textContent = '정말 풀기'; setTimeout(() => { if (!b.disabled) { b.classList.remove('red'); b.textContent = '풀기'; } }, 5000); return; }
      b.disabled = true; b.textContent = '푸는 중…';
      const r = await window.admin.call('chiefReleaseDevice', p.name, d.id);
      if (r.error) { b.disabled = false; b.classList.remove('red'); b.textContent = '풀기'; say(r.error, 'bad'); return; }
      p.devices = p.devices.filter(x => x !== d); row.remove(); say('풀었습니다: ' + d.text, 'good');
    });
    row.append(b); c.append(row);
  });
  return c;
}
async function load() {
  draw();
  const r = await window.admin.call('chiefPeople');
  if (r.error) { const box = $('list'); box.textContent = ''; box.append(el('p', 'm bad', r.error), btn('다시 불러오기', '', () => { people = null; load(); })); return; }
  people = r.value; draw();
}
const go = m => { mode = m; draw(); };
document.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { if (people) go(b.dataset.m); else mode = b.dataset.m; }; });
window.admin.onMode(m => { if (people) go(m); else mode = m; });
load();
