const $ = id => document.getElementById(id);
const say = {
  ask: m => ['새 버전이 있습니다', `누르시면 새 버전(${m.version})으로 바꾼 뒤 저절로 다시 열립니다.`],
  down: m => ['업데이트를 받고 있습니다', `잠시만 기다려 주세요. ${m.percent}%`],
  install: () => ['설치하고 있습니다', '잠시 닫혔다가 저절로 다시 열립니다.'],
  fail: () => ['업데이트하지 못했습니다', '인터넷 연결을 확인하고 다시 눌러 주세요.'],
  latest: m => ['최신 버전입니다', `지금 버전은 ${m.version}입니다.`],
  nocheck: () => ['확인하지 못했습니다', '인터넷 연결을 확인해 주세요.']
};
window.update.on(m => {
  [$('t').textContent, $('d').textContent] = say[m.state](m);
  const busy = m.state === 'down' || m.state === 'install', ask = m.state === 'ask' || m.state === 'fail';
  $('bar').hidden = !busy; $('fill').style.width = (m.state === 'install' ? 100 : m.percent || 0) + '%';
  $('go').hidden = !ask; $('go').textContent = m.state === 'fail' ? '다시 하기' : '업데이트';
  $('later').hidden = busy; $('later').textContent = ask ? '나중에' : '닫기';
  document.body.dataset.state = m.state;
});
$('go').onclick = () => window.update.go();
$('later').onclick = () => window.update.later();
