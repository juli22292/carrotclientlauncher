#!/usr/bin/env node
// Builds the source tree of the phone app in android/work: fetches the pinned upstream
// commit, applies patches/, copies overlay/ and adds the CarrotClient mod.
//
//   node android/prepare.cjs            uses client-mod/dist (build it with "gradlew launcherBundle")
//   node android/prepare.cjs --no-mod   app without the bundled mod
'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const here = __dirname;
const work = path.join(here, 'work');
const main = path.join(work, 'app_pojavlauncher', 'src', 'main');
const upstream = JSON.parse(fs.readFileSync(path.join(here, 'upstream.json'), 'utf8'));

function git(...args) {
  const result = spawnSync('git', args, { cwd: work, stdio: 'inherit', env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' } });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} ist fehlgeschlagen.`);
}

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
}

/** Replaces the upstream name in visible texts. Licences and credits stay untouched. */
function brandText(text) {
  return text.replace(/(<string name="([^"]+)"[^>]*>)([\s\S]*?)(<\/string>)/g, (all, open, name, value, close) => {
    if (name === 'app_name' || name === 'app_short_name') return ''; // set in build.gradle
    if (name.startsWith('carrot_') || /https?:/.test(value)) return all;
    return open + value.replace(/\b(Amethyst|PojavLauncher|Pojav)\b/g, 'CarrotClient') + close;
  });
}

/** Adds touch buttons for the keys of the CarrotClient mod, Right Shift (menu) and C (zoom), and tidies up the others. */
function addControls(layout) {
  const template = layout.mControlDataList.find(control => control.name === 'Inventory');
  if (!template) throw new Error('Die Standard-Steuerung hat sich geändert.');
  [['Carrot', 344, 453.6], ['Zoom', 67, 523.2]].forEach(([name, key, offset], index) => {
    layout.mControlDataList.push({
      ...template, name, width: 69.6, keycodes: [key, 0, 0, 0],
      dynamicX: '1.0 * ${screen_width} - (px(' + offset + ') / 100.0 * ${preferred_scale}) - (${margin} * ' + (index + 4) + ')'
    });
  });
  // Mouse and modifier buttons for menus stand in one column at the right edge. The upstream ones cover
  // the middle right of the screen, where they took the taps meant for the cards of the mod menu.
  ['Left\nClick', 'Right\nClick', 'Middle\nClick', 'Shift', 'CTRL'].forEach((name, index) => {
    const button = layout.mControlDataList.find(control => control.name === name && control.displayInMenu);
    if (!button) throw new Error(`Der Knopf ${name} fehlt in der Standard-Steuerung.`);
    const place = {
      name: name === 'Middle\nClick' ? 'Mid\nClick' : name, displayInGame: false, displayInMenu: true, width: 52, height: 52,
      dynamicX: '1 * ${screen_width} - ${width} - ${margin}',
      dynamicY: `1 * \${screen_height} - (\${height} + \${margin}) * ${index + 1}`
    };
    if (button.displayInGame) {
      button.displayInMenu = false;
      layout.mControlDataList.push({ ...button, keycodes: [...button.keycodes], ...place });
    } else Object.assign(button, place);
  });
  // Buttons that do nothing while playing or in menus are hidden there.
  for (const button of layout.mDrawerDataList.flatMap(drawer => drawer.buttonProperties)) {
    if (button.name === 'Mouse\nToggle') button.displayInGame = false;
    if (['Third\nPerson', 'Debug\nMenu', 'Chat', 'HUD\nToggle', 'Player\nList'].includes(button.name)) button.displayInMenu = false;
  }
  return layout;
}

function addMod() {
  const dist = path.join(here, '..', 'client-mod', 'dist');
  const infoFile = path.join(dist, 'mod-info.json');
  if (!fs.existsSync(infoFile)) throw new Error('client-mod/dist fehlt. Erst die Mod bauen oder --no-mod verwenden.');
  const target = path.join(main, 'assets', 'carrotclient');
  fs.mkdirSync(target, { recursive: true });
  const info = JSON.parse(fs.readFileSync(infoFile, 'utf8'));
  for (const build of info.builds) {
    if (path.basename(build.file) !== build.file) throw new Error(`Ungültiger Dateiname ${build.file}`);
    fs.copyFileSync(path.join(dist, build.file), path.join(target, build.file));
  }
  fs.copyFileSync(infoFile, path.join(target, 'mod-info.json'));
  console.log(`CarrotClient-Mod ${info.version} für ${info.builds.map(build => build.minecraft).join(', ')}`);
}

function run() {
  if (!fs.existsSync(path.join(work, '.git'))) {
    fs.mkdirSync(work, { recursive: true });
    git('init', '-q');
    git('remote', 'add', 'origin', upstream.repository);
  }
  git('fetch', '-q', '--depth', '1', 'origin', upstream.commit);
  // android/work is generated: every run starts again from the pinned commit.
  git('checkout', '-q', '-f', '--detach', upstream.commit);
  git('clean', '-fdq', '-e', 'local.properties');
  git('submodule', 'update', '-q', '--init', '--depth', '1', '--', ...upstream.submodules);

  for (const patch of fs.readdirSync(path.join(here, 'patches')).filter(name => name.endsWith('.patch')).sort()) {
    git('apply', '--whitespace=nowarn', path.join(here, 'patches', patch));
  }
  for (const file of upstream.remove) fs.rmSync(path.join(work, file));
  for (const file of files(path.join(main, 'res')).filter(name => /mipmap-[a-z]+dpi[\\/]ic_launcher_(back|fore)ground/.test(name))) fs.rmSync(file);
  fs.cpSync(path.join(here, 'overlay'), work, { recursive: true });

  for (const file of files(path.join(main, 'res')).filter(name => /values[^\\/]*[\\/]strings\.xml$/.test(name))) {
    fs.writeFileSync(file, brandText(fs.readFileSync(file, 'utf8')));
  }
  const controls = path.join(main, 'assets', 'default.json');
  fs.writeFileSync(controls, JSON.stringify(addControls(JSON.parse(fs.readFileSync(controls, 'utf8')))));
  fs.copyFileSync(path.join(here, 'version.properties'), path.join(work, 'app_pojavlauncher', 'carrot-version.properties'));
  const languages = fs.readdirSync(path.join(main, 'res')).filter(name => name.startsWith('values-') && fs.existsSync(path.join(main, 'res', name, 'strings.xml')));
  fs.writeFileSync(path.join(main, 'assets', 'language_list.txt'), languages.join('\n') + '\n');
  if (!process.argv.includes('--no-mod')) addMod();
  console.log(`Fertig: ${work}`);
}

module.exports = { brandText, addControls };
if (require.main === module) {
  try { run(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
