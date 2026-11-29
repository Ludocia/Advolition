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
    // True when the map was made symmetric (see generateSymmetricMap).
    isSymmetric = false;
    generateMap() {
        if (this.world.symmetricMaps && this.generateSymmetricMap())
            return;
        this.generateRandomMap();
    }
    // The four mirror images of a tile: itself, flipped left-right, flipped
    // top-bottom, and both (turned half way round).
    mirrors(pos) {
        const fx = this.world.size.x - 1 - pos.x, fy = this.world.size.y - 1 - pos.y;
        return [new Vector(pos.x, pos.y), new Vector(fx, pos.y), new Vector(pos.x, fy), new Vector(fx, fy)];
    }
    /**
     * A map that is the same seen from every corner, so that no nest can start
     * in a better spot than another. It takes the top-left quarter of a
     * normal dungeon and mirrors it left-right and top-bottom. Only the
     * largest connected area is kept. Starting items are placed in mirrored
     * sets of four. Only maps with about as much open ground as a normal map
     * (symmetricFloor), and room for nests symmetricNestSpacing steps apart,
     * are used. Returns false (leaving the map to be made the normal way) if
     * none turns up in 100 tries.
     */
    generateSymmetricMap() {
        const size = this.world.size;
        const midX = Math.floor((size.x - 1) / 2), midY = Math.floor((size.y - 1) / 2);
        for (let attempt = 0; attempt < 100; attempt++) {
            // A normal dungeon (dug to symmetricDugPercentage).
            let sketch = [];
            for (let i = 0; i < size.x; i++)
                sketch[i] = new Array(size.y).fill('#');
            let digger = new Digger(size.x, size.y, { dugPercentage: this.world.symmetricDugPercentage });
            digger.create((x, y, wall) => { sketch[x][y] = wall ? '#' : '.'; });
            digger.getRooms().forEach(room => room.getDoors((x, y) => { sketch[x][y] = '+'; }));
            // Mirror its top-left quarter (including the middle row and column).
            let map = [];
            for (let i = 0; i < size.x; i++) {
                map[i] = [];
                for (let j = 0; j < size.y; j++)
                    map[i][j] = sketch[Math.min(i, size.x - 1 - i)][Math.min(j, size.y - 1 - j)];
            }
            // Keep only the largest connected area (all four quarters must be in it).
            let area = [];
            for (let i = 0; i < size.x; i++)
                area[i] = new Array(size.y).fill(-1);
            let sizes = [];
            for (let i = 0; i < size.x; i++) {
                for (let j = 0; j < size.y; j++) {
                    if (map[i][j] == '#' || area[i][j] >= 0)
                        continue;
                    let id = sizes.length, queue = [[i, j]];
                    area[i][j] = id;
                    for (let k = 0; k < queue.length; k++) {
                        let [x, y] = queue[k];
                        for (let dx = -1; dx <= 1; dx++)
                            for (let dy = -1; dy <= 1; dy++) {
                                let nx = x + dx, ny = y + dy;
                                if (nx < 0 || ny < 0 || nx >= size.x || ny >= size.y || map[nx][ny] == '#' || area[nx][ny] >= 0)
                                    continue;
                                area[nx][ny] = id;
                                queue.push([nx, ny]);
                            }
                    }
                    sizes.push(queue.length);
                }
            }
            if (sizes.length == 0)
                continue;
            let biggest = sizes.indexOf(Math.max(...sizes));
            if (sizes[biggest] < this.world.symmetricFloor[0] || sizes[biggest] > this.world.symmetricFloor[1])
                continue;
            for (let i = 0; i < size.x; i++)
                for (let j = 0; j < size.y; j++)
                    if (area[i][j] != biggest)
                        map[i][j] = '#';
            // (If two areas tie for largest, the one kept may not be symmetric.)
            let symmetric = true;
            for (let i = 0; i < size.x && symmetric; i++) {
                for (let j = 0; j < size.y && symmetric; j++) {
                    if (this.mirrors(new Vector(i, j)).some(m => map[m.x][m.y] != map[i][j]))
                        symmetric = false;
                }
            }
            if (!symmetric)
                continue;
            for (let i = 0; i < size.x; i++) {
                for (let j = 0; j < size.y; j++) {
                    let tileID = this.world.tiles.findLastIndex(d => d.key === map[i][j]);
                    this.mask[i][j] = this.world.tiles[tileID].transparent;
                    this.tileMap[i][j] = tileID;
                }
            }
            // There must be room for nests: a floor tile off the middle lines
            // whose mirror images can't see it and are all at least
            // symmetricNestSpacing steps away.
            let spots = new Set(), others = 0;
            for (let i = 1; i < midX; i++) {
                for (let j = 1; j < midY; j++) {
                    if (map[i][j] != '.')
                        continue;
                    if (this.isNestSpot(new Vector(i, j)))
                        spots.add(`${i},${j}`);
                    else
                        others++;
                }
            }
            if (spots.size == 0)
                continue;
            this.isSymmetric = true;
            // Starting items, in mirrored sets of four (the same item in each).
            let sets = Math.round(this.world.startingItems / 4);
            for (let k = 0; k < sets; k++) {
                // (Not on a spot a nest could go, if there's anywhere else.)
                let pos = this.spawnItem(0, (x, y) => x < midX && y < midY && (others == 0 || !spots.has(`${x},${y}`)));
                let item = this.itemMap[pos.x][pos.y][this.itemMap[pos.x][pos.y].length - 1];
                this.mirrors(pos).slice(1).forEach(m => this.itemMap[m.x][m.y].push(structuredClone(item)));
            }
            return true;
        }
        return false;
    }
    // Whether a tile is a good spot for the first nest on a symmetric map:
    // its mirror images can't see it, and are at least symmetricNestSpacing
    // steps away.
    isNestSpot(pos) {
        let images = this.mirrors(pos).slice(1);
        let visible = this.fov.compute(pos.x, pos.y, this.world.size.x + this.world.size.y, this.mask);
        if (images.some(m => visible[m.x][m.y] > 0))
            return false;
        let distance = this.walkingDistances(pos);
        return images.every(m => distance[m.x][m.y] >= this.world.symmetricNestSpacing && distance[m.x][m.y] < Infinity);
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
     * On a symmetric map (with up to four robots), the nests are mirror
     * images of each other instead: see placeSymmetricNests.
     */
    placeNests() {
        if (this.isSymmetric && this.robots.length <= 4 && this.placeSymmetricNests())
            return;
        this.placeRandomNests();
    }
    /**
     * On a symmetric map, the nests are mirror images of one tile, so every
     * robot starts in exactly the same position relative to the map and to
     * the other nests. Two robots get opposite corners; three get three of
     * the four corners (then the spacing is only equal on some tiles, which
     * are preferred). Of the tiles whose images can't see each other, it
     * picks one of those that keep the nests farthest apart.
     */
    placeSymmetricNests() {
        const nestTile = this.world.tiles.findLastIndex(d => d.key === '@');
        const floorTile = this.world.tiles.findLastIndex(d => d.key === '.');
        this.robots.forEach((robot, i) => {
            if (this.tileMap[robot.nest.x][robot.nest.y] == nestTile)
                this.tileMap[robot.nest.x][robot.nest.y] = floorTile;
            if (this.robotMap[robot.pos.x][robot.pos.y] == i)
                this.robotMap[robot.pos.x][robot.pos.y] = -1;
        });
        const midX = Math.floor((this.world.size.x - 1) / 2), midY = Math.floor((this.world.size.y - 1) / 2);
        const pick = [[0], [0, 3], [0, 1, 2], [0, 1, 2, 3]][Math.max(0, this.robots.length - 1)];
        let options = [];
        for (let x = 1; x < midX; x++) {
            for (let y = 1; y < midY; y++) {
                if (this.tileMap[x][y] != floorTile || !this.isNestSpot(new Vector(x, y)))
                    continue;
                let nests = pick.map(k => this.mirrors(new Vector(x, y))[k]);
                if (nests.some(n => this.itemMap[n.x][n.y].length > 0))
                    continue;
                // With three robots (three corners of four), one nest can end up
                // closer to the others than the rest: measure how uneven it is.
                let distance = nests.map(n => this.walkingDistances(n));
                let apart = nests.map((n, a) => nests.reduce((sum, m) => sum + Math.min(distance[a][m.x][m.y], 1000), 0));
                let closest = Math.min(1000, ...nests.slice(1).map(n => distance[0][n.x][n.y]));
                options.push({ nests, closest, uneven: Math.max(...apart) - Math.min(...apart) });
            }
        }
        if (options.length == 0)
            return false;
        // The most even spacing, then among those one of the farthest apart.
        const evenest = Math.min(...options.map(o => o.uneven));
        options = options.filter(o => o.uneven == evenest);
        const farthest = Math.max(...options.map(o => o.closest));
        options = options.filter(o => o.closest >= 0.9 * farthest);
        let nests = options[rng.getUniformInt(0, options.length - 1)].nests;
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
        return true;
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
