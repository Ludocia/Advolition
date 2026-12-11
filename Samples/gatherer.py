# Gatherer: a sample robot for Advolition.
#
# @name Gatherer
# @description Explores the dungeon, collects items and banks them on its nest,
#   fights back when shot, and always makes it home before time runs out.
# @designer Advolition samples
# @version 2.0
# @colour red
# @traits Collector, Banker, Explorer, Retaliator
#
# What it does, in order of priority each turn:
#   1. Equips its gear (Scanner, Armor, Blaster).
#   2. Fights back: if it was shot recently, it fires at the attacker.
#   3. Heads home before time runs out, and stays there.
#   4. Banks loot: on its nest, it drops everything except its gear, because
#      items on your nest count toward your score even if you're destroyed later.
#   5. Picks up any item on its tile.
#   6. Goes home when it's carrying enough loot.
#   7. Walks to the nearest item it knows about. That includes items lying
#      on other robots' nests, once their lock has run out: taking those is
#      a raid. It skips items that are still locked (lockedUntil) and tiles
#      another robot is standing on.
#   8. Explores toward the nearest unscanned area.
#   9. With nothing left to find, patrols: new items keep appearing, so it
#      goes to look at the nearest place it hasn't seen for a while.
# It scans every few steps so its map stays fresh.
#
# Copy this file and change it to make your own robot. Load it into a slot in
# the workshop, where you can also save it as a card to share.

import math
import random
from advolition import *

GEAR = ['Scanner', 'Armor', 'Blaster']   # equip these, never bank them
loot_to_carry = 2           # go home after picking up this many items
steps_between_scans = 3
steps_since_scan = 99       # scan on the first turn
gone = set()                # (x, y) tiles whose items we already took or found missing
unreachable = set()         # (x, y) targets with no known route
view = {}                   # this turn's map as plain Python lists (quicker to read)


def run(my):
    global steps_since_scan
    view['tiles'] = to_py(my['tileMap'])
    view['robots'] = to_py(my['robotMap'])
    view['scanned'] = to_py(my['scanTime'])
    view['items'] = to_py(my['itemMap'])
    view['names'] = [tile['name'] for tile in to_py(my['tiles'])]
    view['walkable'] = set(to_py(me(my)['stats']['permissiveTerrain']))
    view['width'], view['height'] = my['mapSize']['x'], my['mapSize']['y']

    robot = me(my)
    start = here(my)
    x0, y0 = start
    nest = home(my)
    at_nest = at_home(my)

    # Learn from the last action. If a Take failed, the item is gone, so
    # forget it (our map only updates when we scan).
    last = robot['lastAction']
    if last is not None and last['command'] == 'take' and last['status'] == 'failed':
        gone.add((x0, y0))

    # If another robot blocked our last step, step aside to a random free
    # tile so we don't keep bumping into each other.
    if last is not None and last['command'] == 'move' and last['status'] == 'failed' and 'Wall' not in last['reason']:
        side = free_neighbour(my, start)
        if side is not None:
            return Move(side)

    # 1. Equip any gear we're carrying but haven't equipped.
    for name in GEAR:
        item = item_named(my, name)
        if item is not None and not item['isEquipped']:
            return Equip(name)

    # 2. Fight back for 40 turns after being hit (gameTime counts down).
    armed = any(a > 0 for a in robot['stats']['attack'])
    hit = robot['lastHit']
    if armed and hit is not None and hit['time'] - my['gameTime'] < 40:
        attacker = my['robots'][hit['attackerID']]
        seen_since_hit = attacker is not None and attacker['isAlive'] and attacker['lastScan'] <= hit['time']
        # hit's from is None when the attacker fired from beyond our scan range.
        target = attacker['pos'] if seen_since_hit else hit['from']
        if target is not None:
            return Attack(Pos(target['x'], target['y']))

    # Keep the map fresh.
    if steps_since_scan >= steps_between_scans:
        steps_since_scan = 0
        gone.clear()            # a new scan shows what's really there
        unreachable.clear()
        return Scan()

    # 3. Head home with time to spare, then wait there.
    loot = loot_items_of(robot)
    route_home = find_path(my, nest)
    turns_home = (len(route_home) + 2) * (robot['stats']['bulk'] + 1) * 1.5
    if my['gameTime'] < turns_home + 150:
        if at_nest:
            return Drop(loot[0]['name']) if len(loot) > 0 else Scan()
        return step(route_home, nest)

    # 4. Bank loot on the nest.
    if at_nest and len(loot) > 0:
        return Drop(loot[0]['name'])

    # 5. Pick up items on this tile (but not ones we banked on our nest).
    items_here_now = [i for i in view['items'][x0][y0] if takeable(my, i)]
    if not at_nest and (x0, y0) not in gone and len(items_here_now) > 0 and len(robot['items']) < robot['stats']['maxCarry']:
        return Take(items_here_now[0]['name'])

    # 6. Go home once we're carrying enough loot.
    if len(loot) >= loot_to_carry or len(robot['items']) >= robot['stats']['maxCarry']:
        return step(route_home, nest)

    # 7. Walk to the nearest known item.
    def has_item(x, y):
        return (any(takeable(my, i) for i in view['items'][x][y]) and not (x == nest.x and y == nest.y)
                and (x, y) not in gone and (view['robots'][x][y] < 0 or view['robots'][x][y] == my['myID']))
    item = closest(start, has_item)
    if item is not None:
        return walk_to(my, item)

    # 8. Explore: walk to the nearest known tile next to an unscanned one.
    frontier = closest(start, on_frontier)
    if frontier is not None:
        return walk_to(my, frontier)

    # 9. Patrol: the nearest place we last saw more than 1,000 ticks ago
    #    (gameTime counts down, so its scanTime is over 1,000 above it).
    stale = closest(start, lambda x, y: walkable(x, y) and view['scanned'][x][y] - my['gameTime'] > 1000)
    if stale is not None:
        return walk_to(my, stale)

    # Nothing left to find: go home and keep watch.
    if not at_nest:
        return step(route_home, nest)
    return Scan()


def free_neighbour(my, start):
    """A random neighbouring tile we can walk on, with no robot seen on it."""
    options = []
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            x, y = start.x + dx, start.y + dy
            if (dx == 0 and dy == 0) or x < 0 or y < 0 or x >= view['width'] or y >= view['height']:
                continue
            if not walkable(x, y) or view['robots'][x][y] >= 0:
                continue
            options.append(Pos(x, y))
    return options[int(random.random() * len(options))] if options else None


def loot_items_of(robot):
    """Everything but our gear. The first item of each gear type counts as
    gear; extras are loot."""
    items = list(robot['items'])
    first = {}
    for n, item in enumerate(items):
        first.setdefault(item['name'], n)
    return [item for n, item in enumerate(items) if not (item['name'] in GEAR and first[item['name']] == n)]


def walk_to(my, target):
    """Walk one step toward a target, marking it unreachable if there's no route."""
    # Show plans: draw the route, noted with what's there.
    x, y = target
    nest = home(my)
    pile = view['items'][x][y] if 0 <= x < view['width'] and 0 <= y < view['height'] else None
    show(target, 'home' if (x == nest.x and y == nest.y) else (pile[0]['name'] if pile else ''))
    route = find_path(my, target, False, True)       # around other robots if we can
    if len(route) == 0:
        route = find_path(my, target)
    if len(route) == 0:
        route = find_path(my, target, True)          # try through unscanned tiles
    if len(route) == 0:
        unreachable.add((x, y))
        return Scan()
    return step(route, target)


def step(route, target):
    global steps_since_scan
    steps_since_scan += 1
    if len(route) == 0:
        return Move(target)       # no known route: head straight for it
    return Move(route[0])


def closest(start, test):
    """The closest tile (in a straight line) that passes a test."""
    best, best_distance = None, INFINITY
    for x in range(view['width']):
        for y in range(view['height']):
            if (x, y) in unreachable or not test(x, y):
                continue
            distance = math.sqrt((start.x - x) ** 2 + (start.y - y) ** 2)
            if distance < best_distance:
                best, best_distance = Pos(x, y), distance
    return best


def takeable(my, item):
    """Whether we may take an item: not one just banked on another robot's
    nest (until gameTime falls to its lockedUntil, only that nest's owner can)."""
    return item.get('lockedUntil') is None or my['gameTime'] <= item['lockedUntil']


def walkable(x, y):
    """A tile we know we can walk on."""
    tile = view['tiles'][x][y]
    return tile >= 0 and view['names'][tile] in view['walkable']


def on_frontier(x, y):
    """A tile we can walk on that has an unscanned neighbour."""
    if not walkable(x, y):
        return False
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            nx, ny = x + dx, y + dy
            if 0 <= nx < view['width'] and 0 <= ny < view['height'] and view['tiles'][nx][ny] < 0:
                return True
    return False
