const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('successful login uses a versioned opening route so an old cached HTML cannot hide the star', () => {
  let submit; const timers = [], location = {};
  const query = { on(name, fn) { submit = fn; }, fadeOut() {}, addClass() {} };
  const document = { documentElement: {}, getElementById: id => ({ value: id === 'pwd' ? '1106' : '李婷' }) };
  const window = { document, innerHeight: 800 }; window.top = window;
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/jquery-1.8.4.min.js'), 'utf8'), { window, document, location, $: () => query, setTimeout: fn => timers.push(fn) });
  submit({ preventDefault() {} }); timers.forEach(fn => fn());
  const route = new URL(location.href, 'https://cake.test/html/login.html');
  assert.equal(route.pathname, '/html/index1.html');
  assert.ok(route.searchParams.get('v'));
});
