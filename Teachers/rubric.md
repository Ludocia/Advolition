# Rubric: the robot project

For the project at the end of the unit (periods 13–14 in the [guide](README.md)): each student starts from tutorial lesson 6 (**6. Strategist**), **Starter** or the workshop's **New robot**, improves it, and hands in the robot (script or card) with their [worksheets](worksheet.md).

The tournament place is **not** part of the grade. One battle is mostly luck, and even a 32-battle tournament can only separate robots that differ a lot. Grade what the student controls: how they tested, what they concluded, and their code.

| Criterion | 4: Excellent | 3: Good | 2: Developing | 1: Beginning |
|---|---|---|---|---|
| **Testing** (30%) | At least 4 changes, each tested with Test against before and after; uses **Test on 50 maps** when 10 maps are "too mixed to be sure". | 3 changes tested before and after. | Some changes tested, or only once. | No testing, or only watching single battles. |
| **Reasoning** (25%) | Each worksheet has a prediction, the result in numbers, and an explanation that uses the "Where the points went" table. Undoes changes that didn't help. | Predictions and results recorded; explanations mostly sound. | Results recorded without predictions or explanations. | Little or no record. |
| **Code** (25%) | The robot battles with no program errors; changes are clear, in the robot's step style (numbered steps, each returning an action), and use helpers sensibly (checks for `None` before using a helper's result). | Runs with no errors; changes work. | Runs, but with errors in some battles, or changes that don't do what was intended. | Doesn't run. |
| **Documentation** (10%) | `# @name`, `# @designer`, `# @version` and `# @description` set; a `#` comment on each change says what it does and why. | Card fields set; most changes commented. | Some fields or comments. | None. |
| **Debugging** (10%) | Fixed every error and warning shown above the code; can explain one bug they found and how (for example with `print` in the robot's log, or Show plans). | Fixed the errors shown. | Some errors left, but the robot runs. | Errors left that stop the robot. |

## Notes for marking
- **What counts as an improvement.** "Clear difference: your change helped" over 50 maps is strong evidence. "Too mixed to be sure" is a fine, honest result: the student should say so rather than claim a win.
- **Quick check of a robot.** Load it in a workshop slot and pick **Test against → Gatherer + Prospector + Bounty Hunter**. The "Where the points went" table shows errors, failed actions and time wasted at a glance.
- **Comparing robots fairly.** Use the class tournament with 16 or 32 battles per robot. Two robots whose averages are closer than their ± values are about equally good.
- **Copied code.** The card or script shows the code; Save as card keeps the `# @designer` field. Robots that are exact copies get exactly the same results on the same maps.
- **JavaScript robots.** A student who works in JavaScript (the JavaScript lessons, or **New JavaScript robot**) is graded the same way; the card fields are `// @name` and so on.
