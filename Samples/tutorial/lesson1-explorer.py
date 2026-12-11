# Lesson 1: Explorer
#
# @name Explorer
# @description Tutorial lesson 1. Equips its gear, scans, and walks out to explore the dungeon.
# @designer Advolition tutorial
# @version 1.0
#
# WHAT THIS LESSON TEACHES
# A robot program is a function run(my). The game calls it every time your
# robot is ready for its next action, and passes it my: everything your
# robot knows. run returns one action, such as Scan() or Move(step).
# That's the whole game loop. Variables made outside run (like turns) keep
# their values from turn to turn.
#
# This robot:
#   1. equips its starting gear (a Scanner lets it see; without one it's blind),
#   2. scans to see what's around it,
#   3. walks to the nearest "frontier": the edge of what it has seen.
# Then it scans again, and so on, until it has seen the whole dungeon.
#
# TRY THIS
# - Battle it alone (load only this robot) and watch it uncover the map.
# - Change how often it scans (the % 3 in step 2). Scanning takes time,
#   but the map only updates when you scan. Watch the small map in the
#   robot's panel under the arena: it fills in faster or slower.
#   It explores the whole map either way, so "Map seen" in Test against
#   ends up the same; what changes is how fast it gets there.
# - Its score is tiny: it never brings anything home, so it only scores its
#   own worth when it ends the game on its nest (a destroyed robot restarts
#   there). Lesson 2 fixes that.
#
# NEXT: lesson 2 picks up the items it finds and brings them home.

from advolition import *

turns = 0   # how many turns we've had


def run(my):
    global turns          # we change turns below, so say it's the one outside run
    turns = turns + 1

    robot = me(my)        # your own robot: its pos, nest, items, stats...

    # 1. Equip the starting gear, one item per turn.
    for name in ['Scanner', 'Armor', 'Blaster']:
        item = item_named(my, name)          # the item with that name we carry, or None
        if item is not None and not item['isEquipped']:
            return Equip(name)

    # 2. Scan every third turn.
    if turns % 3 == 1:
        return Scan()

    # 3. Find the nearest frontier tile: one we can walk on, next to a tile
    #    we haven't seen yet. nearest_tile measures walking distance, and
    #    calls the little function (a lambda) for each tile to ask "this one?".
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))

    # Nothing left to explore, or already standing on the edge: look around.
    if edge is None or edge == here(my):
        return Scan()

    # find_path gives the route as a list of steps. Take the first one.
    route = find_path(my, edge)
    if len(route) > 0:
        return Move(route[0])
    return Scan()
