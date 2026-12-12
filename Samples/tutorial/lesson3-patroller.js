// Lesson 3: Patroller
//
// @name Patroller
// @description Tutorial lesson 3. A collector that keeps patrolling for the new items that appear all game.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// Your map is a memory: it only changes when you scan. New items keep
// appearing all game (a set of four every 2,000 ticks, worth more later on),
// but a robot that has finished exploring never sees them unless it goes
// back to look. Once lesson 2's robot has explored everything, it just
// waits at home, so it misses most of the game.
//
// The fix is to patrol: walk to the places we saw longest ago.
// patrolTarget(myData) picks the nearest tile we haven't seen for 1,000
// ticks or more, so the robot keeps checking where new items may be.
//
// Two smaller lessons:
//   - findPath can route around other robots (avoidRobots = true), so a
//     robot parked on its nest doesn't block us.
//   - Robots take turns of different lengths; what matters is ticks, not turns.
//
// TRY THIS
// - Compare lessons 2 and 3 in the same battle: with this lesson loaded,
//   pick "2. Collector" from the Tutorial lessons menu too (it goes into the
//   next empty slot), then press Start battle. The patroller usually wins
//   by a lot, from the late items alone.
// - Try patrolTarget(myData, 500) or (myData, 2000).
//
// NEXT: lesson 4 makes sure the robot is home when the game ends.

class Patroller extends Program {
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
        const loot = lootItems(myData);

        // 1. Equip the starting gear.
        for (const name of ['Scanner', 'Armor', 'Blaster']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // 2. Bank.
        if (atHome && loot.length > 0) return new Drop(loot[0].name);

        // 3. Pick up a valuable item here.
        const itemHere = myData.itemMap[here.x][here.y].find(i => i.stats.worth > 0 && canTake(myData, here.x, here.y, i));
        if (!atHome && itemHere && me.items.length < me.stats.maxCarry) return new Take(itemHere.name);

        // 4. Scan every few turns.
        if (this.turns % 4 === 1) return new Scan();

        // 5. Go home with enough loot.
        if (carriedWorth(myData) >= 60 || me.items.length >= me.stats.maxCarry) return this.goTo(myData, home, 'home');

        // 6. The best item we know of.
        const best = bestItem(myData);
        if (best) return this.goTo(myData, best.pos, best.item.name);

        // 7. Explore. Standing on the edge? Scan to see past it.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
        if (edge && edge.isEqualTo(here)) return new Scan();
        if (edge) return this.goTo(myData, edge, 'explore');

        // 8. NEW: patrol. Everything's explored, so revisit stale places.
        const patrol = patrolTarget(myData);
        if (patrol) return this.goTo(myData, patrol, 'patrol');
        return new Scan();
    }

    // NEW: walk around other robots if we can (unless that's a long way
    // round), otherwise straight through, otherwise through tiles we haven't
    // scanned yet.
    goTo(myData, target, note) {
        this.show(target, note);   // draws the route and note in the arena (Show plans)
        // Walk around other robots, unless that's a long way round (they'll
        // probably move) and we haven't just bumped into one; then straight
        // through; then through unseen tiles.
        const me = myData.robots[myData.myID];
        if (me.lastAction && me.lastAction.command === 'move' && me.lastAction.status === 'failed') this.bumpedAt = myData.gameTime;
        const justBumped = this.bumpedAt !== undefined && this.bumpedAt - myData.gameTime < 100;
        const around = findPath(myData, target, false, true), direct = findPath(myData, target);
        let route = around.length > 0 && (direct.length === 0 || justBumped || around.length <= direct.length + 6) ? around : direct;
        if (route.length === 0) route = findPath(myData, target, true);
        return route.length > 0 ? new Move(route[0]) : new Scan();
    }
}

new Patroller();
