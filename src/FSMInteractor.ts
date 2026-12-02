// P3 FSM interactor framework, v1.0a (10/2023), by Scott Hudson, CMU HCII.
// This framework uses FSMs and regions to control an object's look and
// respond to input.

import { Root } from "./Root.js";
import { FSM, FSM_json } from "./FSM.js";
import { Region } from "./Region.js";
import { Err } from "./Err.js";

// An FSMInteractor has a position and an FSM. It draws the FSM's region
// images and turns mouse input into events for the FSM. The regions use this
// object's coordinate system. Their rectangles are for hit-testing; images
// can draw outside those rectangles, as long as they stay on the canvas.

export class FSMInteractor {
    constructor(
        fsm: FSM | undefined = undefined,
        x: number = 0,
        y: number = 0,
        parent?: Root) {
        this._fsm = fsm;
        this._x = x; this._y = y;
        this._parent = parent;
        if (fsm) fsm.parent = this;
    }

    //-------------------------------------------------------------------
    // Properties
    //-------------------------------------------------------------------

    // X position (left) of this object within the parent Root object (and containing 
    // HTML canvas)
    protected _x: number;
    public get x() { return this._x; }
    public set x(v: number) {

        if (v !== this._x) {
            this._x = v;
            this.damage();
        }
    }

    // Y position (top) of this object within the parent Root object (and containing 
    // HTML canvas)
    protected _y: number;
    public get y() { return this._y; }
    public set y(v: number) {

        // only update (and declare damage) if the value actually changed
        if (v !== this._y) {
            this._y = v;
            this.damage();
        }
    }

    // Position treated as a single value
    public get position(): { x: number, y: number } {
        return { x: this.x, y: this.y };
    }

    public set position(v: { x: number, y: number }) {
        if ((v.x !== this._x) || (v.y !== this._y)) {
            this._x = v.x;
            this._y = v.y;
            this.parent?.damage();
        }
    }


    // The parent Root object that hosts this object (and serves as a link to the 
    // underlying HTML canvas) 
    protected _parent: Root | undefined;
    public get parent() { return this._parent; }
    public set parent(v: Root | undefined) {

        if (v !== this._parent) {
            // old parent loses this object and new parent gains it, so both
            // need to be redrawn
            this._parent?.damage();
            this._parent = v;
            this._parent?.damage();
        }

    }

    // The finite state machine that controls the behavior of this object
    protected _fsm: FSM | undefined;
    public get fsm() { return this._fsm; }

    //-------------------------------------------------------------------
    // Methods
    //-------------------------------------------------------------------

    // Declare that something managed by this object (most typically a region image, 
    // position, or size within the underlying FSM) has changed in a way that may 
    // make the current display incorrect and in need of update.  This is normally called 
    // from the controlling FSM, in response to damage declarations from its  "child" 
    // regions, etc.  This method passes the damage notification to its hosting Root
    // object which coordinates eventual redraw by calling this object's draw() method.
    public damage() {

        // pass the notification up to our parent Root object, which arranges
        // for the actual redraw
        this._parent?.damage();
    }


    // Draw the display for this object using the given drawing context object.  If the
    // showDegugging parameter is passed as true, additional drawing for debugging 
    // purposes (e.g., a black frame showing the bounding box of every region) is 
    // requsted.  See Region.draw() for more details.
    public draw(ctx: CanvasRenderingContext2D, showDebugging: boolean = false) {
        // bail out if we don't have an FSM to work from
        if (!this.fsm) return;

        // draw each region in list order (so later regions appear on top)
        for (const reg of this.fsm.regions) {
            ctx.save();                      // remember the current drawing setup
            ctx.translate(reg.x, reg.y);     // move the origin to the region's corner
            reg.draw(ctx, showDebugging);    // region draws itself at 0,0
            ctx.restore();                   // undo the move for the next region
        }
    }


    // Perform a "pick" operation, to determine the list of regions in our controlling
    // FSM which the given point is to be considered "inside" of or "over" (i.e., that
    // the given point is within the bounding box of).  The position passed here must 
    // be in the local coordinate system of this object (i.e., the position 0,0 would 
    // be at the top-left of this object).  Note that the "pick list" returned here
    // is ordered in reverse regions drawing order (regions drawn later, appear
    // earlier in the list) so that the region drawn on top of other objects appear
    // before them in the list.
    public pick(localX: number, localY: number): Region[] {
        let pickList: Region[] = [];

        // if we have no FSM, there is nothing to pick
        if (!this.fsm) return pickList;


        // go through regions in reverse drawing order (last drawn = on top = first),
        // collecting every region whose bounding box contains the point
        const regions = this.fsm.regions;
        for (let i = regions.length - 1; i >= 0; i--) {
            const reg = regions[i];
            // convert the point into the region's own coordinates before testing
            if (reg.pick(localX - reg.x, localY - reg.y)) {
                pickList.push(reg);
            }
        }

        return pickList;
    }



    // You will need some persistent bookkeeping for dispatchRawEvent()
    protected _lastPickList: Region[] = [];
    protected _primaryButtonDown = false;
    protected _lastDragX = 0;
    protected _lastDragY = 0;

    // Dispatch the given "raw" event by translating it into a series of higher-level
    // events which are formulated in terms of the regions of our FSM.  "Raw" events 
    // are based on simple actions with the input device(s) -- currently just press and
    // release of the first/primary locator button, and locator moves.  "Raw" events are 
    // represented by one of those three event types along with a position (in the local
    // coordinates of this object).  
    //
    // The following higher-level events are generated as translations of a "raw" event:
    // exit <region>, enter <region>, press <region>, move_inside <region>, 
    // release <region>, and release_none.  Multiple of these high level events can be 
    // generated from one "raw" event.  For example, an underlying move event can 
    // generate exit, enter, and move_inside events for multiple regions.  The order
    // of event delivery is to first deliver all exit events, then all enter events, etc.
    // in the order listed above.  Within each event type, events associated with the 
    // last drawn region should be dispatched first (i.e., events are delivered in 
    // reverse region drawing order). Note that all generated higher-level events
    // are dispatched to the FSM (via its actOnEvent() method).
    public dispatchRawEvent(what: 'press' | 'move' | 'release',
        localX: number, localY: number) {
        // if we have no FSM, there is nothing to dispatch to
        if (this.fsm === undefined) return;

        const currentPickList = this.pick(localX, localY);

        if (what === 'move') {
            for (const region of this._lastPickList) {
                if (!currentPickList.includes(region)) {
                    this.fsm.actOnEvent('exit', region);
                }
            }

            for (const region of currentPickList) {
                if (!this._lastPickList.includes(region)) {
                    this.fsm.actOnEvent('enter', region);
                }
            }

            const dx = localX - this._lastDragX;
            const dy = localY - this._lastDragY;
            const movedEnoughToTurn = !this._primaryButtonDown ||
                Math.hypot(dx, dy) >= 18;

            if (movedEnoughToTurn) {
                for (const region of currentPickList) {
                    this.fsm.actOnEvent('move_inside', region);
                }
                if (this._primaryButtonDown) {
                    this._lastDragX = localX;
                    this._lastDragY = localY;
                }
            }
        } else if (what === 'press') {
            this._primaryButtonDown = true;
            this._lastDragX = localX;
            this._lastDragY = localY;
            for (const region of currentPickList) {
                this.fsm.actOnEvent('press', region);
            }
        } else {
            if (currentPickList.length === 0) {
                this.fsm.actOnEvent('release_none');
            } else {
                for (const region of currentPickList) {
                    this.fsm.actOnEvent('release', region);
                }
            }
            this._primaryButtonDown = false;
        }

        this._lastPickList = currentPickList;

    }


    // (Final project addition) Callback used to tell program code that something
    // meaningful happened in this interactor.  The FSM calls notify() whenever it 
    // executes a 'notify' action, passing along that action's parameter string 
    // (for example "click").  This is how a button built purely out of FSM states 
    // and images can actually *do* something in the application.
    public onNotify: ((message: string, source: FSMInteractor) => void) | undefined;

    public notify(message: string): void {
        if (this.onNotify) this.onNotify(message, this);
    }


    // Method to begin an asychnous load of a FSM_json object from a remotely loaded 
    // .json file.  This object is then transformed into an FSM object to control
    // this object.  This method starts the loading process and sets up follow-on 
    // (asynchonous) actions, but then immediately returns.  In the asynchronous follow-on
    // actios, if the loading fails, Err.emit() is called with an appropriate message, 
    // and this._fsm is set to undefined.  When/if loading completes, the data is 
    // unpacked into an FSM_json object which is in turn used by FSM.fromJson() to create 
    // an FSM object installed as our fsm property.  Finally we declare damage to our 
    // parent object to arrange for redraw with the newly installed FSM.
    public async startLoadFromJson(jsonLoc: string) {
        // try to load the json text from the given location
        const response = await fetch(jsonLoc);

        if (!response.ok) {
            Err.emit(`Load of FSM from "${jsonLoc}" failed`)
            this._fsm = undefined;
            return;
        }

        //  parse the json into an (alledged) FSM_json object
        const data: FSM_json = await response.json();

        // validate and build an actual FSM object out of that
        this._fsm = FSM.fromJson(data, this);

        // we just changed everything, so declare damage
        this.damage();
    }
}

