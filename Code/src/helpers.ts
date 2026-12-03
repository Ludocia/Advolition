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
 * are only avoided if `avoidRobots` is true: then tiles where the robot's
 * map shows another robot (as of its scans) are treated as blocked, except
 * the target itself. Diagonal steps take longer, so the route prefers
 * straight steps when they're just as short.
 */
function findPath(myData: ScanData, target: Vector, allowUnknown: boolean = false, avoidRobots: boolean = false): Vector[] {
    const me = myData.robots[myData.myID];
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const sx = Math.round(me.pos.x), sy = Math.round(me.pos.y);
    const tx = Math.round(target.x), ty = Math.round(target.y);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return [];
    if (sx == tx && sy == ty) return [];

    const canEnter = (x: number, y: number) => {
        const tile = myData.tileMap[x][y];
        if (avoidRobots && !(x == tx && y == ty) && myData.robotMap[x][y] >= 0 && myData.robotMap[x][y] != myData.myID) return false;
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
// if there is none).
function walkingDistance(myData: ScanData, target: Vector, allowUnknown: boolean = false): number {
    const me = myData.robots[myData.myID];
    const path = findPath(myData, target, allowUnknown);
    if (Math.round(me.pos.x) == Math.round(target.x) && Math.round(me.pos.y) == Math.round(target.y)) return 0;
    if (path.length == 0) return Infinity;
    let steps = 0, at = new Vector(me.pos.x, me.pos.y);
    for (const p of path) { steps += (p.x != at.x && p.y != at.y) ? 1.41 : 1; at = p; }
    return steps;
}

// About how many ticks it takes your robot to walk to `target`, at its
// current bulk (Infinity if there's no known route).
function ticksToReach(myData: ScanData, target: Vector, allowUnknown: boolean = false): number {
    const me = myData.robots[myData.myID];
    return Math.ceil(walkingDistance(myData, target, allowUnknown) * (me.stats.bulk + 1));
}

// The closest tile, by walking distance, for which test(x, y) is true, or
// null if none can be reached. For example, the nearest unexplored edge:
// nearestTile(myData, (x, y) => isFrontier(myData, x, y))
function nearestTile(myData: ScanData, test: (x: number, y: number) => boolean, allowUnknown: boolean = false): Vector | null {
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
    const owner = nestOwner(myData, x, y);
    if (owner == myData.myID) return true;
    const robot = owner >= 0 ? myData.robots[owner] : null;
    if (robot && !robot.isAlive) return false;
    return !(item.lockedUntil !== undefined && myData.gameTime > item.lockedUntil);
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
function findItems(myData: ScanData, options: { minWorth?: number, raid?: boolean, maxSteps?: number, avoid?: (x: number, y: number) => boolean } = {}) {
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
            for (const item of myData.itemMap[x][y]) {
                if (item.stats.worth < minWorth || !canTake(myData, x, y, item)) continue;
                found.push({ pos: new Vector(x, y), item: item, steps: steps, value: item.stats.worth / Math.max(1, steps) });
            }
        }
    }
    return found.sort((a, b) => b.value - a.value);
}

// The best item findItems finds (same options), or null.
function bestItem(myData: ScanData, options: { minWorth?: number, raid?: boolean, maxSteps?: number, avoid?: (x: number, y: number) => boolean } = {}) {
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
    return Math.round(robot.pos.x) == Math.round(robot.nest.x) && Math.round(robot.pos.y) == Math.round(robot.nest.y);
}

// True if a shot from your robot at `target` would get there as far as your
// map shows: no known wall or door, and no other robot, in the way (checked
// both ways along the line, as the game does). Range is unlimited.
function canHit(myData: ScanData, target: Vector): boolean {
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

    update(myData: ScanData) {
        const me = myData.robots[myData.myID];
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
        return this.shots.filter(s => s.time - myData.gameTime <= forTicks).reverse();
    }

    // True if x, y is within `radius` tiles of where you were shot from in the
    // last `forTicks` ticks: a place to keep away from.
    isDangerous(myData: ScanData, x: number, y: number, radius: number = 4, forTicks: number = 1500): boolean {
        return this.recentShots(myData, forTicks).some(s => s.pos.getDistanceTo(new Vector(x, y)) <= radius);
    }

    // True if you were hit in the last `ticks` ticks.
    wasJustHit(myData: ScanData, ticks: number = 30): boolean {
        return this.lastHitTime !== null && this.lastHitTime - myData.gameTime <= ticks;
    }
}
