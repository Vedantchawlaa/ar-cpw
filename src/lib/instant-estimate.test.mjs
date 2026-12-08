import { test } from "node:test";
import assert from "node:assert/strict";
import {
    BHK_PRESETS,
    buildInstantEstimateWhatsAppHref,
    calculateInstantEstimate,
} from "./instant-estimate.ts";

test("1BHK without sheer and without blinds prices main fabric, track, and stitching", () => {
    const est = calculateInstantEstimate({
        bhk: "1bhk",
        withSheer: false,
        withBlinds: false,
        pricePerMeter: 500,
    });

    // Living (96x96, 4p -> 11.5m) + Bedroom (66x84, 3p -> 8m) = 19.5m, 7 panels, 13.5 ft track
    assert.equal(est.curtainWindowCount, 2);
    assert.equal(est.mainPanels, 7);
    assert.equal(est.mainFabricMeters, 19.5);
    assert.equal(est.mainTrackFeet, 13.5);
    assert.equal(est.sheerFabricMeters, 0);
    assert.equal(est.blindCount, 0);
    assert.equal(est.blindSqft, 0);
    assert.equal(est.lines.length, 3);
    assert.equal(est.lines[0].amount, 9750); // 19.5 * 500
    assert.equal(est.lines[1].amount, 2565); // 13.5 * 190
    assert.equal(est.lines[2].amount, 1050); // 7 * 150
    assert.equal(est.totalAmount, 13365);
});

test("2BHK with sheer and blinds includes sheer meters, double track, double stitching, and blinds sqft", () => {
    const est = calculateInstantEstimate({
        bhk: "2bhk",
        withSheer: true,
        withBlinds: true,
        pricePerMeter: 650,
    });

    assert.equal(est.preset.id, "2bhk");
    assert.equal(est.curtainWindowCount, 3);
    assert.equal(est.mainPanels, 10);
    assert.equal(est.mainFabricMeters, 27.5); // 11.5 + 8 + 8
    assert.equal(est.sheerPanels, 10);
    assert.equal(est.sheerFabricMeters, 27.5);
    assert.equal(est.totalTrackFeet, 38); // 19 ft main + 19 ft sheer
    assert.equal(est.totalStitchingPanels, 20);
    assert.equal(est.blindCount, 2);
    assert.equal(est.blindSqft, 28); // 2 * 14 sqft
    assert.equal(est.lines.length, 5);
    assert.equal(est.totalAmount, Math.round(27.5 * 650) + Math.round(27.5 * 275) + 38 * 190 + 20 * 150 + 28 * 175);
});

test("3BHK scales cleanly and WhatsApp link encodes selections", () => {
    const est = calculateInstantEstimate({
        bhk: "3bhk",
        withSheer: true,
        withBlinds: false,
        pricePerMeter: 1000,
    });

    assert.equal(est.curtainWindowCount, BHK_PRESETS["3bhk"].curtainWindows.length);
    assert.equal(est.mainPanels, 14);
    assert.equal(est.mainFabricMeters, 38.5); // 14.5 + 8 + 8 + 8
    assert.equal(est.blindCount, 0);
    assert.equal(est.lines.some((l) => l.key === "blinds"), false);

    const waHref = buildInstantEstimateWhatsAppHref(est);
    assert.match(waHref, /^https:\/\/wa\.me\/917404618501\?text=/);
    const decoded = decodeURIComponent(waHref.split("?text=")[1]);
    assert.match(decoded, /3 BHK/);
    assert.match(decoded, /With Sheer/);
    assert.match(decoded, /Without Blinds/);
    assert.match(decoded, /1,000\/mtr/);
});
