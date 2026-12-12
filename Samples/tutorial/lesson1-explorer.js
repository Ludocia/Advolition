// Lesson 1: Explorer
//
// @name Explorer
// @description Tutorial lesson 1. Equips its gear, scans, explores the dungeon on its own, and goes home at the end.
// @designer Advolition tutorial
// @version 1.1
//
// WHAT THIS LESSON TEACHES
// A robot program is a class with a run() method. The game calls run() every
// time your robot is ready for its next action, and passes it `myData`:
// everything your robot knows. run() returns one action, such as
// new Scan() or new Move(target). That's the whole game loop.
// Lesson 0 walked to places you chose; this robot finds its own: the
// nearest "frontier", the edge of what it has seen so far.
//
// This robot:
//   1. equips its starting gear (a Scanner lets it see; without one it's blind),
//   2. scans every third turn to see what's around it,
//   3. goes home when the game is nearly over (as in lesson 0),
//   4. otherwise walks to the nearest frontier, until it has seen all it can reach.
//
// TRY THIS (after each change: Apply changes, then Test against Gatherer)
// - Change how often it scans (the `% 3` in step 2) to `% 6`. Scanning takes
//   time, but the map only updates when you scan. Watch the small map in the
//   robot's panel under the arena fill in faster or slower; Test against
//   shows "Map seen" and the score.
// - Delete step 3 (the lines that go home) and test. What happens to the
//   score, and to "Away from home at the end"? Then put it back.
// - Its score is small: it never brings anything home, so it only scores its
//   own worth when it ends the game on its nest. Lesson 2 fixes that.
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

        // 3. Near the end of the game, go home (as in lesson 0).
        if (myData.gameTime < 1500) return this.walkTo(myData, new Vector(me.nest.x, me.nest.y));

        // 4. Find the nearest frontier tile: one we can walk on, next to a
        //    tile we haven't seen yet. nearestTile measures walking distance.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));

        // Nothing left to explore, or already standing on the edge: look around.
        if (!edge || edge.isEqualTo(here)) return new Scan();
        return this.walkTo(myData, edge);
    }

    // One step toward a target (findPath gives the route as a list of steps).
    walkTo(myData, target) {
        const route = findPath(myData, target, true);
        if (route.length > 0) return new Move(route[0]);
        return new Scan();
    }
}

// The file must end by creating the robot.
new Explorer();
