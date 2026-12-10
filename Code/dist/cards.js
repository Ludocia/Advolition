"use strict";
/**
 * Robot cards: a trading-card image of a robot with its full source code stored
 * in a visible "code strip" of small shaded blocks. The image shows both sides
 * of the card next to each other: the front (name, art, description) and the
 * back (a listing of the code above the code strip, which grows to fit). Cards
 * can be shared as images; loading one in the workshop reads the code back out.
 *
 * How the code strip works:
 * - The code is compressed, followed by a checksum, and split into Reed-Solomon
 *   blocks (the error correction QR codes use), so small damage is repaired and
 *   anything worse is rejected rather than loaded garbled.
 * - Each block of the strip is one of four brightness levels (2 bits). JPEG
 *   compression keeps brightness much better than colour, so the strip survives
 *   re-compression even though it is tinted to match the card.
 * - The bottom row of the strip is a calibration row of all four shades, and the
 *   strip sits at a fixed place on the card, so it is found and read correctly
 *   even after the image is resized.
 * - Older cards (front only, 750 x 1050, with a smaller strip on the front) can
 *   still be read.
 */
var Cards;
(function (Cards) {
    // ------------------------------------------------------------------------
    // Card geometry. Each side of the card is 750 x 1050 (2.5 x 3.5 inches at
    // 300 dpi); the image shows the front and the back side by side.
    // ------------------------------------------------------------------------
    Cards.SIDE = 750;
    Cards.WIDTH = 2 * Cards.SIDE, Cards.HEIGHT = 1050;
    Cards.LOAD_URL = 'https://darozak.github.io/Advolition/';
    const CELL = 3; // size of one strip block, in pixels
    const MIN_DATA_ROWS = 8;
    const layout = (width, x, bottom, maxHeight) => {
        const cols = Math.floor(690 / CELL), rows = Math.floor(maxHeight / CELL);
        const capacity = Math.floor((cols * (rows - 1)) / 4);
        return { width, height: Cards.HEIGHT, x, bottom, cols, rows, maxBlocks: Math.floor((capacity - META_DATA - META_PARITY) / (RS_DATA + RS_PARITY)) };
    };
    const RS_DATA = 223, RS_PARITY = 32; // Reed-Solomon (255, 223): fixes 16 bad bytes per block
    const META_DATA = 8, META_PARITY = 16; // a small, heavily protected header
    /** Cards made now: the strip fills the back, up to just under the title bar. */
    const CARD = layout(Cards.WIDTH, Cards.SIDE + 30, 966, 864);
    /** The first cards: front only, with a small strip at the bottom. Read only. */
    const OLD_CARD = layout(Cards.SIDE, 30, 966, 180);
    const rowTop = (L, row) => L.bottom - (row + 1) * CELL;
    const MAGIC = [65, 68, 86, 1]; // "ADV" + format version 1
    // Four brightness levels (luma). Symbols use a Gray code, so mixing up two
    // neighbouring shades only flips one bit.
    const LEVEL_LUMA = [18, 92, 166, 240];
    const GRAY = [0, 1, 3, 2]; // 2-bit value -> level index
    const UNGRAY = [0, 1, 3, 2]; // level index -> 2-bit value
    const MAX_PAYLOAD = CARD.maxBlocks * RS_DATA;
    /** The most compressed code a card can hold, in bytes. */
    Cards.MAX_PACKED = MAX_PAYLOAD - 4;
    // ------------------------------------------------------------------------
    // Reed-Solomon over GF(256), polynomial 0x11d ("Reed-Solomon codes for coders").
    // Polynomials are arrays with the highest-degree coefficient first.
    // ------------------------------------------------------------------------
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    (() => {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 256)
                x ^= 0x11d;
        }
        for (let i = 255; i < 512; i++)
            EXP[i] = EXP[i - 255];
    })();
    const gmul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;
    const gdiv = (a, b) => a ? EXP[(LOG[a] + 255 - LOG[b]) % 255] : 0;
    const gpow = (a, n) => EXP[(LOG[a] * n) % 255];
    const ginv = (a) => EXP[255 - LOG[a]];
    function polyMul(p, q) {
        const r = new Array(p.length + q.length - 1).fill(0);
        for (let i = 0; i < p.length; i++)
            for (let j = 0; j < q.length; j++)
                r[i + j] ^= gmul(p[i], q[j]);
        return r;
    }
    function polyEval(p, x) {
        let y = p[0];
        for (let i = 1; i < p.length; i++)
            y = gmul(y, x) ^ p[i];
        return y;
    }
    function polyAdd(p, q) {
        const r = new Array(Math.max(p.length, q.length)).fill(0);
        for (let i = 0; i < p.length; i++)
            r[i + r.length - p.length] = p[i];
        for (let i = 0; i < q.length; i++)
            r[i + r.length - q.length] ^= q[i];
        return r;
    }
    const polyScale = (p, x) => p.map(c => gmul(c, x));
    function rsEncode(data, nsym) {
        let gen = [1];
        for (let i = 0; i < nsym; i++)
            gen = polyMul(gen, [1, EXP[i]]);
        const out = data.concat(new Array(nsym).fill(0));
        for (let i = 0; i < data.length; i++) {
            const c = out[i];
            if (c)
                for (let j = 1; j < gen.length; j++)
                    out[i + j] ^= gmul(gen[j], c);
        }
        return data.concat(out.slice(data.length));
    }
    /** Repairs a block. Returns its data and how many bytes were fixed, or null if it can't be repaired. */
    function rsDecode(input, nsym) {
        const msg = input.slice();
        const synd = [0];
        let bad = false;
        for (let i = 0; i < nsym; i++) {
            const v = polyEval(msg, EXP[i]);
            synd.push(v);
            if (v)
                bad = true;
        }
        if (!bad)
            return { data: msg.slice(0, msg.length - nsym), fixed: 0 };
        // Berlekamp-Massey: the error locator polynomial.
        let errLoc = [1], oldLoc = [1];
        for (let i = 0; i < nsym; i++) {
            const K = i + 1;
            let delta = synd[K];
            for (let j = 1; j < errLoc.length; j++)
                delta ^= gmul(errLoc[errLoc.length - 1 - j], synd[K - j]);
            oldLoc = oldLoc.concat([0]);
            if (delta) {
                if (oldLoc.length > errLoc.length) {
                    const newLoc = polyScale(oldLoc, delta);
                    oldLoc = polyScale(errLoc, ginv(delta));
                    errLoc = newLoc;
                }
                errLoc = polyAdd(errLoc, polyScale(oldLoc, delta));
            }
        }
        while (errLoc.length && errLoc[0] === 0)
            errLoc.shift();
        const errs = errLoc.length - 1;
        if (errs * 2 > nsym)
            return null;
        // Chien search: which bytes are wrong.
        const rev = errLoc.slice().reverse(), pos = [];
        for (let i = 0; i < msg.length; i++)
            if (polyEval(rev, gpow(2, i)) === 0)
                pos.push(msg.length - 1 - i);
        if (pos.length !== errs)
            return null;
        // Forney: the size of each error.
        const coef = pos.map(p => msg.length - 1 - p);
        let errataLoc = [1];
        for (const c of coef)
            errataLoc = polyMul(errataLoc, polyAdd([1], [gpow(2, c), 0]));
        const prod = polyMul(synd.slice().reverse(), errataLoc);
        const evaluator = prod.slice(Math.max(0, prod.length - errataLoc.length));
        const X = coef.map(c => gpow(2, c));
        for (let i = 0; i < X.length; i++) {
            const xiInv = ginv(X[i]);
            let prime = 1;
            for (let j = 0; j < X.length; j++)
                if (j !== i)
                    prime = gmul(prime, 1 ^ gmul(xiInv, X[j]));
            if (!prime)
                return null;
            msg[pos[i]] ^= gdiv(gmul(X[i], polyEval(evaluator, xiInv)), prime);
        }
        for (let i = 0; i < nsym; i++)
            if (polyEval(msg, EXP[i]))
                return null;
        return { data: msg.slice(0, msg.length - nsym), fixed: errs };
    }
    // ------------------------------------------------------------------------
    // Packing the code into bytes, and back.
    // ------------------------------------------------------------------------
    function crc32(bytes) {
        let crc = 0xffffffff;
        for (const b of bytes) {
            let c = (crc ^ b) & 0xff;
            for (let k = 0; k < 8; k++)
                c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
            crc = (crc >>> 8) ^ c;
        }
        return (crc ^ 0xffffffff) >>> 0;
    }
    async function deflate(bytes) {
        return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    }
    async function inflate(bytes) {
        return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    // Every byte is XORed with a fixed pseudo-random stream before it is drawn
    // (and again after it is read), so runs of identical bytes don't show up as
    // stripes. QR codes use masks for the same reason.
    function scramble(bytes) {
        let s = 0x41445631;
        return bytes.map(b => {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
            return b ^ (((t ^ (t >>> 14)) >>> 0) & 255);
        });
    }
    /** Packs code for a card. Throws if it is too big to fit. */
    async function pack(code) {
        const text = new TextEncoder().encode(code);
        const packed = await deflate(text);
        const crc = crc32(text);
        const payload = Array.from(packed).concat([crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255]);
        if (payload.length > MAX_PAYLOAD) {
            throw new Error(`This script is too big to fit on a card: it packs to ${packed.length.toLocaleString()} bytes, and a card holds ${Cards.MAX_PACKED.toLocaleString()}. It can still battle.`);
        }
        const blocks = Math.ceil(payload.length / RS_DATA);
        const out = rsEncode([...MAGIC, blocks, packed.length >> 8, packed.length & 255, 0], META_PARITY);
        // Encode each block, then interleave so a damaged patch is spread over many blocks.
        const encoded = [];
        for (let b = 0; b < blocks; b++) {
            const chunk = payload.slice(b * RS_DATA, (b + 1) * RS_DATA);
            while (chunk.length < RS_DATA)
                chunk.push(0);
            encoded.push(rsEncode(chunk, RS_PARITY));
        }
        for (let i = 0; i < 255; i++)
            for (let b = 0; b < blocks; b++)
                out.push(encoded[b][i]);
        return { bytes: out, blocks, packed: packed.length, raw: text.length };
    }
    Cards.pack = pack;
    async function unpack(bytes, maxBlocks) {
        const meta = rsDecode(bytes.slice(0, META_DATA + META_PARITY), META_PARITY);
        if (!meta || MAGIC.some((m, i) => meta.data[i] !== m))
            return { ok: false, reason: 'No Advolition code strip was found on this image.' };
        const blocks = meta.data[4], length = (meta.data[5] << 8) | meta.data[6];
        if (!blocks || blocks > maxBlocks)
            return { ok: false, reason: "The card's code strip is damaged." };
        const body = bytes.slice(META_DATA + META_PARITY);
        let packed = [], fixed = meta.fixed;
        for (let b = 0; b < blocks; b++) {
            const block = [];
            for (let i = 0; i < 255; i++)
                block.push(body[i * blocks + b]);
            const r = rsDecode(block, RS_PARITY);
            if (!r)
                return { ok: false, reason: "The card's code strip is too damaged to repair. The image was probably re-compressed or shrunk too much; try the original image." };
            fixed += r.fixed;
            packed = packed.concat(r.data);
        }
        const c = packed.slice(length, length + 4);
        const crc = ((c[0] << 24) | (c[1] << 16) | (c[2] << 8) | c[3]) >>> 0;
        let text;
        try {
            text = await inflate(new Uint8Array(packed.slice(0, length)));
        }
        catch (e) {
            return { ok: false, reason: "The card's code could not be unpacked." };
        }
        if (crc32(text) !== crc)
            return { ok: false, reason: "The card's code failed its checksum, so it wasn't loaded." };
        return { ok: true, code: new TextDecoder('utf-8', { ignoreBOM: true }).decode(text), fixed };
    }
    /**
     * Reads a robot's name (its Program class), and from the comment block at the
     * top of its code: the special fields "// @description", "// @designer" (or
     * "// @author"), "// @version", "// @colour" and "// @traits", a tagline
     * (the first comment line) and a numbered list of abilities. Without
     * @traits, traits are guessed from the code.
     */
    // The robot's name: the class that extends Program. Only classes declared at
    // the start of a line count (not ones mentioned in comments); if there are
    // several, the one the file creates at the end (`new Name();`) wins.
    function robotName(code) {
        const id = '[\\p{L}\\p{N}_$]+';
        const declared = [...code.matchAll(new RegExp(`^[ \\t]*(?:export\\s+)?class\\s+(${id})\\s+extends\\s+Program\\b`, 'gmu'))].map(m => m[1]);
        const created = (code.match(new RegExp(`new\\s+(${id})\\s*\\(\\s*\\)\\s*;?\\s*$`, 'u')) || [])[1];
        if (created && declared.includes(created))
            return created;
        if (declared.length)
            return declared[0];
        const any = (code.match(new RegExp(`class\\s+(${id})\\s+extends\\s+Program\\b`, 'u')) || [])[1];
        if (any)
            return any;
        // A plain function run(myData), or a Python robot, has no class: use its @name, if any.
        const named = code.match(/^\s*(?:\/\/|#)\s*@name\s+(\S.*)$/m);
        return named ? named[1].trim().replace(/\s+/g, '') || 'Unnamed Robot' : 'Unnamed Robot';
    }
    // The card fields a robot's code can set.
    Cards.FIELDS = ['name', 'description', 'designer', 'author', 'version', 'colour', 'color', 'traits'];
    // Card fields in the code that aren't known (probably misspelled), each
    // with the known field it most likely meant, if one is close.
    function unknownFields(code) {
        const distance = (a, b) => {
            const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
            for (let j = 1; j <= b.length; j++)
                d[0][j] = j;
            for (let i = 1; i <= a.length; i++)
                for (let j = 1; j <= b.length; j++)
                    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            return d[a.length][b.length];
        };
        return Object.keys(describe(code).fields).filter(f => !Cards.FIELDS.includes(f)).map(field => {
            const best = Cards.FIELDS.map(k => ({ k, d: distance(field, k) })).sort((x, y) => x.d - y.d)[0];
            return { field, meant: best.d <= 2 ? best.k : '' };
        });
    }
    Cards.unknownFields = unknownFields;
    // Problems with a robot's card fields, in words (none: []).
    // A name cut to 30 characters, at the end of a word where there is one.
    function shortName(name) {
        if (name.length <= 30)
            return name;
        const cut = name.slice(0, 31), space = cut.lastIndexOf(' ');
        return (space >= 15 ? cut.slice(0, space) : name.slice(0, 30)).trim();
    }
    function fieldWarnings(code) {
        const warnings = [];
        const unknown = unknownFields(code).map(u => `"@${u.field}"${u.meant ? ` (did you mean @${u.meant}?)` : ''}`);
        if (unknown.length)
            warnings.push(`This code has a card field the game doesn't know: ${unknown.join(', ')}. The fields are @${Cards.FIELDS.filter(f => f !== 'color' && f !== 'author').join(', @')}.`);
        const fields = describe(code).fields;
        const colour = (fields.colour || fields.color || '').trim();
        if (colour && !Object.prototype.hasOwnProperty.call(Cards.COLOURS, colour.toLowerCase()))
            warnings.push(`"@colour ${colour}" isn't one of the card colours, so a colour is picked for it. The colours are ${Object.keys(Cards.COLOURS).join(', ')}.`);
        const name = (fields.name || '').replace(/\s+/g, ' ').trim();
        if (name.length > 30)
            warnings.push(`The @name is longer than 30 characters, so it is cut to "${shortName(name)}".`);
        if (!fields.name && /\/\*[\s\S]*?@name\b[\s\S]*?\*\//.test(code))
            warnings.push('Card fields such as @name only count in // comment lines at the very top of the code, not inside /* */.');
        return warnings;
    }
    Cards.fieldWarnings = fieldWarnings;
    function describe(code) {
        const className = robotName(code);
        const header = [];
        for (const line of code.split('\n')) {
            const t = line.trim();
            // Comment lines: // in JavaScript, # in Python.
            if (t.startsWith('//'))
                header.push(t.replace(/^\/\/\s*/, ''));
            else if (t.startsWith('#') && !t.startsWith('#!'))
                header.push(t.replace(/^#\s*/, ''));
            else if (t)
                break;
        }
        // A description or traits list can continue on the following comment
        // lines, up to a blank one; the other fields are one line each.
        const fields = {};
        let field = null;
        for (const l of header) {
            const m = l.match(/^@(\w+)\s*(.*)$/);
            if (m) {
                field = m[1].toLowerCase();
                fields[field] = m[2].trim();
                if (!['description', 'traits'].includes(field))
                    field = null;
            }
            else if (field && l)
                fields[field] += ' ' + l;
            else
                field = null;
        }
        if (!fields.designer && fields.author)
            fields.designer = fields.author;
        // The robot's name: its "// @name" field, or else its class name.
        const name = shortName((fields.name || '').replace(/\s+/g, ' ').trim()) || className;
        const plain = header.filter(l => !/^@\w+/.test(l));
        const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let tagline = (plain[0] || '').replace(new RegExp('^(' + escape(name) + '|' + escape(className) + '):\\s*', 'iu'), '');
        tagline = tagline.charAt(0).toUpperCase() + tagline.slice(1);
        const abilities = [];
        let inAbility = false;
        for (const l of header) {
            if (/^\d+\.\s/.test(l)) {
                abilities.push(l.replace(/^\d+\.\s*/, ''));
                inAbility = true;
            }
            else if (inAbility && l)
                abilities[abilities.length - 1] += ' ' + l;
            else
                inAbility = false;
        }
        // Trait badges: the code's "// @traits" field (a comma-separated
        // list), or else guessed from the code, the most telling first.
        let traits = [];
        if (fields.traits)
            traits = fields.traits.split(',').map(t => t.trim()).filter(t => t).slice(0, 6);
        else {
            // JavaScript (new Take) or Python (Take, and the library's steps).
            const takes = /\bTake\(|pick_up_here\(|\brelock\(/.test(code), attacks = /\bAttack\(|fire_back\(/.test(code);
            if (takes && /['"]Nest['"]/.test(code))
                traits.push('Raider');
            if (attacks && /robotMap/.test(code) && /bounty|prey|\bhunt/i.test(code))
                traits.push('Hunter');
            if (attacks && !takes)
                traits.push('Guard');
            if (/isTreasure|[Tt]reasure/.test(code) && takes)
                traits.push('Treasure Seeker');
            if (/\bflee|run away|runs? from|escape|keep away/i.test(code))
                traits.push('Evasive');
            if (attacks && /lastHit|fire_back\(/.test(code))
                traits.push('Retaliator');
            else if (attacks && !traits.includes('Guard'))
                traits.push('Fighter');
            if (takes)
                traits.push('Collector');
            if (/\bDrop\(|\bbank\(/.test(code))
                traits.push('Banker');
            if (/findPath|find_path|[Ff]rontier|explore_target/.test(code))
                traits.push('Explorer');
            for (const w of ['Railgun', 'Ion Gun', 'Blaster', 'Shield'])
                if (code.includes(w))
                    traits.push(w);
            traits = traits.slice(0, 6);
        }
        return { name, tagline, abilities, traits, fields, lines: code.split('\n').length };
    }
    Cards.describe = describe;
    // ------------------------------------------------------------------------
    // Drawing.
    // ------------------------------------------------------------------------
    function hashString(s) {
        let h = 2166136261;
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }
    const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
    /**
     * The card colours: hues spaced so that each looks different (an evenly
     * spread hue would come out green far too often, because a wide band of
     * hues all looks green).
     */
    Cards.COLOURS = {
        red: 0, vermilion: 18, orange: 34, gold: 50, lime: 85, green: 135, teal: 172,
        cyan: 192, sky: 210, blue: 232, indigo: 255, violet: 278, magenta: 305, pink: 332,
    };
    /**
     * The card's colour (its hue, 0-359): the one named by the code's
     * "// @colour" field, or else one picked from its class name and designer
     * (so it stays the same when the code is edited or the robot renamed
     * with @name).
     */
    function hueOf(code) {
        const fields = describe(code).fields;
        const named = (fields.colour || fields.color || "").trim().toLowerCase();
        if (Object.prototype.hasOwnProperty.call(Cards.COLOURS, named))
            return Cards.COLOURS[named];
        const hues = Object.values(Cards.COLOURS);
        return hues[hashString(robotName(code) + '|' + (fields.designer || '')) % hues.length];
    }
    Cards.hueOf = hueOf;
    /**
     * The colours robots get in a battle, in order: each keeps its card's
     * colour, unless it is too close to an earlier robot's; then it gets the
     * card colour that stands out most from all of them (the nearest such, if
     * several stand out as much). The workshop
     * shows the same colours, so a robot looks the same in both.
     */
    function battleHues(hues) {
        const gap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
        const chosen = [];
        for (const hue of hues) {
            const free = (h) => chosen.every(c => gap(h, c) >= 30);
            if (free(hue)) {
                chosen.push(hue);
                continue;
            }
            const apart = (h) => Math.min(...chosen.map(c => gap(h, c)));
            const options = Object.values(Cards.COLOURS).sort((a, b) => apart(b) - apart(a) || gap(a, hue) - gap(b, hue));
            chosen.push(options[0]);
        }
        return chosen;
    }
    Cards.battleHues = battleHues;
    // An RGB colour of exactly the given luma, in the card's hue.
    function stripColour(hue, luma) {
        const c = document.createElement('canvas').getContext('2d');
        c.fillStyle = hsl(hue, 55, 50);
        c.fillRect(0, 0, 1, 1);
        const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
        const base = 0.299 * r + 0.587 * g + 0.114 * b;
        let k;
        if (luma <= base) {
            k = luma / base;
            return [r * k, g * k, b * k].map(Math.round);
        }
        k = (luma - base) / (255 - base);
        return [r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k].map(Math.round);
    }
    // Draws one line of text no wider than maxW: the font shrinks down to
    // minSize, and then the text is cut short with "…".
    function fitText(ctx, text, x, y, maxW, font, size, minSize) {
        ctx.font = font(size);
        while (size > minSize && ctx.measureText(text).width > maxW)
            ctx.font = font(--size);
        if (ctx.measureText(text).width > maxW) {
            while (text && ctx.measureText(text + '…').width > maxW)
                text = text.slice(0, -1);
            text += '…';
        }
        ctx.fillText(text, x, y);
    }
    function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
        const words = text.split(/\s+/);
        let line = '', lines = 0;
        for (let i = 0; i < words.length; i++) {
            const test = line ? line + ' ' + words[i] : words[i];
            if (ctx.measureText(test).width > maxW && line) {
                if (lines === maxLines - 1) {
                    while (ctx.measureText(line + '…').width > maxW)
                        line = line.slice(0, -1);
                    ctx.fillText(line + '…', x, y);
                    return y + lineH;
                }
                ctx.fillText(line, x, y, maxW);
                y += lineH;
                lines++;
                line = words[i];
            }
            else
                line = test;
        }
        if (line) {
            ctx.fillText(line, x, y, maxW);
            y += lineH;
        }
        return y;
    }
    // A robot portrait. It is generated from the robot's name and designer
    // (not its whole code), so it stays the same when the code is edited, and
    // every robot looks different: the body, head, arms and the way it moves
    // each come in several kinds.
    function drawRobotArt(ctx, x, y, w, h, seed, hue) {
        const bg = ctx.createLinearGradient(x, y, x, y + h);
        bg.addColorStop(0, hsl(hue, 30, 16));
        bg.addColorStop(1, hsl(hue, 35, 8));
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = hsl(hue, 25, 22);
        ctx.lineWidth = 1;
        for (let gx = x; gx < x + w; gx += 30) {
            ctx.beginPath();
            ctx.moveTo(gx + 0.5, y);
            ctx.lineTo(gx + 0.5, y + h);
            ctx.stroke();
        }
        for (let gy = y; gy < y + h; gy += 30) {
            ctx.beginPath();
            ctx.moveTo(x, gy + 0.5);
            ctx.lineTo(x + w, gy + 0.5);
            ctx.stroke();
        }
        const rnd = (n) => { seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0; seed = (seed ^ (seed >>> 13)) >>> 0; return (seed % 1000) / 1000 * n; };
        const pick = (n) => Math.min(n - 1, Math.floor(rnd(n)));
        const body = pick(4), head = pick(3), feet = pick(4), arms = pick(3);
        const cx = x + w / 2, cy = y + h / 2 + 20;
        const bodyW = [170 + rnd(60), 150 + rnd(40), 110 + rnd(30), 230 + rnd(40)][body];
        const bodyH = [120 + rnd(40), 130 + rnd(30), 160 + rnd(30), 90 + rnd(20)][body];
        const headW = Math.min(bodyW + 20, 110 + rnd(60)), headH = 70 + rnd(35);
        const main = hsl(hue, 60, 55), dark = hsl(hue, 55, 32), light = hsl(hue, 70, 75), eye = hsl((hue + 180) % 360, 90, 60);
        const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 230);
        glow.addColorStop(0, hsl(hue, 80, 50));
        glow.addColorStop(1, 'transparent');
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = glow;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 1;
        const outline = () => { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke(); };
        const rr = (rx, ry, rw, rh, r, fill) => {
            ctx.beginPath();
            ctx.roundRect(rx, ry, rw, rh, r);
            ctx.fillStyle = fill;
            ctx.fill();
            outline();
        };
        const circle = (ex, ey, r, fill) => { ctx.beginPath(); ctx.arc(ex, ey, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); };
        const bottom = cy + bodyH / 2;
        // How it moves: legs, treads, two big wheels, or hovering.
        if (feet == 0) {
            rr(cx - bodyW / 2 + 5, bottom - 10, 44, 62, 14, dark);
            rr(cx + bodyW / 2 - 49, bottom - 10, 44, 62, 14, dark);
        }
        else if (feet == 1) {
            const left = cx - bodyW / 2 - 15, width = bodyW + 30;
            rr(left, bottom - 5, width, 46, 22, dark);
            const wheels = 6, r = 10;
            for (let k = 0; k < wheels; k++)
                circle(left + 22 + k * (width - 44) / (wheels - 1), bottom + 18, r, '#222');
        }
        else if (feet == 2) {
            for (const side of [-1, 1]) {
                circle(cx + side * (bodyW / 2 - 18), bottom + 22, 34, '#222');
                outline();
                circle(cx + side * (bodyW / 2 - 18), bottom + 22, 14, dark);
            }
        }
        else {
            const thrust = ctx.createRadialGradient(cx, bottom + 30, 4, cx, bottom + 30, 70);
            thrust.addColorStop(0, eye);
            thrust.addColorStop(1, 'transparent');
            ctx.fillStyle = thrust;
            ctx.fillRect(cx - 80, bottom, 160, 70);
            rr(cx - bodyW / 3, bottom - 6, bodyW * 2 / 3, 20, 10, dark);
        }
        // Arms: plain, claws, or a gun on each side.
        for (const side of [-1, 1]) {
            const ax = side < 0 ? cx - bodyW / 2 - 38 : cx + bodyW / 2 + 2;
            rr(ax, cy - 20, 36, 90, 16, dark);
            if (arms == 1) {
                ctx.beginPath();
                ctx.arc(ax + 18, cy + 80, 16, 0.2 * Math.PI, 0.8 * Math.PI, true);
                ctx.strokeStyle = dark;
                ctx.lineWidth = 9;
                ctx.stroke();
            }
            if (arms == 2)
                rr(ax + (side < 0 ? -26 : 26), cy + 10, 36, 16, 6, '#333');
        }
        // Body: a box, a barrel, a tall tower or a low wide tank, with a chest panel.
        if (body == 1) {
            ctx.beginPath();
            ctx.ellipse(cx, cy, bodyW / 2, bodyH / 2, 0, 0, 7);
            ctx.fillStyle = main;
            ctx.fill();
            outline();
        }
        else
            rr(cx - bodyW / 2, cy - bodyH / 2, bodyW, bodyH, body == 3 ? 36 : 22, main);
        rr(cx - bodyW / 4, cy - bodyH / 4, bodyW / 2, bodyH / 2, 10, dark);
        const lights = 2 + pick(3);
        for (let k = 0; k < lights; k++)
            circle(cx + (k - (lights - 1) / 2) * 22, cy, 7, [eye, light, '#fff'][k % 3]);
        // Head: square, dome or visor, with an antenna and one to three eyes.
        const hy = cy - bodyH / 2 - headH + 8;
        ctx.strokeStyle = dark;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx, hy);
        ctx.lineTo(cx + rnd(30) - 15, hy - 40 - rnd(30));
        ctx.stroke();
        circle(cx, hy - 45 - rnd(10), 10, eye);
        if (head == 1) {
            ctx.beginPath();
            ctx.ellipse(cx, hy + headH, headW / 2, headH, 0, Math.PI, 2 * Math.PI);
            ctx.closePath();
            ctx.fillStyle = light;
            ctx.fill();
            outline();
        }
        else
            rr(cx - headW / 2, hy + (head == 2 ? headH / 3 : 0), headW, head == 2 ? headH * 2 / 3 : headH, 18, light);
        const eyeY = hy + (head == 2 ? headH * 2 / 3 : headH / 2) + (head == 1 ? headH / 4 : 0);
        if (head == 2) {
            rr(cx - headW / 2 + 14, eyeY - 9, headW - 28, 18, 9, '#111');
            const scan = ctx.createLinearGradient(cx - headW / 2, 0, cx + headW / 2, 0);
            scan.addColorStop(0, 'transparent');
            scan.addColorStop(0.3 + rnd(0.4), eye);
            scan.addColorStop(1, 'transparent');
            ctx.fillStyle = scan;
            ctx.fillRect(cx - headW / 2 + 16, eyeY - 6, headW - 32, 12);
        }
        else {
            const eyes = 1 + pick(3);
            for (let k = 0; k < eyes; k++) {
                const ex = cx + (k - (eyes - 1) / 2) * Math.min(38, headW / (eyes + 0.5));
                circle(ex, eyeY, 15, '#111');
                circle(ex, eyeY, 8, eye);
            }
        }
    }
    /**
     * Draws a robot's card onto a canvas, with its code in the code strip.
     * Throws if the code is too big to fit on a card.
     */
    async function draw(canvas, code) {
        const packed = await pack(code);
        const ctx = canvas.getContext('2d');
        canvas.width = Cards.WIDTH;
        canvas.height = Cards.HEIGHT;
        const info = describe(code);
        const seed = hashString(code), hue = hueOf(code);
        const artSeed = hashString(info.name + '|' + (info.fields.designer || '')); // the portrait survives edits
        const cardID = crc32(new TextEncoder().encode(code)).toString(16).toUpperCase().padStart(8, '0');
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, Cards.WIDTH, Cards.HEIGHT);
        drawFront(ctx, info, packed, artSeed, hue, cardID);
        ctx.save();
        ctx.translate(Cards.SIDE, 0);
        const stripTop = drawBackFrame(ctx, info, packed, hue, cardID, code);
        ctx.restore();
        drawStrip(ctx, packed, seed, hue, stripTop);
        return { info, packed, hue };
    }
    Cards.draw = draw;
    // A card side's frame, background and footer (where to load the card).
    function drawSideFrame(ctx, hue) {
        ctx.beginPath();
        ctx.roundRect(6, 6, Cards.SIDE - 12, Cards.HEIGHT - 12, 34);
        const frame = ctx.createLinearGradient(0, 0, Cards.SIDE, Cards.HEIGHT);
        frame.addColorStop(0, hsl(hue, 55, 45));
        frame.addColorStop(1, hsl((hue + 40) % 360, 55, 28));
        ctx.fillStyle = frame;
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(22, 22, Cards.SIDE - 44, Cards.HEIGHT - 44, 22);
        ctx.fillStyle = '#141414';
        ctx.fill();
        const y = CARD.bottom + 12;
        ctx.fillStyle = hsl(hue, 45, 22);
        ctx.beginPath();
        ctx.roundRect(30, y, Cards.SIDE - 60, 38, 10);
        ctx.fill();
        ctx.font = 'bold 19px Arial';
        ctx.textAlign = 'left';
        const lead = 'Load this card at ';
        const startX = Cards.SIDE / 2 - (ctx.measureText(lead).width + ctx.measureText(Cards.LOAD_URL).width) / 2;
        ctx.fillStyle = '#fff';
        ctx.fillText(lead, startX, y + 26);
        ctx.fillStyle = hsl(hue, 85, 78);
        ctx.fillText(Cards.LOAD_URL, startX + ctx.measureText(lead).width, y + 26);
    }
    function drawFront(ctx, info, packed, seed, hue, cardID) {
        drawSideFrame(ctx, hue);
        // Title bar
        ctx.fillStyle = hsl(hue, 45, 22);
        ctx.beginPath();
        ctx.roundRect(30, 30, Cards.SIDE - 60, 74, 14);
        ctx.fill();
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'right';
        ctx.fillStyle = hsl(hue, 80, 80);
        ctx.fillText('ADVOLITION', Cards.SIDE - 48, 74);
        const nameSpace = Cards.SIDE - 96 - ctx.measureText('ADVOLITION').width - 24;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff';
        fitText(ctx, info.name, 48, 80, nameSpace, size => `bold ${size}px Arial`, 40, 24);
        // Art window
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(30, 114, Cards.SIDE - 60, 380, 14);
        ctx.clip();
        drawRobotArt(ctx, 30, 114, Cards.SIDE - 60, 380, seed, hue);
        ctx.restore();
        ctx.lineWidth = 3;
        ctx.strokeStyle = hsl(hue, 50, 40);
        ctx.beginPath();
        ctx.roundRect(30, 114, Cards.SIDE - 60, 380, 14);
        ctx.stroke();
        // Trait badges
        let tx = 30;
        ctx.font = 'bold 17px Arial';
        ctx.textAlign = 'left';
        for (const t of info.traits) {
            const w = ctx.measureText(t).width + 26;
            if (tx + w > Cards.SIDE - 30)
                break;
            ctx.fillStyle = hsl(hue, 50, 28);
            ctx.beginPath();
            ctx.roundRect(tx, 512, w, 32, 16);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillText(t, tx + 13, 534);
            tx += w + 8;
        }
        // Text box
        const boxBottom = 880;
        ctx.fillStyle = '#1e1e1e';
        ctx.beginPath();
        ctx.roundRect(30, 556, Cards.SIDE - 60, boxBottom - 556, 12);
        ctx.fill();
        let y = 588;
        const f = info.fields;
        ctx.textAlign = 'left';
        if (f.description || f.designer || f.version) {
            // The code's special fields: description, designer and version.
            const details = [['Designed by', f.designer], ['Version', f.version]].filter(([, v]) => v);
            const detailSpace = details.length ? details.length * 26 + 14 : 0;
            if (f.description) {
                ctx.fillStyle = '#eee';
                ctx.font = 'italic 20px Georgia, serif';
                y = wrapText(ctx, f.description, 48, y, Cards.SIDE - 96, 26, Math.max(1, Math.floor((boxBottom - y - detailSpace) / 26))) + 8;
            }
            for (const [label, value] of details) {
                ctx.font = 'bold 17px Arial';
                ctx.fillStyle = hsl(hue, 70, 65);
                ctx.fillText(label, 48, y);
                const lw = ctx.measureText(label + '  ').width;
                ctx.fillStyle = '#e6e6e6';
                fitText(ctx, value, 48 + lw, y, Cards.SIDE - 96 - lw, size => `${size}px Arial`, 17, 13);
                y += 26;
            }
        }
        else {
            // Otherwise: the first comment line and the numbered list.
            ctx.fillStyle = '#eee';
            ctx.font = 'italic 19px Georgia, serif';
            if (info.tagline)
                y = wrapText(ctx, info.tagline, 48, y, Cards.SIDE - 96, 24, 2) + 6;
            ctx.font = '17px Arial';
            for (const a of info.abilities) {
                if (y + 22 > boxBottom)
                    break;
                ctx.fillStyle = hsl(hue, 70, 65);
                ctx.fillText('◆', 48, y);
                ctx.fillStyle = '#cfcfcf';
                y = wrapText(ctx, a, 72, y, Cards.SIDE - 120, 22, Math.floor((boxBottom - y) / 22) > 3 ? 2 : 1);
            }
        }
        // Stats panel
        ctx.fillStyle = hsl(hue, 30, 15);
        ctx.beginPath();
        ctx.roundRect(30, 892, Cards.SIDE - 60, 66, 12);
        ctx.fill();
        ctx.font = 'bold 14px Arial';
        ctx.fillStyle = hsl(hue, 60, 70);
        ctx.textAlign = 'left';
        ctx.fillText(`CARD ID ${cardID}`, 48, 918);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#bdbdbd';
        ctx.fillText('Full code on the back ▸', Cards.SIDE - 48, 918);
        ctx.textAlign = 'left';
        ctx.font = '15px Arial';
        ctx.fillStyle = '#d8d8d8';
        ctx.fillText(`${info.lines.toLocaleString()} lines · ${packed.raw.toLocaleString()} bytes of code · uses ${Math.max(1, Math.round(100 * packed.packed / Cards.MAX_PACKED))}% of the card`, 48, 944);
    }
    // The back: frame, title bar and a listing of the code above the strip.
    // Returns the top of the strip.
    function drawBackFrame(ctx, info, packed, hue, cardID, code) {
        drawSideFrame(ctx, hue);
        ctx.fillStyle = hsl(hue, 45, 22);
        ctx.beginPath();
        ctx.roundRect(30, 30, Cards.SIDE - 60, 54, 14);
        ctx.fill();
        ctx.font = 'bold 15px Arial';
        ctx.textAlign = 'right';
        ctx.fillStyle = hsl(hue, 80, 80);
        ctx.fillText(`CARD ID ${cardID}`, Cards.SIDE - 48, 63);
        const idWidth = ctx.measureText(`CARD ID ${cardID}`).width;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff';
        fitText(ctx, `${info.name} · source code`, 48, 64, Cards.SIDE - 120 - idWidth, size => `bold ${size}px Arial`, 22, 14);
        const rows = stripRows(packed);
        const stripTop = rowTop(CARD, rows - 1);
        // The code itself, as far as it fits above the strip.
        const listTop = 100, listBottom = stripTop - 40;
        if (listBottom - listTop > 40) {
            ctx.fillStyle = '#0d0d0d';
            ctx.beginPath();
            ctx.roundRect(30, listTop, Cards.SIDE - 60, listBottom - listTop, 10);
            ctx.fill();
            ctx.save();
            ctx.beginPath();
            ctx.rect(30, listTop, Cards.SIDE - 60, listBottom - listTop);
            ctx.clip();
            const lineH = 13, lines = code.replace(/\t/g, '    ').split('\n');
            const fits = Math.floor((listBottom - listTop - 16) / lineH);
            ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
            ctx.textAlign = 'left';
            for (let n = 0; n < Math.min(fits, lines.length); n++) {
                const line = (n === fits - 1 && lines.length > fits) ? `… ${(lines.length - n).toLocaleString()} more lines in the code strip` : lines[n];
                ctx.fillStyle = /^\s*(\/\/|#(?!!))/.test(line) ? '#6a9955' : '#c8c8c8';
                ctx.fillText(line, 44, listTop + 18 + n * lineH);
            }
            ctx.restore();
        }
        // Strip caption
        ctx.font = 'bold 13px Arial';
        ctx.fillStyle = '#9a9a9a';
        ctx.textAlign = 'left';
        ctx.fillText('CODE STRIP', 30, stripTop - 10);
        ctx.textAlign = 'right';
        ctx.fillText(`${info.lines.toLocaleString()} lines · ${packed.raw.toLocaleString()} bytes · packed ${packed.packed.toLocaleString()} of ${Cards.MAX_PACKED.toLocaleString()}`, Cards.SIDE - 30, stripTop - 10);
        return stripTop;
    }
    // How many strip rows (calibration included) a packed code needs.
    function stripRows(packed) {
        return 1 + Math.max(MIN_DATA_ROWS, Math.ceil(packed.bytes.length * 4 / CARD.cols));
    }
    // The code strip: calibration row at the bottom, data rows stacked upwards,
    // then random shades to fill out the last row.
    function drawStrip(ctx, packed, seed, hue, stripTop) {
        const symbols = [];
        for (const byte of scramble(packed.bytes))
            for (let s = 6; s >= 0; s -= 2)
                symbols.push(GRAY[(byte >> s) & 3]);
        const rows = stripRows(packed), cols = CARD.cols;
        const levels = LEVEL_LUMA.map(l => stripColour(hue, l));
        const img = ctx.createImageData(cols * CELL, rows * CELL);
        const fill = (col, row, level) => {
            const [r, g, b] = levels[level], top = (rows - 1 - row) * CELL;
            for (let dy = 0; dy < CELL; dy++)
                for (let dx = 0; dx < CELL; dx++) {
                    const p = ((top + dy) * cols * CELL + col * CELL + dx) * 4;
                    img.data[p] = r;
                    img.data[p + 1] = g;
                    img.data[p + 2] = b;
                    img.data[p + 3] = 255;
                }
        };
        let k = 0, filler = seed;
        const nextFiller = () => {
            filler = (filler + 0x6D2B79F5) >>> 0;
            let t = Math.imul(filler ^ (filler >>> 15), 1 | filler);
            t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
            return ((t ^ (t >>> 14)) >>> 0) % 4;
        };
        for (let row = 0; row < rows; row++)
            for (let col = 0; col < cols; col++) {
                if (row === 0)
                    fill(col, row, Math.floor(col / 2) % 4);
                else if (k < symbols.length)
                    fill(col, row, symbols[k++]);
                else
                    fill(col, row, nextFiller());
            }
        ctx.putImageData(img, CARD.x, stripTop);
        ctx.lineWidth = 2;
        ctx.strokeStyle = hsl(hue, 50, 40);
        ctx.strokeRect(CARD.x - 3, stripTop - 3, cols * CELL + 6, rows * CELL + 6);
    }
    /**
     * Reads the code back out of a card image (an <img>, ImageBitmap or canvas).
     * The strip is found by scaling its position to the image's size. If that
     * fails, nearby framings are tried too, so a card with a thin border around
     * it, or slightly cropped or shifted, still loads.
     */
    async function read(source) {
        const w = source.width, h = source.height;
        if (!w || !h)
            return { ok: false, reason: "This image couldn't be read." };
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(source, 0, 0);
        const data = ctx.getImageData(0, 0, w, h).data;
        // Two-sided cards are landscape; the first, front-only cards are portrait.
        // Try the layout that matches the image's shape first. A portrait image
        // may also be just the back of a two-sided card.
        const portrait = Math.abs(w / h - OLD_CARD.width / OLD_CARD.height) < Math.abs(w / h - CARD.width / CARD.height);
        const layouts = portrait ? [OLD_CARD, CARD] : [CARD, OLD_CARD];
        const basesFor = (L) => L === CARD && portrait ? [[-w, 0, 2 * w, h]] : [[0, 0, w, h]];
        // A framing that is nearly right can find the strip's header but misread
        // the rows further down, so keep looking until the whole code checks out.
        let found = null;
        const tryAll = async (angle, bases, reach) => {
            for (const L of layouts)
                for (const base of bases(L))
                    for (const [left, top, cw, ch] of framings(base, L, reach)) {
                        if (cw < L.width / 4 || ch < L.height / 4)
                            continue;
                        const result = await readAt(L, data, w, h, left, top, cw / L.width, ch / L.height, angle);
                        if (result && result.ok)
                            return result;
                        if (result && !found)
                            found = result;
                    }
            return null;
        };
        // First as it is: allowing for a border, crop or shift.
        const straight = await tryAll(0, basesFor, 16);
        if (straight)
            return straight;
        // Then turned slightly, as when a photo or scan is a little crooked. The
        // card either fills the image (rotated in place) or sits inside the
        // larger canvas the rotation made.
        for (const angle of [0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 3, -3]) {
            const a = angle * Math.PI / 180, cos = Math.cos(a), sin = Math.abs(Math.sin(a));
            const inner = [0, 0, (w * cos - h * sin) / Math.cos(2 * a), (h * cos - w * sin) / Math.cos(2 * a)];
            inner[0] = (w - inner[2]) / 2;
            inner[1] = (h - inner[3]) / 2;
            const result = await tryAll(a, L => [...basesFor(L), inner], 6);
            if (result)
                return result;
        }
        return found || { ok: false, reason: 'No Advolition code strip was found on this image.' };
    }
    Cards.read = read;
    // Framings near a base one: the base itself, then a border (or crop) on
    // every side, or the card shifted, by up to `reach` card pixels, nearest first.
    function framings(base, L, reach) {
        const [l, t, cw, ch] = base;
        const list = [base];
        const unit = cw / L.width; // one card pixel
        const steps = [];
        for (let d = 1; d <= Math.max(1, Math.round(reach * unit)); d++)
            steps.push(d, -d);
        const pairs = [];
        for (const a of [0, ...steps])
            for (const b of [0, ...steps])
                if (a || b)
                    pairs.push([a, b]);
        pairs.sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) - Math.abs(q[0]) - Math.abs(q[1]));
        for (const [a, b] of pairs) {
            list.push([l + a, t + b, cw - 2 * a, ch - 2 * b]);
            list.push([l + a, t + b, cw, ch]);
        }
        return list;
    }
    // Reads the strip, taking the card to sit at (left, top) in the image at the
    // given scale. Returns null if no strip header is found there.
    // If the image is turned by `angle` (radians, clockwise) around its centre,
    // each sample point is turned the same way.
    async function readAt(L, data, w, h, left, top, sx, sy, angle = 0) {
        // Brightness at the centre of a block, averaged over a small patch
        // (just the centre pixel when turned, since the edges are blurred).
        const r = angle ? 0 : Math.max(0, Math.floor(Math.min(sx, sy) * CELL / 2 - 0.5));
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const luma = (col, row) => {
            let cx = left + (L.x + (col + 0.5) * CELL) * sx, cy = top + (rowTop(L, row) + 0.5 * CELL) * sy;
            if (angle) {
                const dx = cx - w / 2, dy = cy - h / 2;
                cx = w / 2 + dx * cos - dy * sin;
                cy = h / 2 + dx * sin + dy * cos;
            }
            let sum = 0, n = 0;
            for (let dy = -r; dy <= r; dy++)
                for (let dx = -r; dx <= r; dx++) {
                    const px = Math.min(w - 1, Math.max(0, Math.round(cx + dx - 0.5)));
                    const py = Math.min(h - 1, Math.max(0, Math.round(cy + dy - 0.5)));
                    const p = (py * w + px) * 4;
                    sum += 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
                    n++;
                }
            return sum / n;
        };
        // Calibrate: the measured brightness of each of the four shades.
        const seen = [[], [], [], []];
        for (let col = 0; col < L.cols; col++)
            seen[Math.floor(col / 2) % 4].push(luma(col, 0));
        const ref = seen.map(v => { v.sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; });
        if (!(ref[0] < ref[1] && ref[1] < ref[2] && ref[2] < ref[3]))
            return null; // not a calibration row
        const nearest = (v) => { let best = 0; for (let i = 1; i < 4; i++)
            if (Math.abs(v - ref[i]) < Math.abs(v - ref[best]))
                best = i; return best; };
        // Read upwards. The first data row holds the protected header, which says
        // how many blocks follow, so only the rows actually used are read.
        const symbols = [];
        const readRow = (row) => { for (let col = 0; col < L.cols; col++)
            symbols.push(UNGRAY[nearest(luma(col, row))]); };
        const toBytes = () => {
            const out = [];
            for (let i = 0; i + 3 < symbols.length; i += 4)
                out.push((symbols[i] << 6) | (symbols[i + 1] << 4) | (symbols[i + 2] << 2) | symbols[i + 3]);
            return scramble(out);
        };
        readRow(1);
        const meta = rsDecode(toBytes().slice(0, META_DATA + META_PARITY), META_PARITY);
        if (!meta || MAGIC.some((m, i) => meta.data[i] !== m))
            return null;
        const needed = (META_DATA + META_PARITY + Math.min(meta.data[4], L.maxBlocks) * (RS_DATA + RS_PARITY)) * 4;
        for (let row = 2; symbols.length < needed && row < L.rows; row++)
            readRow(row);
        return unpack(toBytes(), L.maxBlocks);
    }
})(Cards || (Cards = {}));
