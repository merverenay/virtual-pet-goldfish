// P3 FSM interactor framework, v1.0a (10/2023), by Scott Hudson, CMU HCII.
// This framework uses FSMs and regions to control an object's look and
// respond to input.
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { FSM } from "./FSM.js";
import { Err } from "./Err.js";
// An FSMInteractor has a position and an FSM. It draws the FSM's region
// images and turns mouse input into events for the FSM. The regions use this
// object's coordinate system. Their rectangles are for hit-testing; images
// can draw outside those rectangles, as long as they stay on the canvas.
export class FSMInteractor {
    constructor(fsm = undefined, x = 0, y = 0, parent) {
        // You will need some persistent bookkeeping for dispatchRawEvent()
        this._lastPickList = [];
        this._primaryButtonDown = false;
        this._lastDragX = 0;
        this._lastDragY = 0;
        this._fsm = fsm;
        this._x = x;
        this._y = y;
        this._parent = parent;
        if (fsm)
            fsm.parent = this;
    }
    get x() { return this._x; }
    set x(v) {
        if (v !== this._x) {
            this._x = v;
            this.damage();
        }
    }
    get y() { return this._y; }
    set y(v) {
        // only update (and declare damage) if the value actually changed
        if (v !== this._y) {
            this._y = v;
            this.damage();
        }
    }
    // Position treated as a single value
    get position() {
        return { x: this.x, y: this.y };
    }
    set position(v) {
        var _a;
        if ((v.x !== this._x) || (v.y !== this._y)) {
            this._x = v.x;
            this._y = v.y;
            (_a = this.parent) === null || _a === void 0 ? void 0 : _a.damage();
        }
    }
    get parent() { return this._parent; }
    set parent(v) {
        var _a, _b;
        if (v !== this._parent) {
            // old parent loses this object and new parent gains it, so both
            // need to be redrawn
            (_a = this._parent) === null || _a === void 0 ? void 0 : _a.damage();
            this._parent = v;
            (_b = this._parent) === null || _b === void 0 ? void 0 : _b.damage();
        }
    }
    get fsm() { return this._fsm; }
    //-------------------------------------------------------------------
    // Methods
    //-------------------------------------------------------------------
    // Declare that something managed by this object (most typically a region image, 
    // position, or size within the underlying FSM) has changed in a way that may 
    // make the current display incorrect and in need of update.  This is normally called 
    // from the controlling FSM, in response to damage declarations from its  "child" 
    // regions, etc.  This method passes the damage notification to its hosting Root
    // object which coordinates eventual redraw by calling this object's draw() method.
    damage() {
        var _a;
        // pass the notification up to our parent Root object, which arranges
        // for the actual redraw
        (_a = this._parent) === null || _a === void 0 ? void 0 : _a.damage();
    }
    // Draw the display for this object using the given drawing context object.  If the
    // showDegugging parameter is passed as true, additional drawing for debugging 
    // purposes (e.g., a black frame showing the bounding box of every region) is 
    // requsted.  See Region.draw() for more details.
    draw(ctx, showDebugging = false) {
        // bail out if we don't have an FSM to work from
        if (!this.fsm)
            return;
        // draw each region in list order (so later regions appear on top)
        for (const reg of this.fsm.regions) {
            ctx.save(); // remember the current drawing setup
            ctx.translate(reg.x, reg.y); // move the origin to the region's corner
            reg.draw(ctx, showDebugging); // region draws itself at 0,0
            ctx.restore(); // undo the move for the next region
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
    pick(localX, localY) {
        let pickList = [];
        // if we have no FSM, there is nothing to pick
        if (!this.fsm)
            return pickList;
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
    dispatchRawEvent(what, localX, localY) {
        // if we have no FSM, there is nothing to dispatch to
        if (this.fsm === undefined)
            return;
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
        }
        else if (what === 'press') {
            this._primaryButtonDown = true;
            this._lastDragX = localX;
            this._lastDragY = localY;
            for (const region of currentPickList) {
                this.fsm.actOnEvent('press', region);
            }
        }
        else {
            if (currentPickList.length === 0) {
                this.fsm.actOnEvent('release_none');
            }
            else {
                for (const region of currentPickList) {
                    this.fsm.actOnEvent('release', region);
                }
            }
            this._primaryButtonDown = false;
        }
        this._lastPickList = currentPickList;
    }
    notify(message) {
        if (this.onNotify)
            this.onNotify(message, this);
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
    startLoadFromJson(jsonLoc) {
        return __awaiter(this, void 0, void 0, function* () {
            // try to load the json text from the given location
            const response = yield fetch(jsonLoc);
            if (!response.ok) {
                Err.emit(`Load of FSM from "${jsonLoc}" failed`);
                this._fsm = undefined;
                return;
            }
            //  parse the json into an (alledged) FSM_json object
            const data = yield response.json();
            // validate and build an actual FSM object out of that
            this._fsm = FSM.fromJson(data, this);
            // we just changed everything, so declare damage
            this.damage();
        });
    }
}
//===================================================================
//# sourceMappingURL=FSMInteractor.js.map