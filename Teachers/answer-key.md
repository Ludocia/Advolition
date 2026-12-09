# Answer key: tutorial "TRY THIS" results

Each tutorial lesson ends its notes with a "TRY THIS" list. This key says what students should see for each one, with numbers measured on the current version of the game.

**How the numbers were measured.** Each robot played 32 games against Gatherer, Prospector and Bounty Hunter: 8 maps, with the robot in each of the 4 seats on every map. A change was compared with the unchanged lesson game by game, on the same maps and seats. "Better/worse" counts the games where the changed robot scored more or less. "±" is the uncertainty of the average (one standard error).

Students using **Test against** will see different numbers: it plays 10 games (or 50), on other maps, against one opponent or three. The direction of a clear effect should match; the size won't.

**The main lesson for the whole class:** single games are mostly luck. Two identical robots can differ by a couple of hundred points in one game. Only a difference much bigger than its ±, where most maps change the same way, means anything. Many of the changes below are *too mixed to be sure*, and that is the correct answer for students to give.

## Lesson 0: First steps

Mean score 12 ± 2 (it is usually destroyed in four-robot games, losing its gear). Against Gatherer alone, which doesn't fight, it scores about 46. It finishes on its nest in 94% of games and sees about 60% of the map.

| Change | What students should see | Measured (32 games) |
|---|---|---|
| `scanEvery` 4 → 2 | The small map in the panel fills in faster. Score barely changes. | +3 ± 2; 5 better, 1 worse, 26 the same |
| `scanEvery` 4 → 8 | The map fills in more slowly. Score barely changes. | −2 ± 2; 2 better, 2 worse |
| Add five places (the middle of each edge, and the middle) | "Map seen" goes up a little (60% → 65%). | +3 ± 2; 4 better, 0 worse |
| Add `{ x: 12, y: 12 }` (the middle) | Visits the hub; slightly more of the map seen. | +2 ± 3; 5 better, 2 worse |
| `1500` → `300` | The robot is often still out at the end: "Away from home at the end" goes up (home 94% → 66%), and the score drops. | −3 ± 1; 0 better, 9 worse |

Discussion: why does `1500 → 300` only *sometimes* fail? (It depends how far away the robot is when time is called.) This is the only change in lesson 0 that clearly matters, and it's a good first "if/else changes behaviour" result.

## Lesson 1: Explorer

Mean score about 3–5. It never brings anything home; it only scores its own worth when it ends the game on its nest, which happens when it was destroyed and restarted there. In one-on-one Test against it usually scores 0, and the tip says so.

| Change | What students should see |
|---|---|
| Battle it alone | It uncovers the whole map, then stands scanning. |
| `% 3` → `% 2` or `% 6` | The panel's small map fills in faster or slower. It still explores the whole map either way, so "Map seen" ends up the same (about 67% in our runs: the rest is wall). Measured scores: 3 ± 1 with `% 2` and 5 ± 1 with `% 6`, versus 5 ± 1 unchanged: no real difference. |

Discussion: what does the robot need to do to score? (Lesson 2.)

## Lesson 2: Collector

Mean score 231 ± 29.

| Change | What students should see | Measured |
|---|---|---|
| `>= 40` → `>= 80` (fewer trips home) | Too mixed to be sure. | +6 ± 30; 12 better, 12 worse, 8 the same |
| `>= 40` → `>= 20` (more trips home) | Too mixed to be sure. | +10 ± 33; 18 better, 14 worse |
| Battle against Gatherer | Gatherer, a simple collector, usually wins. | |

The right answer is "I can't tell": the threshold matters much less than luck. A student who says "80 is better, it scored 300 instead of 200" after one game has learned the wrong thing; ask how many games they ran.

## Lesson 3: Patroller

Mean score 323 ± 42 (about 90 more than lesson 2, from items that appear later in the game). It is still away from home at the end in 97% of games.

| Change | What students should see | Measured |
|---|---|---|
| Compare with lesson 2 | Lesson 3 usually scores more. | 323 vs 231 |
| `patrolTarget(myData, 500)` | Possibly better, but not clearly. | +55 ± 44; 19 better, 12 worse |
| `patrolTarget(myData, 2000)` | No difference. | +6 ± 58; 14 better, 17 worse |

## Lesson 4: Timekeeper

Mean score 349 ± 38. It ends at home in 100% of games (lesson 3: 3%).

| Change | What students should see | Measured |
|---|---|---|
| Watch the end of a battle with lessons 3 and 4 | Lesson 3 is still out when time runs out; lesson 4 is home. | Home at the end: 3% vs 100% |
| Make the margin in step 2 smaller (`* 1.5 + 100` → `* 1.0 + 0`) | **No change at all**: identical scores in all 32 games. | +0 ± 0 |

Why no change? The robot already stops starting trips it can't finish (`hasTime`, with its own margin `* 1.3 + 100`), so by the time step 2 would send it home, it is usually home already. Step 2 is a safety net. To cut it closer, students must make the `hasTime` margin smaller too. This is an excellent discussion question: "Your change made no difference. Why?" Students can find the answer with Show plans or by reading the code.

## Lesson 5: Survivor

Mean score 376 ± 37.

| Change | What students should see | Measured |
|---|---|---|
| Battle against Bounty Hunter, then lesson 4 | It runs home when shot and fires back only when `duel` says it would win. | |
| Always fire back (remove `duel(...).iWin`) | Probably worse, but not clearly. | −42 ± 48; 12 better, 15 worse |

For `fight.myTicks` and `fight.theirTicks`: `myTicks` is how long the robot needs to destroy the shooter, `theirTicks` how long the shooter needs to destroy it. "Close" means they're nearly equal. Accept any reasoned rule (e.g. fire back if `myTicks < theirTicks * 1.2`) as long as the student tested it on many maps.

## Lesson 6: Strategist

Mean score 519 ± 34.

| Change | What students should see | Measured |
|---|---|---|
| Turn off raiding (`raid: true` → `raid: false`) | Clearly worse. | −131 ± 41; 11 better, 21 worse |
| Don't use the Blaster (take `'Blaster'` out of the equip list: it then gets put down on the nest as loot on the first trip home) | Possibly better among four robots (lighter = faster), not clearly. | +73 ± 43; 17 better, 15 worse |
| Turn off re-locking or the hub race | Smaller effects; usually too mixed to be sure in 10 games. | (not measured) |

The TRY THIS warns that one-on-one and four-robot tests can disagree: a robot without a Blaster can't fight back against Bounty Hunter, but Gatherer never shoots. Students who test only against Gatherer will overrate the light robot.

Near the end of a game, lesson 6 picks items up and puts them down on its nest one after another. That isn't a bug: each is a different banked item whose lock is about to run out.

## What a good answer looks like

For any TRY THIS, a strong answer says:
1. what was changed (one thing at a time);
2. how it was tested (which opponents, how many games: "Test on 50 maps" for anything close);
3. the result with its ± and the better/worse count;
4. a conclusion that matches the evidence, including "too mixed to be sure";
5. why, in terms of what the robot does (e.g. Show plans, the log, or the code).

See the [rubric](rubric.md) for grading.
