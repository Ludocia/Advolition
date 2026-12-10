# Python robots (prototype)

`advolition.py` is a Python library for writing Advolition robots in Python. It runs in the browser with [Pyodide](https://pyodide.org) (real Python compiled to WebAssembly), alongside the JavaScript robots.

Python robots play in the game like JavaScript ones: load one from the workshop's **Tutorial lessons** menu (the three examples below) or as a `.py` script or card, then battle, Test against, or enter it in the class tournament. The game runs Python with the copy of Pyodide in [Code/vendor/pyodide](../Code/vendor/pyodide), so nothing is loaded from other sites. The Python port of tutorial lesson 6 ([examples/strategist.py](examples/strategist.py)) scores exactly the same as the JavaScript lesson on every map tried (522, 667, 238 and 494 on maps 300–303).

## A Python robot

A robot is a file with a function `run(my)`. The game calls it once per turn with your robot's view of the game, and it returns one action. Variables made outside `run` keep their values between turns.

```python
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
```

The "one-line steps" (`gear_up`, `bank`, `pick_up_here`, `relock`, `fire_back`) each return an action, or `None` when they don't apply, so they chain with `or`. (`go_to` always returns an action, a Scan when there's nowhere to go, so check the target before calling it rather than chaining it.)

Examples:
- [examples/starter.py](examples/starter.py): the robot above.
- [examples/lesson0_first_steps.py](examples/lesson0_first_steps.py): tutorial lesson 0 in Python, using only the basics.
- [examples/strategist.py](examples/strategist.py): tutorial lesson 6, written with the one-line steps.

## Reading the game data

`my` is the same scan data a JavaScript robot gets (see "myData" in How to play). Read it either way:

```python
my['gameTime']            my.gameTime
me(my)['stats']['armor']  me(my).stats.armor
```

- Field names are the game's own, in camelCase (`gameTime`, `maxCarry`, `isEquipped`). A misspelled name is an error that lists the fields there are: `no field named 'gametime' (it has: rules, mapSize, myID, gameTime, …)`.
- Lists work like Python lists: `len`, `for`, `[i]`, `[-1]`, slices, `in`.
- The data is read-only: it's a fresh copy every turn. Keep your own values in variables.
- A field named `from` (in `lastHit`) is a Python keyword, so read it as `hit['from']` or `hit.get('from')`.

## Positions

Anything with an x and a y works as a position: `Pos(3, 4)`, a tuple `(3, 4)`, a dict `{'x': 3, 'y': 4}`, or a position from the game data. Positions compare by tile, so `here(my) == home(my)` and `here(my) == (5, 19)` work. `Pos` also works in sets and as dict keys, and has `distance_to(other)`.

## What's in the library

Every JavaScript helper has a Python version with a snake_case name and the same arguments. Options are keyword arguments: `bestItem(myData, { minWorth: 10, raid: true })` becomes `best_item(my, min_worth=10, raid=True)`. Callbacks are ordinary Python functions or lambdas. The helpers run as JavaScript, so they're as fast as in a JavaScript robot. A helper called with the wrong kind of argument raises a `ValueError` that says so, with Python names: `best_item: expected min_worth as a number >= 0, got "5" (text, not a number)`.

| Group | Python | JavaScript |
|---|---|---|
| Your robot | `me(my)`, `here(my)`, `home(my)`, `at_home(my)`, `item_named(my, name)`, `items_here(my, pos=None)` | `myData.robots[myData.myID]`, … |
| Positions | `Pos(x, y)`, `pos(p)`, `same_place(a, b)`, `distance(a, b)` | `new Vector(x, y)`, … |
| Actions | `Scan()`, `Move(step)`, `Attack(target)`, `Take(item, index=None)`, `Drop(…)`, `Equip(…)`, `Unequip(…)`, `Say(text)` | `new Scan()`, … (no `new` in Python) |
| Plans | `show(target, note='')` | `this.show(target, note)` |
| Getting around | `find_path(my, target, allow_unknown=False, avoid_robots=False)`, `walking_distance`, `ticks_to_reach`, `time_for_trip(my, target, extra_bulk=0)`, `distance_map`, `nearest_tile(my, test, allow_unknown=False)`, `can_walk(my, x, y)` | `findPath`, `walkingDistance`, … |
| Exploring | `is_frontier(my, x, y)`, `is_stale(my, x, y, age=1000)`, `patrol_target(my, age=1000)` | `isFrontier`, … |
| Items | `find_items(my, min_worth=, raid=, max_steps=, avoid=, memory=, min_worth_per_bulk=)`, `best_item(…)`, `can_take(my, x, y, item)`, `loot_items(my)`, `carried_worth(my)`, `nest_owner(my, x, y)`, `expiring_items(my, within_ticks=250, min_worth=10)`, `nest_unlock_in(my, min_worth=10)` | `findItems`, … |
| Fighting | `other_robots(my, max_age=INFINITY)`, `is_on_own_nest(robot)`, `can_hit(my, target)`, `hit_damage(my, attacker, defender)`, `duel(my, other)` (`.i_win`, `.my_ticks`, `.their_ticks`, `.my_hits`, `.their_hits`), `nearest_robot(my, max_age=30)` | `otherRobots`, `duel` (`iWin`, …), … |
| Timing | `ticks_until_new_items(my)`, `ticks_until_hub_prize(my)`, `hub_center(my)` | `ticksUntilNewItems`, … |
| Memory | `memory = Memory()`; `memory.update(my)`, `.was_just_hit(my, ticks=30)`, `.recent_shots`, `.is_dangerous(my, x, y, radius=4, for_ticks=1500)`, `.take_failed_at`, `.was_raided`, `.recent_raids` | `new Memory()`, `wasJustHit`, … |

### One-line steps (Python only)

These package the steps the tutorial lessons build up, so a first Python robot can be a few lines long. Each returns an action, or `None` when it doesn't apply.

| Step | What it does |
|---|---|
| `gear_up(my, names=('Scanner', 'Armor', 'Blaster'))` | Equips the first of these you carry but haven't equipped. |
| `bank(my)` | At home with loot: drops one item on your nest. |
| `pick_up_here(my, min_worth=1, memory=None, extra_check=None)` | Away from home, with room: takes the first item here worth at least `min_worth` that you're allowed to take. `memory` skips a tile where a Take just failed; `extra_check(item)` adds your own test. |
| `relock(my, within_ticks=250, min_worth=15)` | At home: picks up a banked item whose lock is about to run out (drop it again next turn). |
| `fire_back(my, memory)` | Just shot, the shooter is in sight, and you'd win the duel: shoots back. |
| `go_to(my, target, note='')` | One step towards `target`, shown in the arena: around other robots unless that's a long way round, then straight, then through unseen tiles. Scans if there's no way, or if `target` is `None`. |

And three questions:

| Question | Answer |
|---|---|
| `has_time(my, target, extra_bulk=0, margin=1.3, spare=100)` | `True` if there's time to go to `target` (picking up `extra_bulk` there) and still get home before the end. |
| `time_to_go_home(my, margin=1.5, spare=100)` | `True` when your robot is away and should head home now. |
| `explore_target(my, age=1000)` | The nearest edge of what you've seen, or once everything is explored, the place you saw longest ago. |

## Performance

Measured on a 4-core cloud machine, in Chromium:

| | JavaScript | Python |
|---|---|---|
| One decision, lesson 6 (including handing the data over) | about 1 ms | about 2.1 ms |
| One battle, 4 robots, one of them in Python | about 2.0 s | about 2.5 s, plus about 1.4 s to start Python |
| Download | | about 5.7 MB compressed, once, then cached |
| Memory, 4 Python robots | | about +300 MB |

Code students write themselves runs about 20 times slower in Python than in JavaScript (a route search written in Python took 3.3 ms instead of 0.15 ms), so heavy loops can reach the game's limit of 1 second per decision sooner.

## How the game runs Python robots

- Code with a `def` line, or that imports `advolition`, is Python.
- Each Python robot gets its own worker, like a JavaScript robot. Pyodide starts first (it needs to download files), then the worker is locked down the same way (no network, storage or other workers) before the robot's code runs.
- A worker that finishes a battle cleanly is kept for a few minutes, for the next battle with exactly the same code. So a 10-battle Test against starts Python once. Workers are never shared between different code, so one robot can't change Python for another.
- Every load starts the robot afresh: the library is imported again, `random` is seeded per robot, and `PYTHONHASHSEED` is 0, so the same code always plays the same way.
- Errors inside `run` are caught in Python and reported as `Type: message (line N)`, which costs little even for a robot that fails every turn.

## Testing the library

The tools in [tools/](tools) need Node and Playwright with Chromium. Install Pyodide there once:

```bash
cd Python/tools && npm install
```

- `node pygames.js lesson6-strategist:strategist.py --seeds 300,301 --capture` plays real battles (against Gatherer, Prospector and Bounty Hunter) with a JavaScript tutorial lesson and its Python version in the same seat on the same maps, and compares their scores. A faithful port scores exactly the same. `--capture` also saves game data for the next test.
- `node libtest.js` calls every library function on that saved game data (57 checks, at two moments in a game), including the error messages for wrong arguments.
