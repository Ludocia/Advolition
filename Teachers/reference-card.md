# Advolition reference card

## How a robot works
The game calls your robot's `run(my)` every time it's ready to act. `run` looks at `my` (everything your robot knows) and **returns one action**. The action takes some time (ticks), then `run` is called again. A game lasts 10,000 ticks; `my['gameTime']` counts down to 0. **Your score is what you've banked (dropped on your own nest), plus your robot and everything it carries if it's home when the game ends.**

```python
from advolition import *    # the actions and helpers

turns = 0                   # kept from turn to turn


def run(my):
    global turns            # needed to change turns inside run
    turns = turns + 1
    if turns % 4 == 1:
        return Scan()
    return go_to(my, home(my), 'home')
```

## Actions (capital first letter; always `return` one)
| Action | Does |
|---|---|
| `Scan()` | Look around. Your map only updates when you scan. |
| `Move(step)` | Take one step toward `step`, usually `find_path(my, target)[0]`. |
| `Take('Name')` | Pick up the named item from the tile you're on. |
| `Drop('Name')` | Put it down. Drop items on your own nest to bank them. |
| `Equip('Name')` / `Unequip('Name')` | Put on or take off an item you carry (up to 4 equipped). |
| `Attack(position)` | Shoot along a straight line toward `position`. |
| `Say('text')` | Write a message in your log and above your robot. |

`print(...)` also writes to your robot's log, under the arena.

## What you know: `my`
| Code | Means |
|---|---|
| `robot = me(my)` | Your own robot. |
| `here(my)`, `home(my)`, `at_home(my)` | Where you are; your nest; whether you're on it. `x, y = here(my)` |
| `robot['items']` | What you carry: each has `['name']`, `['isEquipped']`, `['stats']['worth']`, `['stats']['bulk']`. |
| `item_named(my, 'Scanner')` | The item with that name you carry, or `None`. |
| `robot['stats']['armor']`, `robot['stats']['maxCarry']` | Armor left; how many items you can carry. |
| `robot['lastAction']['reason']` | Why your last action failed, if it did. |
| `robot['lastHit']` | Who shot you last (`['attackerID']`, `['from']`), or `None`. |
| `my['gameTime']` | Ticks left in the game. |
| `items_here(my)` | The items you've seen on your tile. |

Field names are the game's own, in camelCase (`gameTime`, `maxCarry`). Dots work too: `robot.stats.armor`.

## Helpers you'll use most
| Helper | Gives |
|---|---|
| `find_path(my, target, True)` | The route to `target` as a list of steps; take `[0]`. `True`: guess unseen tiles are open. |
| `go_to(my, target, 'note')` | One step toward `target` (a `Move`, or a `Scan` if there's no way), shown in the arena. |
| `nearest_tile(my, lambda x, y: is_frontier(my, x, y))` | The nearest place to explore from, or `None`. |
| `best_item(my)` | The best item to go and get (`['pos']`, `['item']`), or `None`. |
| `carried_worth(my)` | The worth of the loot you carry. |
| `patrol_target(my)` | Where to look for new items once everything is explored. |
| `ticks_to_reach(my, home(my), True)` | About how long the walk home takes. |
| `has_time(my, target)` | `True` if there's time to go there and still get home. |
| `duel(my, robot).i_win` | `True` if you'd win a fight with `robot`. |

**One-line steps** return an action, or `None` when they don't apply, so they chain with `or`: `gear_up(my)`, `bank(my)`, `pick_up_here(my)`, `relock(my)`, `fire_back(my, memory)`.

The workshop's **Helpers** button lists them all, with examples you can copy.

## Common mistakes
| You see | Check |
|---|---|
| `NameError: name 'scan' is not defined` | Spelling. Names are case-sensitive: `Scan`, `find_path`, `my['gameTime']`. |
| `IndentationError` or `SyntaxError` | Indent each block the same (4 spaces); `if`, `for` and `def` lines end with `:`. |
| `UnboundLocalError: cannot access local variable 'turns'` | Add `global turns` as the first line inside `run`. |
| `no field named 'gametime'` | Field names are camelCase: the message lists the right ones. |
| `'NoneType' object is not subscriptable` | A helper found nothing (`None`). Check `if best is not None:` first. |
| `run returned nothing` | Every way through `run` must end with `return` and an action. |
| `Program stopped: took longer than 1000 ms` | A loop that never ends. |
| Score 0 | Your robot banked nothing and wasn't home when the game ended. |

JavaScript robots use the same actions with `new` (`return new Scan();`) and camelCase helpers (`findPath`, `bestItem`).
