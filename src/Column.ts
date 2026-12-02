
import { SizeConfig, SizeConfigLiteral } from "./SizeConfig.js";
import { DrawContext, WJust } from "./Util.js";
import { Group } from "./Group.js";
import { Spring } from "./Spring.js";

// Column stacks its children from top to bottom. Add Spring objects where
// space should stretch or shrink, and Struts where the gap should stay fixed.
// Children use their natural width and are left-, center-, or right-aligned.
// The parent supplies the column's height; its width is based on its children.
export class Column extends Group {

    public constructor(
        x: number = 0,      // x position in parent coordinate system 
        y: number = 0,       // y position in parent coordinate system 
        w: number = 42,      // initial width
        h: number = 13,      // initial height
        vis: boolean = true) // initial visibility status
    {
        super(x, y, w, h, vis);

        // initial sizing configuration is elastic in width and fixed in height
        this._wConfig = SizeConfig.elastic(w);
        this._hConfig = SizeConfig.fixed(h);

        // justification type for layout across the width of the column
        this._wJustification = 'left';
    }

    // How are objects positioned horizontally across the width of the column
    protected _wJustification: WJust = 'left';
    public get wJustification() { return this._wJustification; }
    public set wJustification(v: WJust) {
        if (v !== this._wJustification) {
            this._wJustification = v;
            this.damageAll();  // we have damaged our layout...
        }
    }

    // Override h setter so it enforces fixed size
    public override get h() { return super.h; }
    public override set h(v: number) {
        if (v !== this._h) {
            // damage at old size
            this.damageAll();
            this._h = v;
            this._hConfig = SizeConfig.fixed(v);
            // damage at new size
            this.damageAll();
        }
    }


    // Determine the size configuration for this object assuming that the size 
    // configuration of each child object is up to date (i.e., that _doChildSizing() 
    // has just been called).  
    //
    // This sets our height configuration to be the sum of the children 
    // (min is sum of mins, natual is sum of naturals, and max is sum of maxes). 
    // Our width `configuration is set based on the (piecewise) maximum of our children 
    // (min is the max of the child mins, natural is the max of the child naturals, and 
    // max is the max of the child maxes)
    //
    // Our width min is set to hold all the children at their min size (the maximum
    // of the child mins).  Our natural size is set to hold all the children at their
    // natural sizes (the maximum of child naturals).  Finally our max is set to the 
    // minimum of the child maximums.
    //
    // Our height is set to the height determined by stacking our children vertically.
    protected override _doLocalSizing(): void {
     
        // (finished for the final project: this mirrors Row._doLocalSizing() with
        // the two directions swapped)
        let wCfg: SizeConfigLiteral = { nat: 0, min: 0, max: 0 };
        let hCfg: SizeConfigLiteral = { nat: 0, min: 0, max: 0 };
        for (let child of this.children) {
            // widths: piecewise maximum of the children (widest child wins)
            wCfg = SizeConfig.maximum(wCfg, child.wConfig);
            // heights: children are stacked, so their sizes add up
            hCfg = SizeConfig.add(hCfg, child.hConfig);
        }
        // springs have an "infinite" max, so keep the sum from overflowing
        hCfg.max = Math.min(hCfg.max, SizeConfig.INF);
        this._wConfig = wCfg;
        this._hConfig = hCfg;
    }


    // This method adjusts the height of the children to do vertical springs and struts 
    // layout within the column.  If there is excess space beyond the natural size of 
    // the children, Spring objects are expanded (all by the same amount) to cause 
    // the layout to fill the height of the column.  Non-spring objects are currently
    // not stretched (even if there are no springs).  If there is a shortfall in the 
    // natural size space available we attempt to make up the shortfall by compressing 
    // child objects. Springs are compressed to 0.  Then non-spring children are 
    // compressed within the limits set by their configuration (specifically their 
    // hConfig.min value). No child objects are compressed past their configured min
    // (if the shortfall can't be made up, later clipping will occur at the bottom).
    protected _adjustChildren() {
        // get measurements from our children
        const [natSum, availCompr, numSprings] = this._measureChildren();

        // given space allocation from our parent, determine how much vertical excess 
        // we have in comparison to our children's natural sizes 
        let excess = this.h - natSum;

        // handle positive excess and negative excess (AKA shortfall) as separate cases
        if (excess >= 0) {
            this._expandChildSprings(excess, numSprings);
        } else { // negative excess (AKA shortfall) case
            // zero out the size of all the springs
            for (let child of this.children) {
                if (child instanceof Spring) child.h = 0;
            }

            // if we have no compressability we are done
            // (we will end up clipping at the bottom as a fallback strategy)
            if (availCompr === 0) return;

            // don't try to make up more shortfall than we have available ompressability.  
            // (any remander will force a clip at the bottom)
            let shortfall = -excess;
            shortfall = Math.min(availCompr, shortfall);

            // compress the child sizes to make up the shortfall
            this._compressChildren(shortfall, availCompr);
        }
    }

    // Measure aspects of the children in preparation for adjusting sizes.  This 
    // returns an tuple  with the following computed values (all numbers):
    //   * natSum      The sum of natural sizes of the non-spring children
    //   * availCompr  The total compression available across the non-spring children
    //                 Compression for a single child is the difference between their
    //                 natural and minimum sizes (nat-min).
    //   * numSprings  The number of springs among the child objects.
    protected _measureChildren(): [number, number, number] {
        // walk across the children and measure the following:
        // - sum up the natural size of all our non-spring children
        // - how much non-spring objects can compress (nat-min) total
        // - how many springs we have
        let natSum = 0;
        let availCompr = 0;
        let numSprings = 0;

        for (let child of this.children) {
            if (child instanceof Spring) {
                // springs have natural size 0, so they only get counted
                numSprings++;
            } else {
                // add up the natural heights of the non-spring children
                natSum += child.hConfig.nat;
                // and how much each one could shrink (natural minus minimum)
                availCompr += child.hConfig.nat - child.hConfig.min;
            }
        }

        return [natSum, availCompr, numSprings];
    }

    // Expand  our child springs to add space in total equal to the given amount of
    // excess space. Expansion space is allocated evenly among the springs. If there 
    // are no child springs, this does nothing (which has the eventual effect of leaving 
    // the space at the bottom of the column as a fallback strategy).
    protected _expandChildSprings(excess: number, numSprings: number): void {
        const perSpring = (numSprings > 0) ? excess / numSprings : 0;

        for (let child of this.children) {
            if (child instanceof Spring) {
                child.h = perSpring;
            } else {
                // non-springs are not stretched, just set to their natural height
                child.h = child.hConfig.nat;
            }
        }

    }

    // Contract our child objects to make up the given amount of shortfall.  Springs
    // have a zero natural size (which is already assumed in calculating the shortfall),
    // so we need to make up the shortfall among the other children by 
    // using space that they can compress (i.e., the difference between their min and
    // natural sizes).  Each child is compressed by a fraction of the total compression
    // that is equal to its fraction of the available compressability.
    protected _compressChildren(
        shortfall: number,   // amount we need to compress overall
        availCompr: number)  // total compressability across all children
    {
        // each child will be able to cover a fraction (possibly 0%) of the total 
        // compressabilty across all the children. we calculate the fraction for 
        // each child, then subtract that fraction of the total shortfall 
        // from the natural height of that child, to get the assigned height.
        for (let child of this.children) {

            if (child instanceof Spring) continue;

            // how much this child can shrink (natural minus minimum)
            const childCompr = child.hConfig.nat - child.hConfig.min;

            // this child's share of the total shrinkability
            const fraction = childCompr / availCompr;

            // take that share of the shortfall off this child's natural height
            child.h = child.hConfig.nat - fraction * shortfall;
        }

    }

    // Do the local portion of the top down pass which sets the final 
    // size and position of the immediate children of this object.  
    // This assumes that the sizing configuration of all objects has already 
    // been done in a prior pass, and that our parent has completed its layout and 
    // set our size (or our size was otherwise set). 
    //
    // We use _adjustChidren() to resize the children to match the mandated 
    // height of this column. Then we position the children stacked vertically,
    // and justified horizontally (based on wJustification).  Any vertical space
    // excess that _adjustChildren() couldn't allocate to springs will appear at 
    // the bottom of the stack.  Any vertical shortfall that couldn't be compressed
    // out of children will result in clipping at the bottom.
    protected override _completeLocalLayout(): void {
        // if we have no children we can be done now (and avoid some edge cases)
        if (this.children.length === 0) return;

        // set the height of all the children 
        this._adjustChildren();

        // set child widths to their natural widths 
        let wMax: number = 0;
        for (let child of this.children) {
            child.w = child.wConfig.nat;
            if (child.w > wMax) wMax = child.w;
        }

        // shrinkwrap: set our width to the width of the widest child
        this.w = this.wConfig.nat = wMax;

        // stack up the children in the vertical
        let ypos: number = 0;
        for (let child of this.children) {
            child.y = ypos;
            ypos += child.h;
        }

        // apply our justification setting for the horizontal

        for (let child of this.children) {
            if (this.wJustification === 'left') {
                // flush against the left side
                child.x = 0;
            } else if (this.wJustification === 'center') {
                // split the leftover width equally on both sides
                child.x = (this.w - child.w) / 2;
            } else {
                // 'right': flush against the right side
                child.x = this.w - child.w;
            }
        }
    }

}

export class Column_debug extends Column {

    public constructor(
        x: number = 0,      // x position in parent coordinate system 
        y: number = 0,       // y position in parent coordinate system 
        w: number = 42,      // initial width
        h: number = 13,      // initial height
        vis: boolean = true) // initial visibility status
    {
        super(x, y, w, h, vis);
    }

    protected override _drawSelfOnly(ctx: DrawContext): void {
        ctx.fillStyle = 'bisque';
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.strokeStyle = 'black';
        ctx.strokeRect(0, 0, this.w, this.h);

        super._drawSelfOnly(ctx);
    }

    public draw(ctx: DrawContext): void {
        if (this.visible) {
            this._drawSelfOnly(ctx);
            this._drawChildren(ctx);

            // also draw an extra box on top of children 
            ctx.strokeStyle = 'black';
            ctx.strokeRect(0, 0, this.w, this.h);
        }


    }
} 