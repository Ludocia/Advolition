# Python robots

`advolition.py` is the Python library every Advolition robot imports. It runs in the browser with [Pyodide](https://pyodide.org) (real Python compiled to WebAssembly). Python is the game's main language; JavaScript robots still work and can battle Python ones.

Load a Python robot from the workshop's **Tutorial lessons** menu, press **New robot**, or load a `.py` script or card, then battle, Test against, or enter it in the class tournament. The game runs Python with the copy of Pyodide in [Code/vendor/pyodide](../Code/vendor/pyodide), so nothing is loaded from other sites.

Every tutorial lesson ([Samples/tutorial](../Samples/tutorial), `lesson0-first-steps.py` to `lesson6-strategist.py`) and every sample robot ([Samples](../Samples), such as `gatherer.py`) has a JavaScript twin with the same name and a `.js` ending. Each pair plays exactly the same moves and scores on the same maps: [tools/parity.js](tools/parity.js) checks this game by game.

## A Python robot

A robot is a file with a function `run(my)`. The game calls it once per turn with your robot's view of the game, and it returns one action. Variables made outside `run` keep their values between turns.

```python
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
```

The "one-line steps" (`gear_up`, `bank`, `pick_up_here`, `relock`, `fire_back`) each return an action, or `None` when they don't apply, so they chain with `or`. (`go_to` always returns an action, a Scan when there's nowhere to go, so check the target before calling it rather than chaining it.)

Examples (in the workshop's Tutorial lessons menu):
- [Samples/tutorial](../Samples/tutorial): lessons 0 to 6. Lesson 0 uses only plain Python; lessons 1 to 5 each add one idea; lesson 6 is written with the one-line steps.
- [examples/starter.py](examples/starter.py) ("Starter" in the menu): the robot above. It scores about the same as lesson 4 (356 ± 43 in the standard comparison).
- The sample robots in [Samples](../Samples) (`gatherer.py` and so on): longer robots with their own helper functions. They copy the map into plain lists with `to_py` once a turn, which keeps a turn at about 3 to 5 ms.

## Reading the game data

`my` is the same scan data a JavaScript robot gets (see "my (myData in JavaScript)" in How to play). Read it either way:

```python
my['gameTime']            my.gameTime
me(my)['stats']['armor']  me(my).stats.armor
```

- Field names are the game's own, in camelCase (`gameTime`, `maxCarry`, `isEquipped`). A misspelled name is an error that lists the fields there are: `no field named 'gametime' (it has: rules, mapSize, myID, gameTime, …)`.
- Lists work like Python lists: `len`, `for`, `[i]`, `[-1]`, slices, `in`, `index`, `count`, `+`. `my['robots'][i]` is `None` for a robot you haven't seen yet.
- Objects have `len()`, `in` and `.get(name, default)`. They have no `keys()` or `items()` method (a robot has a field called `items`); `to_py(obj)` gives a plain dict.
- `to_py(data)` copies any game data into plain Python dicts and lists. Each read of the game data goes through to the game (about 17 µs), so to go through the whole map, copy it once: `grid = to_py(my['tileMap'])` takes under a millisecond.
- The data is read-only: it's a fresh copy every turn. Keep your own values in variables.
- A field named `from` (in `lastHit`) is a Python keyword, so read it as `hit['from']` or `hit.get('from')`.

## Positions

Anything with an x and a y works as a position: `Pos(3, 4)`, a tuple `(3, 4)`, a dict `{'x': 3, 'y': 4}`, or a position from the game data. Positions compare by tile, so `here(my) == home(my)` and `here(my) == (5, 19)` work, and they unpack: `x, y = here(my)`, `x, y = me(my).pos`. `Pos` also works in sets and as dict keys, sorts, adds and subtracts (`Pos(3, 4) + (1, 0)` is `Pos(4, 4)`), and has `distance_to(other)` and `neighbors()` (the 8 tiles around it). Helpers that return a position (`explore_target`, `hub_center`, `nearest_tile`, `patrol_target`, and each step of `find_path`) return a `Pos`.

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
| Memory | `memory = Memory()`; `memory.update(my)`, `.was_just_hit(my, ticks=30)`, `.recent_shots(my, for_ticks=1500)`, `.is_dangerous(my, x, y, radius=4, for_ticks=1500)`, `.take_failed_at(my, x, y, for_ticks=300)`, `.was_raided(my, for_ticks=1500)`, `.recent_raids(my, for_ticks=1500)` | `new Memory()`, `wasJustHit`, … |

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
| One decision, lesson 6 (including handing the data over) | about 1 ms | about 2.3 ms (about 3 ms for the larger samples) |
| One battle, 4 robots, one of them in Python | about 2.0 s | about 2.5 s, plus about 1.4 s to start Python |
| Download | | about 5.7 MB compressed, once, then cached |
| Memory | | about 125 MB per Python robot; about 500 MB for four in one battle |

Code students write themselves runs about 20 times slower in Python than in JavaScript (a route search written in Python took 3.3 ms instead of 0.15 ms), so heavy loops can reach the game's limit of 1 second per decision sooner.

## How the game runs Python robots

- Code with a `def` line, or that imports `advolition`, is Python.
- Each Python robot gets its own worker, like a JavaScript robot. Pyodide starts first (it needs to download files), then the worker is locked down the same way (no network, storage or other workers) before the robot's code runs.
- A worker that finishes a battle cleanly is kept for a few minutes, for the next battle with exactly the same code. So a 10-battle Test against starts Python once. Workers are never shared between different code, so one robot can't change Python for another.
- Every load starts the robot afresh: the library is imported again, `random` is seeded per robot, and `PYTHONHASHSEED` is 0, so the same code always plays the same way. `random` draws the same numbers as a JavaScript robot's `Math.random` with the same seed, so `int(random.random() * n)` picks what `Math.floor(Math.random() * n)` picks (the Gatherer uses this for its random side-steps).
- The robot's code runs as a module of its own (`__robot__`, registered in `sys.modules`), so `dataclasses`, `pickle` and `from __future__ import annotations` work as usual.
- Errors inside `run` are caught in Python and reported as `Type: message (line N)`, which costs little even for a robot that fails every turn.
- What `print` writes during a turn (at most 3 lines) goes in the robot's log as `Prints: ...`.

## Testing the library

The tools in [tools/](tools) need Node and Playwright with Chromium. Install Pyodide there once:

```bash
cd Python/tools && npm install
```

- `node parity.js ../../Samples/gatherer.js ../../Samples/gatherer.py 8` plays 8 games with a JavaScript robot and then its Python port in the same seat on the same maps, and checks that every move matches. It also reports the mean and longest turn time of each.
- `node pygames.js lesson6-strategist:lesson6-strategist.py --seeds 300,301 --capture` plays real battles (against Gatherer, Prospector and Bounty Hunter) with a JavaScript tutorial lesson and its Python version in the same seat on the same maps, and compares their scores. A faithful port scores exactly the same. `--capture` also saves game data for the next test.
- `node libtest.js` calls every library function on that saved game data (69 checks, at two moments in a game), including the error messages for wrong arguments.
