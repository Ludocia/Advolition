# Advolition reference card

## How a robot works
The game calls your robot's `run(myData)` every time it's ready to act. `run` looks at `myData` (everything your robot knows) and **returns one action**. The action takes some time (ticks), then `run` is called again. A game lasts 10,000 ticks; `myData.gameTime` counts down to 0. **Your score is what you've banked (dropped on your own nest), plus your robot and everything it carries if it's home when the game ends.**

```javascript
// Plain function (lesson 0)            // Class (lessons 1-6)
function run(myData) {                  class MyRobot extends Program {
    return new Scan();                      run(myData) {
}                                               return new Scan();
                                            }
                                        }
                                        new MyRobot();   // the file must end like this
```

## Actions (always with `new`, capital first letter)
| Action | Does |
|---|---|
| `new Scan()` | Look around. Your map only updates when you scan. |
| `new Move(step)` | Take one step toward `step`, usually `findPath(myData, target)[0]`. |
| `new Take('Name')` | Pick up the named item from the tile you're on. |
| `new Drop('Name')` | Put it down. Drop items on your own nest to bank them. |
| `new Equip('Name')` / `new Unequip('Name')` | Put on or take off an item you carry (up to 4 equipped). |
| `new Attack(position)` | Shoot along a straight line toward `position`. |
| `new Say('text')` | Write a message in your log and above your robot. |

## What you know: `myData`
| Code | Means |
|---|---|
| `const me = myData.robots[myData.myID];` | Your own robot. |
| `me.pos`, `me.nest` | Where you are, and your home. Both have `.x` and `.y`. |
| `me.items` | What you carry: each has `.name`, `.isEquipped`, `.stats.worth`, `.stats.bulk`. |
| `me.stats.armor`, `me.stats.maxCarry` | Armor left; how many items you can carry. |
| `me.lastAction.reason` | Why your last action failed, if it did. |
| `me.lastHit` | Who shot you last (`attackerID`, `from`), or `null`. |
| `myData.gameTime` | Ticks left in the game. |
| `myData.itemMap[x][y]` | The items you've seen on tile x, y. |

## Helpers you'll use most
| Helper | Gives |
|---|---|
| `findPath(myData, target, true)` | The route to `target` as a list of steps; take `[0]`. `true`: guess unseen tiles are open. |
| `nearestTile(myData, (x, y) => isFrontier(myData, x, y))` | The nearest place to explore from. |
| `bestItem(myData)` | The best item to go and get: `{ pos, item }`, or `null`. |
| `carriedWorth(myData)` | The worth of the loot you carry. |
| `patrolTarget(myData)` | Where to look for new items once everything is explored. |
| `ticksToReach(myData, me.nest, true)` | About how long the walk home takes. |
| `duel(myData, robot).iWin` | `true` if you'd win a fight with `robot`. |

The workshop's **Helpers** button lists them all, with examples you can copy.

## Common mistakes
| You see | Check |
|---|---|
| `Scna is not defined` | Spelling. Names are case-sensitive: `Scan`, `myData`, `maxCarry`. |
| `A } is probably missing…` / `one } too many…` | Every `{` needs one `}`. Keep code indented so you can see which goes with which. |
| `Write new Scan(...)` | Actions need `new`. |
| `Cannot read properties of undefined` | Something on that line doesn't exist: a misspelled property, or a helper that found nothing (check for `null`). |
| `not a valid action: run returned nothing` | Every way through `run` must end with `return` and an action. |
| `Program stopped: took longer than 1000 ms` | A loop that never ends. |
| Score 0 | Your robot banked nothing and wasn't home when the game ended. |
