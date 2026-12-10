from advolition import *
import advolition
from js import SNAP
results = []
def check(name, fn, ok=lambda v: True):
    try:
        v = fn()
        results.append(('PASS' if ok(v) else 'FAIL', name, repr(v)[:90]))
    except Exception as e:
        results.append(('ERR', name, f'{type(e).__name__}: {e}'[:160]))
def raises(name, fn, text):
    try:
        fn(); results.append(('FAIL', name, 'no error'))
    except Exception as e:
        msg = f'{type(e).__name__}: {e}'
        results.append(('PASS' if text in msg else 'FAIL', name, msg[:160]))

my = advolition._wrap(SNAP)
mem = Memory(); mem.update(my)
h = here(my)
check('me', lambda: me(my).name)
check('both styles', lambda: my['gameTime'] == my.gameTime and me(my)['stats']['maxCarry'] == me(my).stats.maxCarry, bool)
check('here/home/at_home', lambda: (h, home(my), at_home(my)))
check('Pos == tuple == game pos', lambda: Pos(h.x, h.y) == (h.x, h.y) == me(my).pos, bool)
check('positions in sets', lambda: len({Pos(1, 2), (1, 2) and Pos(1, 2)}) == 1, bool)
check('distance', lambda: distance((0, 0), (3, 4)) == 5, bool)
check('item_named', lambda: item_named(my, 'Scanner').name == 'Scanner', bool)
check('items_here', lambda: len(items_here(my)) >= 0, bool)
check('list slicing/negative', lambda: me(my).items[-1].name == list(me(my).items)[-1].name and len(me(my).items[0:2]) <= 2, bool)
check('list truthiness', lambda: bool(me(my).items))
for name, fn in [('Scan', lambda: Scan()), ('Move tuple', lambda: Move((h.x + 1, h.y))), ('Move dict', lambda: Move({'x': 1, 'y': 2})),
                 ('Attack', lambda: Attack(Pos(1, 1))), ('Take item', lambda: Take(me(my).items[0])), ('Drop idx', lambda: Drop('Ruby', 2)),
                 ('Equip', lambda: Equip('Scanner')), ('Unequip', lambda: Unequip('Armor')), ('Say', lambda: Say(42))]:
    check(name, lambda fn=fn: fn().command)
check('find_path home', lambda: len(find_path(my, home(my), True)) >= 0, bool)
check('find_path step usable by Move', lambda: Move(find_path(my, (3, 3), True)[0]).command if len(find_path(my, (3, 3), True)) else 'no route')
check('walking_distance', lambda: walking_distance(my, home(my), True))
check('ticks_to_reach', lambda: ticks_to_reach(my, home(my), True))
check('time_for_trip', lambda: time_for_trip(my, (12, 12), 3))
check('distance_map', lambda: distance_map(my, h)[h.x][h.y] == 0, bool)
check('nearest_tile lambda', lambda: nearest_tile(my, lambda x, y: can_walk(my, x, y)))
check('can_walk', lambda: can_walk(my, h.x, h.y))
check('is_frontier/is_stale', lambda: (is_frontier(my, h.x, h.y), is_stale(my, h.x, h.y, 10)))
check('patrol_target', lambda: patrol_target(my))
check('explore_target', lambda: explore_target(my))
check('find_items all options', lambda: len(find_items(my, min_worth=5, raid=True, max_steps=40, avoid=lambda x, y: False, memory=mem, min_worth_per_bulk=4)))
check('best_item fields', lambda: (lambda b: None if b is None else (b.pos, b.item.name, b.steps, round(b.value, 2)))(best_item(my, raid=True)))
check('can_take', lambda: all(isinstance(can_take(my, h.x, h.y, i), bool) for i in items_here(my)), bool)
check('loot/carried', lambda: (len(loot_items(my)), carried_worth(my)))
check('nest_owner home', lambda: nest_owner(my, home(my).x, home(my).y) == my.myID, bool)
check('expiring/unlock', lambda: (len(expiring_items(my)), nest_unlock_in(my)))
check('other_robots ages', lambda: [(r.name, r.age) for r in other_robots(my)])
check('nearest_robot', lambda: nearest_robot(my, 10**6))
check('is_on_own_nest', lambda: is_on_own_nest(me(my)))
check('can_hit', lambda: can_hit(my, (h.x, h.y + 1)))
check('hit_damage/duel', lambda: [(hit_damage(my, me(my), r), duel(my, r)) for r in other_robots(my)][:1])
check('timing', lambda: (ticks_until_new_items(my), ticks_until_hub_prize(my), hub_center(my)))
check('memory methods', lambda: (mem.was_just_hit(my), len(mem.recent_shots(my)), mem.is_dangerous(my, 1, 1), mem.take_failed_at(my, 1, 1), mem.was_raided(my), len(mem.recent_raids(my))))
check('gear_up/bank/pick_up/relock/fire_back', lambda: [ (a.command if a else None) for a in (gear_up(my), bank(my), pick_up_here(my), relock(my), fire_back(my, mem))])
check('has_time/time_to_go_home', lambda: (has_time(my, (12, 12)), time_to_go_home(my)))
check('go_to', lambda: go_to(my, (12, 12), 'hub').command)
check('go_to None scans', lambda: go_to(my, None).command == 'scan', bool)
check('show', lambda: (show((1, 2), 'x'), advolition._shown)[1])
raises('find_path bad target', lambda: find_path(my, None), 'find_path: expected')
raises('best_item bad option value', lambda: best_item(my, min_worth='5'), 'min_worth')
raises('misspelled field', lambda: my.gametime, "no field named 'gametime'")
raises('misspelled field []', lambda: me(my)['maxcarry'], 'maxcarry')
raises('game data read-only', lambda: setattr(me(my), 'name', 'x'), "can't be changed")
raises('Move needs a position', lambda: Move(3), 'expected a position')
raises('Take needs an item', lambda: Take(5), 'expected an item')
raises('duel needs a robot', lambda: duel(my, 1), 'duel: expected a robot')
raises('avoid must be a function', lambda: find_items(my, avoid=3), 'avoid')
'\n'.join(f'{a:4} {b}: {c}' for a, b, c in results)
