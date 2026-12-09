"use strict";
/**
 * Robot programs run in a sandbox: each one gets its own Web Worker. A program
 * only sees the data it is sent each turn and the action classes it needs
 * (Vector, Program, Move, Scan, ...). It can't reach the game, the page, or
 * other robots' programs.
 */
/**
 * Runs a trusted program directly in the page, without a sandbox. Used for
 * built-in robots and tests, never for uploaded files.
 */
class LocalBot {
    program;
    constructor(program) {
        this.program = program;
    }
    async decide(myData) {
        try {
            const action = this.program.run(structuredClone(myData));
            return { action: action, shown: this.program.shown };
        }
        catch (error) {
            return { error: error instanceof Error ? error.message : String(error) };
        }
    }
    stop() { }
}
/**
 * Runs an uploaded program inside its own Web Worker.
 */
class SandboxedBot {
    // How long a program may take to load or to choose an action. A program
    // that runs over is stopped, and its robot does nothing for the rest of the game.
    static timeLimitMs = 1000;
    worker;
    isStopped = false;
    nextRequestID = 0;
    pending = new Map();
    constructor(worker) {
        this.worker = worker;
        this.worker.onmessage = (event) => {
            const message = event.data;
            if (message && message.type === 'decision') {
                const reply = this.pending.get(message.id);
                if (reply) {
                    this.pending.delete(message.id);
                    reply(message.error !== undefined ? { error: message.error } : { action: message.action, shown: message.shown });
                }
            }
        };
        // Errors the program throws outside run(), such as in a timer, are ignored.
        this.worker.onerror = (event) => event.preventDefault();
    }
    /**
     * Loads a program's source code into a new sandbox. Rejects with a
     * readable message if the code has an error or doesn't create a program.
     * `seed` seeds the program's Math.random, so a game played from the same
     * seed plays out the same way even for programs that use randomness.
     */
    static async load(code, seed = Math.floor(Math.random() * 4294967296)) {
        // Catch syntax errors first, with their line number, without running anything.
        const syntax = await SandboxedBot.findSyntaxError(code);
        if (syntax)
            throw new Error(`its program has an error on line ${syntax.line}:\n${syntax.message}`);
        return SandboxedBot.start(code, seed);
    }
    /**
     * Checks code for syntax errors without running it. Returns the first
     * error's message and line (and column), or null if the code parses.
     */
    static async findSyntaxError(code) {
        // new Function only parses the code; it never runs it.
        try {
            new Function(code);
            return null;
        }
        catch (e) {
            if (!(e instanceof SyntaxError))
                return null;
        }
        // The parser's exception has no line number, but a worker started from
        // the code reports one when it fails to start. Code with a syntax error
        // never runs at all, so this is safe.
        return new Promise((resolve) => {
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            const worker = new Worker(url);
            const done = (result) => {
                clearTimeout(timer);
                worker.terminate();
                URL.revokeObjectURL(url);
                resolve(result);
            };
            const timer = setTimeout(() => done({ message: 'SyntaxError', line: 0, column: 0 }), 2000);
            worker.onerror = (event) => {
                event.preventDefault();
                const message = SandboxedBot.withHint(String(event.message).replace(/^Uncaught /, ''));
                // A missing } is reported where the parser gives up, often far
                // below. Point at the first } that doesn't line up instead.
                const brace = /Unexpected (token|end|identifier)/.test(message) ? SandboxedBot.misalignedBrace(code) : null;
                if (brace && brace.extra && brace.line <= event.lineno) {
                    done({ message: `There is probably one } too many on this line or just above it${brace.opener ? `: the block that starts on line ${brace.opener} is already closed before here` : ''} (the browser only noticed further down)`, line: brace.line, column: 1 });
                }
                else if (brace && !brace.extra && brace.line < event.lineno) {
                    done({ message: `A } is probably missing just before this line: the block that starts on line ${brace.opener} is never closed (the browser only noticed further down)`, line: brace.line, column: 1 });
                }
                else {
                    done({ message: message, line: event.lineno, column: event.colno });
                }
            };
        });
    }
    // Parser messages such as "Unexpected end of input" don't say what's wrong,
    // and the usual cause is a bracket that was opened and never closed.
    // Where a } is probably missing, judging by indentation: the first line of
    // code that isn't indented inside the block it is in, or the first } that
    // doesn't line up with the line that opened its block. Returns that line
    // and the line that opened the unclosed block. Strings and comments are
    // skipped.
    static misalignedBrace(code) {
        const lines = code.split('\n');
        const stack = [];
        let inBlockComment = false;
        let continues = false, statementIndent = 0; // a statement split over several lines
        for (let n = 0; n < lines.length; n++) {
            const raw = lines[n];
            const ownIndent = raw.length - raw.trimStart().length;
            if (!continues)
                statementIndent = ownIndent;
            const indent = statementIndent;
            let quote = '';
            const start = raw.trimStart();
            let startsWithBrace = !inBlockComment && start.startsWith('}');
            const top = stack[stack.length - 1];
            if (!inBlockComment && !continues && top && start && !/^(\/\/|\/\*|\*|[}\])])/.test(start) && indent <= top.indent)
                return { line: n + 1, opener: top.line };
            for (let k = 0; k < raw.length; k++) {
                const c = raw[k], next = raw[k + 1];
                if (inBlockComment) {
                    if (c === '*' && next === '/') {
                        inBlockComment = false;
                        k++;
                    }
                    continue;
                }
                if (quote) {
                    if (c === '\\')
                        k++;
                    else if (c === quote)
                        quote = '';
                    continue;
                }
                if (c === '/' && next === '/')
                    break;
                if (c === '/' && next === '*') {
                    inBlockComment = true;
                    k++;
                    continue;
                }
                if (c === '"' || c === "'" || c === '`') {
                    quote = c;
                    continue;
                }
                if (c === '{')
                    stack.push({ indent, line: n + 1 });
                else if (c === '}') {
                    const open = stack.pop();
                    // Nothing left to close: this } is one too many.
                    if (!open)
                        return { line: n + 1, opener: 0, extra: true };
                    if (startsWithBrace && k === ownIndent && open.indent !== ownIndent) {
                        // Indented deeper than the block it closes: an earlier } closed
                        // too much, so there's one } too many here or just above.
                        if (open.indent < ownIndent) {
                            // The culprit is usually a } line that the code below it
                            // carries on from, indented deeper than the } itself.
                            for (let m = n - 1; m > open.line - 1; m--) {
                                if (!/^\s*}\s*(\/\/.*)?$/.test(lines[m]))
                                    continue;
                                const after = lines.slice(m + 1).find(l => l.trim() && !/^\s*(\/\/|\/\*|\*)/.test(l));
                                const depth = (l) => l.length - l.trimStart().length;
                                if (after && !/^\s*[}\])]/.test(after) && depth(after) > depth(lines[m]))
                                    return { line: m + 1, opener: 0, extra: true };
                            }
                            return { line: n + 1, opener: open.line, extra: true };
                        }
                        // Find the earlier opener this } really lines up with.
                        const match = [...stack].reverse().find(o => o.indent === indent);
                        return { line: n + 1, opener: match ? match.line : open.line };
                    }
                }
                if (c !== ' ' && c !== '\t')
                    startsWithBrace = false;
            }
            // The statement goes on if this line ends with an operator, comma or open bracket.
            const code = raw.replace(/\/\/.*$/, '').trimEnd();
            if (code && !inBlockComment)
                continues = /(&&|\|\||[(,+\-*/?:=\[!<>])$/.test(code);
        }
        return null;
    }
    // Names of the game's properties a program reads, for spotting a name
    // with the wrong capitals (me.stats.maxcarry).
    static PROPERTIES = ['worth', 'bulk', 'elements', 'armor', 'maxCarry', 'maxEquip', 'scanTime', 'scanRange', 'attack', 'shield',
        'permissiveTerrain', 'timeToEquip', 'isEquipped', 'isTreasure', 'lockedUntil', 'stats', 'baseStats', 'items', 'lastScan', 'robotID',
        'isAlive', 'deathTime', 'protectedUntil', 'lastHit', 'name', 'pos', 'nest', 'lastAction', 'command', 'status', 'reason', 'attackerID',
        'attackerName', 'from', 'direction', 'damage', 'rules', 'mapSize', 'myID', 'tileMap', 'tiles', 'itemMap', 'robotMap', 'robots',
        'gameTime', 'robotCount', 'duration', 'freshBankLock', 'respawnDelay', 'respawnProtection', 'bountyShare', 'maxShieldBlock',
        'nestRepairInterval', 'newItemTimes', 'hub', 'hubPrizeTimes', 'transparent', 'key', 'isEqualTo', 'length', 'push', 'forEach',
        'filter', 'find', 'findIndex', 'includes', 'indexOf', 'reduce', 'sort', 'slice', 'some', 'every', 'toLowerCase', 'toUpperCase'];
    static ACTIONS = ['Scan', 'Move', 'Take', 'Drop', 'Equip', 'Unequip', 'Attack', 'Say'];
    // Mistakes the code shows before it runs, which might only show up late
    // in a battle (or never, as a silent bug): an action with the wrong
    // capitals (new drop), an action without new, a property with the wrong
    // capitals, and an item name that isn't an item. `itemNames` are the
    // game's item names. Each comes with its line.
    static lint(code, itemNames = []) {
        const found = [];
        const lines = code.split('\n');
        const distance = (a, b) => {
            const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
            for (let j = 1; j <= b.length; j++)
                d[0][j] = j;
            for (let i = 1; i <= a.length; i++)
                for (let j = 1; j <= b.length; j++)
                    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            return d[a.length][b.length];
        };
        // Names the program defines itself are left alone.
        const own = new Set();
        for (const m of code.matchAll(/\b(?:class|function|const|let|var)\s+([A-Za-z_$][\w$]*)/g))
            own.add(m[1]);
        for (const m of code.matchAll(/(?:this\.|[{,]\s*)([A-Za-z_$][\w$]*)\s*[:=](?!=)/g))
            own.add(m[1]);
        for (const m of code.matchAll(/^\s*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/gm))
            own.add(m[1]); // methods
        const properties = new Map(SandboxedBot.PROPERTIES.map(p => [p.toLowerCase(), p]));
        const items = new Map(itemNames.map(n => [n.toLowerCase(), n]));
        let inBlockComment = false;
        lines.forEach((raw, n) => {
            // Strip comments (strings stay: item names are in them).
            let text = raw;
            if (inBlockComment) {
                const end = text.indexOf('*/');
                if (end < 0)
                    return;
                text = text.slice(end + 2);
                inBlockComment = false;
            }
            text = text.replace(/\/\*.*?\*\//g, '');
            const open = text.indexOf('/*');
            if (open >= 0) {
                text = text.slice(0, open);
                inBlockComment = true;
            }
            text = text.replace(/(^|[^:'"`])\/\/.*$/, '$1');
            const at = (message) => found.push({ line: n + 1, message });
            const code = text.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""'); // without strings
            for (const m of code.matchAll(/\bnew\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
                const right = SandboxedBot.ACTIONS.find(a => a.toLowerCase() === m[1].toLowerCase());
                if (right && right !== m[1] && !own.has(m[1]))
                    at(`new ${m[1]}(...) should be new ${right}(...): action names start with a capital letter.`);
            }
            for (const m of code.matchAll(/(^|[^\w$.])(Scan|Move|Take|Drop|Equip|Unequip|Attack|Say)\s*\(/g)) {
                const before = code.slice(0, m.index + m[1].length);
                if (!/\bnew\s*$/.test(before) && !/\b(class|function)\s*$/.test(before) && !own.has(m[2]))
                    at(`${m[2]}(...) needs new in front of it: new ${m[2]}(...).`);
            }
            for (const m of code.matchAll(/\.([A-Za-z_$][\w$]*)/g)) {
                const right = properties.get(m[1].toLowerCase());
                if (right && right !== m[1] && !own.has(m[1]))
                    at(`.${m[1]} should probably be .${right}: names are case-sensitive, and .${m[1]} would always be undefined.`);
            }
            if (!items.size)
                return;
            for (const m of text.matchAll(/(['"])([A-Za-z][A-Za-z ]{2,24})\1/g)) {
                const name = m[2];
                if (items.has(name.toLowerCase())) {
                    const right = items.get(name.toLowerCase());
                    // Only where it's used as an item name ('armor' can be a stat).
                    if (right !== name && /new\s+(Equip|Unequip|Take|Drop)\b|\.name\s*[!=]==?/.test(code))
                        at(`"${name}" should be "${right}": item names are case-sensitive.`);
                    continue;
                }
                if (name.length < 5)
                    continue;
                const best = itemNames.map(i => ({ i, d: distance(name.toLowerCase(), i.toLowerCase()) })).sort((a, b) => a.d - b.d)[0];
                if (best && best.d <= (name.length <= 7 ? 1 : 2))
                    at(`"${name}" isn't an item: did you mean "${best.i}"? Item names must match exactly.`);
            }
        });
        // A program written as a class needs a run method, spelled just so.
        if (/\bclass\s+\w+\s+extends\s+Program\b/.test(code) && !/^\s*(async\s+)?run\s*\(/m.test(code) && !/\brun\s*[:=]/.test(code)) {
            const wrong = lines.findIndex(l => /(^|[\s{;])run\s*\([^)]*\)\s*\{/i.test(l));
            found.push({ line: wrong >= 0 ? wrong + 1 : 1, message: wrong >= 0
                    ? `The method must be called run, all in small letters: the game calls run(myData) every turn.`
                    : `This program has no run(myData) method, so the game has nothing to call each turn.` });
        }
        return found.sort((a, b) => a.line - b.line);
    }
    // A plain-words hint for a common error while a program runs, or ''.
    static runtimeHint(error) {
        const undefinedName = error.match(/(\S+) is not defined/);
        if (undefinedName)
            return `Is "${undefinedName[1]}" spelled right? Names are case-sensitive; the actions are Scan, Move, Take, Drop, Equip, Unequip, Attack and Say.`;
        const missing = error.match(/Cannot read properties of (undefined|null) \(reading '([^']*)'\)/);
        if (missing)
            return `Something on that line is ${missing[1]} (it doesn't exist), so it has no "${missing[2]}". Usually a misspelled property name further up (such as best.position instead of best.pos; the Helpers panel lists the right names), a robot or item that isn't there (check for null or undefined before using it), or a helper that found nothing.`;
        const constructor = error.match(/Class constructor (\w+) cannot be invoked without 'new'/);
        if (constructor)
            return `Write new ${constructor[1]}(...), not just ${constructor[1]}(...).`;
        if (/is not a function/.test(error))
            return 'Check the spelling of the function or method name, and that what comes before the dot is what you think it is.';
        return '';
    }
    static withHint(message) {
        if (/Unexpected end of input/.test(message))
            return message + ' (a closing } or ) may be missing)';
        if (/missing \) after argument list/.test(message))
            return message + ' (a ) is missing on this line, or a , between two things passed to a function: count the ( and ) on the line)';
        if (/Invalid or unexpected token/.test(message))
            return message + ' (often text in quotes that isn\'t closed, or a stray character)';
        if (/Unexpected (identifier|token)/.test(message))
            return message + ' (check this line and the one above: a word may be misspelled, such as iff for if, or a } , ) or ; may be missing)';
        return message;
    }
    static start(code, seed) {
        const source = new Blob([SandboxedBot.workerSource()], { type: 'text/javascript' });
        const url = URL.createObjectURL(source);
        const worker = new Worker(url);
        URL.revokeObjectURL(url);
        return new Promise((resolve, reject) => {
            const fail = (reason) => {
                clearTimeout(timer);
                worker.terminate();
                reject(new Error(reason));
            };
            const timer = setTimeout(() => fail(`it took longer than ${SandboxedBot.timeLimitMs} ms to load.`), SandboxedBot.timeLimitMs);
            worker.onmessage = (event) => {
                if (!event.data || event.data.type !== 'loaded')
                    return;
                if (event.data.error) {
                    fail(event.data.error);
                }
                else {
                    clearTimeout(timer);
                    resolve(new SandboxedBot(worker));
                }
            };
            worker.onerror = (event) => {
                event.preventDefault();
                fail(`its program has an error:\n${event.message}`);
            };
            worker.postMessage({ type: 'load', code: code, seed: seed });
        });
    }
    decide(myData) {
        if (this.isStopped)
            return Promise.resolve({});
        const id = this.nextRequestID++;
        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                this.pending.delete(id);
                this.stop();
                resolve({ error: `Program stopped: took longer than ${SandboxedBot.timeLimitMs} ms` });
            }, SandboxedBot.timeLimitMs);
            this.pending.set(id, (decision) => {
                clearTimeout(timer);
                resolve(decision);
            });
            this.worker.postMessage({ type: 'run', id: id, myData: myData });
        });
    }
    stop() {
        if (this.isStopped)
            return;
        this.isStopped = true;
        this.worker.terminate();
        // Answer any request still waiting so the game never stalls.
        this.pending.forEach((reply) => reply({}));
        this.pending.clear();
    }
    /**
     * The code that runs inside the worker: the action classes a program can
     * use, plus a small message handler that loads the program and calls run().
     */
    static workerSource() {
        const api = [Vector, Action, Attack, Move, Take, Drop, Equip, Unequip, Scan, Say, Program]
            .map((apiClass) => apiClass.toString())
            .join('\n\n');
        // The helpers are made inside a function, so they call each other
        // directly, and then set as properties of the global object. A
        // program can therefore declare its own function or class with a
        // helper's name (its own version is used) without breaking the others.
        const helpers = [checkArg, checkFindOptions, findPath, timeForTrip, expiringItems, nestUnlockIn, canWalk, distanceMap, walkingDistance, ticksToReach, nearestTile, isFrontier,
            isStale, patrolTarget, nestOwner, canTake, lootItems, carriedWorth, findItems, bestItem, otherRobots,
            isOnOwnNest, canHit, hitDamage, duel, ticksUntilNewItems, hubCenter, ticksUntilHubPrize, Memory];
        const helperSource = `(function () {
${helpers.map((h) => h.toString()).join('\n\n')}
${helpers.map((h) => `self.${h.name} = ${h.name};`).join('\n')}
})();`;
        return `${api}

${helperSource}

// Cut the program off from everything but its own messages with the game:
// no channels shared with other robots' workers (BroadcastChannel, storage,
// locks), no new workers, and no network. Each name is removed from the
// worker's global object and its prototypes, then pinned to undefined.
for (const name of ['BroadcastChannel', 'indexedDB', 'caches', 'Worker', 'SharedWorker',
        'fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts']) {
    for (let o = self; o; o = Object.getPrototypeOf(o)) {
        try { delete o[name]; } catch (e) {}
    }
    try { Object.defineProperty(self, name, { value: undefined, writable: false, configurable: false }); } catch (e) {}
}
for (let o = self.navigator; o; o = Object.getPrototypeOf(o)) {
    try { delete o.locks; } catch (e) {}
    try { delete o.storage; } catch (e) {}
}

let program = null;

// Whatever was thrown, describe it as text (so one odd error only costs a
// turn), with the line in the program where it happened, when known.
function describeError(e, withName) {
    let text;
    try { text = String(withName || !(e && e.message !== undefined) ? e : e.message); }
    catch (e2) { text = 'an error that could not be shown as text'; }
    try {
        const at = e && typeof e.stack === 'string' && e.stack.match(/<anonymous>:(\\d+):(\\d+)\\)/);
        if (at) text += ' (line ' + at[1] + ')';
    } catch (e3) {}
    return text;
}

self.onmessage = (event) => {
    const message = event.data;

    if (message.type === 'load') {
        // A seeded Math.random (mulberry32), so games can be replayed exactly.
        let state = message.seed >>> 0;
        Math.random = function () {
            state = (state + 0x6D2B79F5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };

        let error = null;
        try {
            // Indirect eval runs the code in the worker's global scope.
            program = (0, eval)(message.code);
            if (!(program instanceof Program) && typeof self.run === 'function') {
                // A program written as a plain function run(myData), without a
                // class: wrap it, and let it call show(target, note) directly.
                const plain = new Program();
                const runIt = self.run;
                plain.run = (myData) => runIt(myData);
                self.show = (target, note) => plain.show(target, note);
                program = plain;
            } else if (!program || typeof program.run !== 'function') {
                error = "its program file must end by creating the program, for example: new MyProgram();";
            } else if (program instanceof Program && program.run === Program.prototype.run) {
                error = "its program has no run(myData) method (it must be called run, all in small letters), so it would do nothing.";
            }
        } catch (e) {
            error = "its program has an error:\\n" + describeError(e, true);
        }
        self.postMessage({ type: 'loaded', error: error });

    } else if (message.type === 'run') {
        try {
            const action = program.run(message.myData);
            let shown = null;
            try { shown = program.shown ? JSON.parse(JSON.stringify(program.shown)) : null; } catch (e) {}
            self.postMessage({ type: 'decision', id: message.id, action: action, shown: shown });
        } catch (e) {
            self.postMessage({ type: 'decision', id: message.id, error: describeError(e) });
        }
    }
};
`;
    }
}
