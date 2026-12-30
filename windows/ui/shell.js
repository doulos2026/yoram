const $ = id => document.getElementById(id);
document.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => window.app.do(b.dataset.a); });
document.querySelectorAll('[data-m]').forEach(b => {
  b.onclick = () => { const r = b.getBoundingClientRect(); window.app.do('menu:' + b.dataset.m, r.left, r.bottom + 4); };
});
window.app.on(s => {
  $('menus').hidden = !s.admin; $('back').disabled = !s.back; $('ver').textContent = '버전 ' + s.version;
});
function net() { $('st').classList.toggle('off', !navigator.onLine); $('net').textContent = navigator.onLine ? '인터넷 연결됨' : '인터넷 연결 끊김'; }
addEventListener('online', net); addEventListener('offline', net); net();
