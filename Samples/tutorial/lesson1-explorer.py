# Lesson 1: Explorer
#
# @name Explorer
# @description Tutorial lesson 1. Equips its gear, scans, explores the dungeon on its own, and goes home at the end.
# @designer Advolition tutorial
# @version 1.1
#
# WHAT THIS LESSON TEACHES
# Lesson 0 walked to places you chose. This robot finds its own places: it
# walks to the nearest "frontier", the edge of what it has seen so far.
# Two new things:
#   - None: a helper that finds nothing returns None, so check with
#     "if edge is None" before using what it found.
#   - lambda: a small function written in one line. nearest_tile calls it
#     for each tile to ask "is this one a frontier?".
#
# This robot:
#   1. equips its starting gear (a Scanner lets it see; without one it's blind),
#   2. scans every third turn to see what's around it,
#   3. goes home when the game is nearly over (as in lesson 0),
#   4. otherwise walks to the nearest frontier, until it has seen all it can reach.
#
# TRY THIS (after each change: Apply changes, then Test against Gatherer)
# - Change how often it scans (the % 3 in step 2) to % 6. Scanning takes
#   time, but the map only updates when you scan. Watch the small map in the
#   robot's panel under the arena fill in faster or slower; Test against
#   shows "Map seen" and the score.
# - Delete step 3 (the three lines that go home) and test. What happens to
#   the score, and to "Away from home at the end"? Then put it back.
# - Its score is small: it never brings anything home, so it only scores its
#   own worth when it ends the game on its nest. Lesson 2 fixes that.
#
# NEXT: lesson 2 picks up the items it finds and brings them home.

from advolition import *

turns = 0   # how many turns we've had


def run(my):
    global turns          # we change turns below, so say it's the one outside run
    turns = turns + 1

    # 1. Equip the starting gear, one item per turn.
    for name in ['Scanner', 'Armor', 'Blaster']:
        item = item_named(my, name)          # the item with that name we carry, or None
        if item is not None and not item['isEquipped']:
            return Equip(name)

    # 2. Scan every third turn.
    if turns % 3 == 1:
        return Scan()

    # 3. Near the end of the game, go home (as in lesson 0).
    if my['gameTime'] < 1500:
        return walk_to(my, home(my))

    # 4. NEW: find the nearest frontier tile: one we can walk on, next to a
    #    tile we haven't seen yet. nearest_tile measures walking distance,
    #    and calls the little function (a lambda) for each tile to ask "this one?".
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))

    # Nothing left to explore (None), or already standing on the edge: look around.
    if edge is None or edge == here(my):
        return Scan()
    return walk_to(my, edge)


def walk_to(my, target):
    """One step toward target (find_path gives the route as a list of steps)."""
    route = find_path(my, target, True)
    if len(route) == 0:
        return Scan()
    return Move(route[0])
