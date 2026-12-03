class Program {
    shown: { target: { x: number, y: number } | null, note: string } | null = null;

    run(myData: ScanData) {return new Action();}

    // Shows the robot's plan in the arena (when "Show plans" is ticked): its
    // route to `target` as a dotted line, and `note` above the robot. It
    // stays until changed; this.show(null) clears it. It doesn't affect play.
    show(target: { x: number, y: number } | null, note: string = '') {
        this.shown = { target: target ? { x: target.x, y: target.y } : null, note: String(note) };
    }
}