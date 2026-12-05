// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarYear, financialYear, periodDateFilter, periodDays, periodLabel, readPeriod, shiftWindow, windowEndingToday } from "./transaction-period.ts";

const today = "2026-11-30";

test("day and week spans end today", () => {
    assert.deepEqual(windowEndingToday({ n: 1, unit: "d" }, today), { from: "2026-11-30", to: "2026-11-30", span: "1d" });
    assert.deepEqual(windowEndingToday({ n: 7, unit: "d" }, today), { from: "2026-11-24", to: "2026-11-30", span: "7d" });
    assert.deepEqual(windowEndingToday({ n: 2, unit: "w" }, today), { from: "2026-11-17", to: "2026-11-30", span: "2w" });
});

test("month spans are whole calendar months ending this month", () => {
    assert.deepEqual(windowEndingToday({ n: 3, unit: "m" }, today), { from: "2026-09-01", to: "2026-11-30", span: "3m" });
    assert.deepEqual(windowEndingToday({ n: 6, unit: "m" }, "2026-02-10"), { from: "2025-09-01", to: "2026-02-28", span: "6m" });
});

test("financial and calendar year", () => {
    assert.deepEqual(financialYear(today), { from: "2026-04-01", to: "2027-03-31", span: "12m" });
    assert.deepEqual(financialYear("2026-02-01"), { from: "2025-04-01", to: "2026-03-31", span: "12m" });
    assert.deepEqual(calendarYear(today), { from: "2026-01-01", to: "2026-12-31", span: "12m" });
});

test("arrows step by the window length", () => {
    assert.deepEqual(shiftWindow({ from: "2026-11-24", to: "2026-11-30", span: "7d" }, -1), { from: "2026-11-17", to: "2026-11-23", span: "7d" });
    assert.deepEqual(shiftWindow({ from: "2026-09-01", to: "2026-11-30", span: "3m" }, -1), { from: "2026-06-01", to: "2026-08-31", span: "3m" });
    assert.deepEqual(shiftWindow({ from: "2026-09-01", to: "2026-11-30", span: "3m" }, 1), { from: "2026-12-01", to: "2027-02-28", span: "3m" });
    assert.deepEqual(shiftWindow(financialYear(today), -1), { from: "2025-04-01", to: "2026-03-31", span: "12m" });
    // hand-picked range of 10 days moves by 10 days
    assert.deepEqual(shiftWindow({ from: "2026-11-01", to: "2026-11-10", span: null }, 1), { from: "2026-11-11", to: "2026-11-20", span: null });
});

test("reads the URL, old links included", () => {
    assert.deepEqual(readPeriod({}, today), { kind: "month", month: 10, year: 2026, from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(readPeriod({ range: "month", month: "1", year: "2028" }, today), { kind: "month", month: 1, year: 2028, from: "2028-02-01", to: "2028-02-29" });
    assert.deepEqual(readPeriod({ range: "all" }, today), { kind: "all" });
    assert.deepEqual(readPeriod({ range: "custom", from: "2026-11-01", to: "2026-11-15", span: "15d" }, today), { kind: "window", from: "2026-11-01", to: "2026-11-15", span: "15d" });
    assert.deepEqual(readPeriod({ range: "custom", from: "2026-11-15", to: "2026-11-01" }, today), { kind: "window", from: "2026-11-01", to: "2026-11-15", span: null });
    assert.deepEqual(readPeriod({ range: "custom", from: "2026-11-20" }, today), { kind: "window", from: "2026-11-20", to: today, span: null });
    assert.deepEqual(readPeriod({ range: "7d" }, today), { kind: "window", from: "2026-11-24", to: today, span: "7d" });
    // junk falls back to this month
    assert.equal(readPeriod({ range: "custom", from: "2026-02-30" }, today).kind, "month");
});

test("labels", () => {
    assert.equal(periodLabel(readPeriod({}, today)), "November 2026");
    assert.equal(periodLabel({ kind: "window", from: "2026-09-01", to: "2026-11-30", span: "3m" }), "Sep - Nov 2026");
    assert.equal(periodLabel({ kind: "window", from: "2026-04-01", to: "2027-03-31", span: "12m" }), "FY 2026-27");
    assert.equal(periodLabel({ kind: "window", from: "2026-01-01", to: "2026-12-31", span: "12m" }), "2026");
    assert.equal(periodLabel({ kind: "window", from: "2026-11-24", to: "2026-11-30", span: "7d" }), "24 Nov - 30 Nov 2026");
    assert.equal(periodLabel({ kind: "window", from: "2025-12-20", to: "2026-01-05", span: null }), "20 Dec 2025 - 5 Jan 2026");
    assert.equal(periodLabel({ kind: "window", from: today, to: today, span: "1d" }, today), "Today, 30 Nov 2026");
    assert.equal(periodLabel({ kind: "all" }), "All Time");
});

test("date filter covers whole days and period length", () => {
    const f = periodDateFilter({ kind: "window", from: "2026-11-01", to: "2026-11-15", span: null });
    assert.equal(f.gte.getDate(), 1);
    assert.equal(f.lte.getDate(), 15);
    assert.equal(f.lte.getHours(), 23);
    assert.deepEqual(periodDateFilter({ kind: "all" }), {});
    assert.equal(periodDays({ kind: "window", from: "2026-11-01", to: "2026-11-15", span: null }), 15);
});

test("fund bucket windows end with the selected month", async () => {
    const { bucketWindow, monthsInWindow, normalizeBucketPeriod, bucketPeriodLabel, parseSinceDate } = await import("./transaction-period.ts");
    // current month (today 30 Nov): day periods end today, month periods are whole months
    assert.deepEqual(bucketWindow("1m", 2026, 10, today), { from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(bucketWindow("30d", 2026, 10, today), { from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(bucketWindow("90d", 2026, 10, today), { from: "2026-09-02", to: "2026-11-30" });
    assert.deepEqual(bucketWindow("3m", 2026, 10, today), { from: "2026-09-01", to: "2026-11-30" });
    // mid-month: day periods stop at today
    assert.deepEqual(bucketWindow("30d", 2026, 10, "2026-11-10"), { from: "2026-10-12", to: "2026-11-10" });
    assert.deepEqual(bucketWindow("1m", 2026, 10, "2026-11-10"), { from: "2026-11-01", to: "2026-11-30" });
    // starting date to today
    assert.equal(parseSinceDate("since:2026-10-15"), "2026-10-15");
    assert.equal(parseSinceDate("since:2026-02-30"), null);
    assert.equal(normalizeBucketPeriod("since:2026-10-15"), "since:2026-10-15");
    assert.equal(normalizeBucketPeriod("since:bad-date"), "1m");
    assert.deepEqual(bucketWindow("since:2026-10-15", 2026, 10, "2026-11-10"), { from: "2026-10-15", to: "2026-11-10" });
    assert.deepEqual(bucketWindow("since:2026-09-20", 2026, 9, today), { from: "2026-09-20", to: "2026-10-31" });
    assert.equal(bucketPeriodLabel("since:2026-10-15"), "From 15 Oct 2026");
    // a past month: periods end on its last day
    assert.deepEqual(bucketWindow("90d", 2026, 7, today), { from: "2026-06-03", to: "2026-08-31" });
    assert.deepEqual(monthsInWindow("2026-11-15", "2027-01-31"), [{ month: 10, year: 2026 }, { month: 11, year: 2026 }, { month: 0, year: 2027 }]);
    assert.equal(normalizeBucketPeriod("junk"), "1m");
    assert.equal(normalizeBucketPeriod("2w"), "1m");
    assert.equal(normalizeBucketPeriod("90d"), "90d");
    assert.equal(bucketPeriodLabel("1m"), "This month");
    assert.equal(bucketPeriodLabel("90d"), "Last 90 days");
    assert.equal(bucketPeriodLabel("6m"), "Last 6 months");
});
