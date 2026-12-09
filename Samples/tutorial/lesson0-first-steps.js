// Lesson 0: First Steps
//
// @name First Steps
// @description Tutorial lesson 0. One plain function, no classes: it puts on its gear, looks around, visits a list of places and goes home before the game ends.
// @designer Advolition tutorial
// @version 1.0
//
// WHAT THIS LESSON TEACHES
// Variables, if/else, arrays, objects, a for loop and a function of your
// own, in plain JavaScript.
//
// The game calls the function run(myData) every time your robot is ready to
// act. myData is everything your robot knows. run returns ONE action:
//   new Equip('Scanner')   put on an item it carries
//   new Scan()             look around (a robot only knows what it has scanned)
//   new Move(step)         take one step
// Each action takes a little time, then the game calls run again.
//
// This robot:
//   1. puts on its Scanner, Armor and Blaster,
//   2. scans every few turns,
//   3. goes home when the game is nearly over (a robot and what it carries
//      only count for its score if it's home when the game ends),
//   4. otherwise walks to the places in its list, one after another.
//
// TRY THIS (after each change, press Apply changes, then Start battle, or
// pick Gatherer from Test against on the slot: Gatherer doesn't fight, so
// your robot keeps its gear)
// - Variables: change scanEvery from 4 to 2, or to 8, and watch the small
//   map in the robot's panel under the arena fill in faster or slower.
// - Arrays and objects: add places to the list, such as { x: 12, y: 12 }
//   (the middle of the map) or { x: 12, y: 3 }, or change their order.
//   Test against shows how much of the map it saw ("Map seen").
// - if/else: change 1500 in step 3 to 300. Does the robot still get home in
//   time? "Away from home at the end" in Test against tells you, and its
//   score drops when it doesn't.
// - Ready for more? Lesson 1 writes a smarter explorer as a class.
//
// Variables made outside run keep their values from turn to turn.
let turns = 0;           // how many turns we've had
const scanEvery = 4;     // scan on every 4th turn
const places = [         // where to go, in order: x across, y down (the map is 25 by 25)
    { x: 3, y: 3 },
    { x: 21, y: 3 },
    { x: 21, y: 21 },
    { x: 3, y: 21 },
];
let next = 0;            // which place we're heading for (0 is the first one)

function run(myData) {
    turns = turns + 1;
    const me = myData.robots[myData.myID];   // our own robot

    // 1. Put on gear: look through what we carry, one item at a time.
    const gear = ['Scanner', 'Armor', 'Blaster'];
    for (let i = 0; i < me.items.length; i++) {
        const item = me.items[i];
        if (gear.includes(item.name) && !item.isEquipped) {
            return new Equip(item.name);
        }
    }

    // 2. Scan every few turns. (% gives the remainder after dividing:
    //    turns % 4 is 0 on turns 4, 8, 12 and so on.)
    if (turns % scanEvery === 0) {
        return new Scan();
    }

    // 3. Near the end of the game, go home. gameTime counts down to 0.
    if (myData.gameTime < 1500) {
        return walkTo(myData, me.nest, 'home');
    }

    // 4. Walk to the next place. Once there (or if there's no way there),
    //    move on to the one after it.
    const place = places[next];
    const there = me.pos.x === place.x && me.pos.y === place.y;
    if (there || findPath(myData, place, true).length === 0) {
        next = next + 1;
        if (next >= places.length) {
            next = 0;   // back to the first place
        }
        return new Scan();
    }
    return walkTo(myData, place, 'place ' + (next + 1));
}

// A function of our own: one step towards target, showing the plan in the
// arena (with "Show plans" ticked, it draws the route and the note).
function walkTo(myData, target, note) {
    show(target, note);
    const route = findPath(myData, target, true);   // true: guess that unseen tiles are open
    if (route.length === 0) {
        return new Scan();   // already there, or no way there
    }
    return new Move(route[0]);
}
