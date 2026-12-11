# Advolition for teachers

Advolition is a free browser game where students write short JavaScript programs that control robots. The robots explore a dungeon, collect treasure, bring it home and sometimes fight. Students read working code, change it, test the change, and keep what helps. This folder has what you need to teach a unit with it:

- this guide: what students learn, pacing, lesson plans, classroom setup, privacy and standards;
- [rubric.md](rubric.md): a grading rubric that rewards testing and reasoning, not luck;
- [answer-key.md](answer-key.md): what each tutorial "TRY THIS" should show, with measured results;
- [worksheet.md](worksheet.md): a predict, test, record sheet for every change a student makes;
- [reference-card.md](reference-card.md): a one-page printable reference for students;
- [javascript-primer.md](javascript-primer.md): the JavaScript students meet in each lesson, for a quick review first.

## Who it's for
- **Course:** an introductory programming course after a few weeks of any language, or AP Computer Science Principles. Lesson 0 is plain JavaScript (variables, if/else, arrays, objects, loops, functions). Lessons 1 to 6 use a class, `this` and short arrow functions such as `item => item.name === 'Scanner'`; the [primer](javascript-primer.md) covers them. Classes that know some Python can write robots in Python instead: see "Teaching with Python" below.
- **Age:** about 14 and up. The text reads at around grade 6 to 8; the code is the hard part.
- **Content:** robots fire "Blasters" at each other and are "destroyed", then come back after a short wait. There's no blood or gore: robots are numbered coloured dots. Some sample robots are called Pirate and Bounty Hunter.

## What students learn
| Idea | Where |
|---|---|
| Variables, if/else, arrays, objects, `for` loops, writing a function | Lesson 0 |
| A program as a loop: read the situation, choose one action, repeat | Lessons 0 and 1 |
| Classes, methods and state kept between calls (`this`) | Lesson 1 |
| Conditions in priority order; breaking a program into steps | Lesson 2 |
| State over time; using a library of helper functions (an API) | Lesson 3 |
| Arithmetic models and safety margins | Lesson 4 |
| An object as memory; deciding with a simulation (`duel`) | Lesson 5 |
| Strategy; testing one change at a time (ablation) | Lesson 6 |
| Debugging from error messages and logs | Every lesson |
| Iterative development: predict, test, compare, keep or undo | Every lesson, with **Test against** |
| Reading results with uncertainty (average ± uncertainty, "too mixed to be sure") | Test against, the test bench and the tournament |

Pathfinding is used (the `findPath` helper) but not taught; a strong class could study it as an extension.

## Pacing: about 12 periods of 50 minutes
| Period | Topic | Students do |
|---|---|---|
| 1 | The game and lesson 0 | Watch a battle; read How to play's Quick start; load lesson 0, run it, read its notes. |
| 2 | Lesson 0 TRY THIS | Change `scanEvery`, the list of places and the 1500 home time; Test against before and after each change; fill in the [worksheet](worksheet.md). |
| 3 | Lesson 1 | The same kind of robot as a class: `run`, `this`, `constructor`. Compare it line by line with lesson 0. |
| 4 | Lesson 2 | Taking items and banking them; conditions in priority order. TRY THIS: the 40 in step 5. |
| 5 | Lesson 3 | Memory of when each place was last seen; `patrolTarget`. |
| 6 | Lesson 4 | Getting home in time: the margin `* 1.5 + 100`. |
| 7–8 | Lesson 5 | Remembering danger; fight or run with `duel`. |
| 9–10 | Lesson 6 | Raids, locks and prizes; turn each new idea off in turn and measure it with **Test on 50 maps**. |
| 11 | Project | Each student starts from lesson 6 or **New robot**, sets its `@name`, makes and tests changes, and writes down why. |
| 12 | Tournament | Students hand in their robots; run the [class tournament](#running-a-class-tournament) and discuss the results. |

Stronger classes can go faster; a class that is new to programming may need two periods for lesson 0 and lesson 1 each.

## Teaching with Python
Students who already know a little Python (lists, loops, functions) can skip JavaScript. A Python unit is shorter, about 7 to 8 periods, because the Python examples are built from ready-made one-line steps:

| Periods | Activity |
|---|---|
| 1 | Watch a battle; load **Python: lesson 0, first steps**; read its notes; do its TRY THIS list with **Test against Gatherer**. |
| 2 | Lesson 0 continued: `print` (it shows in the robot's log), `global`, and how to read a Test against result. |
| 3 | **Python: a first robot from one-line steps**: how `or` chains steps that return an action or `None`; its TRY THIS list. |
| 4–6 | Project: each student starts from **New Python robot** or **Python: lesson 6, Strategist**, sets its `# @name`, and makes, tests and explains changes one at a time ([worksheet](worksheet.md)). |
| 7–8 | Class tournament, then a write-up of what helped and why. |

What's the same: Test against, the arena, cards, the class tournament (Python and JavaScript robots can play in the same battles, and the same code scores the same in either language), and the rubric. What differs:
- Only lesson 0 and lesson 6 have Python versions, so the Python sequence goes from lesson 0 to ready-made steps without the JavaScript lessons 1 to 5 in between. The answer key, worksheet examples, reference card and primer are written for JavaScript; the **Helpers** panel has a **Python** button with every helper in Python.
- Python starts the first time a Python robot battles: a few seconds (about 6 MB to download once per browser), and battles with Python robots take about twice as long. Allow about 10 seconds a battle when planning a tournament with Python robots.
- Python error messages are Python's own, with the line and a hint, such as `NameError: name 'bestitem' is not defined. Did you mean best_item?`.

## A lesson plan for each period
Every period has the same shape, which the game supports well:

1. **Warm-up (5 min).** Show one robot's code on the projector (the workshop's **Larger text** and **Wide editor** buttons help) and ask: what will this robot do?
2. **Read (10 min).** Students load the lesson from **Tutorial lessons** in the workshop and read its notes, top to bottom.
3. **Predict, change, test (25 min).** For each TRY THIS: write a prediction on the worksheet, change the code, press **Apply changes**, then pick an opponent from **Test against**. The game says whether the change clearly helped, clearly hurt, or is too mixed to be sure (then **Test on 50 maps** settles it).
4. **Exit ticket (10 min).** One sentence: what did you change, what happened, and why do you think it happened?

The [answer key](answer-key.md) gives the expected result of every TRY THIS.

## Setting up
- **Nothing to install.** The game runs in any up-to-date browser, including managed Chrome on Chromebooks, at https://darozak.github.io/Advolition/ . It works at 1366×768 and on phones.
- **No accounts and no tracking.** The page loads only its own files: no sign-in, no analytics, no adverts, no requests to other sites. Robot programs run in a sandbox that can't reach the network.
- **Where work is kept.** The workshop keeps each student's robots in that browser (its local storage), so they're there next time on the same device and profile. On shared or guest-mode Chromebooks they're lost at sign-out, so have students press **Save script** (a `.js` file) at the end of every period and keep it in their drive. **Load** (or dropping the file on a slot) brings it back.
- **If the site is blocked.** Ask IT to allow darozak.github.io, or host the game yourself: download the repository as a ZIP from GitHub, unzip it, and put the folder on any web server (a school web server, or `python3 -m http.server` run in the folder, then open http://localhost:8000). Opening `index.html` straight from the disk doesn't work, because browsers don't let a page load its lessons and guide from disk.

## Handing in work
Students can hand in either:
- **a script** (**Save script**: `Name-v1.0.js`, plain text you can read and comment on), or
- **a card** (**Save as card**: a PNG picture of the robot with its code hidden in the image, so it still loads after being shared).

Both load back into the workshop, and into the class tournament. Ask students to set `// @name`, `// @designer` (their name or initials) and `// @version` at the top, and to explain their changes in `// @description` or comments.

## Running a class tournament
In the workshop, press **Class tournament**.
1. **Add robots…** (or drop the files): every student's card or script, as many as you like. Robots whose code has an error are marked and left out, with the line to fix.
2. Choose the **battles per robot** (8 is quick; 32 is fairer) and **robots per battle** (4, or 2 for one-on-one).
3. Press **Start tournament**. Every robot plays the chosen number of battles, each time against different classmates, on fixed maps. About 3 seconds a battle: 28 robots, 8 battles each, 4 to a battle is 56 battles, about 3 minutes.
4. The standings rank robots by average score, with wins, average place, kills, deaths and program errors. **Save results as CSV** gives a spreadsheet; **Save every battle as CSV** lists each battle.

The same robots, loaded in the same order, always get the same results, so you can re-run a tournament to check it.

## Grading
Use the [rubric](rubric.md). Grade the process (predictions, tests, explanations) and the code, not the tournament place: one battle is mostly luck. Two copies of the same robot, in the same battles, differ by about 200 points a game, and even a clearly better robot loses about a third of its battles to a weaker one. Averages over many battles (50 maps in Test against, or 16 to 32 battles per robot in the tournament) are fair to compare; single battles aren't.

## Accessibility
- Everything can be reached with the keyboard. The code editor takes the Tab key for indenting; press Esc, then Tab, to move on.
- Robots are shown by number as well as by colour, and their names are written next to their colour everywhere.
- **Larger text** in the workshop makes the code bigger for every slot, and the browser's zoom works throughout.
- The arena is drawn on a canvas, so a screen reader can't read the map itself; the scoreboard and feed text are also given under the arena.

## Standards (suggested alignment)
Check these against the current version of your framework.
- **CSTA 3A:** AP-15 (justify the choice of control structures), AP-16 (design and iteratively develop programs), AP-17 (decompose problems), AP-21 (evaluate and refine programs), AP-23 (document design decisions).
- **CSTA 3B:** AP-14 (use libraries and APIs: the helpers), AP-21 (develop and use a testing approach), AP-22 (modify an existing program).
- **AP CSP:** Creative Development (iterative development, debugging), Algorithms and Programming (variables, selection, iteration, lists, procedures, simulation through `duel` and Test against), Data (interpreting averages and uncertainty).

Advolition is a modify-and-extend project, so it doesn't fit the AP CSP Create performance task, which asks for a program with user input.

## Troubleshooting
- **"Line N: …" above the code:** the code has a mistake there; the message says what. Common ones: a missing `}`, a misspelled name (names are case-sensitive), an action written without `new`.
- **An amber message after Apply:** the code runs, but something looks wrong, such as `new drop(...)` (should be `Drop`) or an item name that isn't an item.
- **The robot scores 0:** it never got home with anything. Lesson 0 and lesson 1 robots only explore; banking starts in lesson 2.
- **Test against says "too mixed to be sure":** ten maps can only show a big difference. Press **Test on 50 maps**.
- **Work is gone:** it was in another browser or profile, or a guest session. Load the saved script.
