# Bounty Hunter: a fighter.
#
# @name Bounty Hunter
# @description Arms up with the best guns it finds, then hunts robots that are carrying loot, since destroying them pays a bounty. Picks up what they drop, and limps home to repair when hurt.
# @designer Advolition samples
# @version 2.0
# @colour lime
# @traits Hunter, Retaliator, Collector, Railgun
#
# What it does:
#   1. Keeps Scanner and Armor equipped, plus the two strongest guns it has
#      (Railgun, then Blaster, then Ion Gun).
#   2. Looks for guns first. Then hunts the nearest robot its latest scan
#      found that carries loot, isn't spawn-protected and isn't on or next
#      to its own nest (destroying a robot on its nest pays no bounty):
#      closes in, and fires while it's within 4 tiles.
#   3. Collects loot that drops, banks it, and repairs at home when its
#      armor runs low.
#   4. Fights back when shot: fires at the shooter if it can see it, and
#      otherwise closes in the way the shot came from (lastHit's direction)
#      until a scan finds it.

import math
from advolition import *

# Shared with the helpers at the bottom of this file (look, closest,
# head_to and the rest), which run uses.
skip = set()          # (x, y) of tiles we gave up on
danger = None         # where we were recently shot from, and until when
last_hit_time = None
view = {}             # this turn's map as plain Python lists (see look)

turns = 0
gun_rank = {'Railgun': 3, 'Blaster': 2, 'Ion Gun': 1}


def shooter_position(my):
    """Where the last shooter is, if we know: where it fired from (given when
    it was within scan range), or where our latest scan saw it. Otherwise None."""
    hit = me(my)['lastHit']
    if hit['from'] is not None:
        return Pos(hit['from']['x'], hit['from']['y'])
    them = my['robots'][hit['attackerID']]
    x0, y0 = here(my)
    if them is not None and them['isAlive'] and them['lastScan'] == view['scanned'][x0][y0]:
        return Pos(them['pos']['x'], them['pos']['y'])
    return None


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

    # Gear: Scanner, Armor and the two best guns, equipped in that order.
    guns = sorted([i for i in robot['items'] if i['name'] in gun_rank], key=lambda i: -gun_rank[i['name']])[:2]
    wanted = [item_named(my, 'Scanner'), item_named(my, 'Armor')] + guns
    for item in wanted:
        if item is not None and not item['isEquipped']:
            return Equip(item['name'])

    hit = note_danger(my, 600)
    hurt = robot['stats']['armor'] < 25
    # Hurt, but shot by a robot we can see that has even less armor? Keep
    # fighting rather than turn our back on it.
    shooter_seen = my['robots'][robot['lastHit']['attackerID']] if hit else None
    winning = (shooter_seen is not None and shooter_seen['lastScan'] == view['scanned'][x0][y0]
               and shooter_seen['stats']['armor'] < robot['stats']['armor'])
    if hit and (not hurt or winning):
        shooter = shooter_position(my)
        if shooter is not None:
            return Attack(shooter)
        direction = robot['lastHit']['direction']
        ahead = Pos(max(0, min(view['width'] - 1, x0 + 4 * direction['x'])),
                    max(0, min(view['height'] - 1, y0 + 4 * direction['y'])))
        return head_to(my, ahead)

    loot = [i for i in robot['items'] if not i['isEquipped']]
    if at_nest and len(loot) > 0:
        return Drop(loot[0]['name'])       # bank everything not equipped
    if home_time(my):
        return Scan() if at_nest else head_to(my, nest)
    if hurt:
        return Scan() if at_nest else head_to(my, nest)   # repair on the nest

    # Take guns and loot lying here.
    wanted_here = [i for i in view['items'][x0][y0] if i['stats']['worth'] > 0 or i['name'] in gun_rank]
    best = max(wanted_here, key=lambda i: i['stats']['worth']) if wanted_here else None
    if not at_nest and best is not None and (x0, y0) not in skip and len(robot['items']) < robot['stats']['maxCarry']:
        return Take(best['name'])

    if turns % 3 == 1:
        return Scan()

    # Prey: robots seen in the latest scan that carry loot and aren't protected.
    seen_now = view['scanned'][x0][y0]
    prey, prey_distance = None, INFINITY
    for x in range(view['width']):
        for y in range(view['height']):
            robot_id = view['robots'][x][y]
            if robot_id < 0 or robot_id == my['myID'] or view['scanned'][x][y] != seen_now:
                continue
            other = my['robots'][robot_id]
            if other is None:
                continue
            protected_until = other.get('protectedUntil')
            if protected_until is not None and my['gameTime'] > protected_until:
                continue
            carrying = sum(i['stats']['worth'] for i in other['items'])
            how_far = straight_distance(start, (x, y))
            # Destroying a robot on its own nest pays no bounty, so leave
            # alone any that is on its nest or right next to it.
            near_its_nest = max(abs(other['nest']['x'] - x), abs(other['nest']['y'] - y)) <= 2
            if carrying > 0 and not near_its_nest and how_far < prey_distance:
                prey, prey_distance = Pos(x, y), how_far
    if prey is not None and prey_distance <= 4:
        return Attack(prey)
    if prey is not None:
        return head_to(my, prey)

    if len(loot) >= 3:
        return head_to(my, nest)
    gun = None
    if len(guns) < 2:
        gun = closest(my, start, lambda x, y: not (x == nest.x and y == nest.y)
                      and any(i['name'] in gun_rank for i in view['items'][x][y]))
    item = gun or closest(my, start, lambda x, y: not (x == nest.x and y == nest.y)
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
