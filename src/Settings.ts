//===================================================================
// Settings: sizes, colors, fonts, and a few tiny math helpers, all in one
// place so they are easy to find and change.
//===================================================================

// Size of the fish tank (in screen pixels).
// "Water coordinates" start at the top-left corner of the water, inside the
// frame: (0,0) is the top-left of the water, (WATER_W, WATER_H) the bottom-right.
export const Tank = {
    W: 760,          // whole tank, frame included
    H: 470,
    WATER_X: 14,     // where the water starts inside the frame
    WATER_Y: 26,
    WATER_W: 732,    // = 122 art pixels of 6 screen pixels each
    WATER_H: 432,    // = 72 art pixels
    SAND_Y: 384,     // y where the sand starts (in water coordinates)
};

// Colors used on the page and in the tank
export const Colors = {
    background: '#f1f3f4',
    ink: '#33404d',          // main text
    inkSoft: '#7a8794',      // secondary text

    barTrack: '#dde2e6',     // empty status bar block
    barGood: '#5fb98a',      // green
    barOkay: '#f0b445',      // amber
    barLow: '#e5604f',       // red

    frame: '#fbfcfd',        // soft white tank frame
    frameEdge: '#d6dde3',
    waterClean: '#96c4d8',
    waterCleanTop: '#b0d6e2',
    waterMurky: '#a5b47e',   // water when it's getting dirty
    waterDirty: '#8a9c62',   // water when it's very dirty
    flake: '#c76b32',        // fish food
};

// Fonts (bold monospace suits the pixel look and needs no downloads)
export const Fonts = {
    title: 'bold 30px monospace',
    label: 'bold 15px monospace',
};

// Size of one "pixel" of pixel art on screen.  The art is drawn small and
// scaled up 6x, so each art pixel becomes a 6 x 6 block.
export const PIXEL = 6;

// Start loading an image file (e.g. "./images/fish_1.png").  It loads in the
// background; drawImage() just draws nothing until it has finished.
export function loadImage(src: string): HTMLImageElement {
    const img = new Image();
    img.src = src;
    return img;
}

// Keep v inside [lo, hi]
export function clamp(v: number, lo: number, hi: number): number {
    return Math.max(lo, Math.min(hi, v));
}

// Random number in [lo, hi)
export function rand(lo: number, hi: number): number {
    return lo + Math.random() * (hi - lo);
}

// Distance between two points
export function dist(x1: number, y1: number, x2: number, y2: number): number {
    return Math.hypot(x2 - x1, y2 - y1);
}

