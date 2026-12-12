# Pirate: a nest raider.
#
# @name Pirate
# @description Raids other robots' nests while their owners are away, then sails home with the loot. It won't stay to fight a nest's owner, and leaves locked nests alone.
# @designer Advolition samples
# @version 2.0
# @colour magenta
# @traits Raider, Collector, Banker
#
# What it does:
#   1. Equips its starting gear and scans every few turns.
#   2. Finds other robots' nests (Nest tiles that aren't its own) and the
#      loot on them, and raids a nest whose owner isn't standing on it.
#   3. If a nest is locked (its owner is destroyed), leaves it for a while.
#      Items just banked on a nest are locked for a while too (their
#      lockedUntil says until when), so it only goes for loot it can take.
#   4. Between raids it collects loot from the floor, and it banks
#      everything at home.

import math
from advolition import *

# Shared with the helpers at the bottom of this file (look, closest,
# head_to and the rest), which run uses.
skip = set()          # (x, y) of tiles we gave up on
danger = None         # where we were recently shot from, and until when
last_hit_time = None
view = {}             # this turn's map as plain Python lists (see look)

turns = 0
locked = {}   # nest (x, y) -> gameTime when we may try it again


def takeable(my, item, ticks):
    """Whether an item on another robot's nest will be unlocked by the time we
    could take it, ticks from now. (An item just put down on a nest has a
    lockedUntil: until gameTime falls to it, only the nest's owner can take it.)"""
    return item.get('lockedUntil') is None or my['gameTime'] - ticks <= item['lockedUntil']


def run(my):
    global turns
    look(my)
    robot = me(my)
    start = here(my)
    x0, y0 = start
    nest = home(my)
    at_nest = at_home(my)
    turns += 1
    last = robot['lastAction']
    if last is not None and last['command'] == 'take' and last['status'] == 'failed':
        skip.add((x0, y0))
    # Blocked by another robot? Step aside instead of bumping into it again.
    if (last is not None and last['command'] == 'move' and last['status'] == 'failed'
            and last['reason'].startswith('blocked by') and 'Wall' not in last['reason']):
        side = step_aside(my, start, turns)
        if side is not None:
            return Move(side)

    for name in ['Scanner', 'Armor', 'Blaster']:
        item = item_named(my, name)
        if item is not None and not item['isEquipped']:
            return Equip(name)
    if last is not None and last['command'] == 'take' and last['status'] == 'failed' and 'locked' in last['reason']:
        locked[(x0, y0)] = my['gameTime'] - 500
    for key in list(skip):
        if key in locked and my['gameTime'] < locked[key]:
            skip.discard(key)

    hit = note_danger(my, 1000)
    hurt = robot['stats']['armor'] < 30
    if hit and robot['lastHit']['from'] is not None and not hurt:
        source = robot['lastHit']['from']
        return Attack(Pos(source['x'], source['y']))

    loot = [i for i in robot['items'] if not i['isEquipped']]
    if at_nest and len(loot) > 0:
        return Drop(loot[0]['name'])
    if home_time(my):
        return Scan() if at_nest else head_to(my, nest)

    here_valuable = [i for i in view['items'][x0][y0] if i['stats']['worth'] > 0 and takeable(my, i, 0)]
    best = max(here_valuable, key=lambda i: i['stats']['worth']) if here_valuable else None
    if not at_nest and best is not None and (x0, y0) not in skip and len(robot['items']) < robot['stats']['maxCarry']:
        return Take(best['name'])

    if turns % 4 == 1:
        return Scan()
    if hurt or len(loot) >= 3 or len(robot['items']) >= robot['stats']['maxCarry']:
        return head_to(my, nest)

    # A nest to raid: another robot's nest with loot on it and nobody
    # seen standing on it in our latest look.
    def is_nest(x, y):
        tile = view['tiles'][x][y]
        return tile >= 0 and view['names'][tile] == 'Nest' and not (x == nest.x and y == nest.y)

    slowness = robot['stats']['bulk'] + 1
    raid = closest(my, start, lambda x, y: is_nest(x, y) and view['robots'][x][y] < 0 and any(
        i['stats']['worth'] > 0 and takeable(my, i, straight_distance(start, (x, y)) * slowness)
        for i in view['items'][x][y]))
    if raid is not None:
        return head_to(my, raid)

    item = closest(my, start, lambda x, y: not (x == nest.x and y == nest.y)
                   and any(i['stats']['worth'] > 0 for i in view['items'][x][y]))
    if item is not None:
        return head_to(my, item)
    frontier = closest(my, start, on_frontier)
    if frontier is not None:
        return head_to(my, frontier)
    return Scan() if at_nest else head_to(my, nest)


# ----- Helpers (the same in every sample robot) -----


def look(my):
    """Copy this turn's map into plain Python lists, which are much quicker
    to read tile by tile than the game's own data."""
    view['tiles'] = to_py(my['tileMap'])
    view['robots'] = to_py(my['robotMap'])
    view['scanned'] = to_py(my['scanTime'])
    view['items'] = to_py(my['itemMap'])
    view['names'] = [tile['name'] for tile in to_py(my['tiles'])]
    view['walkable'] = set(to_py(me(my)['stats']['permissiveTerrain']))
    view['width'] = my['mapSize']['x']
    view['height'] = my['mapSize']['y']


def straight_distance(a, b):
    # The library's distance(a, b) gives the same number; this one is written
    # out so it rounds exactly like the JavaScript version of this robot.
    ax, ay = a
    bx, by = b
    return math.sqrt((ax - bx) ** 2 + (ay - by) ** 2)


def walkable(x, y):
    tile = view['tiles'][x][y]
    return tile >= 0 and view['names'][tile] in view['walkable']


def closest(my, start, test):
    """The closest tile, in a straight line, that passes a test. Skips tiles
    we gave up on and tiles near where we were recently shot from."""
    best, best_distance = None, INFINITY
    for x in range(view['width']):
        for y in range(view['height']):
            if (x, y) in skip or risky(my, x, y) or not test(x, y):
                continue
            how_far = straight_distance(start, (x, y))
            if how_far < best_distance:
                best, best_distance = Pos(x, y), how_far
    return best


def step_aside(my, start, turns):
    """A free tile next to us (tried in a turning order, so we don't keep
    picking the same one), for getting out of another robot's way."""
    steps = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    for k in range(8):
        dx, dy = steps[(k + turns) % 8]
        x, y = start.x + dx, start.y + dy
        if x < 0 or y < 0 or x >= view['width'] or y >= view['height']:
            continue
        if not walkable(x, y) or view['robots'][x][y] >= 0:
            continue
        return Pos(x, y)
    return None


def on_frontier(x, y):
    """A tile we can walk on with an unscanned tile next to it."""
    if not walkable(x, y):
        return False
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            nx, ny = x + dx, y + dy
            if 0 <= nx < view['width'] and 0 <= ny < view['height'] and view['tiles'][nx][ny] < 0:
                return True
    return False


def head_to(my, target):
    """One step toward a target, giving up on targets with no route."""
    # Show plans: draw the route, noted with what's there.
    x, y = target
    nest = home(my)
    pile = None
    if x == int(x) and y == int(y) and 0 <= x < view['width'] and 0 <= y < view['height']:
        pile = view['items'][int(x)][int(y)]
    show(target, 'home' if (x == nest.x and y == nest.y) else (pile[0]['name'] if pile else ''))
    route = find_path(my, target, False, True)       # around other robots if we can
    if len(route) == 0:
        route = find_path(my, target)
    if len(route) == 0:
        route = find_path(my, target, True)          # try through unscanned tiles
    if len(route) == 0:
        skip.add((x, y))
        return Scan()
    return Move(route[0])


def note_danger(my, keep_away):
    """After being hit, remember roughly where the shot came from (lastHit's
    from is None when the shooter was beyond scan range; its direction still
    says which way). Returns True if we were hit in the last 30 ticks."""
    global danger, last_hit_time
    hit = me(my)['lastHit']
    recent = hit is not None and hit['time'] - my['gameTime'] < 30
    if recent and hit['time'] != last_hit_time:
        last_hit_time = hit['time']
        x, y = here(my)
        if hit['from'] is not None:
            source = Pos(hit['from']['x'], hit['from']['y'])
        else:
            source = Pos(x + 4 * hit['direction']['x'], y + 4 * hit['direction']['y'])
        danger = {'pos': source, 'until': my['gameTime'] - keep_away}   # gameTime counts down
    if danger is not None and my['gameTime'] < danger['until']:
        danger = None
    return recent


def risky(my, x, y):
    return danger is not None and straight_distance(danger['pos'], (x, y)) < 5


def home_time(my):
    """Time to head home: the walk home (with a margin) is about to take all
    the time that's left."""
    route = find_path(my, home(my))
    return my['gameTime'] < (len(route) + 2) * (me(my)['stats']['bulk'] + 1) * 1.5 + 150
