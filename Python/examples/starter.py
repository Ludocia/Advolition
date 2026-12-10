# @name Py Starter
# @description A first Python robot, built from the library's one-line steps.
# @designer Advolition
# @version 1.0
#
# A short first Python robot: equip, bank, pick things up, fetch the best
# item there's time for, and explore.
#
# TRY THIS
# - Give it your own @name and @designer above, then Save as card.
# - Add relock(my) to the first line of steps (after bank) and use Test
#   against: does re-locking your pile help?
# - Pass min_worth=10 to best_item, so it skips cheap items.

from advolition import *

memory = Memory()


def run(my):
    memory.update(my)

    action = gear_up(my) or bank(my) or pick_up_here(my, memory=memory)
    if action:
        return action

    if time_to_go_home(my):
        return go_to(my, home(my), 'home')

    best = best_item(my, memory=memory)
    if best is not None and has_time(my, best.pos, best.item.stats.bulk):
        return go_to(my, best.pos, best.item.name)

    target = explore_target(my)
    if target is not None and has_time(my, target):
        return go_to(my, target, 'explore')
    return Scan() if at_home(my) else go_to(my, home(my), 'home')
