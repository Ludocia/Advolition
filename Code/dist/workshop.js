"use strict";
/**
 * The workshop: the staging area where players load up to four robots (from card
 * images or script files), review and edit their code, save them as new cards,
 * and then start a battle in the arena.
 */
var Workshop;
(function (Workshop) {
    Workshop.SLOT_COUNT = 4;
    const STORAGE_KEY = 'advolition-workshop-v1';
    // Where robots were saved when the workshop was called the shop, and before that the pit.
    const OLD_STORAGE_KEYS = ['advolition-shop-v1', 'advolition-pit-v1'];
    let slots = [];
    // The same robot in Python, with the Python library's one-line steps.
    const PY_TEMPLATE = `# A new Python robot. It already works: it explores, picks up items, brings
# them home, fights when it would win and runs when it wouldn't. Change it to
# make it your own.
#
# To rename it, change the @name line below. The name is shown in battles
# and on its card.
#
# @name MyPyRobot
# @description Describe what your robot does. This text appears on its card.
# @designer Your name
# @version 0.1
#
# Each turn, run(my) goes through the steps below in order and does the
# first one that applies. Each step returns an action, or None when it
# doesn't apply. The helpers (best_item, go_to, has_time and so on) are in
# How to play, under "Helpers", and in the Helpers panel.

from advolition import *

memory = Memory()   # remembers where we were shot from, and failed Takes
turns = 0


def run(my):
    global turns
    memory.update(my)
    turns = turns + 1
    robot = me(my)

    # Step 1. Gear up: equip the starting kit.
    action = gear_up(my)
    if action:
        return action

    # Step 2. Fight back if we were just shot and would win; otherwise run.
    action = fire_back(my, memory)
    if action:
        return action
    fleeing = memory.was_just_hit(my)

    # Step 3. Time to go home? Items only score once they're on the nest.
    if time_to_go_home(my):
        return go_to(my, home(my), 'home')

    # Step 4. Bank: at home, drop what we carry.
    action = bank(my)
    if action:
        return action

    # Step 5. Pick up a valuable item on this tile, if there's time to bring it home.
    action = pick_up_here(my, memory=memory, extra_check=lambda item: has_time(my, here(my), item['stats']['bulk']))
    if action:
        return action

    # Step 6. Look around every few turns (the map only updates when we scan).
    if turns % 6 == 1:
        return Scan()

    # Step 7. Go home when hurt, fleeing, or carrying enough.
    hands_full = len(robot['items']) >= robot['stats']['maxCarry']
    if fleeing or robot['stats']['armor'] < 30 or carried_worth(my) >= 60 or hands_full:
        return Scan() if at_home(my) else go_to(my, home(my), 'home')

    # Step 8. Collect: the best item we know of, away from where we were shot.
    best = best_item(my, memory=memory, avoid=lambda x, y: memory.is_dangerous(my, x, y))
    if best is not None and has_time(my, best['pos'], best['item']['stats']['bulk']):
        return go_to(my, best['pos'], best['item']['name'])

    # Step 9. Explore the nearest edge of the map we've seen, then patrol.
    target = explore_target(my)
    if target is not None and target == here(my):
        return Scan()
    if target is not None and has_time(my, target):
        return go_to(my, target, 'explore')

    # Nothing worth the trip: wait at home.
    return Scan() if at_home(my) else go_to(my, home(my), 'home')


# Ideas to try:
# - Raid: best_item(my, raid=True, memory=memory) also finds unlocked items
#   on other nests.
# - Defend your nest: put "or relock(my)" after bank(my) in step 4.
# - Hub prizes: ticks_until_hub_prize(my) and hub_center(my) say when and
#   where the next one appears.
`;
    // A minimal robot to start from.
    const TEMPLATE = `// A new robot. It already works: it explores, picks up items, brings them
// home, fights when it would win and runs when it wouldn't. Change it to
// make it your own.
//
// To rename it, change the @name line below. The name is shown in battles
// and on its card.
//
// @name MyRobot
// @description Describe what your robot does. This text appears on its card.
// @designer Your name
// @version 0.1
//
// Each turn, run() goes through the steps below in order and does the first
// one that applies. To change how your robot plays, change a step, or add
// your own. The helpers it uses (findItems, duel, patrolTarget and so on)
// are listed in the Helpers panel (the Helpers button above) and in
// How to play ("Helpers").

class MyRobot extends Program {
    constructor() {
        super();
        this.memory = new Memory();   // remembers where we were shot from, and failed Takes
        this.turns = 0;
    }

    run(myData) {
        this.memory.update(myData);
        this.turns++;
        const me = myData.robots[myData.myID];
        const here = new Vector(me.pos.x, me.pos.y);
        const home = new Vector(me.nest.x, me.nest.y);
        const atHome = here.isEqualTo(home);
        const loot = lootItems(myData);

        // Step 1. Gear up: equip the starting kit.
        for (const name of ['Scanner', 'Armor', 'Blaster']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // Step 2. Fight back, or run. If we were just shot and can see the
        // shooter, fire back if we'd win the duel. Otherwise head home, where
        // our armor repairs.
        let fleeing = false;
        if (this.memory.wasJustHit(myData)) {
            const shooter = myData.robots[me.lastHit.attackerID];
            if (me.lastHit.from && shooter && duel(myData, shooter).iWin && canHit(myData, me.lastHit.from)) {
                return new Attack(new Vector(me.lastHit.from.x, me.lastHit.from.y));
            }
            fleeing = true;
        }

        // Step 3. Time to go home? Items only score once they're on the nest,
        // so allow for the walk (with some to spare). From here on, we only
        // go somewhere if there's time to get there and back (hasTime).
        const hasTime = (target, extraBulk = 0) => timeForTrip(myData, target, extraBulk) * 1.3 + 100 < myData.gameTime;
        if (!atHome && myData.gameTime < ticksToReach(myData, home, true) * 1.5 + 100) return this.goTo(myData, home, 'home');

        // Step 4. Bank: at home, drop everything we're carrying.
        if (atHome && loot.length > 0) return new Drop(loot[0].name);

        // Step 5. Pick up a valuable item on this tile, if we're allowed to
        // (and a Take here hasn't just failed: the nest may be locked).
        const itemHere = myData.itemMap[here.x][here.y].find(i => i.stats.worth > 0 && canTake(myData, here.x, here.y, i));
        if (!atHome && itemHere && hasTime(here, itemHere.stats.bulk) && !this.memory.takeFailedAt(myData, here.x, here.y) && me.items.length < me.stats.maxCarry) return new Take(itemHere.name);

        // Step 6. Look around every few turns (the map only updates when we scan).
        if (this.turns % 6 === 1) return new Scan();

        // Step 7. Go home when hurt, fleeing, or carrying enough.
        if (fleeing || me.stats.armor < 30 || carriedWorth(myData) >= 60 || me.items.length >= me.stats.maxCarry) {
            return atHome ? new Scan() : this.goTo(myData, home, 'home');
        }

        // Step 8. Collect: the best item we know of (worth per step), keeping
        // away from where we were recently shot from, and from tiles where a
        // Take just failed.
        const best = bestItem(myData, { memory: this.memory, avoid: (x, y) => this.memory.isDangerous(myData, x, y) });
        if (best && hasTime(best.pos, best.item.stats.bulk)) return this.goTo(myData, best.pos, best.item.name);

        // Step 9. Explore: the nearest edge of the map we've seen. Standing on
        // it? Scan to see what's beyond.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
        if (edge && edge.isEqualTo(here)) return new Scan();
        if (edge && hasTime(edge)) return this.goTo(myData, edge, 'explore');

        // Step 10. Patrol: new items keep appearing, so go and look at the
        // places we haven't seen for longest.
        const patrol = patrolTarget(myData);
        if (patrol && hasTime(patrol)) return this.goTo(myData, patrol, 'patrol');

        // Nothing worth the trip: wait at home.
        return atHome ? new Scan() : this.goTo(myData, home, 'home');
    }

    // One step toward the target: around other robots if we can, otherwise
    // straight through, otherwise through tiles we haven't scanned.
    goTo(myData, target, note) {
        this.show(target, note);   // draws the route and note in the arena (Show plans)
        // Walk around other robots, unless that's a long way round (they'll
        // probably move) and we haven't just bumped into one; then straight
        // through; then through unseen tiles.
        const me = myData.robots[myData.myID];
        if (me.lastAction && me.lastAction.command === 'move' && me.lastAction.status === 'failed') this.bumpedAt = myData.gameTime;
        const justBumped = this.bumpedAt !== undefined && this.bumpedAt - myData.gameTime < 100;
        const around = findPath(myData, target, false, true), direct = findPath(myData, target);
        let route = around.length > 0 && (direct.length === 0 || justBumped || around.length <= direct.length + 6) ? around : direct;
        if (route.length === 0) route = findPath(myData, target, true);
        return route.length > 0 ? new Move(route[0]) : new Scan();
    }
}

// Ideas to try:
// - Raid: bestItem(myData, { raid: true, memory: this.memory }) also finds
//   unlocked items on other nests.
// - Defend your nest: at home, expiringItems(myData) lists banked items whose
//   lock is about to run out. Take one with its index, then Drop it, to lock
//   it again: new Take(e.item.name, e.index).
// - Hub prizes: ticksUntilHubPrize(myData) and hubCenter(myData) say when and
//   where the next one appears.
// - Hunt: otherRobots(myData) lists robots you've seen; duel() says who'd win.
//   Destroying a robot carrying loot earns a bounty (not on its own nest:
//   check isOnOwnNest).

new MyRobot();
`;
    // ------------------------------------------------------------------------
    // Saving slots between visits (in this browser only).
    // ------------------------------------------------------------------------
    function save() {
        const message = document.getElementById('workshop-message');
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
            if (message && message.dataset.storage) {
                message.textContent = '';
                delete message.dataset.storage;
            }
        }
        catch (e) {
            // Out of room (or storage is off). Remove the old copy so a reload
            // doesn't bring back robots from before, and say so.
            try {
                [STORAGE_KEY, ...OLD_STORAGE_KEYS].forEach(key => localStorage.removeItem(key));
            }
            catch (e2) { /* storage unavailable */ }
            if (message) {
                message.textContent = "Your robots are too big to remember in this browser, so they won't be here after a reload. Save them as cards or scripts to keep them.";
                message.dataset.storage = '1';
            }
        }
    }
    function restore() {
        slots = [];
        for (let i = 0; i < Workshop.SLOT_COUNT; i++)
            slots.push({ code: null, source: '' });
        try {
            const stored = [STORAGE_KEY, ...OLD_STORAGE_KEYS].map(key => localStorage.getItem(key)).find(value => value);
            const saved = JSON.parse(stored || '[]');
            if (Array.isArray(saved))
                saved.slice(0, Workshop.SLOT_COUNT).forEach((s, i) => {
                    if (s && typeof s.code === 'string')
                        slots[i] = { code: s.code, source: String(s.source || '') };
                });
        }
        catch (e) { /* nothing saved, or storage unavailable */ }
    }
    // ------------------------------------------------------------------------
    // Building the slot panels.
    // ------------------------------------------------------------------------
    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls)
            e.className = cls;
        if (text !== undefined)
            e.textContent = text;
        return e;
    };
    const views = [];
    function buildSlot(i) {
        const root = el('div', 'slot');
        const head = el('div', 'slot-head');
        const number = el('span', 'slot-number', `${i + 1}`);
        const name = el('span', 'slot-name');
        const source = el('span', 'slot-source');
        head.append(number, name, source);
        const body = el('div', 'slot-body');
        const cardBox = el('div', 'slot-card-box');
        // The card image shows both sides; the slot shows one at a time, and
        // clicking turns the card over.
        const cardView = el('button', 'card-view');
        cardView.type = 'button';
        cardView.title = 'Turn the card over';
        cardView.setAttribute('aria-label', `Turn over the card in slot ${i + 1}`);
        const card = el('canvas', 'slot-card');
        cardView.append(card);
        cardView.onclick = () => cardView.classList.toggle('back');
        const placeholder = el('div', 'slot-placeholder', 'Drop a card image or a script (.js or .py) here, or use Load.');
        cardBox.append(cardView, placeholder);
        const side = el('div', 'slot-side');
        const status = el('div', 'slot-status');
        const actions = el('div', 'slot-actions');
        const fileLabel = el('label', 'button', 'Load card or script');
        const file = el('input');
        file.type = 'file';
        file.accept = 'image/*,.js,.py,.txt,text/javascript,text/x-python,text/plain';
        file.className = 'visually-hidden'; // still reachable with Tab, unlike `hidden`
        fileLabel.append(file);
        const newButton = el('button', '', 'New robot');
        newButton.title = 'Start a new Python robot from a template';
        const newJavaScript = el('button', '', 'New JavaScript robot');
        const reviewButton = el('button', '', 'Review code');
        const saveCard = el('button', '', 'Save as card');
        const saveScript = el('button', '', 'Save script');
        const clear = el('button', 'danger', 'Clear');
        // Test against one sample robot (see runMatchup in main.ts).
        const test = el('select', 'slot-test');
        test.setAttribute('aria-label', `Test the robot in slot ${i + 1} against a sample robot`);
        test.title = `${MATCHUP_LABEL}: plays 10 battles against the robots you pick, on the same maps every time, and shows where your robot's points went.`;
        test.append(new Option(`${MATCHUP_LABEL}…`, ''));
        for (const [file, label] of OPPONENTS)
            test.append(new Option(label, file));
        actions.append(fileLabel, newButton, newJavaScript, reviewButton, saveCard, saveScript, test, clear);
        side.append(status, actions);
        body.append(cardBox, side);
        const review = el('div', 'slot-review');
        review.hidden = true;
        const editor = el('textarea', 'slot-editor');
        editor.spellcheck = false;
        editor.setAttribute('aria-label', `Code for slot ${i + 1}`);
        const reviewBar = el('div', 'slot-review-bar');
        const apply = el('button', 'primary', 'Apply changes');
        const hint = el('span', 'hint', 'Read the code before it fights. Edits apply to this slot; save it as a new card to share them. Tab indents; press Esc, then Tab, to leave the editor.');
        // A wider editor (the slot takes the whole row) and larger code text, for
        // small screens and projectors. Both are remembered in this browser.
        const wide = el('button', '', 'Wide editor');
        wide.title = 'Give this robot\'s code the whole width of the page';
        wide.setAttribute('aria-pressed', 'false');
        wide.onclick = () => {
            const on = !root.classList.contains('wide');
            root.classList.toggle('wide', on);
            wide.setAttribute('aria-pressed', String(on));
            wide.textContent = on ? 'Narrow editor' : 'Wide editor';
        };
        const bigger = el('button', '', 'Larger text');
        bigger.title = 'Make the code text larger (for every slot)';
        bigger.onclick = () => {
            const on = !document.body.classList.contains('big-code');
            document.body.classList.toggle('big-code', on);
            try {
                localStorage.setItem('advolition.bigCode', on ? '1' : '');
            }
            catch (e) { /* not remembered */ }
            document.querySelectorAll('.slot-review-bar .text-size').forEach(b => b.textContent = on ? 'Smaller text' : 'Larger text');
            document.querySelectorAll('.slot-editor').forEach(e => CodeEditor.refresh(e));
        };
        bigger.classList.add('text-size');
        if (document.body.classList.contains('big-code'))
            bigger.textContent = 'Smaller text';
        reviewBar.append(apply, wide, bigger, hint);
        // Apply sits above the editor, where it can be seen without scrolling.
        review.append(reviewBar, CodeEditor.attach(editor));
        // Say so when the editor holds changes that aren't applied yet.
        editor.addEventListener('input', () => {
            const now = !!slots[i].code && editor.value !== views[i].shown;
            const pending = apply.classList.contains('pending');
            if (now && !pending)
                setStatus(i, 'You have changes that aren\'t applied yet. Press Apply changes (Start battle, Test against and saving apply them too).', '');
            apply.classList.toggle('pending', now);
        });
        root.append(head, body, review);
        // Loading
        file.onchange = () => { if (file.files && file.files[0])
            loadFile(i, file.files[0]); file.value = ''; };
        // Only file drags are handled here, so text can still be dragged within the editor.
        const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
        root.addEventListener('dragover', (e) => { if (!hasFiles(e))
            return; e.preventDefault(); root.classList.add('drop'); });
        root.addEventListener('dragleave', () => root.classList.remove('drop'));
        root.addEventListener('drop', (e) => {
            root.classList.remove('drop');
            if (!hasFiles(e))
                return;
            e.preventDefault();
            const f = e.dataTransfer && e.dataTransfer.files[0];
            if (f)
                loadFile(i, f);
        });
        newButton.onclick = () => {
            if (slots[i].code && !confirm('Replace the robot in this slot with a new robot?'))
                return;
            setSlot(i, PY_TEMPLATE, 'New robot', 'A new robot from the template. Edit its code below. Python starts the first time it battles, which takes a few seconds.');
            openReview(i, true);
        };
        newJavaScript.onclick = () => {
            if (slots[i].code && !confirm('Replace the robot in this slot with a new JavaScript robot?'))
                return;
            setSlot(i, TEMPLATE, 'New JavaScript robot', 'A new JavaScript robot from the template. Edit its code below.');
            openReview(i, true);
        };
        // Reviewing and editing
        reviewButton.onclick = () => openReview(i, !!review.hidden);
        apply.onclick = () => applyEdits(i);
        // Saving
        saveCard.onclick = () => saveAsCard(i);
        test.onchange = () => {
            const file = test.value;
            test.value = '';
            if (!file || !slots[i].code)
                return;
            applyEdits(i);
            const code = slots[i].code;
            runMatchup(Cards.describe(code).name, code, file);
        };
        saveScript.onclick = () => {
            if (editor.value !== views[i].shown && slots[i].code)
                applyEdits(i); // save what's in the editor
            const code = slots[i].code;
            if (!code)
                return;
            const ext = SandboxedBot.isPython(code) ? 'py' : 'js';
            download(new Blob([code], { type: ext === 'py' ? 'text/x-python' : 'text/javascript' }), `${fileName(code)}.${ext}`);
            setStatus(i, `Script saved as ${fileName(code)}.${ext} (in your downloads).`, 'ok');
        };
        clear.onclick = () => { if (confirm('Remove this robot from the workshop?'))
            clearSlot(i); };
        return { root, name, source, status, card, placeholder, review, editor, reviewButton, saveCard, saveScript, clear, test, shown: '' };
    }
    function applyEdits(i) {
        const code = views[i].editor.value;
        if (!code.trim()) {
            setStatus(i, 'The code is empty, so nothing was applied (your robot is still here). To remove the robot, use Clear.', 'error');
            return;
        }
        const changed = code !== slots[i].code, edited = changed || / \(edited\)$/.test(slots[i].source);
        setSlot(i, code, slots[i].source.replace(/ \(edited\)$/, '') + (edited ? ' (edited)' : ''), changed ? 'Changes applied.' : 'No changes to apply; checked the code again.', 'ok', true);
    }
    // What the lint says about one line of the code, as " (…)", or ''.
    // With skipFieldNames, leaves out the wrong-case field warnings (when the
    // error already says field names are case-sensitive).
    function lintAt(code, line, skipFieldNames = false) {
        if (!line)
            return '';
        const found = SandboxedBot.lint(code, itemNames()).filter(l => l.line === line && !(skipFieldNames && /field names are case-sensitive/.test(l.message))).map(l => l.message);
        return found.length ? ' ' + found.join(' ') : '';
    }
    // The message to show once a Python robot's check finds no problem.
    let afterCheck = [];
    // Which slots hold a robot that can't battle (its code has an error, or
    // doesn't create a program).
    let broken = [];
    // Checks that a slot's robot can battle, the way a battle loads it: first
    // for a syntax error (with its line, which is selected in the editor when
    // asked), then by loading it in a sandbox, which also catches a file that
    // doesn't end by creating the program. The code is kept either way.
    async function checkProgram(i, showLine, trial = showLine) {
        const change = changes[i], code = slots[i].code;
        broken[i] = false;
        if (!code)
            return;
        const error = await SandboxedBot.findSyntaxError(code);
        if (changes[i] !== change)
            return;
        if (error) {
            broken[i] = true;
            setStatus(i, `Line ${error.line}: ${error.message}. This robot can't battle until that's fixed.`, 'error');
            if (showLine && !views[i].review.hidden)
                CodeEditor.goToLine(views[i].editor, error.line);
        }
        else {
            try {
                (await SandboxedBot.load(code)).stop();
                // After Apply, play a short trial so mistakes that only show up
                // when the code runs (a misspelled name, say) are caught here.
                if (trial) {
                    const problem = await trialRun(code);
                    if (changes[i] !== change)
                        return;
                    const at = problem && problem.entry.match(/on line (\d+)/);
                    if (at && showLine && !views[i].review.hidden)
                        CodeEditor.goToLine(views[i].editor, Number(at[1]));
                    const waiting = afterCheck[i];
                    afterCheck[i] = null;
                    if (!problem && waiting)
                        setStatus(i, waiting.message, waiting.kind);
                    if (problem)
                        setStatus(i, `${showLine ? 'Applied' : 'Loaded'}, but in a short trial run your robot hit an error: ${problem.entry}${/[.?!]$/.test(problem.entry) ? '' : '.'}${problem.hint}${lintAt(code, at ? Number(at[1]) : 0, /case-sensitive/.test(problem.entry))} ` +
                            (problem.entry.startsWith('Program stopped')
                                ? 'A robot whose turn takes that long is stopped and does nothing for the rest of the battle. Look for a loop that never ends.'
                                : 'It can still battle, but it does nothing on every turn the error happens. The robot\'s log in the arena shows it too.'), 'error');
                }
                else if (changes[i] === change && afterCheck[i]) {
                    setStatus(i, afterCheck[i].message, afterCheck[i].kind);
                    afterCheck[i] = null;
                }
            }
            catch (e) {
                if (changes[i] !== change)
                    return;
                afterCheck[i] = null;
                broken[i] = true;
                const text = e instanceof Error ? e.message : String(e);
                const line = text.match(/on line (\d+)/);
                const hint = SandboxedBot.loadHint(text);
                setStatus(i, `This robot can't battle because ${text}${/[.?!:]$/.test(text) ? '' : '.'}${hint ? ' ' + hint : ''}${lintAt(code, line ? Number(line[1]) : 0)}`, 'error');
                // A Python program's errors are found when it loads, with their line.
                const at = text.match(/on line (\d+)/);
                if (at && showLine && !views[i].review.hidden)
                    CodeEditor.goToLine(views[i].editor, Number(at[1]));
            }
        }
        updateBattleButton();
        updateSaveCard(i);
    }
    // The trial run in progress, if any. Battles share the game's random
    // numbers with it, so a battle or test waits for it to finish first (a
    // trial running alongside a test used to change the test's maps).
    let trial = Promise.resolve();
    const checks = new Set(); // program checks under way (each may start a trial)
    // The language of the robot being edited (for the Helpers panel), if any.
    function editingLanguage() {
        const open = views.findIndex((v, i) => v && !v.review.hidden && slots[i] && slots[i].code);
        const i = open >= 0 ? open : slots.findIndex(s => s && s.code);
        return i < 0 ? undefined : SandboxedBot.isPython(slots[i].code) ? 'python' : 'javascript';
    }
    Workshop.editingLanguage = editingLanguage;
    function trialsDone() { return Promise.all([...checks, trial].map(p => p.catch(() => null))); }
    Workshop.trialsDone = trialsDone;
    // A simple opponent for trial runs, so mistakes in code about other robots
    // show up too: it wanders to random places, scanning now and then.
    const TRIAL_OPPONENT = `class Wanderer extends Program {
    run(myData) {
        if (!this.goal || !(this.steps-- > 0)) {
            this.steps = 30;
            this.goal = { x: Math.floor(Math.random() * myData.mapSize.x), y: Math.floor(Math.random() * myData.mapSize.y) };
            return new Scan();
        }
        const path = findPath(myData, this.goal, true);
        if (path.length === 0) { this.goal = null; return new Scan(); }
        return new Move(path[0]);
    }
}
new Wanderer();`;
    // Plays the robot for 1,000 ticks against a wandering opponent and returns its first program error, if any.
    function trialRun(code) {
        const run = trial.then(() => playTrial(code));
        trial = run.catch(() => null);
        return run;
    }
    async function playTrial(code) {
        const state = rng.getState(); // put the random numbers back as they were afterwards
        rng.setSeed(4242);
        const game = new Game(new GaiaData(), 10000);
        try {
            game.addRobot(await SandboxedBot.load(code, 1), 'Trial', false);
            game.addRobot(await SandboxedBot.load(TRIAL_OPPONENT, 2), 'Wanderer', false);
            for (let tick = 0; tick < 1000 && game.gameTime > 0; tick++) {
                await game.run(false);
                const error = (game.fullLogs[0] || []).find(line => /^Program (error|stopped)|failed: (not a valid action|unknown command)/.test(line.entry));
                if (error) {
                    const hint = SandboxedBot.runtimeHint(error.entry, code);
                    return { entry: error.entry, hint: hint ? ' ' + hint : '' };
                }
            }
            return null;
        }
        catch (e) {
            return null;
        }
        finally {
            game.stop();
            rng.setState(state);
        }
    }
    // A robot that can't battle can't be saved as a card (fix it first).
    function updateSaveCard(i) {
        const v = views[i];
        if (!v || !slots[i].code)
            return;
        const noCard = !!v.card.parentElement.hidden;
        v.saveCard.disabled = noCard || !!broken[i];
        v.saveCard.title = broken[i] ? "This robot can't battle yet, so it can't be saved as a card." : '';
        v.test.disabled = !!broken[i];
    }
    /**
     * Applies any code edits that haven't been applied yet, so a battle never
     * runs older code than the workshop shows. Returns the slot numbers changed.
     */
    function applyPendingEdits() {
        const changed = [];
        views.forEach((v, i) => {
            if (slots[i].code && v.editor.value !== v.shown) {
                applyEdits(i);
                changed.push(i + 1);
            }
        });
        return changed;
    }
    Workshop.applyPendingEdits = applyPendingEdits;
    function openReview(i, open) {
        const v = views[i];
        v.review.hidden = !open || !slots[i].code;
        v.reviewButton.textContent = v.review.hidden ? 'Review code' : 'Hide code';
        if (!v.review.hidden)
            showCode(v, slots[i].code || '', false); // keeps unapplied edits
    }
    // Puts code in a slot's editor. Unless `replace` is set, edits that haven't
    // been applied are kept.
    function showCode(v, code, replace) {
        if (!replace && v.editor.value !== v.shown)
            return;
        v.shown = code;
        v.review.querySelector('.slot-review-bar .primary')?.classList.remove('pending');
        if (v.editor.value === code)
            return; // keeps the reader's place after "Apply changes"
        v.editor.value = code;
        CodeEditor.refresh(v.editor);
    }
    // The game's item names, for spotting a misspelled one in a program.
    let knownItems = [];
    function itemNames() {
        if (!knownItems.length) {
            const world = new GaiaData();
            knownItems = [...world.items, ...world.treasures].map(item => item.name);
        }
        return knownItems;
    }
    function setStatus(i, text, kind = '') {
        const s = views[i].status;
        s.textContent = text;
        s.className = 'slot-status' + (kind ? ' ' + kind : '');
    }
    // Redraws a slot from its code.
    // Each slot's border shows the colour its robot will have in a battle
    // (see Cards.battleHues): a robot moves off its card colour only when an
    // earlier slot's robot already has one too close to it.
    function refreshHues() {
        const filled = slots.map((s, i) => i).filter(i => slots[i].code);
        const hues = Cards.battleHues(filled.map(i => Cards.hueOf(slots[i].code)));
        filled.forEach((i, k) => { if (views[i])
            views[i].root.style.setProperty('--slot-hue', `${hues[k]}`); });
    }
    async function render(i) {
        const v = views[i], slot = slots[i];
        const filled = !!slot.code;
        v.root.classList.toggle('empty', !filled);
        v.reviewButton.disabled = v.saveCard.disabled = v.saveScript.disabled = v.clear.disabled = v.test.disabled = !filled;
        if (!slot.code) {
            v.name.textContent = 'Empty slot';
            v.source.textContent = '';
            v.card.parentElement.hidden = true;
            v.placeholder.hidden = false;
            v.placeholder.textContent = 'Drop a card image or a script (.js or .py) here, or use Load.';
            v.review.hidden = true;
            v.reviewButton.textContent = 'Review code';
            v.root.style.removeProperty('--slot-hue');
            refreshHues();
            return;
        }
        const info = Cards.describe(slot.code);
        v.name.textContent = info.name;
        v.source.textContent = slot.source;
        refreshHues();
        showCode(v, slot.code, true); // new code replaces the editor's
        try {
            await Cards.draw(v.card, slot.code);
            v.card.parentElement.hidden = false;
            v.placeholder.hidden = true;
            updateSaveCard(i);
        }
        catch (e) {
            // Too big for a card: it can still battle, it just can't be saved as one.
            v.card.parentElement.hidden = true;
            v.placeholder.hidden = false;
            v.placeholder.textContent = e instanceof Error ? e.message : String(e);
            v.saveCard.disabled = true;
        }
    }
    // Counts changes to each slot, so a file that finishes loading after the
    // slot has changed again (another file, Clear, Apply) is ignored.
    const changes = [];
    // `showLine` selects the line of a syntax error in the editor; `trial` plays
    // a short trial run to catch errors that only show up when the code runs.
    function setSlot(i, code, source, message, kind = 'ok', showLine = false, trial = showLine) {
        changes[i] = (changes[i] || 0) + 1;
        broken[i] = false;
        // A lone half of a surrogate pair can't be stored on a card (it becomes
        // U+FFFD), so replace it here, keeping the slot and its card the same.
        if (typeof code.toWellFormed === 'function')
            code = code.toWellFormed();
        slots[i] = { code, source };
        save();
        // A card field the game doesn't know is probably misspelled (@nmae), and
        // some mistakes in the code show before it runs (new drop, 'Scaner').
        const warnings = Cards.fieldWarnings(code);
        const lint = SandboxedBot.lint(code, itemNames());
        lint.slice(0, 3).forEach(l => warnings.push(`Line ${l.line}: ${l.message}`));
        if (lint.length > 3)
            warnings.push(`(and ${lint.length - 3} more like this)`);
        if (warnings.length && kind === 'ok') {
            message = message.replace(/\.$/, '') + ', but check this: ' + warnings.join(' ');
            kind = 'warn';
        }
        else
            for (const warning of warnings)
                message += ' ' + warning;
        // A Python robot takes a moment to check (Python starts first), so say
        // so, and give the result once the check is done: "Changes applied."
        // first and an error a second later is easy to miss.
        if (SandboxedBot.isPython(code) && kind !== 'error') {
            afterCheck[i] = { message, kind };
            setStatus(i, 'Checking your Python code (the first time, Python takes a few seconds to start)…');
        }
        else {
            afterCheck[i] = null;
            setStatus(i, message, kind);
        }
        if (lint.length && showLine && !views[i].review.hidden)
            CodeEditor.goToLine(views[i].editor, lint[0].line);
        render(i);
        updateBattleButton();
        const check = checkProgram(i, showLine, trial);
        checks.add(check);
        check.finally(() => checks.delete(check));
    }
    function clearSlot(i) {
        changes[i] = (changes[i] || 0) + 1;
        broken[i] = false;
        slots[i] = { code: null, source: '' };
        save();
        setStatus(i, '');
        render(i);
        updateBattleButton();
    }
    // ------------------------------------------------------------------------
    // Loading cards and scripts.
    // ------------------------------------------------------------------------
    // A robot script defines a class that extends Program, or a plain function
    // run(myData), or is a Python robot (def run(my)).
    function looksLikeRobot(text) {
        return /extends\s+Program/.test(text) || /\bfunction\s+run\s*\(/.test(text) || SandboxedBot.isPython(text);
    }
    Workshop.looksLikeRobot = looksLikeRobot;
    async function loadFile(i, file) {
        const change = changes[i] = (changes[i] || 0) + 1;
        const stale = () => changes[i] !== change;
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
            setStatus(i, `Reading ${file.name}…`);
            let image;
            try {
                image = await createImageBitmap(file);
            }
            catch (e) {
                if (!stale())
                    setStatus(i, `${file.name} couldn't be opened as an image.`, 'error');
                return;
            }
            const result = await Cards.read(image);
            if (stale())
                return;
            if (!result.ok) {
                setStatus(i, `${file.name}: ${result.reason}`, 'error');
                return;
            }
            const repaired = result.fixed ? ` ${result.fixed} damaged bytes were repaired.` : '';
            setSlot(i, result.code, `Card: ${file.name}`, `Code read from the card.${repaired} Review it below before battling.`, 'ok', false, true);
            openReview(i, true);
        }
        else {
            const text = await file.text();
            if (stale())
                return;
            if (!looksLikeRobot(text)) {
                setStatus(i, `${file.name} doesn't look like a robot script: it should define a class that extends Program, or a function run(myData) (in Python: def run(my):).`, 'error');
                return;
            }
            setSlot(i, text, `Script: ${file.name}`, 'Script loaded.', 'ok', false, true);
        }
    }
    /** Loads the sample robots into empty slots (needs the game to be served from a website). */
    const MATCHUP_LABEL = 'Test against';
    const OPPONENTS = [
        ['gatherer.js', 'Gatherer (collector)'], ['sentinel.js', 'Sentinel (guard)'], ['prospector.js', 'Prospector (treasure hunter)'],
        ['pirate.js', 'Pirate (raider)'], ['bounty-hunter.js', 'Bounty Hunter (fighter)'], ['bulwark.js', 'Bulwark (defender)'],
        ['sprinter.js', 'Sprinter (speedster)'],
        ['gatherer.js,prospector.js,bounty-hunter.js', 'Gatherer + Prospector + Bounty Hunter'],
    ];
    // Python lessons first; the JavaScript versions play exactly the same.
    Workshop.LESSONS = [
        { file: 'lesson0-first-steps.py', title: '0. First steps: plain Python' },
        { file: 'lesson1-explorer.py', title: '1. Explorer: scan and explore' },
        { file: 'lesson2-collector.py', title: '2. Collector: take items, bank them' },
        { file: 'lesson3-patroller.py', title: '3. Patroller: find new items' },
        { file: 'lesson4-timekeeper.py', title: '4. Timekeeper: be home at the end' },
        { file: 'lesson5-survivor.py', title: '5. Survivor: fight or run' },
        { file: 'lesson6-strategist.py', title: '6. Strategist: raid, defend, race' },
        { file: 'python:starter.py', title: 'Starter: a first robot from one-line steps' },
        { file: 'lesson0-first-steps.js', title: 'JavaScript 0. First steps: plain JavaScript' },
        { file: 'lesson1-explorer.js', title: 'JavaScript 1. Explorer' },
        { file: 'lesson2-collector.js', title: 'JavaScript 2. Collector' },
        { file: 'lesson3-patroller.js', title: 'JavaScript 3. Patroller' },
        { file: 'lesson4-timekeeper.js', title: 'JavaScript 4. Timekeeper' },
        { file: 'lesson5-survivor.js', title: 'JavaScript 5. Survivor' },
        { file: 'lesson6-strategist.js', title: 'JavaScript 6. Strategist' },
    ];
    // Loads a tutorial lesson into the first empty slot and opens its code.
    async function loadLesson(file) {
        const lesson = Workshop.LESSONS.find(l => l.file === file);
        if (!lesson)
            return;
        const message = document.getElementById('workshop-message');
        const i = slots.findIndex(s => !s.code);
        if (i < 0) {
            if (message)
                message.textContent = 'All four slots are full. Clear one to load a tutorial lesson.';
            return;
        }
        try {
            const python = file.startsWith('python:');
            const response = await fetch(python ? `Python/examples/${file.slice('python:'.length)}` : `Samples/tutorial/${file}`);
            if (!response.ok)
                throw new Error(response.statusText);
            const code = await response.text();
            if (python)
                setSlot(i, code, 'Example: Starter', 'Example robot loaded. Python starts the first time it battles, which takes a few seconds. Read the notes at the top of its code.');
            else {
                const js = file.endsWith('.js');
                setSlot(i, code, `Tutorial: lesson ${file.charAt(6)}${js ? ' (JavaScript)' : ''}`, 'Tutorial lesson loaded. Read the notes at the top of its code, then try the ideas under TRY THIS.' + (js ? '' : ' Python starts the first time it battles, which takes a few seconds.'));
            }
            openReview(i, true);
            if (message)
                message.textContent = '';
        }
        catch (e) {
            if (message)
                message.textContent = "The tutorial lessons couldn't be loaded here. They load on the live site, or you can open them from the Samples/tutorial folder and load the files.";
        }
    }
    Workshop.loadLesson = loadLesson;
    let loadingSamples = false; // the Start button waits until every sample has loaded
    async function loadSamples() {
        if (loadingSamples)
            return;
        loadingSamples = true;
        updateBattleButton();
        try {
            await addSamples();
        }
        finally {
            loadingSamples = false;
            updateBattleButton();
        }
    }
    Workshop.loadSamples = loadSamples;
    // Python robots take about 125 MB each while they battle, so at most this
    // many are in the workshop at once from Add sample robots; the other
    // samples come in their JavaScript versions, which play exactly the same.
    const MAX_PYTHON_SAMPLES = 2;
    async function addSamples() {
        const samples = ['gatherer', 'sentinel', 'prospector', 'pirate', 'bounty-hunter', 'bulwark', 'sprinter'];
        const empty = slots.map((s, i) => s.code ? -1 : i).filter(i => i >= 0);
        const message = document.getElementById('workshop-message');
        if (empty.length === 0) {
            if (message)
                message.textContent = 'All four slots are full. Clear one to add a sample robot.';
            return;
        }
        let python = slots.filter(s => s.code && SandboxedBot.isPython(s.code)).length;
        let loaded = 0, inJavaScript = 0;
        for (const name of samples) {
            if (loaded >= empty.length)
                break;
            const ext = python < MAX_PYTHON_SAMPLES ? 'py' : 'js';
            try {
                const response = await fetch(`Samples/${name}.${ext}`);
                if (!response.ok)
                    throw new Error(response.statusText);
                const i = empty[loaded++];
                if (ext === 'py')
                    python++;
                else
                    inJavaScript++;
                setSlot(i, await response.text(), `Sample: ${name}.${ext}`, ext === 'py' ? 'Sample robot loaded.' : 'Sample robot loaded (its JavaScript version, which plays exactly like the Python one).');
            }
            catch (e) {
                if (message)
                    message.textContent = "The sample robots couldn't be loaded here. They load on the live site, or you can download the sample cards from the home page and load those.";
                return;
            }
        }
        if (message)
            message.textContent = inJavaScript > 0
                ? `${inJavaScript === 1 ? 'One sample was' : inJavaScript + ' samples were'} added in JavaScript: each Python robot uses about 125 MB while it battles, so at most ${MAX_PYTHON_SAMPLES} Python samples are added at once, which school laptops handle easily. The JavaScript versions play exactly like the Python ones; their Python code is on the home page.`
                : '';
    }
    // ------------------------------------------------------------------------
    // Saving cards.
    // ------------------------------------------------------------------------
    function fileName(code) {
        const info = Cards.describe(code);
        const version = info.fields.version ? '-v' + info.fields.version.replace(/[^\w.]+/g, '') : '';
        return (info.name + version).replace(/[^\p{L}\p{N}_.-]+/gu, '-');
    }
    function download(blob, name) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    async function saveAsCard(i) {
        if (slots[i].code && views[i].editor.value !== views[i].shown)
            applyEdits(i); // save what's in the editor
        const code = slots[i].code;
        if (!code)
            return;
        const canvas = document.createElement('canvas');
        try {
            await Cards.draw(canvas, code);
        }
        catch (e) {
            setStatus(i, e instanceof Error ? e.message : String(e), 'error');
            return;
        }
        canvas.toBlob(blob => {
            if (!blob)
                return;
            download(blob, `${fileName(code)}.png`);
            setStatus(i, 'Card saved. Share the PNG file itself: social media sites that shrink or heavily re-compress images can damage the code strip.', 'ok');
        }, 'image/png');
    }
    // ------------------------------------------------------------------------
    // Starting a battle.
    // ------------------------------------------------------------------------
    /** The loaded robots, with names made unique ("Gatherer", "Gatherer 2"). */
    function robots() {
        const used = {};
        return slots.filter(s => s.code).map(s => {
            const base = Cards.describe(s.code).name;
            used[base] = (used[base] || 0) + 1;
            return { name: used[base] > 1 ? `${base} ${used[base]}` : base, code: s.code };
        });
    }
    Workshop.robots = robots;
    // The Start button counts only the robots that can battle.
    function updateBattleButton() {
        const ready = slots.filter((s, i) => s.code && !broken[i]).length;
        const cant = slots.filter((s, i) => s.code && broken[i]).length;
        const button = document.getElementById('workshop-battle');
        if (button && loadingSamples) {
            button.disabled = true;
            button.textContent = 'Loading sample robots…';
        }
        else if (button) {
            button.disabled = ready === 0;
            button.textContent = (ready ? `Start battle with ${ready} robot${ready > 1 ? 's' : ''}` : 'Start battle') +
                (cant ? ` (${cant} can't battle)` : '');
        }
    }
    function init() {
        restore();
        const container = document.getElementById('slots');
        if (!container)
            return;
        for (let i = 0; i < Workshop.SLOT_COUNT; i++) {
            const v = buildSlot(i);
            views.push(v);
            container.append(v.root);
            render(i);
        }
        updateBattleButton();
        slots.forEach((s, i) => { if (s.code)
            checkProgram(i, false); });
    }
    Workshop.init = init;
})(Workshop || (Workshop = {}));
