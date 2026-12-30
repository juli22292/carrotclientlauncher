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

test('addControls adds the CarrotClient keys and keeps the existing buttons', () => {
  const inventory = { name: 'Inventory', keycodes: [69, 0, 0, 0], width: 100, height: 40, dynamicY: '0' };
  const { mControlDataList: list } = addControls({ mControlDataList: [inventory] });
  assert.deepEqual(list.map(c => [c.name, c.keycodes[0]]), [['Inventory', 69], ['Carrot', 344], ['Zoom', 67]]);
  assert.deepEqual(inventory.keycodes, [69, 0, 0, 0]);
  assert.throws(() => addControls({ mControlDataList: [] }));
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
