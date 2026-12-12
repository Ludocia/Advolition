"use strict";
/**
 * The class tournament: load many robots (card images or scripts) at once,
 * then play them against each other in groups, round after round, on the
 * same maps every time, and rank them. Results can be saved as a CSV file
 * for a spreadsheet. Everything runs in this browser; nothing is uploaded.
 */
var Tournament;
(function (Tournament) {
    const entries = [];
    let running = 0; // the run in progress (0: none); a new number stops the old one
    let standings = [];
    let played = [];
    const el = (id) => document.getElementById(id);
    const escapeText = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const mean = (v) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
    const spread = (v) => {
        if (v.length < 2)
            return 0;
        const m = mean(v);
        return Math.sqrt(v.reduce((s, x) => s + (x - m) * (x - m), 0) / (v.length - 1) / v.length);
    };
    // A small seeded random generator for the groups, so the same robots in
    // the same order always meet in the same groups.
    function seeded(seed) {
        let state = seed >>> 0;
        return () => {
            state = (state + 0x6D2B79F5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    // A name no other robot in the list has ("Ada", "Ada 2", ...).
    function uniqueName(name) {
        let n = 1, candidate = name;
        while (entries.some(e => e.name === candidate))
            candidate = `${name} ${++n}`;
        return candidate;
    }
    async function add(file, code) {
        let problem = '';
        if (SandboxedBot.isPython(code)) {
            // Python is only checked by loading it (which starts Python: a
            // few seconds the first time).
            setStatus(`Checking ${file} (Python)…`);
            try {
                (await SandboxedBot.load(code)).stop();
            }
            catch (e) {
                problem = (e instanceof Error ? e.message : String(e)).replace(/^its program has an error on line (\d+):\s*/, 'line $1: ').replace(/^its program /, 'it ');
            }
        }
        else {
            const syntax = await SandboxedBot.findSyntaxError(code);
            if (syntax)
                problem = `line ${syntax.line}: ${syntax.message}`;
        }
        entries.push({ name: uniqueName(Cards.describe(code).name), file, code, problem });
    }
    let checking = 0; // files still being read and checked: Start waits for them
    async function addFiles(files) {
        const list = Array.from(files);
        checking++;
        updateButtons();
        setStatus(`Reading ${list.length} ${list.length === 1 ? 'file' : 'files'}…`);
        const unread = [];
        for (const [k, file] of list.entries()) {
            if (list.length > 1)
                setStatus(`Checking file ${k + 1} of ${list.length}: ${file.name}… (Start waits until every file is checked.)`);
            try {
                if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
                    const result = await Cards.read(await createImageBitmap(file));
                    if (result.ok)
                        await add(file.name, result.code);
                    else
                        unread.push(`${file.name} (${result.reason})`);
                }
                else {
                    const text = await file.text();
                    if (Workshop.looksLikeRobot(text))
                        await add(file.name, text);
                    else
                        unread.push(`${file.name} (not a robot script)`);
                }
            }
            catch (e) {
                unread.push(`${file.name} (couldn't be read)`);
            }
            showEntries(); // each robot appears as soon as it's checked
        }
        checking--;
        setStatus(unread.length ? `Couldn't load: ${unread.join('; ')}.` : `${entries.length} ${entries.length === 1 ? 'robot' : 'robots'} loaded.`, unread.length ? 'error' : '');
        showEntries();
    }
    async function addSamples() {
        checking++;
        updateButtons();
        try {
            await addSampleFiles();
        }
        finally {
            checking--;
            showEntries();
        }
    }
    async function addSampleFiles() {
        for (const file of ['gatherer.js', 'sentinel.js', 'prospector.js', 'pirate.js', 'bounty-hunter.js', 'bulwark.js', 'sprinter.js']) {
            try {
                const response = await fetch(`Samples/${file}`);
                if (!response.ok)
                    throw new Error(response.statusText);
                await add(file, await response.text());
            }
            catch (e) {
                setStatus('The sample robots couldn\'t be loaded here. They load on the live site.', 'error');
                break;
            }
        }
        showEntries();
    }
    function setStatus(text, kind = '') {
        const s = el('tournament-status');
        s.textContent = text;
        s.className = 'message' + (kind ? ' ' + kind : '');
    }
    function showEntries() {
        const list = el('tournament-robots');
        if (!entries.length) {
            list.innerHTML = '<p class="hint">No robots yet.</p>';
            updateButtons();
            return;
        }
        list.innerHTML = `<table><thead><tr><th>#</th><th>Robot</th><th>File</th><th></th><th></th></tr></thead><tbody>${entries.map((e, i) => `<tr><td>${i + 1}</td><td>${escapeText(e.name)}</td><td>${escapeText(e.file)}</td>` +
            `<td class="${e.problem ? 'error' : 'hint'}">${e.problem ? `Can't battle: ${escapeText(e.problem)}` : 'Ready'}</td>` +
            `<td><button data-remove="${i}" aria-label="Remove ${escapeText(e.name)}">Remove</button></td></tr>`).join('')}</tbody></table>`;
        list.querySelectorAll('button[data-remove]').forEach(b => b.onclick = () => {
            entries.splice(Number(b.dataset.remove), 1);
            showEntries();
        });
        updateButtons();
    }
    function updateButtons() {
        const ready = entries.filter(e => !e.problem).length;
        const start = el('tournament-start');
        start.disabled = running > 0 || ready < 2 || checking > 0;
        start.textContent = checking > 0 ? 'Checking robots…' : ready >= 2 ? `Start tournament with ${ready} robots` : 'Start tournament';
        el('tournament-stop').disabled = running === 0;
        el('tournament-clear').disabled = running > 0 || !entries.length;
        const size = Number(el('tournament-size').value), games = Number(el('tournament-games').value);
        const total = Math.ceil(ready / size) * games;
        // About 3 s a battle; a battle with a Python robot in it takes about
        // 12 s (Python runs slower, and starts up for each battle).
        const python = entries.filter(e => !e.problem && SandboxedBot.isPython(e.code)).length / Math.max(1, ready);
        const seconds = total * (3 + 9 * (1 - Math.pow(1 - python, Math.min(size, ready))));
        const minutes = Math.max(1, Math.round(seconds / 60));
        el('tournament-plan').textContent = ready >= 2 ? `${total} battles in all, about ${minutes} ${minutes > 1 ? 'minutes' : 'minute'}` +
            ` (more on a slow computer${python > 0 ? '; Python robots make battles slower' : ''}, and robots with errors on every turn slow their battles down too).` : '';
    }
    // Splits the robots into groups of up to `size`, as even as possible, with no group of one.
    function groups(ids, size) {
        const count = Math.max(1, Math.ceil(ids.length / size));
        const out = Array.from({ length: count }, () => []);
        ids.forEach((id, k) => out[k % count].push(id));
        const lone = out.findIndex(g => g.length === 1);
        if (lone >= 0 && out.length > 1) {
            const [id] = out.splice(lone, 1)[0];
            out[0].push(id);
        }
        return out;
    }
    async function start() {
        const ready = entries.filter(e => !e.problem);
        if (ready.length < 2)
            return;
        const size = Number(el('tournament-size').value);
        const rounds = Number(el('tournament-games').value);
        stopGame();
        const run = running = Date.now();
        updateButtons();
        await Workshop.trialsDone(); // a workshop trial shares the random numbers
        standings = ready.map(entry => ({ entry, scores: [], wins: 0, places: [], kills: 0, deaths: 0, errors: 0 }));
        played = [];
        const total = rounds * groups(ready.map((_, i) => i), size).length;
        let battle = 0;
        for (let round = 1; round <= rounds; round++) {
            // Shuffle the robots for this round (seeded, so it's the same every time).
            const random = seeded(9000 + round);
            const ids = ready.map((_, i) => i);
            for (let k = ids.length - 1; k > 0; k--) {
                const j = Math.floor(random() * (k + 1));
                [ids[k], ids[j]] = [ids[j], ids[k]];
            }
            const roundGroups = groups(ids, size);
            for (let g = 0; g < roundGroups.length; g++) {
                const group = roundGroups[g];
                battle++;
                setStatus(`Battle ${battle} of ${total} (round ${round} of ${rounds}): ${group.map(i => ready[i].name).join(', ')}…`);
                const seed = 5000 + round * 100 + g;
                rng.setSeed(seed);
                const game = new Game(new GaiaData(), 10000);
                // A robot that can't load (rare: problems are found when robots
                // are added) sits this battle out; the others still play.
                const playing = [];
                for (const i of group) {
                    const seed = rng.getUniformInt(0, 2147483647);
                    try {
                        game.addRobot(await SandboxedBot.load(ready[i].code, seed), ready[i].name, true);
                        playing.push(i);
                    }
                    catch (e) {
                        ready[i].problem = e instanceof Error ? e.message : String(e);
                    }
                }
                if (playing.length < 2) {
                    game.stop();
                    continue;
                }
                group.splice(0, group.length, ...playing);
                let ticks = 0;
                while (game.gameTime > 0) {
                    await game.run(false);
                    if (++ticks % 250 === 0)
                        await new Promise(r => setTimeout(r, 0));
                    if (running !== run) {
                        game.stop();
                        return;
                    }
                }
                game.stop();
                const scores = group.map((_, k) => game.arena.getScore(k));
                const top = Math.max(...scores), tied = scores.filter(s => s === top).length;
                group.forEach((i, k) => {
                    const s = standings[i];
                    s.scores.push(scores[k]);
                    if (scores[k] === top)
                        s.wins += 1 / tied;
                    s.places.push(1 + scores.filter(other => other > scores[k]).length);
                    s.kills += game.kills[k] || 0;
                    s.deaths += game.deaths[k] || 0;
                    s.errors += (game.fullLogs[k] || []).filter(l => /^Program (error|stopped)/.test(l.entry)).reduce((sum, l) => sum + l.count, 0);
                });
                played.push({ round, group: g + 1, seed, names: group.map(i => ready[i].name), scores });
                showResults(false);
            }
        }
        rng.setSeed(Date.now());
        running = 0;
        setStatus(`Finished: ${battle} battles.`);
        showResults(true);
        updateButtons();
    }
    function stop() {
        if (!running)
            return;
        running = 0;
        rng.setSeed(Date.now());
        setStatus('Stopped. The table shows the battles played so far.');
        showResults(true);
        updateButtons();
    }
    function ranked() {
        return standings.filter(s => s.scores.length).sort((a, b) => mean(b.scores) - mean(a.scores));
    }
    function showResults(done) {
        const rows = ranked();
        if (!rows.length) {
            el('tournament-results').innerHTML = '';
            return;
        }
        const f1 = (n) => (Math.round(n * 10) / 10).toString();
        el('tournament-results').innerHTML = `<h3>Standings${done ? '' : ' so far'}</h3>
            <table><thead><tr><th>Place</th><th>Robot</th><th>Battles</th><th>Wins</th><th>Average score</th><th>Average place</th><th>Kills</th><th>Deaths</th><th>Program errors</th></tr></thead><tbody>
            ${rows.map((s, i) => `<tr><td>${i + 1}</td><td>${escapeText(s.entry.name)}${s.errors / s.scores.length >= 100 ? ' <span class="error">(program errors on most turns)</span>' : ''}</td><td>${s.scores.length}</td><td>${f1(s.wins)}</td>` +
            `<td>${Math.round(mean(s.scores))}${s.scores.length > 1 ? ' ± ' + Math.round(spread(s.scores)) : ''}</td><td>${f1(mean(s.places))}</td>` +
            `<td>${s.kills}</td><td>${s.deaths}</td><td>${s.errors}</td></tr>`).join('')}
            </tbody></table>
            ${unable().length ? `<p class="message error">Couldn't battle (not in the standings): ${unable().map(e => `${escapeText(e.name)} (${escapeText(e.file)}): ${escapeText(e.problem)}`).join('; ')}</p>` : ''}
            <p class="hint">Robots are ranked by average score. A robot that does nothing still scores a little (the worth of its own gear, at home), so check the Program errors column too. One battle is mostly luck (the map, where the nests are, who is nearby), so each robot plays many, in different groups. The ± shows how uncertain each average is: two robots whose averages are closer than their ± are about equally good. The same robots, loaded in the same order, always get the same results.</p>
            ${done ? '<p><button id="tournament-csv" class="primary">Save results as CSV</button> <button id="tournament-games-csv">Save every battle as CSV</button></p>' : ''}`;
        const csv = document.getElementById('tournament-csv');
        if (csv)
            csv.onclick = () => save('tournament-standings.csv', [['Place', 'Robot', 'Designer', 'File', 'Language', 'Battles', 'Wins', 'Average score', 'Uncertainty (±)', 'Average place', 'Kills', 'Deaths', 'Program errors', 'Problem'],
                ...rows.map((s, i) => [i + 1, s.entry.name, designer(s.entry), s.entry.file, language(s.entry), s.scores.length, f1(s.wins), Math.round(mean(s.scores)), Math.round(spread(s.scores)), f1(mean(s.places)), s.kills, s.deaths, s.errors, s.errors / s.scores.length >= 100 ? 'program errors on most turns' : '']),
                ...unable().map(e => ['', e.name, designer(e), e.file, language(e), 0, '', '', '', '', '', '', '', `couldn't battle: ${e.problem}`])]);
        const games = document.getElementById('tournament-games-csv');
        if (games)
            games.onclick = () => save('tournament-battles.csv', [['Round', 'Group', 'Map seed', 'Robot', 'Designer', 'File', 'Score', 'Place'],
                ...played.flatMap(p => p.names.map((name, k) => { const e = entries.find(x => x.name === name); return [p.round, p.group, p.seed, name, e ? designer(e) : '', e ? e.file : '', p.scores[k], 1 + p.scores.filter(o => o > p.scores[k]).length]; }))]);
    }
    // The robots that couldn't battle, and a robot's designer and language.
    const unable = () => entries.filter(e => e.problem);
    const designer = (e) => (Cards.describe(e.code).fields.designer || '').trim();
    const language = (e) => SandboxedBot.isPython(e.code) ? 'Python' : 'JavaScript';
    function save(fileName, rows) {
        const cell = (v) => { const t = String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
        const blob = new Blob([rows.map(r => r.map(cell).join(',')).join('\n') + '\n'], { type: 'text/csv' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = fileName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    /** Sets up the tournament screen's controls. */
    function init() {
        const input = el('tournament-files');
        input.onchange = () => { if (input.files && input.files.length)
            addFiles(input.files); input.value = ''; };
        const drop = el('tournament-drop');
        drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
        drop.ondragleave = () => drop.classList.remove('over');
        drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length)
            addFiles(e.dataTransfer.files); };
        el('tournament-samples').onclick = () => addSamples();
        el('tournament-clear').onclick = () => { if (confirm('Remove all robots from the tournament?')) {
            entries.length = 0;
            standings = [];
            played = [];
            showResults(true);
            showEntries();
        } };
        el('tournament-start').onclick = () => start();
        el('tournament-stop').onclick = () => stop();
        el('tournament-size').onchange = updateButtons;
        el('tournament-games').onchange = updateButtons;
        showEntries();
    }
    Tournament.init = init;
    /** Stops a tournament in progress (leaving its screen). */
    function leave() { if (running)
        stop(); }
    Tournament.leave = leave;
    /** For tests: the robots loaded and the standings. */
    function state() { return { entries: entries.map(e => ({ name: e.name, problem: e.problem })), standings: ranked().map(s => ({ name: s.entry.name, battles: s.scores.length, average: mean(s.scores) })) }; }
    Tournament.state = state;
})(Tournament || (Tournament = {}));
