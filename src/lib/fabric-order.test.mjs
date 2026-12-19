import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOrderLines, curtainOrderMeters, groupOrderLines, orderListText, parseRemarks, roundUpToHalfMetre } from "./fabric-order.ts";

test("reads shades from remarks the way the shop writes them", () => {
    assert.deepEqual(parseRemarks("04,155"), { main: { shade: "04" }, sheer: { shade: "155" } });
    assert.deepEqual(parseRemarks("49, 164"), { main: { shade: "49" }, sheer: { shade: "164" } });
    assert.deepEqual(parseRemarks("24"), { main: { shade: "24" }, sheer: undefined });
    assert.deepEqual(parseRemarks("1500-12"), { main: { shade: "1500-12" }, sheer: undefined });
    assert.deepEqual(parseRemarks("10 - 2"), { main: { shade: "10-2" }, sheer: undefined });
    assert.deepEqual(parseRemarks("Moosha-29"), { main: { name: "Moosha", shade: "29" }, sheer: undefined });
    assert.deepEqual(parseRemarks("leona - 20, organza - 160"), {
        main: { name: "leona", shade: "20" },
        sheer: { name: "organza", shade: "160" },
    });
    assert.deepEqual(parseRemarks("Ring Curtains"), { note: "Ring Curtains" });
    assert.deepEqual(parseRemarks(""), {});
});

test("curtain metres = (ready panel + 10) / 39 * panels, ready panel = height - 2", () => {
    // height 100 -> ready 98 -> (98 + 10) / 39 * 2
    assert.equal(curtainOrderMeters(100, 2).toFixed(4), ((108 / 39) * 2).toFixed(4));
    assert.equal(curtainOrderMeters(0, 2), 0);
    assert.equal(roundUpToHalfMetre(5.54), 6);
    assert.equal(roundUpToHalfMetre(5.5), 5.5);
    assert.equal(roundUpToHalfMetre(5.01), 5.5);
});

const data = {
    floors: [
        {
            name: "Ground",
            rooms: [
                {
                    name: "Living",
                    items: [
                        { id: "w1", name: "W1", type: "Curtain", height: "100", quantity: "2", fabricProduct: "p-paris", remarks: "04,155", sheerRequired: true, sheerFabricProduct: "p-eden", sheerQuantity: "4" },
                        { id: "w2", name: "W2", type: "Curtain", height: "120", quantity: "2", fabricProduct: "p-paris", remarks: "04" },
                        { id: "w3", name: "W3", type: "Curtain", height: "90", quantity: "1", fabricProduct: "p-paris", remarks: "07,136" },
                        { id: "w4", name: "W4", type: "Curtain", height: "90", quantity: "2", remarks: "Mosha-40" },
                        { id: "w5", name: "W5", type: "Blind", width: "40", height: "60" },
                        { id: "w6", name: "W6", type: "Curtain", height: "90", quantity: "2", fabricProduct: "p-paris", optional: true },
                    ],
                },
            ],
        },
    ],
};
const names = { "p-paris": "Paris", "p-eden": "Eden Sheer" };

test("builds lines per window and layer, skipping blinds and left-out optional windows", () => {
    const lines = buildOrderLines(data, names);
    assert.deepEqual(
        lines.map((l) => `${l.window} ${l.layer} ${l.fabric} ${l.shade}`),
        ["W1 Main Paris 04", "W1 Sheer Eden Sheer 155", "W2 Main Paris 04", "W3 Main Paris 07", "W4 Main Mosha 40"],
    );
    assert.match(lines[3].warning, /sheer shade \(136\)/);
});

test("totals each fabric + shade separately, and only ticked lines", () => {
    const lines = buildOrderLines(data, names);
    const groups = groupOrderLines(lines);
    const paris04 = groups.find((g) => g.fabric === "Paris" && g.shade === "04");
    assert.equal(paris04.lines.length, 2);
    assert.equal(paris04.meters.toFixed(4), ((108 / 39) * 2 + (128 / 39) * 2).toFixed(4));
    assert.equal(paris04.orderMeters, 12.5);
    assert.ok(groups.some((g) => g.fabric === "Paris" && g.shade === "07"));

    const onlyW2 = groupOrderLines(lines, new Set(["w2-main"]));
    assert.equal(onlyW2.length, 1);
    assert.equal(onlyW2[0].orderMeters, 7);
});

test("the copy-ready list reads like the shop's order", () => {
    const text = orderListText(groupOrderLines(buildOrderLines(data, names)), "Sharma");
    assert.equal(text.split("\n")[0], "Fabric to order: Sharma");
    assert.ok(text.includes("Paris 04 - 12.5 mtr"));
    assert.ok(text.includes("Eden Sheer 155 - "));
});

test("an override typed in Sizes to Share wins over the selected product", () => {
    const withOverride = { ...data, sharedSizes: { itemSpecs: { "w2-main-curtain": { customFabric: "Paris Royal" } } } };
    const w2 = buildOrderLines(withOverride, names).find((l) => l.id === "w2-main");
    assert.equal(w2.fabric, "Paris Royal");
});

test("a fabric name in the remark is not repeated when the selected fabric already has it", () => {
    const d = { floors: [{ name: "F", rooms: [{ name: "R", items: [
        { id: "a", name: "A", type: "Curtain", height: "100", quantity: "2", fabricProduct: "p-leona", remarks: "leona - 20, organza - 160", sheerRequired: true, sheerFabricProduct: "p-org" },
        { id: "b", name: "B", type: "Curtain", height: "100", quantity: "2", fabricProduct: "p-paris", remarks: "Moosha-29" },
    ] }] }] };
    const lines = buildOrderLines(d, { "p-leona": "LEONA (Volume 11)", "p-org": "ORGANZA KHADI (Sheer World)", "p-paris": "Paris" });
    assert.deepEqual(lines.map((l) => l.shade), ["20", "160", "Moosha 29"]);
});
