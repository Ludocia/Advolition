// Lesson 1: Explorer
//
// @name Explorer
// @description Tutorial lesson 1. Equips its gear, scans, and walks out to explore the dungeon.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// A robot program is a class with a run() method. The game calls run() every
// time your robot is ready for its next action, and passes it `myData`:
// everything your robot knows. run() returns one action, such as
// new Scan() or new Move(target). That's the whole game loop.
//
// This robot:
//   1. equips its starting gear (a Scanner lets it see; without one it's blind),
//   2. scans to see what's around it,
//   3. walks to the nearest "frontier": the edge of what it has seen.
// Then it scans again, and so on, until it has seen the whole dungeon.
//
// TRY THIS
// - Battle it alone (load only this robot) and watch it uncover the map.
// - Change how often it scans (the `% 3` in step 2). Scanning takes time,
//   but the map only updates when you scan. Watch the small map in the
//   robot's panel under the arena: it fills in faster or slower.
//   It explores the whole map either way, so "Map seen" in Test against
//   ends up the same; what changes is how fast it gets there.
// - Its score is tiny: it never brings anything home, so it only scores its
//   own worth when it ends the game on its nest (a destroyed robot restarts
//   there). Lesson 2 fixes that.
//
// NEXT: lesson 2 picks up the items it finds and brings them home.

class Explorer extends Program {
    constructor() {
        super();
        this.turns = 0;   // our own variables live on `this` and are kept between turns
    }

    run(myData) {
        this.turns++;

        // Your own robot's data. Its position (pos) and nest are {x, y}.
        const me = myData.robots[myData.myID];
        const here = new Vector(me.pos.x, me.pos.y);

        // 1. Equip the starting gear, one item per turn.
        for (const name of ['Scanner', 'Armor', 'Blaster']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // 2. Scan every third turn.
        if (this.turns % 3 === 1) return new Scan();

        // 3. Find the nearest frontier tile: one we can walk on, next to a
        //    tile we haven't seen yet. nearestTile measures walking distance.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));

        // Nothing left to explore, or already standing on the edge: look around.
        if (!edge || edge.isEqualTo(here)) return new Scan();

        // findPath gives the route as a list of steps. Take the first one.
        const route = findPath(myData, edge);
        if (route.length > 0) return new Move(route[0]);
        return new Scan();
    }
}

// The file must end by creating the robot.
new Explorer();
