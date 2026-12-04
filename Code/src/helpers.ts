/**
 * Helpers that robot programs can use (they are copied into each program's
 * sandbox along with Vector and the action classes).
 */

/**
 * Finds the quickest walking route from the robot's position to `target`,
 * using what the robot knows about the map. Returns the steps to take, not
 * including the robot's own tile, or an empty array if there's no known route.
 * Move along it with `new Move(path[0])`.
 *
 * Unscanned tiles are avoided unless `allowUnknown` is true. Other robots
 * are only avoided if `avoidRobots` is true: then tiles where you saw
 * another robot in the last 200 ticks are treated as blocked, except the
 * target itself (robots seen longer ago have probably moved on). Diagonal steps take longer, so the route prefers
 * straight steps when they're just as short.
 */
function findPath(myData: ScanData, target: Vector, allowUnknown: boolean = false, avoidRobots: boolean = false): Vector[] {
    checkArg(target && typeof target.x == 'number' && typeof target.y == 'number', 'findPath', 'a position {x, y} to go to', target);
    const me = myData.robots[myData.myID];
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const sx = Math.round(me.pos.x), sy = Math.round(me.pos.y);
    const tx = Math.round(target.x), ty = Math.round(target.y);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return [];
    if (sx == tx && sy == ty) return [];

    const blocked = new Set<number>();
    if (avoidRobots) for (const robot of myData.robots) {
        if (robot && robot.robotID != myData.myID && robot.isAlive && robot.lastScan - myData.gameTime <= 200) blocked.add(Math.round(robot.pos.x) * height + Math.round(robot.pos.y));
    }
    const canEnter = (x: number, y: number) => {
        const tile = myData.tileMap[x][y];
        if (blocked.has(x * height + y) && !(x == tx && y == ty)) return false;
        if (tile < 0) return allowUnknown;
        return me.stats.permissiveTerrain.includes(myData.tiles[tile].name);
    };
    if (!canEnter(tx, ty)) return [];

    // Dijkstra's algorithm over the grid. Straight steps cost 1, diagonal steps cost 1.41.
    const cost: number[] = new Array(width * height).fill(Infinity);
    const previous: number[] = new Array(width * height).fill(-1);
    const done: boolean[] = new Array(width * height).fill(false);
    const start = sx * height + sy, goal = tx * height + ty;
    cost[start] = 0;

    for (;;) {
        let current = -1;
        for (let k = 0; k < cost.length; k++) {
            if (!done[k] && cost[k] < Infinity && (current < 0 || cost[k] < cost[current])) current = k;
        }
        if (current < 0) return [];
        if (current == goal) break;
        done[current] = true;

        const cx = Math.floor(current / height), cy = current % height;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const x = cx + dx, y = cy + dy;
                if ((dx == 0 && dy == 0) || x < 0 || y < 0 || x >= width || y >= height) continue;
                if (!canEnter(x, y)) continue;
                const next = x * height + y;
                const stepCost = (dx != 0 && dy != 0) ? 1.41 : 1;
                if (cost[current] + stepCost < cost[next]) {
                    cost[next] = cost[current] + stepCost;
                    previous[next] = current;
                }
            }
        }
    }

    const path: Vector[] = [];
    for (let k = goal; k != start; k = previous[k]) {
        path.unshift(new Vector(Math.floor(k / height), k % height));
    }
    return path;
}

/*
 * The helper library. Every function below is available to robot programs,
 * like findPath, and costs no game time. They only use what the robot knows
 * (myData), so they never reveal anything the robot hasn't seen.
 *
 * Positions are given as Vectors or {x, y}. Ticks "from now" count forward
 * (unlike gameTime, which counts down).
 */

// Throws a clear error when a helper is given the wrong kind of argument.
function checkArg(ok: any, helper: string, what: string, got: any) {
    if (ok) return;
    let shown: string;
    try { shown = typeof got == 'string' ? `"${got.slice(0, 40)}"` + (/number/.test(what) ? ' (text, not a number)' : '') : typeof got == 'object' && got !== null ? JSON.stringify(got).slice(0, 40) : String(got); } catch (e) { shown = typeof got; }
    throw new Error(`${helper}: expected ${what}, got ${shown}`);
}

// True if the robot knows the tile at x, y and can walk on it.
function canWalk(myData: ScanData, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= myData.mapSize.x || y >= myData.mapSize.y) return false;
    const tile = myData.tileMap[x][y];
    if (tile < 0) return false;
    return myData.robots[myData.myID].stats.permissiveTerrain.includes(myData.tiles[tile].name);
}

// The walking distance (in steps; a diagonal step counts 1.41) from `from`
// to every tile, as distances[x][y], over tiles the robot knows (and
// unscanned ones too, if allowUnknown). Infinity where there's no known route.
function distanceMap(myData: ScanData, from: Vector, allowUnknown: boolean = false): number[][] {
    checkArg(from && typeof from.x == 'number', 'distanceMap', 'a position {x, y}', from);
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const me = myData.robots[myData.myID];
    const open = (x: number, y: number) => {
        const tile = myData.tileMap[x][y];
        if (tile < 0) return allowUnknown;
        return me.stats.permissiveTerrain.includes(myData.tiles[tile].name);
    };
    const dist: number[][] = [];
    for (let x = 0; x < width; x++) dist.push(new Array(height).fill(Infinity));
    const sx = Math.round(from.x), sy = Math.round(from.y);
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) return dist;
    dist[sx][sy] = 0;
    // Dijkstra with a simple binary heap.
    const heap: number[][] = [[0, sx, sy]];
    const push = (item: number[]) => {
        heap.push(item);
        let i = heap.length - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
        const top = heap[0], last = heap.pop()!;
        if (heap.length > 0) {
            heap[0] = last;
            let i = 0;
            for (;;) {
                const l = 2 * i + 1, r = l + 1;
                let m = i;
                if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
                if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
                if (m == i) break;
                [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
            }
        }
        return top;
    };
    while (heap.length > 0) {
        const [d, cx, cy] = pop();
        if (d > dist[cx][cy]) continue;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const x = cx + dx, y = cy + dy;
                if ((dx == 0 && dy == 0) || x < 0 || y < 0 || x >= width || y >= height || !open(x, y)) continue;
                const nd = d + ((dx != 0 && dy != 0) ? 1.41 : 1);
                if (nd < dist[x][y] - 1e-9) { dist[x][y] = nd; push([nd, x, y]); }
            }
        }
    }
    return dist;
}

// Steps from your robot to `target` by the quickest known route (Infinity
// if there is none). With allowUnknown, when there is no known route it
// counts on tiles you haven't seen being open.
function walkingDistance(myData: ScanData, target: Vector, allowUnknown: boolean = false): number {
    checkArg(target && typeof target.x == 'number', 'walkingDistance', 'a position {x, y}', target);
    const me = myData.robots[myData.myID];
    let path = findPath(myData, target);
    if (path.length == 0 && allowUnknown) path = findPath(myData, target, true);
    if (Math.round(me.pos.x) == Math.round(target.x) && Math.round(me.pos.y) == Math.round(target.y)) return 0;
    if (path.length == 0) return Infinity;
    let steps = 0, at = new Vector(me.pos.x, me.pos.y);
    for (const p of path) { steps += (p.x != at.x && p.y != at.y) ? 1.41 : 1; at = p; }
    return steps;
}

// About how many ticks it takes your robot to walk to `target`, at its
// current bulk (Infinity if there's no known route; with allowUnknown, the
// route through unseen tiles is used when there is no known one).
function ticksToReach(myData: ScanData, target: Vector, allowUnknown: boolean = false): number {
    const me = myData.robots[myData.myID];
    return Math.ceil(walkingDistance(myData, target, allowUnknown) * (me.stats.bulk + 1));
}

// About how many ticks a trip to `target` and then home takes (Infinity if
// there's no known route). The way out is at your current bulk; the way back
// adds `extraBulk`, the bulk of what you mean to pick up there (an item's
// item.stats.bulk). Compare it with myData.gameTime to see if there's time to
// go there and still get home.
function timeForTrip(myData: ScanData, target: Vector, extraBulk: number = 0): number {
    checkArg(target && typeof target.x == 'number', 'timeForTrip', 'a position {x, y}', target);
    checkArg(typeof extraBulk == 'number' && extraBulk >= 0, 'timeForTrip', 'extraBulk as a number >= 0', extraBulk);
    const me = myData.robots[myData.myID];
    const tx = Math.round(target.x), ty = Math.round(target.y);
    if (tx < 0 || ty < 0 || tx >= myData.mapSize.x || ty >= myData.mapSize.y) return Infinity;
    // The known route if there is one (that's the one you'll walk), else one through unseen tiles.
    const steps = (from: Vector) => {
        const known = distanceMap(myData, from)[tx][ty];
        return Number.isFinite(known) ? known : distanceMap(myData, from, true)[tx][ty];
    };
    const out = steps(new Vector(me.pos.x, me.pos.y));
    const back = steps(new Vector(me.nest.x, me.nest.y));
    return Math.ceil(out * (me.stats.bulk + 1) + back * (me.stats.bulk + extraBulk + 1));
}

// The closest tile, by walking distance, for which test(x, y) is true, or
// null if none can be reached. For example, the nearest unexplored edge:
// nearestTile(myData, (x, y) => isFrontier(myData, x, y))
function nearestTile(myData: ScanData, test: (x: number, y: number) => boolean, allowUnknown: boolean = false): Vector | null {
    checkArg(typeof test == 'function', 'nearestTile', 'a test function (x, y) => true or false', test);
    const me = myData.robots[myData.myID];
    const dist = distanceMap(myData, new Vector(me.pos.x, me.pos.y), allowUnknown);
    let best: Vector | null = null, bestDistance = Infinity;
    for (let x = 0; x < myData.mapSize.x; x++) {
        for (let y = 0; y < myData.mapSize.y; y++) {
            if (dist[x][y] < bestDistance && test(x, y)) { best = new Vector(x, y); bestDistance = dist[x][y]; }
        }
    }
    return best;
}

// True for a walkable tile next to a tile the robot hasn't scanned yet: a
// place to go to explore.
function isFrontier(myData: ScanData, x: number, y: number): boolean {
    if (!canWalk(myData, x, y)) return false;
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < myData.mapSize.x && ny < myData.mapSize.y && myData.tileMap[nx][ny] < 0) return true;
        }
    }
    return false;
}

// True for a walkable tile last scanned more than `age` ticks ago. New items
// keep appearing, so stale tiles are worth another look.
function isStale(myData: ScanData, x: number, y: number, age: number = 1000): boolean {
    return canWalk(myData, x, y) && myData.scanTime[x][y] - myData.gameTime > age;
}

// Where to go to look for new items once everything is explored: the nearest
// stale tile, or failing that the reachable tile seen longest ago. Null only
// if the robot knows no other tile it can reach.
function patrolTarget(myData: ScanData, age: number = 1000): Vector | null {
    const me = myData.robots[myData.myID];
    const nearest = nearestTile(myData, (x, y) => isStale(myData, x, y, age));
    if (nearest) return nearest;
    const dist = distanceMap(myData, new Vector(me.pos.x, me.pos.y));
    let best: Vector | null = null, oldest = -Infinity;
    for (let x = 0; x < myData.mapSize.x; x++) {
        for (let y = 0; y < myData.mapSize.y; y++) {
            if (dist[x][y] == Infinity || dist[x][y] == 0) continue;
            const seenAgo = myData.scanTime[x][y] - myData.gameTime;
            if (seenAgo > oldest) { oldest = seenAgo; best = new Vector(x, y); }
        }
    }
    return best;
}

// The ID of the robot whose nest is at x, y, as far as your robot knows (it
// learns another robot's nest by scanning that robot), or -1.
function nestOwner(myData: ScanData, x: number, y: number): number {
    for (const robot of myData.robots) {
        if (robot && Math.round(robot.nest.x) == x && Math.round(robot.nest.y) == y) return robot.robotID;
    }
    return -1;
}

// True if your robot could take `item`, lying at x, y, under the lock rules
// (as far as it knows): items put down on another robot's nest in the last
// 1,200 ticks are locked, and so is the nest of a destroyed robot.
function canTake(myData: ScanData, x: number, y: number, item: Item): boolean {
    checkArg(item && item.stats, 'canTake', 'an item (from myData.itemMap[x][y])', item);
    const owner = nestOwner(myData, x, y);
    if (owner == myData.myID) return true;
    const robot = owner >= 0 ? myData.robots[owner] : null;
    if (robot && !robot.isAlive) return false;
    return !(item.lockedUntil !== undefined && myData.gameTime > item.lockedUntil);
}

// Items on your own nest whose lock runs out within `withinTicks` (or that
// are already unlocked), worth at least `minWorth`, most valuable first, as
// { item, index }. Items whose lock lasts until the game ends are left out. Picking one up and putting it down again restarts its
// lock, so raiders can't take it: stand on your nest and
//     const e = expiringItems(myData)[0];
//     if (e) return new Take(e.item.name, e.index);   // then Drop it next turn
// Only accurate while you stand on your nest (your map of that tile is
// updated as you take and drop).
function expiringItems(myData: ScanData, withinTicks: number = 250, minWorth: number = 10) {
    const me = myData.robots[myData.myID];
    const pile = myData.itemMap[Math.round(me.nest.x)][Math.round(me.nest.y)];
    const list: { item: Item, index: number }[] = [];
    pile.forEach((item, index) => {
        if (item.stats.worth < minWorth) return;
        // A lock that lasts until the game ends needs no restarting.
        if (item.lockedUntil !== undefined && item.lockedUntil <= 0) return;
        if (item.lockedUntil === undefined || myData.gameTime - item.lockedUntil <= withinTicks) list.push({ item: item, index: index });
    });
    return list.sort((a, b) => b.item.stats.worth - a.item.stats.worth);
}

// Ticks until the first item (worth at least `minWorth`) on your own nest
// unlocks and can be raided: 0 if one already has, Infinity if none would.
// Only your robot can restart a lock, and only standing on its nest, so a
// robot that guards its pile should be home before this runs out:
//     if (!atHome && nestUnlockIn(myData) < ticksToReach(myData, home) + 50) ...
// Like expiringItems, it uses your map of your nest, which is up to date
// when you last stood on it or scanned it.
function nestUnlockIn(myData: ScanData, minWorth: number = 10): number {
    const me = myData.robots[myData.myID];
    const pile = myData.itemMap[Math.round(me.nest.x)][Math.round(me.nest.y)];
    let soonest = Infinity;
    for (const item of pile) {
        if (item.stats.worth < minWorth) continue;
        soonest = Math.min(soonest, item.lockedUntil === undefined ? 0 : Math.max(0, myData.gameTime - item.lockedUntil));
    }
    return soonest;
}

// The items your robot unequipped (its loot), and their total worth.
function lootItems(myData: ScanData): Item[] {
    return myData.robots[myData.myID].items.filter(item => !item.isEquipped);
}
function carriedWorth(myData: ScanData): number {
    return lootItems(myData).reduce((sum, item) => sum + item.stats.worth, 0);
}

// Every item your robot knows about that it could go and take, best first.
// Each entry is { pos, item, steps, value }, where value is worth per step.
// Options:
//   minWorth (1): skip items worth less.
//   raid (false): include items on other robots' nests.
//   maxSteps (Infinity): skip items farther away.
//   avoid: a function (x, y) that returns true for tiles to keep away from.
// Items on your own nest, items you couldn't take (locked), and items you
// can't reach are left out.
//   memory: your Memory; tiles where a Take failed recently are skipped.
function findItems(myData: ScanData, options: { minWorth?: number, raid?: boolean, maxSteps?: number, avoid?: (x: number, y: number) => boolean, memory?: Memory, minWorthPerBulk?: number } = {}) {
    checkFindOptions('findItems', options);
    const minWorth = options.minWorth ?? 1, raid = options.raid ?? false, maxSteps = options.maxSteps ?? Infinity;
    const me = myData.robots[myData.myID];
    const dist = distanceMap(myData, new Vector(me.pos.x, me.pos.y));
    const found: { pos: Vector, item: Item, steps: number, value: number }[] = [];
    for (let x = 0; x < myData.mapSize.x; x++) {
        for (let y = 0; y < myData.mapSize.y; y++) {
            const steps = dist[x][y];
            if (steps > maxSteps || steps == Infinity || myData.itemMap[x][y].length == 0) continue;
            if (Math.round(me.nest.x) == x && Math.round(me.nest.y) == y) continue;
            const owner = nestOwner(myData, x, y);
            if (owner >= 0 && !raid) continue;
            if (owner < 0 && myData.tiles[myData.tileMap[x][y]]?.name == 'Nest' && !raid) continue;   // a nest whose owner we haven't seen
            if (options.avoid && options.avoid(x, y)) continue;
            if (options.memory && options.memory.takeFailedAt(myData, x, y)) continue;
            for (const item of myData.itemMap[x][y]) {
                if (item.stats.worth < minWorth || !canTake(myData, x, y, item)) continue;
                if (options.minWorthPerBulk !== undefined && item.stats.worth / Math.max(1, item.stats.bulk) < options.minWorthPerBulk) continue;
                found.push({ pos: new Vector(x, y), item: item, steps: steps, value: item.stats.worth / Math.max(1, steps) });
            }
        }
    }
    return found.sort((a, b) => b.value - a.value);
}

// Throws a clear error for a misspelled option or a value of the wrong kind,
// rather than quietly ignoring it.
function checkFindOptions(helper: string, options: any) {
    checkArg(options !== null && typeof options == 'object' && !Array.isArray(options), helper, 'options as an object, such as { minWorth: 10 }', options);
    const known = ['minWorth', 'minWorthPerBulk', 'raid', 'maxSteps', 'avoid', 'memory'];
    for (const key of Object.keys(options)) {
        checkArg(known.includes(key), helper, `options named ${known.join(', ')}`, key);
        const value = options[key];
        if (value === undefined) continue;
        if (key == 'minWorth' || key == 'minWorthPerBulk' || key == 'maxSteps') checkArg(typeof value == 'number' && !Number.isNaN(value) && value >= 0, helper, `${key} as a number >= 0`, value);
        if (key == 'raid') checkArg(typeof value == 'boolean', helper, 'raid as true or false', value);
        if (key == 'avoid') checkArg(typeof value == 'function', helper, 'avoid as a function (x, y) => true or false', value);
        if (key == 'memory') checkArg(value && typeof value.takeFailedAt == 'function', helper, 'memory as your Memory (this.memory)', value);
    }
}

// The best item findItems finds (same options), or null.
function bestItem(myData: ScanData, options: { minWorth?: number, raid?: boolean, maxSteps?: number, avoid?: (x: number, y: number) => boolean, memory?: Memory, minWorthPerBulk?: number } = {}) {
    checkFindOptions('bestItem', options);
    return findItems(myData, options)[0] ?? null;
}

// The other robots your robot has seen, each with `age`: ticks since it was
// last seen (so its position may be out of date). Destroyed robots are left
// out. Pass maxAge to keep only recent sightings.
function otherRobots(myData: ScanData, maxAge: number = Infinity) {
    const list: (RobotData & { age: number })[] = [];
    for (const robot of myData.robots) {
        if (!robot || robot.robotID == myData.myID || !robot.isAlive) continue;
        const age = robot.lastScan - myData.gameTime;
        if (age <= maxAge) list.push(Object.assign({}, robot, { age: age }));
    }
    return list;
}

// True if `robot` is standing on its own nest (where it repairs, and where
// destroying it earns no bounty).
function isOnOwnNest(robot: RobotData): boolean {
    checkArg(robot && robot.pos && robot.nest, 'isOnOwnNest', 'a robot (from otherRobots or myData.robots)', robot);
    return Math.round(robot.pos.x) == Math.round(robot.nest.x) && Math.round(robot.pos.y) == Math.round(robot.nest.y);
}

// True if a shot from your robot at `target` would get there as far as your
// map shows: no known wall or door, and no other robot, in the way (checked
// both ways along the line, as the game does). Range is unlimited.
function canHit(myData: ScanData, target: Vector): boolean {
    checkArg(target && typeof target.x == 'number', 'canHit', 'a position {x, y}', target);
    const me = myData.robots[myData.myID];
    const from = new Vector(Math.round(me.pos.x), Math.round(me.pos.y));
    const to = new Vector(Math.round(target.x), Math.round(target.y));
    if (from.isEqualTo(to)) return false;
    const clear = (line: Vector[]) => {
        for (const p of line) {
            if (p.x == to.x && p.y == to.y) return true;
            const robot = myData.robotMap[p.x][p.y];
            if (robot >= 0 && robot != myData.myID) return false;
            const tile = myData.tileMap[p.x][p.y];
            if (tile >= 0 && !myData.tiles[tile].transparent) return false;
        }
        return true;
    };
    return clear(from.getPathTo(to)) || clear(to.getPathTo(from).reverse().slice(1).concat([to]));
}

// The damage one hit from `attacker` would do to `defender` (both RobotData,
// using their equipped gear), after the defender's shields.
function hitDamage(myData: ScanData, attacker: RobotData, defender: RobotData): number {
    checkArg(attacker && attacker.stats, 'hitDamage', 'a robot as the attacker', attacker);
    checkArg(defender && defender.stats, 'hitDamage', 'a robot as the defender', defender);
    const maxBlock = myData.rules ? myData.rules.maxShieldBlock : 0.5;
    let total = 0;
    for (let e = 0; e < attacker.stats.attack.length; e++) {
        const attack = attacker.stats.attack[e];
        total += Math.max(0, attack - Math.min(defender.stats.shield[e], Math.ceil(attack * maxBlock)));
    }
    return total;
}

// How a straight fight between your robot and `other` would go if both
// stood and fired: { myHits, theirHits } is the hits each needs to destroy
// the other, { myTicks, theirTicks } how long that takes, and iWin is true
// if you would finish first (when you start firing at the same time).
// Uses `other` as your robot last saw it.
function duel(myData: ScanData, other: RobotData) {
    checkArg(other && other.stats, 'duel', 'a robot (from otherRobots or myData.robots), not an ID', other);
    const me = myData.robots[myData.myID];
    const hitsNeeded = (damage: number, armor: number) => damage <= 0 ? Infinity : Math.floor(armor / damage) + 1;
    const myHits = hitsNeeded(hitDamage(myData, me, other), other.stats.armor);
    const theirHits = hitsNeeded(hitDamage(myData, other, me), me.stats.armor);
    const myTicks = myHits * (me.stats.bulk + 1), theirTicks = theirHits * (other.stats.bulk + 1);
    return { myHits: myHits, theirHits: theirHits, myTicks: myTicks, theirTicks: theirTicks, iWin: myTicks < theirTicks };
}

// Ticks from now until the next set of new items appears, or -1 if no more
// will appear this game.
function ticksUntilNewItems(myData: ScanData): number {
    const times = myData.rules ? myData.rules.newItemTimes : [];
    for (const t of times) if (t < myData.gameTime) return myData.gameTime - t;
    return -1;
}

// The middle tile of the hub room, or null if the map has no hub.
function hubCenter(myData: ScanData): Vector | null {
    const hub = myData.rules ? myData.rules.hub : null;
    return hub ? new Vector(hub.x, hub.y) : null;
}

// Ticks from now until the next hub prize appears in the middle of the hub,
// or -1 if there are no more this game.
function ticksUntilHubPrize(myData: ScanData): number {
    const times = myData.rules ? myData.rules.hubPrizeTimes : [];
    for (const t of times) if (t < myData.gameTime) return myData.gameTime - t;
    return -1;
}

/*
 * A memory of where your robot has been shot from. Keep one in your
 * program (this.memory = new Memory() in the constructor) and call
 * this.memory.update(myData) at the start of every run.
 */
class Memory {
    shots: { pos: Vector, time: number, attackerID: number }[] = [];
    lastHitTime: number | null = null;
    failedTakes: { pos: Vector, time: number, reason: string }[] = [];
    lastActionTime: number | null = null;
    raids: { time: number, items: string[], worth: number }[] = [];
    private pile: { name: string, worth: number }[] | null = null;
    private carried: string[] = [];

    update(myData: ScanData) {
        const me = myData.robots[myData.myID];
        this.checkPile(myData);
        // A Take that failed (the item is locked, or gone): remember the tile.
        const last = me.lastAction;
        if (last && last.command == 'take' && last.status == 'failed' && last.time !== this.lastActionTime) {
            this.lastActionTime = last.time;
            this.failedTakes.push({ pos: new Vector(me.pos.x, me.pos.y), time: last.time, reason: last.reason || '' });
        }
        const hit = me.lastHit;
        if (hit && hit.time !== this.lastHitTime) {
            this.lastHitTime = hit.time;
            // lastHit.from is null when the shooter was out of scan range;
            // then guess a spot a few tiles away in the direction it came from.
            const pos = hit.from ? new Vector(hit.from.x, hit.from.y)
                : new Vector(Math.round(me.pos.x + 4 * hit.direction.x), Math.round(me.pos.y + 4 * hit.direction.y));
            this.shots.push({ pos: pos, time: hit.time, attackerID: hit.attackerID });
        }
    }

    // Shots fired at you in the last `forTicks` ticks, newest first.
    recentShots(myData: ScanData, forTicks: number = 1500) {
        checkArg(myData && typeof myData.gameTime == 'number', 'recentShots', 'myData', myData);
        return this.shots.filter(s => s.time - myData.gameTime <= forTicks).reverse();
    }

    // True if x, y is within `radius` tiles of where you were shot from in the
    // last `forTicks` ticks: a place to keep away from.
    isDangerous(myData: ScanData, x: number, y: number, radius: number = 4, forTicks: number = 1500): boolean {
        return this.recentShots(myData, forTicks).some(s => s.pos.getDistanceTo(new Vector(x, y)) <= radius);
    }

    // True if a Take failed at x, y in the last `forTicks` ticks (it's locked,
    // or the item has gone): findItems and bestItem skip such tiles when you
    // pass them { memory: this.memory }.
    takeFailedAt(myData: ScanData, x: number, y: number, forTicks: number = 300): boolean {
        checkArg(myData && typeof myData.gameTime == 'number', 'takeFailedAt', 'myData', myData);
        return this.failedTakes.some(f => f.pos.x == x && f.pos.y == y && f.time - myData.gameTime <= forTicks);
    }

    // Raids on your nest that you noticed in the last `forTicks` ticks, newest
    // first, as { time, items, worth }. A raid is noticed when your map of
    // your nest (from standing on it or scanning it) is missing items that
    // you didn't take yourself, so it can be noticed a while after it happened.
    recentRaids(myData: ScanData, forTicks: number = 1500) {
        checkArg(myData && typeof myData.gameTime == 'number', 'recentRaids', 'myData', myData);
        return this.raids.filter(r => r.time - myData.gameTime <= forTicks).reverse();
    }

    // True if you noticed a raid on your nest in the last `forTicks` ticks.
    wasRaided(myData: ScanData, forTicks: number = 1500): boolean {
        return this.recentRaids(myData, forTicks).length > 0;
    }

    // Compares your map of your nest with last turn's: items that are gone,
    // and that you didn't pick up yourself, were raided.
    private checkPile(myData: ScanData) {
        const me = myData.robots[myData.myID];
        const nx = Math.round(me.nest.x), ny = Math.round(me.nest.y);
        const pile = myData.itemMap[nx][ny].map(item => ({ name: item.name, worth: item.stats.worth }));
        const carried = me.items.map(item => item.name);
        if (this.pile) {
            const gone = this.pile.slice();
            for (const item of pile) {
                const i = gone.findIndex(g => g.name == item.name && g.worth == item.worth);
                if (i >= 0) gone.splice(i, 1);
            }
            // Items we picked up ourselves (standing on our nest) aren't raids.
            if (Math.round(me.pos.x) == nx && Math.round(me.pos.y) == ny) {
                const before = this.carried.slice();
                for (const name of carried) {
                    const i = before.indexOf(name);
                    if (i >= 0) { before.splice(i, 1); continue; }
                    const j = gone.findIndex(g => g.name == name);
                    if (j >= 0) gone.splice(j, 1);
                }
            }
            if (gone.length > 0) this.raids.push({ time: myData.gameTime, items: gone.map(g => g.name), worth: gone.reduce((sum, g) => sum + g.worth, 0) });
        }
        this.pile = pile;
        this.carried = carried;
    }

    // True if you were hit in the last `ticks` ticks.
    wasJustHit(myData: ScanData, ticks: number = 30): boolean {
        checkArg(myData && typeof myData.gameTime == 'number', 'wasJustHit', 'myData', myData);
        return this.lastHitTime !== null && this.lastHitTime - myData.gameTime <= ticks;
    }
}
