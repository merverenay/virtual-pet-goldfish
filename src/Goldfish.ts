// Goldfish handles the fish's position, swimming, and drawing.
// FishGame picks a goal (like a food flake or a random spot); this class
// moves the fish toward it. The two small PNGs have different tail positions.
// We draw them 6x bigger, mirror the picture when she faces left, and use a
// color filter for some moods.

import { Mood } from "./MoodMachine.js";
import { Tank, PIXEL, clamp, loadImage } from "./Settings.js";

// The two animation frames (tail up / tail down)
const FRAMES = [loadImage("./images/fish_1.png"), loadImage("./images/fish_2.png")];

// Picture size, and where the middle of the fish's body is in the picture
const IMG_W = 31, IMG_H = 18;
const MID_X = 19, MID_Y = 9;

// How each mood tints the picture (CSS filter syntax; "none" = normal colors)
const MOOD_FILTER: { [m in Mood]: string } = {
    happy: "none",
    hungry: "none",
    sleeping: "none",                                  // the tank goes dark instead
    sad: "saturate(0.4) brightness(1.15)",             // pale and washed out
    sick: "hue-rotate(35deg) saturate(0.6)",           // greenish
    tired: "brightness(0.75) saturate(0.7)",           // dim and droopy
};

export class Goldfish {

    // position of the middle of the fish (water coordinates)
    public x: number = Tank.WATER_W / 2;
    public y: number = 150;

    // which way the fish faces: +1 = right, -1 = left
    public facing: number = 1;

    // animation clocks (in seconds)
    protected _tailClock: number = 0;      // makes the tail swish
    protected _flipTime: number = -1;      // time into a flip; -1 = not flipping

    // Move toward (goalX, goalY) at up to `speed` pixels per second
    public swimToward(goalX: number, goalY: number, speed: number, dt: number): void {
        const dx = goalX - this.x, dy = goalY - this.y;
        const d = Math.hypot(dx, dy);
        if (d > 1 && !this.isFlipping) {
            // slow down when we're close, so the fish doesn't overshoot
            const step = Math.min(d, speed * dt * clamp(d / 40, 0.3, 1));
            this.x += (dx / d) * step;
            this.y += (dy / d) * step;
            if (Math.abs(dx) > 4) this.facing = Math.sign(dx);   // face where we're going
        }
        // stay inside the glass and above the sand
        this.x = clamp(this.x, 120, Tank.WATER_W - 120);
        this.y = clamp(this.y, 60, Tank.SAND_Y - 54);

        // advance the animation clocks
        this._tailClock += dt * 4;
        if (this.isFlipping) {
            this._flipTime += dt;
            if (this._flipTime > 0.8) this._flipTime = -1;   // a flip lasts 0.8 seconds
        }
    }

    public get isFlipping(): boolean { return this._flipTime >= 0; }
    public startFlip(): void { if (!this.isFlipping) this._flipTime = 0; }

    // Is (x, y) close enough for the fish to eat it?
    public canReach(x: number, y: number): boolean {
        return Math.hypot(x - this.x, y - this.y) < 60;
    }

    // Draw the fish (the context must be in water coordinates)
    public draw(ctx: CanvasRenderingContext2D, mood: Mood): void {
        let facing = this.facing;
        let hop = 0;

        // a "flip": hop up while quickly turning back and forth
        if (this.isFlipping) {
            const t = this._flipTime / 0.8;              // 0 -> 1 during the flip
            hop = Math.sin(t * Math.PI) * 30;
            if (Math.floor(t * 6) % 2 === 1) facing = -facing;
        }

        // snap to the pixel grid so the fish lines up with the rest of the art
        const x = Math.round(this.x / PIXEL) * PIXEL;
        const y = Math.round((this.y - hop) / PIXEL) * PIXEL;

        const frame = FRAMES[Math.floor(this._tailClock) % 2];   // tail swish

        ctx.save();
        ctx.translate(x, y);                  // move to the fish's middle
        ctx.scale(facing, 1);                 // facing -1 mirrors the picture
        ctx.filter = MOOD_FILTER[mood];       // tint for the mood
        ctx.imageSmoothingEnabled = false;    // keep the pixels sharp
        ctx.drawImage(frame, -MID_X * PIXEL, -MID_Y * PIXEL, IMG_W * PIXEL, IMG_H * PIXEL);
        ctx.restore();
    }
}

