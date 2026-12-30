const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { brandText, addControls } = require('../android/prepare.cjs');
const { MICROSOFT_CLIENT_ID } = require('../electron/core/config.cjs');

const android = path.join(__dirname, '..', 'android');
const read = (...parts) => fs.readFileSync(path.join(android, ...parts), 'utf8');

test('brandText renames visible texts but keeps links and credits', () => {
  const xml = '<string name="error">Amethyst crashed</string>\n<string name="app_name" translatable="false">Amethyst</string>\n' +
    '<string name="link">https://example.org/Amethyst</string>\n<string name="carrot_about_text">Based on Amethyst</string>';
  const result = brandText(xml);
  assert.match(result, /CarrotClient crashed/);
  assert.doesNotMatch(result, /name="app_name"/);
  assert.match(result, /example\.org\/Amethyst/);
  assert.match(result, /Based on Amethyst/);
});

const button = (name, key, displayInGame, displayInMenu) => ({ name, keycodes: [key, 0, 0, 0], displayInGame, displayInMenu, width: 69.6, height: 69.6, dynamicX: '0', dynamicY: '0' });
const layout = () => ({
  mControlDataList: [
    button('Inventory', 69, true, false), button('Right\nClick', -4, true, true), button('Left\nClick', -3, true, true),
    button('Middle\nClick', -6, true, true), button('CTRL', 341, false, true), button('Shift', 340, false, true)
  ],
  mDrawerDataList: [{ buttonProperties: [button('Mouse\nToggle', -5, true, true), button('Chat', 84, true, true), button('Keyboard', -1, true, true)] }]
});

test('addControls adds the CarrotClient keys and keeps the existing buttons', () => {
  const { mControlDataList: list } = addControls(layout());
  const keys = list.filter(c => c.displayInGame).map(c => [c.name, c.keycodes[0]]);
  assert.deepEqual(keys, [['Inventory', 69], ['Right\nClick', -4], ['Left\nClick', -3], ['Middle\nClick', -6], ['Carrot', 344], ['Zoom', 67]]);
  assert.throws(() => addControls({ mControlDataList: [], mDrawerDataList: [] }));
});

test('menu buttons stand in a column at the right edge and exist only once', () => {
  const menu = addControls(layout()).mControlDataList.filter(c => c.displayInMenu);
  assert.deepEqual(menu.map(c => c.name).sort(), ['CTRL', 'Left\nClick', 'Mid\nClick', 'Right\nClick', 'Shift']);
  assert.equal(new Set(menu.map(c => c.dynamicY)).size, 5);
  for (const c of menu) {
    assert.equal(c.displayInGame, false);
    assert.equal(c.dynamicX, '1 * ${screen_width} - ${width} - ${margin}');
  }
});

test('buttons without effect are hidden while playing or in menus', () => {
  const [mouse, chat, keyboard] = addControls(layout()).mDrawerDataList[0].buttonProperties;
  assert.deepEqual([mouse, chat, keyboard].map(b => [b.displayInGame, b.displayInMenu]), [[false, true], [true, false], [true, true]]);
});

test('the phone app signs in with the same Microsoft app as the Windows launcher', () => {
  const source = read('overlay', 'app_pojavlauncher', 'src', 'main', 'java', 'de', 'carrotclient', 'mobile', 'CarrotAccount.java');
  assert.ok(source.includes(`"${MICROSOFT_CLIENT_ID}"`));
});

test('German and English texts have the same keys', () => {
  const keys = file => [...read('overlay', 'app_pojavlauncher', 'src', 'main', 'res', file, 'carrot_strings.xml').matchAll(/name="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(keys('values-de'), keys('values'));
});

test('upstream is pinned to a full commit', () => {
  assert.match(JSON.parse(read('upstream.json')).commit, /^[0-9a-f]{40}$/);
});
