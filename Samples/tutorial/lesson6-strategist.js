// Lesson 6: Strategist
//
// @name Strategist
// @description Tutorial lesson 6. Raids unlocked nests, re-locks its own pile against raiders and races for hub prizes.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// Items banked on a nest are locked for 1,200 ticks: only the owner can take
// them. After that, anyone standing on the nest can (a raid). That opens up
// three plays:
//
//   - RAID: bestItem(myData, { raid: true }) also finds unlocked items on
//     other robots' nests. A Take there can still fail (the lock, or the
//     nest's owner was destroyed since you last saw it), so pass your
//     Memory too: { memory: this.memory } skips tiles where a Take failed.
//   - DEFEND: picking an item up and putting it down again restarts its
//     lock. At home, expiringItems(myData) lists banked items about to
//     unlock. Take one by its index (so you get that exact copy), and the
//     bank step drops it again next turn.
//   - RACE: from tick 5,000, a prize appears in the middle of the hub every
//     500 ticks. ticksUntilHubPrize and hubCenter say when and where.
//
// This is a complete robot. Make it your own: change its steps, its
// thresholds, its order. Then save it as a card and share it!
//
// TRY THIS
// - Turn each new play off in turn (comment it out) and battle the result
//   against the samples on the test bench. Which one is worth the most?
// - Speed: every point of bulk (equipped gear included) adds a tick to each
//   step. Try dropping the Blaster, or even the Armor, on your nest at the
//   start: a lighter robot collects much more, but can't fight back. Test
//   both against Gatherer and in a 4-robot battle; they can disagree.
// - Give it your own @name, @description and @designer, then Save as card.

class Strategist extends Program {
    constructor() {
        super();
        this.turns = 0;
        this.memory = new Memory();
    }

    run(myData) {
        this.memory.update(myData);
        this.turns++;
        const me = myData.robots[myData.myID];
        const here = new Vector(me.pos.x, me.pos.y);
        const home = new Vector(me.nest.x, me.nest.y);
        const atHome = here.isEqualTo(home);
        const loot = lootItems(myData);
        const hasTime = (target, extraBulk = 0) => timeForTrip(myData, target, extraBulk) * 1.3 + 100 < myData.gameTime;

        // 1. Equip the starting gear.
        for (const name of ['Scanner', 'Armor', 'Blaster']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // 2. Fight back if we'd win, otherwise run.
        let fleeing = false;
        if (this.memory.wasJustHit(myData)) {
            const shooter = myData.robots[me.lastHit.attackerID];
            const from = me.lastHit.from;
            if (from && shooter && duel(myData, shooter).iWin && canHit(myData, from)) return new Attack(from);
            fleeing = true;
        }

        // 3. Time to go home?
        if (!atHome && myData.gameTime < ticksToReach(myData, home, true) * 1.5 + 100) return this.goTo(myData, home, 'home');

        // 4. Bank.
        if (atHome && loot.length > 0) return new Drop(loot[0].name);

        // 5. NEW (defend): at home, re-lock banked items that are about to unlock.
        //    Anything on your nest counts for your score, spare gear too, so
        //    this re-locks a banked Railgun as well as treasure (worth 15 or
        //    more). Near the end of the game you'll see it pick items up and put
        //    them down one after another: each is a different item, and items
        //    whose lock lasts until the game ends are left alone.
        if (atHome && me.items.length < me.stats.maxCarry) {
            const expiring = expiringItems(myData, 250, 15)[0];
            if (expiring) return new Take(expiring.item.name, expiring.index);
        }

        // 6. Pick up a valuable item here, NEW: unless a Take here just failed.
        const itemHere = myData.itemMap[here.x][here.y].find(i => i.stats.worth > 0 && canTake(myData, here.x, here.y, i));
        if (!atHome && itemHere && hasTime(here, itemHere.stats.bulk) && !fleeing && !this.memory.takeFailedAt(myData, here.x, here.y) && me.items.length < me.stats.maxCarry) {
            return new Take(itemHere.name);
        }

        // 7. Scan every few turns.
        if (this.turns % 4 === 1) return new Scan();

        // 8. Go home when fleeing, hurt or loaded.
        if (fleeing || me.stats.armor < 30 || carriedWorth(myData) >= 60 || me.items.length >= me.stats.maxCarry) {
            return atHome ? new Scan() : this.goTo(myData, home, 'home');
        }

        // 9. NEW (race): be on the hub when a prize appears. (allowUnknown =
        //    true: before we've scanned a way to the hub, ticksToReach would
        //    be Infinity, and "due < Infinity" is always true.)
        const hub = hubCenter(myData);
        const due = ticksUntilHubPrize(myData);
        if (hub && due >= 0 && hasTime(hub) && due < ticksToReach(myData, hub, true) + 60) {
            return here.isEqualTo(hub) ? new Scan() : this.goTo(myData, hub, 'prize');
        }

        // 10. The best item, NEW (raid): unlocked items on other nests count too.
        const best = bestItem(myData, { raid: true, memory: this.memory, avoid: (x, y) => this.memory.isDangerous(myData, x, y) });
        if (best && hasTime(best.pos, best.item.stats.bulk)) return this.goTo(myData, best.pos, best.item.name);

        // 11. Explore.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
        if (edge && edge.isEqualTo(here)) return new Scan();
        if (edge && hasTime(edge)) return this.goTo(myData, edge, 'explore');

        // 12. Patrol.
        const patrol = patrolTarget(myData);
        if (patrol && hasTime(patrol)) return this.goTo(myData, patrol, 'patrol');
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

new Strategist();
