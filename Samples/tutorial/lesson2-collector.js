// Lesson 2: Collector
//
// @name Collector
// @description Tutorial lesson 2. Explores, picks up the items it finds and banks them on its nest.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// Your score is the worth of the items lying on your nest (plus your robot's
// own worth while it's at home). Items you carry don't count until you put
// them down at home. So a collector needs three new steps:
//   - Take an item it's standing on,
//   - head home once it's carrying enough,
//   - Drop its loot when it gets there ("banking").
// And instead of only exploring, it walks to the best item it knows about.
//
// New helpers: bestItem (the item with the most worth per step of walking),
// canTake (are we allowed to take it?), lootItems and carriedWorth (what
// we're carrying that isn't equipped gear).
//
// TRY THIS
// - Change when it goes home: change the number 40 in step 5 (the code
//   line just under "// 5."). Going home more often is safer; going less
//   often wastes fewer trips. Use "Test against" before and after: it plays
//   the same maps every time, so you can see the difference.
// - Battle it against the Gatherer sample.
//
// NEXT: lesson 3 keeps finding new items after the map is explored.

class Collector extends Program {
    constructor() {
        super();
        this.turns = 0;
    }

    run(myData) {
        this.turns++;
        const me = myData.robots[myData.myID];
        const here = new Vector(me.pos.x, me.pos.y);
        const home = new Vector(me.nest.x, me.nest.y);
        const atHome = here.isEqualTo(home);
        const loot = lootItems(myData);   // carried items that aren't equipped

        // 1. Equip the starting gear.
        for (const name of ['Scanner', 'Armor', 'Blaster']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // 2. NEW: bank. At home, put down everything we're carrying.
        if (atHome && loot.length > 0) return new Drop(loot[0].name);

        // 3. NEW: pick up a valuable item on this tile (not at home: those
        //    are already ours), if we're allowed to and have room.
        const itemHere = myData.itemMap[here.x][here.y].find(i => i.stats.worth > 0 && canTake(myData, here.x, here.y, i));
        if (!atHome && itemHere && me.items.length < me.stats.maxCarry) return new Take(itemHere.name);

        // 4. Scan every third turn.
        if (this.turns % 3 === 1) return new Scan();

        // 5. NEW: carrying enough, or full? Go home.
        if (carriedWorth(myData) >= 40 || me.items.length >= me.stats.maxCarry) return this.goTo(myData, home, 'home');

        // 6. NEW: go to the best item we know of.
        const best = bestItem(myData);
        if (best) return this.goTo(myData, best.pos, best.item.name);

        // 7. Otherwise explore, as in lesson 1. Standing on the edge? Scan to
        //    see past it (walking off and back would never uncover anything).
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
        if (edge && edge.isEqualTo(here)) return new Scan();
        if (edge) return this.goTo(myData, edge, 'explore');

        // Nothing to do: go home (and drop anything we found).
        return atHome ? new Scan() : this.goTo(myData, home, 'home');
    }

    // NEW: walking is used so often that it gets its own method. It also
    // calls this.show(target, note): in the arena (with Show plans ticked)
    // that draws the route the robot means to take and the note above it.
    goTo(myData, target, note) {
        this.show(target, note);   // draws the route and note in the arena (Show plans)
        const route = findPath(myData, target);
        return route.length > 0 ? new Move(route[0]) : new Scan();
    }
}

new Collector();
