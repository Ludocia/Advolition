// Lesson 5: Survivor
//
// @name Survivor
// @description Tutorial lesson 5. A careful collector that fights back only when it would win, and otherwise runs home.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// Other robots shoot. When your robot is destroyed it drops everything it
// carried (and its attacker earns 40% of that as a bounty), then waits 500
// ticks to respawn with only its starting kit. So the most useful fighting
// skill is knowing when NOT to fight.
//
//   - me.lastHit says who last shot you, when, and (if they were within
//     your scan range) from where.
//   - A Memory remembers each shot, so you can keep away from that spot
//     for a while (memory.isDangerous) and know if you were just hit.
//   - duel(myData, robot) works out who would win a stand-up fight from
//     both robots' armor, weapons and shields. canHit says if a shot at a
//     spot would get there.
//   - At home, your Armor repairs. So when in doubt, go home.
//
// TRY THIS
// - Battle it against the Bounty Hunter sample, then against lesson 4.
// - Should it fire back when duel says it's close? Look at fight.myTicks
//   and fight.theirTicks.
//
// NEXT: lesson 6 raids other nests, guards its own and races for prizes.

class Survivor extends Program {
    constructor() {
        super();
        this.turns = 0;
        this.memory = new Memory();   // NEW: remembers where we were shot from
    }

    run(myData) {
        this.memory.update(myData);   // NEW: do this first, every turn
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

        // 2. NEW: just shot? Fire back if we'd win, otherwise run home.
        let fleeing = false;
        if (this.memory.wasJustHit(myData)) {
            const shooter = myData.robots[me.lastHit.attackerID];
            const from = me.lastHit.from;   // null if the shooter was out of scan range
            if (from && shooter && duel(myData, shooter).iWin && canHit(myData, from)) return new Attack(from);
            fleeing = true;
        }

        // 3. Time to go home?
        if (!atHome && myData.gameTime < ticksToReach(myData, home, true) * 1.5 + 100) return this.goTo(myData, home, 'home');

        // 4. Bank.
        if (atHome && loot.length > 0) return new Drop(loot[0].name);

        // 5. Pick up a valuable item here.
        const itemHere = myData.itemMap[here.x][here.y].find(i => i.stats.worth > 0 && canTake(myData, here.x, here.y, i));
        if (!atHome && itemHere && hasTime(here, itemHere.stats.bulk) && !fleeing && me.items.length < me.stats.maxCarry) return new Take(itemHere.name);

        // 6. Scan every few turns.
        if (this.turns % 4 === 1) return new Scan();

        // 7. Go home when fleeing, NEW: or hurt (armor repairs at home), or with enough loot.
        if (fleeing || me.stats.armor < 30 || carriedWorth(myData) >= 60 || me.items.length >= me.stats.maxCarry) {
            return atHome ? new Scan() : this.goTo(myData, home, 'home');
        }

        // 8. The best item, NEW: away from where we've been shot from.
        const best = bestItem(myData, { avoid: (x, y) => this.memory.isDangerous(myData, x, y) });
        if (best && hasTime(best.pos, best.item.stats.bulk)) return this.goTo(myData, best.pos, best.item.name);

        // 9. Explore.
        const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
        if (edge && edge.isEqualTo(here)) return new Scan();
        if (edge && hasTime(edge)) return this.goTo(myData, edge, 'explore');

        // 10. Patrol.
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

new Survivor();
