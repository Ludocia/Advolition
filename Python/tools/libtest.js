// Calls every library function on captured game data. Needs worker.js and
// snaps.json, which pygames.js --capture writes.
const fs = require('fs'), vm = require('vm'), path = require('path');
process.chdir(__dirname);
globalThis.self = globalThis; globalThis.postMessage = () => {};
vm.runInThisContext(fs.readFileSync('worker.js', 'utf8') + '\n;Object.assign(globalThis, { Vector, Program, Scan, Move, Attack, Take, Drop, Equip, Unequip, Say });');
const snaps = JSON.parse(fs.readFileSync('snaps.json', 'utf8'));
(async () => { try {
  const { loadPyodide } = require('pyodide'); const py = await loadPyodide();
  py.FS.writeFile('/home/pyodide/advolition.py', fs.readFileSync(path.join(__dirname, '../advolition.py'), 'utf8'));
  for (const k of [12, snaps.length - 1]) {
    globalThis.SNAP = snaps[k];
    console.log(`--- snapshot ${k}, gameTime ${snaps[k].gameTime}`);
    console.log(py.runPython(fs.readFileSync('libtest.py', 'utf8'), { globals: py.globals.get('dict')() }));
  }
} catch (e) { console.log('ERR', String(e.message).slice(-1500)); } })();
