"use strict";
class Arena {
    world;
    mask = [];
    scans = [];
    tileMap = [];
    itemMap = [];
    robotMap = [];
    robots = [];
    fov = new PreciseShadowcasting();
    constructor(world) {
        this.world = world;
        this.world.size.x = 25;
        this.world.size.y = 25;
        for (var i = 0; i < this.world.size.x; i++) {
            this.mask[i] = [];
            this.scans[i] = [];
            this.tileMap[i] = [];
            this.itemMap[i] = [];
            this.robotMap[i] = [];
            for (var j = 0; j < this.world.size.y; j++) {
                this.mask[i][j] = false;
                this.scans[i][j] = -1;
                this.tileMap[i][j] = -1;
                this.itemMap[i][j] = [];
                this.robotMap[i][j] = -1;
            }
        }
    }
    // On a quarter map (see generateQuarterMap), the spot for a nest in the
    // middle of each quarter's home room, and each quarter's inside as
    // [left, top, right, bottom]. Empty on an ordinary map.
    nestSpots = [];
    quarters = [];
    hubCenter = null; // the middle of the hub room, if there is one
    /**
     * Places a hub prize: one of the most valuable kinds of treasure (picked
     * at random from the top hubPrizeKinds), worth what new items are worth
     * now, on the middle tile of the hub. Returns it, or null if there's no hub.
     */
    spawnHubPrize(progress) {
        if (!this.hubCenter || this.world.treasures.length == 0)
            return null;
        const kinds = this.world.treasures.slice().sort((a, b) => b.stats.worth - a.stats.worth).slice(0, Math.max(1, this.world.hubPrizeKinds));
        const prize = structuredClone(kinds[rng.getUniformInt(0, kinds.length - 1)]);
        prize.stats.worth = Math.max(1, Math.round(prize.stats.worth * (1 + this.world.lateValueBonus * progress) * this.world.hubPrizeScale));
        this.itemMap[this.hubCenter.x][this.hubCenter.y].push(prize);
        return prize;
    }
    /**
     * Places new items. On an ordinary map, one item anywhere. On a quarter
     * map (with quarterSpawnSets), a set of four: the same item, of the same
     * worth, once in each quarter, all at the same moment. Returns where
     * they went.
     */
    spawnNewItems(progress) {
        if (this.quarters.length != 4 || !this.world.quarterSpawnSets)
            return [this.spawnItem(progress)];
        let first = null;
        return this.quarters.map(q => {
            const pos = this.spawnItem(progress, (x, y) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]);
            const pile = this.itemMap[pos.x][pos.y];
            if (first)
                pile[pile.length - 1] = structuredClone(first);
            else
                first = pile[pile.length - 1];
            return pos;
        });
    }
    generateMap() {
        if (this.world.quarterMaps && this.generateQuarterMap())
            return;
        this.generateRandomMap();
    }
    /**
     * A dungeon built a quarter at a time, so that every robot starts in a
     * home of its own and no quarter is much better than another:
     * - Each quarter has a 5x5 home room, placed at random, with a nest spot
     *   in its middle (so a robot sitting on its nest never blocks a way through).
     * - Corridors and rooms grow out from the home room at random until the
     *   quarter has quarterFloor open tiles. Every quarter gets the same amount.
     * - Corridors across the middle lines join each quarter to its two
     *   neighbours, so the whole dungeon is connected, with a loop through
     *   all four quarters.
     * - Starting items come in sets of four: the same item in each quarter.
     * The quarters aren't copies of each other, so seeing one tells a robot
     * nothing about the others. Returns false (leaving the map to be made
     * the normal way) if no good map turns up in 100 tries.
     */
    generateQuarterMap() {
        const size = this.world.size;
        const midX = Math.floor(size.x / 2), midY = Math.floor(size.y / 2);
        // The quarters' insides: [left, top, right, bottom], inclusive.
        const quarters = [[1, 1, midX - 1, midY - 1], [midX + 1, 1, size.x - 2, midY - 1],
            [1, midY + 1, midX - 1, size.y - 2], [midX + 1, midY + 1, size.x - 2, size.y - 2]];
        const inside = (q, x, y) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3];
        for (let attempt = 0; attempt < 100; attempt++) {
            let map = [];
            for (let i = 0; i < size.x; i++)
                map[i] = new Array(size.y).fill('#');
            let room = [];
            for (let i = 0; i < size.x; i++)
                room[i] = new Array(size.y).fill(false);
            const open = (x, y) => x >= 0 && y >= 0 && x < size.x && y < size.y && map[x][y] != '#';
            const dig = (x, y, isRoom) => { map[x][y] = '.'; room[x][y] = isRoom; };
            let spots = [];
            for (const q of quarters) {
                // The home room, with the nest spot in its middle, in the outer
                // half of the quarter (away from the middle of the map).
                const left = q[0] == 1, top = q[1] == 1;
                const cx = left ? rng.getUniformInt(q[0] + 2, q[0] + 5) : rng.getUniformInt(q[2] - 5, q[2] - 2);
                const cy = top ? rng.getUniformInt(q[1] + 2, q[1] + 5) : rng.getUniformInt(q[3] - 5, q[3] - 2);
                for (let x = cx - 2; x <= cx + 2; x++)
                    for (let y = cy - 2; y <= cy + 2; y++)
                        dig(x, y, true);
                spots.push(new Vector(cx, cy));
                // Grow corridors and rooms out of what's dug, until the quarter
                // has its share of open ground.
                let dug = 25;
                for (let tries = 0; tries < 2000 && dug < this.world.quarterFloor; tries++) {
                    // A wall next to exactly one open tile, to dig through.
                    const wx = rng.getUniformInt(q[0], q[2]), wy = rng.getUniformInt(q[1], q[3]);
                    if (map[wx][wy] != '#')
                        continue;
                    const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => open(wx - dx, wy - dy));
                    if (sides.length != 1)
                        continue;
                    const [dx, dy] = sides[0];
                    const fromRoom = room[wx - dx][wy - dy];
                    // What to dig beyond it: a corridor, or a room.
                    let tiles = [];
                    let isRoom = rng.getUniform() < this.world.quarterRoomChance;
                    if (isRoom) {
                        const w = rng.getUniformInt(3, 5), h = rng.getUniformInt(3, 4);
                        // The room's side across from the wall, lined up so the wall is beside it.
                        const along = dx != 0 ? h : w, shift = rng.getUniformInt(0, along - 1);
                        for (let i = 0; i < (dx != 0 ? w : h); i++) {
                            for (let j = 0; j < along; j++) {
                                const x = dx != 0 ? wx + dx * (i + 1) : wx - shift + j;
                                const y = dx != 0 ? wy - shift + j : wy + dy * (i + 1);
                                tiles.push([x, y]);
                            }
                        }
                    }
                    else {
                        const length = rng.getUniformInt(2, 6);
                        for (let i = 1; i <= length; i++)
                            tiles.push([wx + dx * i, wy + dy * i]);
                    }
                    // It must stay inside the quarter, and only touch open
                    // ground through the wall being dug.
                    const ok = tiles.every(([x, y]) => {
                        if (!inside(q, x, y))
                            return false;
                        for (let ox = -1; ox <= 1; ox++)
                            for (let oy = -1; oy <= 1; oy++) {
                                const nx = x + ox, ny = y + oy;
                                if ((nx == wx && ny == wy) || !open(nx, ny))
                                    continue;
                                if (!tiles.some(([tx, ty]) => tx == nx && ty == ny))
                                    return false;
                            }
                        return true;
                    });
                    if (!ok)
                        continue;
                    if (dug + tiles.length + 1 > this.world.quarterFloor + 6)
                        continue;
                    tiles.forEach(([x, y]) => dig(x, y, isRoom));
                    dig(wx, wy, false);
                    // A doorway where a corridor meets a room.
                    if (isRoom || fromRoom)
                        map[wx][wy] = '+';
                    dug += tiles.length + 1;
                }
            }
            // Steps from one open tile to another, walking through open ground.
            const stepsBetween = (ax, ay, bx, by, limit) => {
                let seen = new Set([`${ax},${ay}`]), frontier = [[ax, ay]];
                for (let d = 1; d <= limit && frontier.length > 0; d++) {
                    let next = [];
                    for (const [x, y] of frontier)
                        for (let ox = -1; ox <= 1; ox++)
                            for (let oy = -1; oy <= 1; oy++) {
                                const nx = x + ox, ny = y + oy, key = `${nx},${ny}`;
                                if (!open(nx, ny) || seen.has(key))
                                    continue;
                                if (nx == bx && ny == by)
                                    return d;
                                seen.add(key);
                                next.push([nx, ny]);
                            }
                    frontier = next;
                }
                return Infinity;
            };
            // Loops: in each quarter, dig up to quarterLoops short straight
            // passages (1 to 4 tiles of wall) between two open spots that are
            // far apart by walking (at least 8 steps), so there's more than one
            // way around. Every quarter must get at least one (a map where one
            // can't is tried again); more are added where there's room.
            let looped = true;
            for (const q of quarters) {
                let made = 0;
                for (let tries = 0; tries < 600 && made < this.world.quarterLoops; tries++) {
                    // From an open tile, through 1-4 wall tiles in a straight
                    // line, to another open tile, all inside the quarter.
                    const ax = rng.getUniformInt(q[0], q[2]), ay = rng.getUniformInt(q[1], q[3]);
                    if (!open(ax, ay))
                        continue;
                    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][rng.getUniformInt(0, 3)];
                    let wall = [], end = null;
                    for (let k = 1; k <= 5; k++) {
                        const x = ax + dx * k, y = ay + dy * k;
                        if (x < q[0] || x > q[2] || y < q[1] || y > q[3])
                            break;
                        if (open(x, y)) {
                            end = [x, y];
                            break;
                        }
                        // The passage mustn't brush past other open ground.
                        if (open(x + dy, y + dx) || open(x - dy, y - dx))
                            break;
                        wall.push([x, y]);
                    }
                    if (!end || wall.length == 0 || wall.length > 4)
                        continue;
                    if (stepsBetween(ax, ay, end[0], end[1], 8) < 8)
                        continue;
                    wall.forEach(([x, y]) => dig(x, y, false));
                    // A doorway where the passage meets a room.
                    if (room[ax][ay])
                        map[wall[0][0]][wall[0][1]] = '+';
                    if (room[end[0]][end[1]])
                        map[wall[wall.length - 1][0]][wall[wall.length - 1][1]] = '+';
                    made++;
                }
                if (made < Math.min(1, this.world.quarterLoops)) {
                    looped = false;
                    break;
                }
            }
            if (!looped)
                continue;
            // Join each quarter to its neighbours with a straight corridor
            // across the middle line, at the crossing that needs the shortest one.
            const links = [[0, 1, true], [2, 3, true], [0, 2, false], [1, 3, false]];
            let joined = true;
            for (const [a, b, across] of links) {
                let best = null;
                const qa = quarters[a];
                const from = across ? qa[1] : qa[0], to = across ? qa[3] : qa[2];
                for (let k = from; k <= to; k++) {
                    // Walk out from the middle line both ways until open ground.
                    let path = [[across ? midX : k, across ? k : midY]], reached = 0;
                    for (const dir of [-1, 1]) {
                        for (let step = 1; step < size.x; step++) {
                            const x = across ? midX + dir * step : k, y = across ? k : midY + dir * step;
                            if (x <= 0 || y <= 0 || x >= size.x - 1 || y >= size.y - 1)
                                break;
                            if (open(x, y)) {
                                reached++;
                                break;
                            }
                            path.push([x, y]);
                        }
                    }
                    if (reached == 2 && (!best || path.length < best.length))
                        best = path;
                }
                if (!best) {
                    joined = false;
                    break;
                }
                best.forEach(([x, y]) => dig(x, y, false));
            }
            if (!joined)
                continue;
            // A small hub room in the middle of the map, joined to each quarter
            // by a straight corridor from one of its corners.
            const hub = this.world.quarterHub;
            if (hub > 0) {
                const r = Math.floor(hub / 2);
                for (let x = midX - r; x <= midX + r; x++)
                    for (let y = midY - r; y <= midY + r; y++)
                        dig(x, y, true);
                for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
                    // Walk out from the hub's corner, along x or along y,
                    // whichever reaches the quarter's open ground first.
                    const cx = midX + sx * r, cy = midY + sy * r;
                    let best = null;
                    for (const [dx, dy] of [[sx, 0], [0, sy]]) {
                        let path = [];
                        for (let step = 1; step < size.x; step++) {
                            const x = cx + dx * step, y = cy + dy * step;
                            if (x <= 0 || y <= 0 || x >= size.x - 1 || y >= size.y - 1) {
                                path = [];
                                break;
                            }
                            if (open(x, y))
                                break;
                            path.push([x, y]);
                        }
                        if (path.length > 0 && (!best || path.length < best.length))
                            best = path;
                    }
                    if (best)
                        best.forEach(([x, y], k) => { dig(x, y, false); if (k == 0)
                            map[x][y] = '+'; });
                }
            }
            // Every open tile must be reachable from every other.
            let floor = 0, start = null;
            for (let i = 0; i < size.x; i++)
                for (let j = 0; j < size.y; j++)
                    if (map[i][j] != '#') {
                        floor++;
                        start = start || [i, j];
                    }
            let seen = new Set([`${start[0]},${start[1]}`]), queue = [start];
            for (let k = 0; k < queue.length; k++) {
                const [x, y] = queue[k];
                for (let ox = -1; ox <= 1; ox++)
                    for (let oy = -1; oy <= 1; oy++) {
                        const nx = x + ox, ny = y + oy, key = `${nx},${ny}`;
                        if (!open(nx, ny) || seen.has(key))
                            continue;
                        seen.add(key);
                        queue.push([nx, ny]);
                    }
            }
            if (seen.size != floor)
                continue;
            for (let i = 0; i < size.x; i++) {
                for (let j = 0; j < size.y; j++) {
                    let tileID = this.world.tiles.findLastIndex(d => d.key === map[i][j]);
                    this.mask[i][j] = this.world.tiles[tileID].transparent;
                    this.tileMap[i][j] = tileID;
                }
            }
            // No nest spot may be in sight of another, or closer to one than
            // quarterNestSpacing steps. And each must be about as far from the
            // others, on average, as the rest are (within quarterBalance steps).
            const range = size.x + size.y;
            if (spots.some((s, i) => {
                const visible = this.fov.compute(s.x, s.y, range, this.mask);
                return spots.some((t, j) => j != i && visible[t.x][t.y] > 0);
            }))
                continue;
            const apart = spots.map(s => {
                const distance = this.walkingDistances(s);
                return spots.map(t => distance[t.x][t.y]);
            });
            if (apart.some(row => row.some(d => d > 0 && d < this.world.quarterNestSpacing)))
                continue;
            const average = apart.map(row => row.reduce((sum, d) => sum + d, 0) / (spots.length - 1));
            if (Math.max(...average) - Math.min(...average) > this.world.quarterBalance)
                continue;
            // The hub, too, must be about as far from every nest.
            if (hub > 0) {
                const toHub = this.walkingDistances(new Vector(midX, midY));
                const hubSteps = spots.map(s => toHub[s.x][s.y]);
                if (hubSteps.some(d => d == Infinity) || Math.max(...hubSteps) - Math.min(...hubSteps) > this.world.quarterBalance)
                    continue;
            }
            this.nestSpots = spots;
            this.hubCenter = hub > 0 ? new Vector(midX, midY) : null;
            this.quarters = quarters;
            // Starting items: the same item in each quarter, outside the home rooms.
            const sets = Math.round(this.world.startingItems / 4);
            const away = (x, y) => spots.every(s => Math.abs(s.x - x) > 2 || Math.abs(s.y - y) > 2);
            for (let k = 0; k < sets; k++) {
                let item = null;
                quarters.forEach(q => {
                    const pos = this.spawnItem(0, (x, y) => inside(q, x, y) && away(x, y));
                    const pile = this.itemMap[pos.x][pos.y];
                    if (item)
                        pile[pile.length - 1] = structuredClone(item);
                    else
                        item = pile[pile.length - 1];
                });
            }
            return true;
        }
        return false;
    }
    generateRandomMap() {
        var x = this.world.size.x, y = this.world.size.y;
        var map = new Digger(x, y);
        var sketch = [];
        for (var i = 0; i < x; i++) {
            sketch[i] = [];
            for (var j = 0; j < y; j++) {
                sketch[i][j] = '.';
            }
        }
        var display = function (x, y, wall) { sketch[x][y] = wall ? "#" : "."; };
        map.create(display);
        // Place doors
        var drawDoor = function (x, y) {
            sketch[x][y] = '+';
        };
        var rooms = map.getRooms();
        for (var i = 0; i < rooms.length; i++) {
            var room = rooms[i];
            room.getDoors(drawDoor);
        }
        // Use sketch to populate mask and tile arrays.
        for (var i = 0; i < this.world.size.x; i++) {
            this.mask[i] = [];
            this.tileMap[i] = [];
            for (var j = 0; j < this.world.size.y; j++) {
                let tileID = this.world.tiles.findLastIndex(d => d.key === sketch[i][j]);
                this.mask[i][j] = this.world.tiles[tileID].transparent;
                this.tileMap[i][j] = tileID;
            }
        }
        // Place items
        for (var i = 0; i < this.world.startingItems; i++)
            this.spawnItem();
    }
    // Destroying a robot earns its attacker a bounty, which counts in its score.
    bounty = [];
    // Places a random item on a random floor tile (never on a nest). `progress`
    // is the fraction of the game gone: later items are worth more, and are
    // more often treasure, and more often the most valuable kinds of treasure.
    spawnItem(progress = 0, where = () => true) {
        let x = 0;
        let y = 0;
        while (this.world.tiles[this.tileMap[x][y]].key != '.' || !where(x, y)) {
            x = rng.getUniformInt(0, this.world.size.x - 1);
            y = rng.getUniformInt(0, this.world.size.y - 1);
        }
        let item;
        let treasureChance = this.world.treasureChanceStart + (this.world.treasureChanceEnd - this.world.treasureChanceStart) * progress;
        if (this.world.treasures.length > 0 && rng.getUniform() < treasureChance) {
            // Early on every kind of treasure is equally likely; later the
            // choice leans towards the valuable end of the list (u^(1/k) with
            // k growing from 1 to 3 pushes the pick towards the end).
            let sorted = this.world.treasures.slice().sort((a, b) => a.stats.worth - b.stats.worth);
            let pick = Math.floor(sorted.length * Math.pow(rng.getUniform(), 1 / (1 + 2 * progress)));
            item = structuredClone(sorted[Math.min(sorted.length - 1, pick)]);
        }
        else {
            item = structuredClone(this.world.items[rng.getUniformInt(0, this.world.items.length - 1)]);
        }
        item.stats.worth = Math.round(item.stats.worth * (1 + this.world.lateValueBonus * progress));
        this.itemMap[x][y].push(item);
        return new Vector(x, y);
    }
    // Walking distance (in steps) from one tile to every other tile.
    walkingDistances(from) {
        let size = this.world.size;
        let distance = [];
        for (let i = 0; i < size.x; i++)
            distance[i] = new Array(size.y).fill(Infinity);
        distance[from.x][from.y] = 0;
        let queue = [from];
        for (let k = 0; k < queue.length; k++) {
            let here = queue[k];
            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    let x = here.x + dx, y = here.y + dy;
                    if (x < 0 || y < 0 || x >= size.x || y >= size.y)
                        continue;
                    if (this.world.tiles[this.tileMap[x][y]].key == '#')
                        continue;
                    if (distance[x][y] > distance[here.x][here.y] + 1) {
                        distance[x][y] = distance[here.x][here.y] + 1;
                        queue.push(new Vector(x, y));
                    }
                }
            }
        }
        return distance;
    }
    /**
     * Chooses a nest for every robot at once, then hands them out in a random
     * order, so no seat gets a better spot than another. Called each time a
     * robot is added, before the game starts.
     *
     * Nests go on empty floor tiles, out of each other's line of sight where
     * possible, and as far apart (by walking distance) as possible: of many
     * randomly started layouts, it keeps the one whose two closest nests are
     * farthest apart.
     *
     * On a quarter map (with up to four robots), each nest is in the middle
     * of a quarter's home room instead: see placeQuarterNests.
     */
    placeNests() {
        if (this.nestSpots.length > 0 && this.robots.length <= this.nestSpots.length)
            this.placeQuarterNests();
        else
            this.placeRandomNests();
    }
    // The quarters whose nest spots are used, for each number of robots:
    // two robots get opposite quarters. Chosen once per map, at random.
    quarterOrder = [];
    /**
     * On a quarter map, each robot's nest is the middle of its own quarter's
     * home room. Two robots get opposite quarters; three get three of the
     * four. Which quarters are used, and which robot gets which, is random.
     */
    placeQuarterNests() {
        const nestTile = this.world.tiles.findLastIndex(d => d.key === '@');
        const floorTile = this.world.tiles.findLastIndex(d => d.key === '.');
        this.robots.forEach((robot, i) => {
            if (this.tileMap[robot.nest.x][robot.nest.y] == nestTile)
                this.tileMap[robot.nest.x][robot.nest.y] = floorTile;
            if (this.robotMap[robot.pos.x][robot.pos.y] == i)
                this.robotMap[robot.pos.x][robot.pos.y] = -1;
        });
        if (this.quarterOrder.length == 0) {
            let first = rng.getUniformInt(0, 3);
            let rest = [0, 1, 2, 3].filter(q => q != first && q != 3 - first);
            if (rng.getUniform() < 0.5)
                rest.reverse();
            this.quarterOrder = [first, 3 - first, ...rest]; // the second is the opposite quarter
        }
        let nests = this.quarterOrder.slice(0, this.robots.length).map(q => this.nestSpots[q]);
        // Hand the nests out in a random order.
        for (let i = nests.length - 1; i > 0; i--) {
            let j = rng.getUniformInt(0, i);
            [nests[i], nests[j]] = [nests[j], nests[i]];
        }
        this.robots.forEach((robot, i) => {
            robot.nest = new Vector(nests[i].x, nests[i].y);
            robot.pos = new Vector(nests[i].x, nests[i].y);
            this.tileMap[nests[i].x][nests[i].y] = nestTile;
            this.robotMap[nests[i].x][nests[i].y] = i;
        });
    }
    placeRandomNests() {
        const nestTile = this.world.tiles.findLastIndex(d => d.key === '@');
        const floorTile = this.world.tiles.findLastIndex(d => d.key === '.');
        // Undo any earlier placement.
        this.robots.forEach((robot, i) => {
            if (this.tileMap[robot.nest.x][robot.nest.y] == nestTile)
                this.tileMap[robot.nest.x][robot.nest.y] = floorTile;
            if (this.robotMap[robot.pos.x][robot.pos.y] == i)
                this.robotMap[robot.pos.x][robot.pos.y] = -1;
        });
        // Candidates are empty floor tiles, so no items start on a nest.
        let candidates = [];
        for (let x = 0; x < this.world.size.x; x++) {
            for (let y = 0; y < this.world.size.y; y++) {
                if (this.tileMap[x][y] == floorTile && this.itemMap[x][y].length == 0)
                    candidates.push(new Vector(x, y));
            }
        }
        const distance = candidates.map(c => this.walkingDistances(c));
        const range = this.world.size.x + this.world.size.y;
        const visible = candidates.map(c => this.fov.compute(c.x, c.y, range, this.mask));
        const steps = (a, b) => distance[a][candidates[b].x][candidates[b].y];
        const sees = (a, b) => visible[a][candidates[b].x][candidates[b].y] > 0;
        let best = [];
        let bestScore = -Infinity;
        for (let trial = 0; trial < 200; trial++) {
            // Start from a random tile, then keep adding a tile that is out of
            // sight of the chosen ones and far from all of them.
            let chosen = [rng.getUniformInt(0, candidates.length - 1)];
            while (chosen.length < this.robots.length) {
                let options = candidates.map((c, k) => k).filter(k => !chosen.includes(k));
                let nearest = (k) => Math.min(...chosen.map(j => steps(j, k)));
                let hidden = options.filter(k => !chosen.some(j => sees(j, k)));
                if (hidden.length > 0)
                    options = hidden;
                let reachable = options.filter(k => nearest(k) < Infinity);
                if (reachable.length > 0)
                    options = reachable;
                let farthest = Math.max(...options.map(nearest));
                if (farthest < Infinity)
                    options = options.filter(k => nearest(k) >= 0.9 * farthest);
                chosen.push(options[rng.getUniformInt(0, options.length - 1)]);
            }
            // Score the layout: no nest may see another, then the closest pair
            // should be as far apart as possible, then the total spread.
            let closest = Infinity, total = 0, seen = false;
            for (let a = 0; a < chosen.length; a++) {
                for (let b = a + 1; b < chosen.length; b++) {
                    let d = steps(chosen[a], chosen[b]);
                    closest = Math.min(closest, d);
                    total += Math.min(d, 1000);
                    if (sees(chosen[a], chosen[b]))
                        seen = true;
                }
            }
            let score = (seen ? -1e9 : 0) + Math.min(closest, 1000) * 1e4 + total;
            if (score > bestScore) {
                bestScore = score;
                best = chosen;
            }
        }
        // Hand the nests out in a random order.
        for (let i = best.length - 1; i > 0; i--) {
            let j = rng.getUniformInt(0, i);
            [best[i], best[j]] = [best[j], best[i]];
        }
        this.robots.forEach((robot, i) => {
            let spot = candidates[best[i]];
            robot.nest = new Vector(spot.x, spot.y);
            robot.pos = new Vector(spot.x, spot.y);
            this.tileMap[spot.x][spot.y] = nestTile;
            this.robotMap[spot.x][spot.y] = i;
        });
    }
    scan(pov, scanRadius, scan, scanTime) {
        var visible = this.fov.compute(pov.x, pov.y, scanRadius, this.mask);
        for (var i = 0; i < this.world.size.x; i++) {
            for (var j = 0; j < this.world.size.y; j++) {
                if (visible[i][j] > 0) {
                    scan.scanTime[i][j] = scanTime;
                    scan.tileMap[i][j] = this.tileMap[i][j];
                    scan.itemMap[i][j] = structuredClone(this.itemMap[i][j]);
                    scan.robotMap[i][j] = this.robotMap[i][j];
                    if (this.robotMap[i][j] >= 0) {
                        scan.robots[this.robotMap[i][j]] = this.publicView(this.robots[this.robotMap[i][j]]);
                        scan.robots[this.robotMap[i][j]].lastScan = scanTime;
                    }
                }
            }
        }
        // Erase self from robot scan.
        scan.robotMap[pov.x][pov.y] = -1;
        return scan;
    }
    // What a scan reveals about another robot: everything except its private
    // log, lastAction and lastHit (those fields are left empty).
    publicView(robot) {
        let view = structuredClone(robot);
        view.logTime = [];
        view.logEntry = [];
        view.logRepeat = [];
        view.lastAction = null;
        view.lastHit = null;
        return view;
    }
    getTileSpeed(pos) {
        return this.world.tiles[this.tileMap[pos.x][pos.y]].speed;
    }
    toggleDoor(target) {
        let tileID = this.tileMap[target.x][target.y];
        switch (this.world.tiles[tileID].name) {
            case "Closed Door":
                let openDoorID = this.world.tiles.findLastIndex(d => d.name === "Open Door");
                this.tileMap[target.x][target.y] = openDoorID;
                this.mask[target.x][target.y] = true;
                break;
            case "Open Door":
                let closedDoorID = this.world.tiles.findLastIndex(d => d.name === "Closed Door");
                this.tileMap[target.x][target.y] = closedDoorID;
                this.mask[target.x][target.y] = false;
                break;
        }
    }
    getScore(robotID) {
        let score = 0;
        let nest = this.robots[robotID].nest;
        // Add the robot's own worth if it is home. Other robots on the nest don't count.
        if (this.robotMap[nest.x][nest.y] == robotID) {
            score += this.robots[robotID].stats.worth;
        }
        // Add bounties earned for destroying robots.
        score += this.bounty[robotID] || 0;
        // Add worth of local items
        let itemCount = this.itemMap[nest.x][nest.y].length;
        for (let i = 0; i < itemCount; i++) {
            score += this.itemMap[nest.x][nest.y][i].stats.worth;
        }
        return score;
    }
}
