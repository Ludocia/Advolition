# @name Starter
# @description A first Python robot, built from the library's one-line steps.
# @designer Advolition
# @version 1.1
#
# A short first Python robot: put on its gear, bank what it carries, pick
# things up, go home when its hands are full, fetch the best item there's
# time for, and explore.
#
# Each step returns an action, or None when it doesn't apply, and `or`
# picks the first one that isn't None:
#     gear_up(my) or bank(my)   is gear_up's action if there is one,
#                               otherwise bank's.
#
# TRY THIS (after each change: Apply changes, then Test against Gatherer)
# - Change 60 to 30, so it goes home with less. Does it score more or less?
# - Pass min_worth=10 to best_item, so it skips cheap items.
# - Change pick_up_here(my, memory=memory) to
#   pick_up_here(my, min_worth=5, memory=memory), so it doesn't stop for
#   cheap things on the way.
# - Last: give it your own @name and @designer above, then Save as card.
#   (Test against compares a robot with its earlier tests by name, so
#   renaming starts a new comparison.)

from advolition import *

memory = Memory()


def run(my):
    memory.update(my)
    robot = me(my)

    action = gear_up(my) or bank(my) or pick_up_here(my, memory=memory)
    if action:
        return action

    hands_full = len(robot['items']) >= robot['stats']['maxCarry']
    if time_to_go_home(my) or hands_full or carried_worth(my) >= 60:
        return go_to(my, home(my), 'home')

    best = best_item(my, memory=memory)
    if best is not None and has_time(my, best['pos'], best['item']['stats']['bulk']):
        return go_to(my, best['pos'], best['item']['name'])

    target = explore_target(my)
    if target is not None and has_time(my, target):
        return go_to(my, target, 'explore')
    return Scan() if at_home(my) else go_to(my, home(my), 'home')
