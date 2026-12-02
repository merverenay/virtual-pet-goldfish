// TankView draws the whole tank, including Goldie. It's a P2 drawn object,
// so the layout decides where it goes. The pixel-art PNGs are drawn 6x bigger
// with smoothing off to keep them crisp; water, the frame, and food are drawn
// as shapes. Order matters: later things appear on top of earlier ones.

import { DrawnObjectBase } from "./DrawnObjectBase.js";
import { SizeConfig } from "./SizeConfig.js";
import { FishGame } from "./FishGame.js";
import { Tank, Colors, PIXEL, loadImage } from "./Settings.js";

// the pictures (they load in the background when the page starts)
const IMAGES = {
    sand: loadImage("./images/sand.png"),
    coral: loadImage("./images/coral.png"),
    rocks: loadImage("./images/rocks.png"),
    tallPlant: [loadImage("./images/plant_tall_1.png"), loadImage("./images/plant_tall_2.png")],
    shortPlant: [loadImage("./images/plant_short_1.png"), loadImage("./images/plant_short_2.png")],
    z: loadImage("./images/z.png"),
};

// row (in art pixels) where the sand starts
const SAND = Tank.SAND_Y / PIXEL;

// Draw a picture with its top-left at art-pixel position (gx, gy), 6x bigger
function drawPixelImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, gx: number, gy: number) {
    ctx.drawImage(img, gx * PIXEL, gy * PIXEL, img.width * PIXEL, img.height * PIXEL);
}

export class TankView extends DrawnObjectBase {

    protected _game: FishGame;
    protected _time: number = 0;     // clock for the swaying plants

    public constructor(game: FishGame) {
        super(0, 0, Tank.W, Tank.H, true);
        // a fixed size: the layout won't stretch or squash the tank
        this._wConfig = SizeConfig.fixed(Tank.W);
        this._hConfig = SizeConfig.fixed(Tank.H);
        this._game = game;
    }

    // Called every frame: move the plant clock, and tell P2 we need a redraw
    public animate(dt: number): void {
        this._time += dt;
        this.damageAll();
    }

    protected override _drawSelfOnly(ctx: CanvasRenderingContext2D): void {
        const game = this._game;

        // the frame: a soft white rounded box, with the light strip on top
        ctx.fillStyle = Colors.frameEdge;
        ctx.beginPath(); ctx.roundRect(0, 0, Tank.W, Tank.H, 26); ctx.fill();
        ctx.fillStyle = Colors.frame;
        ctx.beginPath(); ctx.roundRect(3, 3, Tank.W - 6, Tank.H - 6, 24); ctx.fill();
        ctx.fillStyle = game.lightOn ? '#ffd54a' : '#c4ccd3';
        ctx.fillRect(Tank.W / 2 - 40, 8, 80, 8);

        // everything else is inside the water: move to water coordinates and
        // clip so nothing pokes outside the glass
        ctx.save();
        ctx.translate(Tank.WATER_X, Tank.WATER_Y);
        ctx.beginPath(); ctx.roundRect(0, 0, Tank.WATER_W, Tank.WATER_H, 14); ctx.clip();
        ctx.imageSmoothingEnabled = false;   // keep the pixel art sharp

        // water: the color shows how clean it is
        const w = game.water;
        ctx.fillStyle = w > 50 ? Colors.waterClean : (w > 25 ? Colors.waterMurky : Colors.waterDirty);
        ctx.fillRect(0, 0, Tank.WATER_W, Tank.WATER_H);
        if (w > 50) {
            ctx.fillStyle = Colors.waterCleanTop;               // lighter band at the top
            ctx.fillRect(0, 0, Tank.WATER_W, 4 * PIXEL);
        }

        // decorations (positions are in art pixels)
        drawPixelImage(ctx, IMAGES.sand, 0, SAND - 1);
        drawPixelImage(ctx, IMAGES.coral, 23, SAND - 9);
        drawPixelImage(ctx, IMAGES.rocks, 61, SAND - 5);

        // plants: switch between their two pictures every 0.7 seconds to sway
        const sway = Math.floor(this._time / 0.7) % 2;
        drawPixelImage(ctx, IMAGES.tallPlant[sway], 6, SAND - 22);
        drawPixelImage(ctx, IMAGES.shortPlant[1 - sway], 10, SAND - 15);
        drawPixelImage(ctx, IMAGES.tallPlant[1 - sway], 96, SAND - 22);
        drawPixelImage(ctx, IMAGES.shortPlant[sway], 99, SAND - 15);

        // food flakes: one small square each
        ctx.fillStyle = Colors.flake;
        for (const f of game.flakes) ctx.fillRect(f.x, f.y, PIXEL, PIXEL);

        game.fish.draw(ctx, game.mood);

        // light off: darken the whole tank, fish included
        if (!game.lightOn) {
            ctx.fillStyle = 'rgba(20, 30, 60, 0.6)';
            ctx.fillRect(0, 0, Tank.WATER_W, Tank.WATER_H);
        }

        // sleepy z's go on top of the darkness so you can see them
        for (const z of game.sleepZs) {
            ctx.drawImage(IMAGES.z, z.x, z.y, 3 * PIXEL, 5 * PIXEL);
        }

        // game over: dim everything and show a message
        if (game.gameOver) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(0, 0, Tank.WATER_W, Tank.WATER_H);
            ctx.fillStyle = 'white';
            ctx.textAlign = 'center';
            ctx.font = 'bold 48px monospace';
            ctx.fillText("Game over", Tank.WATER_W / 2, Tank.WATER_H / 2 - 30);
            ctx.font = '20px monospace';
            ctx.fillText(game.gameOverReason, Tank.WATER_W / 2, Tank.WATER_H / 2 + 10);
            ctx.fillText("A new fish is on the way...", Tank.WATER_W / 2, Tank.WATER_H / 2 + 40);
        }

        // the name screen: a box floating over the tank, with a text field
        if (game.naming) {
            ctx.fillStyle = 'rgba(20, 40, 70, 0.45)';            // dim the tank a little
            ctx.fillRect(0, 0, Tank.WATER_W, Tank.WATER_H);

            const boxW = 440, boxH = 190;
            const bob = 0;
            const bx = (Tank.WATER_W - boxW) / 2, by = (Tank.WATER_H - boxH) / 2 + bob;
            ctx.fillStyle = Colors.frame;
            ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 18); ctx.fill();

            ctx.textAlign = 'center';
            ctx.fillStyle = Colors.ink;
            ctx.font = 'bold 28px monospace';
            ctx.fillText("Name your fish", Tank.WATER_W / 2, by + 48);

            // the text field, with a cursor after the typed name
            ctx.fillStyle = Colors.barTrack;
            ctx.beginPath(); ctx.roundRect(bx + 40, by + 72, boxW - 80, 46, 10); ctx.fill();
            const cursor = "|";
            ctx.textAlign = 'left';
            ctx.fillStyle = Colors.ink;
            ctx.font = '24px monospace';
            ctx.fillText(game.typedName + cursor, bx + 56, by + 104);

            ctx.textAlign = 'center';
            ctx.fillStyle = Colors.inkSoft;
            ctx.font = '15px monospace';
            ctx.fillText("Type a name, then press Enter", Tank.WATER_W / 2, by + 154);
        }

        ctx.restore();
    }
}

