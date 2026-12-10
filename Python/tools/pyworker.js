// A robot worker that runs a Python program with Pyodide and the advolition library.
importScripts('/py/pyodide.js');
let py = null, turn = null, run = null;
async function handler(event) {
  const m = event.data;
  if (m.type === 'load') {
    let error = null;
    try {
      py = await loadPyodide({ indexURL: '/py/', env: { PYTHONHASHSEED: '0' } });
      (0, eval)(m.workerSource + '\n;Object.assign(self, { Vector, Program, Scan, Move, Attack, Take, Drop, Equip, Unequip, Say });');
      self.onmessage = handler;   // the game's worker code sets its own
      py.FS.writeFile('/home/pyodide/advolition.py', m.lib);
      py.runPython(`import random; random.seed(${m.seed})`);
      turn = py.runPython(`
import js, advolition
from pyodide.ffi import JsProxy, to_js
def _turn(run, data):
    action = run(advolition._wrap(data))
    if action is not None and not isinstance(action, JsProxy):
        raise TypeError(f"run returned {action!r}, which isn't an action: return Scan(), Move(step) and so on")
    shown = advolition._shown
    return to_js([action, to_js(shown, dict_converter=js.Object.fromEntries) if shown is not None else None])
_turn`);
      const ns = py.globals.get('dict')();
      py.runPython(m.code, { globals: ns, filename: 'robot.py' });
      run = ns.get('run');
      if (!run) error = 'its program has no run(my) function';
    } catch (e) { error = describe(e); }
    self.postMessage({ type: 'loaded', error });
  } else if (m.type === 'run') {
    try {
      const [action, shown] = turn(run, m.myData);
      self.postMessage({ type: 'decision', id: m.id, action: action ?? undefined, shown: shown ?? null });
    } catch (e) { self.postMessage({ type: 'decision', id: m.id, error: describe(e) }); }
  }
}
function describe(e) {
  const text = String(e && e.message || e);
  const lines = [...text.matchAll(/File "robot\.py", line (\d+)/g)];
  const last = text.trim().split('\n').pop();
  return (lines.length ? `line ${lines[lines.length - 1][1]}: ` : '') + last;
}
self.onmessage = handler;
