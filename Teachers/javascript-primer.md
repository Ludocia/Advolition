# The JavaScript in the tutorial

A quick review of the JavaScript each lesson uses, for students who have programmed a little in another language (Python, Scratch, Java). Lesson 0 needs only the first table.

## Lesson 0
| JavaScript | Means | Python |
|---|---|---|
| `let turns = 0;` | A variable that can change. | `turns = 0` |
| `const scanEvery = 4;` | A variable that can't be changed. | `SCAN_EVERY = 4` |
| `turns = turns + 1;` | Change it. | `turns = turns + 1` |
| `if (a === b) { ... } else { ... }` | If and else. `===` compares; `!==` is "not equal". | `if a == b: ... else: ...` |
| `&&`, `\|\|`, `!` | and, or, not | `and`, `or`, `not` |
| `const places = [p1, p2];` / `places[0]` / `places.length` | An array (list); its first item; how many. | `places = [p1, p2]`, `places[0]`, `len(places)` |
| `{ x: 3, y: 5 }` / `place.x` | An object with named fields; read a field. | `{'x': 3, 'y': 5}`, `place['x']` |
| `for (let i = 0; i < n; i++) { ... }` | Repeat with `i` = 0, 1, …, n − 1. | `for i in range(n):` |
| `function walkTo(a, b) { ... return x; }` | A function. | `def walk_to(a, b): ... return x` |
| `turns % 4` | The remainder after dividing by 4. | `turns % 4` |
| `// a comment` | Ignored by the computer. | `# a comment` |
| `new Scan()` | Make a new object (here, an action). | `Scan()` |

## Lessons 1 to 6 add
| JavaScript | Means |
|---|---|
| `class Explorer extends Program { ... }` | A class: a robot type. `extends Program` makes it a robot. |
| `run(myData) { ... }` | A method: a function that belongs to the class. The game calls `run`. |
| `constructor() { super(); this.turns = 0; }` | Runs once when the robot is made. `super()` must come first. |
| `this.turns` | A variable that belongs to this robot and is kept between turns. |
| `new Explorer();` | Makes the robot. A robot file must end like this. |
| `for (const name of ['Scanner', 'Armor']) { ... }` | Repeat for each item of a list. |
| `me.items.find(i => i.name === 'Scanner')` | The first item for which the test is true, or `undefined`. `i => ...` is a short function: "given `i`, return …". |
| `list.filter(i => ...)`, `list.some(i => ...)` | The items that pass the test; whether any does. |
| `a ? b : c` | `b` if `a` is true, otherwise `c`. |
| `if (!edge) ...` | "If there's no edge": `null`, `undefined`, `0` and `''` all count as false. |
| `` `place ${n}` `` | Text with a value put in. |
