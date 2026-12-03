"use strict";
class Program {
    shown = null;
    run(myData) { return new Action(); }
    // Shows the robot's plan in the arena (when "Show plans" is ticked): its
    // route to `target` as a dotted line, and `note` above the robot. It
    // stays until changed; this.show(null) clears it. It doesn't affect play.
    show(target, note = '') {
        this.shown = { target: target ? { x: target.x, y: target.y } : null, note: String(note) };
    }
}
