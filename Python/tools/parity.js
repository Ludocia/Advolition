// node parity.js robot.js robot.py [games]: plays the same maps and seats with a JavaScript robot and its Python port (against Gatherer, Prospector and Bounty Hunter) and checks that every game plays out the same, move for move. Also reports turn times.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').resolve(__dirname, '../..');
const [jsFile, pyFile, gamesArg] = process.argv.slice(2); const bots = [jsFile, pyFile]; const G = Number(gamesArg || 8);
const server = http.createServer((req, res) => { const p = path.join(root, decodeURIComponent(req.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : p.endsWith('.wasm') ? 'application/wasm' : p.endsWith('.json') ? 'application/json' : 'text/html' }); res.end(d); }); }).listen(0, async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  await page.goto(`http://localhost:${server.address().port}/index.html`);
  const others = ['gatherer', 'prospector', 'bounty-hunter'].map(n => fs.readFileSync(root + '/Samples/' + n + '.js', 'utf8'));
  const res = [];
  for (const bot of bots) {
    const code = fs.readFileSync(bot, 'utf8'); const games = [];
    for (let k = 0; k < G; k++) {
      const seed = 300 + (k % 8), seat = Math.floor(k / 2) % 4;
      games.push(await page.evaluate(async ({ code, others, seed, seat }) => {
        rng.setSeed(seed);
        const game = new Game(new GaiaData(), 10000);
        const all = [code, ...others]; const order = [...all.slice(4 - seat), ...all.slice(0, 4 - seat)];
        let mine = null;
        for (let i = 0; i < 4; i++) { const b = await SandboxedBot.load(order[i], seed * 10 + i); if (i === seat) mine = b; game.addRobot(b, 'R' + i, true); }
        const orig = mine.decide.bind(mine); let n = 0, tot = 0, max = 0;
        mine.decide = async (...a) => { const t = performance.now(); const r = await orig(...a); const d = performance.now() - t; n++; tot += d; if (d > max) max = d; return r; };
        while (game.gameTime > 0) await game.run(false);
        game.stop();
        return { avg: tot / n, max, score: game.arena.getScore(seat), log: game.fullLogs[seat].map(l => `${l.start} ${l.entry} x${l.count}`) };
      }, { code, others, seed, seat }));
    }
    res.push(games);
  }
  let same = 0;
  for (let k = 0; k < G; k++) {
    const a = res[0][k], b = res[1][k];
    const n = a.log.findIndex((l, i) => l !== b.log[i]);
    if (a.score === b.score && n < 0 && a.log.length === b.log.length) { same++; continue; }
    console.log(`game ${k} (seed ${300 + (k % 8)}, seat ${Math.floor(k / 2) % 4}): JS ${a.score}, PY ${b.score}; logs differ at entry ${n}`);
    console.log('  JS:', a.log.slice(Math.max(0, n - 2), n + 3).join(' | '));
    console.log('  PY:', b.log.slice(Math.max(0, n - 2), n + 3).join(' | '));
  }
  for (const [i, r] of res.entries()) console.log(`${i ? 'PY' : 'JS'} turn time: mean ${(r.reduce((s, g) => s + g.avg, 0) / G).toFixed(2)} ms, max ${Math.max(...r.map(g => g.max)).toFixed(0)} ms`);
  console.log(`${same} of ${G} games identical. JS mean ${Math.round(res[0].reduce((s, g) => s + g.score, 0) / G)}, PY mean ${Math.round(res[1].reduce((s, g) => s + g.score, 0) / G)}`);
  await browser.close(); server.close();
});
