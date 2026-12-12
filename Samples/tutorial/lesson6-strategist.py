# Lesson 6: Strategist
#
# @name Strategist
# @description Tutorial lesson 6. Collects, banks, re-locks, raids other nests and races for hub prizes.
# @designer Advolition tutorial
# @version 2.0
#
# This lesson is written with the library's one-line steps: the things you
# wrote out yourself in lessons 1 to 5 (gear up, bank, pick up, go home in
# time, fire back) come ready-made as gear_up(my), bank(my), pick_up_here(my),
# time_to_go_home(my), fire_back(my, memory) and so on. Each returns an
# action, or None when it doesn't apply, so "action = bank(my) or relock(my)"
# tries one, then the other. (lesson6-strategist.js is the same robot in
# JavaScript, written out in full.)
#
# WHAT THIS ROBOT SHOWS
# Items banked on a nest are locked for 1,200 ticks: only the owner can take
# them. After that, anyone standing on the nest can (a raid). So besides
# collecting and banking, it has three plays:
#   - RAID: best_item(my, raid=True) also finds unlocked items on other
#     robots' nests. memory=memory skips tiles where a Take just failed.
#   - DEFEND: relock(my) picks up a banked item that's about to unlock, and
#     bank(my) puts it down again next turn, which restarts its lock.
#   - RACE: from tick 5,000 a prize appears in the middle of the hub every
#     500 ticks; ticks_until_hub_prize and hub_center say when and where.
# The steps are checked in order, and the first one that applies is this
# turn's action. lambda item: ... is a small function written in one line,
# for helpers that ask "which items?" or "which tiles?".
#
# TRY THIS (after each change: Apply changes, then Test against)
# - Turn one play off and test: delete `or relock(my)` in step 5, or change
#   raid=True to raid=False in step 10. Which play is worth the most?
# - Step 8 goes home with 60 worth of loot. Try 30 or 120.
# - Step 7 scans on every 4th turn (turns % 4 == 1). Try every 6th or 8th.
# - Last: give it your own @name and @designer above, then Save as card.
#   (Test against compares a robot with its earlier tests by name, so
#   renaming starts a new comparison.)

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
        action = pick_up_here(my, memory=memory, extra_check=lambda item: has_time(my, here(my), item['stats']['bulk']))
        if action:
            return action

    # 7. Scan every few turns.
    if turns % 4 == 1:
        return Scan()

    # 8. Go home when fleeing, hurt or loaded.
    if fleeing or robot['stats']['armor'] < 30 or carried_worth(my) >= 60 or len(robot['items']) >= robot['stats']['maxCarry']:
        return Scan() if at_home(my) else go_to(my, home(my), 'home')

    # 9. Be on the hub when a prize appears.
    hub = hub_center(my)
    due = ticks_until_hub_prize(my)
    if hub is not None and due >= 0 and has_time(my, hub) and due < ticks_to_reach(my, hub, True) + 60:
        return Scan() if here(my) == hub else go_to(my, hub, 'prize')

    # 10. The best item, including unlocked items on other nests, away from danger.
    best = best_item(my, raid=True, memory=memory, avoid=lambda x, y: memory.is_dangerous(my, x, y))
    if best is not None and has_time(my, best['pos'], best['item']['stats']['bulk']):
        return go_to(my, best['pos'], best['item']['name'])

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
