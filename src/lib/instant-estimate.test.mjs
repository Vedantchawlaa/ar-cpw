import { test } from "node:test";
import assert from "node:assert/strict";
import {
    BHK_PRESETS,
    buildInstantEstimateWhatsAppHref,
    calculateInstantEstimate,
    suggestCustomPanels,
} from "./instant-estimate.ts";

test("custom preset computes fabric, tracks, stitching, and custom blinds from user windows", () => {
    assert.equal(suggestCustomPanels(72), 4);   // floor(72/18) = 4
    assert.equal(suggestCustomPanels(96), 5);   // floor(96/18) = 5
    assert.equal(suggestCustomPanels(108), 6);  // floor(108/18) = 6
    assert.equal(suggestCustomPanels(144), 8);  // floor(144/18) = 8
    assert.equal(suggestCustomPanels(10), 1);   // clamped min 1

    const est = calculateInstantEstimate({
        bhk: "custom",
        withTracks: true,
        withSheer: true,
        withBlinds: true,
        pricePerMeter: 700,
        sheerPricePerMeter: 300,
        stitchingPerPanel: 350,
        customWindows: [
            { label: "Lounge", widthInches: 120, heightInches: 96, panels: 5 }, // (111/39)*5=14.23 -> 14.5m
            { label: "Study", widthInches: 48, heightInches: 84, panels: 2 },   // (99/39)*2=5.07 -> 5.5m
        ],
        blindZones: {
            kitchenCount: 1,
            kitchenSqft: 30,
            bathroomCount: 2,
            bathroomSqft: 14,
            stairsCount: 1,
            stairsSqft: 45,
        },
    });

    assert.equal(est.curtainWindowCount, 2);
    assert.equal(est.mainPanels, 7);
    assert.equal(est.mainFabricMeters, 20);
    assert.equal(est.sheerFabricMeters, 20);
    assert.equal(est.totalTrackFeet, 28); // (120+48)/12 * 2 layers = 28 ft
    assert.equal(est.totalStitchingPanels, 14);
    assert.equal(est.blindCount, 4);
    assert.equal(est.blindSqft, 30 + 28 + 45);
    assert.equal(
        est.totalAmount,
        20 * 700 + 20 * 300 + 28 * 200 + 14 * 350 + 30 * 550 + (28 + 45) * 250
    );

    const waHref = buildInstantEstimateWhatsAppHref(est);
    const decoded = decodeURIComponent(waHref.split("?text=")[1]);
    assert.match(decoded, /Custom \(2 curtain windows, 7 panels\)/);
});

test("1RK without tracks, without sheer, and without blinds counts only main fabric and stitching", () => {
    const est = calculateInstantEstimate({
        bhk: "1rk",
        withTracks: false,
        withSheer: false,
        withBlinds: false,
        pricePerMeter: 400,
    });

    // 1RK: Studio (108x120, 6p -> ((120+15)/39)*6 = 20.77 -> 21m, 3.5 mtr/panel)
    assert.equal(est.preset.shortLabel, "1 RK");
    assert.equal(est.curtainWindowCount, 1);
    assert.equal(est.mainPanels, 6);
    assert.equal(est.mainFabricMeters, 21);
    assert.equal(est.totalTrackFeet, 0);
    assert.equal(est.sheerFabricMeters, 0);
    assert.equal(est.blindCount, 0);
    assert.equal(est.lines.length, 2);
    assert.equal(est.lines.some((l) => l.key === "tracks"), false);
    assert.equal(est.totalAmount, 21 * 400 + 6 * 300);
});

test("1BHK with tracks, without sheer, and without blinds prices main fabric, track, and stitching", () => {
    const est = calculateInstantEstimate({
        bhk: "1bhk",
        withTracks: true,
        withSheer: false,
        withBlinds: false,
        pricePerMeter: 500,
    });

    // Living (144x120, 8p -> 28m) + Bedroom (72x120, 4p -> 14m) = 42m, 12 panels, 18 ft track
    assert.equal(est.curtainWindowCount, 2);
    assert.equal(est.mainPanels, 12);
    assert.equal(est.mainFabricMeters, 42);
    assert.equal(est.mainTrackFeet, 18);
    assert.equal(est.sheerFabricMeters, 0);
    assert.equal(est.blindCount, 0);
    assert.equal(est.blindSqft, 0);
    assert.equal(est.lines.length, 3);
    assert.equal(est.lines[0].amount, 21000); // 42 * 500
    assert.equal(est.lines[1].amount, 3600);  // 18 * 200
    assert.equal(est.lines[1].label, "Basic Curtain Tracks");
    assert.equal(est.lines[2].amount, 3600);  // 12 * 300
    assert.equal(est.lines[2].label, "Atelier Tailoring");
    assert.equal(est.totalAmount, 28200);
});

test("2BHK with tracks, sheer budget, and blinds includes custom sheer budget per mtr", () => {
    const est = calculateInstantEstimate({
        bhk: "2bhk",
        withTracks: true,
        withSheer: true,
        withBlinds: true,
        pricePerMeter: 650,
        sheerPricePerMeter: 320,
    });

    // Living (8p, 28m) + Master (6p, 21m) + Bed 2 (4p, 14m) = 18 panels, 63m, 27 ft base track (54 ft double)
    assert.equal(est.preset.id, "2bhk");
    assert.equal(est.curtainWindowCount, 3);
    assert.equal(est.mainPanels, 18);
    assert.equal(est.mainFabricMeters, 63);
    assert.equal(est.sheerPanels, 18);
    assert.equal(est.sheerFabricMeters, 63);
    assert.equal(est.sheerPricePerMeter, 320);
    assert.equal(est.totalTrackFeet, 54); // 27 ft main + 27 ft sheer
    assert.equal(est.totalStitchingPanels, 36);
    // 2BHK default blinds: 1 kitchen (30 sqft @ 550) + 2 bathrooms (2 * 13 = 26 sqft @ 250) + 0 stairs
    assert.equal(est.blindCount, 3);
    assert.equal(est.blindSqft, 56);
    assert.equal(est.lines.length, 6);
    assert.equal(
        est.totalAmount,
        63 * 650 + 63 * 320 + 54 * 200 + 36 * 300 + 30 * 550 + 26 * 250
    );
});

test("3BHK, 4BHK, and 5BHK presets scale cleanly and WhatsApp encodes all choices", () => {
    const est3 = calculateInstantEstimate({
        bhk: "3bhk",
        withTracks: true,
        withSheer: true,
        withBlinds: false,
        pricePerMeter: 1000,
        sheerPricePerMeter: 450,
    });
    assert.equal(est3.curtainWindowCount, BHK_PRESETS["3bhk"].curtainWindows.length);
    assert.equal(est3.mainPanels, 23); // 8 + 6 + 5 + 4
    assert.equal(est3.mainFabricMeters, 80.5); // 28 + 21 + 17.5 + 14 (3.5 m/panel)
    assert.equal(est3.blindCount, 0);

    const est4 = calculateInstantEstimate({
        bhk: "4bhk",
        withTracks: false,
        withSheer: true,
        withBlinds: true,
        pricePerMeter: 700,
    });
    assert.equal(est4.mainPanels, 29); // 8 + 6 + 6 + 5 + 4
    assert.equal(est4.totalTrackFeet, 0);
    assert.equal(est4.blindCount, 6); // 1 kitchen + 4 bathrooms + 1 stairs
    assert.equal(est4.blindSqft, 30 + 4 * 13 + 45);

    const est5 = calculateInstantEstimate({
        bhk: "5bhk",
        withTracks: true,
        withSheer: false,
        withBlinds: true,
        pricePerMeter: 650,
    });
    assert.equal(est5.mainPanels, 42); // 8 + 8 + 6 + 6 + 5 + 5 + 4
    assert.equal(est5.blindCount, 7); // 1 kitchen + 5 bathrooms + 1 stairs
    assert.equal(est5.blindSqft, 30 + 5 * 13 + 45);

    const waHref = buildInstantEstimateWhatsAppHref(est3);
    assert.match(waHref, /^https:\/\/wa\.me\/917404618501\?text=/);
    const decoded = decodeURIComponent(waHref.split("?text=")[1]);
    assert.match(decoded, /3 BHK/);
    assert.match(decoded, /With Basic Tracks/);
    assert.match(decoded, /With Sheer/);
    assert.match(decoded, /450\/mtr/);
    assert.match(decoded, /Without Blinds/);
    assert.match(decoded, /1,000\/mtr/);
});

test("track types price Basic, Heavy, Designer, and Motorised (650/ft + 7500 per track)", () => {
    const basic = calculateInstantEstimate({ bhk: "1bhk", withTracks: true, trackType: "basic", withSheer: false, withBlinds: false, pricePerMeter: 500 });
    const heavy = calculateInstantEstimate({ bhk: "1bhk", withTracks: true, trackType: "heavy", withSheer: false, withBlinds: false, pricePerMeter: 500 });
    const designer = calculateInstantEstimate({ bhk: "1bhk", withTracks: true, trackType: "designer", withSheer: false, withBlinds: false, pricePerMeter: 500 });
    const motorisedSingle = calculateInstantEstimate({ bhk: "1bhk", withTracks: true, trackType: "motorized", withSheer: false, withBlinds: false, pricePerMeter: 500 });
    const motorisedDouble = calculateInstantEstimate({ bhk: "1bhk", withTracks: true, trackType: "motorized", withSheer: true, withBlinds: false, pricePerMeter: 500 });

    assert.equal(basic.trackRatePerFoot, 200);
    assert.equal(heavy.trackRatePerFoot, 350);
    assert.equal(designer.trackRatePerFoot, 450);

    // 1BHK without sheer: 2 tracks * 7500 = 15000 motor cost + 18 * 650 track cost
    assert.equal(motorisedSingle.trackRatePerFoot, 650);
    assert.equal(motorisedSingle.motorCount, 2);
    assert.equal(motorisedSingle.lines[1].label, "Motorised Curtain Tracks");
    assert.equal(motorisedSingle.lines[1].amount, Math.round(18 * 650));
    assert.equal(motorisedSingle.lines[2].label, "Track Motors");
    assert.equal(motorisedSingle.lines[2].amount, 2 * 7500);

    // 1BHK with sheer (double tracks): 4 tracks * 7500 = 30000 motor cost
    assert.equal(motorisedDouble.motorCount, 4);
    assert.equal(motorisedDouble.lines[3].label, "Track Motors");
    assert.equal(motorisedDouble.lines[3].amount, 4 * 7500);
});
