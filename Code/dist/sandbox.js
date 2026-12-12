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
    isPython = false; // a Python program, run with Pyodide
    code = '';
    timedOut = false;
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
                    const printed = Array.isArray(message.printed) && message.printed.length ? message.printed : undefined;
                    reply(message.error !== undefined ? { error: message.error, printed } : { action: message.action, shown: message.shown, printed });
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
        if (SandboxedBot.isPython(code))
            return SandboxedBot.startPython(code, seed);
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
        // Python is checked when it loads (load() reports the line).
        if (SandboxedBot.isPython(code))
            return null;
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
        if (SandboxedBot.isPython(code))
            return SandboxedBot.lintPython(code, itemNames);
        const found = [];
        const lines = code.split('\n');
        const distance = SandboxedBot.editDistance;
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
    static editDistance(a, b) {
        const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
        for (let j = 1; j <= b.length; j++)
            d[0][j] = j;
        for (let i = 1; i <= a.length; i++)
            for (let j = 1; j <= b.length; j++)
                d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return d[a.length][b.length];
    }
    // Python steps and actions that return an action: a line that calls one
    // without return (or =) does nothing.
    static PYTHON_ACTIONS = ['Scan', 'Move', 'Take', 'Drop', 'Equip', 'Unequip', 'Attack', 'Say',
        'go_to', 'gear_up', 'bank', 'pick_up_here', 'relock', 'fire_back'];
    // Python's random module, drawing from the same seeded sequence as a
    // JavaScript robot's Math.random (mulberry32), so a game replays exactly
    // and int(random.random() * n) picks what Math.floor(Math.random() * n) does.
    static SEEDED_RANDOM = `
import random, zlib
_game_random = None
if not hasattr(random, '_PlainRandom'):
    random._PlainRandom = random.Random   # kept once, so loading again doesn't stack subclasses
class _SeededRandom(random._PlainRandom):
    # random() is mulberry32, like a JavaScript robot's Math.random;
    # getrandbits draws whole 32-bit words from the same sequence, so
    # randint, choice and shuffle are even. With no seed, a new
    # random.Random() is seeded from the game's own sequence, so it
    # replays exactly too.
    def seed(self, a=None, version=2):
        if a is None:
            a = _game_random.getrandbits(32) if _game_random is not None else 0
        if isinstance(a, int):
            state = a
        elif isinstance(a, (str, bytes, bytearray)):
            state = zlib.crc32(a.encode() if isinstance(a, str) else bytes(a))
        else:
            state = zlib.crc32(repr(a).encode())
        self._state = state & 0xFFFFFFFF
        super().seed(self._state)
    def _word(self):
        mask = 0xFFFFFFFF
        self._state = (self._state + 0x6D2B79F5) & mask
        t = self._state
        t = ((t ^ (t >> 15)) * (t | 1)) & mask
        t = t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & mask)) & mask)
        return (t ^ (t >> 14)) & mask
    def random(self):
        return self._word() / 4294967296
    def getrandbits(self, k):
        if k < 0:
            raise ValueError('number of bits must be non-negative')
        value, bits = 0, 0
        while bits < k:
            value |= self._word() << bits
            bits += 32
        return value & ((1 << k) - 1)
    def getstate(self):
        return (self._state, super().getstate())
    def setstate(self, state):
        self._state, rest = state
        super().setstate(rest)
def _seed_random(seed):
    global _game_random
    _game_random = None
    inst = _SeededRandom(seed)
    _game_random = inst
    random._inst = inst
    random.Random = _SeededRandom
    for name in dir(inst):
        if not name.startswith('_') and callable(getattr(inst, name)) and hasattr(random, name) and name != 'Random':
            setattr(random, name, getattr(inst, name))
_seed_random`;
    // Mistakes in a Python robot that show before it runs.
    static lintPython(code, itemNames = []) {
        const found = [];
        const own = new Set();
        for (const m of code.matchAll(/^\s*def\s+(\w+)/gm))
            own.add(m[1]);
        for (const m of code.matchAll(/^\s*(\w+)\s*=(?!=)/gm))
            own.add(m[1]);
        // The robot's own attributes and dictionary keys (self.robot_map = ...,
        // plan['game_time'] = ...) are its own names, not misspelled game fields.
        for (const m of code.matchAll(/\.([A-Za-z_]\w*)\s*(?:=(?!=)|:\s*\w)/g))
            own.add(m[1]);
        for (const m of code.matchAll(/\[\s*['"]([A-Za-z_]\w*)['"]\s*\]\s*=(?!=)/g))
            own.add(m[1]);
        for (const m of code.matchAll(/^\s*class\s+\w+[^\n]*:\s*\n((?:[ \t]+[^\n]*\n?|\s*\n)*)/gm))
            for (const f of m[1].matchAll(/^[ \t]+([A-Za-z_]\w*)\s*[:=]/gm))
                own.add(f[1]); // dataclass fields
        const properties = new Map(SandboxedBot.PROPERTIES.map(p => [p.toLowerCase(), p]));
        const items = new Map(itemNames.map(n => [n.toLowerCase(), n]));
        const lines = code.split('\n');
        // Lines to read as code: not inside a triple-quoted string, and not
        // the continuation of a line whose brackets are still open.
        const plain = []; // each line without comments and strings ('' if not code)
        const startsInside = [];
        let triple = null, depth = 0;
        for (const raw of lines) {
            let line = raw;
            if (triple) {
                const end = line.indexOf(triple);
                plain.push('');
                startsInside.push(true);
                if (end >= 0)
                    triple = null;
                continue;
            }
            startsInside.push(depth > 0);
            const t = line.match(/("""|\'\'\')/);
            if (t && line.split(t[1]).length === 2) {
                triple = t[1];
                line = line.slice(0, line.indexOf(t[1]));
            }
            line = line.replace(/("""|\'\'\')[\s\S]*?\1/g, '""');
            const text = line.replace(/^((?:[^#'"]|'[^']*'|"[^"]*")*)#.*$/, '$1');
            const bare = text.replace(/(['"])(?:\\.|(?!\1).)*\1/g, '""');
            for (const ch of bare) {
                if ('([{'.includes(ch))
                    depth++;
                else if (')]}'.includes(ch))
                    depth = Math.max(0, depth - 1);
            }
            plain.push(text);
        }
        // Functions of the robot's own that return an action (such as a
        // walk_to that returns Move(...)): calling one without return does
        // nothing, like calling Scan() without return.
        const makesAction = new Set(SandboxedBot.PYTHON_ACTIONS.filter(a => !own.has(a)));
        const bodies = [];
        let current = null;
        plain.forEach((text, n) => {
            if (!text.trim())
                return;
            const indent = text.match(/^\s*/)[0].length;
            const def = text.match(/^(\s*)def\s+(\w+)/);
            if (def) {
                current = { name: def[2], indent: def[1].length, returns: [] };
                bodies.push(current);
                return;
            }
            if (current && indent <= current.indent)
                current = null;
            const ret = text.match(/^\s*return\s+(.*)$/);
            if (current && ret)
                current.returns.push(ret[1]);
        });
        for (let changed = true; changed;) {
            changed = false;
            for (const f of bodies) {
                if (makesAction.has(f.name) || !f.returns.length)
                    continue;
                if (f.returns.some(r => { const first = r.match(/^\(?\s*([A-Za-z_]\w*)\s*\(/); return !!first && makesAction.has(first[1]); })) {
                    makesAction.add(f.name);
                    changed = true;
                }
            }
        }
        lines.forEach((raw, n) => {
            const at = (message) => found.push({ line: n + 1, message });
            const text = plain[n];
            if (!text.trim())
                return;
            const bare = text.replace(/(['"])(?:\\.|(?!\1).)*\1/g, '""'); // without strings
            for (const m of bare.matchAll(/\bnew\s+([A-Z]\w*)\s*\(/g))
                at(`Python has no "new": write ${m[1]}(...), not new ${m[1]}(...).`);
            if (!startsInside[n]) {
                const call = bare.match(/^\s*([A-Za-z_]\w*)\s*\(.*\)\s*$/);
                if (call && makesAction.has(call[1]))
                    at(`This line makes a ${call[1]}(...) action but doesn't return it, so it does nothing: write return ${call[1]}(...).`);
                const lone = bare.match(/^\s*([A-Za-z_]\w*)\s*$/);
                if (lone && !['pass', 'break', 'continue', 'return', 'else', 'try', 'finally', 'raise', 'yield', 'global', 'nonlocal'].includes(lone[1]))
                    at(`"${lone[1]}" on its own line does nothing. Did you mean return ${lone[1]}?`);
            }
            for (const m of text.matchAll(/\.([A-Za-z_]\w*)|\[\s*['"]([A-Za-z_]\w*)['"]\s*\]/g)) {
                const name = m[1] || m[2], right = properties.get(name.toLowerCase().replace(/_/g, ''));
                if (right && right !== name && !own.has(name))
                    at(`"${name}" should probably be "${right}": field names are case-sensitive.`);
            }
            if (/\bthis\./.test(bare))
                at('Python robots have no "this": use your own variables (with global inside run to change them).');
            if (!items.size)
                return;
            for (const m of text.matchAll(/(['"])([A-Za-z][A-Za-z ]{2,24})\1/g)) {
                const name = m[2];
                if (!/\b(Equip|Unequip|Take|Drop|item_named)\s*\(|\bname\b|gear_up/.test(text))
                    continue;
                if (items.has(name.toLowerCase())) {
                    const right = items.get(name.toLowerCase());
                    if (right !== name)
                        at(`'${name}' should be '${right}': item names are case-sensitive.`);
                    continue;
                }
                if (name.length < 5)
                    continue;
                const best = itemNames.map(i => ({ i, d: SandboxedBot.editDistance(name.toLowerCase(), i.toLowerCase()) })).sort((a, b) => a.d - b.d)[0];
                if (best && best.d <= (name.length <= 7 ? 1 : 2))
                    at(`'${name}' isn't an item: did you mean '${best.i}'? Item names must match exactly.`);
            }
        });
        return found.sort((a, b) => a.line - b.line);
    }
    // A plain-words hint for a Python error found when the program loads
    // (indenting and colons), or ''.
    static loadHint(error) {
        if (/TabError/.test(error))
            return 'This line mixes tabs and spaces in its indent. Delete the indent and type it again with spaces only, so it lines up with the lines around it.';
        if (/expected an indented block/.test(error))
            return 'After a line that ends with a colon (if, for, def, else...), the next line must be indented further.';
        if (/unexpected indent/.test(error))
            return 'This line is indented more than it should be: line it up with the lines of the same block.';
        if (/unindent does not match/.test(error))
            return 'This line\'s indent doesn\'t line up with any line above it: line it up with the block it belongs to.';
        if (/expected ':'/.test(error))
            return 'A line that starts with if, elif, else, for, while or def must end with a colon (:).';
        return '';
    }
    // A plain-words hint for a common error while a program runs, or ''.
    // With the program's code, Python hints can tell whether a variable is
    // made outside run at all.
    static runtimeHint(error, code = '') {
        // Python
        const madeOutside = (name) => new RegExp(`^${name}\\s*(:[^=]*)?=(?!=)`, 'm').test(code);
        const unbound = error.match(/UnboundLocalError: cannot access local variable '([^']+)'/);
        if (unbound) {
            const v = unbound[1];
            if (code && !madeOutside(v))
                return `"${v}" is used before it has a value. If it should keep its value from turn to turn, make it outside run first (such as ${v} = 0 above def run), then write "global ${v}" as the first line inside run. If not, give it a value inside run before using it.`;
            return `To change a variable made outside run (such as ${v} = ${v} + 1), write "global ${v}" as the first line inside run.`;
        }
        const pyName = error.match(/NameError: name '([^']+)' is not defined/);
        if (pyName && code && new RegExp(`^\\s*global\\b[^\\n]*\\b${pyName[1]}\\b`, 'm').test(code) && !madeOutside(pyName[1]))
            return `"global ${pyName[1]}" only works for a variable made outside run: add ${pyName[1]} = 0 (or the value it should start with) above def run.`;
        if (pyName)
            return `Is "${pyName[1]}" spelled right? Names are case-sensitive. The helpers and actions (Scan, Move, find_path, best_item...) come from "from advolition import *" at the top of the file.`;
        if (/'NoneType' object (is not subscriptable|has no attribute)/.test(error))
            return 'Something on that line is None: a helper found nothing (best_item, nearest_tile and others return None then). Check with "if x is not None:" before using it.';
        if (/object is not callable/.test(error))
            return 'Something on that line is used as a function but isn\'t one: check for a missing or extra ( ), or a variable with the same name as a function.';
        if (/^.*no field named/.test(error))
            return '';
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
            return Promise.resolve({ stopped: true });
        const id = this.nextRequestID++;
        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                this.pending.delete(id);
                this.timedOut = true;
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
        // A Python worker that finished cleanly is kept for the next battle
        // with the same code, so it needn't start Python again.
        if (this.isPython && !this.timedOut && this.pending.size === 0)
            SandboxedBot.keepPython(this.code, this.worker);
        else
            this.worker.terminate();
        // Answer any request still waiting so the game never stalls.
        this.pending.forEach((reply) => reply({}));
        this.pending.clear();
    }
    /**
     * The code that runs inside the worker: the action classes a program can
     * use, plus a small message handler that loads the program and calls run().
     */
    // Cuts a worker off from everything but its messages with the game.
    static lockdownSource() {
        return `for (const name of ['BroadcastChannel', 'indexedDB', 'caches', 'Worker', 'SharedWorker',
        'fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts']) {
    for (let o = self; o; o = Object.getPrototypeOf(o)) {
        try { delete o[name]; } catch (e) {}
    }
    try { Object.defineProperty(self, name, { value: undefined, writable: false, configurable: false }); } catch (e) {}
}
for (let o = self.navigator; o; o = Object.getPrototypeOf(o)) {
    try { delete o.locks; } catch (e) {}
    try { delete o.storage; } catch (e) {}
}`;
    }
    // ------------------------------------------------------------------
    // Python robots, run with Pyodide (Code/vendor/pyodide) and the
    // advolition library (Python/advolition.py).
    // ------------------------------------------------------------------
    // A program is Python if it defines a function with def (as no JavaScript
    // can), or imports the library.
    static isPython(code) {
        return /^[ \t]*def[ \t]+\w+[ \t]*\([^)]*\)[ \t]*:/m.test(code) || /^[ \t]*(?:from|import)[ \t]+advolition\b/m.test(code);
    }
    // Starting Python takes a second or two (longer the first time, while
    // the browser downloads it), so a Python program gets longer to load.
    static pythonLoadLimitMs = 60000;
    static pythonLibrary = null;
    static idlePython = [];
    static pythonKept = 4; // idle Python workers kept, at most
    static pythonKeptMs = 180000; // and for how long
    static loadPythonLibrary() {
        if (!SandboxedBot.pythonLibrary) {
            SandboxedBot.pythonLibrary = fetch('Python/advolition.py').then(r => {
                if (!r.ok)
                    throw new Error(r.statusText);
                return r.text();
            }).catch(e => { SandboxedBot.pythonLibrary = null; throw new Error("the Python library couldn't be loaded (Python robots need the game's own site, not a page opened from a file)."); });
        }
        return SandboxedBot.pythonLibrary;
    }
    static keepPython(code, worker) {
        worker.onmessage = null;
        const kept = { code, worker, timer: 0 };
        kept.timer = setTimeout(() => {
            worker.terminate();
            SandboxedBot.idlePython = SandboxedBot.idlePython.filter(k => k !== kept);
        }, SandboxedBot.pythonKeptMs);
        SandboxedBot.idlePython.push(kept);
        while (SandboxedBot.idlePython.length > SandboxedBot.pythonKept) {
            const old = SandboxedBot.idlePython.shift();
            clearTimeout(old.timer);
            old.worker.terminate();
        }
    }
    static takePython(code) {
        const i = SandboxedBot.idlePython.findIndex(k => k.code === code);
        if (i < 0)
            return null;
        const [kept] = SandboxedBot.idlePython.splice(i, 1);
        clearTimeout(kept.timer);
        return kept.worker;
    }
    static async startPython(code, seed) {
        const lib = await SandboxedBot.loadPythonLibrary();
        let worker = SandboxedBot.takePython(code);
        if (!worker) {
            const url = URL.createObjectURL(new Blob([SandboxedBot.pythonWorkerSource()], { type: 'text/javascript' }));
            worker = new Worker(url);
            URL.revokeObjectURL(url);
        }
        const w = worker;
        return new Promise((resolve, reject) => {
            const fail = (reason) => {
                clearTimeout(timer);
                w.terminate();
                reject(new Error(reason));
            };
            const timer = setTimeout(() => fail(`Python took longer than ${SandboxedBot.pythonLoadLimitMs / 1000} seconds to start.`), SandboxedBot.pythonLoadLimitMs);
            w.onmessage = (event) => {
                if (!event.data || event.data.type !== 'loaded')
                    return;
                if (event.data.error)
                    fail(event.data.error);
                else {
                    clearTimeout(timer);
                    const bot = new SandboxedBot(w);
                    bot.isPython = true;
                    bot.code = code;
                    resolve(bot);
                }
            };
            w.onerror = (event) => {
                event.preventDefault();
                fail(`Python couldn't start: ${event.message}`);
            };
            w.postMessage({ type: 'load', code, seed, lib });
        });
    }
    // The worker for a Python program: the same classes and helpers as a
    // JavaScript program gets (the Python library calls them), and Pyodide.
    // Pyodide is loaded first, since it needs fetch and importScripts; then
    // the worker is locked down as usual before the program runs.
    static pythonWorkerSource() {
        const pyodide = new URL('Code/vendor/pyodide/', document.baseURI).href;
        const js = SandboxedBot.workerSource();
        const shared = js.slice(0, js.indexOf('// -- lockdown --'));
        return `${shared}
Object.assign(self, { Vector, Action, Attack, Move, Take, Drop, Equip, Unequip, Scan, Say, Program });
importScripts(${JSON.stringify(pyodide + 'pyodide.js')});

let py = null, turn = null, run = null;

// A Python error as { message, line }: its last line (such as
// "NameError: name 'x' is not defined") and the program line it happened on.
function describePython(e) {
    let text;
    try { text = String(e && e.message !== undefined ? e.message : e); } catch (e2) { text = 'an error that could not be shown as text'; }
    const frames = [...text.matchAll(/File "robot\\.py", line (\\d+)/g)];
    const lines = text.trim().split('\\n');
    return { message: lines[lines.length - 1], line: frames.length ? Number(frames[frames.length - 1][1]) : 0 };
}

const TURN = \`
import sys, js, random
from pyodide.ffi import JsProxy, to_js
sys.modules.pop('advolition', None)
import advolition
# Errors are caught here and described briefly (type, message, the line in
# the program), which is much quicker than passing them out as JavaScript
# errors: a robot whose run fails every tick would slow the battle down.
import io
class _Out(io.StringIO):
    pass
def _printed(out):
    text = out.getvalue()
    if not text:
        return None
    lines = text.rstrip('\\\\n').split('\\\\n')
    if len(lines) > 3:
        lines = lines[:3] + [f'(and {len(lines) - 3} more lines)']
    return to_js(lines)
# What the program prints while it loads shows with its first turn.
_load_out = None
def _start_load():
    global _load_out
    _load_out = _Out()
    # Only stdout: Pyodide builds its error messages through stderr, so
    # capturing that too would leave a load error with no message.
    sys.stdout = _load_out
def _end_load():
    sys.stdout = sys.__stdout__
def _turn(run, data):
    global _load_out
    out = _Out()
    if _load_out is not None:
        out.write(_load_out.getvalue())
        _load_out = None
    sys.stdout = sys.stderr = out
    try:
        action = run(advolition._wrap(data))
        if action is not None and not isinstance(action, JsProxy):
            raise TypeError(f"run returned {action!r}, which isn't an action: return Scan(), Move(step), Take(item) and so on")
    except Exception as e:
        line, tb = 0, e.__traceback__
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == 'robot.py':
                line = tb.tb_lineno
            tb = tb.tb_next
        text = f'{type(e).__name__}: {e}'
        if isinstance(e, NameError) and getattr(e, 'name', None):
            import difflib, builtins
            close = difflib.get_close_matches(e.name, list(run.__globals__) + dir(builtins), 1)
            if close:
                text += f'. Did you mean {close[0]}?'
        return to_js([None, None, text + (f' (line {line})' if line else ''), _printed(out)])
    finally:
        sys.stdout, sys.stderr = sys.__stdout__, sys.__stderr__
    shown = advolition._shown
    return to_js([action, to_js(shown, dict_converter=js.Object.fromEntries) if shown is not None else None, None, _printed(out)])
_turn\`;

self.onmessage = async (event) => {
    const message = event.data;
    if (message.type === 'load') {
        let error = null;
        try {
            if (!py) {
                py = await loadPyodide({ indexURL: ${JSON.stringify(pyodide)}, env: { PYTHONHASHSEED: '0' } });
                ${SandboxedBot.lockdownSource()}
            }
            py.FS.writeFile('/home/pyodide/advolition.py', message.lib);
            py.runPython(${JSON.stringify(SandboxedBot.SEEDED_RANDOM)})(message.seed >>> 0);
            turn = py.runPython(TURN);
            // The program runs as a module of its own, registered like an
            // imported one (dataclasses and pickle look it up there).
            const ns = py.runPython("import sys, types\\n_m = types.ModuleType('__robot__')\\nsys.modules['__robot__'] = _m\\n_m.__dict__");
            py.globals.get('_start_load')();
            try {
                py.runPython(message.code, { globals: ns, filename: 'robot.py' });
            } catch (e) {
                const d = describePython(e);
                throw new Error((d.line ? 'its program has an error on line ' + d.line + ':\\n' : 'its program has an error:\\n') + d.message);
            } finally {
                py.globals.get('_end_load')();
            }
            run = ns.get('run');
            if (!run || !py.runPython('callable(run)', { globals: ns }))
                error = "its program has no run(my) function (it must be called run, all in small letters), so it would do nothing.";
        } catch (e) {
            error = e && e.message ? e.message : String(e);
        }
        self.postMessage({ type: 'loaded', error: error });
    } else if (message.type === 'run') {
        try {
            const [action, shown, failure, printed] = turn(run, message.myData);
            if (failure) self.postMessage({ type: 'decision', id: message.id, error: failure, printed: printed || undefined });
            else self.postMessage({ type: 'decision', id: message.id, action: action === null ? undefined : action, shown: shown === undefined ? null : shown, printed: printed || undefined });
        } catch (e) {
            const d = describePython(e);
            self.postMessage({ type: 'decision', id: message.id, error: d.line ? d.message + ' (line ' + d.line + ')' : d.message });
        }
    }
};
`;
    }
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
// -- lockdown --
${SandboxedBot.lockdownSource()}

let program = null;

// console.log lines go to the robot's log (at most 3 a turn).
let __printed = [];
const __print = (...args) => {
    if (__printed.length >= 3) return;
    try { __printed.push(args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ').slice(0, 300)); } catch (e) { __printed.push(String(args[0])); }
};
self.console = { log: __print, info: __print, warn: __print, error: __print, debug: __print };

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
        __printed = [];
        try {
            const action = program.run(message.myData);
            let shown = null;
            try { shown = program.shown ? JSON.parse(JSON.stringify(program.shown)) : null; } catch (e) {}
            self.postMessage({ type: 'decision', id: message.id, action: action, shown: shown, printed: __printed });
        } catch (e) {
            self.postMessage({ type: 'decision', id: message.id, error: describeError(e), printed: __printed });
        }
    }
};
`;
    }
}
