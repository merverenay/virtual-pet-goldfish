// AppRoot lets the P2 layout objects and P3 button interactors use one canvas.
// Root stays in charge of mouse input and redraws. The P2 tree is drawn first
// as a backdrop, then the interactors are drawn on top.
// In main.ts, invisible layout slots decide where the buttons go, so the
// springs-and-struts layout can position them along with the rest of the page.

import { Root } from "./Root.js";
import { TopObject } from "./TopObject.js";

export class AppRoot extends Root {

    public constructor(canvasID: string) {
        super(canvasID);
    }

    // The P2 tree to draw behind the interactors
    public backdrop: TopObject | undefined;

    // Run some work with damage batched (like Root does during input dispatch),
    // then redraw once at the end.  We use this once per animation frame, so
    // dozens of property changes cause one redraw instead of dozens.
    public runBatched(work: () => void): void {
        const saveBatching = this._batchingDamage;
        this._batchingDamage = true;
        try {
            work();
        } finally {
            this._batchingDamage = saveBatching;
            this._damaged = true;    // something always moves, so always redraw
            this._damageResponse();
        }
    }

    // Same as Root._redraw(), with the P2 tree drawn first
    protected override _redraw(): void {
        const saveBatching = this._batchingDamage;
        this._batchingDamage = true;
        try {
            const ctx = this.canvasContext;
            ctx.clearRect(0, 0, this.owningCanvas.width, this.owningCanvas.height);

            // 1. the P2 tree (it clears and fills its own area as part of drawing)
            if (this.backdrop) {
                this.backdrop.damageAll();
                this.backdrop.layoutAndDrawAll();
            }

            // 2. the P3 interactors, in order, each in its own coordinate system
            for (const child of this.children) {
                ctx.save();
                ctx.translate(child.x, child.y);
                child.draw(ctx, this.doDebugOutput);
                ctx.restore();
            }
        } finally {
            this._batchingDamage = saveBatching;
            this._damageResponse();
        }
    }
}

// TopObject with a method to run layout by itself. We need the layout first
// so the buttons can be moved onto their slots before drawing.
export class AppTop extends TopObject {
    public constructor(canvasID: string) {
        super(canvasID);
    }

    public layoutNow(): void {
        this._performLayout();
    }
}

