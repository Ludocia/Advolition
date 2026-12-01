 
class Item {   
    name: string;
    stats: Stats;
    timeToEquip: number = 10;
    isEquipped: boolean = false;
    isTreasure: boolean = false;   // treasure does nothing; it is only worth points

    // Set on an item just put down on a nest: until gameTime falls to this
    // value, only the nest's owner can take it (see WorldData.freshBankLock).
    lockedUntil?: number;

    constructor(name: string, effects: Stats) {
        this.name = name;
        this.stats = effects;
    }
}

class Stats {
    worth = 0;
    bulk = 0;

    elements: string[] = [];

    // One shared pool of armor points. Damage of every element wears it down.
    armor = 0;

    maxCarry = 0;
    maxEquip = 0;

    scanTime = 0;
    scanRange = 0;

    attack: number[] = [];

    shield: number[] = [];

    permissiveTerrain: string[] = [];

    constructor() {
        this.elements.push('Kinetic');
        this.elements.push('Thermal');
        this.elements.push('ElectroMagnetic');

        for(var i = 0; i < this.elements.length ; i ++) {
            this.shield.push(0);
            this.attack.push(0);
        }

    }

    add(stats: Stats) {
        this.worth += stats.worth;
        this.bulk += stats.bulk;
        this.armor += stats.armor;

        for(var i = 0; i < this.elements.length; i ++) {
            this.shield[i] += stats.shield[i];
            this.attack[i] += stats.attack[i];
        }

        this.maxCarry += stats.maxCarry;
        this.maxEquip += stats.maxEquip;

        this.scanTime += stats.scanTime;
        this.scanRange += stats.scanRange;

        for(var i = 0; i < stats.permissiveTerrain.length; i ++) {
            this.permissiveTerrain.push(stats.permissiveTerrain[i]);
        }
    } 

    copy(stats: Stats) {
        this.worth = stats.worth;
        this.bulk = stats.bulk;
        this.armor = stats.armor;

        for(var i = 0; i < this.elements.length ; i ++) {
            this.shield[i] = stats.shield[i];
            this.attack[i] = stats.attack[i];
        }

        this.maxCarry = stats.maxCarry;
        this.maxEquip = stats.maxEquip;

        this.scanTime = stats.scanTime;
        this.scanRange = stats.scanRange;

        // Copy the list so later add() calls don't change the source stats.
        this.permissiveTerrain = [...stats.permissiveTerrain];
    } 

    getActionTime() {
        return this.bulk;
    }
}

class Robot {   
    baseStats = new Stats();
    stats = new Stats();
    items: Item[] = [];

    constructor(items: Item[]) {

        this.baseStats.maxCarry = 8;
        this.baseStats.maxEquip = 4;

        // Robots have an inherent worth and bulk
        this.baseStats.worth = 10;
        this.baseStats.bulk = 4;

        this.baseStats.permissiveTerrain = [
            'Floor',
            'Door',
            'Nest'
        ]

        var ID: number; 
        
        this.stats.copy(this.baseStats);

        // Add items
        ID = items.findLastIndex(d => d.name === "Blaster");
        if(ID >= 0) this.items.push(structuredClone(items[ID]));

        ID = items.findLastIndex(d => d.name === "Scanner");
        if(ID >= 0) this.items.push(structuredClone(items[ID]));

        ID = items.findLastIndex(d => d.name === "Armor");
        if(ID >= 0) this.items.push(structuredClone(items[ID])); 
    }

        

}

class Tile {
    name: string;
    key: string;
    sprite: Vector;
    transparent: boolean;
    speed: number;

    constructor(name: string, key: string, sprite: Vector, transparent: boolean, speed: number){
        this.name = name;
        this.key = key;
        this.sprite = sprite;
        this.transparent = transparent;
        this.speed = speed;
    }
}

class WorldData {
    maxRobotCount: number = 10;
    size: Vector = new Vector(10, 10);
    itemSprite = new Vector(18, 27);
    sketch: string[] = [];
    entrances: Vector[] = [];
    tiles: Tile[] = [];
    items: Item[] = [];
    robots: Robot[] = [];

    // Late-game settings (in ticks). A new random item appears every
    // itemSpawnInterval ticks, and a destroyed robot comes back at its nest
    // respawnDelay ticks after it died. Set either to 0 to turn it off.
    startingItems = 10;
    itemSpawnInterval = 500;
    respawnDelay = 500;

    // Items that appear later are worth more: an item's worth is multiplied by
    // 1 + lateValueBonus * (the fraction of the game gone), so by the end new
    // items are worth (1 + lateValueBonus) times as much. New items are also
    // more often treasure as the game goes on: from treasureChanceStart at the
    // start to treasureChanceEnd at the end.
    treasures: Item[] = [];
    lateValueBonus = 2;
    treasureChanceStart = 0.1;
    treasureChanceEnd = 0.6;

    // Destroying a robot earns a bounty: this share of the worth it was
    // carrying (0 for a robot carrying only its worthless respawn kit).
    bountyShare = 0.4;

    // A respawned robot can't be damaged for this many ticks, unless it
    // attacks first. 0 turns protection off.
    respawnProtection = 100;

    // Combat settings. A shield can block at most this fraction of each
    // element's damage per hit. While a robot stands on its nest, its
    // each equipped armor item regains 1 point every nestRepairInterval
    // ticks, up to the item's original armor (0 turns repair off).
    maxShieldBlock = 0.5;
    nestRepairInterval = 15;

    // Quarter maps: the dungeon is built a quarter at a time around a 5x5
    // home room for each nest, with the same amount of open ground
    // (quarterFloor tiles) in every quarter. quarterRoomChance is the chance
    // that each new feature is a room rather than a corridor. Nests are at
    // least quarterNestSpacing steps apart, and each nest's average walking
    // distance to the others is within quarterBalance steps of every other
    // nest's. false makes an ordinary dungeon.
    quarterMaps = true;
    quarterFloor = 40;
    quarterRoomChance = 0.35;
    quarterNestSpacing = 12;
    quarterBalance = 4;
    // Loops dug inside each quarter (every quarter gets at least one if this
    // is 1 or more; more only where there's room), and the width of the hub
    // room in the middle of the map (0 for none).
    quarterLoops = 1;
    quarterHub = 3;
    // On a quarter map, new items come in matching sets of four, one per
    // quarter at the same moment, every 4 x itemSpawnInterval ticks. false
    // places one anywhere every itemSpawnInterval.
    quarterSpawnSets = true;

    // Late-game prizes: on a quarter map with a hub, from hubPrizeStart ticks
    // into the game, every hubPrizeInterval ticks, one of the hubPrizeKinds
    // most valuable kinds of treasure appears in the middle of the hub.
    // Every nest is about as far from the hub. hubPrizeStart 0 turns this off.
    hubPrizeStart = 5000;
    hubPrizeInterval = 500;
    hubPrizeKinds = 3;
    hubPrizeScale = 0.15;  // multiplies each prize's worth: small, so a prize is worth a detour but doesn't decide the game

    // An item put down on a nest can't be taken by anyone but the nest's
    // owner for this many ticks, so banked loot doesn't bounce straight back
    // and forth between rival nests. 0 turns this off.
    freshBankLock = 1200;

    // Each point of ElectroMagnetic damage delays the target's current action
    // by this many ticks. Each action can only be slowed once, so repeated EM
    // hits can't stop a robot from ever acting.
    emSlowPerDamage = 1;

    constructor() {
    }
}