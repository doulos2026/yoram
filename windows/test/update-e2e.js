// 이전 버전을 설치하고 [업데이트]를 눌러, 새 버전으로 다시 열리고 저장값이 남는지 확인 (GitHub Actions 윈도우에서 실행)
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const [setup, latest] = process.argv.slice(2);
const dir = path.join(process.env.LOCALAPPDATA, 'Programs', 'yoram-windows');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ver = () => { try { return execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Item '${exe()}').VersionInfo.ProductVersion`]).toString().trim(); } catch { return ''; } };
function exe() {
  for (const d of [dir, path.join(process.env.LOCALAPPDATA, 'Programs', 'Yoram')]) if (fs.existsSync(path.join(d, 'Yoram.exe'))) return path.join(d, 'Yoram.exe');
  throw new Error('설치된 프로그램을 찾지 못함: ' + fs.readdirSync(path.dirname(dir)));
}
// 윈도우 화면을 작게 찍어 기록에 남김 (로그인 전 화면이라 개인정보 없음)
function desk(name) {
  try {
    const f = path.resolve('shots', name + '.jpg');
    execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -A System.Windows.Forms,System.Drawing;$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size);$i.Save('${f}',[Drawing.Imaging.ImageFormat]::Jpeg)`]);
    console.log('SHOT ' + name + ' ' + fs.readFileSync(f).toString('base64'));
  } catch (e) { console.log('화면 찍기 실패', name, e.message); }
}
const running = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq Yoram.exe']).toString().includes('Yoram.exe');
const kill = () => { try { execFileSync('taskkill', ['/IM', 'Yoram.exe']); } catch {} };
async function open() {
  spawn(exe(), ['--remote-debugging-port=9333'], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 30; i++) { await sleep(1000); try { return await chromium.connectOverCDP('http://127.0.0.1:9333'); } catch {} }
  throw new Error('프로그램이 열리지 않음');
}
async function page(b, part, sec) {
  for (let i = 0; i < sec; i++) { const p = b.contexts()[0].pages().find(p => p.url().includes(part)); if (p) return p; await sleep(1000); }
  throw new Error(part + ' 창이 없음');
}
async function frameId(p, set) {
  for (let i = 0; i < 40; i++) {
    for (const f of p.frames()) if (f.url().includes('googleusercontent')) {
      const v = await f.evaluate(s => { if (s) localStorage.setItem('yoram_test', s); return localStorage.getItem('yoram_test'); }, set).catch(() => null);
      if (v) return v;
    }
    await sleep(1000);
  }
  return null;
}
(async () => {
  fs.mkdirSync('shots', { recursive: true });
  execFileSync(path.resolve(setup), ['/S']);
  await sleep(3000); kill(); await sleep(2000);
  const before = ver(); console.log('설치된 버전', before);
  let b = await open(), p = await page(b, 'github.io/yoram', 30);
  const mark = 'keep-' + Date.now();
  console.log('요람 화면에 값 저장', await frameId(p, mark));
  await p.screenshot({ path: 'shots/1-main.png' });
  const u = await page(b, 'update.html', 60); await sleep(1000);
  await u.screenshot({ path: 'shots/2-update.png' });
  await u.click('#go');
  const want = latest.replace(/^v/, '');
  let ok = false;
  for (let i = 0; i < 180 && !ok; i++) { await sleep(1000); ok = ver().startsWith(want) && running(); }
  console.log('업데이트 뒤 버전', ver(), '저절로 다시 열림', running());
  if (!ok) throw new Error('업데이트가 끝나지 않음');
  await sleep(5000); kill(); await sleep(3000);
  b = await open(); p = await page(b, 'github.io/yoram', 30);
  const kept = await frameId(p, null);
  await p.screenshot({ path: 'shots/3-after.png' });
  await sleep(8000); desk('after');
  console.log('저장값 유지', kept === mark, kept);
  if (kept !== mark) throw new Error('저장값이 사라짐');
  kill(); await sleep(3000);
  if (process.argv[4]) { spawn(path.resolve(process.argv[4]), [], { detached: true, stdio: 'ignore' }).unref(); await sleep(12000); desk('wizard'); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
