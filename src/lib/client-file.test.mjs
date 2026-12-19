// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildJobSummary, bracketsFor, trackTotalsByProduct, calculateFabricBlindMeters, calculateBlindSqft } from "./client-file.ts";

const data = {
    floors: [{
        name: "Ground", rooms: [{
            name: "Living", items: [
                {
                    id: "w1", name: "Window 1", type: "Curtain", width: "100", height: "96", quantity: "2",
                    trackRequired: true, trackSize: "110", trackProduct: "t1", fabricProduct: "f1", mountType: "Ceiling",
                    curtainType: "Ripple Fold", sheerRequired: true, sheerQuantity: "2", sheerTrackSize: "108", sheerFabricProduct: "f2",
                    tiesRequired: true, remarks: "AC above",
                },
                { id: "w2", name: "Window 2", type: "Curtain", width: "60", height: "84", curtainType: "Pinch Pleat", trackProduct: "t1" },
                { id: "w3", name: "Window 3", type: "Curtain", width: "50", height: "80", trackRequired: false },
                { id: "b1", name: "Kitchen blind", type: "Blind", width: "36", height: "48", blindProduct: "bp" },
            ],
        }],
    }],
    sharedSizes: {
        itemSpecs: {
            "w1-main": { finials: 2, endcaps: 0, motors: 0 },
            "w1-sheer": { finials: 0, endcaps: "2", motors: 1 },
            "w1-main-curtain": { customFabric: "Velvet Blue" },
            b1: { customVendor: "BlindCo", shadeDetails: "Grey 04" },
        },
        vendors: { tracks: "TrackHouse", blinds: "", curtains: "" },
    },
};

test("tracks: final cut size after finials, endcaps and motors", () => {
    const s = buildJobSummary(data);
    assert.equal(s.tracks.length, 3); // w1 main + sheer, w2 main; w3 has no track
    const [main, sheer, w2] = s.tracks;
    assert.equal(main.finalSize, 104); // 110 - 2 finials x 3
    assert.equal(sheer.finalSize, 104); // 108 - 2 endcaps x 0.5 - 1 motor x 3
    assert.equal(sheer.productId, "t1"); // sheer falls back to the main track product
    assert.equal(w2.size, 60); // no track size: uses the width
    assert.equal(w2.mount, "Ceiling"); // nothing saved: default is ceiling
});

test("cut pieces use the same labels as the Sizes to Share tab", () => {
    const s = buildJobSummary(data);
    assert.deepEqual(s.cutPieces[0], { label: "Living > Window 1 Main", length: 104, productId: "t1" });
    assert.equal(s.cutPieces[1].label, "Living > Window 1 Sheer");
});

test("curtains, blinds and window rows", () => {
    const s = buildJobSummary(data);
    assert.equal(s.curtains.length, 4); // w1 main + sheer, w2, w3
    assert.equal(s.curtains[0].finalHeight, 94); // 96" - 2"
    assert.equal(s.curtains[0].customFabric, "Velvet Blue");
    assert.deepEqual(s.blinds.map((b) => [b.vendor, b.shade]), [["BlindCo", "Grey 04"]]);
    assert.equal(s.windows.length, 4);
    assert.equal(s.windows[0].track, '110"');
    assert.match(s.windows[0].sheer, /2 panel\(s\), track 108"/);
    assert.equal(s.windows[2].track, "No");
    assert.equal(s.vendors.tracks, "TrackHouse");
});

test("accessories", () => {
    const a = buildJobSummary(data).accessories;
    assert.equal(a.rippleCurtains, 4); // w1 2 + 2 sheer
    assert.equal(a.pinchCurtains, 2); // w2 + w3 (no style saved: default is pinch pleat)
    assert.equal(a.rings, 4 * 11 + 2 * 7);
    assert.equal(a.ceilingBrackets, bracketsFor(110) + bracketsFor(108) + bracketsFor(60));
    assert.equal(a.wallBrackets, 0);
    assert.equal(a.finials, 2);
    assert.equal(a.endcaps, 2);
    assert.equal(a.motors, 1);
    assert.equal(a.ties, 2);
    assert.equal(a.umbrellaHooks, 4);
    assert.equal(a.blinds, 1);
});

test("brackets and totals", () => {
    assert.equal(bracketsFor(30), 2);
    assert.equal(bracketsFor(110), 5);
    const totals = trackTotalsByProduct(buildJobSummary(data).tracks, { t1: "Rail X" });
    assert.deepEqual(totals, [{ name: "Rail X", count: 3, totalInches: 104 + 104 + 60 }]);
});

test("empty measurement", () => {
    const s = buildJobSummary(undefined);
    assert.equal(s.tracks.length, 0);
    assert.equal(s.accessories.rings, 0);
});

test("each curtain knows the cut size of its track", () => {
    const s = buildJobSummary(data);
    const by = Object.fromEntries(s.curtains.map((c) => [`${c.window} ${c.layer}`, c]));
    assert.equal(by["Window 1 Main"].trackSize, 104);
    assert.equal(by["Window 1 Sheer"].trackSize, 104);
    assert.equal(by["Window 2 Main"].trackSize, 60);
    assert.equal(by["Window 3 Main"].trackSize, null); // no track
    assert.equal(by["Window 1 Main"].mount, "Ceiling");
    assert.equal(by["Window 1 Main"].itemId, "w1");
});

test("a curtain with no style or mount saved is pinch pleat on the ceiling; saved values win", () => {
    const s = buildJobSummary({ floors: [{ name: "G", rooms: [{ name: "R", items: [
        { id: "a", name: "A", type: "Curtain", width: "50", height: "90" },
        { id: "b", name: "B", type: "Curtain", width: "50", height: "90", curtainType: "Ripple Fold", mountType: "Wall" },
    ] }] }] });
    assert.deepEqual(s.windows.map((w) => [w.curtainType, w.mount]), [["Pinch Pleat", "Ceiling"], ["Ripple Fold", "Wall"]]);
});

test("optional items show status in windows and count toward job only when included", () => {
    const s = buildJobSummary({
        floors: [{
            name: "First",
            rooms: [{
                name: "Study",
                items: [
                    { id: "opt-exc", name: "Opt Excluded", type: "Curtain", width: "60", height: "90", optional: true, optionalIncluded: false },
                    { id: "opt-inc", name: "Opt Included", type: "Curtain", width: "70", height: "90", optional: true, optionalIncluded: true },
                    { id: "opt-blind", name: "Opt Blind", type: "Blind", width: "40", height: "50", optional: true },
                ],
            }],
        }],
    });

    assert.equal(s.windows.length, 3);
    assert.deepEqual(
        s.windows.map((w) => [w.window, w.optional, w.optionalIncluded]),
        [
            ["Opt Excluded", true, false],
            ["Opt Included", true, true],
            ["Opt Blind", true, false],
        ]
    );
    // Only the included optional item enters tracks/curtains/blinds
    assert.equal(s.tracks.length, 1);
    assert.equal(s.tracks[0].window, "Opt Included");
    assert.equal(s.curtains.length, 1);
    assert.equal(s.blinds.length, 0);
});

test("fabric blind calculates ((Height + 20) / 39) * ceil(Width / 44) and counts roman channel + optional backing", () => {
    assert.equal(calculateFabricBlindMeters(36, 58), 2); // ceil(36/44)=1; (58+20)/39 = 2
    assert.equal(calculateFabricBlindMeters(44, 58), 2); // ceil(44/44)=1; (58+20)/39 = 2
    assert.equal(calculateFabricBlindMeters(75, 79), 5); // ceil(75/44)=2; ((79+20)/39)*2 = 5.0769 -> 5
    assert.equal(calculateFabricBlindMeters(88, 58), 4); // ceil(88/44)=2; 2 * 2 = 4
    assert.equal(calculateFabricBlindMeters(89, 58), 6); // ceil(89/44)=3; 2 * 3 = 6
    assert.equal(calculateFabricBlindMeters(0, 60), 0);

    assert.equal(calculateBlindSqft(75, 79), 42); // ceil((75*79)/144) = 42
    assert.equal(calculateBlindSqft(20, 30), 11); // min 11 sqft per blind
    assert.equal(calculateBlindSqft(36, 58, 2), 30); // ceil((36*58)/144)=15 * 2 blinds = 30
    assert.equal(calculateBlindSqft(0, 60), 0);

    const s = buildJobSummary({
        floors: [{
            name: "Ground",
            rooms: [{
                name: "Dining",
                items: [{
                    id: "fb1",
                    name: "Bay Window",
                    type: "Fabric Blind",
                    width: "75",
                    height: "79",
                    quantity: "1",
                    fabricProduct: "fab1",
                    trackRequired: true,
                    trackProduct: "roman-ch",
                    trackSize: "75",
                    backingRequired: true,
                    backingProduct: "plain-lining",
                }],
            }],
        }],
    });

    assert.equal(s.windows.length, 1);
    assert.equal(s.windows[0].curtainType, "Roman Channel");
    assert.equal(s.windows[0].track, '75"');
    assert.equal(s.windows[0].fabricRequired, "5.00");
    assert.equal(s.windows[0].sqft, "42.00");
    assert.equal(s.windows[0].backingRequired, true);
    assert.equal(s.windows[0].backingFabricRequired, "5.00");
    assert.equal(s.tracks.length, 1);
    assert.equal(s.tracks[0].productId, "roman-ch");
    assert.equal(s.tracks[0].finalSize, 75);
    assert.equal(s.blinds.length, 1);
    assert.equal(s.blinds[0].sqft, "42.00");
    assert.match(s.blinds[0].shade, /Roman Channel/);
    assert.match(s.blinds[0].shade, /42\.00 sqft/);
    assert.match(s.blinds[0].shade, /Backing 5\.00m/);
});

test("eyelet curtains are counted on their own and add no rings or hooks", () => {
    const job = buildJobSummary({
        floors: [{ name: "G", rooms: [{ name: "Bed", items: [
            { id: "e1", name: "E1", type: "Curtain", width: "60", height: "90", quantity: "2", curtainType: "Eyelet", sheerRequired: true, sheerQuantity: "2" },
            { id: "p1", name: "P1", type: "Curtain", width: "60", height: "90", quantity: "2", curtainType: "Pinch Pleat" },
        ] }] }],
    });
    const a = job.accessories;
    assert.equal(a.eyeletCurtains, 4);
    assert.equal(a.pinchCurtains, 2);
    assert.equal(a.rippleCurtains, 0);
    assert.equal(a.rings, 14);
    assert.equal(job.windows[0].curtainType, "Eyelet");
});
