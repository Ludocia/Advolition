"use strict";
// The page has four screens: the home page, the workshop (where robots are loaded,
// reviewed and saved as cards), the arena (where they battle) and How to play
// (the README). The address bar's #home, #workshop, #arena or #help picks the screen.
// The game being played, and a counter that changes whenever a game starts
// or stops, so an old game loop knows to quit.
var currentGame = null;
var lastGame = null; // kept after stopping, for downloading its logs
var gameRunID = 0;
var gameTimer = 0;
var testRunID = -1; // the gameRunID of a test bench or Test against run in progress
// Greys out the arena buttons that would do nothing: Stop, Pause and Skip with
// no battle running, Restart and Run with no robots, Download logs with no battle yet.
function updateArenaControls() {
    const running = (currentGame !== null && currentGame.gameTime > 0) || testRunID === gameRunID;
    const hasRobots = battleRobots.length > 0 || Workshop.robots().length > 0;
    const set = (id, enabled, why) => {
        const button = document.getElementById(id);
        if (!button)
            return;
        button.disabled = !enabled;
        if (!enabled)
            button.title = why;
        else
            button.removeAttribute('title');
    };
    set('stop', running, 'No battle is running');
    set('pause', currentGame !== null && currentGame.gameTime > 0, 'No battle is running');
    set('skip', currentGame !== null && currentGame.gameTime > 0, 'No battle is running');
    set('run', hasRobots, 'Load robots in the workshop first');
    set('bench-run', hasRobots, 'Load robots in the workshop first');
    set('logs', lastGame !== null, 'No battle yet');
}
// The robots in the last battle started from the workshop, for "Restart battle".
var battleRobots = [];
// Playback controls: ticks played per frame, and whether the game is paused.
var gameSpeed = 1; // 0 means as fast as possible
var isPaused = false;
var skipFrom = -1; // while skipping to the next event: the feed's length when the skip began
// ---------------------------------------------------------------------------
// Screens.
// ---------------------------------------------------------------------------
function showScreen() {
    let screen = (location.hash || '#home').slice(1);
    if (screen === 'shop' || screen === 'pit')
        screen = 'workshop'; // the workshop's earlier names
    const name = ['home', 'workshop', 'arena', 'help', 'tournament'].includes(screen) ? screen : 'home';
    // (Sections are named "screen-..." so the browser doesn't also scroll to them.)
    document.querySelectorAll('.screen').forEach(s => s.hidden = s.id !== 'screen-' + name);
    document.querySelectorAll('nav a[data-screen]').forEach(a => a.classList.toggle('active', a.dataset.screen === name));
    if (name !== 'workshop' && document.querySelector('.reference'))
        Reference.toggle(false);
    // Leaving the arena ends the battle, so it doesn't keep running unseen.
    if (name !== 'arena')
        stopGame();
    if (name !== 'tournament')
        Tournament.leave(); // it shares the random numbers with battles
    const empty = document.getElementById('arena-empty');
    const bench = document.getElementById('bench');
    if (empty)
        empty.hidden = !(name === 'arena' && battleRobots.length === 0 && !lastGame && (!bench || bench.hidden));
    updateArenaControls();
    if (name === 'help')
        Help.load();
    window.scrollTo(0, 0);
}
// "Watch a battle": four sample robots, straight into the arena, without
// touching the workshop's slots.
async function watchSampleBattle() {
    const files = ['gatherer.js', 'prospector.js', 'pirate.js', 'bounty-hunter.js'];
    try {
        const codes = await Promise.all(files.map(async (file) => {
            const response = await fetch(`Samples/${file}`);
            if (!response.ok)
                throw new Error(response.statusText);
            return response.text();
        }));
        battleRobots = codes.map(code => ({ name: Cards.describe(code).name, code: code }));
    }
    catch (e) {
        alert("The sample robots couldn't be loaded here. They load on the live site.");
        return;
    }
    if (location.hash !== '#arena')
        location.hash = '#arena';
    runGame();
}
function startBattle() {
    Workshop.applyPendingEdits(); // battle with the code the workshop shows
    battleRobots = Workshop.robots();
    if (battleRobots.length === 0)
        return;
    if (location.hash !== '#arena')
        location.hash = '#arena'; // shows the arena (and stops any old game)
    runGame();
}
// ---------------------------------------------------------------------------
// Running a battle.
// ---------------------------------------------------------------------------
async function runGame() {
    // End any game that is already running.
    stopGame();
    if (isPaused)
        togglePause(); // a new battle always starts playing
    const runID = gameRunID;
    const empty = document.getElementById('arena-empty');
    if (battleRobots.length === 0) {
        if (empty)
            empty.hidden = false;
        return;
    }
    if (empty)
        empty.hidden = true;
    const bench = document.getElementById('bench');
    if (bench)
        bench.hidden = true;
    const game = new Game(new GaiaData(), 10000);
    // Load each robot's program into its own sandbox. Skip a robot whose code
    // has an error or doesn't end with `new MyProgram();`.
    const notice = document.getElementById('arena-notice');
    const skipped = [];
    const addedCodes = [];
    if (notice)
        notice.hidden = true;
    for (const robot of battleRobots) {
        let bot;
        try {
            bot = await SandboxedBot.load(robot.code, rng.getUniformInt(0, 2147483647));
        }
        catch (error) {
            skipped.push(`${robot.name} wasn't added to the battle because ${error instanceof Error ? error.message : error}`);
            if (notice) {
                notice.innerHTML = skipped.map(text => escapeHtml(text).replace(/\n/g, '<br>')).join('<br>') + ' <a href="#workshop">Fix it in the workshop</a>.';
                notice.hidden = false;
            }
            continue;
        }
        // Stop if the battle was restarted or stopped while programs were loading.
        if (runID != gameRunID) {
            bot.stop();
            game.stop();
            return;
        }
        game.addRobot(bot, robot.name, true);
        addedCodes.push(robot.code);
    }
    game.useCardColours(addedCodes.map(code => Cards.hueOf(code)));
    // Stop if the battle was restarted or stopped while the last program was
    // loading, or if no robot could be loaded at all.
    if (runID != gameRunID || game.programs.length === 0) {
        game.stop();
        if (runID == gameRunID && empty)
            empty.hidden = false;
        return;
    }
    currentGame = game;
    lastGame = game;
    updateArenaControls();
    // Game loop: every 10 ms, play gameSpeed ticks and draw the last one. At
    // Max speed (gameSpeed 0), play as many ticks as fit in 30 ms. "Skip to
    // the next event" plays at Max speed, without drawing, until the next kill
    // or raid, even while paused.
    const step = async () => {
        if (runID != gameRunID)
            return;
        if (isPaused && skipFrom < 0) {
            gameTimer = setTimeout(step, 50);
            return;
        }
        if (skipFrom >= 0 || gameSpeed == 0) {
            const until = performance.now() + 30;
            while (game.gameTime > 0 && performance.now() < until) {
                if (skipFrom >= 0 && game.events_feed.length > skipFrom)
                    break;
                await game.run(false);
                if (runID != gameRunID)
                    return;
            }
            if (skipFrom >= 0 && (game.events_feed.length > skipFrom || game.gameTime == 0))
                skipFrom = -1;
            if (skipFrom < 0 || gameSpeed == 0)
                game.draw();
        }
        else {
            for (let tick = 0; tick < gameSpeed && game.gameTime > 0; tick++) {
                await game.run(tick == gameSpeed - 1);
                if (runID != gameRunID)
                    return;
            }
        }
        showFeed(game);
        if (game.gameTime > 0) {
            gameTimer = setTimeout(step, 10);
        }
        else {
            // Game over: the final screen stays up and the programs are stopped.
            game.stop();
            updateArenaControls();
        }
    };
    step();
}
// Plays on to the next kill or raid.
function skipToEvent() {
    if (currentGame && currentGame.gameTime > 0)
        skipFrom = currentGame.events_feed.length;
}
// The full list of kills and raids, under the canvas. It is only rebuilt
// when the feed has changed.
var shownFeed = '';
// On a phone, the canvas's scoreboard is off to the side, so a small one is
// shown above the arena too (CSS hides it on wider screens).
var shownBoard = '';
function showPhoneBoard(game) {
    const board = document.getElementById('phone-board');
    if (!board || board.offsetParent === null)
        return; // hidden: not a phone
    const order = game.arena.robots.map((r, i) => i).sort((a, b) => game.arena.getScore(b) - game.arena.getScore(a));
    const rows = order.map(i => {
        const [r, g, b] = game.colourOf(i);
        return `<li><span class="dot" style="background:rgb(${r},${g},${b})">${i + 1}</span><span class="name">${escapeHtml(game.arena.robots[i].name)}</span>` +
            `<span class="status">${escapeHtml(game.statusOf(i))}</span><span class="score">${game.arena.getScore(i)}</span></li>`;
    }).join('');
    const html = `<p class="time">${game.gameTime > 0 ? `Time left: ${game.gameTime}` : 'Game over'}</p><ol>${rows}</ol>`;
    if (html !== shownBoard) {
        board.innerHTML = html;
        shownBoard = html;
    }
}
function showFeed(game) {
    showPhoneBoard(game);
    const list = document.getElementById('feed-list');
    const count = document.getElementById('feed-count');
    if (!list)
        return;
    const last = game.events_feed[game.events_feed.length - 1];
    const key = `${game.events_feed.length}:${last ? last.text : ''}:${game.duration}:${game.arena.robots.map(r => r.name).join()}`;
    if (key === shownFeed)
        return;
    shownFeed = key;
    if (count)
        count.textContent = `${game.events_feed.length}`;
    const colour = (rgb) => `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    list.innerHTML = game.events_feed.slice().reverse().map(event => {
        const parts = event.parts || [{ text: event.text, rgb: event.rgb }];
        return `<li><span class="tick">${game.duration - event.time}</span> ` +
            parts.map(p => `<span style="color:${colour(p.rgb)}">${escapeHtml(p.text)}</span>`).join('') + '</li>';
    }).join('') || '<li class="hint">No kills, raids or big banks yet.</li>';
}
// ---------------------------------------------------------------------------
// The test bench: one battle is mostly luck (the map, where the nests are),
// so this plays several full battles on new maps without drawing them, and
// shows how each robot did over all of them.
// ---------------------------------------------------------------------------
// The test bench controls: how many battles, and whether to use the same maps
// every time (so two versions of a robot can be compared on identical maps).
function runBenchFromControls() {
    const count = parseInt(document.getElementById('bench-count').value) || 10;
    const sameMaps = document.getElementById('bench-same').checked;
    return runBench(count, sameMaps);
}
async function runBench(count = 10, sameMaps = false) {
    Workshop.applyPendingEdits();
    const robots = Workshop.robots();
    if (robots.length === 0) {
        location.hash = '#workshop';
        return;
    }
    battleRobots = robots;
    if (location.hash !== '#arena')
        location.hash = '#arena';
    stopGame();
    const runID = gameRunID;
    testRunID = runID;
    updateArenaControls();
    const panel = document.getElementById('bench');
    const empty = document.getElementById('arena-empty');
    if (empty)
        empty.hidden = true;
    panel.hidden = false;
    const tally = new Map(robots.map(r => [r.name, { wins: 0, scores: [], kills: 0, deaths: 0, errors: 0 }]));
    const problems = new Set();
    const show = (heading) => {
        const rows = [...tally.entries()].sort((a, b) => avg(b[1].scores) - avg(a[1].scores)).map(([name, t]) => `<tr><td>${escapeHtml(name)}</td><td>${fmt(t.wins)}</td><td>${t.scores.length ? Math.round(avg(t.scores)) + (t.scores.length > 1 ? ' ± ' + Math.round(stdErr(t.scores)) : '') : '–'}</td>` +
            `<td>${t.scores.length ? Math.min(...t.scores) + '–' + Math.max(...t.scores) : '–'}</td><td>${t.kills}</td><td>${t.deaths}</td>` +
            `<td class="${t.errors ? 'bad' : ''}">${t.errors}</td></tr>`).join('');
        panel.innerHTML = `<h3>${heading}</h3>
            <table><thead><tr><th>Robot</th><th>Wins</th><th>Average score</th><th>Range</th><th>Kills</th><th>Deaths</th><th>Program errors</th></tr></thead><tbody>${rows}</tbody></table>
            ${[...problems].map(p => `<p class="message">${escapeHtml(p)}</p>`).join('')}
            <p class="hint">${sameMaps ? `The same ${count} maps are used every time you tick "Same maps", so you can compare two versions of a robot fairly.` : 'Each battle is on a new random map.'}
            Scores swing a lot from map to map: the ± is the uncertainty of the average (one standard error), so a difference smaller than about twice that may just be luck. The map below shows the last battle.</p>`;
    };
    // A trial run in the workshop shares the game's random numbers: let it finish first.
    await Workshop.trialsDone();
    if (runID != gameRunID) {
        if (testRunID === runID) {
            testRunID = -1;
            updateArenaControls();
        }
        return;
    }
    let played = 0;
    const stopped = () => {
        show(`Test bench: stopped after ${played} of ${count} battles`);
        const e = document.getElementById('arena-empty');
        if (e && !panel.hidden)
            e.hidden = true;
    };
    for (let n = 1; n <= count; n++) {
        show(`Test bench: battle ${n} of ${count}…`);
        if (sameMaps)
            rng.setSeed(1000 + n); // battle n always gets the same map
        const game = new Game(new GaiaData(), 10000);
        for (const robot of robots) {
            try {
                game.addRobot(await SandboxedBot.load(robot.code, rng.getUniformInt(0, 2147483647)), robot.name, true);
            }
            catch (error) {
                problems.add(`${robot.name} couldn't battle because ${error instanceof Error ? error.message : error}`);
            }
            if (runID != gameRunID) {
                game.stop();
                stopped();
                return;
            }
        }
        if (game.programs.length === 0)
            break;
        lastGame = game;
        let ticks = 0;
        while (game.gameTime > 0) {
            await game.run(false);
            if (++ticks % 250 === 0)
                await new Promise(r => setTimeout(r, 0)); // keep the page responsive
            if (runID != gameRunID) {
                game.stop();
                stopped();
                return;
            }
        }
        game.stop();
        played++;
        const scores = game.arena.robots.map((r, i) => game.arena.getScore(i));
        const best = Math.max(...scores);
        const winners = scores.filter(s => s === best).length;
        game.arena.robots.forEach((r, i) => {
            const t = tally.get(r.name);
            if (!t)
                return;
            t.scores.push(scores[i]);
            t.kills += game.kills[i];
            t.deaths += game.deaths[i];
            t.errors += (game.fullLogs[i] || []).filter(line => line.entry.startsWith('Program error')).reduce((sum, line) => sum + line.count, 0);
            if (scores[i] === best)
                t.wins += 1 / winners;
        });
    }
    if (sameMaps)
        rng.setSeed(Date.now()); // back to new maps for normal battles
    show(`Test bench: ${count} battles${sameMaps ? ' on the same maps' : ''}`);
    // Show the last battle's final screen and feed (they are labelled as such).
    if (lastGame) {
        lastGame.draw();
        showFeed(lastGame);
    }
    if (testRunID === runID) {
        testRunID = -1;
        updateArenaControls();
    }
}
const avg = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : -1;
const stdErr = (values) => {
    const m = avg(values);
    return Math.sqrt(values.reduce((s, v) => s + (v - m) * (v - m), 0) / (values.length - 1) / values.length);
};
const fmt = (n) => Number.isInteger(n) ? `${n}` : n.toFixed(1);
const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function togglePause() {
    isPaused = !isPaused;
    const button = document.getElementById('pause');
    if (button)
        button.textContent = isPaused ? 'Resume' : 'Pause';
}
function setSpeed(speed) {
    gameSpeed = speed === 'max' ? 0 : Math.max(1, parseInt(speed) || 1);
}
// Saves every robot's full log from the current or last game as a text file.
function downloadLogs() {
    if (!lastGame) {
        alert('Run a battle first, then download its logs.');
        return;
    }
    const text = `Advolition game logs (times are ticks since the start of the game, out of ${lastGame.duration})\n\n` + lastGame.fullLogText();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    link.download = 'advolition-logs.txt';
    link.click();
    URL.revokeObjectURL(link.href);
}
function stopGame() {
    gameRunID++;
    const notice = document.getElementById('arena-notice');
    if (notice)
        notice.hidden = true;
    skipFrom = -1;
    clearTimeout(gameTimer);
    if (currentGame) {
        currentGame.stop();
        currentGame = null;
    }
    updateArenaControls();
}
// ---------------------------------------------------------------------------
// Start-up.
// ---------------------------------------------------------------------------
window.addEventListener('hashchange', showScreen);
window.addEventListener('DOMContentLoaded', () => {
    try {
        if (localStorage.getItem('advolition.bigCode'))
            document.body.classList.add('big-code');
    }
    catch (e) { /* storage unavailable */ }
    Workshop.init();
    Tournament.init();
    showScreen();
});
// ---------------------------------------------------------------------------
// Test against one opponent: a quick one-on-one series from the workshop,
// showing where the robot's points went.
// ---------------------------------------------------------------------------
const MATCHUP_GAMES = 10, MATCHUP_MORE = 50; // a quick test, and "Test on 50 maps"
const MATCHUP_KEEP = 6; // versions of each robot kept for comparing
const MANY_FAILURES = 500; // failed actions a game that mean something is broken
// Two-sided sign test: how likely a split at least this uneven would be by
// chance, if better and worse were equally likely on each map.
function signTest(better, worse) {
    const n = better + worse, k = Math.max(better, worse);
    if (n === 0)
        return 1;
    let tail = 0, choose = 1; // choose = C(n, i)
    for (let i = 0; i <= n; i++) {
        if (i >= k)
            tail += choose;
        choose = choose * (n - i) / (i + 1);
    }
    return Math.min(1, 2 * tail / Math.pow(2, n));
}
// Text cut to at most max characters, at a word, with … when cut.
function shorten(text, max) {
    if (text.length <= max)
        return text;
    const cut = text.slice(0, max - 1), space = cut.lastIndexOf(' ');
    return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '') + '…';
}
// What to check for the most common failed action in a Test against.
function failureHint(reason, py = false) {
    if (py) {
        if (/no Scanner equipped/.test(reason))
            return 'Your robot has no Scanner equipped, so it can\'t see. Check that the Equip(\'Scanner\') line (or gear_up(my)) is returned, and that item names match exactly.';
        if (/blocked by/.test(reason))
            return 'Your robot keeps walking into something. go_to(my, target) finds a way round walls and other robots.';
        if (/not a valid action/.test(reason))
            return 'Your run(my) doesn\'t return an action on every turn. Make sure every way through run ends with return, such as return Scan().';
        if (/inventory full/.test(reason))
            return 'Your robot tries to pick things up when it can\'t carry more. Check len(me(my)[\'items\']) against me(my)[\'stats\'][\'maxCarry\'] first (pick_up_here does).';
        if (/banked too recently|locked/.test(reason))
            return 'Your robot keeps trying to take locked items. Use can_take to check first (pick_up_here does).';
        if (!/has no|no <item>/.test(reason))
            return 'Read me(my)[\'lastAction\'][\'reason\'] in your program to see why, and stop repeating an action that fails.';
    }
    if (/no Scanner equipped/.test(reason))
        return 'Your robot has no Scanner equipped, so it can\'t see. Check the item names in your Equip actions: they must match exactly, such as new Equip(\'Scanner\').';
    if (/has no|no <item>/.test(reason))
        return 'Your robot names an item it doesn\'t have, or that isn\'t there. Check the spelling of item names (they are case-sensitive), and check that the item is really there before you use it.';
    if (/blocked by/.test(reason))
        return 'Your robot keeps walking into something. Use findPath to get round walls, and step around other robots.';
    if (/not a valid action/.test(reason))
        return 'Your run(myData) doesn\'t return a usable action on every turn. Make sure every way through run ends with a return of an action, such as return new Scan().';
    if (/inventory full/.test(reason))
        return 'Your robot tries to pick things up when it can\'t carry more. Check me.items.length against me.stats.maxCarry first.';
    if (/banked too recently|locked/.test(reason))
        return 'Your robot keeps trying to take locked items. Use canTake to check first.';
    return 'Read me.lastAction.reason in your program to see why, and stop repeating an action that fails.';
}
// `opponentFile` is one sample's file, or several separated by commas for a
// battle with more robots.
async function runMatchup(name, code, opponentFile, count = MATCHUP_GAMES) {
    if (location.hash !== '#arena')
        location.hash = '#arena';
    stopGame();
    const runID = gameRunID;
    testRunID = runID;
    updateArenaControls();
    const panel = document.getElementById('bench');
    const empty = document.getElementById('arena-empty');
    if (empty)
        empty.hidden = true;
    panel.hidden = false;
    panel.innerHTML = `<h3>Loading the opponents…</h3>`;
    // A trial run in the workshop shares the game's random numbers: let it finish first.
    await Workshop.trialsDone();
    if (runID != gameRunID) {
        if (testRunID === runID) {
            testRunID = -1;
            updateArenaControls();
        }
        return;
    }
    const rivals = [];
    try {
        for (const file of opponentFile.split(',')) {
            const response = await fetch(`Samples/${file}`);
            if (!response.ok)
                throw new Error(response.statusText);
            const text = await response.text();
            rivals.push({ name: Cards.describe(text).name, code: text, scores: [], wins: 0 });
        }
    }
    catch (e) {
        panel.innerHTML = `<p class="message">The sample robots couldn't be loaded here. They load on the live site.</p>`;
        if (testRunID === runID) {
            testRunID = -1;
            updateArenaControls();
        }
        return;
    }
    const names = rivals.map(r => r.name);
    const opponent = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    const oneOpponent = rivals.length === 1;
    const shownName = names.includes(name) ? `${name} (yours)` : name;
    const mine = { scores: [], won: [], wins: 0, deaths: 0, kills: 0, lostOnDeath: 0, raidedFromMe: 0, raidedByMe: 0, notHome: 0, lostAway: 0, stuck: 0, atHome: 0, errors: 0, firstError: '', seen: [] };
    const py = SandboxedBot.isPython(code);
    // What the robot's code really does (not what its comments mention).
    const live = py ? code.replace(/^((?:[^#'"\n]|'[^'\n]*'|"[^"\n]*")*)#.*$/gm, '$1')
        : code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^((?:[^'"`\n]|'[^'\n]*'|"[^"\n]*")*?)\/\/.*$/gm, '$1');
    const relocks = py ? /\b(relock|expiring_items)\s*\(/.test(live) : /\bexpiringItems\s*\(/.test(live); // does the robot already re-lock its pile?
    const shows = py ? /(^|[^\w.])(show|go_to)\s*\(/m.test(live) : /\bthis\.show\s*\(/.test(live); // does it draw its plans?
    const banksWithHelper = py && /(^|[^\w.])bank\s*\(/m.test(live);
    const isLesson1 = Cards.describe(code).name === 'Explorer';
    const key = `${name}|${opponentFile}`;
    const valid = (r) => !!r && typeof r.code === 'string' && Array.isArray(r.scores) && Array.isArray(r.won) && r.scores.length === r.won.length;
    let versions = [];
    try {
        const h = (JSON.parse(localStorage.getItem('advolition.matchups') || '{}') || {})[key] || {};
        versions = (Array.isArray(h.versions) ? h.versions : [h.latest, h.before]).filter(valid).slice(0, MATCHUP_KEEP); // older formats kept latest and before
    }
    catch (e) {
        versions = [];
    }
    const tested = versions.findIndex(v => v.code === code); // this code was tested before (0: it was the latest)
    const sameAsLatest = tested === 0;
    const previous = versions.find(v => v.code !== code) || null;
    const failures = new Map();
    const problems = new Set();
    const per = (total) => mine.scores.length ? Math.round(total / mine.scores.length) : 0;
    const show = (heading, done) => {
        const games = mine.scores.length;
        const failed = [...failures.values()].reduce((a, b) => a + b, 0);
        const topFailures = [...failures.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
            .map(([reason, n]) => `${escapeHtml(reason)} (${fmt(Math.round(n / Math.max(1, games) * 10) / 10)} a game)`).join('; ');
        const row = (label, value, hint = '') => `<tr><td>${label}</td><td>${value}</td><td class="hint">${hint}</td></tr>`;
        // The biggest leak, with where to learn about it.
        const leaks = [
            { worth: mine.lostOnDeath, tip: 'Your robot loses the most when it is destroyed while carrying loot. Avoid fights you would lose (duel), and run home when shot: see tutorial lesson 5 (Survivor).' },
            // Raids count as a leak only for what the robot loses beyond what it raids itself.
            { worth: Math.max(0, mine.raidedFromMe - mine.raidedByMe), tip: relocks
                    ? `${oneOpponent ? opponent + ' takes' : 'The other robots take'} more from your nest than your robot takes back, even though your robot re-locks its pile. It can only re-lock while it is home, so the locks run out while it is away. You could come home before the first lock runs out (the ${py ? 'nest_unlock_in' : 'nestUnlockIn'} helper, in the Helpers panel, says when), but trips home cost collecting time, so test whether it pays.`
                    : `${oneOpponent ? opponent + ' takes' : 'The other robots take'} more from your nest than your robot takes back. Items you bank are only safe for 1,200 ticks; picking them up and putting them down again at home restarts that. ${!py ? 'Tutorial lesson 6 shows how (the expiringItems helper, in the Helpers panel)' : banksWithHelper ? 'Add relock(my) after bank(my), as tutorial lesson 6 does (action = bank(my) or relock(my))' : 'Add a step right after the one that drops loot at home: action = relock(my), and if action: return action. It picks up an item whose lock is running out, and your drop step puts it down again (relock in the Helpers panel; tutorial lesson 6 uses it)'}, and "Defending your nest" in How to play explains it.` },
            { worth: mine.lostAway, tip: 'Your robot is often away from home when the game ends, so neither its loot nor its own worth count. Make it head home in time: ' + (py
                    ? 'check if time_to_go_home(my): return go_to(my, home(my), \'home\') early in run, and only go places has_time(my, target) says there\'s time for.'
                    : 'tutorial lesson 4 (Timekeeper) shows how (the ticksToReach and timeForTrip helpers, in the Helpers panel).') },
        ].sort((a, b) => b.worth - a.worth);
        const failedPerGame = failed / Math.max(1, games);
        const topFailure = [...failures.entries()].sort((a, b) => b[1] - a[1])[0];
        const neverHome = games > 0 && mine.notHome === games && mine.scores.every(s => s === 0);
        // Turns where run returned no action: worth saying first even when not
        // much else fails, since the robot just stands there.
        const noAction = [...failures.entries()].filter(([r]) => /not a valid action/.test(r)).reduce((a, [, n]) => a + n, 0) / Math.max(1, games);
        const advice = !done ? '' : mine.errors > 0 ? `Fix the program errors first: they cost your robot its turn.${mine.firstError ? ` The first was "${mine.firstError}". ${SandboxedBot.runtimeHint(mine.firstError, code)}` : ''} Its log shows the line.`
            : failedPerGame >= MANY_FAILURES && topFailure ? `Something is wrong: your robot's actions fail about ${fmt(Math.round(failedPerGame))} times a game, most often "${topFailure[0]}". ${failureHint(topFailure[0], py)} Its log in the arena shows each one.`
                : noAction >= 50 ? `On about ${fmt(Math.round(noAction))} turns a game your robot's run returned no action, so it just stood there. ${failureHint('not a valid action', py)}${py ? ' A call to one of your own functions needs return in front of it too, such as return walk_to(my, home(my), \'home\').' : ''}`
                    : neverHome ? (isLesson1
                        ? `Your robot never came home, so it scored nothing: only what's on its nest counts (and the robot itself while it's home). That's expected for tutorial lesson 1, which only explores; its "Map seen" above shows how much it uncovered. Lesson 2 (Collector) shows how to bring items home.`
                        : `Your robot never came home, so it scored nothing: only what's on its nest counts (and the robot itself while it's home). Check that the step that sends it home really runs: it must return its action (return ${py ? "go_to(my, home(my), 'home')" : 'new Move(...)'}, not just call it), and nothing above it should return first. Battle it with "Show plans" ticked to see where it is heading.`)
                        : mine.atHome / Math.max(1, games) >= 4000 ? `Your robot spends most of the game at home (${fmt(per(mine.atHome))} ticks a game), so it collects little. Find out what keeps it there: battle it with "Show plans" ticked, or read its log for the reason it goes home.`
                            : mine.stuck / Math.max(1, games) >= 1000 ? 'Your robot spends a long time in one spot away from home, going nowhere.' + (shows
                                ? ' Battle it with "Show plans" ticked to see where it is trying to go.'
                                : py ? ' To see where it is trying to go, add show(target, \'a note\') before it moves (go_to does this for you), then battle it with "Show plans" ticked.'
                                    : ' To see where it is trying to go, add this.show(target, \'a note\') before it moves (as the tutorial lessons from lesson 2 on do), then battle it with "Show plans" ticked.') + ' See "Showing your robot\'s plan" in How to play.'
                                : leaks[0].worth / Math.max(1, games) >= 20 ? leaks[0].tip
                                    : failedPerGame >= 20 ? `Your robot repeats actions that fail. Its log in the arena says why each one failed (in your program, ${py ? "me(my)['lastAction']['reason']" : 'me.lastAction.reason'}); see "Debugging your robot" in How to play.`
                                        : 'No big leaks. To score more, find more: patrol for new items, race for hub prizes, or raid unlocked nests.';
        const problemText = [...problems].map(p => `<p class="message error">${escapeHtml(p)}</p>`).join('');
        // Before and after: did the change help?
        let compare = '';
        let recent = '';
        if (done && games === count && (previous || tested >= 0)) {
            const notes = [];
            if (sameAsLatest && count <= versions[0].scores.length)
                notes.push(`Same code as your last test against ${opponent}, so the same result.`);
            else if (tested > 0)
                notes.push(`You tested this same code before (${tested === 1 ? 'the version before last' : `${tested + 1} versions ago`}), so it gets the same result as then.`);
            if (previous) {
                const k = Math.min(previous.scores.length, games);
                const before = previous.scores.slice(0, k), diffs = mine.scores.slice(0, k).map((score, n) => score - before[n]);
                const better = diffs.filter(d => d > 0).length, worse = diffs.filter(d => d < 0).length, same = k - better - worse;
                const change = Math.round(avg(diffs));
                // Clear only if the average moved well beyond its uncertainty AND
                // most maps moved the same way (a sign test): a few big games
                // can't decide it on their own.
                const sure = k > 1 && Math.abs(avg(diffs)) > 2 * stdErr(diffs) && signTest(better, worse) < 0.05;
                const winsThen = previous.won.slice(0, k).reduce((a, b) => a + b, 0), winsNow = mine.won.slice(0, k).reduce((a, b) => a + b, 0);
                const failedBefore = previous.failed, failedNow = failedPerGame;
                const broke = failedNow >= MANY_FAILURES && (failedBefore === undefined || failedNow > 2 * failedBefore + 50);
                const allZero = mine.scores.slice(0, k).every(s => s === 0) && before.every(s => s === 0);
                const verdict = broke ? `But its actions now fail about ${fmt(Math.round(failedNow))} times a game${failedBefore !== undefined ? ` (${fmt(Math.round(failedBefore))} before)` : ''}, so your change probably broke something: see the tip below.`
                    : change === 0 && !sure ? 'No change on average.'
                        : sure ? (change > 0 ? 'That is a clear difference: your change helped.' : 'That is a clear difference: your change made it worse.')
                            : `That is too mixed to be sure the change itself made the difference${change > 0 ? ' (it may have helped a little)' : ' (it may have made things a little worse)'}: one map can swing a lot.` +
                                (count < MATCHUP_MORE ? ` Ten maps can only show a big difference: press "Test on ${MATCHUP_MORE} maps" below to find out.` : ' The difference is small either way.');
                if (allZero && mine.seen.length && previous.seen && previous.seen.length >= k) {
                    notes.push(`Your robot scored nothing with either version, since it never brought anything home. It saw ${Math.round(avg(mine.seen.slice(0, k)))}% of the map on average now, and ${Math.round(avg(previous.seen.slice(0, k)))}% with your earlier version.`);
                }
                else {
                    notes.push(`Compared with your earlier version (the last version you tested against ${opponent}), over the same ${k} maps your robot scored ${change >= 0 ? change + ' more' : -change + ' less'} per battle on average ` +
                        `(${Math.round(avg(before))} then, ${Math.round(avg(mine.scores.slice(0, k)))} now), with ${fmt(winsThen)} wins then and ${fmt(winsNow)} now. ` +
                        `It did better in ${better} of the ${k} battles, worse in ${worse}${same ? ` and the same in ${same}` : ''}. ${verdict}`);
                }
            }
            compare = notes.join(' ');
            // Your recent versions side by side, each on the same first maps.
            const others = versions.filter(v => v.code !== code).slice(0, 3);
            if (others.length) {
                const k = Math.min(games, ...others.map(v => v.scores.length));
                const line = (label, scores, won) => `<tr><td>${label}</td><td>${fmt(won.slice(0, k).reduce((a, b) => a + b, 0))}</td><td>${Math.round(avg(scores.slice(0, k)))}</td></tr>`;
                const labels = ['Your previous version', 'The one before that', 'And before that'];
                recent = `<h4>Your recent versions on the same ${k} maps</h4><table><thead><tr><th>Version</th><th>Wins</th><th>Average score</th></tr></thead><tbody>` +
                    line('This version', mine.scores, mine.won) + others.map((v, i) => line(labels[i], v.scores, v.won)).join('') + '</tbody></table>';
            }
        }
        else if (done && games === count && !versions.length) {
            compare = `This is the first test of "${name}" against ${opponent}. Change something and test again: the next test is compared with this one, battle by battle. Tests are matched by the robot's name, so keep its name (its @name${py ? '' : ' or class name'}) the same.`;
        }
        if (games === 0) {
            panel.innerHTML = `<h3>${heading}</h3>${problemText}`;
            return;
        }
        // The result in one sentence: did it beat the other robots?
        const headToHead = () => {
            const wins = Math.round(mine.wins * 10) / 10;
            if (!oneOpponent)
                return `Your robot had the top score in ${fmt(wins)} of ${games} battles.`;
            const diffs = mine.scores.map((score, g) => score - rivals[0].scores[g]);
            const ahead = diffs.filter(d => d > 0).length, mean = avg(diffs), se = stdErr(diffs);
            const verdict = Math.abs(mean) > 2 * se ? (mean > 0 ? `it clearly beats ${opponent}` : `${opponent} is clearly better`)
                : `it's too close to call: the two are about even on these maps`;
            return `Your robot beat ${opponent} in ${ahead} of ${games} battles and scored ${Math.round(Math.abs(mean))} points a battle ${mean >= 0 ? 'more' : 'less'} on average (± ${Math.round(se)}), so ${verdict}.`;
        };
        panel.innerHTML = `<h3>${heading}</h3>
            <table><thead><tr><th>Robot</th><th>Wins</th><th>Average score</th></tr></thead><tbody>
            <tr><td>${escapeHtml(shownName)}</td><td>${fmt(mine.wins)}</td><td>${games ? Math.round(avg(mine.scores)) + (games > 1 ? ' ± ' + Math.round(stdErr(mine.scores)) : '') : '–'}</td></tr>
            ${rivals.map(r => `<tr><td>${escapeHtml(r.name)}</td><td>${fmt(r.wins)}</td><td>${games ? Math.round(avg(r.scores)) + (games > 1 ? ' ± ' + Math.round(stdErr(r.scores)) : '') : '–'}</td></tr>`).join('')}
            </tbody></table>
            ${done && games >= 5 ? `<p class="message">${escapeHtml(headToHead())}</p>` : ''}
            <h4>Where ${escapeHtml(shownName)}'s points went (per game, over ${games} finished ${games === 1 ? 'battle' : 'battles'})</h4>
            <table class="leaks"><tbody>
            ${row('Destroyed', `${fmt(Math.round(mine.deaths / Math.max(1, games) * 10) / 10)} times`, `dropping ${per(mine.lostOnDeath)} worth of loot`)}
            ${row('Raided from its nest', `${per(mine.raidedFromMe)} worth`, `(it raided ${per(mine.raidedByMe)} worth itself)`)}
            ${row('Away from home at the end', `${mine.notHome} of ${games} games`, `losing ${per(mine.lostAway)} worth (its loot and its own worth)`)}
            ${row('Waiting at home', `${fmt(per(mine.atHome))} ticks`, 'not counting the last 1,000 ticks. Banking takes a few ticks; much more means it waits at home instead of collecting')}
            ${row('Stuck in one spot', `${fmt(per(mine.stuck))} ticks`, 'away from home, for 1,000 ticks or more at a time')}
            ${row('Failed actions', `${fmt(Math.round(failed / Math.max(1, games) * 10) / 10)}`, topFailures)}
            ${row('Map seen', `${Math.round(avg(mine.seen))}%`, 'of the map scanned by the end of the game')}
            ${row('Program errors', `${fmt(Math.round(mine.errors / games * 10) / 10)}`, mine.firstError ? `the first: ${escapeHtml(mine.firstError)} ${escapeHtml(SandboxedBot.runtimeHint(mine.firstError, code))}` : '')}
            </tbody></table>
            ${compare ? `<p class="message">${escapeHtml(compare)}</p>` : ''}
            ${recent}
            ${advice ? `<p class="message">${escapeHtml(advice)}</p>` : ''}
            ${problemText}
            ${done && games === count && count < MATCHUP_MORE ? `<p><button class="primary" id="test-more">Test on ${MATCHUP_MORE} maps</button> <span class="hint">Plays ${MATCHUP_MORE} battles${previous ? ', and your earlier version on the extra maps too, so the two can be compared' : ''} (a few minutes). Use it when 10 battles are too mixed to tell.</span></p>` : ''}
            <p class="hint">${oneOpponent ? `${count} one-on-one battles` : `${count} battles with ${rivals.length + 1} robots`}, on the same maps every time, so the same code always gets the same result, and a new version is compared with the last one battle by battle. A "clear difference" needs the average to change by much more than its ±, and most of the maps to change the same way. Scores change a lot from map to map, and the ± shows how much: with other maps, the average could easily be off by that much. The map below shows the last battle.</p>`;
        const more = document.getElementById('test-more');
        if (more)
            more.onclick = () => runMatchup(name, code, opponentFile, MATCHUP_MORE);
    };
    // Stopped, restarted or left mid-test: say so, rather than leave "battle n of 10…".
    const stopped = () => {
        show(`${escapeHtml(shownName)} vs ${escapeHtml(opponent)}: stopped after ${mine.scores.length} of ${count} battles`, false);
        const e = document.getElementById('arena-empty');
        if (e && !panel.hidden)
            e.hidden = true;
    };
    const colours = Cards.battleHues([code, ...rivals.map(r => r.code)].map(c => Cards.hueOf(c)));
    // Sets up battle n with `myCode` as your robot: null if it couldn't start, 'stopped' if the test was stopped.
    const setUp = async (n, myCode) => {
        rng.setSeed(3000 + Math.ceil(n / 2)); // each map is played twice, with the robots in different seats
        const game = new Game(new GaiaData(), 10000);
        const everyone = [[shownName, myCode], ...rivals.map(r => [r.name, r.code])];
        const seat = (n - 1) % everyone.length; // your robot's seat moves round from battle to battle
        const order = [...everyone.slice(everyone.length - seat), ...everyone.slice(0, everyone.length - seat)];
        for (const [robotName, robotCode] of order) {
            try {
                game.addRobot(await SandboxedBot.load(robotCode, rng.getUniformInt(0, 2147483647)), robotName, true);
            }
            catch (error) {
                if (myCode === code || robotName !== shownName)
                    problems.add(`${robotName} couldn't battle because ${error instanceof Error ? error.message : error}`);
            }
            if (runID != gameRunID) {
                game.stop();
                return 'stopped';
            }
        }
        const me = game.arena.robots.findIndex(r => r.name === shownName);
        if (me < 0 || game.programs.length < everyone.length) {
            game.stop();
            return null;
        }
        // Your robot keeps its card colour (as in the workshop); the others get colours that stand out from it.
        game.useHues(order.map(([robotName]) => colours[everyone.findIndex(([n]) => n === robotName)]));
        return { game, me };
    };
    // Who won: a tie shares the win.
    const winShare = (scores, i) => { const top = Math.max(...scores); return scores[i] === top ? 1 / scores.filter(s => s === top).length : 0; };
    for (let n = 1; n <= count; n++) {
        show(`${escapeHtml(shownName)} vs ${escapeHtml(opponent)}: battle ${n} of ${count}…`, false);
        const setup = await setUp(n, code);
        if (setup === 'stopped') {
            stopped();
            return;
        }
        if (!setup)
            break;
        const { game, me } = setup;
        // Count what this robot loses along the way. This battle's counts are
        // added to the totals only when it finishes, so a stopped test shows
        // the finished battles alone.
        const tally = { lostOnDeath: 0, raidedFromMe: 0, raidedByMe: 0, stuck: 0, atHome: 0, failures: new Map() };
        const dropItem = game.dropItem.bind(game);
        game.dropItem = (robot, itemID, destroyed = false) => {
            if (destroyed && robot.robotID === me && robot.items[itemID])
                tally.lostOnDeath += robot.items[itemID].stats.worth;
            dropItem(robot, itemID, destroyed);
        };
        const addRaid = game.addRaidToFeed.bind(game);
        game.addRaidToFeed = (raider, owner, worth) => {
            if (owner === me)
                tally.raidedFromMe += worth;
            if (raider === me)
                tally.raidedByMe += worth;
            addRaid(raider, owner, worth);
        };
        const setResult = game.setActionResult.bind(game);
        game.setActionResult = (robotID, command, failure = '', log = true) => {
            if (robotID === me && failure && log && !failure.startsWith('Program') && !game.failingNow(me)?.entry.startsWith('Program stopped')) {
                const reason = `${command || 'action'}: ${failure.replace(/^(no|has no) \S.* (here|at index \d+)$/, '$1 <item> $2')}`;
                tally.failures.set(reason, (tally.failures.get(reason) || 0) + 1);
            }
            setResult(robotID, command, failure, log);
        };
        lastGame = game;
        let ticks = 0;
        // Stuck: staying within a step of one spot, away from home, for 1,000 ticks or more.
        let anchor = { x: -9, y: -9 }, anchorTime = game.gameTime;
        const checkStuck = (end) => {
            const r = game.arena.robots[me];
            // Time spent at home, except at the end of the game (when going home is right).
            if (!end && r.isAlive && r.pos.x === r.nest.x && r.pos.y === r.nest.y && game.gameTime > 1000)
                tally.atHome += 25;
            const away = r.isAlive && !(r.pos.x === r.nest.x && r.pos.y === r.nest.y);
            const moved = !away || Math.max(Math.abs(r.pos.x - anchor.x), Math.abs(r.pos.y - anchor.y)) > 1;
            if (moved || end) {
                if (anchorTime - game.gameTime >= 1000)
                    tally.stuck += anchorTime - game.gameTime;
                anchor = { x: r.pos.x, y: r.pos.y };
                anchorTime = game.gameTime;
            }
        };
        while (game.gameTime > 0) {
            await game.run(false);
            if (++ticks % 25 === 0)
                checkStuck(false);
            if (ticks % 250 === 0)
                await new Promise(r => setTimeout(r, 0));
            if (runID != gameRunID) {
                game.stop();
                stopped();
                return;
            }
        }
        checkStuck(true);
        game.stop();
        const scores = game.arena.robots.map((r, i) => game.arena.getScore(i));
        mine.scores.push(scores[me]);
        mine.won.push(winShare(scores, me));
        mine.wins += winShare(scores, me);
        for (const rival of rivals) {
            const i = game.arena.robots.findIndex(r => r.name === rival.name);
            rival.scores.push(scores[i]);
            rival.wins += winShare(scores, i);
        }
        mine.deaths += game.deaths[me];
        mine.lostOnDeath += tally.lostOnDeath;
        mine.raidedFromMe += tally.raidedFromMe;
        mine.raidedByMe += tally.raidedByMe;
        mine.stuck += tally.stuck;
        mine.atHome += tally.atHome;
        tally.failures.forEach((n, reason) => failures.set(reason, (failures.get(reason) || 0) + n));
        const robot = game.arena.robots[me];
        if (!(robot.isAlive && robot.pos.x === robot.nest.x && robot.pos.y === robot.nest.y)) {
            mine.notHome++;
            if (robot.isAlive)
                mine.lostAway += robot.stats.worth;
        }
        const errorLines = (game.fullLogs[me] || []).filter(line => /^Program (error|stopped)/.test(line.entry));
        const seen = game.scanData[me].scanTime;
        mine.seen.push(Math.round(100 * seen.reduce((sum, column) => sum + column.filter(t => t >= 0).length, 0) / (seen.length * (seen[0] || []).length || 1)));
        mine.errors += errorLines.reduce((sum, line) => sum + line.count, 0);
        if (!mine.firstError && errorLines.length)
            mine.firstError = shorten(errorLines[0].entry, 300);
    }
    // For a longer test, play the earlier version on the maps it hasn't been
    // tested on yet, so the two can be compared battle by battle.
    if (previous && mine.scores.length === count && previous.scores.length < count) {
        const from = previous.scores.length + 1;
        for (let n = from; n <= count; n++) {
            show(`${escapeHtml(shownName)} vs ${escapeHtml(opponent)}: playing your earlier version on the extra maps, for the comparison (${n - from + 1} of ${count - from + 1})…`, false);
            const setup = await setUp(n, previous.code);
            if (setup === 'stopped') {
                stopped();
                return;
            }
            if (!setup)
                break;
            const { game, me } = setup;
            let ticks = 0;
            while (game.gameTime > 0) {
                await game.run(false);
                if (++ticks % 250 === 0)
                    await new Promise(r => setTimeout(r, 0));
                if (runID != gameRunID) {
                    game.stop();
                    stopped();
                    return;
                }
            }
            game.stop();
            const scores = game.arena.robots.map((r, i) => game.arena.getScore(i));
            previous.scores.push(scores[me]);
            previous.won.push(winShare(scores, me));
        }
    }
    rng.setSeed(Date.now());
    show(`${escapeHtml(shownName)} vs ${escapeHtml(opponent)}: ${mine.scores.length} battles`, true);
    if (mine.scores.length === count) {
        try {
            const saved = JSON.parse(localStorage.getItem('advolition.matchups') || '{}') || {};
            const failedTotal = [...failures.values()].reduce((a, b) => a + b, 0);
            const result = { code: code, scores: mine.scores, won: mine.won, failed: failedTotal / Math.max(1, mine.scores.length), seen: mine.seen, time: Date.now() };
            // This version goes first (keeping the longer test if this code was tested before);
            // the earlier versions follow, the previous one perhaps longer now.
            const old = tested >= 0 ? versions[tested] : null;
            const latest = old && old.scores.length > count ? old : result;
            saved[key] = { versions: [latest, ...versions.filter(v => v.code !== code)].slice(0, MATCHUP_KEEP) };
            localStorage.setItem('advolition.matchups', JSON.stringify(saved));
        }
        catch (e) { /* storage unavailable: no comparison next time */ }
    }
    if (lastGame) {
        lastGame.draw();
        showFeed(lastGame);
    }
    if (testRunID === runID) {
        testRunID = -1;
        updateArenaControls();
    }
}
