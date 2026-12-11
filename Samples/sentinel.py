# Sentinel: a sample robot that guards its nest.
#
# @name Sentinel
# @description Stays home, scans every turn and shoots the nearest robot it can see. Fires back at shooters it can't see.
# @designer Advolition samples
# @version 2.0
# @colour indigo
# @traits Guard, Retaliator, Blaster
#
# What it does:
#   1. Equips its Scanner, Blaster and Armor.
#   2. Scans from its nest.
#   3. Shoots the nearest robot that scan found, and keeps firing while its
#      shots hit. After a miss it scans again, so it never keeps firing at a
#      robot that has moved away.
#      (A tile seen in the latest scan has the same scan time as the
#      Sentinel's own tile.)
#   4. When shot by a robot it can't see, fires back along the direction
#      the shot came from (lastHit's direction), every turn while the hits
#      keep coming.
#   5. If it ever finds itself off its nest, walks back to it.

from advolition import *

firing_back = False   # whether our last shot was fired back at an unseen shooter


def run(my):
    global firing_back
    robot = me(my)
    for name in ['Scanner', 'Blaster', 'Armor']:
        item = item_named(my, name)
        if item is not None and not item['isEquipped']:
            return Equip(name)

    # Back to the nest, if it isn't on it.
    if not at_home(my):
        route = find_path(my, home(my), True)
        if len(route) > 0:
            return Move(route[0])

    # After a miss, look again before shooting again (unless we're firing
    # back at a shooter we can't see, and it's still hitting us).
    last = robot['lastAction']
    hit = robot['lastHit']
    recently_hit = hit is not None and hit['time'] - my['gameTime'] < 30
    if last is not None and last['command'] == 'attack' and last['status'] == 'failed' and not (firing_back and recently_hit):
        return Scan()

    # The nearest robot seen in our latest scan.
    x0, y0 = here(my)
    scan_time = to_py(my['scanTime'])
    robot_map = to_py(my['robotMap'])
    latest_scan = scan_time[x0][y0]
    target, best = None, INFINITY
    for x in range(my['mapSize']['x']):
        for y in range(my['mapSize']['y']):
            robot_id = robot_map[x][y]
            if robot_id < 0 or robot_id == my['myID'] or scan_time[x][y] != latest_scan:
                continue
            d = abs(x - x0) + abs(y - y0)
            if d < best:
                best, target = d, Pos(x, y)
    if target is not None:
        firing_back = False
        return Attack(target)

    # Shot by a robot the scan didn't find? Fire back the way the shot came.
    if recently_hit:
        firing_back = True
        if hit['from'] is not None:
            return Attack(Pos(hit['from']['x'], hit['from']['y']))
        return Attack(Pos(x0 + 20 * hit['direction']['x'], y0 + 20 * hit['direction']['y']))
    firing_back = False
    return Scan()
