// 2027 서울보은교회 전자요람 - 윈도우용 프로그램
// 이 저장소는 공개되어 있습니다. 교인 명단 등 개인정보를 절대 넣지 마세요.
// 프로그램은 요람 주소만 열고, 명단은 로그인한 뒤 요람에서 받아 옵니다.
const { app, BrowserWindow, Menu, WebContentsView, dialog, ipcMain, screen, session, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { classifyLink } = require('./links');

const HOME = 'https://doulos2026.github.io/yoram/';
const CHECK_EVERY = 4 * 60 * 60 * 1000;

// 로그인 유지와 기기 등록(localStorage)이 여기 저장됩니다.
// 프로그램 이름이나 버전이 바뀌어도 이 폴더 이름은 바꾸지 마세요. 바꾸면 등록된 컴퓨터가 새 기기로 보입니다.
app.setPath('userData', path.join(app.getPath('appData'), 'BoeunYoram'));
app.setAppUserModelId('kr.boeun.yoram');
app.userAgentFallback = app.userAgentFallback.replace(/\s(yoram-windows|전자요람|Electron)\/\S+/g, '');

const TITLE = 36, MENU = 30, TOOLS = 46, BOTTOM = 28; // 제목줄, 메뉴 줄(정해진 분만), 단추 줄, 상태줄 높이 (ui/shell.html과 같게)
const BROWN = '#5e4a3a';
let win = null, view = null, splash = null, updateWin = null, printWin = null, adminWin = null;
let pending = null, postponed = false, updating = false;
let admin = false, ready = false, readyTimer = null;

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.whenReady().then(start);
  app.on('window-all-closed', () => app.quit());
}

// ---------- 창 ----------
const ui = f => path.join(__dirname, 'ui', f);
const safe = { contextIsolation: true, sandbox: true, nodeIntegration: false };
const stateFile = () => path.join(app.getPath('userData'), 'window2.json');
function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const a = screen.getDisplayMatching(s).workArea; // 모니터를 뺀 뒤 화면 밖에서 열리지 않도록
    if (s.width >= 760 && s.x < a.x + a.width - 80 && s.x + s.width > a.x + 80 && s.y >= a.y - 10 && s.y < a.y + a.height - 80) return s;
  } catch {}
  const a = screen.getPrimaryDisplay().workAreaSize;
  return { width: Math.min(1280, a.width), height: Math.min(860, a.height) };
}
function saveState() {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {}
}
function openOutside(url) { shell.openExternal(url).catch(() => {}); }

function start() {
  const ok = new Set(['clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(ok.has(p)));
  session.defaultSession.setPermissionCheckHandler((_w, p) => ok.has(p));
  Menu.setApplicationMenu(null);

  // 시작 로고 창
  splash = new BrowserWindow({ width: 380, height: 400, frame: false, resizable: false, center: true, show: false,
    title: '전자요람', backgroundColor: '#e8f2fd', icon: ui('icon.png'), webPreferences: safe });
  splash.once('ready-to-show', () => splash && splash.show());
  splash.on('closed', () => { splash = null; });
  splash.loadFile(ui('splash.html'), { query: { v: app.getVersion() } });

  const s = loadState();
  win = new BrowserWindow({
    x: s.x, y: s.y, width: s.width, height: s.height, minWidth: 760, minHeight: 520, show: false,
    title: '2027 서울보은교회 전자요람', backgroundColor: '#f4f2ee', icon: ui('icon.png'),
    titleBarStyle: 'hidden', titleBarOverlay: { color: BROWN, symbolColor: '#ffffff', height: TITLE },
    webPreferences: { ...safe, preload: ui('shell-preload.js') }
  });
  win.on('close', saveState);
  win.on('closed', () => { win = null; if (splash) splash.destroy(); });
  win.on('app-command', (_e, c) => { if (c === 'browser-backward') goBack(); });
  win.on('page-title-updated', e => e.preventDefault());
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('did-finish-load', tell);
  win.webContents.on('before-input-event', keys);
  win.loadFile(ui('shell.html'));

  view = new WebContentsView({ webPreferences: { ...safe, backgroundThrottling: false } });
  view.setBackgroundColor('#f4f2ee');
  win.contentView.addChildView(view);
  win.on('resize', layout); win.on('enter-full-screen', layout); win.on('leave-full-screen', layout);
  layout();

  const wc = view.webContents;
  wc.on('will-navigate', (e, url) => {
    const kind = classifyLink(url, HOME);
    if (kind === 'inside') return;
    e.preventDefault();
    if (kind === 'outside') openOutside(url);
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (classifyLink(url, HOME) !== 'block') openOutside(url);
    return { action: 'deny' };
  });
  wc.on('did-fail-load', (_e, code, _d, _u, isMain) => {
    if (isMain && code !== -3) wc.loadFile(ui('offline.html')).then(reveal, reveal);
  });
  wc.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument && d.url.startsWith(HOME)) cover(); });
  wc.on('before-input-event', keys);
  wc.on('console-message', d => { if (d.message === 'yoram:changed') watch(); });
  wc.on('context-menu', (_e, p) => rightMenu(wc, p));

  ipcMain.on('shell:do', (e, what, x, y) => {
    if (!win || e.sender !== win.webContents) return;
    if (what === 'find') { find(String(x)); return; }
    if (what.startsWith('menu:')) popMenu(what.slice(5), x, y); else act(what);
  });
  openHome();
  setInterval(watch, 1000);
  setupUpdates();
}

function layout() {
  if (!win) return;
  const [w, h] = win.getContentSize(), top = TITLE + (admin ? MENU : 0) + TOOLS;
  view.setBounds({ x: 0, y: top, width: w, height: Math.max(0, h - top - BOTTOM) });
}
function openHome() { cover(); view.webContents.loadURL(HOME).catch(() => {}); }

// 요람이 다 뜰 때까지는 웹 로딩 화면 대신 로고를 보여 줌
function cover() {
  ready = false; triedPc = false; watching = 0; query = ''; setAdmin(false);
  view.setVisible(false);
  clearTimeout(readyTimer); readyTimer = setTimeout(reveal, 15000);
}
function reveal() {
  if (ready || !win) return;
  ready = true; clearTimeout(readyTimer);
  view.setVisible(true);
  if (!win.isVisible()) { if (loadState().max) win.maximize(); win.show(); }
  if (splash) splash.destroy();
  view.webContents.focus();
  if (pending && !postponed && !updateWin) showUpdate({ state: 'ask', version: pending.version });
}

// ---------- 요람 화면과 이어지는 곳 ----------
// 메뉴를 보이고 숨기는 것은 편의일 뿐이고, 실제 권한은 요람 서버가 매번 확인합니다.
// 묻는 사이에 화면이 새로 불러와지면 답이 영영 안 오므로, 정해진 시간만 기다림
function inYoram(code, wait = 4000) {
  let t;
  return Promise.race([askYoram(code), new Promise(ok => { t = setTimeout(ok, wait, null); })]).finally(() => clearTimeout(t));
}
async function askYoram(code) {
  if (!view) return null;
  for (const f of view.webContents.mainFrame.framesInSubtree) {
    if (!/^https:\/\/[\w-]+\.googleusercontent\.com$/.test(f.origin || '')) continue;
    try { if (await f.executeJavaScript('typeof applyDir==="function"&&typeof LOADED!=="undefined"')) return await f.executeJavaScript(code, true); } catch {}
  }
  return null;
}
// 위쪽 메뉴를 볼 분. 공개되는 코드라 이름 대신 알아볼 수 없게 바꾼 값만 적음 (관리자 등급도 함께 확인)
const MENU_FOR = ['2c31fb9163bc31f0422572ba7b0b45cee42b1d7459befb086035aabc5f5e1760'];
let lastName = null, lastHit = false;
function menuFor(role, name) {
  if (role !== '관리자') return false;
  if (name !== lastName) { lastName = name; lastHit = MENU_FOR.includes(crypto.scryptSync(String(name).replace(/\s/g, '').normalize('NFC'), 'boeun-yoram-menu', 32).toString('hex')); }
  return lastHit;
}
const DESKTOP = fs.readFileSync(ui('desktop.js'), 'utf8');
let watching = 0, round = 0, triedPc = false, query = '', hint = '';
// 위쪽 검색 칸에 친 글자를 요람의 이름 검색에 넣음
function find(text) { inYoram(`(()=>{if(q.value===${JSON.stringify(text)})return;q.value=${JSON.stringify(text)};q.oninput()})()`); }
async function watch() {
  if (watching || !win) return;
  const me = watching = ++round;
  try {
    const r = await inYoram('({ok:LOADED||!!list.querySelector(".msg br"),role:USER?USER.role:"",name:USER?USER.name:"",pc:!!window.__pc,q:q.value,hint:q.placeholder})');
    if (me !== watching) return; // 그사이 새로 불러왔으면 옛 화면의 답은 버림
    if (r) {
      if (!r.pc && !triedPc) { triedPc = true; await inYoram(DESKTOP); } // 창을 꽉 채우는 세 칸 화면
      query = r.q; hint = r.hint;
      setAdmin(menuFor(r.role, r.name));
      if (r.ok && !ready) reveal();
    } else if (ready) setAdmin(false);
  } finally { if (me === watching) watching = 0; tell(); }
}
function setAdmin(on) {
  if (admin === on) return;
  admin = on; layout();
  if (!on && printWin) printWin.close();
  if (!on && adminWin) adminWin.close();
  tell();
}
function tell() {
  if (win) win.webContents.send('shell:state', { admin, query, hint, back: view.webContents.navigationHistory.canGoBack(), version: app.getVersion() });
}
function say(message) { dialog.showMessageBox(win, { type: 'info', title: '전자요람', message, buttons: ['확인'], noLink: true }); }

// 처음 화면: 이미 받아 둔 명단으로 바로 그림. 요람이 아직 안 떴거나 인터넷이 끊긴 화면이면 새로 불러옴
async function goHome() {
  const ok = ready && await inYoram(`(()=>{if(!LOADED)return false;$("dim").classList.remove("show");if(PICK)setPick(false);
    if(window.__pc)shut();cur="전체";q.value="";render();window.scrollTo(0,0);return true})()`);
  if (!ok) openHome();
}
function goBack() { const h = view.webContents.navigationHistory; if (h.canGoBack()) h.goBack(); }
function zoom(d) { const w = view.webContents; w.setZoomLevel(d ? Math.max(-3, Math.min(5, w.getZoomLevel() + d)) : 0); }
function act(what) {
  if (what === 'home') goHome();
  else if (what === 'reload') openHome();
  else if (what === 'back') goBack();
  else if (what === 'in') zoom(0.5);
  else if (what === 'out') zoom(-0.5);
  else if (what === 'reset') zoom(0);
  else if (what === 'full') win.setFullScreen(!win.isFullScreen());
  else if (what === 'search') { win.webContents.focus(); win.webContents.send('shell:search'); }
  else if (what === 'print' && admin) openPrint(false);
}
function keys(e, k) {
  if (k.type !== 'keyDown') return;
  const c = k.control && !k.alt, what =
    k.key === 'F5' || (c && k.key.toLowerCase() === 'r') ? 'reload' : k.key === 'F11' ? 'full' :
    k.alt && k.key === 'ArrowLeft' ? 'back' : k.alt && k.key === 'Home' ? 'home' :
    c && (k.key === '=' || k.key === '+') ? 'in' : c && k.key === '-' ? 'out' : c && k.key === '0' ? 'reset' :
    c && k.key.toLowerCase() === 'f' ? 'search' : c && k.key.toLowerCase() === 'p' ? 'print' : '';
  if (what) { e.preventDefault(); act(what); }
}

// ---------- 메뉴 ----------
function rightMenu(wc, p) {
  const t = [], sel = p.selectionText.trim();
  if (p.isEditable) t.push({ label: '잘라내기', role: 'cut', enabled: !!sel });
  if (p.isEditable || sel) t.push({ label: '복사', role: 'copy', enabled: !!sel });
  if (p.isEditable) t.push({ label: '붙여넣기', role: 'paste' }, { label: '모두 선택', role: 'selectAll' });
  if (!t.length) t.push({ label: '뒤로', enabled: wc.navigationHistory.canGoBack(), click: goBack }, { label: '처음 화면', click: goHome }, { label: '새로고침', click: openHome });
  Menu.buildFromTemplate(t).popup({ window: win });
}
function menuItems(name) {
  if (name === 'yoram') return [
    { label: '처음 화면', accelerator: 'Alt+Home', click: goHome },
    { label: '뒤로', accelerator: 'Alt+Left', click: goBack },
    { label: '새로고침', accelerator: 'F5', click: openHome },
    { type: 'separator' },
    { label: '크게 보기', accelerator: 'Ctrl+=', click: () => zoom(0.5) },
    { label: '작게 보기', accelerator: 'Ctrl+-', click: () => zoom(-0.5) },
    { label: '원래 크기', accelerator: 'Ctrl+0', click: () => zoom(0) },
    { label: '전체 화면', accelerator: 'F11', click: () => act('full') },
    { type: 'separator' },
    { label: '새 버전 확인', click: () => { postponed = false; check(true); } },
    { label: '버전 ' + app.getVersion(), enabled: false },
    { type: 'separator' },
    { label: '끝내기', click: () => app.quit() }
  ];
  if (name === 'edit') return [
    { label: '보고 있는 분 정보 고치기', click: editPerson },
    { label: '문자 보낼 분 고르기', click: pickPeople },
    { type: 'separator' },
    { label: '비밀번호 초기화', click: () => openAdmin('pw') },
    { label: '기기 등록 풀기', click: () => openAdmin('dev') }
  ];
  if (name === 'print') return [
    { label: '지금 보는 명단 인쇄', accelerator: 'Ctrl+P', click: () => openPrint(false) },
    { label: '요람 전체 인쇄', click: () => openPrint(true) }
  ];
  return [];
}
function popMenu(name, x, y) {
  if (!admin) return;
  Menu.buildFromTemplate(menuItems(name)).popup({ window: win, x: Math.round(x), y: Math.round(y) });
}
async function editPerson() {
  const ok = await inYoram(`(()=>{const b=[...document.querySelectorAll("#dim.show #sheet .btns button.main,#pcd .btns button.main")].find(b=>b.textContent==="수정");if(b)b.click();return !!b||!!document.querySelector("#dim.show #save,#pcd #save")})()`);
  if (!ok) say('고칠 분의 사진을 먼저 누른 다음 다시 골라 주세요.');
}
async function pickPeople() {
  const ok = await inYoram('(()=>{if(!isAdmin()||!list.querySelector(".card")||q.value.trim())return false;setPick(true);return true})()');
  if (!ok) say('직분이나 구역, 기관을 먼저 골라 명단이 보일 때 다시 눌러 주세요.');
}

// ---------- 관리자 설정 ----------
// 실제로 바꿀 수 있는 분인지는 요람 서버(chief_)가 매번 확인합니다.
function openAdmin(mode) {
  if (!admin) return;
  if (adminWin) { adminWin.webContents.send('admin:mode', mode); adminWin.focus(); return; }
  adminWin = new BrowserWindow({ parent: win, width: 560, height: 640, minWidth: 460, minHeight: 420, title: '관리자 설정', backgroundColor: '#f4f2ee',
    icon: ui('icon.png'), webPreferences: { ...safe, preload: ui('admin-preload.js') } });
  adminWin.setMenu(null);
  adminWin.on('closed', () => { adminWin = null; });
  adminWin.webContents.on('will-navigate', e => e.preventDefault());
  adminWin.loadFile(ui('admin.html'), { query: { mode } });
}
ipcMain.handle('admin:call', async (e, name, args) => {
  if (!admin || !adminWin || e.sender !== adminWin.webContents || !['chiefPeople', 'chiefSetPassword', 'chiefReleaseDevice'].includes(name)) return { error: '다시 로그인해 주세요.' };
  const r = await inYoram(`new Promise(ok=>{const g=google.script.run;if(!g.${name})return ok({error:"요람을 새로고침(F5)한 뒤 다시 열어 주세요."});
    g.withSuccessHandler(v=>ok({value:v})).withFailureHandler(e=>ok({error:e.message})).${name}(TOKEN,...${JSON.stringify(args.map(String))})})`, 40000);
  return r || { error: '답이 오지 않습니다. 바뀌었는지 목록을 다시 불러와 확인해 주세요.' };
});

// ---------- 인쇄 (A5) ----------
async function openPrint(all) {
  if (!admin) return;
  const data = await inYoram(`(()=>{if(!isAdmin())return null;
    const ids=${all ? 'DATA.map((_,i)=>i)' : '[...new Set([...list.querySelectorAll(".card")].map(c=>+c.dataset.i))]'};
    const by={};ids.forEach(i=>{const p=DATA[i];(by[p.s]=by[p.s]||[]).push({n:p.n,s:subTxt(p.s).replace(/\\((남|여)\\)/,""),z:zoneTxt(p.zone).replace(/([가-힣])구역$/,"$1 구역"),o:p.org||"",
      img:p.pid?"https://lh3.googleusercontent.com/d/"+p.pid+"=w360":(PHOTOS[p.photo]||"")})});
    return SUBS.filter(s=>by[s]).map(s=>({s,t:subTxt(s),g:DATA.find(p=>p.s===s).g,p:by[s]}))})()`);
  if (!data || !data.length) { say('인쇄할 명단이 화면에 없습니다. 직분이나 구역, 기관을 먼저 골라 주세요.'); return; }
  if (!admin) return;
  if (printWin) printWin.destroy();
  printWin = new BrowserWindow({ parent: win, width: 900, height: 820, minWidth: 640, minHeight: 480, title: '인쇄 미리보기', backgroundColor: '#d9d6d0',
    icon: ui('icon.png'), webPreferences: { ...safe, preload: ui('print-preload.js') } });
  const pw = printWin;
  pw.on('closed', () => { if (printWin === pw) printWin = null; });
  pw.webContents.on('will-navigate', e => e.preventDefault());
  pw.webContents.on('did-finish-load', () => pw.webContents.send('print:data', data));
  pw.loadFile(ui('print.html'));
}
ipcMain.handle('print:go', e => new Promise(ok => {
  if (!printWin || e.sender !== printWin.webContents) return ok(false);
  printWin.webContents.print({ printBackground: true, pageSize: 'A5', margins: { marginType: 'none' } }, done => ok(done));
}));
ipcMain.handle('print:pdf', async e => {
  if (!printWin || e.sender !== printWin.webContents) return '';
  const r = await dialog.showSaveDialog(printWin, { title: 'PDF로 저장', defaultPath: path.join(app.getPath('documents'), '전자요람.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return '';
  try { fs.writeFileSync(r.filePath, await printWin.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true })); return 'ok'; } catch { return 'fail'; }
});

// ---------- 업데이트 ----------
function setupUpdates() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('update-available', i => { pending = i; if (!postponed && ready) showUpdate({ state: 'ask', version: i.version }); });
  autoUpdater.on('download-progress', p => send({ state: 'down', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', async () => {
    send({ state: 'install' });
    await session.defaultSession.cookies.flushStore().catch(() => {});
    session.defaultSession.flushStorageData();
    setTimeout(() => autoUpdater.quitAndInstall(true, true), 1200); // 조용히 설치하고 다시 열기
  });
  autoUpdater.on('error', () => { if (updating) { updating = false; send({ state: 'fail' }); } });

  ipcMain.handle('update:go', async () => {
    if (updating || !pending) return;
    updating = true;
    send({ state: 'down', percent: 0 });
    try { await autoUpdater.downloadUpdate(); } catch { if (updating) { updating = false; send({ state: 'fail' }); } }
  });
  ipcMain.handle('update:later', () => { postponed = true; if (updateWin) updateWin.close(); });

  check(false);
  setInterval(() => check(false), CHECK_EVERY);
}

async function check(byHand) {
  if (!app.isPackaged || updating) return;
  try {
    const r = await autoUpdater.checkForUpdates();
    if (byHand && !(r && r.isUpdateAvailable)) showUpdate({ state: 'latest', version: app.getVersion() });
  } catch { if (byHand) showUpdate({ state: 'nocheck' }); } // 저절로 확인할 때의 실패는 알리지 않음
}

let last = null;
function send(m) { last = m; if (updateWin) updateWin.webContents.send('update:state', m); }
function showUpdate(m) {
  last = m;
  if (updateWin) { send(m); updateWin.focus(); return; }
  if (!win) return;
  updateWin = new BrowserWindow({
    parent: win, modal: true, width: 400, height: 250, useContentSize: true, resizable: false,
    minimizable: false, maximizable: false, frame: false, show: false, backgroundColor: '#ffffff',
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'ui', 'update-preload.js') }
  });
  updateWin.on('close', e => { if (updating && last.state !== 'fail') e.preventDefault(); });
  updateWin.on('closed', () => { updateWin = null; });
  updateWin.webContents.on('did-finish-load', () => { send(last); updateWin.show(); });
  updateWin.loadFile(path.join(__dirname, 'ui', 'update.html'));
}
// 설치하려고 끝낼 때는 업데이트 창이 막지 않도록
app.on('before-quit', () => { updating = false; });
autoUpdater.on('before-quit-for-update', () => { updating = false; });

