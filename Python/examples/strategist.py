# @name Py Strategist
# @description Tutorial lesson 6 in Python: collect, bank, re-lock, raid and race for hub prizes.
# @designer Advolition
# @version 1.0
#
# Tutorial lesson 6 (Strategist) in Python, written with the library's
# one-line steps: collect, bank, re-lock, raid, race for hub prizes, and
# fight back only when it would win. It plays exactly like the JavaScript
# lesson 6.

from advolition import *

turns = 0
memory = Memory()


def run(my):
    global turns
    memory.update(my)                   # first thing, every turn
    turns += 1
    robot = me(my)

    # 1. Equip the starting gear.
    action = gear_up(my)
    if action:
        return action

    # 2. Just shot? Fire back if we'd win, otherwise run.
    action = fire_back(my, memory)
    if action:
        return action
    fleeing = memory.was_just_hit(my)

    # 3. Time to go home?
    if time_to_go_home(my):
        return go_to(my, home(my), 'home')

    # 4. Bank, then 5. re-lock banked items that are about to unlock.
    action = bank(my) or relock(my)
    if action:
        return action

    # 6. Pick up a valuable item here, if there's time to carry it home.
    if not fleeing:
        action = pick_up_here(my, memory=memory, extra_check=lambda item: has_time(my, here(my), item.stats.bulk))
        if action:
            return action

    # 7. Scan every few turns.
    if turns % 4 == 1:
        return Scan()

    # 8. Go home when fleeing, hurt or loaded.
    if fleeing or robot.stats.armor < 30 or carried_worth(my) >= 60 or len(robot.items) >= robot.stats.maxCarry:
        return Scan() if at_home(my) else go_to(my, home(my), 'home')

    # 9. Be on the hub when a prize appears.
    hub = hub_center(my)
    due = ticks_until_hub_prize(my)
    if hub is not None and due >= 0 and has_time(my, hub) and due < ticks_to_reach(my, hub, True) + 60:
        return Scan() if here(my) == hub else go_to(my, hub, 'prize')

    # 10. The best item, including unlocked items on other nests, away from danger.
    best = best_item(my, raid=True, memory=memory, avoid=lambda x, y: memory.is_dangerous(my, x, y))
    if best is not None and has_time(my, best.pos, best.item.stats.bulk):
        return go_to(my, best.pos, best.item.name)

    # 11. Explore, then 12. patrol.
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    if edge is not None and edge == here(my):
        return Scan()
    if edge is not None and has_time(my, edge):
        return go_to(my, edge, 'explore')
    target = patrol_target(my)
    if target is not None and has_time(my, target):
        return go_to(my, target, 'patrol')
    return Scan() if at_home(my) else go_to(my, home(my), 'home')
