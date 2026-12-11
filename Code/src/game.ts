// A line in the spectator feed: a kill or a raid.
type FeedEvent = { time: number, text: string, rgb: number[], kind?: 'kill' | 'raid' | 'bank' | 'prize', parts?: { text: string, rgb: number[] }[], raid?: { raider: number, owner: number, items: number, worth: number, flash: MapEffect } };

// A shot or raid shown on the spectator map for a while: `time` is when it
// happened (gameTime) and `drawn` how many frames have shown it.
type MapEffect = { time: number, drawn: number };

class Game {
    gameTime: number;
    duration: number;
    world: WorldData;
    arena: Arena;
    events: GameEvent[] = [];

    // Every log entry for each robot, for downloading after a game.
    // Repeats in a row are collapsed into one line with a count.
    fullLogs: { start: number, end: number, entry: string, count: number }[][] = [];

    // For the spectator view: each robot's colour, kills and deaths, recent
    // events (kills and respawns), and recent shots to draw on the map.
    static robotColours = [[235, 87, 87], [86, 156, 255], [96, 205, 110], [240, 200, 60]];
    kills: number[] = [];
    deaths: number[] = [];
    errorInFeed = new Set<number>();
    lastError: { time: number, entry: string }[] = [];   // each robot's latest program error
    // Whether a robot's program failed in the last 300 ticks (shown in its panel and the scoreboard).
    failingNow(robotID: number) {
        // A program that was stopped (it took too long) stays stopped for the rest of the game.
        const e = this.lastError[robotID];
        return e && (e.entry.startsWith('Program stopped') || e.time - this.gameTime < 300) ? e : undefined;
    }    // robots whose first program error is in the feed
    events_feed: FeedEvent[] = [];      // every kill and raid, oldest first
    flashes: { pos: Vector, rgb: number[], text: string, time: number, drawn: number }[] = [];   // raids, shown on the map
    shots: { from: Vector, to: Vector, time: number, rgb: number[], hit: boolean, drawn: number }[] = [];
    scoreHistory: number[][] = [];  // each robot's score, every scoreSampleTicks ticks
    scoreSampleTicks = 100;
    mapTile = 22;       // size of a tile on the spectator map, in pixels
    panelTop = 34 + 25 * 22 + 36;     // where the robot panels start, below the spectator view
    programs: Bot[] = [];
    scanData: ScanData[] = [];
    paper: Paper;
    sysTime = new Date();

    powerColor: RampedArray[] = [];
    hpsColor: RampedArray[] = [];
    chassisColor: RampedArray[] = [];
    coreColor: RampedArray[] = [];
    scannerColor: RampedArray[] = [];
    batteryColor: RampedArray[] = [];

    
    constructor(world: WorldData, duration: number) {
        this.gameTime = duration;
        this.duration = duration;
        this.world = world;

        this.arena = new Arena(this.world);
        this.arena.generateMap();
        this.paper = new Paper(14);   
    } 

    // Uploaded programs should be passed in as a SandboxedBot. A plain Program
    // runs in the page without a sandbox (for built-in robots and tests).
    addRobot(robot: Program | Bot, name: string, isDisplayed: boolean) {
        this.programs.push('decide' in robot ? robot : new LocalBot(robot));
        let robotID = this.programs.length-1;
        this.arena.robots.push(new RobotData(this.world, robotID, name, isDisplayed));
        this.scanData.push(new ScanData(this.world, this.arena.robots[robotID]));
        this.scanData[robotID].rules = this.gameRules();
         

        // Choose nests for all robots so far (they start on their nests).
        this.arena.placeNests();

        // Equip items
        this.equipItems(this.arena.robots[robotID]);
        this.kills.push(0);
        this.deaths.push(0);

        this.powerColor.push(new RampedArray([180, 180, 180], [51, 110, 156], [3, 3, 3]));
        this.hpsColor.push(new RampedArray([180, 180, 180], [235, 64, 52], [3, 3, 3]));
        this.chassisColor.push(new RampedArray([180, 180, 180], [235, 64, 52], [3, 3, 3]));
        this.coreColor.push(new RampedArray([180, 180, 180], [51, 110, 156], [3, 3, 3]));
        this.scannerColor.push(new RampedArray([180, 180, 180], [51, 110, 156], [3, 3, 3])); 
        this.batteryColor.push(new RampedArray([180, 180, 180], [51, 110, 156], [3, 3, 3]));
    }

    // Plays one tick. Pass draw = false to skip redrawing the screen (used to
    // play faster than one frame per tick); the final tick is always drawn.
    async run(draw: boolean = true) { 
        

        if(this.gameTime > 0) {

            // Decrement game time
            this.gameTime --; 

            // Late game: new items appear, and destroyed robots come back.
            this.spawnItems();
            this.respawnRobots();
            this.recordScores();
            this.repairAtNests();
            this.noteStillness();

            // Ask every robot that is alive and not busy for its next action.
            // Programs run in their own sandboxes, so they think in parallel.
            let deciding: number[] = [];
            let decisions: Promise<BotDecision>[] = [];
            for(var i = 0; i < this.programs.length; i++) {
                if(this.arena.robots[i].isAlive && !this.events.some(d =>d.robotID == i)){

                    // Make sure the robot's personal data is up to date in scanData.
                    this.scanData[i].robots[i] = structuredClone(this.arena.robots[i]);
                    
                    this.scanData[i].robots[i].lastScan = this.gameTime;
                    this.scanData[i].gameTime = this.gameTime;
                    this.scanData[i].robotCount = this.programs.length;

                    deciding.push(i);
                    decisions.push(this.programs[i].decide(this.scanData[i]));
                }
            }
            let results = await Promise.all(decisions);
            deciding.forEach((i, k) => this.notePlan(i, results[k].shown));
            // What a program printed (print in Python, console.log in JavaScript)
            // goes in its robot's log.
            deciding.forEach((i, k) => {
                const printed = results[k].printed;
                if (Array.isArray(printed)) for (const line of printed.slice(0, 3))
                    this.appendToLog(this.arena.robots[i], this.gameTime, 'Prints: ' + (Game.cleanLabel(String(line), 160) || '(an empty line)'));
            });

            for(var k = 0; k < deciding.length; k++) {
                var i = deciding[k];
                {
                    // If the program threw, the robot does nothing this turn
                    // and the error goes in its log.
                    let result = results[k];
                    // A program stopped earlier (it ran too long) does nothing; its
                    // log already says so, once.
                    if(result.stopped) {
                        if(this.lastError[i]) this.lastError[i].time = this.gameTime;
                        continue;
                    }
                    if(result.error !== undefined) {
                        const errorText = String(result.error);
                        // Put the line number first, so it survives when the
                        // on-screen log shortens a long entry.
                        const at = errorText.match(/^(.*) \(line (\d+)\)$/s);
                        let entry = errorText.startsWith('Program stopped') ? errorText
                            : at ? `Program error on line ${at[2]}: ${at[1]}` : `Program error: ${errorText}`;
                        // Every error is logged (the log shows a repeat as "×N"), so a
                        // program that fails every turn doesn't look like it failed once.
                        let robot = this.arena.robots[i];
                        if(robot.logEntry[robot.logEntry.length - 1] != entry) console.error(`${robot.name}: ${errorText}`);
                        this.appendToLog(robot, this.gameTime, entry);
                        this.lastError[i] = { time: this.gameTime, entry: entry };
                        // The first error of each robot also goes in the feed, so it is
                        // seen even when nobody is reading that robot's log.
                        if(!this.errorInFeed.has(i)) {
                            this.errorInFeed.add(i);
                            let what = entry.startsWith('Program error') ? `'s program failed${entry.slice('Program error'.length)}` : `: ${entry}`;
                            if(what.length > 100) what = what.slice(0, 99) + '…';
                            this.addToFeed('', this.colourOf(i), [{ text: robot.name, rgb: this.colourOf(i) },
                                { text: `${what} (see its log)`, rgb: [255, 120, 120] }]);
                        }
                    }

                    let action = this.checkAction(i, result.action);
                    if(result.error !== undefined) {
                        this.setActionResult(i, '', result.error, false);   // already logged as a program error
                    } else if(!action) {
                        this.setActionResult(i, '', `not a valid action: ${this.whyInvalid(result.action, !!(this.programs[i] as any).isPython)}`);
                    }
                        if(action) {
                            switch (action.command) {
                                case "attack":
                                    this.requestAttack(i, action);
                                    break;
                                case "drop":
                                    this.requestDrop(i, action);
                                    break;
                                case "take":
                                    this.requestTake(i, action);
                                    break;
                                case "activate":
                                    this.requestEquip(i, action);
                                    break;
                                case "inactivate":
                                    this.requestUnequip(i, action);
                                    break;
                                case "move":
                                    this.requestMove(i, action);
                                    break;
                                case "say":
                                    this.requestSay(i, action);
                                    break;
                                case "scan":
                                    this.requestScan(i, action);
                                    break; 
                                case "":
                                    // A plain Action() means "do nothing".
                                    break;
                                default:
                                    this.setActionResult(i, action.command, `unknown command "${action.command}"`);
                            }
                        }
                    }
                }
                    

                // Then resolve and remove any actions that are occuring now.
                if(this.events.length > 0) {

                    // Sort the events in reverse chronological order, by the tick
                    // each resolves on (a diagonal move can end part-way through a
                    // tick). Events on the same tick go in random order.
                    const order = (a: GameEvent, b: GameEvent) => (Math.floor(b.duration) - Math.floor(a.duration)) || (a.tieBreak - b.tieBreak);
                    this.events.sort(order);

                    // Evaluate any events that should have occurred by now.
                    while(this.events[0].duration >= this.gameTime) {
                        switch (this.events[0].action.command) {
                            case "attack":
                                this.resolveAttack(this.events[0]);
                                break;
                            case "drop":
                                this.resolveDrop(this.events[0]);
                                break;
                            case "take":
                                this.resolveTake(this.events[0]);
                                break;
                            case "activate":
                                this.resolveEquip(this.events[0]);
                                break;
                            case "inactivate":
                                this.resolveUnequip(this.events[0]);
                                break;
                            case "move":
                                this.resolveMove(this.events[0]);
                                break;
                            case "say":
                                this.resolveSay(this.events[0]);
                                break;
                            case "scan":
                                this.resolveScan(this.events[0]);
                                break;
                        }

                        // Remove the processed event, and stop if it was the last one.
                        this.events.shift();
                        if(this.events.length == 0) break;

                        // Resolving can change other events' times (an Ion Gun
                        // hit slows its target), so sort again.
                        this.events.sort(order);
                    }
                } 
            

                // Redraw the game window.
                if(draw || this.gameTime == 0) this.draw();
        }
    }

    // Draws the whole game window, and the result once time has run out.
    draw() {
        this.paper.erasePaper();
        this.displaySpectator();
        for(var i = 0; i < this.arena.robots.length; i++) {
            this.displayRobotStats(i);
        }
        if(this.gameTime == 0) this.showResult();
    }

    showResult() {
        let robots = this.arena.robots;
        if(robots.length == 0) return;

        let scores = robots.map((r, i) => this.arena.getScore(i));
        let best = Math.max(...scores);
        let winners = robots.filter((r, i) => scores[i] == best).map(r => r.name);

        let text = winners.length == 1
            ? `GAME OVER: ${winners[0]} wins with a score of ${best}`
            : `GAME OVER: Tie between ${winners.join(' and ')} with a score of ${best}`;

        this.paper.drawBanner(10, 22, text, [255, 215, 0]);
    }
    
    displayRobotStats(robotID: number) {

        if(this.arena.robots[robotID].isDisplayed) {
            var spriteWidth = 10;
            var mapRadius = 7;
            var mapFrameSize = (mapRadius * 2 + 1) * spriteWidth;
            var attributeDisplayWidth = 190;
            var robotDisplayWidth = mapFrameSize + attributeDisplayWidth;

            var leftDisplayFrame = 10 - (robotDisplayWidth + 10); 
            for(var i = 0; i <= robotID; i ++) {
                if(this.arena.robots[i].isDisplayed) leftDisplayFrame += (robotDisplayWidth + 10);
            }

            var topDisplayFrame = this.panelTop;
            var lineSpacing = 15;
            
            var x0 = this.arena.robots[robotID].pos.x - mapRadius;
            var y0 = this.arena.robots[robotID].pos.y - mapRadius;
            var x1 = this.arena.robots[robotID].pos.x + mapRadius;
            var y1 = this.arena.robots[robotID].pos.y + mapRadius;
         
            // Display text
            let statRGB = [180, 180, 180];
            let red = [255, 0, 0];

            // Display stats to left of map.
            let centerTextFrame = leftDisplayFrame + 120;
            let topTextFrame = topDisplayFrame + 10;

            // The robot's name, in its colour.
            this.paper.drawText(leftDisplayFrame + 10, topTextFrame, this.paper.fit(this.arena.robots[robotID].name, attributeDisplayWidth - 20, 'bold 14px Arial'), this.colourOf(robotID), 'left', 'bold 14px Arial');
            topTextFrame += lineSpacing;

            // What it's doing, in words: its plan note (from this.show), or else its latest action.
            const robot = this.arena.robots[robotID];
            const plan = this.plans[robotID];
            const failing = this.failingNow(robotID);
            const doing = !robot.isAlive ? 'Destroyed'
                : failing ? `⚠ ${failing.entry.replace(/^Program error on line (\d+): /, 'Error, line $1: ').replace(/^Program error: /, 'Error: ')}`
                : plan && plan.note ? `Plan: ${plan.note}`
                : robot.logEntry.length ? this.plainAction(robot, robot.logEntry[robot.logEntry.length - 1]) : 'Starting up';
            // Two lines if it needs them (an error message is worth reading in full).
            const width = attributeDisplayWidth - 20, font = '12px Arial';
            const words = doing.split(' ');
            let first = '';
            while (words.length && this.paper.fit(first + (first ? ' ' : '') + words[0], width, font) === first + (first ? ' ' : '') + words[0]) first += (first ? ' ' : '') + words.shift();
            if (!first) first = this.paper.fit(words.join(' '), width, font), words.length = 0;
            const doingRGB = failing && robot.isAlive ? [255, 120, 120] : [220, 220, 220];
            this.paper.drawText(leftDisplayFrame + 10, topTextFrame, first, doingRGB, 'left', font);
            if (words.length) this.paper.drawText(leftDisplayFrame + 10, topTextFrame + 14, this.paper.fit(words.join(' '), width, font), doingRGB, 'left', font);
            topTextFrame += lineSpacing + (words.length ? 14 : 0);
            const atHome = robot.isAlive && robot.pos.x == robot.nest.x && robot.pos.y == robot.nest.y;
            const where = !robot.isAlive ? `Back in ${Math.max(0, this.gameTime - (robot.deathTime - this.world.respawnDelay))} ticks`
                : atHome ? 'At home' : ((d: number) => `Out, ${d} ${d === 1 ? 'tile' : 'tiles'} from home`)(Math.max(Math.abs(robot.pos.x - robot.nest.x), Math.abs(robot.pos.y - robot.nest.y)));
            this.paper.drawText(leftDisplayFrame + 10, topTextFrame, where, statRGB, 'left', '12px Arial');
            topTextFrame += lineSpacing;

            topTextFrame += lineSpacing * 0.5;
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Score', this.arena.getScore(robotID), statRGB, true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Banked at home', this.bankedWorth(robotID), statRGB, true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Loot (worth)', this.carriedWorth(robotID), statRGB, true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Bounty earned', this.arena.bounty[robotID] || 0, statRGB, false);

            topTextFrame += lineSpacing * 0.5;
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Load (bulk)', robot.stats.bulk, statRGB, true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Ticks per step', robot.stats.getActionTime() + 1, statRGB, true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Scan range', robot.stats.scanRange, statRGB, true);

            topTextFrame += lineSpacing * 0.5;
            const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Armor', robot.stats.armor, this.hpsColor[robotID].value(), true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Weapons (damage)', sum(robot.stats.attack), this.hpsColor[robotID].value(), true);
            topTextFrame = this.paper.showStatus(centerTextFrame, topTextFrame, 'Shields', sum(robot.stats.shield), this.hpsColor[robotID].value(), false);
            // Its home and position, for reading its log.
            topTextFrame += lineSpacing * 0.5;
            this.paper.drawText(leftDisplayFrame + 10, topTextFrame, `Home (${robot.nest.x}, ${robot.nest.y}) · now (${robot.pos.x}, ${robot.pos.y})`, [120, 120, 120], 'left', '11px Arial');
            topTextFrame += lineSpacing;
            // The log goes under the stats; it is drawn last (below).
            topTextFrame += lineSpacing * 2;
            const logTop = topTextFrame;
            
            // Display scan view
            let leftMapFrame = leftDisplayFrame + attributeDisplayWidth;
            let topMapFrame = topDisplayFrame;

            // Cycle through all the tiles in the scan display box.
            for(var i = x0; i <= x1; i++) {
                for(var j = y0; j <= y1; j++) {
                    var tileScanID = -1;
                    var itemScanCount = 0;
                    var itemsValuable = false;
                    var robotScanID = -1;
                    var tileAlpha = 0;
                    var robotAlpha = 0;

                    // Grab tile and robot IDs if the plotted region doesn't fall outside of the arena map.
                    if(i >= 0 && i < this.world.size.x && j >= 0 && j < this.world.size.y) {
                        tileScanID = this.scanData[robotID].tileMap[i][j];
                        itemScanCount = this.scanData[robotID].itemMap[i][j].length;
                        itemsValuable = this.scanData[robotID].itemMap[i][j].some(item => item.stats.worth > 0);
                        robotScanID = this.scanData[robotID].robotMap[i][j];

                        // Scan will fade as data ages.
                        let decayRate = 0.02;
                        let decayFloor = 0.3;
                        tileAlpha = this.decay(decayRate, decayFloor, this.gameTime - this.scanData[robotID].scanTime[i][j]);
                        if(robotScanID >= 0) {
                            robotAlpha = this.decay(decayRate, decayFloor, this.gameTime - this.scanData[robotID].robots[robotScanID].lastScan);
                        }
                    }

                    // Draw tile.
                    if(tileScanID >= 0) {
                        this.paper.drawTile(
                            leftMapFrame,
                            topMapFrame,
                            this.world.tiles[tileScanID].sprite,
                            new Vector(i-x0, j-y0),
                            tileAlpha,
                            false);
                    }

                    // Draw items.
                    if(itemScanCount > 0) {
                        this.paper.drawTile(
                            leftMapFrame,
                            topMapFrame,
                            this.world.itemSprite,
                            new Vector(i-x0, j-y0),
                            itemsValuable ? tileAlpha : tileAlpha * 0.3,
                            false);
                    }

                    // Draw robot.
                    if(robotScanID >= 0) {
                        this.paper.drawRobotDot(
                            leftMapFrame + (i - x0 + 0.5) * spriteWidth,
                            topMapFrame + (j - y0 + 0.5) * spriteWidth,
                            spriteWidth * 0.5,
                            this.colourOf(robotScanID),
                            `${robotScanID + 1}`,
                            robotAlpha);
                    }
                }
            }
        
            // Draw self in center of map.
            if(this.arena.robots[robotID].isAlive) {
                this.paper.drawRobotDot(
                    leftMapFrame + (mapRadius + 0.5) * spriteWidth,
                    topMapFrame + (mapRadius + 0.5) * spriteWidth,
                    spriteWidth * 0.6,
                    this.colourOf(robotID),
                    `${robotID + 1}`);
            } else {
                
                topTextFrame = topMapFrame + 20;
                centerTextFrame = mapFrameSize / 2 + leftMapFrame;

                // A dark band behind the label, so the map doesn't show through it.
                this.paper.ctx.fillStyle = 'rgba(0,0,0,0.85)';
                this.paper.ctx.fillRect(leftMapFrame + 1, topTextFrame - 14, mapFrameSize - 2, 20);
                this.paper.drawListItem(centerTextFrame, topTextFrame, 'DESTROYED', red);

            }

            // Draw a frame around the map.
            this.paper.drawFrame(leftMapFrame, topMapFrame, mapFrameSize, mapFrameSize, this.colourOf(robotID));        

            // Display permissive terrain under map.
            topTextFrame = topDisplayFrame + mapFrameSize + 20;
            centerTextFrame = mapFrameSize / 2 + leftMapFrame;

            // (Every robot can walk on the same tiles, so they aren't listed here.)

            // Display inventory under map.
            topTextFrame += lineSpacing * 0.5;
            this.paper.drawListItem(centerTextFrame, topTextFrame, 'Inventory', [120, 120, 120]);

            for(var i = 0; i < this.arena.robots[robotID].items.length; i ++) {
                var color = [180, 180, 180];
                var text: string;
                if(this.arena.robots[robotID].items[i].isEquipped) color = [51, 110, 156];

                topTextFrame += lineSpacing;
                text = this.arena.robots[robotID].items[i].name;
                this.paper.drawListItem(centerTextFrame, topTextFrame, text, color);
            } 

            // Display items on ground under robot.
            let loc = this.arena.robots[robotID].pos;

            if(this.arena.itemMap[loc.x][loc.y].length>0) {
                topTextFrame += lineSpacing * 2;
                this.paper.drawListItem(centerTextFrame, topTextFrame, 'On Ground', [120, 120, 120]);          

                // Group items with the same name ("Armor ×3"), and show at most 6 lines.
                let counts = new Map<string, number>();
                this.arena.itemMap[loc.x][loc.y].forEach(item => {
                    let label = item.stats.worth > 0 ? item.name : `${item.name} (no value)`;
                    if(item.lockedUntil !== undefined && this.gameTime > item.lockedUntil) label += ' (locked)';
                    counts.set(label, (counts.get(label) || 0) + 1);
                });
                let lines = [...counts].map(([name, count]) => count > 1 ? `${name} ×${count}` : name);
                if(lines.length > 6) lines = lines.slice(0, 5).concat([`+${lines.length - 5} more`]);
                lines.forEach(text => {
                    topTextFrame += lineSpacing;
                    this.paper.drawListItem(centerTextFrame, topTextFrame, text, [180, 180, 180]);
                });
            }

            // The log, last: lines level with the lists under the map stop short
            // of the map's column, so they don't run into them.
            const listsTop = topDisplayFrame + mapFrameSize + 20 - lineSpacing, listsBottom = topTextFrame + 4;
            const logLeft = leftDisplayFrame + 50;
            this.paper.printLog(this.arena.robots[robotID], leftDisplayFrame + 40, logTop, this.duration,
                (y: number) => y >= listsTop && y <= listsBottom ? leftMapFrame - logLeft - 6 : 280);
         } 
    }

    colourOf(robotID: number) {
        return this.cardColours[robotID] || Game.robotColours[robotID % Game.robotColours.length];
    }

    // Each robot's colour from its card's hue (Cards.hueOf), so a robot looks
    // the same in the workshop and the arena. Robots whose hues are too close
    // to tell apart keep the standard colours instead.
    cardColours: number[][] = [];
    useCardColours(hues: number[]) {
        this.cardColours = Cards.battleHues(hues).map(h => Game.hueToRGB(h));
    }
    // Colours already chosen (with Cards.battleHues), one per robot in order.
    useHues(hues: number[]) {
        this.cardColours = hues.map(h => Game.hueToRGB(h));
    }
    static hueToRGB(hue: number): number[] {
        const s = 0.75, l = 0.62, c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hue / 60) % 2 - 1)), m = l - c / 2;
        const [r, g, b] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
        return [r, g, b].map(v => Math.round((v + m) * 255));
    }

    // Worth of the items lying on a robot's nest.
    bankedWorth(robotID: number) {
        let nest = this.arena.robots[robotID].nest;
        return this.arena.itemMap[nest.x][nest.y].reduce((sum, item) => sum + item.stats.worth, 0);
    }

    // Worth of the items a robot is carrying.
    // Worth of the loot a robot is carrying: the items it hasn't equipped.
    carriedWorth(robotID: number) {
        return this.arena.robots[robotID].items.filter(item => !item.isEquipped).reduce((sum, item) => sum + item.stats.worth, 0);
    }

    // Adds a line to the feed. `parts` colours the line piece by piece (for
    // example the raider's and the victim's names each in their own colour).
    addToFeed(text: string, rgb: number[], parts?: { text: string, rgb: number[] }[], kind?: 'kill' | 'raid' | 'bank' | 'prize') {
        this.events_feed.push({ time: this.gameTime, text: text, rgb: rgb, parts: parts, kind: kind });
    }

    // A feed line naming two robots, each in its own colour.
    feedParts(first: number, middle: string, second: number, end: string) {
        const grey = [180, 180, 180];
        return [
            { text: this.arena.robots[first].name, rgb: this.colourOf(first) }, { text: middle, rgb: grey },
            { text: this.arena.robots[second].name, rgb: this.colourOf(second) }, { text: end, rgb: grey }];
    }

    // Reports a raid in the feed and flashes it on the map. Several items
    // taken from the same nest by the same robot within 200 ticks are combined
    // into one line, even if other events came in between (the line then
    // moves up to be the newest).
    addRaidToFeed(raiderID: number, ownerID: number, worth: number) {
        let raider = this.arena.robots[raiderID], owner = this.arena.robots[ownerID];
        let index = this.events_feed.findLastIndex(e => e.raid !== undefined && e.raid.raider == raiderID && e.raid.owner == ownerID && e.time - this.gameTime < 200);
        let last = index >= 0 ? this.events_feed.splice(index, 1)[0] : undefined;
        if(last) this.events_feed.push(last);
        if(last && last.raid) {
            last.raid.items ++;
            last.raid.worth += worth;
            last.time = this.gameTime;
        } else {
            this.addToFeed('', this.colourOf(raiderID), undefined, 'raid');
            last = this.events_feed[this.events_feed.length - 1];
            let flash = { pos: new Vector(owner.nest.x, owner.nest.y), rgb: this.colourOf(raiderID), text: '', time: this.gameTime, drawn: 0 };
            last.raid = { raider: raiderID, owner: ownerID, items: 1, worth: worth, flash: flash };
        }
        let r = last.raid!;
        let details = ` (${r.items} item${r.items > 1 ? 's' : ''}, worth ${r.worth})`;
        last.text = `${raider.name} raided ${owner.name}'s nest${details}`;
        last.parts = this.feedParts(raiderID, ' raided ', ownerID, `'s nest${details}`);

        // One flash per raid, showing the total taken so far, restarted by each item.
        let flash = r.flash as { pos: Vector, rgb: number[], text: string, time: number, drawn: number };
        flash.text = `−${r.worth}`;
        flash.time = this.gameTime;
        flash.drawn = 0;
        this.flashes = this.flashes.filter(f => f !== flash && this.isRecent(f, Game.flashLife));
        this.flashes.push(flash);
    }

    // Reports a big bank in the feed and on the map: items put down on a
    // robot's own nest within 200 ticks of each other are added up, and once
    // they come to bigBankWorth or more (or include treasure), the bank is
    // announced, such as "Pirate banked a Dragon Egg (+180)".
    banks: { start: number, time: number, items: Item[], line: FeedEvent | null, flash: { pos: Vector, rgb: number[], text: string, time: number, drawn: number } }[] = [];
    static bigBankWorth = 50;

    // Items each robot picked up from its own nest (putting one back down
    // isn't announced as a bank).
    takenFromOwnNest = new WeakSet<Item>();

    addBankToFeed(robotID: number, item: Item) {
        let robot = this.arena.robots[robotID];
        let bank = this.banks[robotID];
        // A bank collects drops less than 200 ticks apart, for at most 400 ticks.
        if(!bank || bank.time - this.gameTime > 200 || bank.start - this.gameTime > 400) {
            bank = this.banks[robotID] = { start: this.gameTime, time: this.gameTime, items: [], line: null,
                flash: { pos: new Vector(robot.nest.x, robot.nest.y), rgb: this.colourOf(robotID), text: '', time: 0, drawn: 0 } };
        }
        bank.time = this.gameTime;
        bank.items.push(item);
        let worth = bank.items.reduce((sum, i) => sum + i.stats.worth, 0);
        if(!bank.line && worth < Game.bigBankWorth && !bank.items.some(i => i.isTreasure)) return;
        if(worth <= 0) return;

        let treasure = bank.items.filter(i => i.isTreasure);
        const a = (name: string) => (/^[AEIOU]/.test(name) ? 'an ' : 'a ') + name;
        let what = bank.items.length == 1 ? a(item.name)
                 : treasure.length == 1 ? `${a(treasure[0].name)} and ${bank.items.length - 1} more`
                 : `${bank.items.length} items`;
        let text = `${robot.name} banked ${what} (+${worth})`;
        if(!bank.line) {
            this.addToFeed(text, this.colourOf(robotID), undefined, 'bank');
            bank.line = this.events_feed[this.events_feed.length - 1];
        } else {
            // The bank's line moves up to be the newest.
            let index = this.events_feed.indexOf(bank.line);
            if(index >= 0) this.events_feed.push(this.events_feed.splice(index, 1)[0]);
        }
        bank.line.text = text;
        bank.line.time = this.gameTime;
        bank.line.parts = [{ text: robot.name, rgb: this.colourOf(robotID) }, { text: ` banked ${what} (+${worth})`, rgb: [180, 180, 180] }];
        bank.flash.text = `+${worth}`;
        bank.flash.time = this.gameTime;
        bank.flash.drawn = 0;
        let flash = bank.flash;
        this.flashes = this.flashes.filter(f => f !== flash && this.isRecent(f, Game.flashLife));
        this.flashes.push(flash);
    }

    // How long shots, raid flashes and kill marks stay on the spectator map, in ticks.
    static shotLife = 60;
    static flashLife = 120;
    static markLife = 800;

    // What each robot's program last chose to show (see Program.show), and
    // what it last said, for the spectator view.
    static showPlans = true;
    static speechLife = 300;
    plans: ({ target: Vector | null, note: string, key?: string, route?: Vector[] } | null)[] = [];
    speech: ({ text: string, time: number } | null)[] = [];

    // Text a robot shows on the map: control and right-to-left override
    // characters removed, and cut (on whole characters) to `max` with an ellipsis.
    static cleanLabel(text: any, max: number = 40): string {
        if (typeof text === 'number' || typeof text === 'boolean') text = String(text);
        if (typeof text !== 'string') return '';
        const chars = [...text.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()];
        return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : chars.join('');
    }

    planWarned = new Set<number>();
    notePlan(robotID: number, shown: any) {
        if(shown === undefined) return;
        if(!shown || typeof shown !== 'object') { this.plans[robotID] = null; return; }
        const t = shown.target;
        const ok = t && Number.isFinite(t.x) && Number.isFinite(t.y);
        const target = ok ? new Vector(Math.max(0, Math.min(this.world.size.x - 1, Math.round(t.x))), Math.max(0, Math.min(this.world.size.y - 1, Math.round(t.y)))) : null;
        // Say once (in the robot's log) why a target isn't drawn where it was meant to be.
        const problem = t === undefined || t === null ? '' : !ok ? 'show: the target should be a position {x, y}, so no route is drawn'
            : (target!.x !== t.x || target!.y !== t.y) ? `show: (${t.x}, ${t.y}) is not a tile on the map; showing (${target!.x}, ${target!.y})` : '';
        if (problem && !this.planWarned.has(robotID)) {
            this.planWarned.add(robotID);
            this.appendToLog(this.arena.robots[robotID], this.gameTime, problem);
        }
        const note = Game.cleanLabel(shown.note);
        this.plans[robotID] = (target || note) ? { target: target, note: note } : null;
        this.logPlan(robotID, note, target);
    }

    // Plan notes for Download logs: a line each time the note changes (the
    // same note with a new target just counts as a repeat).
    planLogs: { start: number, end: number, entry: string, note: string, count: number }[][] = [];
    logPlan(robotID: number, note: string, target: Vector | null) {
        const log = this.planLogs[robotID] || (this.planLogs[robotID] = []);
        const last = log[log.length - 1];
        if (last && last.note === note) {
            if (last.end !== this.gameTime) { last.end = this.gameTime; last.count++; }
            return;
        }
        const where = target ? ` at (${target.x}, ${target.y})` : '';
        log.push({ start: this.gameTime, end: this.gameTime, entry: note ? `Plan: ${note}${where}` : target ? `Plan: go to (${target.x}, ${target.y})` : 'Plan: none', note: note, count: 1 });
    }
    marks: { pos: Vector, rgb: number[], bounty: number, time: number, drawn: number }[] = [];

    // Whether a shot or flash should still be on the map. It is shown for its
    // life in ticks. At high speed one frame can cover many ticks, so it is
    // also shown for at least 3 frames, but never once it is more than 2
    // lives old: after a stretch played without drawing (Skip to next event,
    // the test bench), old effects don't all reappear at once.
    isRecent(effect: MapEffect, life: number) {
        const age = effect.time - this.gameTime;
        return age < life || (effect.drawn < 3 && age < 2 * life);
    }

    /**
     * The spectator view across the top of the screen: the whole map as it
     * really is, a scoreboard, and a feed of kills and respawns.
     */
    displaySpectator() {
        const left = 10, top = 34, tile = this.mapTile;
        const size = this.world.size;
        const robots = this.arena.robots;

        // (At the end, the game-over banner takes this spot.)
        if(this.gameTime > 0) this.paper.drawText(left, top - 8, `Time left: ${this.gameTime}`, [180, 180, 180], 'left', 'bold 13px Arial');

        // Tiles and items.
        for(let x = 0; x < size.x; x++) {
            for(let y = 0; y < size.y; y++) {
                const tileID = this.arena.tileMap[x][y];
                if(this.world.tiles[tileID].name != 'Wall' || this.isNextToFloor(x, y)) {
                    this.paper.drawSprite(left + x * tile, top + y * tile, this.world.tiles[tileID].sprite, tile, 1);
                }
                const items = this.arena.itemMap[x][y];
                if(items.length > 0) {
                    // A pile of only worthless items (respawn kit) is drawn faded.
                    const valuable = items.some(item => item.stats.worth > 0);
                    this.paper.drawSprite(left + x * tile, top + y * tile, this.world.itemSprite, tile, valuable ? 1 : 0.3);
                    if(items.length > 1) this.paper.drawText(left + x * tile + tile, top + y * tile + tile, `${items.length}`, [255, 255, 255], 'right', 'bold 11px Arial');
                    // Treasure is marked with a gold diamond.
                    if(items.some(item => item.isTreasure)) this.paper.drawText(left + x * tile + tile / 2, top + y * tile + tile * 0.75, '◆', [255, 205, 50], 'center', 'bold 17px Arial');
                }
            }
        }

        // Nests, as squares in each robot's colour, with a padlock while
        // items on them are still locked to everyone but their owner.
        robots.forEach((robot, i) => {
            this.paper.drawSquare(left + robot.nest.x * tile, top + robot.nest.y * tile, tile, this.colourOf(i), 2);
            const locked = this.arena.itemMap[robot.nest.x][robot.nest.y].some(item => item.lockedUntil !== undefined && this.gameTime > item.lockedUntil);
            if(locked) this.paper.drawPadlock(left + robot.nest.x * tile + tile * 0.55, top + robot.nest.y * tile - tile * 0.3, tile * 0.6, this.colourOf(i));
        });

        // The hub: a gold ring around it, and a countdown to the next prize
        // during the last 1,000 ticks before it appears.
        const hub = this.arena.hubCenter, next = this.nextHubPrize();
        if(hub && next >= 0 && next <= 1000) {
            const cx = left + (hub.x + 0.5) * tile, cy = top + (hub.y + 0.5) * tile;
            this.paper.drawRing(cx, cy, tile * 1.9, [255, 205, 50], 0.35 + 0.4 * (1 - next / 1000));
            this.paper.drawText(cx, cy - tile * 2.1, `prize in ${next}`, [255, 205, 50], 'center', 'bold 12px Arial');
        }

        // Where robots were destroyed: a large cross in the killer's colour,
        // outlined in black, with the bounty earned, fading over 800 ticks.
        this.marks = this.marks.filter(mark => this.isRecent(mark, Game.markLife));
        this.marks.forEach(mark => {
            const alpha = Math.max(1 - 0.75 * (mark.time - this.gameTime) / Game.markLife, mark.drawn < 3 ? 0.8 : 0);
            const cx = left + (mark.pos.x + 0.5) * tile, cy = top + (mark.pos.y + 0.5) * tile;
            this.paper.drawCross(cx, cy, tile * 1.1, mark.rgb, alpha);
            if(mark.bounty > 0) this.paper.drawText(cx, cy + tile * 1.25, `+${mark.bounty}`, mark.rgb, 'center', 'bold 12px Arial', alpha);
            mark.drawn ++;
        });

        // Shots from the last 60 ticks, fading out. At high speed a frame can
        // cover many ticks, so every shot is also shown for at least 3 frames.
        const shotLife = Game.shotLife;
        const shotAlpha = (shot: MapEffect) => Math.max(1 - (shot.time - this.gameTime) / shotLife, shot.drawn < 3 ? 0.7 : 0);
        this.shots = this.shots.filter(shot => this.isRecent(shot, shotLife));
        this.shots.forEach(shot => {
            this.paper.drawLine(left + (shot.from.x + 0.5) * tile, top + (shot.from.y + 0.5) * tile,
                                left + (shot.to.x + 0.5) * tile, top + (shot.to.y + 0.5) * tile, shot.rgb, shotAlpha(shot), 2);
        });

        // Plans (Program.show): each robot's route to its target, as far as it
        // knows the way, as a dotted line in its colour, and a ring at the target.
        if(Game.showPlans) robots.forEach((robot, i) => {
            const plan = this.plans[i];
            if(!robot.isAlive || !plan || !plan.target) return;
            const rgb = this.colourOf(i);
            // (The route is worked out again only when the robot or its target moves.)
            const key = `${robot.pos.x},${robot.pos.y}>${plan.target.x},${plan.target.y}`;
            if(plan.key !== key) { plan.key = key; plan.route = findPath(this.scanData[i], plan.target, true); }
            const route = plan.route || [];
            let x = left + (robot.pos.x + 0.5) * tile, y = top + (robot.pos.y + 0.5) * tile;
            for(const step of route) {
                const nx = left + (step.x + 0.5) * tile, ny = top + (step.y + 0.5) * tile;
                this.paper.drawDotted(x, y, nx, ny, rgb, 0.75);
                x = nx; y = ny;
            }
            this.paper.drawRing(left + (plan.target.x + 0.5) * tile, top + (plan.target.y + 0.5) * tile, tile * 0.45, rgb, 0.8);
        });

        // Robots, as numbered dots.
        robots.forEach((robot, i) => {
            if(robot.isAlive) this.paper.drawRobotDot(left + (robot.pos.x + 0.5) * tile, top + (robot.pos.y + 0.5) * tile, tile * 0.5, this.colourOf(i), `${i + 1}`);
        });
        // Above each robot: its plan's note (Program.show), and for a while
        // after it says something, what it said.
        if(Game.showPlans) robots.forEach((robot, i) => {
            if(!robot.isAlive) return;
            const cx = left + (robot.pos.x + 0.5) * tile, cy = top + robot.pos.y * tile;
            const said = this.speech[i] && this.speech[i]!.time - this.gameTime < Game.speechLife ? this.speech[i]!.text : '';
            const note = this.plans[i] ? this.plans[i]!.note : '';
            let lineY = cy - 3;
            for(const text of [note, said ? `“${said}”` : ''].filter(t => t)) {
                this.paper.drawLabel(cx, lineY, text, this.colourOf(i));
                lineY -= 14;
            }
        });

        // Where each shot landed: a ring in the shooter's colour, larger for a hit.
        this.shots.forEach(shot => {
            this.paper.drawRing(left + (shot.to.x + 0.5) * tile, top + (shot.to.y + 0.5) * tile,
                                shot.hit ? tile * 0.75 : tile * 0.4, shot.hit ? [255, 255, 255] : shot.rgb, shotAlpha(shot));
            shot.drawn ++;
        });

        // Raids: the raided nest flashes in the raider's colour, with the worth
        // taken floating up from it. Like shots, each is shown for at least 3 frames.
        const flashLife = Game.flashLife;
        this.flashes = this.flashes.filter(flash => this.isRecent(flash, flashLife));
        // Several flashes on the same nest (a bank and a raid) are stacked,
        // the older ones above, so each number can be read.
        const stacked = new Map<string, number>();
        this.flashes.slice().sort((a, b) => a.time - b.time).forEach(flash => {
            const key = `${flash.pos.x},${flash.pos.y}`, level = stacked.get(key) || 0;
            stacked.set(key, level + 1);
            const age = Math.min(flash.time - this.gameTime, flashLife) / flashLife;
            const alpha = Math.max(1 - age, flash.drawn < 3 ? 0.8 : 0);
            const cx = left + (flash.pos.x + 0.5) * tile, cy = top + (flash.pos.y + 0.5) * tile;
            this.paper.drawRing(cx, cy, tile * (0.7 + 0.6 * age), flash.rgb, alpha);
            this.paper.drawText(cx, cy - tile * (0.6 + 1.2 * age) - level * 17, flash.text, flash.rgb, 'center', 'bold 15px Arial', alpha);
            flash.drawn ++;
        });
        this.paper.drawFrame(left, top, size.x * tile, size.y * tile, [90, 90, 90]);

        // Scoreboard.
        const boardLeft = left + size.x * tile + 30;
        const columns = [['Robot', 0, 'left'], ['Score', 210, 'right'], ['Banked', 280, 'right'], ['Loot', 360, 'right'], ['Kills', 420, 'right'], ['Deaths', 485, 'right'], ['Status', 510, 'left']];
        let row = top + 10;
        columns.forEach(([title, x, align]) => this.paper.drawText(boardLeft + (x as number), row, title as string, [120, 120, 120], align as CanvasTextAlign, 'bold 13px Arial'));

        const order = robots.map((r, i) => i).sort((a, b) => this.arena.getScore(b) - this.arena.getScore(a));
        order.forEach(i => {
            const robot = robots[i];
            row += 26;
            const status = this.statusOf(i);
            this.paper.drawRobotDot(boardLeft + 8, row - 5, 8, this.colourOf(i), `${i + 1}`);
            this.paper.drawText(boardLeft + 22, row, this.paper.fit(robot.name, 140, 'bold 14px Arial'), this.colourOf(i), 'left', 'bold 14px Arial');
            const values = [this.arena.getScore(i), this.bankedWorth(i), this.carriedWorth(i), this.kills[i], this.deaths[i]];
            values.forEach((value, k) => this.paper.drawText(boardLeft + (columns[k + 1][1] as number), row, `${value}`, [220, 220, 220], 'right', '14px Arial'));
            this.paper.drawText(boardLeft + 510, row, this.world.respawnDelay > 0 || robot.isAlive ? status : 'Destroyed', robot.isAlive && !this.failingNow(i) ? [180, 180, 180] : [235, 87, 87], 'left', '13px Arial');
        });
        this.paper.drawText(boardLeft, top + 146, 'Score = Banked (items on its nest) + the robot\'s own worth (body, gear and loot) while it is home.', [150, 150, 150], 'left', '13px Arial');
        this.paper.drawText(boardLeft, top + 163, 'Loot = unequipped items it is carrying: they count while it is home, and are dropped if it is destroyed.', [150, 150, 150], 'left', '13px Arial');

        // Score over time.
        const boardWidth = this.paper.CANVAS_WIDTH - boardLeft - 10;
        const chartTop = top + 186, chartHeight = 219;   // below the two lines above, clear of them
        this.drawScoreChart(boardLeft, chartTop, boardWidth, chartHeight);

        // The latest kills, raids and big banks (the full list is under the canvas).
        const feedTop = chartTop + chartHeight + 25;
        const feedLines = Math.max(1, Math.floor((top + size.y * tile - feedTop - 10) / 18));
        this.paper.drawText(boardLeft, feedTop, 'Kills, raids and big banks (tick, newest first)', [120, 120, 120], 'left', 'bold 13px Arial');
        this.events_feed.slice(-feedLines).reverse().forEach((event, k) => {
            const y = feedTop + 22 + k * 18, alpha = k < 4 ? 1 : 0.6;
            const time = `${this.duration - event.time}`;
            this.paper.drawText(boardLeft + 36, y, time, [120, 120, 120], 'right', '13px Arial', alpha);
            this.paper.drawParts(boardLeft + 46, y, event.parts || [{ text: event.text, rgb: event.rgb }], boardWidth - 46, '13px Arial', alpha);
        });
    }

    // Samples every robot's worth for the chart: what it would score if it
    // were home right now (banked items, plus its own worth and everything it
    // carries while it's alive). Unlike the score, this doesn't drop to the
    // banked amount every time a robot leaves its nest.
    recordScores() {
        let elapsed = this.duration - this.gameTime;
        if(elapsed % this.scoreSampleTicks != 0) return;
        this.arena.robots.forEach((robot, i) => {
            if(!this.scoreHistory[i]) this.scoreHistory[i] = [];
            this.scoreHistory[i].push(this.worthIfHome(i));
        });
    }

    worthIfHome(robotID: number) {
        let robot = this.arena.robots[robotID];
        return this.bankedWorth(robotID) + (this.arena.bounty[robotID] || 0) + (robot.isAlive ? robot.stats.worth : 0);
    }

    // A line chart of each robot's score over the game so far.
    drawScoreChart(left: number, top: number, width: number, height: number) {
        const grey = [120, 120, 120];
        this.paper.drawText(left, top, 'Worth over time (banked + carried: the score each robot would have if it were home)', grey, 'left', 'bold 13px Arial');
        const chartTop = top + 10, chartBottom = top + height - 14;
        const samples = Math.max(2, Math.ceil(this.duration / this.scoreSampleTicks) + 1);
        // Each line ends at the robot's worth right now, not at the last sample.
        const now = (this.duration - this.gameTime) / this.scoreSampleTicks;
        const live = this.arena.robots.map((r, i) => this.worthIfHome(i));
        const best = Math.max(10, ...this.scoreHistory.flat(), ...live);
        const x = (k: number) => left + 30 + (width - 40) * k / (samples - 1);
        const y = (score: number) => chartBottom - (chartBottom - chartTop) * score / best;

        this.paper.drawLine(left + 30, chartBottom, left + width - 10, chartBottom, grey, 1, 1);
        this.paper.drawLine(left + 30, chartTop, left + 30, chartBottom, grey, 1, 1);
        this.paper.drawText(left + 26, chartTop + 8, `${best}`, grey, 'right', '10px Arial');
        this.paper.drawText(left + 26, chartBottom, '0', grey, 'right', '10px Arial');
        this.paper.drawText(left + 30, chartBottom + 12, 'start', grey, 'left', '10px Arial');
        this.paper.drawText(left + width - 10, chartBottom + 12, `tick ${this.duration}`, grey, 'right', '10px Arial');

        // Kills and raids, as ticks along the bottom in the colour of the robot
        // that made them.
        const at = (time: number) => x((this.duration - time) / this.scoreSampleTicks);
        // Each kind has its own mark: a cross for a kill, a tick for a raid, a
        // dot for a big bank and a gold diamond for a hub prize.
        this.events_feed.forEach(event => {
            const ex = at(event.time);
            if(event.kind == 'kill') this.paper.drawCross(ex, chartBottom - 7, 11, event.rgb, 0.9);
            else if(event.kind == 'bank') this.paper.drawRobotDot(ex, chartBottom - 5, 3.5, event.rgb, '', 0.9);
            else if(event.kind == 'prize') this.paper.drawText(ex, chartBottom - 1, '◆', event.rgb, 'center', 'bold 13px Arial', 0.9);
            else this.paper.drawLine(ex, chartBottom - 10, ex, chartBottom, event.rgb, 0.8, 2);
        });

        this.scoreHistory.forEach((history, i) => {
            for(let k = 1; k < history.length; k++) {
                this.paper.drawLine(x(k - 1), y(history[k - 1]), x(k), y(history[k]), this.colourOf(i), 1, 2);
            }
            // The line runs on to the live worth, with the robot's number at its end.
            if(history.length > 0) {
                const k = history.length - 1;
                if(now > k) this.paper.drawLine(x(k), y(history[k]), x(now), y(live[i]), this.colourOf(i), 1, 2);
                this.paper.drawRobotDot(Math.max(x(k), x(now)) + 8, y(now > k ? live[i] : history[k]), 6, this.colourOf(i), `${i + 1}`);
            }
        });
    }

    // Walls are only drawn where they border open ground, so the map stays readable.
    isNextToFloor(x: number, y: number) {
        for(let dx = -1; dx <= 1; dx++) {
            for(let dy = -1; dy <= 1; dy++) {
                const nx = x + dx, ny = y + dy;
                if(nx < 0 || ny < 0 || nx >= this.world.size.x || ny >= this.world.size.y) continue;
                if(this.world.tiles[this.arena.tileMap[nx][ny]].name != 'Wall') return true;
            }
        }
        return false;
    }

    decay(decayRate: number, decayFloor: number, elapsedTime: number) {
        if(decayRate > 1) decayRate = 1;
        if(decayFloor > 1) decayFloor = 1;

        // f(x) = (1-f)(1 – r)^t
        return (1-decayFloor) * Math.pow((1 - decayRate),elapsedTime) + decayFloor;
    }

    updateRobotPositions() {
        // Clear grid
        for(var i = 0; i < this.world.size.x; i++) {
            for(var j = 0; j < this.world.size.y; j++) {
                this.arena.robotMap[i][j] = -1;
            } 
        }

        // Add live robots
        for(var i = 0; i < this.arena.robots.length; i++) {
            if(this.arena.robots[i].isAlive) { 
                this.arena.robotMap[this.arena.robots[i].pos.x][this.arena.robots[i].pos.y] = i;
            }
        }
    }

    /**
     * Turns whatever a program returned into a safe action, or null. Programs
     * run in a sandbox, so their actions arrive as plain data and can't be trusted.
     */
    // Where each robot last stood, and since when (game time), so the
    // scoreboard can tell a robot that is out exploring from one standing still.
    still: { x: number, y: number, since: number }[] = [];
    noteStillness() {
        this.arena.robots.forEach((robot, i) => {
            const was = this.still[i];
            if (!was || !robot.isAlive || was.x !== robot.pos.x || was.y !== robot.pos.y) this.still[i] = { x: robot.pos.x, y: robot.pos.y, since: this.gameTime };
        });
    }
    // How long a robot has stood on one tile, in ticks.
    stillFor(i: number): number {
        const was = this.still[i];
        return was ? was.since - this.gameTime : 0;
    }

    // A robot's latest log entry, or ''.
    lastEntry(i: number): string {
        const log = this.fullLogs[i];
        return log && log.length ? log[log.length - 1].entry : '';
    }

    // What a robot is up to, for the scoreboard.
    statusOf(i: number): string {
        const robot = this.arena.robots[i];
        const atNest = robot.isAlive && robot.pos.x == robot.nest.x && robot.pos.y == robot.nest.y;
        return !robot.isAlive ? `Destroyed (back in ${Math.max(0, this.gameTime - (robot.deathTime - this.world.respawnDelay))})`
                 : this.isProtected(robot) ? `Protected (${this.gameTime - robot.protectedUntil})`
                 : this.failingNow(i) ? (this.failingNow(i)?.entry.startsWith('Program stopped') ? 'Program stopped' : 'Program failing')
                 : atNest ? 'At its nest'
                 : this.stillFor(i) >= 100 ? (/^Scans/.test(this.lastEntry(i)) ? 'Out, scanning' : 'Out, standing still')
                 : 'Out exploring';
    }

    // A log entry for the robot panel, without coordinates: "Moves to (3, 4)"
    // becomes "On the move, carrying 2 items".
    plainAction(robot: RobotData, entry: string): string {
        const loot = robot.items.filter(item => !item.isEquipped && item.stats.worth > 0).length;
        const carrying = loot ? `, carrying ${loot} ${loot === 1 ? 'item' : 'items'}` : '';
        if (/^Moves to \(/.test(entry)) return `On the move${carrying}`;
        return entry.replace(/ at \(\d+, \d+\)/g, '');
    }

    // Why checkAction turned down what a program returned, in words.
    whyInvalid(raw: any, python: boolean = false): string {
        if(python) return raw === undefined || raw === null ? 'run returned nothing (return an action, such as return Scan())' : 'run returned something that isn\'t an action';
        if(raw === undefined || raw === null) return 'run returned nothing (return an action, such as new Scan())';
        if(typeof raw !== 'object') return `run returned ${typeof raw === 'string' ? 'text' : 'a ' + typeof raw}, not an action such as new Scan()`;
        if(typeof raw.command !== 'string') return 'run returned an object that isn\'t an action (use new Move(...), new Scan() and so on)';
        const name = raw.command.charAt(0).toUpperCase() + raw.command.slice(1);
        if(typeof raw.target === 'number') return `${name} takes one position, such as new ${name}({ x: 3, y: 4 }), not separate numbers`;
        return `${name} needs a position with numbers x and y, such as new ${name}({ x: 3, y: 4 }) or new ${name}(item.pos)`;
    }

    checkAction(robotID: number, raw: any): Action | null {
        if(!raw || typeof raw !== 'object' || typeof raw.command !== 'string') return null;

        let action = new Action();
        action.command = raw.command;
        // An item can be named, or given itself (new Equip(item) works like new Equip(item.name)).
        action.item = typeof raw.item === 'string' ? raw.item : raw.item && typeof raw.item === 'object' && typeof raw.item.name === 'string' ? raw.item.name : '';
        action.index = Number.isInteger(raw.index) && raw.index >= 0 ? raw.index : -1;
        action.message = typeof raw.message === 'string' ? raw.message.slice(0, 200) : '';

        if(action.command == 'move' || action.command == 'attack') {
            if(!raw.target) return null;
            let x = Number(raw.target.x), y = Number(raw.target.y);
            if(!Number.isFinite(x) || !Number.isFinite(y)) return null;

            // Bring very distant targets closer along the same line, so paths
            // stay short. Aiming past a target still works.
            let pos = this.arena.robots[robotID].pos;
            let limit = 2 * Math.max(this.world.size.x, this.world.size.y);
            let dx = x - pos.x, dy = y - pos.y;
            let reach = Math.max(Math.abs(dx), Math.abs(dy));
            if(reach > limit) {
                dx *= limit / reach;
                dy *= limit / reach;
            }
            action.target = new Vector(Math.round(pos.x + dx), Math.round(pos.y + dy));
        }
        return action;
    }

    // Every itemSpawnInterval ticks, place a new random item on the map.
    // New items: one every itemSpawnInterval ticks. On a quarter map with
    // quarterSpawnSets they come as a set of four (one per quarter) every
    // four intervals, halfway through each stretch of four (with the default
    // 500: at ticks 1000, 3000, 5000, 7000 and 9000), so there are as many
    // items and the last set can still be collected.
    spawnItems() {
        this.spawnHubPrizes();
        let interval = this.world.itemSpawnInterval;
        let elapsed = this.duration - this.gameTime;
        if(interval <= 0 || elapsed <= 0 || elapsed >= this.duration) return;   // (none on the last tick: nobody could reach it)
        if(this.arena.quarters.length == 4 && this.world.quarterSpawnSets) {
            if(elapsed % (4 * interval) == 2 * interval) this.arena.spawnNewItems(elapsed / this.duration);
        } else if(elapsed % interval == 0) {
            this.arena.spawnNewItems(elapsed / this.duration);
        }
    }

    // The rules and schedule given to programs in myData.rules. The times
    // mirror spawnItems and spawnHubPrizes.
    gameRules(): GameRules {
        const w = this.world, newItemTimes: number[] = [], hubPrizeTimes: number[] = [];
        const interval = w.itemSpawnInterval, sets = this.arena.quarters.length == 4 && w.quarterSpawnSets;
        for(let elapsed = 1; elapsed < this.duration; elapsed ++) {
            if(interval > 0 && (sets ? elapsed % (4 * interval) == 2 * interval : elapsed % interval == 0)) newItemTimes.push(this.duration - elapsed);
            if(this.arena.hubCenter && w.hubPrizeStart > 0 && w.hubPrizeInterval > 0 && elapsed >= w.hubPrizeStart && (elapsed - w.hubPrizeStart) % w.hubPrizeInterval == 0) hubPrizeTimes.push(this.duration - elapsed);
        }
        const hub = this.arena.hubCenter;
        return {
            duration: this.duration, freshBankLock: w.freshBankLock, respawnDelay: w.respawnDelay,
            respawnProtection: w.respawnProtection, bountyShare: w.bountyShare, maxShieldBlock: w.maxShieldBlock,
            nestRepairInterval: w.nestRepairInterval, newItemTimes: newItemTimes,
            hub: hub ? { x: hub.x, y: hub.y } : null, hubPrizeTimes: hubPrizeTimes,
        };
    }

    // Hub prizes (see WorldData.hubPrizeStart), announced in the feed.
    spawnHubPrizes() {
        const start = this.world.hubPrizeStart, every = this.world.hubPrizeInterval;
        const elapsed = this.duration - this.gameTime;
        if(start <= 0 || every <= 0 || elapsed < start || elapsed >= this.duration || (elapsed - start) % every != 0) return;
        const prize = this.arena.spawnHubPrize(elapsed / this.duration);
        if(!prize) return;
        const a = (/^[AEIOU]/.test(prize.name) ? 'an ' : 'a ') + prize.name;
        const gold = [255, 205, 50];
        this.addToFeed(`Prize: ${a} (worth ${prize.stats.worth}) appeared in the hub`, gold, undefined, 'prize');
        const hub = this.arena.hubCenter!;
        this.flashes = this.flashes.filter(f => this.isRecent(f, Game.flashLife));
        this.flashes.push({ pos: new Vector(hub.x, hub.y), rgb: gold, text: `${prize.stats.worth}`, time: this.gameTime, drawn: 0 });
    }

    // Ticks until the next hub prize, or -1 if there's none to come.
    nextHubPrize() {
        const start = this.world.hubPrizeStart, every = this.world.hubPrizeInterval;
        if(!this.arena.hubCenter || start <= 0 || every <= 0) return -1;
        const elapsed = this.duration - this.gameTime;
        const next = elapsed < start ? start : start + Math.ceil((elapsed - start + 1) / every) * every;
        return next < this.duration ? next - elapsed : -1;
    }

    // Bring destroyed robots back respawnDelay ticks after they died, at their
    // nest. A robot standing on the nest is pushed off to the nearest free
    // tile, so it can't grab the nest's items the moment its owner returns.
    // They come back with a fresh, equipped starting kit that is worth 0
    // points, so destroying a respawned robot can't be farmed for score, and
    // they are briefly protected.
    respawnRobots() {
        if(this.world.respawnDelay <= 0) return;
        this.arena.robots.forEach((robot, i) => {
            if(robot.isAlive || this.gameTime > robot.deathTime - this.world.respawnDelay) return;

            let squatterID = this.arena.robotMap[robot.nest.x][robot.nest.y];
            if(squatterID >= 0 && squatterID != i) {
                let squatter = this.arena.robots[squatterID];
                let away = this.freeTileNear(squatter, robot.nest);
                if(away) {
                    this.arena.robotMap[robot.nest.x][robot.nest.y] = -1;
                    squatter.pos = away;
                    this.arena.robotMap[away.x][away.y] = squatterID;
                    this.appendToLog(squatter, this.gameTime, `Pushed off ${robot.name}'s nest as it respawns`);
                }
            }

            let spot = this.freeTileNear(robot, robot.nest);
            if(!spot) return;

            robot.items = structuredClone(this.world.robots[0].items);
            robot.items.forEach(item => {
                item.stats.worth = 0;
                item.isEquipped = true;
            });

            robot.isAlive = true;
            robot.pos = spot;
            robot.protectedUntil = this.gameTime - this.world.respawnProtection;
            this.arena.robotMap[robot.pos.x][robot.pos.y] = i;
            this.equipItems(robot);
            this.appendToLog(robot, this.gameTime, spot.isEqualTo(robot.nest) ? 'Respawns at its nest' : 'Respawns next to its occupied nest');
        });
    }

    // Equipped armor slowly repairs while its robot stands on its nest.
    repairAtNests() {
        let interval = this.world.nestRepairInterval;
        if(interval <= 0 || (this.duration - this.gameTime) % interval != 0) return;

        this.arena.robots.forEach(robot => {
            if(!robot.isAlive || robot.pos.x != robot.nest.x || robot.pos.y != robot.nest.y) return;

            let repaired = false;
            robot.items.forEach(item => {
                if(!item.isEquipped) return;
                let original = this.world.items.find(d => d.name === item.name);
                if(!original) return;
                if(item.stats.armor < original.stats.armor) {
                    item.stats.armor ++;
                    repaired = true;
                }
            });
            if(repaired) this.equipItems(robot);
        });
    }

    // The nearest tile to `place` (by walking distance) that the robot can stand
    // on and that no other robot is on, or null if there isn't one.
    freeTileNear(robot: RobotData, place: Vector): Vector | null {
        let distance = this.arena.walkingDistances(place);
        let best: Vector | null = null;
        for(let x = 0; x < this.world.size.x; x++) {
            for(let y = 0; y < this.world.size.y; y++) {
                if(distance[x][y] == Infinity || this.arena.robotMap[x][y] >= 0) continue;
                if(!robot.stats.permissiveTerrain.includes(this.world.tiles[this.arena.tileMap[x][y]].name)) continue;
                if(!best || distance[x][y] < distance[best.x][best.y]) best = new Vector(x, y);
            }
        }
        return best;
    }

    isProtected(robot: RobotData) {
        return robot.isAlive && this.gameTime > robot.protectedUntil;
    }

    // Stops every robot's program.
    stop() {
        this.programs.forEach(program => program.stop());
    }

    requestAttack(robotID: number, action: Action) {
        // Shooting at the tile you're on can't hit anything.
        const pos = this.arena.robots[robotID].pos;
        if(Math.round(action.target.x) == pos.x && Math.round(action.target.y) == pos.y) {
            this.setActionResult(robotID, 'attack', "can't attack your own tile");
            return;
        }
        let delay = this.arena.robots[robotID].stats.getActionTime();
        this.events.push(new GameEvent(robotID, action, this.gameTime - delay));
    }

    // Follows a shot along a path of tiles (from the tile after the
    // attacker's to the target's) until it hits a robot, a tile that blocks
    // it, or the path's end.
    traceShot(attackerID: number, path: Vector[], target: Vector) {
        let targetID = -1, shotEnd = this.arena.robots[attackerID].pos, blockedBy = '';
        for(let i = 0; i < path.length; i ++) {
            // Stop at the edge of the map.
            if(path[i].x < 0 || path[i].x >= this.world.size.x || path[i].y < 0 || path[i].y >= this.world.size.y) break;
            shotEnd = path[i];

            let tileID = this.arena.tileMap[path[i].x][path[i].y];
            let robotID = this.arena.robotMap[path[i].x][path[i].y];

            // Hit the first robot in the path (other than the attacker). This is
            // checked before the tile, so a robot standing in a doorway can be hit.
            // A spawn-protected robot doesn't stop a shot aimed past it.
            if(robotID >= 0 && robotID != attackerID) {
                const aimedHere = path[i].x == target.x && path[i].y == target.y;
                if(aimedHere || !this.isProtected(this.arena.robots[robotID])) {
                    targetID = robotID;
                    break;
                }
            }

            // Otherwise stop if the tile blocks the shot.
            if(!this.world.tiles[tileID].transparent) {
                blockedBy = this.world.tiles[tileID].name;
                break;
            }
        }
        return { targetID, shotEnd, blockedBy };
    }

    resolveAttack(action: GameEvent) {

        // A straight line of tiles can step around a corner one way but not
        // the other, so if the line toward the target is blocked, the shot
        // tries the line traced back from the target too. That way a robot can
        // hit another exactly when the other could hit it.
        let from = this.arena.robots[action.robotID].pos;
        let target = new Vector(Math.round(action.action.target.x), Math.round(action.action.target.y));
        let shot = this.traceShot(action.robotID, from.getPathTo(target), target);
        if(shot.blockedBy) {
            // (getPathTo leaves out the tile it starts from, so the line back
            // drops the attacker's tile and adds the target's.)
            let back = target.getPathTo(from).reverse().slice(1).concat([target]);
            let backShot = this.traceShot(action.robotID, back, target);
            if(!backShot.blockedBy) shot = backShot;
        }
        let targetID = shot.targetID;
        let shotEnd = shot.shotEnd;

        // Remember the shot so the spectator view can draw it (forgetting
        // ones too old to draw, for games that aren't being drawn).
        this.shots = this.shots.filter(shot => this.isRecent(shot, Game.shotLife));
        this.shots.push({
            from: new Vector(this.arena.robots[action.robotID].pos.x, this.arena.robots[action.robotID].pos.y),
            to: new Vector(shotEnd.x, shotEnd.y),
            time: this.gameTime,
            rgb: this.colourOf(action.robotID),
            hit: targetID >= 0,
            drawn: 0,
        });

        // A shot that hits nobody is logged as a miss.
        if(targetID == -1) {
            this.appendToLog(this.arena.robots[action.robotID], this.gameTime, `Misses its shot at ${new Vector(action.action.target.x, action.action.target.y).print()}${shot.blockedBy ? ` (blocked by ${shot.blockedBy})` : ''}`);
            this.setActionResult(action.robotID, 'attack', shot.blockedBy ? `blocked by ${shot.blockedBy}` : 'missed');
        }

        // Inflict damage on robot if there is one in path.
        // Attacking ends the attacker's own spawn protection.
        this.arena.robots[action.robotID].protectedUntil = Infinity;

        // A robot that has just respawned can't be damaged.
        if(targetID >= 0 && this.isProtected(this.arena.robots[targetID])) {
            let attacker = this.arena.robots[action.robotID];
            let defender = this.arena.robots[targetID];
            this.appendToLog(attacker, this.gameTime, `attacks ${defender.name}, but it is protected`);
            this.appendToLog(defender, this.gameTime, `Shot by ${attacker.name} while protected`);
            this.setActionResult(action.robotID, 'attack', 'target is protected');
            // No damage, so no lastHit: a protected robot isn't baited into
            // firing back (which would end its protection).
            targetID = -2;
        }

        if(targetID >= 0) {
            let attacker = this.arena.robots[action.robotID];
            let defender = this.arena.robots[targetID];

            // Shields block part of each element's attack, but never more
            // than maxShieldBlock of it, so every hit does some damage.
            let damage: number[] = [];
            for(let i = 0; i < defender.stats.elements.length; i ++) {
                let attack = attacker.stats.attack[i];
                let blocked = Math.min(defender.stats.shield[i], Math.ceil(attack * this.world.maxShieldBlock));
                damage.push(Math.max(0, attack - blocked));
            }
            let total = damage.reduce((a, b) => a + b, 0);

            // Both robots learn about the hit. The defender learns who fired and
            // roughly which way the shot came from (one of eight directions), and
            // exactly where from only if the attacker is within its scan range.
            this.appendToLog(attacker, this.gameTime, `attacks ${defender.name} for ${total} damage`);
            this.setActionResult(action.robotID, 'attack');
            this.appendToLog(defender, this.gameTime, `Hit by ${attacker.name} for ${total} damage`);
            const inRange = defender.pos.getDistanceTo(attacker.pos) <= defender.stats.scanRange;
            defender.lastHit = {
                attackerID: action.robotID,
                attackerName: attacker.name,
                from: inRange ? new Vector(attacker.pos.x, attacker.pos.y) : null,
                direction: this.compassDirection(defender.pos, attacker.pos),
                time: this.gameTime,
                damage: damage.slice(),
            };

            // Equipped armor absorbs the damage of every element from one
            // shared pool, and wears down as it does.
            let remaining = total;
            for(let i = 0; i < defender.items.length && remaining > 0; i ++) {
                let item = defender.items[i];
                if(!item.isEquipped) continue;
                let absorbed = Math.min(remaining, item.stats.armor);
                item.stats.armor -= absorbed;
                remaining -= absorbed;
            }

            // ElectroMagnetic damage also slows the target's current action,
            // but only once per action, so a robot can't be stun-locked. An
            // equipped EM Shield prevents the slow altogether.
            let emDamage = damage[2];
            if(emDamage > 0 && this.world.emSlowPerDamage > 0 && defender.stats.shield[2] == 0) {
                let pending = this.events.find(e => e.robotID == targetID);
                if(pending && !pending.slowed) {
                    pending.duration -= emDamage * this.world.emSlowPerDamage;
                    pending.slowed = true;
                }
            }

            // Recompute the defender's stats from its worn-down items.
            this.equipItems(defender);

            // Any damage the armor couldn't absorb kills the robot.
            if(remaining > 0) {
                // The attacker earns a bounty: a share of what the defender carried.
                // Not on the defender's own nest, where everything it carried
                // falls onto its pile and stays its own, so it loses nothing.
                const onOwnNest = defender.pos.isEqualTo(defender.nest);
                const carried = onOwnNest ? 0 : defender.items.reduce((sum, item) => sum + item.stats.worth, 0);
                const bounty = Math.round(carried * this.world.bountyShare);
                if(bounty > 0) this.arena.bounty[action.robotID] = (this.arena.bounty[action.robotID] || 0) + bounty;

                defender.isAlive = false;
                defender.deathTime = this.gameTime;
                this.marks = this.marks.filter(mark => this.isRecent(mark, Game.markLife));
                this.marks.push({ pos: new Vector(defender.pos.x, defender.pos.y), rgb: this.colourOf(action.robotID), bounty: bounty, time: this.gameTime, drawn: 0 });

                // Drop items and clear the robot from the map.
                while(defender.items.length > 0) this.dropItem(defender, 0, true);
                this.arena.robotMap[defender.pos.x][defender.pos.y] = -1;

                // Cancel any actions it still had queued.
                this.events = this.events.filter(e => e.robotID != targetID);

                // Write to event log.
                this.appendToLog(defender, this.gameTime, `dies :( destroyed by ${attacker.name}`);
                this.appendToLog(attacker, this.gameTime, bounty > 0 ? `Destroys ${defender.name} (+${bounty} bounty)` : `Destroys ${defender.name}`);
                this.kills[action.robotID] ++;
                this.deaths[targetID] ++;
                const bountyText = bounty > 0 ? ` (+${bounty} bounty)` : '';
                this.addToFeed(`${attacker.name} destroyed ${defender.name}${bountyText}`, this.colourOf(action.robotID),
                               this.feedParts(action.robotID, ' destroyed ', targetID, bountyText), 'kill');
            }
        }
    }

    // The rough direction from one position to another: a Vector whose x and y
    // are each -1, 0 or 1 (one of the eight compass directions).
    compassDirection(from: Vector, to: Vector) {
        let angle = Math.atan2(to.y - from.y, to.x - from.x);
        let step = Math.round(angle / (Math.PI / 4));
        return new Vector(Math.round(Math.cos(step * Math.PI / 4)), Math.round(Math.sin(step * Math.PI / 4)));
    }

    requestMove(robotID: number, action: Action) { 
        let destination = this.arena.robots[robotID].pos.getPathTo(action.target)[0];

        // A move to the tile the robot is already on does nothing.
        if(destination.isEqualTo(this.arena.robots[robotID].pos)) {
            this.setActionResult(robotID, 'move', 'already there');
            return;
        }

        let delay = this.arena.robots[robotID].stats.getActionTime();
        delay *= this.arena.robots[robotID].pos.getDistanceTo(destination);

        // Add action to event que.
        this.events.push(new GameEvent(robotID, action, this.gameTime - delay));   
        
        // Animate display elements
        this.coreColor[robotID].activate();
        this.batteryColor[robotID].activate();
        this.powerColor[robotID].activate();
    }

    resolveMove(action: GameEvent) {
        var destination = this.arena.robots[action.robotID].pos.getPathTo(action.action.target)[0];
        var tileID = this.arena.tileMap[destination.x][destination.y];
        var tileName = this.world.tiles[tileID].name;

        let permissiveTerrainIndex = this.arena.robots[action.robotID].stats.permissiveTerrain.findLastIndex(d => d === tileName);


        // Is another robot already standing there?
        let occupantID = this.arena.robotMap[destination.x][destination.y];
        let isOccupied = occupantID >= 0 && occupantID != action.robotID;

        // Two robots stepping into each other's tiles swap places, so robots
        // meeting head-on in a corridor can't block each other forever.
        if(isOccupied && permissiveTerrainIndex >= 0) {
            let mover = this.arena.robots[action.robotID];
            let other = this.arena.robots[occupantID];
            let otherMove = this.events.find(e => e.robotID == occupantID && e.action.command == 'move');
            if(otherMove) {
                let otherStep = other.pos.getPathTo(otherMove.action.target)[0];
                if(otherStep.isEqualTo(mover.pos)) {
                    // If the other robot's move finishes later, wait for it: the
                    // swap happens when the slower of the two moves finishes.
                    if(Math.floor(otherMove.duration) < Math.floor(this.gameTime)) {
                        const wait = new GameEvent(action.robotID, action.action, otherMove.duration);
                        wait.tieBreak = otherMove.tieBreak - 1;   // just before the other's move, which finds it and swaps
                        wait.slowed = action.slowed;
                        this.events.push(wait);
                        return;
                    }
                    let moverFrom = mover.pos;
                    mover.pos = destination;
                    other.pos = moverFrom;
                    this.arena.robotMap[mover.pos.x][mover.pos.y] = action.robotID;
                    this.arena.robotMap[other.pos.x][other.pos.y] = occupantID;

                    // The other robot's move is done too.
                    this.events = this.events.filter(e => e !== otherMove);
                    this.appendToLog(mover, this.gameTime, `Swaps places with ${other.name}`);
                    this.appendToLog(other, this.gameTime, `Swaps places with ${mover.name}`);
                    this.setActionResult(action.robotID, 'move');
                    this.setActionResult(occupantID, 'move');
                    this.coreColor[action.robotID].deactivate();
                    this.batteryColor[action.robotID].deactivate();
                    this.powerColor[action.robotID].deactivate();
                    return;
                }
            }

            // A robot stepping onto its own nest always gets in: whoever is
            // standing there swaps places with it, so no robot can be locked
            // out of its nest by another parking on it.
            let owner = this.arena.robots[action.robotID];
            if(destination.isEqualTo(owner.nest)) {
                let squatter = this.arena.robots[occupantID];
                let ownerFrom = owner.pos;
                owner.pos = destination;
                squatter.pos = ownerFrom;
                this.arena.robotMap[owner.pos.x][owner.pos.y] = action.robotID;
                this.arena.robotMap[squatter.pos.x][squatter.pos.y] = occupantID;
                this.appendToLog(owner, this.gameTime, `Takes back its nest from ${squatter.name}`);
                this.appendToLog(squatter, this.gameTime, `Pushed off ${owner.name}'s nest`);
                this.setActionResult(action.robotID, 'move');
                this.coreColor[action.robotID].deactivate();
                this.batteryColor[action.robotID].deactivate();
                this.powerColor[action.robotID].deactivate();
                return;
            }
        }

        // Can the robot move into this tile?
        if (permissiveTerrainIndex >= 0 && !isOccupied) {
            
            // Change position in arena.
            this.arena.robotMap[this.arena.robots[action.robotID].pos.x][this.arena.robots[action.robotID].pos.y] = -1;
            this.arena.robotMap[destination.x][destination.y] = action.robotID;

            // Change position in stats.
            this.arena.robots[action.robotID].pos = destination;

            // Write to event log
            this.appendToLog(this.arena.robots[action.robotID], this.gameTime, `Moves to ${destination.print()}`);
            this.setActionResult(action.robotID, 'move');

            
        } else {
            // Take damage if you run into something.

            // Write to event log.
            if(isOccupied) {
                this.appendToLog(this.arena.robots[action.robotID], this.gameTime, `Bumps into ${this.arena.robots[occupantID].name}`);
                this.setActionResult(action.robotID, 'move', `blocked by ${this.arena.robots[occupantID].name}`);
            } else {
                this.appendToLog(this.arena.robots[action.robotID], this.gameTime, `Collides with obstacle`);
                this.setActionResult(action.robotID, 'move', `blocked by ${tileName}`);
            }

            // this.takeDamage(this.arena.robots[action.robotID], 10);
            this.hpsColor[action.robotID].pulse();            
            this.chassisColor[action.robotID].pulse();        
        }

        // Animate display elements.
        this.coreColor[action.robotID].deactivate();
        this.batteryColor[action.robotID].deactivate();
        this.powerColor[action.robotID].deactivate();
    }

    // Finds the item a command refers to. With an index, it is the item at
    // that place in the list, if it has the right name. Otherwise, with several
    // items of the same name, prefer one in the right state: an unequipped one
    // to equip, an equipped one to unequip, and an unequipped one to drop.
    findItem(items: Item[], name: string, prefer: 'equipped' | 'unequipped', index: number = -1) {
        if(index >= 0) return items[index] && items[index].name === name ? index : -1;
        let wanted = items.findLastIndex(d => d.name === name && d.isEquipped == (prefer == 'equipped'));
        return wanted >= 0 ? wanted : items.findLastIndex(d => d.name === name);
    }

    // The reason an Equip, Unequip or Drop names no item the robot has.
    missingItem(action: Action) {
        return action.index >= 0 ? `has no ${action.item} at index ${action.index}` : `has no ${action.item}`;
    }

    requestEquip(robotID: number, action: Action) {

        // Does item exist in inventory?
        let itemID = this.findItem(this.arena.robots[robotID].items, action.item, 'unequipped', action.index);
        if(itemID >= 0 && this.arena.robots[robotID].items[itemID].isEquipped) {
            // Equipping an item that is already equipped would do nothing.
            this.setActionResult(robotID, 'equip', `${action.item} is already equipped`);
        } else if(itemID >= 0) {
    
            let delay = this.arena.robots[robotID].stats.getActionTime();

            // Add action to event que.
            this.events.push(new GameEvent(robotID, action, this.gameTime - delay)); 
        } else {
            this.setActionResult(robotID, 'equip', this.missingItem(action));
        }
    }

    resolveEquip(event: GameEvent) {

        // Move item to the top of the list and set to active.
        let itemID = this.findItem(this.arena.robots[event.robotID].items, event.action.item, 'unequipped', event.action.index);
        if(itemID >= 0) {
            this.arena.robots[event.robotID].items.unshift(this.arena.robots[event.robotID].items.splice(itemID, 1)[0]);
            this.arena.robots[event.robotID].items[0].isEquipped = true;

            // Write to event log.
            this.appendToLog(this.arena.robots[event.robotID], this.gameTime, `Equips its ${event.action.item}`);
            this.setActionResult(event.robotID, 'equip');
        } else {
            this.setActionResult(event.robotID, 'equip', this.missingItem(event.action));
        }

        // Equip items and apply mods.
        this.equipItems(this.arena.robots[event.robotID]);
    }

    requestUnequip(robotID: number, action: Action) {

        // Does item exist in inventory?
        let itemID = this.findItem(this.arena.robots[robotID].items, action.item, 'equipped', action.index);
        if(itemID >= 0 && !this.arena.robots[robotID].items[itemID].isEquipped) {
            // Unequipping an item that isn't equipped would do nothing.
            this.setActionResult(robotID, 'unequip', `${action.item} isn't equipped`);
        } else if(itemID >= 0) {

            let delay = this.arena.robots[robotID].stats.getActionTime();

            // Add action to event que.
            this.events.push(new GameEvent(robotID, action, this.gameTime - delay)); 
        } else {
            this.setActionResult(robotID, 'unequip', this.missingItem(action));
        }
    }

    resolveUnequip(event: GameEvent) {

        // Move item to the bottom of the list and set to inactive.
        let itemID = this.findItem(this.arena.robots[event.robotID].items, event.action.item, 'equipped', event.action.index);
        if(itemID >= 0) {
            this.arena.robots[event.robotID].items[itemID].isEquipped = false;
            this.arena.robots[event.robotID].items.push(this.arena.robots[event.robotID].items.splice(itemID, 1)[0]);          
        
            // Write to event log.
            this.appendToLog(this.arena.robots[event.robotID], this.gameTime, `Unequips its ${event.action.item}`);
            this.setActionResult(event.robotID, 'unequip');
        } else {
            this.setActionResult(event.robotID, 'unequip', this.missingItem(event.action));
        }

        // Equip items and apply mods.
        this.equipItems(this.arena.robots[event.robotID]);
    }

    requestDrop(robotID: number, action: Action) {

        // Does item exist in inventory?
        let itemID = this.findItem(this.arena.robots[robotID].items, action.item, 'unequipped', action.index);
        if(itemID >= 0) {

            let delay = this.arena.robots[robotID].stats.getActionTime();

            // Add action to event que.
            this.events.push(new GameEvent(robotID, action, this.gameTime - delay)); 
        } else {
            this.setActionResult(robotID, 'drop', this.missingItem(action));
        }
    }

    resolveDrop(event: GameEvent) {
        let robot = this.arena.robots[event.robotID]
        let itemID = this.findItem(robot.items, event.action.item, 'unequipped', event.action.index);

        if(itemID >= 0) {
            let item = robot.items[itemID];
            this.dropItem(robot, itemID);
            if(robot.pos.isEqualTo(robot.nest) && !this.takenFromOwnNest.has(item)) this.addBankToFeed(event.robotID, item);
            this.takenFromOwnNest.delete(item);
            this.setActionResult(event.robotID, 'drop');
        } else {
            this.setActionResult(event.robotID, 'drop', this.missingItem(event.action));
        }
    }

    requestTake(robotID: number, action: Action) {

        // Does the robot have enough room in its inventory?
        if(this.arena.robots[robotID].stats.maxCarry > this.arena.robots[robotID].items.length) {
            let choice = this.chooseTake(robotID, action);
            if(choice.itemID >= 0) {

                let delay = this.arena.robots[robotID].stats.getActionTime();

                // Add action to event que.
                this.events.push(new GameEvent(robotID, action, this.gameTime - delay)); 
            } else {
                // A robot that tries to take something learns what is really on its tile,
                // and, on a destroyed robot's nest, that its owner is destroyed (so
                // canTake says no until the owner is back).
                this.seeOwnTile(robotID);
                if(choice.reason.startsWith('nest is locked')) this.learnNestOwner(robotID);
                this.setActionResult(robotID, 'take', choice.reason);
            }
        } else {
            this.setActionResult(robotID, 'take', 'inventory full');
        }
    }

    resolveTake(event: GameEvent) {

        // Move item to inventory.
        let location = this.arena.robots[event.robotID].pos;
        let choice = this.chooseTake(event.robotID, event.action);

        if(choice.itemID >= 0) {
            let item = this.arena.itemMap[location.x][location.y].splice(choice.itemID, 1)[0];
            delete item.lockedUntil;
            // Remember items a robot picks up from its own nest: putting them
            // back isn't a new bank.
            if(location.isEqualTo(this.arena.robots[event.robotID].nest)) this.takenFromOwnNest.add(item);
            else this.takenFromOwnNest.delete(item);
            this.arena.robots[event.robotID].items.push(item);
            
            // Write to event log.
            this.appendToLog(this.arena.robots[event.robotID], this.gameTime, `Takes the ${event.action.item}`);

            // Taking something of value from another robot's nest is a raid.
            let ownerID = this.nestOwner(location);
            if(ownerID >= 0 && ownerID != event.robotID && item.stats.worth > 0) this.addRaidToFeed(event.robotID, ownerID, item.stats.worth);
            this.seeOwnTile(event.robotID);
            this.setActionResult(event.robotID, 'take');
        } else {
            this.seeOwnTile(event.robotID);
            this.setActionResult(event.robotID, 'take', choice.reason);
        }

        // Equip items and apply mods.
        this.equipItems(this.arena.robots[event.robotID]);
    }

    requestScan(robotID: number, call: Action) {

        // Set scan range and delay. Without a Scanner there's nothing to see.
        call.range = this.arena.robots[robotID].stats.scanRange;
        if(call.range <= 0) {
            this.setActionResult(robotID, 'scan', 'no Scanner equipped');
            return;
        }

        let delay = this.arena.robots[robotID].stats.getActionTime();

        // Add action to event queue.
        this.events.push(new GameEvent(robotID, call, this.gameTime - delay));

        // Animate display elements.
        this.scannerColor[robotID].activate();
        this.batteryColor[robotID].activate();
        this.powerColor[robotID].activate();

    }

    resolveScan(event: GameEvent) {

        // Set rane and perform scan.        
        let range = this.arena.robots[event.robotID].stats.scanRange;
        this.scanData[event.robotID] = this.arena.scan(this.arena.robots[event.robotID].pos, range, this.scanData[event.robotID], this.gameTime);
        
        // Write to event log.
        this.appendToLog(this.arena.robots[event.robotID], this.gameTime, "Scans the area");
        this.setActionResult(event.robotID, 'scan');

        // Animate display elements.
        this.scannerColor[event.robotID].deactivate();
        this.batteryColor[event.robotID].deactivate();
        this.powerColor[event.robotID].deactivate();
    }

    requestSay(robotID: number, call: Action) {
        // Say needs some text (a string).
        if(call.message.trim() == '') {
            this.setActionResult(robotID, 'say', 'nothing to say');
            return;
        }
        // Add action to event queue.
        this.events.push(new GameEvent(robotID, call, this.gameTime));
    }

    resolveSay(event: GameEvent) {
        this.speech[event.robotID] = { text: Game.cleanLabel(event.action.message, 60), time: this.gameTime };
        // Write to event log.
        this.appendToLog(this.arena.robots[event.robotID], this.gameTime, 'Says: ' + event.action.message);
        this.setActionResult(event.robotID, 'say');
    }

    equipItems(robot: RobotData) {
        // Unequip any items over the max.
        for(var i = robot.stats.maxEquip; i < robot.items.length; i ++) {
            robot.items[i].isEquipped = false;
        }

        // Recompute attributes based on equipped items.
        robot.stats.copy(robot.baseStats); 

        for(var i = 0; i < robot.items.length; i ++) {
            if(robot.items[i].isEquipped) {
                robot.stats.add(robot.items[i].stats);
            } else {
                // Carried items still count toward worth and bulk.
                robot.stats.worth += robot.items[i].stats.worth;
                robot.stats.bulk += robot.items[i].stats.bulk;
            }
        }

    }

    // The item a Take picks up from the robot's tile, or why it can't take one.
    // Without an index, it is the most valuable copy it may take, so a robot
    // never takes a worthless copy when a valuable one is there. Nobody can
    // take from the nest of a destroyed robot, and only a nest's owner can
    // take items just put down there (see WorldData.freshBankLock).
    chooseTake(robotID: number, action: Action): { itemID: number, reason: string } {
        let location = this.arena.robots[robotID].pos;
        let cell = this.arena.itemMap[location.x][location.y];
        let named = cell.map((item, i) => i).filter(i => cell[i].name === action.item && (action.index < 0 || i == action.index));
        if(named.length == 0) {
            return { itemID: -1, reason: action.index >= 0 ? `no ${action.item} at index ${action.index}` : `no ${action.item} here` };
        }
        if(this.isLockedNest(robotID, location)) return { itemID: -1, reason: 'nest is locked while its owner is destroyed' };

        let free = named.filter(i => !this.isFreshlyBanked(robotID, location, cell[i]));
        if(free.length == 0) return { itemID: -1, reason: `${action.item} was banked too recently` };
        let best = free.reduce((a, b) => cell[b].stats.worth >= cell[a].stats.worth ? b : a);
        return { itemID: best, reason: '' };
    }

    // The robot whose nest is at this location, or -1.
    nestOwner(location: Vector) {
        return this.arena.robots.findIndex(r => r.nest.isEqualTo(location));
    }

    // Whether an item on a nest was put down too recently for this robot to take it.
    isFreshlyBanked(robotID: number, location: Vector, item: Item) {
        let owner = this.nestOwner(location);
        return owner >= 0 && owner != robotID && item.lockedUntil !== undefined && this.gameTime > item.lockedUntil;
    }

    // A nest's items can't be taken while its owner is destroyed, so a robot
    // can't be shot off its nest and then robbed before it can come back.
    isLockedNest(robotID: number, location: Vector) {
        return this.arena.robots.some((r, i) => i != robotID && !r.isAlive && r.nest.isEqualTo(location));
    }

    // A robot always knows what is on its own tile after it takes or drops
    // something there, so its item map doesn't go stale.
    learnNestOwner(robotID: number) {
        const here = this.arena.robots[robotID].pos;
        this.arena.robots.forEach((owner, i) => {
            if(i == robotID || !owner.nest.isEqualTo(here)) return;
            const view = this.arena.publicView(owner);
            view.lastScan = this.gameTime;
            this.scanData[robotID].robots[i] = view;
        });
    }

    seeOwnTile(robotID: number) {
        let robot = this.arena.robots[robotID];
        if(!robot.isAlive) return;
        this.scanData[robotID].itemMap[robot.pos.x][robot.pos.y] = structuredClone(this.arena.itemMap[robot.pos.x][robot.pos.y]);
    }

    // Puts an item down on the robot's tile. When the robot is destroyed
    // (`destroyed`), the log says it lost the item rather than dropped it.
    dropItem(robot: RobotData, itemID: number, destroyed: boolean = false) {
        if(robot.items.length > itemID) {
            let location = robot.pos;

            this.appendToLog(robot, this.gameTime, destroyed ? `Loses its ${robot.items[itemID].name} (destroyed)` : `Drops its ${robot.items[itemID].name}`);

            let item = robot.items.splice(itemID, 1)[0];
            item.isEquipped = false;

            // An item put down on a nest is locked to everyone but the nest's
            // owner for a while (freshBankLock ticks).
            if(this.world.freshBankLock > 0 && this.nestOwner(location) >= 0) item.lockedUntil = this.gameTime - this.world.freshBankLock;
            else delete item.lockedUntil;
            this.arena.itemMap[location.x][location.y].push(item);
    
            this.equipItems(robot);
            this.seeOwnTile(robot.robotID);
        }
    }

    appendToLog(robot: RobotData, time: number, entry: string) {
        // The on-screen log: the same entry repeated in a row is shown once with a count.
        let last = robot.logEntry.length - 1;
        if(last >= 0 && robot.logEntry[last] == entry) {
            robot.logRepeat[last] ++;
            robot.logTime[last] = time;
        } else {
            robot.logTime.push(time);
            robot.logEntry.push(entry);
            robot.logRepeat.push(1);
            if(robot.logTime.length > robot.maxLogLength) {
                robot.logTime.shift();
                robot.logEntry.shift();
                robot.logRepeat.shift();
            }
        }

        // The full log, for downloading.
        let log = this.fullLogs[robot.robotID];
        if(!log) log = this.fullLogs[robot.robotID] = [];
        let previous = log[log.length - 1];
        if(previous && previous.entry == entry) {
            previous.end = time;
            previous.count ++;
        } else {
            log.push({ start: time, end: time, entry: entry, count: 1 });
        }
    }

    // Records how the robot's last action turned out, for its program to read.
    setActionResult(robotID: number, command: string, failure: string = '', log: boolean = true) {
        // Failed attacks and moves are already logged ("Misses", "Bumps into", ...);
        // log every other failure so a program's mistakes show up in its log.
        if(log && failure && command != 'attack' && command != 'move') {
            const what = command ? command.charAt(0).toUpperCase() + command.slice(1) : 'Action';
            this.appendToLog(this.arena.robots[robotID], this.gameTime, `${what} failed: ${failure}`);
        }
        this.arena.robots[robotID].lastAction = {
            command: command,
            status: failure ? 'failed' : 'done',
            reason: failure,
            time: this.gameTime,
        };
    }

    // All robots' full logs as plain text.
    fullLogText() {
        let lines: string[] = [];
        this.arena.robots.forEach((robot, i) => {
            lines.push(`=== ${robot.name} ===`);
            // The robot's log and its plan notes, in time order (gameTime counts down).
            const merged = [...(this.fullLogs[i] || []), ...(this.planLogs[i] || [])].sort((a, b) => b.start - a.start);
            merged.forEach(line => {
                // Ticks since the start of the game (logs store gameTime, which counts down).
                let start = this.duration - line.start, end = this.duration - line.end;
                let when = line.count > 1 ? `${start}-${end}` : `${start}`;
                let repeat = line.count > 1 ? ` (x${line.count})` : '';
                lines.push(`${when}\t${line.entry}${repeat}`);
            });
            lines.push('');
        });
        return lines.join('\n');
    } 
}