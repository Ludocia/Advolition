# Advolition
## Quick start
Advolition is a game about robots that explore a dungeon, collect treasure and bring it home, each run by a short program. You don't need to code to watch. To make a robot of your own, you only need to change a number at first.

1. **Watch a battle.** On the home page, press **Watch a battle**: four sample robots explore the dungeon. Each is a numbered dot in its own colour; its nest (home) is the square outline of the same colour. The scoreboard says who's winning, and the feed lists every kill and raid. With **Show plans** ticked, a dotted line shows where each robot is heading.
2. **Load a lesson.** In **the workshop**, pick **Tutorial lessons → 0. First steps** (plain JavaScript, no classes), or **Python: lesson 0, first steps** if you know Python. Its code opens below the slot, with notes at the top explaining what it does and a **TRY THIS** list.
3. **Change one thing.** Do a TRY THIS: change a number in the code, press **Apply changes**, then pick an opponent from **Test against…** on the slot. Test against plays 10 battles on the same maps every time, so you can see whether your change helped. Do it before and after your change: the second time, it compares the two results for you and says in how many of the 10 battles it did better, and whether the change clearly helped. Ten battles can only show a big difference; **Test on 50 maps** settles a small one.
4. **Make it yours.** Work through the lessons (each adds one idea), or press **New robot** (or **New Python robot**) for a complete robot to change. Rename it (change the `// @name` line), then **Save as card** to keep and share it.

If something goes wrong, the message above the code says which line, and the robot's log under the arena says what it tried and why it failed.

**Teachers:** see [Advolition for teachers](Teachers/README.md) for pacing, lesson plans, a rubric, answer keys, worksheets and a printable reference card, and the workshop's **Class tournament** for ranking a whole class's robots.

## Overview
Advolition is a roguelike game in which 1-4 players program robots that compete to explore a randomly generated dungeon, collect items, and bring their wealth home.

Robots are programmed in JavaScript or Python (see "Python robots"). The game runs each robot's program to decide how it responds to its surroundings.

Every robot starts out the same. What sets them apart are their programs and the items they find and equip in the dungeon.

You can play the most recent version of the game at https://darozak.github.io/Advolition/

## Glossary
- **Tick:** the game's clock. A game lasts 10,000 ticks. Every action takes some ticks: a step takes about (bulk + 1) ticks.
- **Turn:** each time your robot's program is asked what to do next. Turns come at different times for different robots, since actions take different numbers of ticks.
- **Nest:** your robot's home square. Items on it are your score.
- **Bank:** put items down on your nest (with `Drop`), so they count.
- **Worth:** what an item (or a robot) counts for in the score.
- **Bulk:** how heavy an item is. Carrying more bulk makes your robot slower.
- **Scan:** look around. Your robot only knows what it has scanned; its map in its panel shows that.
- **Lock:** items just banked can only be taken by the nest's owner for 1,200 ticks.
- **Raid:** taking unlocked items from another robot's nest.
- **Bounty:** the share of a destroyed robot's loot that its attacker earns.
- **Hub:** the room in the middle of the dungeon, where prizes appear late in the game.
- **Helper:** a ready-made function your program can call, such as `findPath` (see "Helpers").
- **myData** (in Python, **my**): everything your robot knows, passed to `run` every turn: its map, the items it has seen, the other robots it has seen, and the time left.
- **±** (in Test against and the class tournament): how uncertain an average score is. Two averages closer than their ± are about the same.

## Playing a game
The game has three screens: the home page, **the workshop** and **the arena**. **How to play** in the menu shows this guide on the site. **Watch a battle** on the home page starts a battle between four sample robots straight away.

**The workshop** is where you get your robots ready. It has four slots, one per robot. In each slot you can:
- **Load card or script:** load a robot from a card image (PNG or JPEG) or from a `.js` file. You can also drag a file onto the slot.
- **New robot:** start a robot from a template. It already plays a sound game, in numbered steps (gear up, fight or run, bank, collect, explore, patrol), so you can improve it one step at a time.
- **Review code:** read and edit the robot's code. When you load a card, its code opens for review automatically, so you can see what you're about to run. Press **Apply changes** (above the code) to use your edits. **Wide editor** gives the code the whole width of the page, and **Larger text** makes the code bigger (for every slot, remembered in this browser). While you have edits you haven't applied, the slot says so and the button glows; they're also applied when you start a battle, test the robot, or save it as a card or script. Apply also points out, in amber, mistakes it can see in the code before it runs: an action with the wrong capitals (`new drop(...)`) or without `new`, a property with the wrong capitals (`me.stats.maxcarry`), an item name that isn't an item (`'Scaner'`), and a program with no `run` method. Then it plays a short trial run (1,000 ticks against a simple wandering robot) and says so if its code hits an error while running (such as a misspelled name), with the line. Applying an empty editor does nothing (use **Clear** to remove a robot).
- **Save as card:** save the robot as a card image to share (see "Robot cards" below).
- **Save script:** save the robot's code as a `.js` file.
- **Test against:** pick a sample robot to play 10 one-on-one battles against it, or **Gatherer, Prospector and Bounty Hunter** for 10 battles with four robots (on the same maps every time, so you can compare versions of your robot). A robot that does well one-on-one doesn't always do well among four, so try both. The arena then shows the wins and average scores, and where your robot's points went: worth it dropped when destroyed, worth raided from its nest, games it ended away from home (losing its loot and its own worth), time it spent waiting at home (not counting the last 1,000 ticks), time it spent stuck in one spot away from home, its most common failed actions, how much of the map it saw, and program errors per game (a program stopped for taking too long counts too) with the first error message. A tip at the end points to the biggest problem and where to learn how to fix it; an action that fails hundreds of times a game (such as scanning without a Scanner) comes first. The same code always gets the same result. Tests are matched by the robot's name, so keep it the same while you compare versions. When you've tested the same robot against the same opponent before, it compares the result with your last test battle by battle (each battle is on the same map both times): how many battles went better and how many worse, and whether the change clearly helped or is too mixed to be sure. A "clear difference" needs both the average to change by more than twice its uncertainty and most of the battles to change the same way, so a few lucky maps can't decide it. A change that makes many more actions fail is never called a help. Your last few versions are listed side by side on the same maps, and if you test code you've tested before, it says so. A robot that never comes home (such as tutorial lesson 1) scores nothing whatever you change, so then the tip says so instead of comparing scores. **Test on 50 maps** then plays 40 more battles for a surer answer, and replays your previous version on the same extra maps so the comparison stays fair. The battles use the robots' card colours. Stopping the battle, restarting it or leaving the arena ends the test, and the heading says how many battles it got through.
- **Clear:** empty the slot.

**Tutorial lessons** loads one of seven tutorial robots into an empty slot, with its code open (see "Tutorial" below).

**Helpers** opens a searchable list of the built-in functions your robot can use (see "Helpers" below), the actions and the main `myData` fields, each with an example you can copy into your code.

**Class tournament** opens a page for ranking many robots at once, such as a whole class's (see "Class tournament" below).

**Add sample robots** fills empty slots with sample robots, in the order of the sample list below (this works on the live site). All the sample robots are also on the home page, as cards to download. The workshop remembers your robots in this browser, so they're still there next time.

When you're ready, press **Start battle**. **The arena** then runs the battle with every loaded robot:
- **Restart battle** starts a new battle with the same robots, and **Stop** ends it.
- **Pause** and **Speed** (1x to 20x, or Max: as fast as your computer can go) control playback. **Skip to next event** plays on quickly to the next kill, raid, big bank or hub prize, even while paused.
- **Colours.** Each robot keeps its card's colour in the arena (from `@colour`, or else from its class name and designer). If two robots' colours are too close to tell apart, the later one gets the colour that stands out most from the others; the workshop slots show the same colours as the arena.
- **Show plans** (ticked at first) draws what robots are thinking: the route each robot plans to take, as a dotted line in its colour ending in a ring, with a note above the robot. A robot's program chooses what to show with `this.show(target, note)` (see "Showing your robot's plan"). For a few hundred ticks after a robot uses `Say`, what it said appears above it too.
- **Download logs** saves every robot's full log from the current or last battle as a text file.
- **Bench these robots: Run** plays 10, 25 or 50 full battles between the robots in the current battle without animating them, then shows each robot's wins, average score (± its uncertainty), score range, kills, deaths and program errors. One battle is mostly luck (the map and where the nests are), so use this to tell whether a change really made your robot better. **Same maps** (ticked at first) uses the same set of maps every time, so you can compare two versions of a robot fairly; untick it for new maps each run. The arena then shows the last battle's final screen.
- **Back to the workshop** ends the battle and returns to the workshop.

In the arena, the top of the screen is the spectator view:
- **The whole map** as it really is. Each robot is a numbered dot in its own colour, and each nest is a square outline in the same colour. Item piles show how many items they hold, and shots appear as lines that end in a ring (a white ring is a hit). At high speeds every shot stays on screen for at least 3 frames. Piles that hold only respawn kit, which is worth nothing, are drawn faded, and the "On Ground" list marks such items "(no value)".
- **A scoreboard**, sorted by score (on a phone, a small copy of it sits above the arena). It shows each robot's score, the worth banked on its nest, the worth of its loot (the unequipped items it's carrying, which count while it's home and are dropped if it's destroyed), its kills and deaths, and whether it's home, out exploring, out but standing still or scanning in one spot (for 100 ticks or more), waiting to respawn, or its program is failing.
- **A worth chart** showing, for each robot, the score it would have if it were home: banked items plus everything it's carrying. Unlike the score itself, this doesn't drop every time a robot leaves its nest, so changes in the lead are real.
- **A feed of the latest kills, raids, big banks and hub prizes**, and the first error of any robot whose program fails while running, newest first, each with the tick it happened, and with both robots' names in their colours. A raid is a robot taking valuable items from another robot's nest; several items taken in a row are combined into one line. A big bank is a robot putting down treasure, or 50 or more worth, on its own nest, such as "Pirate banked a Dragon Egg (+180)" (items it just picked up from that nest don't count again). On the map, a raided nest flashes in the raider's colour with the worth taken, and a nest flashes in its owner's colour with the worth banked. A padlock on a nest means items on it are still locked (only their owner can take them), and a large ✕ outlined in black marks where a robot was destroyed, in the colour of the robot that destroyed it, with the bounty earned (such as "+50") beneath it; it fades over 800 ticks. When a hub prize is due within 1,000 ticks, a gold ring around the hub counts down to it. These events are also marked along the bottom of the worth chart: a ✕ for a kill, a short line for a raid, a dot for a big bank and a gold ◆ for a hub prize.
- **All kills, raids and big banks**, under the arena, lists every one since the start of the battle.

Below that, each robot has its own panel. At the top it says what the robot is doing (its plan note if it shows one, otherwise its latest action in words, or a red ⚠ with the error while its program is failing, over two lines if it needs them; the scoreboard then says "Program failing") and where it is (at home, out and how far from home, or on its way back), then its score, what it has banked, the worth of its loot, its load and speed (ticks per step), and its armor, weapons and shields. Under that are its event log (where moves show their coordinates), a map of what it has scanned (the robot only knows what's on this map), its inventory, and any items on the ground beneath it.

Seven sample robots are included, as scripts and as cards, each with a different style of play:
- **Gatherer** ([script](Samples/gatherer.js), [card](Samples/cards/Gatherer-v1.3.png)) explores, collects items, banks them on its nest, fights back when shot, and heads home before time runs out. It also takes unlocked items from other robots' nests (raids), and patrols for new items once it has explored everything. It's commented step by step, so it's a good starting point for your own robot.
- **Sentinel** ([script](Samples/sentinel.js), [card](Samples/cards/Sentinel-v1.5.png)) stays home, scans, and shoots any robot its latest scan found, scanning again after a miss. When shot by a robot it can't see, it fires back the way the shot came.
- **Prospector** ([script](Samples/prospector.js), [card](Samples/cards/Prospector-v1.2.png)) is a treasure hunter: it picks loot by worth against distance and weight, and hurries heavy prizes straight home. Once it has explored everything, it patrols for new items.
- **Pirate** ([script](Samples/pirate.js), [card](Samples/cards/Pirate-v1.3.png)) raids other robots' nests while their owners are away, and leaves locked nests alone.
- **Bounty Hunter** ([script](Samples/bounty-hunter.js), [card](Samples/cards/BountyHunter-v1.5.png)) arms up with the best guns it finds and hunts robots carrying loot for their bounties (but not ones on or next to their own nest, where destroying them pays nothing), going home to repair when hurt unless it's winning the fight. When shot from out of sight, it closes in the way the shot came from.
- **Bulwark** ([script](Samples/bulwark.js), [card](Samples/cards/Bulwark-v1.2.png)) stacks Armor and shields, collects close to home, and guards its nest from intruders.
- **Sprinter** ([script](Samples/sprinter.js), [card](Samples/cards/Sprinter-v1.2.png)) banks its Blaster and Armor to move almost twice as fast, grabs light treasure, and runs from other robots. It can't fight, so it dies more often.

An older experimental robot, Tobor, is at [`Code/dist/tobor.js`](Code/dist/tobor.js).

## Class tournament
For a class or a club: the workshop's **Class tournament** button opens a page where you load many robots at once (card images or `.js` scripts, from **Add robots…** or by dropping the files), as many as you like. Robots whose code has an error are listed with the line to fix and left out. Choose how many battles each robot plays (4 to 32) and how many robots share a battle (4, 3 or 2), then press **Start tournament**. Each round, the robots are shuffled into groups, so each one meets many others, and every battle is played on fixed maps without animation (about 3 seconds a battle). The standings rank the robots by average score (± its uncertainty), with wins, average place, kills, deaths and program errors, and **Save results as CSV** and **Save every battle as CSV** give files for a spreadsheet. The same robots, loaded in the same order, always get the same results. Leaving the page stops the tournament. Everything runs in your browser; nothing is uploaded.

## Robot cards
A robot card is a trading-card image of a robot that carries the robot's complete code. Save one from the workshop with **Save as card**, share the image, and anyone can load it into their workshop.

A card has two sides, saved side by side in one image.

The **front** shows:
- the robot's name (its `Program` class);
- a robot picture generated from its name and designer, so every robot looks different and keeps its picture when its code changes, in the colour of its `@colour` field (or one picked from its name and designer, so it doesn't change when you edit the code);
- trait badges: the ones in its `@traits` field, or else ones guessed from its code (such as Raider, Hunter, Guard, Treasure Seeker, Evasive, Retaliator, Collector);
- a description;
- the card ID and how much of the card the code uses.

The **back** shows the start of the code as text, above the **code strip**: the band of small shaded blocks that holds the complete code. It is compressed and protected by error correction, so a card still loads after normal JPEG re-compression, resizing, a thin border or crop, a slight tilt (up to about 3 degrees, as in a crooked photo or scan), or with only its back side. If it's damaged too badly, the workshop says so rather than loading broken code. The strip grows to fit the code, and a card holds about 14,000 bytes of compressed code, roughly 45–50 KB of JavaScript, so even large, competitive robots fit with room to spare. (Bigger robots can still battle; they just can't be saved as cards.) In the workshop, click a card to turn it over. Cards made before the two-sided design still load.

Share the image file itself where you can: sites that shrink images a lot or re-compress them heavily can damage the strip.

**Card fields.** Add these lines to the comment block at the top of your robot's code, and the card shows them in place of the comment summary:
```javascript
// @name Rusty
// @description What your robot does. It can carry on
//   over more than one line.
// @designer Your name
// @version 1.0
// @colour teal
// @traits Raider, Collector
//
```
`@name` is the robot's name in battles and on its card (up to 30 characters); without it, the name is the class name (`class Rusty extends Program`). `@traits` sets the badges on the card (up to six, separated by commas); without it, they're guessed from the code. `@colour` picks the card's colour: one of red, vermilion, orange, gold, lime, green, teal, cyan, sky, blue, indigo, violet, magenta or pink. Without it, a colour is picked from the name and designer. `@name`, `@version`, `@designer` and `@colour` are one line each; `@description` and `@traits` can go on over the following comment lines. A field the game doesn't know (such as a misspelled `@nmae`, with a suggestion), a colour that isn't on the list, a name over 30 characters, and fields written inside a `/* */` comment (which the game doesn't read) are pointed out when you load or apply the code. Leave a blank comment line (`//`) after the fields. Without them, the card shows the first comment line and any numbered list in the comment block.




## The dungeon
Each game builds a new 25×25 dungeon of rooms and corridors, **a quarter at a time**:
- Each quarter has a 5×5 **home room**, placed at random in the outer half of the quarter, with a nest spot in its middle. A robot sitting on its nest is in the middle of a room, so there is always a way around it (though `findPath` only takes it if you ask it to avoid robots; see "findPath").
- Corridors and rooms grow out from the home room at random, until the quarter has as much open ground as every other quarter.
- Inside each quarter, a short passage is dug between two open spots that are far apart by walking, so every quarter has at least one loop: there's more than one way around.
- A corridor across each middle line joins every quarter to its two neighbours, and a small **hub** room in the middle of the map is joined to every quarter, so the whole dungeon is connected, with several loops.
- Each quarter is made separately, so seeing your own quarter tells you nothing about the others.
- **Hub prizes:** in the second half of the game (every 500 ticks from tick 5,000 to 9,500), a small treasure appears on the middle tile of the hub, (12, 12), and the feed announces it. The hub is about the same distance from every nest, so every robot has an equal chance to race for it. Each prize is worth about as much as an ordinary item (roughly 18 to 40, more the later it appears), so it pays to keep moving and visit the hub, but no single prize decides the game.
- Nests are out of each other's line of sight, at least 12 steps apart, and evenly spaced: each nest's average walking distance to the others, and its distance to the hub, are within 4 steps of every other nest's.

(In the rare case that no good dungeon turns up this way, the game uses an ordinary one.) Every grid space is one of these tiles:

| Tile | Map key | Robots can enter | Robots can see/shoot through |
| ---- | ------- | ---------------- | ---------------------------- |
| Floor | `.` | Yes | Yes |
| Wall | `#` | No | No |
| Door | `+` | Yes | No |
| Nest | `@` | Yes | Yes |

A grid space can hold one robot and any number of items. At the start of each game, items are scattered on floor tiles in sets of four, one of each set in every quarter, outside the home rooms (12 items in all; 10 on an ordinary dungeon), so every quarter starts with the same loot. After that, new items keep appearing. On a quarter dungeon they come in sets of four every 2,000 ticks (at ticks 1,000, 3,000, 5,000, 7,000 and 9,000): the same item, worth the same, appears at the same moment somewhere in each quarter, often inside the home room. On an ordinary dungeon one new item appears anywhere on the floor every 500 ticks.

## Time and movement rules
- **Game length.** The game lasts 10,000 ticks. `gameTime` **counts down** from 10,000 to 0, so `myData.gameTime` is also the time you have left. A bigger `gameTime` means earlier, not later.
- **Turns.** A robot does one action at a time. Most actions take a number of ticks equal to the robot's **action time**, which is its total **bulk**. The program is called again on the tick after the action finishes, so a robot with an action time of 10 gets a new turn every 11 ticks. `Say` finishes at once, so the program is called again on the next tick.
- **Bulk.** A bare robot has a bulk of 4, and every item it carries (equipped or not) adds its own bulk. A robot with its three starting items has an action time of 11, so it gets a new turn every 12 ticks.
- **Moving.** `Move` takes one step toward its target, along a straight line. It doesn't find a way around walls: if the next tile on that line is a wall, the robot bumps into it and stays put. Use `findPath` (below) to get a route around obstacles. Diagonal steps take about 1.4 times as long.
- **Meeting other robots.** If the next tile has a robot on it, the move fails (`lastAction` says which robot blocked it), unless that robot is stepping into your tile at the same time. Then the two robots swap places, so robots meeting head-on in a corridor can always get past each other. The swap happens when the slower of the two moves finishes.
- **Your own nest.** A robot stepping onto its own nest always gets in: if another robot is standing on it, the two swap places (the owner's log says "Takes back its nest from …", the other's "Pushed off …'s nest"). So no robot can lock another out of its nest by parking on it.
- **Ties.** Actions that finish on the same tick happen in a random order, so no robot always goes first.
- **Failed actions.** If an action can't be started (for example, equipping an item you don't have), nothing is queued and the program is called again on the next tick. `lastAction` says why.
- **Memory.** Your map only updates when you scan, except the tile you're standing on: after you take or drop an item, or try to take one, your `itemMap` for that tile shows what's really there. New items keep appearing all game, so once your robot has explored everything, it should keep going back to look at places it last scanned long ago (`myData.scanTime` says when you last saw each tile). A robot that just waits at home never sees them.

## Robots
Every robot starts with:

| Stat | Value |
| ---- | ----- |
| Worth | 10 |
| Bulk | 4 |
| Max items carried | 8 |
| Max items equipped | 4 |
| Passable terrain | Floor, Door, Nest |

Each robot also starts with a **Blaster**, **Scanner** and **Armor** in its inventory. These items are **not equipped** at the start, so a robot's program should equip them before it scans or fights.

A robot's stats are its base stats plus the stats of all its equipped items. Worth and bulk are the exception: every carried item counts toward them, equipped or not.

## Items
| Item | Worth | Bulk | Effect when equipped |
| ---- | ----- | ---- | -------------------- |
| Scanner | 10 | 3 | Scan range +4 |
| Blaster | 20 | 2 | Thermal attack +4 |
| Railgun | 25 | 4 | Kinetic attack +6 |
| Ion Gun | 15 | 1 | ElectroMagnetic attack +3. Each hit also slows the target's current action. |
| Thermal Shield | 8 | 1 | Thermal shield +4 |
| Kinetic Shield | 8 | 1 | Kinetic shield +4 |
| EM Shield | 8 | 1 | ElectroMagnetic shield +3. Also makes the robot immune to the Ion Gun's slow. |
| Armor | 6 | 2 | 60 armor points, which absorb damage of every element |

**Treasure** has no use, but it's worth a lot. Each kind trades worth against bulk, so a robot must decide whether a heavy prize is worth the slow walk home:

| Treasure | Worth | Bulk |
| -------- | ----- | ---- |
| Ancient Coin | 12 | 0 |
| Pearl Necklace | 18 | 1 |
| Ruby | 25 | 1 |
| Meteorite Shard | 35 | 3 |
| Crystal Skull | 45 | 2 |
| Jeweled Crown | 55 | 2 |
| Golden Statue | 60 | 5 |
| Ancient AI Core | 70 | 1 |
| Dragon Egg | 90 | 6 |

**New items keep appearing** all game (on the usual quarter dungeon, in sets of four every 2,000 ticks; on an ordinary dungeon, one every 500 ticks: see "The dungeon"), and they're worth more the later they appear: an item's worth (in the table) is multiplied by 1 + 2 × the fraction of the game gone, so items appearing near the end are worth almost three times as much. Later items are also more often treasure (from 10% of new items at the start to 60% at the end), and later treasure is more often one of the valuable kinds (early on, every kind is equally likely). Treasure is marked with a gold diamond on the spectator map, and its data has `isTreasure: true`.

Every robot starts with a Blaster, a Scanner and Armor. The other items are only found in the dungeon.

Without an equipped Scanner, a robot's scan range is 0, and `Scan` fails with `no Scanner equipped`.

Each item is defined as its own subclass of `Item` in [`Code/src/items.ts`](Code/src/items.ts). To add an item, create a new subclass there and add it to the item list in `Code/src/world_data.ts`. To add a treasure, add a `[name, worth, bulk]` entry to the treasure list there.

## Fighting
There are three damage elements: **Kinetic**, **Thermal** and **ElectroMagnetic**. Each robot has an attack and a shield value for each element, and one pool of **armor** points that absorbs damage of every element.

An attack travels in a straight line toward the target position and hits the first robot in its path. Walls and doors block it, but a robot standing in a doorway can still be hit. There is no range limit. A straight line between two tiles can slip past a corner one way but not the other, so if the line is blocked, the shot also tries the line traced back from the target: a robot can hit another exactly when the other could hit it from where it stands.

**When shots land.** Like every action, an attack takes the attacker's action time. The shot is fired when the action *finishes*, along the line from where the attacker is then to the target position you gave. A target that has moved away by then is missed, so a moving robot is harder to hit than one standing still. Aim where a robot will be, or fire at robots that are busy with a long action.

An attack fires all of the attacker's equipped weapons at once:
1. For each element, the defender's **shield** for that element blocks part of the attack, but never more than half of it (rounded up). Every hit does some damage, and a second shield of the same element only helps against stronger attacks.
2. The damage of all elements is added up, and the defender's equipped **armor** absorbs it. Armor wears down by the amount it absorbs, so it eventually runs out. With several Armor items, the first one wears out before the next is used.
3. If any damage gets past the armor, the defender is destroyed. It drops all of its items where it stood and is removed from the map.
4. **ElectroMagnetic** damage also slows the defender: its current action takes 1 tick longer for each point of EM damage. Each action can only be slowed once, however many EM hits land during it, and a robot with an EM Shield equipped can't be slowed at all.

Because damage adds up, carrying two different weapons works. Because shields only work against their own element, it pays to check an enemy's shields (they show up when you scan it) and fire weapons they don't block. Shields, in turn, are the counter to an enemy that doubles up on one weapon type: a Thermal Shield halves the damage of two Blasters, and an EM Shield also stops the Ion Gun's slow. Some examples:

| Attacker | vs Armor | vs Armor + Thermal Shield | vs Armor + Kinetic Shield |
|---|---|---|---|
| Blaster | 16 hits | 31 hits | 16 hits |
| Railgun | 11 hits | 11 hits | 21 hits |
| Blaster + Railgun | 7 hits | 8 hits | 9 hits |
| Blaster + Blaster | 8 hits | 16 hits | 8 hits |

Both robots are told about every hit:
- The attacker's log shows the damage it did, and its missed shots.
- The defender's log shows "Hit by" and the damage taken. Its `lastHit` record says who fired and roughly which way the shot came from (`direction`, one of eight compass directions). It also says exactly where from, but only if the attacker was within the defender's scan range; otherwise `from` is `null`.

While a robot stands on its nest, each equipped Armor item repairs by 1 point every 15 ticks, up to its original 60.

A destroyed robot respawns 500 ticks later at its nest. If another robot is standing on the nest, that robot is pushed off to the nearest free tile, so it can't grab the nest's items the moment their owner comes back. It comes back with a fresh starting kit (Blaster, Scanner and Armor), already equipped. The kit is worth 0 points, so destroying a respawned robot can't be farmed for score. Items it banked on its nest are still there to pick up again: while a robot is destroyed, its nest is **locked**, and nobody can take items from it until it respawns.

For 100 ticks after respawning, a robot is **protected**: a shot aimed at it does no damage and doesn't set its `lastHit`, and shots aimed past it fly straight through. The protection ends early if the robot attacks.

## Scoring
The tile where a robot starts becomes its **nest**. A robot's score is:

- the worth of all items lying on its nest, plus
- the robot's own worth (base worth plus everything it's carrying), if it is standing on its nest. Other robots standing on your nest don't add to your score, plus
- its **bounties**: destroying a robot earns 40% of the worth it was carrying (rounded). A robot carrying only its worthless respawn kit earns no bounty, so killing freshly respawned robots doesn't pay. Neither does destroying a robot on its own nest: everything it carried falls onto its own pile, so it loses nothing to the attacker.

Scores are shown live in each robot's panel. When time runs out, the winner (or a tie) is announced at the top of the screen.

Starting positions are fair. Each nest is in the middle of its own quarter's home room, and every quarter has the same amount of open ground and the same starting loot (see "The dungeon"). Two robots get opposite quarters, and three get three of the four. (On an ordinary dungeon, the nests are placed as far apart as possible, out of each other's line of sight.) They're then handed out to the robots in random order, so no seat gets a better spot.

**Freshly banked items are locked.** An item put down on a nest can only be taken by the nest's owner for the next 1,200 ticks. After that, anyone standing on the nest can take it (a raid). This stops loot from bouncing straight back and forth between rival nests. Picking an item up and putting it down again starts its 1,200 ticks over.

## Tutorial
Seven tutorial robots teach robot programming one idea at a time. Each is a complete robot that plays a full game, and each adds one idea to the one before (lesson 0 is written without a class, for students new to JavaScript), with notes at the top of its code explaining the new idea and suggesting things to try. Load them from the **Tutorial lessons** menu in the workshop, or read them in [`Samples/tutorial`](https://github.com/darozak/Advolition/tree/main/Samples/tutorial).

| Lesson | What it adds | Mean score |
|---|---|---|
| [0. First steps](Samples/tutorial/lesson0-first-steps.js) | Plain JavaScript before classes: variables, an array of places, a `for` loop, `if`/`else` and a function of your own. It visits four corners and goes home near the end. | 12 |
| [1. Explorer](Samples/tutorial/lesson1-explorer.js) | The game loop: `run`, `myData` and actions. Equip, scan, and walk to the edge of what you've seen. | 3 |
| [2. Collector](Samples/tutorial/lesson2-collector.js) | Scoring: take items, carry them home, and drop them on your nest. | 212 |
| [3. Patroller](Samples/tutorial/lesson3-patroller.js) | Memory: new items keep appearing, so keep revisiting the places you saw longest ago. | 315 |
| [4. Timekeeper](Samples/tutorial/lesson4-timekeeper.js) | Time: be home with your loot when the game ends, and only start trips you can finish. | 344 |
| [5. Survivor](Samples/tutorial/lesson5-survivor.js) | Danger: remember where you were shot from, fight back only when you'd win, and otherwise run home. | 410 |
| [6. Strategist](Samples/tutorial/lesson6-strategist.js) | Locks: raid unlocked nests, re-lock your own pile, and race for hub prizes. | 472 |

(Mean score over 32 games against Gatherer, Prospector and Bounty Hunter, every robot in every seat.) Lesson 6 is a good robot to make your own. The workshop's **New robot** template scores between lessons 5 and 6, with steps in the same style.

## Programming your robot
A program file must define a class that extends `Program`, give it a `run` method that takes the robot's scan data and returns an action, and end with an expression that creates an instance of the class. (A plain `function run(myData)` works too: see below. Robots can also be written in Python: see "Python robots".)

Here is the most basic "Hello world!" program:
```javascript
class MyProgram extends Program {
    run(myData) {
        return new Say('Hello world!');
    }
}
new MyProgram();
```

The same program instance is used for the whole game, so it can keep state in its own fields between calls.

A program can also be one plain function called `run`, with no class (as in tutorial lesson 0). Variables declared outside it keep their values between turns, and `show(target, note)` works without `this.`:
```javascript
let turns = 0;
function run(myData) {
    turns = turns + 1;
    return new Scan();
}
```

Here is a slightly more useful start:
```javascript
class Starter extends Program {
    constructor() {
        super();
        this.queue = [new Equip('Scanner'), new Equip('Blaster'), new Equip('Armor')];
    }

    run(myData) {
        if (this.queue.length > 0) return this.queue.shift();
        return new Scan();
    }
}
new Starter();
```

The method must be called `run`, all in small letters: a program whose class has no `run` method of its own (say, `Run`) can't battle, and the workshop says why.

If a program throws an error, that robot does nothing for that turn and the error appears in its log. If a file has an error or doesn't end by creating the program, that robot is left out of the game and a message explains why.

### The sandbox
Each program runs in its own sandbox (a Web Worker), separate from the game and from the other robots' programs.
- A program can use `Program`, `Vector`, the action classes below, `findPath` and the other helpers (see "Helpers"). It can't see the game, the page, or other programs. The only information it gets is the `myData` passed to `run`.
- Programs can't talk to each other or reach the network: browser features such as `fetch`, `BroadcastChannel`, `indexedDB` and `Worker` are removed from the sandbox.
- If a program throws an error, its robot does nothing that turn and the error goes in its log.
- `console.log` output appears in the browser's developer console.
- A program has 1 second to load and 1 second to choose each action. If it takes longer, it is stopped and its robot does nothing for the rest of the game.
- Each tick waits until every program that is choosing an action has answered, so a slow program slows the whole game.

## Actions
A program's `run` method returns one of these:

| Action | What it does |
| ------ | ------------ |
| `new Move(target)` | Moves one step toward the `target` Vector. If the next tile isn't passable or another robot is standing on it, the robot stays put, unless that robot is stepping into its tile, or the tile is the moving robot's own nest, in which case they swap places. |
| `new Scan()` | Updates the robot's map within its scan range. Walls and doors block line of sight. |
| `new Take(itemName, index?)` | Picks up the named item from the robot's tile, if it has room. If there are several, it takes the most valuable one it may take. Items on the nest of a destroyed robot can't be taken until it respawns, and items put down on a nest in the last 1,200 ticks can only be taken by its owner. |
| `new Drop(itemName, index?)` | Drops the named item onto the robot's tile. |
| `new Equip(itemName, index?)` | Equips the named item (you can also pass the item itself, such as `new Equip(me.items[2])`). If this goes over the limit of 4, the item equipped longest ago is unequipped. |
| `new Unequip(itemName, index?)` | Unequips the named item. |
| `new Attack(target)` | Attacks along a straight line toward the `target` Vector. |
| `new Say(message)` | Writes a message (up to 200 characters; the rest is cut off) to the robot's log, and shows its first 60 above the robot in the arena. It finishes at once, so the program is called again on the next tick. |

**Choosing which copy.** With several items of the same name, `Drop` and `Equip` use an unequipped one and `Unequip` an equipped one. To pick a particular copy, add its index: its place in your inventory (`myData.robots[myData.myID].items`) for `Drop`, `Equip` and `Unequip`, or its place in your tile's list (`myData.itemMap[x][y]`) for `Take`. The item at that index must have the name you give, or the action fails. For example, to equip your freshest Armor:
```javascript
const items = myData.robots[myData.myID].items;
let best = -1;
items.forEach((item, i) => {
    if (item.name === 'Armor' && !item.isEquipped && (best < 0 || item.stats.armor > items[best].stats.armor)) best = i;
});
if (best >= 0) return new Equip('Armor', best);
```
Indexes change when items move (equipping moves an item to the front of the inventory, and unequipping to the back), so work them out on the turn you use them.

Positions use the `Vector` class: `new Vector(x, y)`. `Move` and `Attack` targets are rounded to the nearest whole tile. It has helpers such as `add`, `subtract`, `isEqualTo`, `getDistanceTo` and `getPathTo` (the straight line a move or shot follows, ignoring walls).

### findPath
`findPath(myData, target, allowUnknown, avoidRobots)` returns the quickest walking route from your robot to `target`, as a list of steps, using what your robot knows about the map. It returns an empty list if there's no known route. If `target` isn't a position `{x, y}` (for example `undefined`), it throws an error that says so.
- Scanned walls are avoided. Unscanned tiles are avoided too, unless `allowUnknown` is `true`.
- Other robots are only avoided if `avoidRobots` is `true`: then any tile where you saw another robot in the last 200 ticks counts as blocked, except `target` itself (robots seen longer ago have probably moved on). Without it, a route can lead straight through a robot standing still, such as one sitting on its nest, and your moves will bump into it.
- Walk the route one step at a time: `new Move(findPath(myData, target)[0])`. A good habit is to try `findPath(myData, target, false, true)` first and fall back to `findPath(myData, target)` if it finds no route.

## Helpers
Besides `findPath`, every program can call these built-in helpers. They only use what your robot knows (`myData`), so they never reveal anything it hasn't seen, and they take no game time. The **Helpers** button in the workshop lists them with examples to copy. The template uses most of them.

In the examples, `me` is `myData.robots[myData.myID]` and `home` is `new Vector(me.nest.x, me.nest.y)`.

### Getting around
| Helper | Returns |
|---|---|
| `walkingDistance(myData, target, allowUnknown?)` | Steps to `target` by the quickest known route (a diagonal step counts 1.41), or `Infinity`. With `allowUnknown`, if there's no known route, it counts on the tiles you haven't seen being open. |
| `ticksToReach(myData, target, allowUnknown?)` | About how many ticks the walk takes at your current bulk: steps × (bulk + 1). Without `allowUnknown` it's `Infinity` when you haven't scanned a way there yet, and `anything < Infinity` is always true, so pass `true` when you compare it with a time, such as `due < ticksToReach(myData, hub, true)`. |
| `timeForTrip(myData, target, extraBulk = 0)` | About how many ticks a trip to `target` and then back home takes, by the known route if there is one. `extraBulk` adds the bulk of what you'll pick up there (`item.stats.bulk`) to the way back, since carrying more slows you down. Late in the game, only set off if `timeForTrip(myData, target, item.stats.bulk) * 1.3 + 100 < myData.gameTime`, or the robot may not get home in time. |
| `distanceMap(myData, from, allowUnknown?)` | Walking distances from `from` to every tile, as `distances[x][y]` (`Infinity` where there's no known route). Use it instead of calling `walkingDistance` for many tiles. |
| `nearestTile(myData, test, allowUnknown?)` | The closest tile, by walking distance, for which `test(x, y)` is true, or `null`. |
| `canWalk(myData, x, y)` | `true` if you've scanned the tile and can walk on it. |

### Exploring
| Helper | Returns |
|---|---|
| `isFrontier(myData, x, y)` | `true` for a walkable tile next to one you've never scanned: a place to explore from. |
| `isStale(myData, x, y, age = 1000)` | `true` for a walkable tile you last scanned more than `age` ticks ago. |
| `patrolTarget(myData, age = 1000)` | Where to look next once everything is explored: the nearest stale tile, or else the tile you saw longest ago. New items keep appearing, so a robot that stops looking misses them. |

```javascript
const edge = nearestTile(myData, (x, y) => isFrontier(myData, x, y));
const target = edge || patrolTarget(myData);
```

### Items
| Helper | Returns |
|---|---|
| `findItems(myData, options?)` | Every item you know of and could go and take, best first, as `{ pos, item, steps, value }` where `value` is worth per step. Items on your own nest, locked items and items you can't reach are left out. Options: `minWorth` (default 1), `raid` (default `false`; `true` includes unlocked items on other robots' nests), `maxSteps`, `avoid`, a function `(x, y)` that returns `true` for tiles to stay away from, and `memory`, your `Memory`: tiles where a `Take` failed in the last 300 ticks are skipped. `canTake` goes by what you last saw, so it can't know that a nest's owner was destroyed since; passing `memory` stops your robot from trying again and again. `minWorthPerBulk` leaves out items worth less than that per point of bulk: heavy, cheap gear slows the walk home, which matters late in the game. For scale, per point of bulk: Scanner and Armor are worth about 3, a Railgun about 6, the shields 8, a Blaster 10, and every treasure 11 or more. So 3 or less leaves nothing out, 4 leaves out Scanners and Armor, 7 also Railguns, and 11 keeps only treasure. |
| `bestItem(myData, options?)` | The first entry of `findItems`, or `null`. |
| `canTake(myData, x, y, item)` | `true` unless the lock rules stop you taking `item` from that tile, as far as you know: it was put down on another robot's nest less than 1,200 ticks ago, or that robot is destroyed. |
| `lootItems(myData)` | The items you carry but haven't equipped. |
| `carriedWorth(myData)` | Their total worth. |
| `nestOwner(myData, x, y)` | The ID of the robot whose nest is there (once you've scanned that robot), or -1. |
| `expiringItems(myData, withinTicks = 250, minWorth = 10)` | Items on your own nest whose lock runs out within `withinTicks` (or has already run out), most valuable first, as `{ item, index }`. Items whose lock lasts until the game ends are left out, since they're safe already. See "Defending your nest" below. |
| `nestUnlockIn(myData, minWorth = 10)` | Ticks until the first item (worth at least `minWorth`) on your nest unlocks and can be raided: 0 if one already has, `Infinity` if none would. |

```javascript
const best = bestItem(myData, { minWorth: 10, memory: this.memory });
if (best) return new Move(findPath(myData, best.pos)[0]);
```

**Defending your nest.** Items you bank are locked for 1,200 ticks; after that, any robot standing on your nest can take them. Picking an item up and putting it down again starts its lock over. So while you're home, re-lock the valuable items whose lock is about to run out. Use the item's index, so you take that exact copy (`Take` without an index takes the most valuable copy, which may be one that's still locked for ages):
```javascript
if (atHome && me.items.length < me.stats.maxCarry) {
    const e = expiringItems(myData)[0];
    if (e) return new Take(e.item.name, e.index);   // drop it again on your next turn
}
```
You can only re-lock while you're home, so a robot that's away a lot still gets raided. `nestUnlockIn(myData)` says when the first lock runs out; come home before then if the pile is worth guarding:
```javascript
if (!atHome && nestUnlockIn(myData) < ticksToReach(myData, home) + 50) { /* head home to re-lock the pile */ }
```

### Other robots and fighting
| Helper | Returns |
|---|---|
| `otherRobots(myData, maxAge?)` | The other robots you've seen that are still alive, each with `age`: ticks since you last saw it (its position may have changed since). `maxAge` keeps only recent sightings. Even a robot your last scan found is a turn old by your next turn (about your ticks per step, often 10–20), so use a `maxAge` of 30 or more for "seen in my latest scan"; `otherRobots(myData, 0)` finds nothing. |
| `isOnOwnNest(robot)` | `true` if `robot` is on its own nest, where its armor repairs and destroying it earns no bounty. |
| `canHit(myData, target)` | `true` if a shot at `target` would get there as far as your map shows: no known wall, door or other robot in the way (checked both ways, as the game does). |
| `hitDamage(myData, attacker, defender)` | The damage one hit from `attacker` does to `defender`, after shields. |
| `duel(myData, other)` | How a stand-up fight with `other` would go if you both started firing now: `{ iWin, myHits, theirHits, myTicks, theirTicks }`. `iWin` is `true` if you'd destroy it first. It uses `other` as you last saw it. |

**`Memory`** remembers where you were shot from, so you can fight back or keep away, where a `Take` failed, and raids on your nest. Make one in your constructor and update it at the start of every `run`:
```javascript
constructor() { super(); this.memory = new Memory(); }
run(myData) {
    this.memory.update(myData);
    if (this.memory.wasJustHit(myData)) { /* fight back or run */ }
    const best = bestItem(myData, { avoid: (x, y) => this.memory.isDangerous(myData, x, y) });
    ...
}
```
- `wasJustHit(myData, ticks = 30)`: hit in the last `ticks` ticks.
- `recentShots(myData, forTicks = 1500)`: the shots at you in that time, newest first, as `{ pos, time, attackerID }`. When the shooter was out of scan range, `pos` is a guess 4 tiles away in the direction the shot came from.
- `isDangerous(myData, x, y, radius = 4, forTicks = 1500)`: `true` within `radius` tiles of a recent shot's `pos`.
- `takeFailedAt(myData, x, y, forTicks = 300)`: `true` if a `Take` failed on that tile in the last `forTicks` ticks (the item was locked, or gone). Pass `memory: this.memory` to `findItems` or `bestItem` to skip such tiles.
- `wasRaided(myData, forTicks = 1500)`: `true` if you noticed a raid on your nest in the last `forTicks` ticks.
- `recentRaids(myData, forTicks = 1500)`: those raids, newest first, as `{ time, items, worth }` (`items` is a list of item names). You only see your nest's pile when you stand on it or scan it, so a raid is noticed then, when items you didn't take yourself are missing, which may be a while after it happened.

If you call a helper with the wrong kind of argument, it throws an error that says so, such as `duel: expected a robot (from otherRobots or myData.robots), not an ID, got 1`. Your robot's log shows it with the line number.

### Timing
| Helper | Returns |
|---|---|
| `ticksUntilNewItems(myData)` | Ticks until the next set of new items appears, or -1 if there are no more. |
| `ticksUntilHubPrize(myData)` | Ticks until the next hub prize, or -1. |
| `hubCenter(myData)` | The middle tile of the hub, where prizes appear, or `null` if there's no hub. |

`myData.rules` holds the game's settings and schedule: `duration`, `freshBankLock`, `respawnDelay`, `respawnProtection`, `bountyShare`, `maxShieldBlock`, `nestRepairInterval`, `newItemTimes` and `hubPrizeTimes` (each a list of `gameTime` values, which count down), and `hub` (`{x, y}` or `null`).

### Showing your robot's plan
`this.show(target, note)`, called inside your program's `run`, tells the arena what your robot is up to. With **Show plans** ticked, the arena draws the route from your robot to `target` (as far as your robot knows the way) and `note` above it, such as `this.show(best.pos, 'Ruby')` or `this.show(home, 'home')`. The plan stays until you call `show` again; `this.show(null)` clears it. Notes longer than 40 characters are cut short with an ellipsis. If `target` isn't a position on the map, the robot's log says so (once). It only changes what spectators see, not how the game plays. The template and the tutorial lessons call it in their `goTo` method.

## Python robots
Robots can also be written in Python. A Python robot is a file with a function `run(my)` that returns one action each turn, using the `advolition` library:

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
    return go_to(my, explore_target(my), 'explore')
```

- **Getting started:** the **Tutorial lessons** menu in the workshop has three Python robots: lesson 0 (first steps), a first robot built from one-line steps, and lesson 6 (Strategist). The lesson 0 and lesson 6 versions play exactly like the JavaScript lessons. **New Python robot** on a slot starts a complete robot in numbered steps (it plays like the JavaScript **New robot**). The **Helpers** panel has a **Python** button that shows every helper with its Python name and a Python example; it opens in Python when the robot you're editing is Python. Python robots battle, Test against, save as cards and scripts (`.py`), and play in the class tournament like any other robot, and they can play in the same battle as JavaScript robots.
- **Names:** every helper has a Python name in snake_case with the same arguments (`find_path`, `best_item(my, min_worth=10, raid=True)`, `duel(my, robot).i_win`, `Memory()` with `memory.was_just_hit(my)`). Actions don't need `new`: `Scan()`, `Move(step)`, `Take(item)`. `show(target, note)` shows the plan. Python adds one-line steps for common jobs: `gear_up`, `bank`, `pick_up_here`, `relock`, `fire_back`, `go_to`, `explore_target`, `has_time` and `time_to_go_home`. The full list is in [Python/README.md](Python/README.md).
- **The game data** reads either way, `my['gameTime']` or `my.gameTime`, with the game's own field names (camelCase, as in "myData" below). Positions can be `Pos(3, 4)`, a tuple `(3, 4)` or a position from the game data, and compare by tile: `here(my) == home(my)`.
- **Positions** unpack and add like tuples: `x, y = here(my)`, `x, y = me(my).pos`, `Pos(3, 4) + (1, 0)`; `p.neighbors()` lists the 8 tiles around `p`. Helpers that return a position (`explore_target`, `hub_center`, `nearest_tile`, the steps of `find_path`) return a `Pos`.
- **Robots you haven't seen:** `my['robots'][i]` is `None` for a robot you haven't scanned yet.
- **Reading a lot of data:** each read of the game data goes through to the game. To go through the whole map, copy it first: `grid = to_py(my['tileMap'])` makes plain Python lists (and `to_py` of anything else makes plain dicts and lists).
- **`print(...)`** writes a line in your robot's log under the arena (`Prints: ...`, at most 3 lines a turn), and in Download logs.
- **Variables** made outside `run` keep their values between turns. To change one inside `run`, write `global turns` first.
- **Mistakes caught at Apply:** a step or action that isn't returned (`go_to(my, home(my))` on its own line, or `action` alone), `new Scan()` (Python has no `new`), wrong-case field and item names (`maxcarry`, `'scanner'`).
- **Card fields** go in `#` comment lines at the top: `# @name Sparky`, `# @designer Ada`.
- **Errors** show the line, as for JavaScript, with Python's own message (such as `NameError: name 'bestitem' is not defined. Did you mean best_item?`).
- **Speed:** Python starts the first time a Python robot battles, which takes a few seconds (longer the very first time, while the browser downloads it: about 6 MB). It then stays ready for the next battle with the same code. A Python robot's turns take about twice as long as JavaScript's, so battles with Python robots run a little slower. Code you write yourself in Python runs much slower than in JavaScript, so heavy loops reach the 1-second limit per turn sooner.

## Debugging your robot
- **The on-screen log** shows each robot's last 10 events. The same event repeated in a row is shown once with a count, such as `Scans the area ×12`.
- **Download logs** saves every robot's complete log for the game as a text file. If your robot calls `this.show`, its notes are in there too, as `Plan:` lines each time the note changes, so you can read back what it meant to do.
- **One clock.** Everything on screen and in the downloaded logs shows ticks counted up from the start of the game. Only the "Time left" label at the top counts down. (In your program, `gameTime` and the times in your own log still count down.)
- **Failed actions are logged** too, for example `Take failed: no Railgun here`, so a robot stuck retrying something shows it in its log.
- **Errors show their line.** Pressing **Apply changes** (or loading a script or card) checks the code and points to the line of any syntax error, selecting it in the editor. For a missing `}`, which the browser only notices far below, it points to the first `}` that doesn't line up with the block it closes. Then a short trial run catches errors that only happen while the code runs, and actions the game can't use. Errors your program throws while running are logged with their line number, such as `Program error on line 42: Cannot read properties of null (reading 'pos')`.
- **`lastAction`**, in your own `myData.robots[myData.myID]`, tells your program how its last action turned out. For example: `{ command: 'take', status: 'failed', reason: 'inventory full' }`. Failed actions and invalid return values show up here too, so check it when your robot seems stuck.
  Possible failure reasons:

  | Command | Reasons |
  |---|---|
  | `move` | `blocked by Wall` (or another tile name), `blocked by <robot name>`, `already there` (a move to the tile you're on) |
  | `attack` | `missed`, `blocked by Wall` (or Door), `target is protected`, `can't attack your own tile` |
  | `scan` | `no Scanner equipped` |
  | `take` | `no <item> here`, `no <item> at index <n>`, `inventory full`, `nest is locked while its owner is destroyed`, `<item> was banked too recently` |
  | `drop`, `equip`, `unequip` | `has no <item>`, `has no <item> at index <n>` |
  | `equip` | `<item> is already equipped` |
  | `unequip` | `<item> isn't equipped` |
  | `say` | `nothing to say` (the message isn't text, or is empty) |
  | any | `unknown command "<command>"`, `not a valid action: <why>` (such as `Move takes one position…`), or the error message if `run` threw an error |
- **`lastHit`** tells you who last shot you, and from where if they were within your scan range.
- **`console.log`** (in Python, `print`) writes a line in your robot's log under the arena, as `Prints: ...` (at most 3 lines a turn), and in Download logs.

## myData
`run` receives a fresh copy of the robot's scan data each time. Because it is a copy, positions inside it are plain `{x, y}` objects without `Vector` methods. Use `new Vector(p.x, p.y)` if you need them.

### ScanData
| Field | Type | Description |
| ----- | ---- | ----------- |
| `gameTime` | number | Ticks left in the game. |
| `myID` | number | This robot's ID. Use `robots[myID]` for its own data. |
| `mapSize` | Vector | The width and height of the map. |
| `tileMap[x][y]` | number | The tile ID at x, y, or -1 if it hasn't been scanned. |
| `tiles[n]` | Tile | Details for tile ID `n`. |
| `itemMap[x][y]` | Item[] | Items seen at x, y as of the last scan there. |
| `robotMap[x][y]` | number | The ID of the robot seen at x, y, or -1 for none. |
| `robots[n]` | RobotData | What this robot knows about robot `n`. Its own entry is always current. Others are as of the last time they were scanned, and `undefined` until then. |
| `robotCount` | number | How many robots are in the game. Robot IDs run from 0 to `robotCount - 1`. |
| `rules` | object | The game's settings and schedule (see "Helpers"). |
| `scanTime[x][y]` | number | The `gameTime` when x, y was last scanned, or -1 if it hasn't been scanned. |

### What you can see about other robots
Scanning a robot shows its current position, nest, name, ID, whether it's alive, its stats (including its attack, shields and armor left), its inventory, and when it was destroyed or last respawned. You don't see its log, `lastAction` or `lastHit`: in another robot's data those are always empty. Your own entry, `myData.robots[myData.myID]`, always has everything.

### RobotData
| Field | Type | Description |
| ----- | ---- | ----------- |
| `robotID` | number | The robot's ID. |
| `name` | string | The robot's display name. |
| `isAlive` | boolean | False once the robot has been destroyed. |
| `pos` | Vector | Current position. |
| `nest` | Vector | Home tile position. |
| `stats` | Stats | Current stats: base plus equipped items, with worth and bulk counting all carried items. |
| `baseStats` | Stats | Stats with no items equipped. |
| `items` | Item[] | Inventory. Equipped items come first. |
| `lastScan` | number | The `gameTime` when this data was recorded. |
| `deathTime` | number | The `gameTime` when the robot was last destroyed, or -1 if it never has been. It respawns 500 ticks later (at `deathTime - 500`, since `gameTime` counts down). |
| `protectedUntil` | number | While `gameTime` is greater than this, the robot has just respawned and is protected. `Infinity` when it isn't protected. |
| `lastAction` | object or null | How the robot's last action turned out: `command`, `status` (`'done'` or `'failed'`), `reason` (why it failed) and `time`. |
| `lastHit` | object or null | The last time this robot was hit: `attackerID`, `attackerName`, `from` (the attacker's position, or `null` if it was beyond this robot's scan range), `direction` (a Vector whose `x` and `y` are each -1, 0 or 1: roughly which way the shot came from), `time` and `damage` (per element, after shields). `null` until it is first hit. |

### Stats
Arrays indexed by element use 0 = Kinetic, 1 = Thermal, 2 = ElectroMagnetic.

| Field | Type | Description |
| ----- | ---- | ----------- |
| `worth` | number | Value counted toward the score. |
| `bulk` | number | Weight. A robot's total bulk is its action time. |
| `attack[e]` | number[] | Damage dealt per element. |
| `shield[e]` | number[] | Damage blocked per element. |
| `armor` | number | Armor points, which absorb damage of every element. Wears down when used. |
| `scanRange` | number | How far a scan reaches. |
| `maxCarry` | number | Maximum items carried. |
| `maxEquip` | number | Maximum items equipped. |
| `permissiveTerrain` | string[] | Tile names the robot can move onto. |

### Item
| Field | Type | Description |
| ----- | ---- | ----------- |
| `name` | string | Item name, used by `Take`, `Drop`, `Equip` and `Unequip`. |
| `stats` | Stats | What the item adds when equipped. |
| `isEquipped` | boolean | True if the item is equipped. |
| `isTreasure` | boolean | True for treasure, which does nothing but is worth a lot. |
| `lockedUntil` | number or missing | Only on items lying on a nest, put down in the last 1,200 ticks: until `gameTime` falls to this value, only the nest's owner can take the item. |

### Tile
| Field | Type | Description |
| ----- | ---- | ----------- |
| `name` | string | `Floor`, `Wall`, `Door` or `Nest`. |
| `key` | string | The map character for the tile. |
| `transparent` | boolean | True if scans and attacks can pass through. |

## What changed for robot programs
Rule changes sometimes change the data your program gets. Robots saved as cards keep their old code, so check this list if a robot that used to work starts logging program errors.

- **Robots can be written in Python** (see "Python robots"), with the `advolition` library.
- **`console.log` (and Python's `print`) writes to the robot's log** under the arena, at most 3 lines a turn, instead of only the browser's developer console.
- **Python library 1.1:** `my['robots'][i]` is `None` for a robot not seen yet (it raised an error, which made `fire_back` fail); positions from the game unpack as `x, y`; helpers that return a position return a `Pos`; `find_path` returns a plain list of `Pos`; new: `to_py`, `Pos` arithmetic and `neighbors()`, `len()` of game objects, and `index`/`count` on game lists. The Python starter robot now goes home when its hands are full.
- **A plain `function run(myData)` works**, without a class (see tutorial lesson 0). `show` can then be called without `this.`.
- **A class without a `run` method is an error that says so** (such as `Run` written with a capital R), instead of the robot quietly doing nothing.
- **"Program stopped" counts as an error** in Test against, and its failed actions after that aren't counted.
- **Apply warns about likely mistakes** that aren't errors: wrong-case names such as `new drop(...)` or `me.stats.maxcarry`, an action without `new`, and an item name that isn't in the game (such as `'Blastor'`).
- **`expiringItems` leaves out items whose lock lasts until the game ends**, so a robot that re-locks its pile stops doing it when it no longer helps.
- **Bounty Hunter is named "Bounty Hunter"** in battles (it was "BountyHunter", its class name); its version is now 1.5.
- **`Take`, `Drop`, `Equip` and `Unequip` accept an item** as well as its name, such as `new Equip(item)`.
- **`findPath` checks its target.** A target that isn't a position `{x, y}` is an error that says so, instead of a confusing error further in.
- **Test against gives the same result for the same code.** A trial run in the workshop used to run alongside the first test battle and change its random numbers. Results from before this change may differ a little.
- **`lastAction.reason` for an action the game can't use** is now `not a valid action: ` followed by why, so compare with `startsWith('not a valid action')`.
- **Colours.** A robot without `@colour` gets a colour from its name and designer instead of its whole code, so it may look different from before, but no longer changes when you edit it.

- **`// @name`** in a robot's code sets the name it uses in battles and on its card, so you can rename a robot without renaming its class (see "Robot cards").
- **A failed Take on a destroyed robot's nest tells your robot the owner is destroyed**, so `canTake` (and `findItems`) say no there until you see the owner again, instead of the robot trying again and again.
- **`findItems` and `bestItem` check their options.** A misspelled option name (such as `minWorthPerBluk`), or a value of the wrong kind (such as `minWorthPerBulk: '5'`), is now an error that says so, instead of being quietly ignored.
- **Tutorial lessons.** Lesson 6 only races for the hub prize once a way to the hub could be in time (it used `ticksToReach` without `allowUnknown`, which is `Infinity` before the hub is scanned, so it headed for the hub from the start). The lessons' `goTo` and the template no longer take a long way round another robot: if the way around is more than 6 steps longer, they walk the direct route.
- **The sample robots draw their plans** with `this.show`, so **Show plans** shows where they're heading (their versions went up by 0.1).
- **Timing helpers use the route you'll walk.** `timeForTrip`, and `walkingDistance` and `ticksToReach` with `allowUnknown`, now measure the known route when there is one, and only count on unseen tiles being open when there isn't (they used to always cut through unseen tiles, which could make the way home look half as long as it was). `timeForTrip(myData, target, extraBulk)` also allows for the bulk you'll pick up there. And `findPath(..., avoidRobots)` now only steers around robots seen in the last 200 ticks, not every robot your map last showed. Robots that use these helpers get home more reliably, but may set off on fewer late trips.
- **`findItems(myData, { minWorthPerBulk })`** skips heavy, cheap items; **`Memory`** notices raids on your nest (`wasRaided`, `recentRaids`); and **Download logs** includes your robot's `show` notes as `Plan:` lines.
- **`nestUnlockIn(myData)`** says how many ticks until the first item on your nest can be raided.
- **`show` notes** are cut to 40 characters with an ellipsis, and control characters are removed. A target that isn't a position on the map is logged once in the robot's log.
- **A scan with no Scanner equipped fails** with `no Scanner equipped` (it used to see only your own tile), and **an attack at your own tile fails** with `can't attack your own tile`. Like other failed actions, they take no time, and the program is called again on the next tick.
- **`this.show(target, note)`** draws your robot's planned route and a note in the arena (see "Showing your robot's plan").
- **Helpers.** Programs can now call built-in helpers for routes, exploring, choosing items, fighting and timing (see "Helpers"), and `myData.rules` gives the game's settings and schedule. A program that defines its own function or class with the same name as a helper (such as `Memory` or `canTake`) still works: its own version is used.
- **Hub prizes.** Every 500 ticks from tick 5,000 to 9,500, a treasure (one of the three most valuable kinds, but worth only about 18 to 40, more the later it appears) is put on the middle tile of the hub, (12, 12). It's an ordinary item: scan the hub to see it and `Take` it there.
- **Items lost on death are logged as lost.** A destroyed robot's log now says `Loses its <item> (destroyed)` for each item it had, instead of `drops its`, and a voluntary drop is logged as `Drops its <item>`.
- **Longer lock.** Freshly banked items are now locked for 1,200 ticks (it was 600).
- **No bounty on a robot's own nest.** Destroying a robot standing on its own nest earns no bounty, since everything it carried stays on its pile.
- **New items in sets of four.** On a quarter dungeon, each new item appears in all four quarters at once, every 2,000 ticks.
- **New dungeons.** The dungeon is built a quarter at a time, with each nest in the middle of a 5×5 home room (see "The dungeon"). The mirrored dungeons of the previous version are gone, so a robot can no longer work out the whole map, or where the other nests are, from its own quarter.
- **Shots are the same both ways.** If you can hit a robot, it can hit you back from where it stands. A shot stopped by a wall now fails with `blocked by Wall` instead of `missed`.
- **Pointless actions fail.** Equipping an item that is already equipped, unequipping one that isn't, moving to the tile you're on, and `Say` with no text now fail at once (with the reasons in "Debugging your robot"), instead of using up a turn.
- **A failed `Take` updates your `itemMap`** for your own tile, as a successful one does.
- **Respawning pushes squatters off.** A robot standing on another robot's nest when that robot respawns is pushed to the nearest free tile.
- **`lastHit.from` can be `null`.** It is only given when the attacker was within your scan range. Check it before using it (`if (hit.from) ...`). The new **`lastHit.direction`** always says roughly which way the shot came from.
- **Freshly banked items are locked.** For 1,200 ticks after an item is put down on a nest, only the nest's owner can take it. A `Take` of such an item fails with `<item> was banked too recently`, and the item's `lockedUntil` says when it unlocks.
- **Choosing a copy.** `Take`, `Drop`, `Equip` and `Unequip` take an optional index to pick which copy of an item to use, such as `new Equip('Armor', 2)`.
- **Repeatable randomness.** `Math.random` in a robot's program is seeded from the game, so the same game seed (for example a test-bench battle with **Same maps** ticked) plays out the same way every time.
- **Nests are locked while their owner is destroyed.** A `Take` there fails with `nest is locked while its owner is destroyed`.
- **`Take` picks the most valuable copy** of the named item on your tile, and after a `Take` or `Drop` your `itemMap` for your own tile is up to date.
- **Treasure and rising values:** new items include treasure (nine kinds, from `Ancient Coin` to `Dragon Egg`) that has no use but is worth a lot, and items appearing later are worth more, so the same item name can have different worths. Use `item.stats.worth`, not the name, to judge value.
- **Bounties:** destroying a robot adds 40% of what it carried to your score (it was 10%).
- **Failed actions are logged**, and program errors are logged with their line number.
- **Swaps:** a swap with a robot stepping into your tile happens when the slower move finishes, and stepping onto your own nest always swaps you with whoever is on it.
- **Spawn protection:** shots aimed past a protected robot fly through it, and shooting a protected robot doesn't set its `lastHit`.

## Tuning the game
The late-game and combat settings are on `WorldData` in `Code/src/hardware.ts`:

| Setting | Default | What it does |
| ------- | ------- | ------------ |
| `startingItems` | 10 | Items on the map at the start (on a quarter dungeon, rounded to a whole number of sets of four). |
| `itemSpawnInterval` | 500 | Ticks between new random items (on a quarter dungeon, sets of four come every 4 × this). 0 turns this off. |
| `lateValueBonus` | 2 | New items' worth is multiplied by 1 + this × the fraction of the game gone. |
| `treasureChanceStart`, `treasureChanceEnd` | 0.1, 0.6 | The chance that a new item is treasure, at the start and at the end of the game. |
| `bountyShare` | 0.4 | The share of a destroyed robot's carried worth its attacker earns as a bounty. |
| `respawnDelay` | 500 | Ticks before a destroyed robot respawns. 0 turns respawning off. |
| `respawnProtection` | 100 | Ticks a respawned robot can't be damaged (unless it attacks first). 0 turns protection off. |
| `maxShieldBlock` | 0.5 | The largest fraction of each element's damage a shield can block. |
| `quarterMaps` | true | Build the dungeon a quarter at a time, around a home room for each nest. false makes ordinary dungeons. |
| `quarterFloor` | 40 | Open tiles in each quarter (its 25-tile home room included), not counting the corridors that join the quarters. |
| `quarterRoomChance` | 0.35 | The chance that each new part of a quarter is a room rather than a corridor. |
| `quarterNestSpacing` | 12 | The fewest steps between nests. |
| `quarterBalance` | 4 | How much (in steps) the nests' average walking distances to each other, and to the hub, may differ. |
| `quarterLoops` | 1 | Loops dug inside each quarter. Every quarter gets at least one; more are added only where there's room (a quarter is small). 0 for none. |
| `quarterHub` | 3 | The width of the hub room in the middle of the map. 0 for none. |
| `quarterSpawnSets` | true | New items come in matching sets of four, one per quarter at the same moment, every 4 × `itemSpawnInterval` ticks. false places one anywhere every `itemSpawnInterval`. |
| `hubPrizeStart` | 5000 | The tick of the first hub prize (a valuable treasure on the middle tile of the hub). 0 turns hub prizes off. |
| `hubPrizeInterval` | 500 | Ticks between hub prizes after the first. |
| `hubPrizeKinds` | 3 | Each prize is one of this many most valuable kinds of treasure, chosen at random. |
| `hubPrizeScale` | 0.15 | Multiplies each prize's worth (which otherwise rises with the game like any new item's). |
| `freshBankLock` | 1200 | Ticks after an item is put down on a nest during which only the nest's owner can take it. 0 turns this off. |
| `nestRepairInterval` | 15 | Ticks per point of armor repaired, per Armor item, on the nest. 0 turns repair off. |
| `emSlowPerDamage` | 1 | Ticks each point of ElectroMagnetic damage adds to the target's current action (once per action). |

## Building from source
The game is written in TypeScript in `Code/src/` and compiled to `Code/dist/`, which `index.html` loads directly. To rebuild after changing the source:

```
cd Code
npx -p typescript tsc -p .
```

Commit the updated `Code/dist/` files along with the source changes, since GitHub Pages serves them as-is.
