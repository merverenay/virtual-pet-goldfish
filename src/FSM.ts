import { Root } from "./Root.js";
import { Region, Region_json } from "./Region.js";
import { State, State_json } from "./State.js";
import { Err } from "./Err.js";
import { FSMInteractor } from "./FSMInteractor.js";
import { Transition } from "./Transition.js";
import { EventSpec, EventType } from "./EventSpec.js";
import { Action } from "./Action.js";


// An FSM is made of regions and states. Regions give it areas to draw in and
// hit-test; states hold transitions. A transition says which event to watch
// for, where to go next, and what actions to run.
//
// The first state in the list is the start state. When an event comes in, the
// FSM checks the current state's transitions in order and takes the first
// match. FSMs can be built in code or loaded from JSON. The JSON helpers check
// the data and report problems, using defaults where they can.

// Type we are expecting to recieve from decoding an FSM from a .json file
export type FSM_json = { regions: Region_json[], states: State_json[] };


export class FSM {
    public constructor(regions: Region[], states: State[], parent?: FSMInteractor) {
        this._regions = regions;
        this._states = states;
        this._startState = states[0];
        this._currentState = this._startState;
        this._parent = parent;

        // do various bits of work such as binding region and state names to actual
        // Region and State objects.
        this._finalize();
    }


    // Construct an FSM from an FSM_json object, checking all the parts (since data 
    // coming from json parsing lives in javascript land and may not actually be typed
    // at runtime as we think/hope it is).
    public static fromJson(fsm: FSM_json, parent?: FSMInteractor): FSM {
        // start collecting region declarations
        let allNames = new Set<string>();
        let regions: Region[] = [];

        // must be an array
        if (!Array.isArray(fsm.regions)) {
            Err.emit("Region list is not an array in FSM.fromJson()");
        } else {
            // add all the regions 
            for (let reg of fsm.regions) {
                // is this a duplicate name?
                if (allNames.has(reg.name)) {
                    Err.emit(`Duplicate region '${reg.name}' declaration in FSM`);
                } else { // no -- add it
                    regions.push(Region.fromJson(reg));
                    allNames.add(reg.name);
                }
            }
        }

        // start collecting states
        allNames.clear();
        let states: State[] = [];

        // must be an array
        if (!Array.isArray(fsm.states)) {
            Err.emit("State list is not an array in FSM.fromJson()");
        } else {
            // must not be an empty array
            if (fsm.states.length === 0) {
                Err.emit("No states provide for FSM in FSM.fromJson()");
            }

            // add all the states
            for (let st of fsm.states) {
                // is this a duplicate?
                if (allNames.has(st.name)) {
                    Err.emit(`Duplicate state '${st.name}' declaration in FSM`);
                } else { // no -- add it
                    states.push(State.fromJson(st));
                    allNames.add(st.name);
                }
            }
        }

        // construct the result object based on the parts we've collected and checked
        return new FSM(regions, states, parent);
    }

    //-------------------------------------------------------------------
    // Properties
    //-------------------------------------------------------------------

    // List of regions for this FSM
    protected _regions: Region[];
    public get regions(): readonly Region[] { return this._regions; }

    // List of states for this FSM
    protected _states: State[];
    public get states(): readonly State[] { return this._states; }

    // Start state from the FSM.  As long as the FSM was correnctly formed (i.e., has
    // states in its state list), this will always be the first state in the state
    // list.
    protected _startState: State | undefined;
    public get startState() { return this._startState; }

    // The current state for the FSM
    protected _currentState: State | undefined;
    public get currentState() { return this._currentState; }

    // The FSMIntractor object which this FSM is associated with.
    protected _parent: FSMInteractor | undefined;
    public get parent(): FSMInteractor | undefined { return this._parent; }

    public set parent(v: FSMInteractor | undefined) {
        if (v !== this._parent) {
            this._parent?.damage();
            this._parent = v;
            this._parent?.damage();
        }
    }

    //-------------------------------------------------------------------
    // Methods 
    //-------------------------------------------------------------------

    // Declare that something managed by this object (most typically a region image, 
    // position, or size) has changed in a way that may make the current display 
    // incorrect and in need of update.  This is called from "child" regions, etc.
    // that this object is composed out of, and is passed "up the tree" to our parent 
    // object, eventually causing a redraw to be performed.  
    // 
    public damage(): void {

        // pass the notification up to our parent FSMInteractor
        this._parent?.damage();

    }


    // Do connecting and other bookkeeping to initially set up and connect the 
    // various parts making up this FSM.  This includes for example, looking up 
    // region and state names and linking in (binding) the corresponding actual objects.  
    protected _finalize(): void {
        // establish actual objects corresponding to textual names:
        // names we need to look up / bind are found in transitions: in named target 
        // state, region names in event specs, and region names in actions.
        // walk over all the transitions in all the states to get those bound

        for (const st of this._states) {
            for (const trans of st.transitions) {
                // bind the target state name to an actual State object
                trans.bindTarget(this._states);

                // bind the region name in the event spec to an actual Region object
                trans.onEvent.bindRegion(this._regions);

                // bind the region name in each action to an actual Region object
                for (const act of trans.actions) {
                    act.bindRegion(this._regions);
                }
            }
        }

        // start state is the first one
        this._startState = this._states[0];
        this._currentState = this._startState;

        // need to link all regions back to this object as their parent

        for (const reg of this._regions) {
            reg.parent = this;
        }

    }


    // Reset the FSM to be in its start state.  Note: this does not reset
    // region images to their original states.
    public reset() {

        // go back to the start state
        this._currentState = this._startState;
    }


    // Cause the FSM to act on the given event: represented by an event type (see 
    // EventType declared with the EventSpec class) and a region (when the event type
    // needs one).  This method attempts to make one transition in the FSM.  The first
    // transition matching the given event is found, the transitin is "taken" (it's 
    // actions are executed, and the FSM moves to the indicated state).  At that point
    // the event is considered "consumed", and no additional transitions are considered.
    public actOnEvent(evtType: EventType, reg?: Region) {
        // if we never got the current state bound (maybe a bad json FSM?) bail out
        if (!this.currentState) return;

        // look through the transitions out of the current state for the first match
        for (const trans of this.currentState.transitions) {
            if (trans.match(evtType, reg)) {
                // take the transition: first execute all of its actions...
                for (const act of trans.actions) {
                    act.execute(evtType, reg);
                    // (final project addition) 'notify' actions are passed up to our
                    // interactor so program code can respond to the FSM's behavior
                    if (act.actType === 'notify') this._parent?.notify(act.param);
                }

                // ...then move to the target state.  If the target never got bound
                // (bad state name), stay where we are rather than losing our state.
                if (trans.target) this._currentState = trans.target;

                // the event is consumed, so no other transitions are considered
                return;
            }
        }

    }

    //-------------------------------------------------------------------
    // Debugging Support
    //-------------------------------------------------------------------

    // Create a short human readable string representing this object for debugging
    public debugTag(): string {
        return `FSM([reg:${this.regions.length}],st:[${this.states.length}])`;
    }

    // Create a human readable string displaying this object for debugging purposes
    public debugString(indent: number = 0): string {
        let result = "";
        const indentStr = '  ';  // two spaces per indent level

        // produce the indent
        for (let i = 0; i < indent; i++) result += indentStr;

        result += "FSM: ";
        if (this.currentState) {
            result += `currentState: ${this.currentState.name} `;
        }
        if (!this.parent) result += "no parent";
        result += "\n";
        result += ` Regions[${this.regions.length}]:\n`;
        for (let reg of this.regions) result += reg.debugString(2) + '\n';
        result += ` States[${this.states.length}]:\n`;
        for (let st of this.states) result += st.debugString(2) + '\n';

        return result;
    }


    // Log a human readable string for this object to the console
    public dump() {
        console.log(this.debugString());
    }

}