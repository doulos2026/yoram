const $ = id => document.getElementById(id);
document.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => window.app.do(b.dataset.a); });
document.querySelectorAll('[data-m]').forEach(b => {
  b.onclick = () => { const r = b.getBoundingClientRect(); window.app.do('menu:' + b.dataset.m, r.left, r.bottom + 2); };
});
window.app.on(s => {
  $('menus').hidden = !s.admin; $('back').disabled = !s.back; $('ver').textContent = '버전 ' + s.version;
  if (s.hint) $('q').placeholder = s.hint;
  if (!typing) $('q').value = s.query;
});
function net() { $('st').classList.toggle('off', !navigator.onLine); $('net').textContent = navigator.onLine ? '인터넷 연결됨' : '인터넷 연결 끊김'; }
addEventListener('online', net); addEventListener('offline', net); net();

// 치는 동안에는 요람 쪽 값으로 덮어쓰지 않음
let typing = false, timer = null;
$('q').oninput = () => {
  typing = true; clearTimeout(timer); timer = setTimeout(() => { typing = false; }, 1500);
  window.app.do('find', $('q').value);
};
window.app.onSearch(() => { $('q').focus(); $('q').select(); });
