// Sentinel: a sample robot that guards its nest.
//
// @description Stays home, scans every turn and shoots the nearest robot it can see. Fires back at shooters it can't see.
// @designer Advolition samples
// @version 1.5
// @colour indigo
// @traits Guard, Retaliator, Blaster
//
// What it does:
//   1. Equips its Scanner, Blaster and Armor.
//   2. Scans from its nest.
//   3. Shoots the nearest robot that scan found, and keeps firing while its
//      shots hit. After a miss it scans again, so it never keeps firing at a
//      robot that has moved away.
//      (A tile seen in the latest scan has the same scan time as the
//      Sentinel's own tile.)
//   4. When shot by a robot it can't see, fires back along the direction
//      the shot came from (lastHit.direction), every turn while the hits
//      keep coming.
//   5. If it ever finds itself off its nest, walks back to it.
class Sentinel extends Program {
    constructor() {
        super();
        this.firingBack = false;   // whether our last shot was fired back at an unseen shooter
    }

    run(myData) {
        const me = myData.robots[myData.myID];
        for (const name of ['Scanner', 'Blaster', 'Armor']) {
            const item = me.items.find(i => i.name === name);
            if (item && !item.isEquipped) return new Equip(name);
        }

        // Back to the nest, if it isn't on it.
        const here = new Vector(me.pos.x, me.pos.y), home = new Vector(me.nest.x, me.nest.y);
        if (!here.isEqualTo(home)) {
            const route = findPath(myData, home, true);
            if (route.length > 0) return new Move(route[0]);
        }
        // After a miss, look again before shooting again (unless we're firing
        // back at a shooter we can't see, and it's still hitting us).
        const last = me.lastAction;
        const hit = me.lastHit;
        const recentlyHit = hit && hit.time - myData.gameTime < 30;
        if (last && last.command === 'attack' && last.status === 'failed' && !(this.firingBack && recentlyHit)) return new Scan();

        const latestScan = myData.scanTime[me.pos.x][me.pos.y];
        let target = null, best = Infinity;
        for (let x = 0; x < myData.mapSize.x; x++) for (let y = 0; y < myData.mapSize.y; y++) {
            const id = myData.robotMap[x][y];
            if (id < 0 || id === myData.myID || myData.scanTime[x][y] !== latestScan) continue;
            const d = Math.abs(x - me.pos.x) + Math.abs(y - me.pos.y);
            if (d < best) { best = d; target = new Vector(x, y); }
        }
        if (target) { this.firingBack = false; return new Attack(target); }

        // Shot by a robot the scan didn't find? Fire back the way the shot came.
        if (recentlyHit) {
            this.firingBack = true;
            if (hit.from) return new Attack(new Vector(hit.from.x, hit.from.y));
            return new Attack(new Vector(here.x + 20 * hit.direction.x, here.y + 20 * hit.direction.y));
        }
        this.firingBack = false;
        return new Scan();
    }
}
new Sentinel();
