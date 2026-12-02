// StatusBar draws a value from 0 to 100 as ten blocks and a percentage.
// The blocks go from green to amber to red as the value drops. Its size is
// fixed, so the P2 layout can place it like any other fixed-size object.

import { DrawnObjectBase } from "./DrawnObjectBase.js";
import { SizeConfig } from "./SizeConfig.js";
import { Colors, clamp } from "./Settings.js";

export class StatusBar extends DrawnObjectBase {

    public constructor(w: number = 200, h: number = 16) {
        super(0, 0, w, h, true);
        this._wConfig = SizeConfig.fixed(w);
        this._hConfig = SizeConfig.fixed(h);
    }

    // The value shown (0..100).  Changing it declares damage so P2 redraws us.
    protected _value: number = 100;
    public get value(): number { return this._value; }
    public set value(v: number) {
        v = clamp(v, 0, 100);
        if (v !== this._value) {
            this._value = v;
            this.damageAll();
        }
    }

    protected override _drawSelfOnly(ctx: CanvasRenderingContext2D): void {
        // pick the color for the filled blocks
        let color = Colors.barGood;
        if (this._value < 60) color = Colors.barOkay;
        if (this._value < 30) color = Colors.barLow;

        // 10 blocks with small gaps; leave room on the right for the number
        const textW = 44, gap = 3;
        const blockW = (this.w - textW - gap * 9) / 10;
        const filled = Math.round(this._value / 10);
        for (let i = 0; i < 10; i++) {
            ctx.fillStyle = i < filled ? color : Colors.barTrack;
            ctx.fillRect(Math.round(i * (blockW + gap)), 0, Math.round(blockW), this.h);
        }

        // the number, like "72%"
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = Colors.inkSoft;
        ctx.fillText(`${Math.round(this._value)}%`, this.w, this.h / 2 + 1);
    }
}

