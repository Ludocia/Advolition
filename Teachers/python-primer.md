# The Python in the tutorial

A quick review of the Python each lesson uses, for students who have programmed a little (in Python, Scratch, JavaScript or Java). Lesson 0 needs only the first table.

## Lesson 0
| Python | Means |
|---|---|
| `from advolition import *` | Use the game's library: the actions (`Scan`, `Move`...) and helpers (`me`, `home`, `find_path`...). Every robot starts with it. |
| `def run(my):` ... `return Scan()` | The robot's function. The game calls it every turn; it returns one action. The indented lines are its body. |
| `turns = 0` | A variable. |
| `turns = turns + 1` (or `turns += 1`) | Change it. |
| `global turns, next_place` | Inside `run`, says "I mean the variables made outside `run`". Needed to change them; those keep their values from turn to turn. |
| `if a == b:` ... `elif ...:` ... `else:` | If and else. `==` compares; `!=` is "not equal"; `<`, `>=` and so on. |
| `and`, `or`, `not` | Combine or flip conditions. |
| `places = [Pos(3, 3), Pos(21, 3)]` / `places[0]` / `len(places)` | A list; its first item; how many. |
| `'Scanner' in ['Scanner', 'Armor']` | Whether the list has it: `True` or `False`. |
| `Pos(3, 5)` | A place on the map: x 3 (across), y 5 (down). |
| `item['name']`, `my['gameTime']` | Read a field of the game's data, like a dictionary. Field names are the game's own (camelCase) and case-sensitive. |
| `for item in me(my)['items']:` | Repeat for each item of a list. |
| `def walk_to(my, target, note):` ... `return Move(route[0])` | A function of your own. `return` hands back a value and ends the function. |
| `turns % 4` | The remainder after dividing by 4: `turns % 4 == 0` is true every 4th turn. |
| `'place ' + str(3)` | Join text; `str` turns a number into text. |
| `print('heading for', place)` | Writes to the robot's log under the arena (at most 3 lines a turn). |
| `# a comment` | Ignored by the computer. |

## Lessons 1 to 6 add
| Python | Means | Lesson |
|---|---|---|
| `None` | "Nothing": a helper that finds nothing returns `None`. | 1 |
| `if item is not None and not item['isEquipped']:` | Check for `None` before using something. | 1 |
| `lambda x, y: is_frontier(my, x, y)` | A small function written in one line: "given `x` and `y`, return …". Helpers such as `nearest_tile` call it to ask "this tile?". | 1 |
| `x, y = here(my)` | Unpack: `x` gets the first value, `y` the second. | 2 |
| `return Take(item)` inside a `for` loop | Ends `run` at once, with that action. | 2 |
| `me(my).get('lastAction')` | Read a field, or `None` if there isn't one. | 3 |
| `find_path(my, target, False, True)` | Arguments in order: here `allow_unknown=False`, `avoid_robots=True`. | 3 |
| `def there_is_time(my, target, extra_bulk=0):` | A default: `extra_bulk` is 0 unless you pass one. | 4 |
| `break` | Leave a `for` loop early. | 4 |
| `memory = Memory()` / `memory.update(my)` | Make an object; call one of its methods with a dot. It keeps its own data between turns. | 5 |
| `duel(my, shooter).i_win` | Read an attribute of the result. | 5 |
| `best_item(my, raid=True, avoid=lambda x, y: ...)` | Keyword arguments: name the options you want. | 5, 6 |
| `action = bank(my) or relock(my)` | `or` gives the first value that isn't `None` (or false): `bank`'s action, otherwise `relock`'s. | 6 |
| `if action:` | True if `action` is an action, false if it's `None`. | 6 |
| `best.pos`, `robot.stats.armor`, `item.stats.bulk` | The same as `best['pos']`, `robot['stats']['armor']`: game data can be read with dots too. | 6 |
| `return Scan() if at_home(my) else go_to(my, home(my), 'home')` | `Scan()` if at home, otherwise the other one. | 6 |

## Mistakes Python students often make here
- Forgetting `return`: `Scan()` on its own line makes an action and throws it away.
- Forgetting `global`: `turns = turns + 1` inside `run` without `global turns` gives `UnboundLocalError`.
- Writing a field name in Python style: it's `my['gameTime']` and `robot['stats']['maxCarry']`, not `game_time`. Helpers are the other way: `find_path`, `best_item`.
- Using a helper's result without checking for `None`.
