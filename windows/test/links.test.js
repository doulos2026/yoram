const test = require('node:test'), assert = require('node:assert');
const { classifyLink } = require('../links');
const H = 'https://doulos2026.github.io/yoram/';
test('링크 구분', () => {
  assert.equal(classifyLink(H + 'index.html', H), 'inside');
  assert.equal(classifyLink('https://doulos2026.github.io/yoram-x/', H), 'outside');
  assert.equal(classifyLink('tel:01000000000', H), 'outside');
  assert.equal(classifyLink('sms:01000000000', H), 'outside');
  assert.equal(classifyLink('file:///C:/a.exe', H), 'block');
  assert.equal(classifyLink('ms-settings:x', H), 'block');
  assert.equal(classifyLink('x', H), 'block');
});
