# Lesson 4: Timekeeper
#
# @name Timekeeper
# @description Tutorial lesson 4. A patrolling collector that makes sure it's home, with its loot banked, when the game ends.
# @designer Advolition tutorial
# @version 1.0
#
# WHAT THIS LESSON TEACHES
# my['gameTime'] is the number of ticks LEFT: it counts down from 10,000
# to 0. When it reaches 0, anything you're still carrying is worth nothing,
# and your robot only adds its own worth if it's standing on its nest. A
# robot caught out on patrol at the end can lose a whole trip's loot.
#
# Each step takes about (bulk + 1) ticks, so:
#   - ticks_to_reach(my, home(my)) says how long the walk home takes, and
#   - time_for_trip(my, target) how long it takes to go somewhere AND get
#     back home. Picking an item up adds its bulk, and you walk home slower:
#     time_for_trip(my, target, item['stats']['bulk']) allows for that.
# This robot heads home when time is nearly up, and late in the game only
# sets off on trips it can finish. Allow a margin (here * 1.3 + 100):
# robots in the way slow you down.
#
# From this lesson on, walking uses the library's go_to(my, target, note):
# it's the walk_to function lesson 3 wrote.
#
# TRY THIS
# - Watch the end of a battle with lesson 3 and lesson 4: lesson 3 is often
#   still out when time runs out.
# - Make the margin in there_is_time smaller. How close can you cut it?
#
# NEXT: lesson 5 deals with robots that shoot at it.

from advolition import *

turns = 0


# NEW: is there time to go to target (and pick up something of extra_bulk
# there) and still get home? (The library's has_time does the same.)
def there_is_time(my, target, extra_bulk=0):
    return time_for_trip(my, target, extra_bulk) * 1.3 + 100 < my['gameTime']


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

    # 2. NEW: time to go home? Leave enough ticks for the walk.
    if not at_home(my) and my['gameTime'] < ticks_to_reach(my, home(my), True) * 1.5 + 100:
        return go_to(my, home(my), 'home')

    # 3. Bank.
    if at_home(my) and len(loot) > 0:
        return Drop(loot[0])

    # 4. Pick up a valuable item here, NEW: if there is time to carry it home.
    if not at_home(my) and room:
        for item in items_here(my):
            if item['stats']['worth'] > 0 and can_take(my, here_x, here_y, item):
                if there_is_time(my, here(my), item['stats']['bulk']):
                    return Take(item)
                break   # only the first one we may take, as in lesson 3

    # 5. Scan every few turns.
    if turns % 4 == 1:
        return Scan()

    # 6. Go home with enough loot.
    if carried_worth(my) >= 60 or not room:
        return go_to(my, home(my), 'home')

    # 7. The best item we know of, NEW: if there's time to fetch it.
    best = best_item(my)
    if best is not None and there_is_time(my, best['pos'], best['item']['stats']['bulk']):
        return go_to(my, best['pos'], best['item']['name'])

    # 8. Explore.
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    if edge is not None and edge == here(my):
        return Scan()
    if edge is not None and there_is_time(my, edge):
        return go_to(my, edge, 'explore')

    # 9. Patrol.
    patrol = patrol_target(my)
    if patrol is not None and there_is_time(my, patrol):
        return go_to(my, patrol, 'patrol')

    # NEW: no trip worth making: wait at home.
    if at_home(my):
        return Scan()
    return go_to(my, home(my), 'home')
