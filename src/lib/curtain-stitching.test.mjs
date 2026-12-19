import { test } from "node:test";
import assert from "node:assert/strict";
import { stitchingLines, stitchingRate } from "./curtain-stitching.ts";

test("rates by style; any other pleat is 150", () => {
    assert.equal(stitchingRate("Pinch Pleat"), 250);
    assert.equal(stitchingRate("Ripple Fold"), 350);
    assert.equal(stitchingRate("Eyelet"), 150);
    assert.equal(stitchingRate("Box Pleat"), 150);
    assert.equal(stitchingRate("Butterfly Pleat"), 150);
});

test("one line per style, quantity = curtains incl. sheer, skipping blinds and left-out optionals", () => {
    const lines = stitchingLines({
        floors: [{ rooms: [{ items: [
            { type: "Curtain", quantity: "2", sheerRequired: true, sheerQuantity: "2" }, // no style: pinch pleat
            { type: "Curtain", quantity: "4", curtainType: "Ripple Fold" },
            { type: "Curtain", quantity: "2", curtainType: "Eyelet" },
            { type: "Curtain", quantity: "2", curtainType: "Pinch Pleat" },
            { type: "Curtain", quantity: "3", curtainType: "Box Pleat" },
            { type: "Curtain", quantity: "6", curtainType: "Pinch Pleat", optional: true },
            { type: "Blind", quantity: "1" },
            { type: "Fabric Blind", quantity: "1" },
        ] }] }],
    });
    assert.deepEqual(lines, [
        { description: "Pinch Pleat Curtain Stitching", quantity: 6, rate: 250, amount: 1500 },
        { description: "Ripple Fold Curtain Stitching", quantity: 4, rate: 350, amount: 1400 },
        { description: "Eyelet Curtain Stitching", quantity: 2, rate: 150, amount: 300 },
        { description: "Box Pleat Curtain Stitching", quantity: 3, rate: 150, amount: 450 },
    ]);
});

test("no curtains, no stitching", () => {
    assert.deepEqual(stitchingLines({ floors: [] }), []);
    assert.deepEqual(stitchingLines(null), []);
});
