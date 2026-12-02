import { Err } from "./Err.js";
import { Check } from "./Check.js";
import { Region } from "./Region.js";

// An EventSpec says which event and region a transition is looking for.
// Events include press/release, moving into or out of a region, and moving
// while inside one. "release_none" means the pointer was released over no
// region. Use "*" for any region, or "" when the event has no region.
// "any" accepts any event type; "nevermatch" is a safe fallback for bad JSON.

export type EventType = 'press' | 'release' | 'release_none' | 'enter' | 'exit' |
    'move_inside' | 'any' | 'nevermatch';
const evtTypeStrings = ['press', 'release', 'release_none', 'enter', 'exit',
    'move_inside', 'any', 'nevermatch'];

export type EventSpec_json = { evtType: EventType, region: string };


export class EventSpec {

    public constructor(evtTyp: EventType, regionName: string) {
        this._evtType = evtTyp;
        this._regionName = regionName;
        this._region = undefined; // will be bound once full FSM is provided
    }

    // Construct an EventSpec from an EventSpec_json object, checking all the parts 
    // (since data coming from json parsing lives in javascript land and may not actually 
    // be typed at runtime as we think/hope it is).
    public static fromJson(evt: EventSpec_json): EventSpec {

        const evtType: EventType = Check.limitedString<EventType>(
            evt.evtType, evtTypeStrings, "nevermatch", "EventSpec.fromJson{evtType:}");
        const region: string = Check.stringVal(evt.region, "EvtType.fromJson{region:}")

        return new EventSpec(evtType, region);
    }

    //-------------------------------------------------------------------
    // Properties
    //-------------------------------------------------------------------

    // The type of the event
    protected _evtType: EventType;
    public get evtType() { return this._evtType; }

    // The name of the region associated with the event
    protected _regionName: string;
    public get regionName() { return this._regionName; }

    // The actual region denoted by the region name.  If this is left undefined and
    // the name is "*" this designates an intent to match with any region.  This property
    // is bound to a particular region in bindRegion().
    protected _region: Region | undefined;
    public get region() { return this._region; }

    //-------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------- 

    // Attempt to find the Region object corresponding to our named region within
    // the given list of regions, and assign that to this._region.  If the region
    // name is "*" or the region is not found, _region is set to undefined.
    public bindRegion(regionList: readonly Region[]): void {
        // look for the wildcard
        if (this._regionName === "*") {
            this._region = undefined;
            return;
        }

        // look for a region with our name; if found, we're done
        this._region = regionList.find(reg => reg.name === this._regionName);
        if (this._region) return;

        // we didn't match any region, that's ok for some forms that don't need a region
        if (this.evtType === 'nevermatch') return;
        if ((this.evtType === 'release_none' || this.evtType === 'any') &&
            this._regionName === "") {
            return;
        }
        Err.emit(`Region '${this._regionName}'` +
            ' in event specification does not match any region.');
    }


    // Method to perform a match against an actual event.  The event is represented 
    // by an event type (evtType) and an optional associated region (regn).  If 
    // our region is undefined and region name is "*", we will match to any region.
    public match(evtType: EventType, regn?: Region): boolean {
        if (this._evtType === 'nevermatch') return false;

        // the type must be the same, unless we accept any type
        const typeMatches = this._evtType === 'any' || this._evtType === evtType;
        if (!typeMatches) return false;

        // wildcard region matches any region, including no region at all
        if (this._regionName === '*') return true;

        // empty region name matches only events with no region (e.g., release_none)
        if (this._regionName === '') return regn === undefined;

        // otherwise it must be exactly our bound region (unbound names never match)
        if (this._region === undefined) return false;
        return this._region === regn;
    }

    //-------------------------------------------------------------------
    // Debugging Support
    //-------------------------------------------------------------------

    // Create a short human readable string representing this object for debugging
    public debugTag(): string {
        return `EventSpec(${this.evtType} ${this.regionName})`;
    }


    // Create a human readable string displaying this object for debugging purposes
    public debugString(indent: number = 0): string {
        let result = "";
        const indentStr = '  ';  // two spaces per indent level

        // produce the indent
        for (let i = 0; i < indent; i++) result += indentStr;

        result += `${this.evtType} ${this.regionName}`;
        if (!this.region) result += " unbound";

        return result;
    }

    // Log a human readable display of this object to the console
    public dump() {
        console.log(this.debugString());
    }

}

