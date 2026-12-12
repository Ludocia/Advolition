# Lesson 5: Survivor
#
# @name Survivor
# @description Tutorial lesson 5. A careful collector that fights back only when it would win, and otherwise runs home.
# @designer Advolition tutorial
# @version 1.0
#
# WHAT THIS LESSON TEACHES
# Other robots shoot. When your robot is destroyed it drops everything it
# carried (and its attacker earns 40% of that as a bounty), then waits 500
# ticks to respawn with only its starting kit. So the most useful fighting
# skill is knowing when NOT to fight.
#
#   - me(my)['lastHit'] says who last shot you, when, and (if they were
#     within your scan range) from where.
#   - A Memory remembers each shot, so you can keep away from that spot
#     for a while (memory.is_dangerous) and know if you were just hit.
#     It's an object: you make one (memory = Memory()) and call its
#     methods with a dot, such as memory.update(my).
#   - duel(my, robot) works out who would win a stand-up fight from both
#     robots' armor, weapons and shields. can_hit says if a shot at a spot
#     would get there.
#   - At home, your Armor repairs. So when in doubt, go home.
#
# TRY THIS
# - Battle it against the Bounty Hunter sample, then against lesson 4.
# - Should it fire back when duel says it's close? Look at fight.my_ticks
#   and fight.their_ticks.
#
# NEXT: lesson 6 raids other nests, guards its own and races for prizes.

from advolition import *

turns = 0
memory = Memory()   # NEW: remembers where we were shot from


def there_is_time(my, target, extra_bulk=0):
    return time_for_trip(my, target, extra_bulk) * 1.3 + 100 < my['gameTime']


def run(my):
    global turns
    memory.update(my)   # NEW: do this first, every turn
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

    # 2. NEW: just shot? Fire back if we'd win, otherwise run home.
    fleeing = False
    if memory.was_just_hit(my):
        hit = robot['lastHit']
        shooter = my['robots'][hit['attackerID']]   # None if we've never seen it
        source = hit['from']                        # None if it was out of scan range
        if source is not None and shooter is not None and duel(my, shooter).i_win and can_hit(my, source):
            return Attack(source)
        fleeing = True

    # 3. Time to go home?
    if not at_home(my) and my['gameTime'] < ticks_to_reach(my, home(my), True) * 1.5 + 100:
        return go_to(my, home(my), 'home')

    # 4. Bank.
    if at_home(my) and len(loot) > 0:
        return Drop(loot[0])

    # 5. Pick up a valuable item here (not while running away).
    if not at_home(my) and room and not fleeing:
        for item in items_here(my):
            if item['stats']['worth'] > 0 and can_take(my, here_x, here_y, item):
                if there_is_time(my, here(my), item['stats']['bulk']):
                    return Take(item)
                break

    # 6. Scan every few turns.
    if turns % 4 == 1:
        return Scan()

    # 7. Go home when fleeing, NEW: or hurt (armor repairs at home), or with enough loot.
    if fleeing or robot['stats']['armor'] < 30 or carried_worth(my) >= 60 or not room:
        if at_home(my):
            return Scan()
        return go_to(my, home(my), 'home')

    # 8. The best item, NEW: away from where we've been shot from.
    best = best_item(my, avoid=lambda x, y: memory.is_dangerous(my, x, y))
    if best is not None and there_is_time(my, best['pos'], best['item']['stats']['bulk']):
        return go_to(my, best['pos'], best['item']['name'])

    # 9. Explore.
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    if edge is not None and edge == here(my):
        return Scan()
    if edge is not None and there_is_time(my, edge):
        return go_to(my, edge, 'explore')

    # 10. Patrol.
    patrol = patrol_target(my)
    if patrol is not None and there_is_time(my, patrol):
        return go_to(my, patrol, 'patrol')
    if at_home(my):
        return Scan()
    return go_to(my, home(my), 'home')
