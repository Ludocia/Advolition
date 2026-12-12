# Advolition for teachers

Advolition is a free browser game where students write short Python programs that control robots. The robots explore a dungeon, collect treasure, bring it home and sometimes fight. Students read working code, change it, test the change, and keep what helps. This folder has what you need to teach a unit with it:

- this guide: what students learn, pacing, lesson plans, classroom setup, privacy and standards;
- [rubric.md](rubric.md): a grading rubric that rewards testing and reasoning, not luck;
- [answer-key.md](answer-key.md): what each tutorial "TRY THIS" should show, with measured results;
- [worksheet.md](worksheet.md): a predict, test, record sheet for every change a student makes;
- [reference-card.md](reference-card.md): a one-page printable reference for students;
- [python-primer.md](python-primer.md): the Python students meet in each lesson, for a quick review first.

## Who it's for
- **Course:** an introductory programming course after a few weeks of Python (or any language), or AP Computer Science Principles. Lesson 0 is plain Python (variables, if/else, lists, a `for` loop, a function). Lessons 1 to 6 add the game's helper functions, `global`, `None` and short `lambda` functions such as `lambda x, y: is_frontier(my, x, y)`; the [primer](python-primer.md) covers them. Classes that know JavaScript can use the JavaScript lessons instead: see "Teaching with JavaScript instead" below.
- **Age:** about 14 and up. The text reads at around grade 6 to 8; the code is the hard part.
- **Content:** robots fire "Blasters" at each other and are "destroyed", then come back after a short wait. There's no blood or gore: robots are numbered coloured dots. Some sample robots are called Pirate and Bounty Hunter.

## What students learn
| Idea | Where |
|---|---|
| Variables, if/else, lists, dictionaries, `for` loops, writing a function; state kept between turns (`global`) | Lesson 0 |
| A program as a loop: read the situation, choose one action, repeat | Lessons 0 and 1 |
| `run(my)` as the game loop; `None` for "nothing found"; a `lambda` passed to a helper | Lesson 1 |
| Conditions in priority order; breaking a program into steps; a function of your own | Lesson 2 |
| State over time; using a library of helper functions (an API) | Lesson 3 |
| Arithmetic models and safety margins; default arguments | Lesson 4 |
| An object as memory (`Memory()` and its methods); deciding with a simulation (`duel`) | Lesson 5 |
| Strategy; building from small steps joined with `or`; testing one change at a time (ablation) | Lesson 6 |
| Debugging from error messages, `print` and logs | Every lesson |
| Iterative development: predict, test, compare, keep or undo | Every lesson, with **Test against** |
| Reading results with uncertainty (average ± uncertainty, "too mixed to be sure") | Test against, the test bench and the tournament |

Pathfinding is used (the `find_path` helper) but not taught; a strong class could study it as an extension.

## Pacing: about 15 periods of 50 minutes
The lessons are in the workshop's **Tutorial lessons** menu, Python first (**0. First steps** to **6. Strategist**, then **Starter**). This plan suits students with about six weeks of Python behind them (up to writing functions).

| Period | Topic | Students do |
|---|---|---|
| 1 | The game and lesson 0 | Watch a battle; read How to play's Quick start; load lesson 0, run it, read its notes. Warn them that its Test against says "Stuck in one spot": that's normal. |
| 2 | Lesson 0 TRY THIS | Change `scan_every`, the list of places and the `1500` in step 3; add a `print`; Test against Gatherer before and after each change; fill in the [worksheet](worksheet.md). |
| 3 | Lesson 1 | `run(my)` as the game loop; `None`; the `lambda` in `nearest_tile`. Compare it line by line with lesson 0. TRY THIS: the `% 3` in step 2, and deleting step 3. |
| 4–5 | Lesson 2 | Taking items and banking them; conditions in priority order; the `walk_to` function. TRY THIS: the 40 in step 5. |
| 6–7 | Lesson 3 | Patrolling for new items: `patrol_target(my)`, then `patrol_target(my, 500)` and `patrol_target(my, 2000)`. Its `walk_to` only needs reading, not mastering. |
| 8 | Lesson 4 | Getting home in time: the margin `* 1.3 + 100` in `there_is_time`, and `* 1.5 + 100` in step 2. |
| 9–10 | Lesson 5 | Remembering danger with `Memory()`; fight or run with `duel`. |
| 11–12 | Lesson 6 | The one-line steps (`gear_up(my)`, `bank(my) or relock(my)`...); raids, locks and prizes. Turn off one play each (groups can share the work) and measure it with **Test on 50 maps**. |
| 13–14 | Project | Each student starts from lesson 6, **Starter** or **New robot**, sets its `# @name`, makes and tests changes, and writes down why. |
| 15 | Tournament | Students hand in their robots; run the [class tournament](#running-a-class-tournament) and discuss the results. |

Stronger classes can go faster.

**A shorter unit (8 to 9 periods), suited to grade 9 or students new to Python.** Lesson 0 (2 periods), lesson 1 (2 periods), lesson 2 (2 periods), then **Starter** (a short robot built from the one-line steps, with its own TRY THIS list) for the project (2 periods) and the tournament.

## Teaching with JavaScript instead
Every lesson also comes in JavaScript: the same robots, in the **JavaScript** group lower down the **Tutorial lessons** menu (**JavaScript 0. First steps** to **JavaScript 6. Strategist**). Each plays exactly the same moves and scores as the Python lesson of the same number, so the pacing and the [answer key](answer-key.md) numbers apply. **New JavaScript robot** on each slot starts a JavaScript robot, and the **Helpers** panel has a **JavaScript** button. Differences: JavaScript lessons 1 to 6 are written as a class (with `this`), and JavaScript lesson 6 is written out in full rather than with one-line steps, so its TRY THIS list is a little different (the answer key covers it). Python and JavaScript robots can play in the same battles and the same tournament.

## A lesson plan for each period
Every period has the same shape, which the game supports well:

1. **Warm-up (5 min).** Show one robot's code on the projector (the workshop's **Larger text** and **Wide editor** buttons help) and ask: what will this robot do?
2. **Read (10 min).** Students load the lesson from **Tutorial lessons** in the workshop and read its notes, top to bottom.
3. **Predict, change, test (25 min).** For each TRY THIS: write a prediction on the worksheet, change the code, press **Apply changes**, then pick an opponent from **Test against**. The game says whether the change clearly helped, clearly hurt, or is too mixed to be sure (then **Test on 50 maps** settles it).
4. **Exit ticket (10 min).** One sentence: what did you change, what happened, and why do you think it happened?

The [answer key](answer-key.md) gives the expected result of every TRY THIS.

## Setting up
- **Nothing to install.** The game runs in any up-to-date browser, including managed Chrome on Chromebooks, at https://darozak.github.io/Advolition/ . It works at 1366×768 and on phones.
- **Python runs in the browser.** The first Python robot in a session downloads about 5.7 MB once (then the browser keeps it) and takes about 1.5 to 2.3 seconds to start. On a slow school network, have students open the workshop and press Start battle with lesson 0 at the start of period 1, so the download happens while you talk.
- **Memory on Chromebooks.** Each Python robot uses a lot of memory: each uses about 125 MB, so four Python robots in one battle use about 500 MB, and a tab's memory creeps up over many battles. **Add sample robots** adds at most 2 Python samples for this reason (the others come in JavaScript, which plays the same). On 4 GB Chromebooks, battle 1 or 2 Python robots at a time with JavaScript sample robots as opponents. **Test against** already does this: its opponents are the JavaScript versions of the samples, which play the same way. If a tab crashes, close other tabs, reload the page every few battles, and use fewer Python robots per battle. Pilot one class set of your own Chromebooks before the unit.
- **No accounts and no tracking.** The page loads only its own files, Python included: no sign-in, no analytics, no adverts, nothing fetched from other sites. Robot programs run in a sandbox that can't reach the network.
- **Where work is kept.** The workshop keeps each student's robots in that browser (its local storage), so they're there next time on the same device and profile. On shared or guest-mode Chromebooks they're lost at sign-out, so have students press **Save script** (a `.py` file) at the end of every period and keep it in their drive. **Load** (or dropping the file on a slot) brings it back.
- **If the site is blocked.** Ask IT to allow darozak.github.io, or host the game yourself: download the repository as a ZIP from GitHub, unzip it, and put the folder on any web server (a school web server, or `python3 -m http.server` run in the folder, then open http://localhost:8000). Opening `index.html` straight from the disk doesn't work, because browsers don't let a page load its lessons, guide and Python from disk.

## Handing in work
Students can hand in either:
- **a script** (**Save script**: `Name-v1.0.py`, plain text you can read and comment on), or
- **a card** (**Save as card**: a PNG picture of the robot with its code hidden in the image, so it still loads after being shared).

Both load back into the workshop, and into the class tournament. Ask students to set `# @name`, `# @designer` (their name or initials) and `# @version` at the top, and to explain their changes in `# @description` or comments.

## Running a class tournament
In the workshop, press **Class tournament**.
1. **Add robots…** (or drop the files): every student's card or script, as many as you like, Python or JavaScript. Robots whose code has an error are marked and left out, with the line to fix.
2. Choose the **battles per robot** (8 is quick; 32 is fairer) and **robots per battle** (4, or 2 for one-on-one).
3. Press **Start tournament**. Every robot plays the chosen number of battles, each time against different classmates, on fixed maps. The page shows how long it will take. A battle takes about 3 seconds with JavaScript robots and about 12 seconds with Python robots (Python starts up again for each battle): 28 Python robots, 8 battles each, 4 to a battle is 56 battles, about 11 minutes. Run it on the teacher's computer rather than a 4 GB Chromebook, since four Python robots in a battle use about 500 MB.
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
- **An error with a line number, such as `NameError: name 'scan' is not defined. Did you mean Scan? (line 12)`:** the code has a mistake there; the message says what, often with a hint. Common ones: a misspelled name (names are case-sensitive), wrong indenting, a missing `:` after `if`, `for` or `def`.
- **`UnboundLocalError: cannot access local variable 'turns'`:** a variable made outside `run` is changed inside it without a `global turns` line at the top of `run`. The hint under the error says so.
- **`'NoneType' object is not subscriptable`:** a helper found nothing and returned `None` (such as `best_item` with no item in sight). Check with `if best is not None:` first.
- **A red message after Apply:** the code can't run as written, or stopped with an error in a short trial run, such as `new Scan()` (Python has no `new`) or `my['gametime']` (should be `gameTime`). The message gives the line and usually a hint.
- **An amber message after Apply:** the code runs, but something looks wrong, such as `Scan()` or a call to your own `walk_to(...)` on a line without `return`, or an item name that isn't an item (`'Rubyy'`).
- **Python takes a while to start, or "Python took longer than 60 seconds to start":** the first Python robot downloads about 5.7 MB. Wait, or try again once the network is less busy; after that it comes from the browser's cache.
- **The tab crashes or the page goes blank in a battle:** the computer ran out of memory. Use 1 or 2 Python robots per battle (see Setting up).
- **The robot scores 0 or very little:** it never got home with anything. Lesson 0 and lesson 1 robots only explore; banking starts in lesson 2.
- **"Stuck in one spot" in lesson 0 or 1:** expected. They scan for several turns at a time and stand scanning once they've seen everything; nothing is broken.
- **Test against says "too mixed to be sure":** ten maps can only show a big difference. Press **Test on 50 maps**.
- **Work is gone:** it was in another browser or profile, or a guest session. Load the saved script.
