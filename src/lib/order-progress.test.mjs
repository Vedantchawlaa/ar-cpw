// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
    defaultOrderProgress,
    isProductionAllReady,
    normalizeOrderProgress,
    productionChecklistCounts,
    resolveNextOrderStatus,
} from "./order-progress.ts";

test("default order progress starts with all 4 ticks unchecked", () => {
    const p = defaultOrderProgress();
    assert.deepEqual(productionChecklistCounts(p), { ready: 0, total: 4 });
    assert.equal(isProductionAllReady(p), false);
});

test("resolveNextOrderStatus moves to IN_PROGRESS on partial ticks and COMPLETED once all checked", () => {
    const partial = defaultOrderProgress();
    partial.track.ready = true;
    assert.equal(resolveNextOrderStatus("SALE", partial), "IN_PROGRESS");

    partial.curtains.mainReady = true;
    partial.curtains.sheerReady = true;
    assert.equal(resolveNextOrderStatus("IN_PROGRESS", partial), "IN_PROGRESS");

    partial.blinds.ready = true;
    assert.equal(isProductionAllReady(partial), true);
    assert.equal(resolveNextOrderStatus("IN_PROGRESS", partial), "COMPLETED");
});

test("N/A toggles allow marking ready without unused categories", () => {
    const p = normalizeOrderProgress({
        track: { applicable: true, ready: true, photos: ["/api/files/1"] },
        curtains: { applicable: true, mainReady: true, sheerApplicable: false, sheerReady: false, photos: [] },
        blinds: { applicable: false, ready: false, photos: [] },
        fittingDate: "2026-12-10",
        etaText: "10 Dec · 2 PM",
    });

    assert.deepEqual(productionChecklistCounts(p), { ready: 2, total: 2 });
    assert.equal(isProductionAllReady(p), true);
    assert.equal(resolveNextOrderStatus("IN_PROGRESS", p), "COMPLETED");
    assert.equal(resolveNextOrderStatus("DELIVERED", p), "DELIVERED");
});
