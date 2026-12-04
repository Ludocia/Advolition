// Lesson 4: Timekeeper
//
// @name Timekeeper
// @description Tutorial lesson 4. A patrolling collector that makes sure it's home, with its loot banked, when the game ends.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// myData.gameTime is the number of ticks LEFT: it counts down from 10,000
// to 0. When it reaches 0, anything you're still carrying is worth nothing,
// and your robot only adds its own worth if it's standing on its nest. A
// robot caught out on patrol at the end can lose a whole trip's loot.
//
// Each step takes about (bulk + 1) ticks, so:
//   - ticksToReach(myData, home) says how long the walk home takes, and
//   - timeForTrip(myData, target) how long it takes to go somewhere AND
//     get back home. Picking an item up adds its bulk, and you walk home
//     slower: timeForTrip(myData, target, item.stats.bulk) allows for that.
// This robot heads home when time is nearly up, and late in the game only
// sets off on trips it can finish. Allow a margin (here × 1.3 + 100):
// robots in the way slow you down.
//
// TRY THIS
// - Watch the end of a battle with lesson 3 and lesson 4: lesson 3 is often
//   still out when time runs out.
// - Make the margin smaller. How close can you cut it?
//
// NEXT: lesson 5 deals with robots that shoot at it.

class Timekeeper extends Program {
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

        // NEW: is there time to go to `target` (and pick up something of
        // `extraBulk` there) and still get home?
        const hasTime = (target, extraBulk = 0) => timeForTrip(myData, target, extraBulk) * 1.3 + 100 < myData.gameTime;

        // 1. Equip the starting gear.
        for (const name of ['Scanner', 'Armor', 'Blaster']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // 2. NEW: time to go home? Leave enough ticks for the walk.
        if (!atHome && myData.gameTime < ticksToReach(myData, home, true) * 1.5 + 100) return this.goTo(myData, home, 'home');

        // 3. Bank.
        if (atHome && loot.length > 0) return new Drop(loot[0].name);

        // 4. Pick up a valuable item here, NEW: if there is time to carry it home.
        const itemHere = myData.itemMap[here.x][here.y].find(i => i.stats.worth > 0 && canTake(myData, here.x, here.y, i));
        if (!atHome && itemHere && hasTime(here, itemHere.stats.bulk) && me.items.length < me.stats.maxCarry) return new Take(itemHere.name);

        // 5. Scan every few turns.
        if (this.turns % 4 === 1) return new Scan();

        // 6. Go home with enough loot.
        if (carriedWorth(myData) >= 60 || me.items.length >= me.stats.maxCarry) return this.goTo(myData, home, 'home');

        // 7. The best item we know of, NEW: if there's time to fetch it.
        const best = bestItem(myData);
        if (best && hasTime(best.pos, best.item.stats.bulk)) return this.goTo(myData, best.pos, best.item.name);

        // 8. Explore.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
        if (edge && edge.isEqualTo(here)) return new Scan();
        if (edge && hasTime(edge)) return this.goTo(myData, edge, 'explore');

        // 9. Patrol.
        const patrol = patrolTarget(myData);
        if (patrol && hasTime(patrol)) return this.goTo(myData, patrol, 'patrol');

        // NEW: no trip worth making: wait at home.
        return atHome ? new Scan() : this.goTo(myData, home, 'home');
    }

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

new Timekeeper();
