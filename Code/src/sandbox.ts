/**
 * Robot programs run in a sandbox: each one gets its own Web Worker. A program
 * only sees the data it is sent each turn and the action classes it needs
 * (Vector, Program, Move, Scan, ...). It can't reach the game, the page, or
 * other robots' programs.
 */

interface BotDecision {
    action?: any;
    error?: string;
    shown?: any;   // what the program last passed to show(), if anything
}

interface Bot {
    decide(myData: ScanData): Promise<BotDecision>;
    stop(): void;
}

/**
 * Runs a trusted program directly in the page, without a sandbox. Used for
 * built-in robots and tests, never for uploaded files.
 */
class LocalBot implements Bot {
    program: Program;

    constructor(program: Program) {
        this.program = program;
    }

    async decide(myData: ScanData): Promise<BotDecision> {
        try {
            const action = this.program.run(structuredClone(myData));
            return { action: action, shown: this.program.shown };
        } catch(error) {
            return { error: error instanceof Error ? error.message : String(error) };
        }
    }

    stop() {}
}

/**
 * Runs an uploaded program inside its own Web Worker.
 */
class SandboxedBot implements Bot {
    // How long a program may take to load or to choose an action. A program
    // that runs over is stopped, and its robot does nothing for the rest of the game.
    static timeLimitMs = 1000;

    worker: Worker;
    isStopped = false;
    nextRequestID = 0;
    pending = new Map<number, (decision: BotDecision) => void>();

    private constructor(worker: Worker) {
        this.worker = worker;
        this.worker.onmessage = (event) => {
            const message = event.data;
            if(message && message.type === 'decision') {
                const reply = this.pending.get(message.id);
                if(reply) {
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
    static async load(code: string, seed: number = Math.floor(Math.random() * 4294967296)): Promise<SandboxedBot> {
        // Catch syntax errors first, with their line number, without running anything.
        const syntax = await SandboxedBot.findSyntaxError(code);
        if(syntax) throw new Error(`its program has an error on line ${syntax.line}:\n${syntax.message}`);
        return SandboxedBot.start(code, seed);
    }

    /**
     * Checks code for syntax errors without running it. Returns the first
     * error's message and line (and column), or null if the code parses.
     */
    static async findSyntaxError(code: string): Promise<{ message: string, line: number, column: number } | null> {
        // new Function only parses the code; it never runs it.
        try { new Function(code); return null; }
        catch(e) { if(!(e instanceof SyntaxError)) return null; }

        // The parser's exception has no line number, but a worker started from
        // the code reports one when it fails to start. Code with a syntax error
        // never runs at all, so this is safe.
        return new Promise((resolve) => {
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            const worker = new Worker(url);
            const done = (result: { message: string, line: number, column: number }) => {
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
                if(brace && brace.line < event.lineno) {
                    done({ message: `A } is probably missing just before this line: the block that starts on line ${brace.opener} is never closed (the browser only noticed further down)`, line: brace.line, column: 1 });
                } else {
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
    static misalignedBrace(code: string): { line: number, opener: number } | null {
        const lines = code.split('\n');
        const stack: { indent: number, line: number }[] = [];
        let inBlockComment = false;
        let continues = false, statementIndent = 0;   // a statement split over several lines
        for(let n = 0; n < lines.length; n++) {
            const raw = lines[n];
            const ownIndent = raw.length - raw.trimStart().length;
            if(!continues) statementIndent = ownIndent;
            const indent = statementIndent;
            let quote = '';
            const start = raw.trimStart();
            let startsWithBrace = !inBlockComment && start.startsWith('}');
            const top = stack[stack.length - 1];
            if(!inBlockComment && !continues && top && start && !/^(\/\/|\/\*|\*|[}\])])/.test(start) && indent <= top.indent)
                return { line: n + 1, opener: top.line };
            for(let k = 0; k < raw.length; k++) {
                const c = raw[k], next = raw[k + 1];
                if(inBlockComment) { if(c === '*' && next === '/') { inBlockComment = false; k++; } continue; }
                if(quote) { if(c === '\\') k++; else if(c === quote) quote = ''; continue; }
                if(c === '/' && next === '/') break;
                if(c === '/' && next === '*') { inBlockComment = true; k++; continue; }
                if(c === '"' || c === "'" || c === '`') { quote = c; continue; }
                if(c === '{') stack.push({ indent, line: n + 1 });
                else if(c === '}') {
                    const open = stack.pop();
                    if(open && startsWithBrace && k === ownIndent && open.indent !== ownIndent) {
                        // Find the earlier opener this } really lines up with.
                        const match = [...stack].reverse().find(o => o.indent === indent);
                        return { line: n + 1, opener: match ? match.line : open.line };
                    }
                }
                startsWithBrace = false;
            }
            // The statement goes on if this line ends with an operator, comma or open bracket.
            const code = raw.replace(/\/\/.*$/, '').trimEnd();
            if(code && !inBlockComment) continues = /(&&|\|\||[(,+\-*/?:=\[!<>])$/.test(code);
        }
        return null;
    }

    // A plain-words hint for a common error while a program runs, or ''.
    static runtimeHint(error: string): string {
        const undefinedName = error.match(/(\S+) is not defined/);
        if (undefinedName) return `Is "${undefinedName[1]}" spelled right? Names are case-sensitive; the actions are Scan, Move, Take, Drop, Equip, Unequip, Attack and Say.`;
        const missing = error.match(/Cannot read properties of (undefined|null) \(reading '([^']*)'\)/);
        if (missing) return `Something on that line is ${missing[1]} (it doesn't exist), so it has no "${missing[2]}". Usually a misspelled property name further up (such as best.position instead of best.pos; the Helpers panel lists the right names), a robot or item that isn't there (check for null or undefined before using it), or a helper that found nothing.`;
        if (/is not a function/.test(error)) return 'Check the spelling of the function or method name, and that what comes before the dot is what you think it is.';
        return '';
    }

    static withHint(message: string) {
        if(/Unexpected end of input/.test(message)) return message + ' (a closing } or ) may be missing)';
        if(/missing \) after argument list/.test(message)) return message + ' (a ) is missing on this line, or a , between two things passed to a function: count the ( and ) on the line)';
        if(/Invalid or unexpected token/.test(message)) return message + ' (often text in quotes that isn\'t closed, or a stray character)';
        if(/Unexpected (identifier|token)/.test(message)) return message + ' (check this line and the one above: a word may be misspelled, such as iff for if, or a } , ) or ; may be missing)';
        return message;
    }

    private static start(code: string, seed: number): Promise<SandboxedBot> {
        const source = new Blob([SandboxedBot.workerSource()], { type: 'text/javascript' });
        const url = URL.createObjectURL(source);
        const worker = new Worker(url);
        URL.revokeObjectURL(url);

        return new Promise((resolve, reject) => {
            const fail = (reason: string) => {
                clearTimeout(timer);
                worker.terminate();
                reject(new Error(reason));
            };
            const timer = setTimeout(() => fail(`it took longer than ${SandboxedBot.timeLimitMs} ms to load.`), SandboxedBot.timeLimitMs);

            worker.onmessage = (event) => {
                if(!event.data || event.data.type !== 'loaded') return;
                if(event.data.error) {
                    fail(event.data.error);
                } else {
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

    decide(myData: ScanData): Promise<BotDecision> {
        if(this.isStopped) return Promise.resolve({});

        const id = this.nextRequestID ++;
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
        if(this.isStopped) return;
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
    static workerSource(): string {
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
            if (!program || typeof program.run !== 'function') {
                error = "its program file must end by creating the program, for example: new MyProgram();";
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
