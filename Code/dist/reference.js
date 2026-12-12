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
    // The same entries for Python robots (use and example), by name. Entries
    // with no Python version here are shown with their name in snake_case.
    const PY = {
        findPath: { use: 'find_path(my, target, allow_unknown=False, avoid_robots=False)', example: "route = find_path(my, target, False, True)\nif route:\n    return Move(route[0])\n# or simply: return go_to(my, target)" },
        walkingDistance: { use: 'walking_distance(my, target, allow_unknown=False)', example: 'steps = walking_distance(my, home(my))' },
        ticksToReach: { use: 'ticks_to_reach(my, target, allow_unknown=False)', example: "if my['gameTime'] < ticks_to_reach(my, home(my), True) * 1.5 + 100:\n    return go_to(my, home(my), 'home')\n# or: if time_to_go_home(my): ..." },
        timeForTrip: { use: 'time_for_trip(my, target, extra_bulk=0)', example: "best = best_item(my)\nif best is not None and has_time(my, best['pos'], best['item']['stats']['bulk']):\n    return go_to(my, best['pos'], best['item']['name'])" },
        distanceMap: { use: 'distance_map(my, start, allow_unknown=False)', example: 'from_home = distance_map(my, home(my))\nx, y = here(my)\nsteps_home = from_home[x][y]' },
        nearestTile: { use: 'nearest_tile(my, test, allow_unknown=False)', example: 'edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))' },
        canWalk: { use: 'can_walk(my, x, y)', example: 'if can_walk(my, x, y):\n    ...' },
        isFrontier: { use: 'is_frontier(my, x, y)', example: "edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))\nif edge is not None:\n    return go_to(my, edge, 'explore')" },
        isStale: { use: 'is_stale(my, x, y, age=1000)', example: 'old = nearest_tile(my, lambda x, y: is_stale(my, x, y, 1500))' },
        patrolTarget: { use: 'patrol_target(my, age=1000)', example: "target = patrol_target(my)\nif target is not None:\n    return go_to(my, target, 'patrol')" },
        findItems: { use: 'find_items(my, min_worth=, min_worth_per_bulk=, raid=, max_steps=, avoid=, memory=)', example: "for found in find_items(my, min_worth=20):\n    print(found['item']['name'], found['steps'])\n# late in the game, only light, valuable items:\nlate = best_item(my, min_worth_per_bulk=10 if my['gameTime'] < 2000 else 0)" },
        bestItem: { use: 'best_item(my, ...same options as find_items)', example: "best = best_item(my, memory=memory)\nif best is not None:\n    return go_to(my, best['pos'], best['item']['name'])" },
        canTake: { use: 'can_take(my, x, y, item)', example: "x, y = here(my)\nfor item in items_here(my):\n    if can_take(my, x, y, item):\n        return Take(item)\n# or: return pick_up_here(my)" },
        lootItems: { use: 'loot_items(my)', example: 'loot = loot_items(my)\nif at_home(my) and loot:\n    return Drop(loot[0])\n# or: return bank(my)' },
        carriedWorth: { use: 'carried_worth(my)', example: "if carried_worth(my) >= 60:\n    return go_to(my, home(my), 'home')" },
        nestOwner: { use: 'nest_owner(my, x, y)', example: 'owner = nest_owner(my, x, y)' },
        expiringItems: { use: 'expiring_items(my, within_ticks=250, min_worth=10)', example: "# relock(my) does this for you:\nrobot = me(my)\nif at_home(my) and len(robot['items']) < robot['stats']['maxCarry']:\n    expiring = expiring_items(my)\n    if expiring:\n        return Take(expiring[0]['item'], expiring[0]['index'])" },
        nestUnlockIn: { use: 'nest_unlock_in(my, min_worth=10)', example: "if not at_home(my) and nest_unlock_in(my) < ticks_to_reach(my, home(my)) + 50:\n    return go_to(my, home(my), 're-lock')" },
        otherRobots: { use: 'other_robots(my, max_age=INFINITY)', example: 'for robot in other_robots(my, 50):\n    print(robot[\'name\'], robot[\'pos\'], robot[\'age\'])' },
        duel: { use: 'duel(my, other_robot)', example: 'enemy = nearest_robot(my)\nif enemy is not None and duel(my, enemy).i_win and can_hit(my, enemy[\'pos\']):\n    return Attack(enemy[\'pos\'])', about: 'How a stand-up fight would go: i_win, my_hits, their_hits, my_ticks, their_ticks. i_win is True if you would destroy it first.' },
        canHit: { use: 'can_hit(my, target)', example: 'if can_hit(my, enemy[\'pos\']):\n    return Attack(enemy[\'pos\'])' },
        hitDamage: { use: 'hit_damage(my, attacker, defender)', example: 'damage = hit_damage(my, me(my), enemy)' },
        isOnOwnNest: { use: 'is_on_own_nest(robot)', example: 'targets = [r for r in other_robots(my, 30) if not is_on_own_nest(r)]' },
        Memory: { use: 'Memory()', about: 'Remembers where you were shot from, where a Take failed, and raids on your nest. Make one outside run and call memory.update(my) first thing in run. Then: was_just_hit(my, ticks=30), recent_shots(my), is_dangerous(my, x, y, radius=4), take_failed_at(my, x, y), was_raided(my), recent_raids(my).',
            example: "memory = Memory()            # outside run\n\ndef run(my):\n    memory.update(my)       # first thing\n    if memory.was_just_hit(my):\n        return go_to(my, home(my), 'run home')\n    safe = best_item(my, avoid=lambda x, y: memory.is_dangerous(my, x, y))" },
        ticksUntilNewItems: { use: 'ticks_until_new_items(my)', example: 'soon = ticks_until_new_items(my)\nif 0 <= soon < 100:\n    ...  # new items any moment: time to patrol' },
        ticksUntilHubPrize: { use: 'ticks_until_hub_prize(my)', example: "hub = hub_center(my)\ndue = ticks_until_hub_prize(my)   # -1 once there are no more\nif hub is not None and 0 <= due < ticks_to_reach(my, hub, True) + 50:\n    return go_to(my, hub, 'prize')" },
        hubCenter: { use: 'hub_center(my)', example: "hub = hub_center(my)\nif hub is not None and here(my) == hub:\n    return Scan()" },
        'myData.rules': { use: "my['rules']", example: "lock = my['rules']['freshBankLock']" },
        Move: { use: 'Move(step)', example: 'return Move(find_path(my, target)[0])' },
        Scan: { use: 'Scan()', example: 'return Scan()' },
        Take: { use: 'Take(item, index=None)', example: 'return Take(item)          # or Take(item.name)' },
        Drop: { use: 'Drop(item, index=None)', example: 'return Drop(loot[0])' },
        Equip: { use: 'Equip(item, index=None)', example: "return Equip('Armor')" },
        Unequip: { use: 'Unequip(item, index=None)', example: "return Unequip('Scanner')" },
        Attack: { use: 'Attack(target)', example: 'return Attack(enemy[\'pos\'])' },
        Say: { use: 'Say(message)', example: "return Say('Heading home')" },
        Vector: { use: 'Pos(x, y)', about: 'A position. Positions from the game, Pos(3, 4) and (3, 4) all work as positions and compare equal on the same tile. x, y = here(my) unpacks one; Pos(3, 4) + (1, 0) is Pos(4, 4); p.neighbors() lists the 8 tiles around it; distance(a, b) is the straight-line distance.',
            example: "if here(my) == home(my):\n    ...   # or: if at_home(my):\nx, y = here(my)\nd = distance(here(my), target)" },
        'Why is my robot stuck?': { use: "me(my)['lastAction'], print", about: 'If your robot repeats itself or stands still, check how its last action went: lastAction.reason says why it failed (blocked by a wall or robot, locked item, ...). The log under each robot shows the same. print(...) writes a line in your robot\'s log (at most 3 a turn), shown as Prints: ...',
            example: "last = me(my).get('lastAction')\nif last is not None and last.status == 'failed':\n    print(my['gameTime'], last.command, last.reason)" },
        show: { use: 'show(target, note)', about: 'Shows your plan in the arena (with Show plans ticked): the route to target as a dotted line and note above your robot. go_to(my, target, note) does it for you. show(None) clears it.',
            example: 'show(best[\'pos\'], best[\'item\'][\'name\'])\nreturn Move(find_path(my, best[\'pos\'])[0])' },
        me: { use: 'me(my)', about: "Your own robot: pos, nest, stats, items, lastAction (how your last action went) and lastHit (who last shot you). Read fields like a dict, me(my)['items']; me(my).items is the same thing, if you prefer it.", example: "robot = me(my)\nhands_full = len(robot['items']) >= robot['stats']['maxCarry']" },
        gameTime: { use: "my['gameTime']", example: "if my['gameTime'] < 500:\n    ...   # nearly over" },
        itemMap: { use: "my['itemMap'][x][y]", example: 'things_here = items_here(my)   # the items on your tile' },
        tileMap: { use: "my['tileMap'][x][y]", example: "tile = my['tiles'][my['tileMap'][x][y]]\n# reading a lot of the map? grid = to_py(my['tileMap']) is quicker" },
        scanTime: { use: "my['scanTime'][x][y]", example: "ago = my['scanTime'][x][y] - my['gameTime']" },
        lastAction: { use: "me(my)['lastAction']", example: "last = me(my).get('lastAction')\nif last is not None and last.status == 'failed':\n    print(last.reason)" },
        lastHit: { use: "me(my)['lastHit']", example: "hit = me(my).get('lastHit')\nif hit is not None and hit.get('from') is not None:\n    return Attack(hit['from'])\n# or: return fire_back(my, memory)" },
    };
    // Python's one-line steps: each returns an action, or None when it doesn't
    // apply, so they chain with or.
    const PY_ONLY = [
        { group: 'Python steps', name: 'gear_up', use: "gear_up(my, names=('Scanner', 'Armor', 'Blaster'))", about: 'Equips the first of these items you carry but haven\'t equipped yet, or None.', example: 'action = gear_up(my) or bank(my) or pick_up_here(my)\nif action:\n    return action', keys: 'equip gear start' },
        { group: 'Python steps', name: 'bank', use: 'bank(my)', about: 'At home with loot: drops one item on your nest, so it counts for your score. Otherwise None.', example: 'action = bank(my)\nif action:\n    return action', keys: 'drop home nest score' },
        { group: 'Python steps', name: 'pick_up_here', use: 'pick_up_here(my, min_worth=1, memory=None, extra_check=None)', about: 'Away from home with room to carry: takes the first item on your tile worth at least min_worth that you may take. extra_check(item) adds your own test.', example: 'action = pick_up_here(my, memory=memory, extra_check=lambda item: has_time(my, here(my), item.stats.bulk))\nif action:\n    return action', keys: 'take pick item collect' },
        { group: 'Python steps', name: 'go_to', use: "go_to(my, target, note='')", about: 'One step toward target, around walls and other robots, showing the plan in the arena. Scans when there\'s no way (or target is None).', example: "return go_to(my, home(my), 'home')", keys: 'move walk path route home' },
        { group: 'Python steps', name: 'explore_target', use: 'explore_target(my, age=1000)', about: 'Where to explore next: the nearest edge of what you\'ve seen, or once everything is explored, the place seen longest ago.', example: "target = explore_target(my)\nif target is not None and has_time(my, target):\n    return go_to(my, target, 'explore')", keys: 'explore frontier patrol' },
        { group: 'Python steps', name: 'has_time', use: 'has_time(my, target, extra_bulk=0, margin=1.3, spare=100)', about: 'True if there\'s time to go to target (carrying extra_bulk back) and still get home before the end.', example: 'if has_time(my, best.pos, best.item.stats.bulk):\n    return go_to(my, best.pos)', keys: 'time end late trip' },
        { group: 'Python steps', name: 'time_to_go_home', use: 'time_to_go_home(my, margin=1.5, spare=100)', about: 'True when your robot is away and should head home now to be there when the game ends.', example: "if time_to_go_home(my):\n    return go_to(my, home(my), 'home')", keys: 'time end home late' },
        { group: 'Python steps', name: 'relock', use: 'relock(my, within_ticks=250, min_worth=15)', about: 'At home: picks up a banked item whose lock is about to run out; bank(my) puts it down next turn, which locks it again.', example: 'action = bank(my) or relock(my)\nif action:\n    return action', keys: 'defend nest raid lock relock re-lock' },
        { group: 'Python steps', name: 'fire_back', use: 'fire_back(my, memory)', about: 'Just shot, the shooter is in sight and you\'d win the fight: shoots back. Otherwise None.', example: 'action = fire_back(my, memory)\nif action:\n    return action', keys: 'fight shoot attack defend' },
        { group: 'Python steps', name: 'here / home / at_home', use: 'here(my), home(my), at_home(my)', about: 'The tile you\'re on and your nest, as Pos, and whether you\'re home. Also: nearest_robot(my), item_named(my, name), items_here(my), distance(a, b).', example: "if at_home(my):\n    ...\nx, y = here(my)", keys: 'position home nest where' },
        { group: 'Python steps', name: 'to_py', use: 'to_py(game_data)', about: 'A plain Python copy (dicts and lists) of any game data. Quicker when you read a lot of it, such as the whole map.', example: "grid = to_py(my['tileMap'])\nwalls = sum(1 for column in grid for tile in column if tile == 1)", keys: 'dict list fast map grid copy' },
    ];
    let panel = null;
    let python = false; // show the Python version of each entry
    try {
        python = localStorage.getItem('advolition.helpers-language') !== 'javascript';
    }
    catch (e) { }
    const snake = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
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
        const names = el('pre', 'reference-example reference-names', '');
        const list = el('div', 'reference-list');
        const languages = el('div', 'reference-languages');
        languages.setAttribute('role', 'group');
        languages.setAttribute('aria-label', 'Language of the examples');
        const jsButton = el('button', '', 'JavaScript'), pyButton = el('button', '', 'Python');
        languages.append(jsButton, pyButton);
        jsButton.onclick = () => setLanguage(false);
        pyButton.onclick = () => setLanguage(true);
        function setLanguage(py) {
            python = py;
            try {
                localStorage.setItem('advolition.helpers-language', py ? 'python' : 'javascript');
            }
            catch (e) { }
            jsButton.setAttribute('aria-pressed', String(!py));
            pyButton.setAttribute('aria-pressed', String(py));
            intro.textContent = py
                ? 'Built-in functions your Python robot can call (from advolition import *). They cost no game time. Copy an example into your code. More in How to play → Python robots.'
                : 'Built-in functions your robot can call. They cost no game time. Copy an example into your code. More in How to play → Helpers.';
            names.textContent = py
                ? 'In the examples, my is what run(my) gets, and\nmemory = Memory() is made outside run.'
                : 'In the examples:\nconst me = myData.robots[myData.myID];\nconst here = new Vector(me.pos.x, me.pos.y);\nconst home = new Vector(me.nest.x, me.nest.y);\nconst atHome = here.isEqualTo(home);';
            fill();
            search.dispatchEvent(new Event("input"));
        }
        root.setLanguage = setLanguage;
        function fill() {
            list.replaceChildren();
            let group = '';
            for (const original of python ? [...PY_ONLY, ...Reference.ENTRIES] : Reference.ENTRIES) {
                const py = python ? PY[original.name] : undefined;
                const entry = !python || original.group === 'Python steps' ? original
                    : { ...original, name: py ? original.name : snake(original.name), use: py ? py.use : snake(original.use).replace(/my_data/g, 'my'),
                        about: py && py.about ? py.about : original.about, example: py ? py.example : '' };
                if (entry.group != group) {
                    group = entry.group;
                    const h = el('h4', 'reference-group', group);
                    h.dataset.group = group;
                    list.append(h);
                }
                const item = el('div', 'reference-entry');
                item.dataset.group = entry.group;
                const text = `${entry.name} ${entry.use} ${entry.about} ${entry.group} ${entry.example} ${entry.keys || ''}`;
                // camelCase names split into words too, so "unlock" finds nestUnlockIn,
                // and the Python names are found in either language (best_item).
                item.dataset.search = `${text} ${text.replace(/([a-z])([A-Z])/g, '$1 $2')} ${snake(original.name)} ${snake(original.use)} ${PY[original.name] ? PY[original.name].use : ''}`.toLowerCase();
                const use = el('code', 'reference-use', entry.use);
                const about = el('p', '', entry.about);
                item.append(use, about);
                if (entry.example) {
                    const example = el('pre', 'reference-example', entry.example);
                    const copyButton = el('button', 'reference-copy', 'Copy');
                    copyButton.setAttribute('aria-label', `Copy the ${entry.name} example`);
                    copyButton.onclick = () => copy(entry.example, copyButton);
                    item.append(example, copyButton);
                }
                list.append(item);
            }
            list.append(none);
        }
        const none = el('p', 'reference-none', '');
        none.hidden = true;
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
        root.append(head, languages, search, intro, names, list);
        setLanguage(python);
        return root;
    }
    // Shows or hides the panel (toggles if `open` isn't given).
    // `language` switches the examples to Python or JavaScript when it opens
    // (the workshop passes the language of the robot being edited).
    function toggle(open, language) {
        if (!panel) {
            panel = build();
            document.body.append(panel);
        }
        const show = open ?? !!panel.hidden;
        if (show && language)
            panel.setLanguage(language === 'python');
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
