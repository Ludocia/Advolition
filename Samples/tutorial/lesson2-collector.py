# Lesson 2: Collector
#
# @name Collector
# @description Tutorial lesson 2. Explores, picks up the items it finds and banks them on its nest.
# @designer Advolition tutorial
# @version 1.0
#
# WHAT THIS LESSON TEACHES
# Your score is the worth of the items lying on your nest (plus your robot's
# own worth while it's at home). Items you carry don't count until you put
# them down at home. So a collector needs three new steps:
#   - Take an item it's standing on,
#   - head home once it's carrying enough,
#   - Drop its loot when it gets there ("banking").
# And instead of only exploring, it walks to the best item it knows about.
#
# New helpers: best_item (the item with the most worth per step of walking),
# can_take (are we allowed to take it?), loot_items and carried_worth (what
# we're carrying that isn't equipped gear). And a function of our own,
# walk_to, because walking somewhere is needed so often.
#
# TRY THIS
# - Change when it goes home: change the number 40 in step 5 (the code
#   line just under "# 5."). Going home more often is safer; going less
#   often wastes fewer trips. Use "Test against" before and after: it plays
#   the same maps every time, so you can see the difference.
# - Battle it against the Gatherer sample.
#
# NEXT: lesson 3 keeps finding new items after the map is explored.

from advolition import *

turns = 0


def run(my):
    global turns
    turns = turns + 1
    robot = me(my)
    here_x, here_y = here(my)     # where we are now
    loot = loot_items(my)   # carried items that aren't equipped

    # 1. Equip the starting gear.
    for name in ['Scanner', 'Armor', 'Blaster']:
        item = item_named(my, name)
        if item is not None and not item['isEquipped']:
            return Equip(name)

    # 2. NEW: bank. At home, put down everything we're carrying.
    if at_home(my) and len(loot) > 0:
        return Drop(loot[0])

    # 3. NEW: pick up a valuable item on this tile (not at home: those are
    #    already ours), if we're allowed to and have room.
    room = len(robot['items']) < robot['stats']['maxCarry']
    if not at_home(my) and room:
        for item in items_here(my):
            if item['stats']['worth'] > 0 and can_take(my, here_x, here_y, item):
                return Take(item)

    # 4. Scan every third turn.
    if turns % 3 == 1:
        return Scan()

    # 5. NEW: carrying enough, or full? Go home.
    if carried_worth(my) >= 40 or not room:
        return walk_to(my, home(my), 'home')

    # 6. NEW: go to the best item we know of.
    best = best_item(my)
    if best is not None:
        return walk_to(my, best['pos'], best['item']['name'])

    # 7. Otherwise explore, as in lesson 1. Standing on the edge? Scan to see
    #    past it (walking off and back would never uncover anything).
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    if edge is not None and edge == here(my):
        return Scan()
    if edge is not None:
        return walk_to(my, edge, 'explore')

    # Nothing to do: go home (and drop anything we found).
    if at_home(my):
        return Scan()
    return walk_to(my, home(my), 'home')


# NEW: a function of our own for walking, used in several steps above. It
# also calls show(target, note): in the arena (with Show plans ticked) that
# draws the route the robot means to take, and the note above it.
def walk_to(my, target, note):
    show(target, note)
    route = find_path(my, target)
    if len(route) > 0:
        return Move(route[0])
    return Scan()
