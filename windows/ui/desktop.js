// 요람 화면을 PC에 맞게 세 칸(왼쪽 목록 · 가운데 명단 · 오른쪽 정보)으로 펼칩니다.
// 이 프로그램 안에서만 적용되고 휴대폰과 인터넷 창의 요람은 바뀌지 않습니다.
// 요람 Index의 USER, DATA, FT, cur, q, list, render, openP, shut, doLogout 등을 씁니다. 하나라도 없으면 원래 화면을 그대로 둡니다.
(() => {
  if (window.__pc) return true;
  if ([typeof render, typeof openP, typeof shut, typeof doLogout, typeof openHist, typeof openLaw, typeof HEADS, typeof HD, typeof zoneTxt, typeof orgTxt].some(t => t !== 'function') ||
      [typeof FT, typeof cur, typeof DATA, typeof ZONE_ORDER, typeof ORG_ORDER].includes('undefined')) return false;
  window.__pc = true;
  const css = document.createElement('style');
  css.textContent = `
html,body{height:100%;overflow:hidden}body{background:var(--bg)}
.page{max-width:none;min-height:0;display:block}.stick{display:none}
#pcl{position:fixed;left:0;top:0;bottom:0;width:216px;background:#fff;border-right:1px solid var(--line);display:flex;flex-direction:column;user-select:none}
#pcn{flex:1;overflow-y:auto;padding:8px 8px 16px}
#pcn h4{font-size:12.5px;font-weight:700;color:var(--sub);padding:14px 8px 5px;cursor:pointer}#pcn h4::before{content:"▾";display:inline-block;width:14px}#pcn h4.f::before{content:"▸"}#pcn h4.f+div{display:none}
#pcn button{display:flex;width:100%;font:inherit;font-size:14px;color:var(--ink);background:none;border:0;border-radius:6px;padding:6px 10px 6px 22px;text-align:left;cursor:pointer;gap:6px}
#pcn button span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pcn button small{font-size:12px;color:var(--sub)}
#pcn button:hover{background:var(--soft)}#pcn button.sub{padding-left:36px;font-size:13px}
#pcn button.on{background:var(--accent);color:#fff;font-weight:700}#pcn button.on small{color:#e6dcd2}
#pcn button:focus-visible,#pcd button:focus-visible{outline:2px solid #9ec1ea}
#pcl #who{margin:0;padding:10px 12px;border-top:1px solid var(--line);opacity:1;flex-wrap:wrap;background:var(--bg)}#pcl #who .badge{background:var(--soft);color:var(--ink)}#pcl #who button{color:var(--ink);border-color:#cfc6bd;background:#fff}
#list{position:fixed;left:216px;right:0;top:0;bottom:0;overflow-y:auto;padding:4px 22px 90px}
#pcd{position:fixed;right:0;top:0;bottom:0;width:var(--dw);background:#fff;border-left:1px solid var(--line);overflow-y:auto;padding:22px 20px;display:none}
body.pcd #pcd{display:block}body.pcd #list{right:var(--dw)}
html{--dw:min(var(--dwset,316px),calc(100vw - 216px - 280px))}
#pcs{position:fixed;top:0;bottom:0;right:calc(var(--dw) - 5px);width:10px;cursor:col-resize;z-index:6;display:none;touch-action:none}body.pcd #pcs{display:block}
#pcs::before{content:"";position:absolute;left:3px;top:0;bottom:0;width:3px;background:transparent}#pcs::after{content:"";position:absolute;left:2px;top:50%;width:5px;height:42px;margin-top:-21px;border-radius:3px;background:#c4b7aa}
#pcs:hover::before,#pcs.on::before,#pcs:focus-visible::before{background:var(--accent)}#pcs:hover::after,#pcs.on::after{background:var(--accent)}#pcs:focus{outline:0}
body.pcz{cursor:col-resize;user-select:none}
#pcd .top{flex-direction:column;text-align:center;gap:12px}#pcd .top .ph{width:min(68%,360px);flex:none}#pcd dl{grid-template-columns:70px 1fr;font-size:15px}#pcd dd{overflow-wrap:anywhere}#pcd dd input{font-size:15px}
#pcd .none{color:var(--sub);font-size:14px;line-height:1.7;text-align:center;padding-top:42%;word-break:keep-all}
.grid{grid-template-columns:repeat(auto-fill,minmax(116px,1fr));gap:12px}.card:hover{border-color:#b9a898}.card.pcs{outline:3px solid var(--accent);outline-offset:-3px}
.home{grid-template-columns:repeat(auto-fit,minmax(210px,1fr));max-width:980px;margin:22px auto 0}.home button:last-child:nth-child(odd){grid-column:auto}
body.pct #list>*{max-width:820px;margin-left:auto;margin-right:auto}
.smsbar .smsbtn{flex:0 0 auto}.pickhint{text-align:left}
.selbar{left:216px}body.pcd .selbar{right:var(--dw)}.selbar div{max-width:none}
.dim{align-items:center}.sheet{max-width:460px;border-radius:14px;max-height:88vh}
@media(max-width:759px){#pcl{width:176px}#list{left:176px;padding:4px 14px 90px}.selbar{left:176px}#pcd,body.pcd #pcd,body.pcd #pcs{display:none}body.pcd #list,body.pcd .selbar{right:0}}
::-webkit-scrollbar{width:12px}::-webkit-scrollbar-thumb{background:#cbc1b6;border-radius:6px;border:3px solid transparent;background-clip:content-box}::-webkit-scrollbar-thumb:hover{background-color:#a99b8d}`;
  document.head.append(css);

  const left = document.createElement('aside'), nav = document.createElement('div'), right = document.createElement('aside');
  left.id = 'pcl'; nav.id = 'pcn'; right.id = 'pcd'; left.append(nav, $('who')); document.body.append(left, right);

  // 명단과 정보 칸 사이의 경계: 끌어서 너비 조절, 두 번 누르면 처음 너비로. 맞춘 너비는 이 컴퓨터에 저장됨
  const split = document.createElement('div'), root = document.documentElement, BASE = 316;
  split.id = 'pcs'; split.tabIndex = 0; split.title = '끌어서 너비를 조절합니다 (두 번 누르면 처음 너비로)';
  split.setAttribute('role', 'separator'); split.setAttribute('aria-orientation', 'vertical'); split.setAttribute('aria-label', '명단과 정보 칸 너비 조절');
  document.body.append(split);
  const setW = (w, keep) => {
    w = Math.round(Math.max(240, Math.min(w, innerWidth - 216 - 280))); root.style.setProperty('--dwset', w + 'px');
    if (keep) try { localStorage.setItem('yoram_pcw', w); } catch {}
  };
  try { const w = +localStorage.getItem('yoram_pcw'); if (w >= 240) root.style.setProperty('--dwset', w + 'px'); } catch {}
  split.onpointerdown = e => { if (e.button) return; e.preventDefault(); split.setPointerCapture(e.pointerId); split.classList.add('on'); document.body.classList.add('pcz'); };
  split.onpointermove = e => { if (split.classList.contains('on')) setW(innerWidth - e.clientX); };
  split.onpointerup = split.onpointercancel = split.onlostpointercapture = () => {
    if (!split.classList.contains('on')) return;
    split.classList.remove('on'); document.body.classList.remove('pcz'); setW(right.offsetWidth, true);
  };
  split.ondblclick = () => setW(BASE, true);
  split.onkeydown = e => { const d = e.key === 'ArrowLeft' ? 20 : e.key === 'ArrowRight' ? -20 : 0; if (d && !e.altKey) { e.preventDefault(); setW(right.offsetWidth + d, true); } };
  // 요람은 창 전체를 스크롤하므로, 같은 명령이 가운데 칸을 움직이게 함
  window.scrollTo = (a, b) => list.scrollTo(a && typeof a === 'object' ? a : { left: a, top: b });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => list.scrollTop });

  let shown = -1, forData = null, forUser = '', navKey = '';
  const FOLD = {}, wide = () => innerWidth >= 760;
  const empty = () => { shown = -1; right.innerHTML = '<p class="none">명단에서 사진을 누르면<br>여기에 정보가 나옵니다.</p>'; mark(); };
  const mark = () => list.querySelectorAll('.card').forEach(c => c.classList.toggle('pcs', +c.dataset.i === shown));

  function drawNav() {
    const count = (k, v) => DATA.filter(p => p[k] === v).length;
    const uniq = k => [...new Set(DATA.map(p => p[k]).filter(Boolean))];
    const it = (t, v, label, n, on, sub) => `<button data-t="${t}" data-v="${esc(v)}" class="${on ? 'on' : ''}${sub ? ' sub' : ''}"><span>${esc(label)}</span>${n === '' ? '' : `<small>${n}</small>`}</button>`;
    const sec = (name, html) => html ? `<h4 data-f="${name}" class="${FOLD[name] ? 'f' : ''}">${name}</h4><div>${html}</div>` : '';
    const all = cur === '전체', at = (t, v) => !all && FT === t && cur === v;
    let h = '';
    HEADS().forEach(hd => {
      if (hd === '교우') { h += it('saint', '교우', hd, DATA.filter(SAINT).length, !all && FT === 'saint'); return; }
      const ppl = DATA.filter(p => HD(p.g) === hd), subs = [...new Set(ppl.map(p => p.s))];
      h += it('h', hd, hd, ppl.length, at('h', hd));
      if (subs.length > 1 && !all && ((FT === 'h' && cur === hd) || (FT === 's' && subs.includes(cur)))) subs.forEach(s => { h += it('s', s, subTxt(s), count('s', s), at('s', s), true); });
    });
    h += it('vip', '중직자', '중직자', DATA.filter(p => VIP.has(p.s)).length, !all && FT === 'vip');
    const order = (k, o) => uniq(k).sort((a, b) => ordBy(o, a, b));
    let html = sec('직분', h);
    const zs = order('zone', ZONE_ORDER), gu = z => { const m = /^(\d+)-/.exec(z); return m ? m[1] + '교구' : '그 밖의 구역'; };
    [...new Set(zs.map(gu))].forEach(g => { html += sec(g, zs.filter(z => gu(z) === g).map(z => it('zone', z, zoneTxt(z), count('zone', z), at('zone', z))).join('')); });
    html += sec('기관', order('org', ORG_ORDER).map(o => it('org', o, orgTxt(o), count('org', o), at('org', o))).join(''));
    html += sec('자료', it('hist', '연혁', '연혁', '', !all && FT === 'hist') + (USER ? it('law', '헌법', '헌법', '', !all && FT === 'law') : ''));
    if (html !== navKey) { navKey = html; const y = nav.scrollTop; nav.innerHTML = html; nav.scrollTop = y; }
  }
  nav.onclick = e => {
    const f = e.target.closest('[data-f]'); if (f) { FOLD[f.dataset.f] = !FOLD[f.dataset.f]; drawNav(); return; }
    const b = e.target.closest('button'); if (!b || !LOADED) return;
    const t = b.dataset.t;
    if (PICK && (t === 'hist' || t === 'law')) setPick(false);
    if (t === 'hist') return openHist();
    if (t === 'law') return openLaw();
    FT = t; cur = b.dataset.v; if (t === 'vip') VIPG = '전체';
    empty(); q.value = ''; render(); window.scrollTo(0, 0);
  };

  function sync() {
    const who = USER ? USER.name + USER.role : '';
    if (forData !== DATA || who !== forUser) { forData = DATA; forUser = who; empty(); setTimeout(early, 0); } // 로그인·로그아웃하면 보던 정보를 지움
    const text = cur !== '전체' && (FT === 'hist' || FT === 'law'), find = !!q.value.trim();
    document.body.classList.toggle('pct', text && !find);
    document.body.classList.toggle('pcd', find || (cur !== '전체' && !text));
    drawNav(); mark();
    console.debug('yoram:changed'); // 위쪽 검색 칸과 단추를 바로 맞추게 함
  }
  // ---- 연혁·헌법: 명단이 뜨면 미리 받아 두고, 이 컴퓨터에 담아 두었다가 다음에는 바로 보여 줌 ----
  // 헌법은 로그인한 분만 봄: 로그인이 확인된 뒤에만 꺼내고, 로그아웃하면 담아 둔 것도 지움
  const box = {
    get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} }
  };
  // 서버에 물음. 7초 안에 답이 없으면 한 번 더 물어 먼저 온 답을 씀 (답이 끊겨 끝없이 기다리는 일을 막음)
  const askServer = (name, args) => new Promise((ok, bad) => {
    let n = 0, timer = null, end = false;
    const fin = (f, v) => { if (end) return; end = true; clearTimeout(timer); f(v); };
    const go = () => {
      if (end) return;
      if (++n > 4) { fin(bad, new Error('답이 오지 않습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.')); return; }
      timer = setTimeout(go, 7000);
      try { google.script.run.withSuccessHandler(r => fin(ok, r)).withFailureHandler(e => fin(bad, e))[name](...args()); } catch (e) { fin(bad, e); }
    };
    go();
  });
  const text = t => { if (typeof t !== 'string' || !t) throw new Error('받은 내용이 비어 있습니다.'); return t; };
  let histFresh = false, lawFresh = false, lawBusy = false, histBusy = false;
  const canLoad = [typeof histLoad, typeof lawLoad, typeof parseHist, typeof parseLaw].every(t => t === 'function') &&
    ![typeof HIST, typeof HISTERR, typeof LAW, typeof LAWERR].includes('undefined');
  const looking = law => (law ? inLaw() : inHist()) || !!q.value.trim();
  async function getHist() {
    if (!HIST) { const c = box.get('yoram_hist'); if (c) try { HIST = parseHist(c); } catch { box.set('yoram_hist', ''); } }
    if (histFresh || histBusy) return;
    histBusy = true; HISTERR = '';
    try {
      const t = text(await askServer('getHistory', () => [])), had = HIST && box.get('yoram_hist') === t;
      histFresh = true;
      if (!had) { HIST = parseHist(t); box.set('yoram_hist', t); if (looking(false)) render(); }
    } catch (e) { if (!HIST) { HISTERR = e.message; if (looking(false)) render(); } }
    histBusy = false;
  }
  async function getLawText() {
    if (!USER) return;
    if (!LAW) { const c = box.get('yoram_law'); if (c) try { LAW = parseLaw(c); } catch { box.set('yoram_law', ''); } }
    if (lawFresh || lawBusy) return;
    lawBusy = true; LAWERR = '';
    const mine = USER.name, still = () => USER && USER.name === mine;
    try {
      let t;
      try { t = text(await askServer('getLaw', () => [TOKEN])); } catch (e) {
        if (!KEEP || !still()) throw e; // 오래 켜 두어 로그인 표가 끝났으면 새로 받아 한 번 더
        applyDir(await askServer('getDirectory', () => [TOKEN, KEEP]));
        if (!still()) throw e;
        t = text(await askServer('getLaw', () => [TOKEN]));
      }
      if (still()) {
        const had = LAW && box.get('yoram_law') === t;
        lawFresh = true;
        if (!had) { LAW = parseLaw(t); box.set('yoram_law', t); if (looking(true)) render(); }
      }
    } catch (e) { if (!LAW && USER) { LAWERR = e.message; if (looking(true)) render(); } }
    lawBusy = false;
  }
  function early() {
    if (!canLoad || !LOADED) return;
    if (!USER) { lawFresh = false; box.set('yoram_law', ''); }
    getHist(); getLawText();
  }
  if (canLoad) {
    window.histLoad = () => { const had = !!HIST; getHist(); if (!had && HIST) setTimeout(() => { if (looking(false)) render(); }, 0); };
    window.lawLoad = () => { const had = !!LAW; getLawText(); if (!had && LAW) setTimeout(() => { if (looking(true)) render(); }, 0); };
  }

  const _render = render, _openP = openP, _shut = shut, _logout = doLogout;
  window.render = () => { _render(); sync(); };
  window.openP = (i, edit) => {
    _openP(i, edit);
    if (!wide() || !document.body.classList.contains('pcd')) return;
    right.replaceChildren(...$('sheet').childNodes); $('dim').classList.remove('show');
    right.scrollTop = 0; shown = i; mark();
    if (edit) { const f = right.querySelector('dd input'); if (f) f.focus(); }
  };
  window.shut = () => { if ($('dim').classList.contains('show')) _shut(); else empty(); };
  window.doLogout = () => { empty(); LAW = null; lawFresh = false; box.set('yoram_law', ''); _logout(); };
  if (typeof showLogin === 'function') {
    const _login = showLogin;
    window.showLogin = () => { _login(); const k = $('sheet').querySelector('.keep'); if (k && k.lastChild) k.lastChild.textContent = k.lastChild.textContent.replace('휴대폰', '컴퓨터'); };
  }
  empty(); if (LOADED) render(); else drawNav();
  return true;
})()
