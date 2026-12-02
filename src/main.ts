// This file starts the app and runs the animation loop. index.html calls
// startApp(). FishGame holds the rules, the P2 layout arranges the display,
// and the four P3 buttons sit on top of their invisible layout slots.
//
// Each frame updates the game, copies its values to the display, lays out
// the page, moves the buttons to their slots, and redraws once.
// Demo keys: D changes speed, G shows button regions, and S pauses the bars.

import { AppRoot, AppTop } from "./AppRoot.js";
import { FishGame } from "./FishGame.js";
import { makeButton, BUTTON_W, BUTTON_H } from "./ButtonFactory.js";
import { FSMInteractor } from "./FSMInteractor.js";
import { DrawnObjectBase } from "./DrawnObjectBase.js";
import { FilledObject } from "./FilledObject.js";
import { TextObject } from "./TextObject.js";
import { Column } from "./Column.js";
import { Row } from "./Row.js";
import { Strut } from "./Strut.js";
import { Spring } from "./Spring.js";
import { StatusBar } from "./StatusBar.js";
import { TankView } from "./TankView.js";
import { Colors, Fonts } from "./Settings.js";

export function startApp(): void {
    const game = new FishGame();

    // P3's Root owns the canvas and mouse input; the P2 tree is drawn under it
    const root = new AppRoot("fish-canvas");
    const top = new AppTop("fish-canvas");
    root.backdrop = top;

    //---------------------------------------------------------------
    // Build the P2 layout: one centered Column, top to bottom
    //---------------------------------------------------------------
    top.addChild(new FilledObject(0, 0, top.w, top.h, Colors.background));   // page color
    const col = new Column(0, 0, top.w, top.h);
    col.wJustification = 'center';
    top.addChild(col);

    // a canvas-wide strut makes the column as wide as the page, so 'center' works
    col.addChild(new Strut(top.w, 16));
    const title = new TextObject(0, 0, "", Fonts.title, 0, Colors.ink);
    col.addChild(title);
    col.addChild(new Strut(1, 14));

    // four labeled status bars in a Row
    const foodBar = new StatusBar(), waterBar = new StatusBar();
    const happyBar = new StatusBar(), energyBar = new StatusBar();
    const meters = new Row();
    meters.addChild(labeled("Food", foodBar));
    meters.addChild(new Strut(26, 1));
    meters.addChild(labeled("Water", waterBar));
    meters.addChild(new Strut(26, 1));
    meters.addChild(labeled("Happiness", happyBar));
    meters.addChild(new Strut(26, 1));
    meters.addChild(labeled("Energy", energyBar));
    col.addChild(meters);
    col.addChild(new Strut(1, 20));

    // the tank
    const tank = new TankView(game);
    col.addChild(tank);

    // a Spring pushes the buttons toward the bottom of the page
    col.addChild(new Spring());

    // the button row: invisible placeholders (Struts) with gaps between them
    const buttonRow = new Row();
    const slots: Strut[] = [];
    for (let i = 0; i < 4; i++) {
        if (i > 0) buttonRow.addChild(new Strut(22, 1));
        const slot = new Strut(BUTTON_W, BUTTON_H);
        slots.push(slot);
        buttonRow.addChild(slot);
    }
    col.addChild(buttonRow);
    col.addChild(new Strut(1, 22));

    //---------------------------------------------------------------
    // The P3 buttons, and what each one does when clicked
    //---------------------------------------------------------------
    const buttons: FSMInteractor[] = [
        makeButton("feed"), makeButton("play"), makeButton("clean"), makeButton("light"),
    ];
    for (const b of buttons) root.addChild(b);
    buttons[0].onNotify = () => game.feed();
    buttons[1].onNotify = () => game.play();
    buttons[2].onNotify = () => game.clean();
    buttons[3].onNotify = () => game.toggleLight();

    //---------------------------------------------------------------
    // Demo keys
    //---------------------------------------------------------------
    window.addEventListener('keydown', (evt) => {
        // on the name screen, every key goes to the name box
        if (game.naming) {
            game.typeKey(evt.key);
            evt.preventDefault();   // stop keys like Backspace from doing browser things
            return;
        }
        if (evt.key === 'd' || evt.key === 'D') {
            game.timeScale = (game.timeScale === 1) ? 4 : 1;
        }
        if (evt.key === 'g' || evt.key === 'G') root.doDebugOutput = !root.doDebugOutput;
        if (evt.key === 's' || evt.key === 'S') game.barsPaused = !game.barsPaused;   // stop/start the bars
    });

    //---------------------------------------------------------------
    // The animation loop
    //---------------------------------------------------------------
    let lastTime = performance.now();
    function frame(now: number) {
        const dt = Math.max(0, (now - lastTime) / 1000);   // seconds since last frame
        lastTime = now;

        root.runBatched(() => {
            // 1. move time forward
            game.update(dt);

            // 2. copy the game's numbers into the P2 objects
            foodBar.value = game.food;
            waterBar.value = game.water;
            happyBar.value = game.happiness;
            energyBar.value = game.energy;
            // the title shows the fish's name once the game starts
            title.text = game.naming ? "Name your fish!" : `${game.name}'s tank`;
            tank.animate(dt);

            // 3. lay out the page, then put each button on its placeholder
            top.layoutNow();
            for (let i = 0; i < 4; i++) buttons[i].position = pagePosition(slots[i]);
        });   // 4. runBatched() redraws once at the end

        requestAnimationFrame(frame);   // ask the browser to call frame() again
    }
    requestAnimationFrame(frame);
}

// A label above a status bar, stacked in a small Column
function labeled(label: string, bar: StatusBar): Column {
    const c = new Column();
    c.addChild(new TextObject(0, 0, label, Fonts.label, { w: 2, h: 0 }, Colors.ink));
    c.addChild(new Strut(1, 5));
    c.addChild(bar);
    return c;
}

// Where a P2 object is on the page: add up its position and all its parents'
function pagePosition(obj: DrawnObjectBase): { x: number, y: number } {
    let x = 0, y = 0;
    for (let o: DrawnObjectBase | undefined = obj; o; o = o.parent) {
        x += o.x; y += o.y;
    }
    return { x, y };
}

