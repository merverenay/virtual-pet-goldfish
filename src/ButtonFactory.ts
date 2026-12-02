// makeButton() builds one of the game's buttons using the P3 FSM classes.
// All four use the same idle, hover, and pressed states, but get different
// images based on their name.
//
// Releasing inside the button counts as a click: the FSM sends "click" to
// onNotify, and main.ts connects that message to the right game action.
// The images live in out/images/btn_<name>_up/hover/down.png.

import { FSM } from "./FSM.js";
import { FSMInteractor } from "./FSMInteractor.js";
import { Region } from "./Region.js";
import { State } from "./State.js";
import { Transition } from "./Transition.js";
import { EventSpec, EventType } from "./EventSpec.js";
import { Action } from "./Action.js";

// size of every button (matches the images)
export const BUTTON_W = 168;
export const BUTTON_H = 60;

export function makeButton(name: string): FSMInteractor {
    // helpers to keep the state list short and readable
    const image = (look: string) => new Action('set_image', 'button', `./images/btn_${name}_${look}.png`);
    const click = new Action('notify', "", "click");
    const on = (evt: EventType, target: string, ...actions: Action[]) =>
        new Transition(target, new EventSpec(evt, evt === 'release_none' ? "" : "button"), actions);

    // one region: the whole button
    const regions = [new Region("button", `./images/btn_${name}_up.png`, 0, 0, BUTTON_W, BUTTON_H)];

    // three states (the first one is the start state)
    const states = [
        new State("idle", [
            on('enter', "hover", image('hover')),         // mouse moves onto it
            on('press', "pressed", image('down')),
        ]),
        new State("hover", [
            on('exit', "idle", image('up')),              // mouse moves off it
            on('press', "pressed", image('down')),
        ]),
        new State("pressed", [
            on('release', "hover", image('hover'), click), // released inside: a click!
            on('release_none', "idle", image('up')),       // released outside: cancelled
        ]),
    ];

    return new FSMInteractor(new FSM(regions, states));
}

