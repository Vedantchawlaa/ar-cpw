// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dueMonthsInYear, dueStatus, isDueInMonth, summarise, summariseAll } from "./investments.ts";

const sip = {
    recurring: true,
    intervalMonths: 1,
    startDate: new Date(2026, 3, 1).toISOString(), // April 2026
    endDate: null,
    dueDay: 10,
    entries: [],
};

test("monthly SIP is due every month from its start", () => {
    assert.equal(isDueInMonth(sip, 2026, 2), false);
    assert.equal(isDueInMonth(sip, 2026, 3), true);
    assert.deepEqual(dueMonthsInYear(sip, 2026), [3, 4, 5, 6, 7, 8, 9, 10, 11]);
    assert.equal(dueMonthsInYear(sip, 2027).length, 12);
});

test("quarterly and yearly plans skip the months in between, and stop at the end date", () => {
    const quarterly = { ...sip, intervalMonths: 3, endDate: new Date(2027, 0, 1).toISOString() };
    assert.deepEqual(dueMonthsInYear(quarterly, 2026), [3, 6, 9]);
    assert.deepEqual(dueMonthsInYear(quarterly, 2027), [0]);
    const yearly = { ...sip, intervalMonths: 12 };
    assert.deepEqual(dueMonthsInYear(yearly, 2027), [3]);
});

test("one-time investments are never due", () => {
    assert.equal(isDueInMonth({ ...sip, recurring: false }, 2026, 5), false);
});

test("due status: paid, overdue after the due day, upcoming next month", () => {
    const today = new Date(2026, 11, 12);
    const paid = { ...sip, entries: [{ kind: "PAYMENT", periodYear: 2026, periodMonth: 10, amount: 5000 }] };
    assert.equal(dueStatus(paid, 2026, 10, today), "paid");
    assert.equal(dueStatus(paid, 2026, 9, today), "overdue");
    assert.equal(dueStatus(paid, 2026, 11, today), "overdue"); // due on the 10th
    assert.equal(dueStatus({ ...paid, dueDay: 15 }, 2026, 11, today), "due");
    assert.equal(dueStatus(paid, 2027, 0, today), "upcoming");
});

test("summary adds instalments and purchases, and gain uses current value", () => {
    const jewels = {
        currentValue: 260000,
        entries: [
            { kind: "BUY", amount: 120000 },
            { kind: "BUY", amount: 80000 },
            { kind: "SELL", amount: 40000 },
        ],
    };
    const s = summarise(jewels);
    assert.equal(s.invested, 200000);
    assert.equal(s.netInvested, 160000);
    assert.equal(s.gain, 100000);

    const fd = { currentValue: null, entries: [{ kind: "BUY", amount: 100000 }, { kind: "INCOME", amount: 7000 }] };
    assert.equal(summarise(fd).gain, null);
    const total = summariseAll([jewels, fd]);
    assert.equal(total.value, 360000); // FD counted at what was put in
    assert.equal(total.income, 7000);
});

test("tenure: 120 months from Dec 2026 ends Nov 2036, and counts instalments", async () => {
    const { endFromTenure, tenureMonths, instalmentProgress } = await import("./investments.ts");
    const start = new Date(2026, 11, 1).toISOString();
    const end = endFromTenure(start, 120);
    assert.equal(new Date(end).getFullYear(), 2036);
    assert.equal(new Date(end).getMonth(), 10);
    assert.equal(tenureMonths(start, end), 120);
    const plan = { recurring: true, intervalMonths: 1, startDate: start, endDate: end };
    assert.deepEqual(instalmentProgress(plan, 2027, 1), { number: 3, total: 120 });
    assert.deepEqual(instalmentProgress(plan, 2036, 11), { number: null, total: 120 });
});

test("live jewellery worth: grams from entries, purity and Indian duty", async () => {
    const { inrPerPureGram, liveWorth, gramsHeld, summarise } = await import("./investments.ts");
    // $3110.35/oz at ₹90 = ₹9000/g before duty; x1.06 x1.03
    const pure = inrPerPureGram(3110.34768, 90);
    assert.ok(Math.abs(pure - 9000 * 1.06 * 1.03) < 0.01);
    const rates = { gold: 10000, silver: 100, usdInr: 90, updatedAt: "" };
    const chain = {
        metal: "GOLD", purity: 0.916, weightGrams: null, closed: false, currentValue: 150000,
        entries: [
            { kind: "BUY", amount: 120000, quantity: 20, unit: "grams" },
            { kind: "BUY", amount: 60000, quantity: 10, unit: "g" },
            { kind: "SELL", amount: 50000, quantity: 5, unit: "gm" },
        ],
    };
    assert.equal(gramsHeld(chain), 25);
    assert.equal(liveWorth(chain, rates), 25 * 0.916 * 10000);
    assert.equal(Math.round(summarise(chain, liveWorth(chain, rates)).currentValue), 229000); // live beats the typed value
    const brick = { metal: "SILVER", purity: 0.999, weightGrams: 500, closed: false, entries: [] };
    assert.equal(liveWorth(brick, rates), 49950);
    assert.equal(liveWorth({ ...brick, weightGrams: null }, rates), null); // no weight known
    assert.equal(liveWorth(brick, null), null); // prices unavailable
});
