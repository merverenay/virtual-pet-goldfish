import { DrawnObjectBase } from "./DrawnObjectBase.js";
import { SizeConfig, SizeConfigLiteral } from "./SizeConfig.js";

// A Strut is an invisible fixed-size gap in a Row or Column. Unlike a Spring,
// it won't stretch or shrink. Strut_debug below draws a visible version to
// help show how the layout is working.

export class Strut extends DrawnObjectBase {
    public constructor(w: number = 43, h: number = 45) {

        super(0, 0, w, h, true);

        // configure to be a fixed size
        this._wConfig = SizeConfig.fixed(w);
        this._hConfig = SizeConfig.fixed(h);
    }


    // Override w & h setters so they enforce fixed size
    public override get w() { return super.w; }
    public override set w(v: number) {
        if (v !== this._w) {
            // damage at our old size
            this.damageAll();
            this._w = v;
            // struts are fixed size, so the new width is also our only allowed width
            this._wConfig = SizeConfig.fixed(v);
            // damage at our new size
            this.damageAll();
        }
    }

    public override get h() { return super.h; }
    public override set h(v: number) {
        if (v !== this._h) {
            // damage at our old size
            this.damageAll();
            this._h = v;
            // struts are fixed size, so the new height is also our only allowed height
            this._hConfig = SizeConfig.fixed(v);
            // damage at our new size
            this.damageAll();
        }
    }



    // Override configuration setters to enforce fixed size
    public override get wConfig() { return super.wConfig; }
    public override set wConfig(v: SizeConfigLiteral) {
        super.wConfig = SizeConfig.fixed(v.nat);
    }

    public override get hConfig() { return super.hConfig; }
    public override set hConfig(v: SizeConfigLiteral) {
        super.hConfig = SizeConfig.fixed(v.nat);
    }

}  // end strut class

//===================================================================

export class Strut_debug extends Strut {
    public constructor(w: number = 43, h: number = 45) {
        super(w, h);
    }

    protected override _drawSelfOnly(ctx: CanvasRenderingContext2D): void {
        ctx.save();
        ctx.strokeStyle = 'black';
        ctx.strokeRect(0, 0, this.w, this.h);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(this.w, this.h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(this.w, 0); ctx.lineTo(0, this.h); ctx.stroke();
        ctx.restore();

        super._drawSelfOnly(ctx);
    }
}
