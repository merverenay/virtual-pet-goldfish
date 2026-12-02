
import { EventType } from "./EventSpec.js";
import { Region } from "./Region.js";
import { Err } from "./Err.js";
import { Check } from "./Check.js";

// An Action is something an FSM transition does when it fires. It has an
// action type, an optional region, and a string parameter.
// The action types can change or clear a region's image, print a message,
// print the event details, do nothing, or notify the app.

// The action types we support, plus the same names as strings for JSON checks.
// 'notify' was added for the final project: it lets an FSM tell the program that
// something meaningful happened (e.g., a button was clicked).  See FSM.actOnEvent().
export type ActionType = 'set_image' | 'clear_image' | 'none' | 'print' | 'print_event' | 'notify';
const actionTypeStrings = ['set_image', 'clear_image', 'none', 'print', 'print_event', 'notify'];

// The type we are expecting to get back from decoding json for an Action
export type Action_json = { act: ActionType, region: string, param: string };


export class Action {

    public constructor(actType: ActionType, regionName?: string, param?: string) {
        this._actType = actType;
        this._onRegionName = regionName ?? "";
        this._param = param ?? "";
        this._onRegion = undefined;  // will be established once we have the whole FSM
    }

    // Construct an Action from an Action_json object.  We type check all the parts here
    // since data coming from json parsing lives in javascript land and may not actually 
    // be typed at runtime as we have declared it here.
    public static fromJson(jsonVal: Action_json): Action {
        const actType: ActionType = Check.limitedString<ActionType>(
            jsonVal.act, actionTypeStrings, "none", "Action.fromJson{act:}");

        const regionname = Check.stringVal(jsonVal.region ?? "", "Action.fromJsonl{region:}");
        const param = Check.stringVal(jsonVal.param ?? "", "Action.fromJson{param:}");

        return new Action(actType, regionname, param);
    }


    // Type of action to be performed
    protected _actType: ActionType;
    public get actType() { return this._actType; }

    // The name of region our action is acting on
    protected _onRegionName: string;
    public get onRegionName() { return this._onRegionName; }

    // The actual region our action is acting on (this is established by bindRegion()
    // and could remain undefined if the region name doesn't match any actual region)
    protected _onRegion: Region | undefined;
    public get onRegion() { return this._onRegion; }

    // The parameter string for the action (can be "")
    protected _param: string;
    public get param() { return this._param; }



    // Carry out the action represented by this object.  evtType and evtReg describe
    // the event which is causing the action (for use by print_event actions).
    public execute(evtType: EventType, evtReg?: Region) {
        if (this._actType === 'none') return;

        switch (this._actType) {
            case 'set_image':
                // change the region's image (setting imageLoc starts the load and
                // declares damage, so a redraw happens automatically)
                if (this._onRegion) this._onRegion.imageLoc = this._param;
                break;

            case 'clear_image':
                // remove the region's image
                if (this._onRegion) this._onRegion.imageLoc = "";
                break;

            case 'print':
                // print just the parameter
                console.log(this._param);
                break;

            case 'print_event':
                // print the parameter followed by the event that caused this action
                console.log(`${this._param} ${evtType}` +
                    (evtReg ? ` ${evtReg.name}` : ""));
                break;

            case 'notify':
                // nothing to do here: the FSM sees this action and forwards the
                // parameter (a message like "click") to its FSMInteractor's
                // onNotify callback.  (Actions don't know which FSM they belong to.)
                break;
        }
    }


    // Attempt to find the name listed for this region in the given list of regions
    // (from the whole FSM), assiging the Region object to this._onRegion if found.
    public bindRegion(regionList: readonly Region[]): void {

        // look for a region with our name; if found, we're done
        this._onRegion = regionList.find(reg => reg.name === this._onRegionName);
        if (this._onRegion) return;

        // ok to have no matching region for some actions
        if (this.actType === 'none' || this.actType === 'print' ||
            this.actType === 'print_event' || this.actType === 'notify') {
            this._onRegion = undefined;
            return;
        }

        Err.emit(`Region '${this._onRegionName}' in action does not match any region.`);
    }


    // Create a short human readable string representing this object for debugging
    public debugTag(): string {
        return `Action(${this.actType} ${this.onRegionName} "${this.param}")`;
    }


    // Create a human readable string displaying this object for debugging purposes
    public debugString(indent: number = 0): string {
        let result = "";
        const indentStr = '  ';  // two spaces per indent level

        // produce the indent
        for (let i = 0; i < indent; i++) result += indentStr;

        // main display
        result += `${this.actType} ${this.onRegionName} "${this.param}"`;

        // possible warning about an unbound region
        if (!this.onRegion && this.actType !== 'none' &&
            this.actType !== 'print' && this.actType !== 'print_event' &&
            this.actType !== 'notify') {
            result += " unbound";
        }

        return result;
    }

    // Log a human readable string for this object to the console
    public dump() {
        console.log(this.debugString());
    }



} 