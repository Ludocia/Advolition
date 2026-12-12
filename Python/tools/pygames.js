// Plays the same games with a JavaScript lesson and its Python port in seat 0 (vs Gatherer, Prospector, Bounty Hunter)
// and compares the scores. Usage: node pygames.js lesson0-first-steps:lesson0-first-steps.py [more pairs] [--seeds 300,301] [--capture]
// Needs Pyodide here: npm install (see package.json). Run it from any directory.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..'), pyDir = path.join(__dirname, 'node_modules/pyodide');
const args = process.argv.slice(2); const si = args.indexOf('--seeds');
const seeds = si >= 0 ? args[si + 1].split(',').map(Number) : [300, 301, 302, 303];
const pairs = args.filter((a, i) => a.includes(":") && (si < 0 || i !== si + 1)).map(a => a.split(':'));
const types = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.zip': 'application/zip', '.json': 'application/json', '.html': 'text/html' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = u === '/pyworker.js' ? path.join(__dirname, 'pyworker.js') : u.startsWith('/py/') ? path.join(pyDir, u.slice(4)) : path.join(root, u);
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
}).listen(0, async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html`); await page.waitForTimeout(800);
  await page.evaluate((lib) => {
    window.PYLIB = lib;
    window.PyBot = class {
      static load(code, seed) {
        return new Promise((resolve, reject) => {
          const w = new Worker('/pyworker.js'); const bot = new PyBot(w);
          const t = setTimeout(() => reject(new Error('Python took over 30 s to load')), 30000);
          w.onmessage = (e) => { if (e.data.type === 'loaded') { clearTimeout(t); w.onmessage = (ev) => bot.reply(ev.data); e.data.error ? reject(new Error(e.data.error)) : resolve(bot); } };
          w.postMessage({ type: 'load', code, seed, lib: PYLIB, workerSource: SandboxedBot.workerSource() });
        });
      }
      constructor(w) { this.worker = w; this.pending = new Map(); this.next = 0; this.isStopped = false; this.ms = 0; this.calls = 0; this.slowest = 0; this.errors = []; }
      reply(m) { const r = this.pending.get(m.id); if (r) { this.pending.delete(m.id); r(m); } }
      decide(myData) {
        if (this.isStopped) return Promise.resolve({});
        const id = this.next++, t0 = performance.now();
        return new Promise((resolve) => {
          const timer = setTimeout(() => { this.pending.delete(id); this.stop(); resolve({ error: 'Program stopped: took longer than 1000 ms' }); }, 1000);
          this.pending.set(id, (m) => {
            clearTimeout(timer); const dt = performance.now() - t0; this.ms += dt; this.calls++; this.slowest = Math.max(this.slowest, dt);
            if (m.error !== undefined) { this.errors.push(m.error); resolve({ error: m.error }); } else resolve({ action: m.action, shown: m.shown });
          });
          this.worker.postMessage({ type: 'run', id, myData });
        });
      }
      stop() { if (this.isStopped) return; this.isStopped = true; this.worker.terminate(); this.pending.forEach(r => r({})); }
    };
  }, fs.readFileSync(root + '/Python/advolition.py', 'utf8'));
  fs.writeFileSync(path.join(__dirname, 'worker.js'), await page.evaluate(() => SandboxedBot.workerSource()));
  if (args.includes('--capture')) {
    // Saves every 40th turn of tutorial lesson 6's game data (seed 301), for libtest.js.
    const code = fs.readFileSync(root + '/Samples/tutorial/lesson6-strategist.js', 'utf8');
    const snaps = await page.evaluate(async ({ code, others }) => {
      const snaps = [], bots = [], orig = SandboxedBot.prototype.decide; let n = 0;
      SandboxedBot.prototype.decide = function (d) { if (bots.indexOf(this) === 0 && n++ % 40 === 0) snaps.push(JSON.stringify(d)); return orig.call(this, d); };
      rng.setSeed(301); const game = new Game(new GaiaData(), 10000); const all = [code, ...others];
      for (let i = 0; i < 4; i++) { const b = await SandboxedBot.load(all[i], 3010 + i); bots.push(b); game.addRobot(b, 'R' + i, true); }
      while (game.gameTime > 0) await game.run(false);
      game.stop(); SandboxedBot.prototype.decide = orig; return '[' + snaps.join(',') + ']';
    }, { code, others: ['gatherer', 'prospector', 'bounty-hunter'].map(n => fs.readFileSync(root + '/Samples/' + n + '.js', 'utf8')) });
    fs.writeFileSync(path.join(__dirname, 'snaps.json'), snaps);
    console.log('wrote worker.js and snaps.json');
  }
  const others = ['gatherer', 'prospector', 'bounty-hunter'].map(n => fs.readFileSync(root + '/Samples/' + n + '.js', 'utf8'));
  for (const [jsName, pyName] of pairs) {
    const jsCode = fs.readFileSync(`${root}/Samples/tutorial/${jsName}.js`, 'utf8');
    const pyCode = fs.readFileSync(`${root}/Samples/tutorial/${pyName}`, 'utf8');
    for (const seed of seeds) {
      const play = (lang, code) => page.evaluate(async ({ lang, code, others, seed }) => {
        rng.setSeed(seed);
        const game = new Game(new GaiaData(), 10000);
        const t0 = performance.now();
        const bot = lang === 'py' ? await PyBot.load(code, seed) : await SandboxedBot.load(code, seed * 10);
        const load = performance.now() - t0;
        game.addRobot(bot, 'R0', true);
        for (let i = 1; i < 4; i++) game.addRobot(await SandboxedBot.load(others[i - 1], seed * 10 + i), 'R' + i, true);
        const t1 = performance.now();
        while (game.gameTime > 0) await game.run(false);
        const ms = performance.now() - t1;
        game.stop();
        return { score: game.arena.getScore(0), load: Math.round(load), game: Math.round(ms), perCall: bot.calls ? +(bot.ms / bot.calls).toFixed(2) : null, slowest: bot.slowest ? Math.round(bot.slowest) : null, errors: bot.errors ? bot.errors.length : 0, firstError: bot.errors ? bot.errors[0] : undefined, stopped: bot.isStopped };
      }, { lang, code, others, seed });
      try {
        const a = await play('js', jsCode), b = await play('py', pyCode);
        console.log(`${jsName} seed ${seed}: JS ${a.score} | Python ${b.score} ${a.score === b.score ? 'SAME' : 'DIFFERENT'} | battle JS ${a.game} ms, Python ${b.game} ms (+${b.load} ms load) | Python per decision ${b.perCall} ms, slowest ${b.slowest} ms | errors ${b.errors}${b.firstError ? ' first: ' + b.firstError : ''}`);
      } catch (e) { console.log(`${jsName} seed ${seed}: FAILED ${String(e.message).slice(0, 400)}`); }
    }
  }
  await browser.close(); server.close();
});
