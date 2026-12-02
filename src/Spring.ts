import { DrawnObjectBase } from "./DrawnObjectBase.js";
import { SizeConfig, SizeConfigLiteral } from "./SizeConfig.js";

// A Spring is an invisible gap in a Row or Column that can stretch or shrink.
// Its size settings stay elastic (min 0, natural 0, no max). Spring_debug below
// draws a visible version to help show how the layout is working.

export class Spring extends DrawnObjectBase {
    public constructor() {
        super(0, 0, 0, 0, true);

        // configure to initially be fully elastic
        this._wConfig = SizeConfig.elastic(0);
        this._hConfig = SizeConfig.elastic(0);
    }


    // Override w & h setters so they enforce elastic size
    public override get w() { return super.w; }
    public override set w(v: number) {
        if (v !== this._w) {
            // damage at our old size
            this.damageAll();
            // springs keep their fully elastic configuration (min 0, nat 0,
            // max infinite) no matter what size layout gives them
            this._w = v;
            // damage at our new size
            this.damageAll();
        }

    }

    public override get h() { return super.h; }
    public override set h(v: number) {
        if (v !== this._h) {
            // damage at our old size
            this.damageAll();
            // springs keep their fully elastic configuration no matter
            // what size layout gives them
            this._h = v;
            // damage at our new size
            this.damageAll();
        }
    }



    // Override configuration setters to enforce elastic with zero natural size
    public override get wConfig() { return super.wConfig; }
    public override set wConfig(v: SizeConfigLiteral) {
        super.wConfig = SizeConfig.elastic(0);
    }

    public override get hConfig() { return super.hConfig; }
    public override set hConfig(v: SizeConfigLiteral) {
        super.hConfig = SizeConfig.elastic(0);
    }

}

export class Spring_debug extends Spring {
    // we explicitly declare a size here so we know how to draw 
    public constructor(dir: 'w' | 'h') {
        super();
        // we give this a bit of size so the drawing we are doing is not clipped away
        this._direction = dir;
        if (dir === 'w') this.h = this.hConfig.nat = 20;
        if (dir === 'h') this.w = this.wConfig.nat = 20;
    }

    protected _direction: 'w' | 'h';

    protected override _drawSelfOnly(ctx: CanvasRenderingContext2D): void {
        ctx.save();

        // box around the outside
        ctx.strokeStyle = 'black';
        ctx.strokeRect(0, 0, this.w, this.h);

        // spring-like lines (depending on direction)
        ctx.beginPath();
        ctx.moveTo(0, 0);
        if (this._direction === 'w') {
            ctx.lineTo(this.w / 3, this.h);
            ctx.lineTo(2 * this.w / 3, 0);
            ctx.lineTo(this.w, this.h);
        } else {
            ctx.lineTo(this.w, this.h / 3);
            ctx.lineTo(0, 2 * this.h / 3);
            ctx.lineTo(this.w, this.h);
        }
        ctx.stroke();

        ctx.restore();

        super._drawSelfOnly(ctx);
    }

}
