"use strict";
/**
 * The helper reference: a searchable panel in the workshop listing what a
 * robot program can use (helpers, actions and myData), each with a short
 * example that can be copied into the editor. The README's "Helpers"
 * section has the same entries in more detail.
 */
var Reference;
(function (Reference) {
    Reference.ENTRIES = [
        // Getting around
        { group: 'Getting around', name: 'findPath', use: 'findPath(myData, target, allowUnknown?, avoidRobots?)',
            about: 'The quickest known route to target, as a list of steps (empty if there is none). Move along it one step at a time.',
            example: 'const route = findPath(myData, target, false, true);\nif (route.length > 0) return new Move(route[0]);',
            keys: 'go home walk route move path way travel stuck around' },
        { group: 'Getting around', name: 'walkingDistance', use: 'walkingDistance(myData, target, allowUnknown?)',
            about: 'Steps from your robot to target by the quickest known route (a diagonal step counts 1.41). Infinity if there is no route.',
            example: 'const steps = walkingDistance(myData, home);' },
        { group: 'Getting around', name: 'ticksToReach', use: 'ticksToReach(myData, target, allowUnknown?)',
            about: 'About how many ticks the walk to target takes at your current bulk. Handy for getting home before the game ends.',
            example: 'if (myData.gameTime < ticksToReach(myData, home, true) * 1.5 + 100) {\n    // time to head home\n}' },
        { group: 'Getting around', name: 'timeForTrip', use: 'timeForTrip(myData, target, extraBulk = 0)',
            about: 'About how many ticks a trip to target and then back home takes. Use it to only set off when there is time to get back before the game ends. Carrying more makes you slower: extraBulk adds the bulk of what you will pick up there (item.stats.bulk) to the way back.',
            example: 'const hasTime = (p, extraBulk = 0) => timeForTrip(myData, p, extraBulk) * 1.3 + 100 < myData.gameTime;\nif (best && hasTime(best.pos, best.item.stats.bulk)) { /* go */ }',
            keys: 'end of game time left round trip back home late bulk heavy slow' },
        { group: 'Getting around', name: 'distanceMap', use: 'distanceMap(myData, from, allowUnknown?)',
            about: 'Walking distances from one tile to every tile, as distances[x][y] (Infinity where unreachable). Faster than calling walkingDistance many times.',
            example: 'const fromHome = distanceMap(myData, home);\nconst stepsHomeFromHere = fromHome[me.pos.x][me.pos.y];' },
        { group: 'Getting around', name: 'nearestTile', use: 'nearestTile(myData, test, allowUnknown?)',
            about: 'The closest tile, by walking distance, for which test(x, y) returns true, or null.',
            example: 'const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));' },
        { group: 'Getting around', name: 'canWalk', use: 'canWalk(myData, x, y)',
            about: 'True if your robot has scanned the tile and can walk on it.',
            example: 'if (canWalk(myData, x, y)) { /* ... */ }' },
        // Exploring
        { group: 'Exploring', name: 'isFrontier', use: 'isFrontier(myData, x, y)',
            about: 'True for a walkable tile next to one you have never scanned: a place to explore from.',
            example: 'const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));\nif (edge) return new Move(findPath(myData, edge)[0]);' },
        { group: 'Exploring', name: 'isStale', use: 'isStale(myData, x, y, age = 1000)',
            about: 'True for a walkable tile you last scanned more than age ticks ago. New items keep appearing, so stale places are worth another look.',
            example: 'const old = nearestTile(myData, (x, y) => isStale(myData, x, y, 1500));' },
        { group: 'Exploring', name: 'patrolTarget', use: 'patrolTarget(myData, age = 1000)',
            about: 'Where to look next once everything is explored: the nearest stale tile, or the tile seen longest ago.',
            example: 'const patrol = patrolTarget(myData);\nif (patrol) return new Move(findPath(myData, patrol)[0]);' },
        // Items
        { group: 'Items', name: 'findItems', use: 'findItems(myData, { minWorth, minWorthPerBulk, raid, maxSteps, avoid, memory })',
            about: 'Every item you know of and could go and take, best first. Each entry is { pos, item, steps, value }, where value is worth per step. Skips your own nest, locked items and unreachable ones. raid: true includes unlocked items on other nests; avoid(x, y) skips tiles; memory: this.memory skips tiles where a Take just failed; minWorthPerBulk skips items worth less than that per point of bulk (heavy, cheap gear slows you down): 4 skips Scanners and Armor, 7 also Railguns, 11 keeps only treasure. A misspelled option is an error.',
            example: 'const items = findItems(myData, { minWorth: 20 });\nfor (const found of items) console.log(found.item.name, found.steps);\n// late in the game, only light, valuable items:\nconst late = bestItem(myData, { minWorthPerBulk: myData.gameTime < 2000 ? 10 : 0 });',
            keys: 'bulk heavy light value worth per bulk late' },
        { group: 'Items', name: 'bestItem', use: 'bestItem(myData, options?)',
            about: 'The first (best) entry from findItems, or null. Takes the same options.',
            example: 'const best = bestItem(myData);\nif (best) return new Move(findPath(myData, best.pos)[0]);' },
        { group: 'Items', name: 'canTake', use: 'canTake(myData, x, y, item)',
            about: 'True if the lock rules let you take item from the tile at x, y (items freshly banked on another nest, and a destroyed robot\'s nest, are locked).',
            example: 'const itemHere = myData.itemMap[here.x][here.y].find(i => canTake(myData, here.x, here.y, i));\nif (itemHere) return new Take(itemHere.name);' },
        { group: 'Items', name: 'lootItems', use: 'lootItems(myData)',
            about: 'The items you carry but haven\'t equipped: your loot, to bank at home.',
            example: 'const loot = lootItems(myData);\nif (atHome && loot.length > 0) return new Drop(loot[0].name);' },
        { group: 'Items', name: 'carriedWorth', use: 'carriedWorth(myData)',
            about: 'The total worth of your loot.',
            example: 'if (carriedWorth(myData) >= 60) { /* go home */ }' },
        { group: 'Items', name: 'nestOwner', use: 'nestOwner(myData, x, y)',
            about: 'The ID of the robot whose nest is at x, y (once you have scanned that robot), or -1.',
            example: 'const owner = nestOwner(myData, x, y);' },
        { group: 'Items', name: 'expiringItems', use: 'expiringItems(myData, withinTicks = 250, minWorth = 10)',
            about: 'Defend your nest: items on your nest whose lock runs out within withinTicks, most valuable first, as { item, index } (items locked until the game ends are left out). Picking one up and putting it down again restarts its 1,200-tick lock, so raiders can\'t take it. Use the index so you take that exact copy.',
            example: 'if (atHome && me.items.length < me.stats.maxCarry) {\n    const e = expiringItems(myData)[0];\n    if (e) return new Take(e.item.name, e.index);\n}\n// next turn, the bank step drops it again',
            keys: 'defend nest raid raiders lock relock re-lock rebank protect pile' },
        { group: 'Items', name: 'nestUnlockIn', use: 'nestUnlockIn(myData, minWorth = 10)',
            about: 'Ticks until the first item on your nest unlocks and can be raided: 0 if one already has, Infinity if none would. You can only re-lock items while you are home, so a robot that guards its pile should be back before this runs out.',
            example: 'if (!atHome && nestUnlockIn(myData) < ticksToReach(myData, home) + 50) {\n    // head home to re-lock the pile\n}',
            keys: 'defend nest raid raiders lock unlock expire guard pile when' },
        // Other robots and fighting
        { group: 'Robots and fighting', name: 'otherRobots', use: 'otherRobots(myData, maxAge?)',
            about: 'The other robots you have seen and that are still alive, each with age: ticks since you saw it. maxAge keeps only recent sightings. A robot your last scan found is already a turn old (often 10-20 ticks), so use a maxAge of 30 or more for "seen in my latest scan".',
            example: 'for (const robot of otherRobots(myData, 50)) {\n    console.log(robot.name, robot.pos, robot.age);\n}' },
        { group: 'Robots and fighting', name: 'duel', use: 'duel(myData, otherRobot)',
            about: 'How a stand-up fight would go: { iWin, myHits, theirHits, myTicks, theirTicks }. iWin is true if you would destroy it first.',
            example: 'const fight = duel(myData, enemy);\nif (fight.iWin && canHit(myData, enemy.pos)) return new Attack(enemy.pos);',
            keys: 'fight kill destroy attack shoot win lose bounty enemy' },
        { group: 'Robots and fighting', name: 'canHit', use: 'canHit(myData, target)',
            about: 'True if a shot at target would get there as far as your map shows: no known wall, door or other robot in the way.',
            example: 'if (canHit(myData, enemy.pos)) return new Attack(enemy.pos);' },
        { group: 'Robots and fighting', name: 'hitDamage', use: 'hitDamage(myData, attacker, defender)',
            about: 'The damage one hit from attacker would do to defender after shields.',
            example: 'const damage = hitDamage(myData, me, enemy);' },
        { group: 'Robots and fighting', name: 'isOnOwnNest', use: 'isOnOwnNest(robot)',
            about: 'True if robot is standing on its own nest, where it repairs and where destroying it earns no bounty.',
            example: 'const targets = otherRobots(myData, 30).filter(r => !isOnOwnNest(r));' },
        { group: 'Robots and fighting', name: 'Memory', use: 'new Memory()',
            about: 'Remembers where you were shot from, where a Take failed, and raids on your nest. Create one in the constructor and call update(myData) at the start of run. Then: wasJustHit(myData, ticks = 30), recentShots(myData, forTicks = 1500), isDangerous(myData, x, y, radius = 4, forTicks = 1500), takeFailedAt(myData, x, y, forTicks = 300), wasRaided(myData, forTicks = 1500), recentRaids(myData, forTicks = 1500) as { time, items, worth }. A raid is noticed when your map of your nest is missing items you didn\'t take, so only once you stand on or scan your nest.',
            example: '// in the constructor:\nthis.memory = new Memory();\n// at the start of run:\nthis.memory.update(myData);\nif (this.memory.wasJustHit(myData)) { /* fight or run */ }\nconst safe = bestItem(myData, { avoid: (x, y) => this.memory.isDangerous(myData, x, y) });\nif (this.memory.wasRaided(myData)) { /* guard the pile: stay closer to home */ }',
            keys: 'shot danger remember raided raid stolen nest guard' },
        // Timing
        { group: 'Timing', name: 'ticksUntilNewItems', use: 'ticksUntilNewItems(myData)',
            about: 'Ticks until the next set of new items appears (one in each quarter), or -1 if no more will.',
            example: 'const soon = ticksUntilNewItems(myData);\nif (soon >= 0 && soon < 100) { /* new items any moment: time to patrol */ }' },
        { group: 'Timing', name: 'ticksUntilHubPrize', use: 'ticksUntilHubPrize(myData)',
            about: 'Ticks until the next prize appears in the middle of the hub, or -1 if there are no more.',
            example: 'const hub = hubCenter(myData);\nconst due = ticksUntilHubPrize(myData);   // -1 once there are no more\nif (hub && due >= 0 && due < ticksToReach(myData, hub, true) + 50) {\n    // head for the hub\n}' },
        { group: 'Timing', name: 'hubCenter', use: 'hubCenter(myData)',
            about: 'The middle tile of the hub room, where hub prizes appear, or null if the map has no hub.',
            example: 'const hub = hubCenter(myData);\nconst due = ticksUntilHubPrize(myData);\nif (hub && due >= 0 && due < ticksToReach(myData, hub, true) + 80) {\n    // be on the hub when the prize appears\n    if (here.isEqualTo(hub)) return new Scan();\n    return new Move(findPath(myData, hub)[0]);\n}',
            keys: 'prize hub race centre center' },
        { group: 'Timing', name: 'myData.rules', use: 'myData.rules',
            about: 'The game\'s rules and schedule: duration, freshBankLock, respawnDelay, respawnProtection, bountyShare, maxShieldBlock, nestRepairInterval, newItemTimes, hub and hubPrizeTimes. Times are gameTime values, which count down.',
            example: 'const lock = myData.rules.freshBankLock;' },
        // Actions
        { group: 'Actions', name: 'Move', use: 'new Move(target)', about: 'One step toward target, in a straight line. Use findPath to get around walls.', example: 'return new Move(findPath(myData, target)[0]);' },
        { group: 'Actions', name: 'Scan', use: 'new Scan()', about: 'Updates your map within scan range. Your map only changes when you scan.', example: 'return new Scan();' },
        { group: 'Actions', name: 'Take', use: 'new Take(itemName, index?)', about: 'Picks up the named item from your tile.', example: 'return new Take(item.name);' },
        { group: 'Actions', name: 'Drop', use: 'new Drop(itemName, index?)', about: 'Puts the named item down on your tile. On your nest, it counts toward your score.', example: 'return new Drop(loot[0].name);' },
        { group: 'Actions', name: 'Equip', use: 'new Equip(itemName, index?)', about: 'Equips the named item (up to 4 equipped).', example: 'return new Equip(\'Armor\');' },
        { group: 'Actions', name: 'Unequip', use: 'new Unequip(itemName, index?)', about: 'Unequips the named item.', example: 'return new Unequip(\'Scanner\');' },
        { group: 'Actions', name: 'Attack', use: 'new Attack(target)', about: 'Fires all equipped weapons along a straight line toward target. The shot lands when the action finishes.', example: 'return new Attack(enemy.pos);' },
        { group: 'Actions', name: 'Say', use: 'new Say(message)', about: 'Writes a message in your robot\'s log. Takes no time.', example: 'return new Say(\'Heading home\');' },
        // Positions
        { group: 'Positions', name: 'Vector', use: 'new Vector(x, y)',
            about: 'A position. Positions in myData are plain {x, y} objects; wrap one in new Vector(p.x, p.y) to use isEqualTo, getDistanceTo (straight-line distance), add or subtract. Helpers and actions accept either.',
            example: 'const spot = new Vector(me.pos.x, me.pos.y);   // like `here` above\nif (spot.isEqualTo(home)) { /* at home */ }\nconst d = spot.getDistanceTo(target);',
            keys: 'position pos x y distance equal coordinates' },
        // Debugging
        { group: 'Debugging', name: 'Why is my robot stuck?', use: 'me.lastAction, console.log',
            about: 'If your robot repeats itself or stands still, check how its last action went: lastAction.reason says why it failed (blocked by a wall or robot, locked item, ...). The log under each robot shows the same; Download logs saves it all, with the notes your robot passed to this.show as Plan: lines. console.log prints to the browser console (F12).',
            example: 'const last = me.lastAction;\nif (last && last.status === \'failed\') console.log(myData.gameTime, last.command, last.reason);',
            keys: 'stuck debug error bug fail failed loop why not working log' },
        { group: 'Debugging', name: 'show', use: 'this.show(target, note)',
            about: 'Shows your plan in the arena (with Show plans ticked): the route to target as a dotted line and note above your robot. It stays until you call show again; this.show(null) clears it. It doesn\'t change how the game plays. Download logs lists each new note as a Plan: line, so you can read the plans back after the game.',
            example: 'this.show(best.pos, best.item.name);\nreturn new Move(findPath(myData, best.pos)[0]);',
            keys: 'show plan draw route target note display see thinking debug' },
        // myData
        { group: 'myData', name: 'me', use: 'myData.robots[myData.myID]', about: 'Your own robot: pos, nest, stats, items, lastAction (how your last action went) and lastHit (who last shot you).', example: 'const me = myData.robots[myData.myID];\nconst home = new Vector(me.nest.x, me.nest.y);' },
        { group: 'myData', name: 'gameTime', use: 'myData.gameTime', about: 'Ticks left in the game. It counts down to 0.', example: 'if (myData.gameTime < 500) { /* nearly over */ }' },
        { group: 'myData', name: 'itemMap', use: 'myData.itemMap[x][y]', about: 'The items you saw on each tile when you last scanned it.', example: 'const itemsHere = myData.itemMap[here.x][here.y];' },
        { group: 'myData', name: 'tileMap', use: 'myData.tileMap[x][y]', about: 'The tile at x, y (an index into myData.tiles), or -1 if you have never scanned it.', example: 'const tile = myData.tiles[myData.tileMap[x][y]];' },
        { group: 'myData', name: 'scanTime', use: 'myData.scanTime[x][y]', about: 'The gameTime when you last scanned x, y, or -1. Ticks since then: scanTime[x][y] - gameTime.', example: 'const ago = myData.scanTime[x][y] - myData.gameTime;' },
        { group: 'myData', name: 'lastAction', use: 'me.lastAction', about: '{ command, status, reason }: how your last action turned out. reason says why it failed.', example: 'if (me.lastAction && me.lastAction.status === \'failed\') console.log(me.lastAction.reason);' },
        { group: 'myData', name: 'lastHit', use: 'me.lastHit', about: '{ attackerID, from, direction, time, damage }: the last hit you took. from is null if the shooter was out of scan range.', example: 'if (me.lastHit && me.lastHit.from) return new Attack(me.lastHit.from);' },
    ];
    let panel = null;
    function el(tag, cls = '', text = '') {
        const e = document.createElement(tag);
        if (cls)
            e.className = cls;
        if (text)
            e.textContent = text;
        return e;
    }
    async function copy(text, button) {
        try {
            await navigator.clipboard.writeText(text);
        }
        catch (e) {
            const area = el('textarea');
            area.value = text;
            document.body.append(area);
            area.select();
            try {
                document.execCommand('copy');
            }
            catch (e2) { }
            area.remove();
        }
        button.textContent = 'Copied';
        setTimeout(() => button.textContent = 'Copy', 1200);
    }
    function build() {
        const root = el('aside', 'reference');
        root.setAttribute('aria-label', 'Helper reference');
        root.hidden = true;
        const head = el('div', 'reference-head');
        const title = el('h3', '', 'Helpers');
        const close = el('button', '', '×');
        close.setAttribute('aria-label', 'Close the helper reference');
        close.onclick = () => toggle(false);
        head.append(title, close);
        const search = el('input', 'reference-search');
        search.type = 'search';
        search.placeholder = 'Search, e.g. "item", "home", "fight"';
        search.setAttribute('aria-label', 'Search the helpers');
        const intro = el('p', 'hint', 'Built-in functions your robot can call. They cost no game time. Copy an example into your code. More in How to play → Helpers. In Python, the same helpers have snake_case names (findPath is find_path): see How to play → Python robots.');
        const names = el('pre', 'reference-example reference-names', 'In the examples:\nconst me = myData.robots[myData.myID];\nconst here = new Vector(me.pos.x, me.pos.y);\nconst home = new Vector(me.nest.x, me.nest.y);\nconst atHome = here.isEqualTo(home);');
        const list = el('div', 'reference-list');
        let group = '';
        for (const entry of Reference.ENTRIES) {
            if (entry.group != group) {
                group = entry.group;
                const h = el('h4', 'reference-group', group);
                h.dataset.group = group;
                list.append(h);
            }
            const item = el('div', 'reference-entry');
            item.dataset.group = entry.group;
            const text = `${entry.name} ${entry.use} ${entry.about} ${entry.group} ${entry.example} ${entry.keys || ''}`;
            // camelCase names split into words too, so "unlock" finds nestUnlockIn.
            item.dataset.search = `${text} ${text.replace(/([a-z])([A-Z])/g, '$1 $2')}`.toLowerCase();
            const use = el('code', 'reference-use', entry.use);
            const about = el('p', '', entry.about);
            const example = el('pre', 'reference-example', entry.example);
            const copyButton = el('button', 'reference-copy', 'Copy');
            copyButton.setAttribute('aria-label', `Copy the ${entry.name} example`);
            copyButton.onclick = () => copy(entry.example, copyButton);
            item.append(use, about, example, copyButton);
            list.append(item);
        }
        const none = el('p', 'reference-none', '');
        none.hidden = true;
        list.append(none);
        search.oninput = () => {
            // Each word must start a word in the entry ("ion" finds Ion Gun, not "position").
            const words = search.value.toLowerCase().split(/\s+/).filter(w => w)
                .map(w => new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
            const shownGroups = new Set();
            list.querySelectorAll('.reference-entry').forEach(item => {
                const show = words.every(w => w.test(item.dataset.search));
                item.hidden = !show;
                if (show)
                    shownGroups.add(item.dataset.group);
            });
            list.querySelectorAll('.reference-group').forEach(h => h.hidden = !shownGroups.has(h.dataset.group));
            none.hidden = shownGroups.size > 0;
            none.textContent = `Nothing matches "${search.value.trim()}". Try a shorter word, such as "item", "home", "path", "fight" or "time".`;
        };
        root.addEventListener('keydown', (e) => { if (e.key === 'Escape')
            toggle(false); });
        root.append(head, search, intro, names, list);
        return root;
    }
    // Shows or hides the panel (toggles if `open` isn't given).
    function toggle(open) {
        if (!panel) {
            panel = build();
            document.body.append(panel);
        }
        const show = open ?? !!panel.hidden;
        panel.hidden = !show;
        document.body.classList.toggle('reference-open', show);
        const button = document.getElementById('workshop-reference');
        if (button)
            button.setAttribute('aria-expanded', String(show));
        if (show)
            panel.querySelector('.reference-search').focus();
    }
    Reference.toggle = toggle;
})(Reference || (Reference = {}));
