class Action {  
    command: string =  "";
    target: Vector = new Vector(0, 0);
    range: number = 0;
    item: string = '';
    index: number = -1;     // which copy of the item: its place in the list, or -1 for the default choice
    message: string = '';

    constructor(){}
}

class Attack extends Action {
    constructor(target: Vector) {
        super();
        this.command = "attack";
        this.target = target;
    }
}

class Move extends Action {
    constructor(destination: Vector) {
        super();
        this.command = "move"
        this.target = destination;
    }
}

class Take extends Action {
    constructor(item: string, index?: number) {
        super();
        this.command = "take";
        this.item = item;
        if(index !== undefined) this.index = index;
    }
}

class Drop extends Action {
    constructor(item: string, index?: number) {
        super();
        this.command = "drop";
        this.item = item;
        if(index !== undefined) this.index = index;
    }
}

class Equip extends Action {
    constructor(item: string, index?: number) {
        super();
        this.command = "activate";
        this.item = item;
        if(index !== undefined) this.index = index;
    }
}

class Unequip extends Action {
    constructor(item: string, index?: number) {
        super();
        this.command = "inactivate";
        this.item = item;
        if(index !== undefined) this.index = index;
    }
}

class Scan extends Action {
    constructor() {
        super()
        this.command = "scan";
    }
}

class Say extends Action{
    constructor(message: string) {
        super();
        this.command = "say";
        this.message = message;
    }
}

