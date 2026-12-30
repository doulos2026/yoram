// 2027 서울보은교회 전자요람 - 윈도우용 프로그램
// 이 저장소는 공개되어 있습니다. 교인 명단 등 개인정보를 절대 넣지 마세요.
// 프로그램은 요람 주소만 열고, 명단은 로그인한 뒤 요람에서 받아 옵니다.
const { app, BrowserWindow, Menu, ipcMain, screen, session, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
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

let win = null, updateWin = null, pending = null, postponed = false, updating = false;

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(start);
  app.on('window-all-closed', () => app.quit());
}

// ---------- 창 ----------
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const a = screen.getDisplayMatching(s).workArea; // 모니터를 뺀 뒤 화면 밖에서 열리지 않도록
    if (s.width >= 360 && s.x < a.x + a.width - 80 && s.x + s.width > a.x + 80 && s.y >= a.y - 10 && s.y < a.y + a.height - 80) return s;
  } catch {}
  return { width: 1100, height: 860 };
}
function saveState() {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {}
}

function openOutside(url) { shell.openExternal(url).catch(() => {}); }

function start() {
  const ok = new Set(['clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(ok.has(p)));
  session.defaultSession.setPermissionCheckHandler((_w, p) => ok.has(p));

  const s = loadState();
  win = new BrowserWindow({
    x: s.x, y: s.y, width: s.width, height: s.height, minWidth: 360, minHeight: 480,
    title: '2027 서울보은교회 전자요람', backgroundColor: '#e8f2fd', autoHideMenuBar: true,
    icon: path.join(__dirname, 'ui', 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  if (s.max) win.maximize();
  win.on('close', saveState);
  win.on('closed', () => { win = null; });
  win.on('app-command', (_e, c) => { if (c === 'browser-backward') goBack(); });

  const wc = win.webContents;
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
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'ui', 'offline.html'));
  });

  setMenu();
  win.loadURL(HOME);
  setupUpdates();
}

function goBack() { const h = win && win.webContents.navigationHistory; if (h && h.canGoBack()) h.goBack(); }

function setMenu() {
  // 메뉴는 숨겨 두고(Alt를 누르면 보임) 단축키만 씁니다.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '요람', submenu: [
      { label: '처음 화면', accelerator: 'Alt+Home', click: () => win && win.loadURL(HOME) },
      { label: '뒤로', accelerator: 'Alt+Left', click: goBack },
      { label: '새로고침', accelerator: 'F5', click: () => win && win.loadURL(HOME) },
      { type: 'separator' },
      { label: '끝내기', role: 'quit' }
    ] },
    { label: '편집', submenu: [
      { label: '잘라내기', role: 'cut' }, { label: '복사', role: 'copy' },
      { label: '붙여넣기', role: 'paste' }, { label: '모두 선택', role: 'selectAll' }
    ] },
    { label: '보기', submenu: [
      { label: '크게', role: 'zoomIn', accelerator: 'CmdOrCtrl+=' }, { label: '작게', role: 'zoomOut' },
      { label: '원래 크기', role: 'resetZoom' }, { label: '전체 화면', role: 'togglefullscreen' }
    ] },
    { label: '도움말', submenu: [
      { label: '새 버전 확인', click: () => { postponed = false; check(true); } },
      { label: '버전 ' + app.getVersion(), enabled: false }
    ] }
  ]));
}

// ---------- 업데이트 ----------
function setupUpdates() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('update-available', i => { pending = i; if (!postponed) showUpdate({ state: 'ask', version: i.version }); });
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

