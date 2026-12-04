class Paper {
    canvas: HTMLCanvasElement;
    CANVAS_WIDTH: number;
    CANVAS_HEIGHT: number;
    spriteTileSize = 10;
    renderTileSize = 10;
    image: CanvasImageSource;
    ctx: CanvasRenderingContext2D;

    
    lineSpacing = 14;

    constructor(lineSpacing: number) {
        this.canvas = document.getElementById('canvas') as HTMLCanvasElement;       
        this.image = document.getElementById('sprites') as HTMLCanvasElement;
        this.CANVAS_HEIGHT = this.canvas.height = 1090;
        this.CANVAS_WIDTH = this.canvas.width = 1500;
        this.ctx = this.canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
        this.lineSpacing = lineSpacing;
    }

    // Log times are shown as ticks since the start of the game.
    // `widthAt` gives the room for a log line at a given height (280 px by default).
    printLog(robot: RobotData, centerFrame: number, topFrame: number, duration: number, widthAt: (y: number) => number = () => 280) {
        this.ctx.font = '12px Arial';   

        // Print header
        this.ctx.fillStyle = this.rgbStringFromArray([120, 120, 120]);

        this.ctx.textAlign = 'right'; 
        this.ctx.fillText("Tick", centerFrame - 10, topFrame);

        this.ctx.textAlign = 'left';
        this.ctx.fillText("Action", centerFrame + 10, topFrame);

        topFrame += this.lineSpacing;
        
        this.ctx.fillStyle = this.rgbStringFromArray([180, 180, 180]);
        for(var i = 0; i < robot.logTime.length; i ++) {
            
            this.ctx.textAlign = 'right';
            this.ctx.fillText(`${duration - robot.logTime[i]}`, centerFrame - 10, topFrame);

            this.ctx.textAlign = 'left';
            let repeat = robot.logRepeat[i] > 1 ? ` ×${robot.logRepeat[i]}` : '';
            this.ctx.fillText(this.fitText(robot.logEntry[i] + repeat, widthAt(topFrame)), centerFrame + 10, topFrame);

            topFrame += this.lineSpacing;
        }
    }

    // Shortens text with "…" so it fits in maxWidth pixels in the current font.
    fitText(text: string, maxWidth: number) {
        if(this.ctx.measureText(text).width <= maxWidth) return text;
        while(text.length > 1 && this.ctx.measureText(text + '…').width > maxWidth) text = text.slice(0, -1);
        return text + '…';
    }

    drawTile(leftFrame: number, topFrame: number, spriteCoord: Vector, gridCoord: Vector, alpha: number, frame: boolean) {
        const sx = this.spriteTileSize * spriteCoord.x;
        const sy = this.spriteTileSize * spriteCoord.y;
        const sh = this.spriteTileSize;
        const sw = this.spriteTileSize;
        const rx = this.renderTileSize * gridCoord.x + leftFrame;
        const ry = this.renderTileSize * gridCoord.y + topFrame;

        if(frame) {
            this.ctx.globalAlpha = 1.0;
            this.ctx.fillStyle = 'green';
            this.ctx.strokeRect(rx-2, ry-2, this.renderTileSize+4, this.renderTileSize+4);
        }
        this.ctx.globalAlpha = alpha;
        this.ctx.drawImage(this.image,sx,sy,sh,sw, rx, ry, this.renderTileSize, this.renderTileSize);
    }

    showStatus(centerFrame: number, topFrame: number, title: string, value: number, valueRGB: number[], forceDisplay: boolean): number {
        if(value > 0 || forceDisplay) {
            this.ctx.font = '12px Arial';

            this.ctx.fillStyle = 'rgb(120,120,120)';
            this.ctx.textAlign = 'right';
            this.ctx.fillText(title, centerFrame - 5, topFrame);

            this.ctx.fillStyle = this.rgbStringFromArray(valueRGB);
            this.ctx.textAlign = 'left';
            this.ctx.fillText(value.toString(), centerFrame + 5, topFrame);

            topFrame += this.lineSpacing;
        }
        return topFrame;
    }

    drawListItem(centerFrame: number, topFrame: number, name: string, rgb: number[]) {
        this.ctx.font = '12px Arial';
        this.ctx.fillStyle = this.rgbStringFromArray(rgb);
        this.ctx.textAlign = 'center';
        this.ctx.fillText(name, centerFrame, topFrame);
    }

    drawBanner(leftFrame: number, topFrame: number, text: string, rgb: number[]) {
        this.ctx.globalAlpha = 1.0;
        this.ctx.font = 'bold 16px Arial';
        this.ctx.fillStyle = this.rgbStringFromArray(rgb);
        this.ctx.textAlign = 'left';
        this.ctx.fillText(text, leftFrame, topFrame);
    }

    erasePaper() {
        this.ctx.fillStyle = "black";
        this.ctx.fillRect(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
    } 

    drawFrame(x: number, y: number, xsize: number, ysize: number, rgb: number[] = [0, 128, 0]) {
        this.ctx.globalAlpha = 1.0;
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = this.rgbStringFromArray(rgb);
        this.ctx.strokeRect(x, y, xsize, ysize);
    }

    // Draws one sprite from the sprite sheet at any size.
    drawSprite(left: number, top: number, sprite: Vector, size: number, alpha: number = 1) {
        const s = this.spriteTileSize;
        this.ctx.globalAlpha = alpha;
        this.ctx.drawImage(this.image, s * sprite.x, s * sprite.y, s, s, left, top, size, size);
        this.ctx.globalAlpha = 1.0;
    }

    // Draws a line of text made of differently coloured parts, shortened with
    // "…" if it is wider than maxWidth.
    drawParts(x: number, y: number, parts: { text: string, rgb: number[] }[], maxWidth: number, font: string = '12px Arial', alpha: number = 1) {
        this.ctx.font = font;
        let room = maxWidth;
        for(const part of parts) {
            if(room <= 0) break;
            const text = this.fitText(part.text, room);
            this.drawText(x, y, text, part.rgb, 'left', font, alpha);
            const width = this.ctx.measureText(text).width;
            x += width;
            room -= width;
            if(text !== part.text) break;
        }
    }

    // Shortens text with an ellipsis so it fits in maxWidth pixels in the given font.
    fit(text: string, maxWidth: number, font: string): string {
        if (!this.ctx || !this.ctx.measureText) return text;
        this.ctx.font = font;
        if (this.ctx.measureText(text).width <= maxWidth) return text;
        const chars = [...text];
        while (chars.length > 1 && this.ctx.measureText(chars.join('') + '…').width > maxWidth) chars.pop();
        return chars.join('') + '…';
    }

    drawText(x: number, y: number, text: string, rgb: number[], align: CanvasTextAlign = 'left', font: string = '12px Arial', alpha: number = 1) {
        this.ctx.globalAlpha = alpha;
        this.ctx.font = font;
        this.ctx.textAlign = align;
        this.ctx.fillStyle = this.rgbStringFromArray(rgb);
        this.ctx.fillText(text, x, y);
        this.ctx.globalAlpha = 1.0;
    }

    // A robot: a filled circle in its colour with its number on it.
    drawRobotDot(centerX: number, centerY: number, radius: number, rgb: number[], label: string, alpha: number = 1) {
        this.ctx.globalAlpha = alpha;
        this.ctx.fillStyle = this.rgbStringFromArray(rgb);
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        this.ctx.fill();
        this.ctx.lineWidth = 1;
        this.ctx.strokeStyle = 'black';
        this.ctx.stroke();
        this.ctx.fillStyle = 'black';
        this.ctx.font = `bold ${Math.round(radius * 1.4)}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(label, centerX, centerY + 0.5);
        this.ctx.textBaseline = 'alphabetic';
        this.ctx.globalAlpha = 1.0;
    }

    drawRing(centerX: number, centerY: number, radius: number, rgb: number[], alpha: number = 1) {
        this.ctx.globalAlpha = alpha;
        this.ctx.strokeStyle = this.rgbStringFromArray(rgb);
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        this.ctx.stroke();
        this.ctx.lineWidth = 1;
        this.ctx.globalAlpha = 1.0;
    }

    drawLine(x1: number, y1: number, x2: number, y2: number, rgb: number[], alpha: number = 1, width: number = 2) {
        this.ctx.globalAlpha = alpha;
        this.ctx.strokeStyle = this.rgbStringFromArray(rgb);
        this.ctx.lineWidth = width;
        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);
        this.ctx.lineTo(x2, y2);
        this.ctx.stroke();
        this.ctx.lineWidth = 1;
        this.ctx.globalAlpha = 1.0;
    }

    // A dotted line (a robot's planned route).
    drawDotted(x1: number, y1: number, x2: number, y2: number, rgb: number[], alpha: number = 1) {
        this.ctx.setLineDash([2, 4]);
        this.drawLine(x1, y1, x2, y2, rgb, alpha, 2);
        this.ctx.setLineDash([]);
    }

    // A small text label on a dark background, centred on x, with its bottom at y.
    drawLabel(x: number, y: number, text: string, rgb: number[]) {
        this.ctx.font = 'bold 11px Arial';
        const w = this.ctx.measureText(text).width + 8;
        this.ctx.globalAlpha = 0.8;
        this.ctx.fillStyle = 'black';
        this.ctx.fillRect(x - w / 2, y - 13, w, 13);
        this.ctx.globalAlpha = 1.0;
        this.drawText(x, y - 3, text, rgb, 'center', 'bold 11px Arial');
    }

    // A cross (where a robot was destroyed), in a colour with a black outline.
    drawCross(cx: number, cy: number, size: number, rgb: number[], alpha: number = 1) {
        const h = size / 2;
        this.ctx.globalAlpha = alpha;
        this.ctx.lineCap = 'round';
        for(const [colour, width] of [['black', Math.max(4, size * 0.32)], [this.rgbStringFromArray(rgb), Math.max(2, size * 0.18)]] as [string, number][]) {
            this.ctx.strokeStyle = colour;
            this.ctx.lineWidth = width;
            this.ctx.beginPath();
            this.ctx.moveTo(cx - h, cy - h); this.ctx.lineTo(cx + h, cy + h);
            this.ctx.moveTo(cx + h, cy - h); this.ctx.lineTo(cx - h, cy + h);
            this.ctx.stroke();
        }
        this.ctx.lineCap = 'butt';
        this.ctx.lineWidth = 1;
        this.ctx.globalAlpha = 1.0;
    }

    // A small padlock (for a nest holding items that are still locked).
    drawPadlock(x: number, y: number, size: number, rgb: number[], alpha: number = 1) {
        this.ctx.globalAlpha = alpha;
        this.ctx.strokeStyle = this.rgbStringFromArray(rgb);
        this.ctx.fillStyle = this.rgbStringFromArray(rgb);
        this.ctx.lineWidth = Math.max(1.5, size * 0.16);
        this.ctx.beginPath();
        this.ctx.arc(x + size / 2, y + size * 0.42, size * 0.26, Math.PI, 2 * Math.PI);
        this.ctx.stroke();
        this.ctx.fillRect(x + size * 0.15, y + size * 0.42, size * 0.7, size * 0.5);
        this.ctx.fillStyle = 'black';
        this.ctx.fillRect(x + size * 0.45, y + size * 0.55, size * 0.1, size * 0.2);
        this.ctx.lineWidth = 1;
        this.ctx.globalAlpha = 1.0;
    }

    drawSquare(x: number, y: number, size: number, rgb: number[], width: number = 2) {
        this.ctx.globalAlpha = 1.0;
        this.ctx.strokeStyle = this.rgbStringFromArray(rgb);
        this.ctx.lineWidth = width;
        this.ctx.strokeRect(x, y, size, size);
        this.ctx.lineWidth = 1;
    }

    rgbStringFromArray(array: number[]) {
        while(array.length < 3) array.push(0);
        return 'rgb(' + array[0] + ',' + array[1] + ',' + array[2] + ')';
    }

    rgbaStringFromArray(array: number[]) {
        while(array.length < 4) array.push(0);
        return 'rgba(' + array[0] + ',' + array[1] + ',' + array[2] + ',' + array[3] + ')';
    }
}