# Lesson 3: Patroller
#
# @name Patroller
# @description Tutorial lesson 3. A collector that keeps patrolling for the new items that appear all game.
# @designer Advolition tutorial
# @version 1.0
#
# WHAT THIS LESSON TEACHES
# Your map is a memory: it only changes when you scan. New items keep
# appearing all game (a set of four every 2,000 ticks, worth more later on),
# but a robot that has finished exploring never sees them unless it goes
# back to look. Once lesson 2's robot has explored everything, it just
# waits at home, so it misses most of the game.
#
# The fix is to patrol: walk to the places we saw longest ago.
# patrol_target(my) picks the nearest tile we haven't seen for 1,000 ticks
# or more, so the robot keeps checking where new items may be.
#
# Two smaller lessons:
#   - find_path can route around other robots (avoid_robots=True), so a
#     robot parked on its nest doesn't block us. walk_to, at the bottom,
#     does this; you don't need to follow every line of it (lesson 4 swaps
#     it for the library's go_to, which does the same).
#   - Robots take turns of different lengths; what matters is ticks, not turns.
#
# TRY THIS
# - Compare lessons 2 and 3 in the same battle: with this lesson loaded,
#   pick "2. Collector" from the Tutorial lessons menu too (it goes into the
#   next empty slot), then press Start battle. The patroller usually wins
#   by a lot, from the late items alone.
# - Try patrol_target(my, 500) or patrol_target(my, 2000).
#
# NEXT: lesson 4 makes sure the robot is home when the game ends.

from advolition import *

turns = 0
bumped_at = None   # when we last walked into something (None: never)


def run(my):
    global turns
    turns = turns + 1
    robot = me(my)
    here_x, here_y = here(my)     # where we are now
    loot = loot_items(my)
    room = len(robot['items']) < robot['stats']['maxCarry']

    # 1. Equip the starting gear.
    for name in ['Scanner', 'Armor', 'Blaster']:
        item = item_named(my, name)
        if item is not None and not item['isEquipped']:
            return Equip(name)

    # 2. Bank.
    if at_home(my) and len(loot) > 0:
        return Drop(loot[0])

    # 3. Pick up a valuable item here.
    if not at_home(my) and room:
        for item in items_here(my):
            if item['stats']['worth'] > 0 and can_take(my, here_x, here_y, item):
                return Take(item)

    # 4. Scan every few turns.
    if turns % 4 == 1:
        return Scan()

    # 5. Go home with enough loot.
    if carried_worth(my) >= 60 or not room:
        return walk_to(my, home(my), 'home')

    # 6. The best item we know of.
    best = best_item(my)
    if best is not None:
        return walk_to(my, best['pos'], best['item']['name'])

    # 7. Explore. Standing on the edge? Scan to see past it.
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    if edge is not None and edge == here(my):
        return Scan()
    if edge is not None:
        return walk_to(my, edge, 'explore')

    # 8. NEW: patrol. Everything's explored, so revisit stale places.
    patrol = patrol_target(my)
    if patrol is not None:
        return walk_to(my, patrol, 'patrol')
    return Scan()


# NEW: walk around other robots if we can (unless that's a long way round:
# they'll probably move, and we haven't just bumped into one), otherwise
# straight through, otherwise through tiles we haven't scanned yet.
# (The library's go_to(my, target, note) does exactly this; from lesson 4
# on, we use it.)
def walk_to(my, target, note):
    """One step toward target, around other robots when that isn't much
    longer, or when we just bumped into one."""
    global bumped_at
    show(target, note)
    last = me(my).get('lastAction')
    if last is not None and last['command'] == 'move' and last['status'] == 'failed':
        bumped_at = my['gameTime']
    just_bumped = bumped_at is not None and bumped_at - my['gameTime'] < 100
    around = find_path(my, target, avoid_robots=True)   # around other robots
    direct = find_path(my, target)
    if len(around) > 0 and (len(direct) == 0 or just_bumped or len(around) <= len(direct) + 6):
        route = around
    else:
        route = direct
    if len(route) == 0:
        route = find_path(my, target, allow_unknown=True)   # through tiles we haven't seen
    if len(route) > 0:
        return Move(route[0])
    return Scan()
