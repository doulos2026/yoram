// 요람 안에서 누른 링크를 어디서 열지 정합니다.
function classifyLink(url, home) {
  let u;
  try { u = new URL(url); } catch { return 'block'; }
  if (u.href.startsWith(home)) return 'inside';
  return ['tel:', 'sms:', 'mailto:', 'https:', 'http:'].includes(u.protocol) ? 'outside' : 'block';
}
module.exports = { classifyLink };
