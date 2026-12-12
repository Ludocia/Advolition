# Answer key: tutorial "TRY THIS" results

Each tutorial lesson ends its notes with a "TRY THIS" list. This key says what students should see for each one in the Python lessons (`Samples/tutorial/lesson0-first-steps.py` to `lesson6-strategist.py`, and the **Starter** example), with numbers measured on the current version of the game. The JavaScript lessons play exactly the same moves and score the same, so the numbers hold for them too.

**How the numbers were measured.** Each robot played 32 games against Gatherer, Prospector and Bounty Hunter: 8 maps, with the robot in each of the 4 seats on every map. A change was compared with the unchanged lesson game by game, on the same maps and seats. "Better/worse" counts the games where the changed robot scored more or less. "±" is the uncertainty of the average (one standard error).

Students using **Test against** will see different numbers: it plays 10 games (or 50), on other maps, against one opponent or three. The direction of a clear effect should match; the size won't.

**The main lesson for the whole class:** single games are mostly luck. Two identical robots can differ by a couple of hundred points in one game. Only a difference much bigger than its ±, where most maps change the same way, means anything. Many of the changes below are *too mixed to be sure*, and that is the correct answer for students to give.

## Lesson 0: First steps

Mean score 12 ± 2 (it is usually destroyed in four-robot games, losing its gear).

**Expect this on day 1:** lesson 0's first Test against shows "Stuck in one spot" for over 1,000 ticks and the tip that it spends a long time in one spot. That's normal: it scans for several turns at each corner, and stands scanning once it is home. Nothing is broken; tell students before they test. Against Gatherer alone, which doesn't fight, it scores about 46. It finishes on its nest in 94% of games and sees about 60% of the map.

| Change | What students should see | Measured (32 games) |
|---|---|---|
| `scan_every = 4` → `2` | The small map in the panel fills in faster. Score barely changes. | +3 ± 2; 5 better, 1 worse, 26 the same |
| `scan_every = 4` → `8` | The map fills in more slowly. Score barely changes. | −2 ± 2; 2 better, 2 worse |
| Add `Pos(12, 12)` (the middle) to `places` | Visits the hub; slightly more of the map seen. | +2 ± 3; 5 better, 2 worse |
| Add five places (the middle of each edge, and the middle) | "Map seen" goes up a little (60% → 65%). | +3 ± 2; 4 better, 0 worse |
| Change the order: `[Pos(3, 3), Pos(3, 21), Pos(21, 21), Pos(21, 3)]` (the other way round) | No real difference. | +1 ± 2; 4 better, 2 worse, 26 the same; map seen 59% |
| `1500` → `300` in step 3 | The robot is often still out at the end: "Away from home at the end" goes up (home 94% → 66%), and the score drops. | −3 ± 1; 0 better, 9 worse |
| Add `print('heading for', place)` | Lines such as `heading for Pos(21, 3)` in the robot's log under the arena. The robot plays exactly the same: `print` doesn't change what it does. | No change |

Discussion: why does `1500 → 300` only *sometimes* fail? (It depends how far away the robot is when time is called.) This is the only change in lesson 0 that clearly matters, and it's a good first "if/else changes behaviour" result. `print` is the students' first debugging tool: ask them to print `my['gameTime']` too.

## Lesson 1: Explorer

Mean score 11 ± 1. It never brings anything home; it only scores its own worth by ending the game on its nest, which step 3 (go home near the end, as in lesson 0) makes sure of: it is home at the end in all 32 games. In one-on-one Test against it scores about the same as lesson 0, and the tips point to lesson 2.

| Change | What students should see | Measured (32 games) |
|---|---|---|
| Battle it alone | It uncovers the whole map, then stands scanning until it's time to go home. "Stuck in one spot" is expected: it has nothing left to explore. | |
| `turns % 3 == 1` in step 2 → `% 6` | The panel's small map fills in more slowly. It still explores the whole map, so "Map seen" ends up the same (about 67%: the rest is wall). | 18 ± 3 against 11 ± 1: slightly better (less time scanning means less time standing where others can shoot it), but small. |
| Delete step 3 (the go-home lines) | "Away from home at the end" goes up (home 100% → 53%), and the score drops. | 5 ± 1 against 11 ± 1: clearly worse. |

Discussion: what does the robot need to do to score properly? (Lesson 2.) Why does deleting step 3 still leave it home in about half the games? (It was destroyed and restarted on its nest.)

## Lesson 2: Collector

Mean score 231 ± 29.

| Change | What students should see | Measured |
|---|---|---|
| `carried_worth(my) >= 40` in step 5 → `>= 80` (fewer trips home) | Too mixed to be sure. | +6 ± 30; 12 better, 12 worse, 8 the same |
| `>= 40` → `>= 20` (more trips home) | Too mixed to be sure. | +10 ± 33; 18 better, 14 worse |
| Battle against Gatherer | Gatherer, a simple collector, usually wins. | |

The right answer is "I can't tell": the threshold matters much less than luck. A student who says "80 is better, it scored 300 instead of 200" after one game has learned the wrong thing; ask how many games they ran.

## Lesson 3: Patroller

Mean score 323 ± 42 (about 90 more than lesson 2, from items that appear later in the game). It is still away from home at the end in 97% of games.

| Change | What students should see | Measured |
|---|---|---|
| Compare with lesson 2 | Lesson 3 usually scores more. | 323 vs 231 |
| `patrol_target(my)` in step 8 → `patrol_target(my, 500)` | Possibly better, but not clearly. | +55 ± 44; 19 better, 12 worse |
| `patrol_target(my, 2000)` | No difference. | +6 ± 58; 14 better, 17 worse |

## Lesson 4: Timekeeper

Mean score 349 ± 38. It ends at home in 100% of games (lesson 3: 3%).

| Change | What students should see | Measured |
|---|---|---|
| Watch the end of a battle with lessons 3 and 4 | Lesson 3 is still out when time runs out; lesson 4 is home. | Home at the end: 3% vs 100% |
| Make the margin in `there_is_time` smaller (`* 1.3 + 100` → `* 1.0 + 0`) | Almost no change: the same score in 30 of 32 games, and still home in all of them. | +9 ± 8; 2 better, 0 worse, 30 the same |
| Make the margin in step 2 smaller (`* 1.5 + 100` → `* 1.0 + 0`) | **No change at all**: identical scores in all 32 games. | +0 ± 0 |
| Both at once | Now it cuts it too close: home at the end drops from 100% to 59%, and it's slightly worse. | −9 ± 12; 3 better, 13 worse, 16 the same |

Why so little change? The two margins are safety nets for each other. With a smaller margin in `there_is_time`, the robot sets off on later trips, but step 2 (`* 1.5 + 100`) still sends it home in time. With a smaller margin in step 2 alone, `there_is_time` has already stopped it starting trips it can't finish, so it's usually home before step 2 matters. Only when both are cut does it get caught out. This is an excellent discussion question: "Your change made no difference. Why?" Students can find the answer with Show plans, by reading the code, or with a `print` in step 2.

## Lesson 5: Survivor

Mean score 376 ± 37.

| Change | What students should see | Measured |
|---|---|---|
| Battle against Bounty Hunter, then lesson 4 | It runs home when shot and fires back only when `duel` says it would win. | |
| Always fire back (in step 2, take out `duel(my, shooter).i_win and`) | Probably worse, but not clearly. | −42 ± 48; 12 better, 15 worse |

For `fight.my_ticks` and `fight.their_ticks` (with `fight = duel(my, shooter)`): `my_ticks` is how long the robot needs to destroy the shooter, `their_ticks` how long the shooter needs to destroy it. "Close" means they're nearly equal. Accept any reasoned rule (e.g. fire back if `fight.my_ticks < fight.their_ticks * 1.2`) as long as the student tested it on many maps.

## Lesson 6: Strategist

Mean score 519 ± 34.

| Change | What students should see | Measured |
|---|---|---|
| Turn off re-locking (step 5: `action = bank(my) or relock(my)` → `action = bank(my)`) | Probably worse, but too mixed to be sure. | −50 ± 53; 13 better, 19 worse |
| Turn off raiding (step 10: `raid=True` → `raid=False`) | Clearly worse: raiding is the play worth the most. | −131 ± 41; 11 better, 21 worse |
| Turn off the hub race (step 9) | Possibly *better*, not clearly. | +69 ± 47; 18 better, 14 worse |
| Go home with less (step 8: `carried_worth(my) >= 60` → `>= 30`) | Too mixed to be sure. | +30 ± 40; 19 better, 13 worse |
| Go home with more (`>= 60` → `>= 120`) | Probably worse (carrying more means losing more when it's destroyed), but not quite clear. | −84 ± 43; 12 better, 18 worse, 2 the same |
| Scan less often (step 7: `turns % 4 == 1` → `turns % 6 == 1`) | Too mixed to be sure. | +41 ± 54; 20 better, 12 worse |
| `turns % 8 == 1` | Too mixed to be sure. | +27 ± 55; 18 better, 14 worse |
| Don't use the Blaster (step 1: `gear_up(my, ('Scanner', 'Armor'))`; the Blaster then gets put down on the nest as loot on the first trip home). This is in the JavaScript lesson's TRY THIS list. | Possibly better among four robots (lighter = faster), not clearly. | +73 ± 43; 17 better, 15 worse |

So "which play is worth the most?" has a clear answer (raiding) and two honest "too mixed to be sure" answers. With 10 games in Test against, only the raid change is likely to show as a clear difference; the others need **Test on 50 maps**, and even then may stay mixed.

One-on-one and four-robot tests can disagree: a robot without a Blaster can't fight back against Bounty Hunter, but Gatherer never shoots. Students who test only against Gatherer will overrate the light robot.

Near the end of a game, lesson 6 picks items up and puts them down on its nest one after another. That isn't a bug: each is a different banked item whose lock is about to run out (`relock`).

## Starter (a first robot from one-line steps)

Mean score 356 ± 43, about the same as lesson 4. It ends at home in 100% of games.

| Change | What students should see | Measured |
|---|---|---|
| `carried_worth(my) >= 60` → `>= 30` | Possibly better, but too mixed to be sure. | +83 ± 73; 17 better, 15 worse |
| `best_item(my, min_worth=10, memory=memory)` (skips cheap items such as Armor and shields) | No clear difference: the same score in half the games. | −23 ± 51; 7 better, 9 worse, 16 the same |
| `pick_up_here(my, min_worth=5, memory=memory)` | **No change at all**: identical scores in all 32 games. | +0 ± 0 |

Why does `min_worth=5` change nothing? No item in the game is worth less than 5 (the cheapest, Armor, is worth 6), so it never skips anything. Another good "why did nothing change?" question; students can check item worths in How to play.

## The JavaScript lessons

The JavaScript lessons play the same, so the numbers above hold. Their TRY THIS lists name the same changes in JavaScript (`scanEvery`, `carriedWorth(myData) >= 40`, `patrolTarget(myData, 500)`, the margin `* 1.5 + 100`, `duel(...).iWin`). JavaScript lesson 4's "make the margin smaller" can mean either margin: `hasTime`'s `* 1.3 + 100` or step 2's `* 1.5 + 100` (both measured above). JavaScript lesson 6 asks students to turn each play off by commenting it out (raiding, re-locking and the hub race, above) and to try leaving the Blaster at home (above).

## What a good answer looks like

For any TRY THIS, a strong answer says:
1. what was changed (one thing at a time);
2. how it was tested (which opponents, how many games: "Test on 50 maps" for anything close);
3. the result with its ± and the better/worse count;
4. a conclusion that matches the evidence, including "too mixed to be sure";
5. why, in terms of what the robot does (e.g. Show plans, the log, `print`, or the code).

See the [rubric](rubric.md) for grading.
