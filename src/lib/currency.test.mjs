import { test } from "node:test";
import assert from "node:assert/strict";
import {
    convertInrToCurrency,
    formatMoney,
    getCurrencyInfo,
    normalizeCurrencyCode,
    normalizeQuotationRegion,
    roundCurrencyAmount,
} from "./currency.ts";

test("normalizes region and currency with safe defaults", () => {
    assert.equal(normalizeQuotationRegion(undefined), "INDIA");
    assert.equal(normalizeQuotationRegion("india"), "INDIA");
    assert.equal(normalizeQuotationRegion("worldwide"), "WORLDWIDE");

    assert.equal(normalizeCurrencyCode(null), "INR");
    assert.equal(normalizeCurrencyCode("usd"), "USD");
    assert.equal(normalizeCurrencyCode("UNKNOWN"), "INR");
    assert.equal(getCurrencyInfo("gbp").symbol, "£");
});

test("formats domestic and international currencies cleanly", () => {
    assert.equal(formatMoney(125000, "INR"), "₹1,25,000");
    assert.equal(formatMoney(1250.5, "USD"), "$1,250.5");
    assert.equal(formatMoney(1250.5, "USD", { minDecimals: 2, maxDecimals: 2 }), "$1,250.50");
    assert.equal(formatMoney(-45, "GBP"), "-£45");
    assert.equal(formatMoney(500, "AED"), "AED 500");
});

test("rounds currency totals and converts from INR properly", () => {
    assert.equal(roundCurrencyAmount(100.49, "INR"), 100);
    assert.equal(roundCurrencyAmount(100.494, "USD"), 100.49);
    assert.equal(roundCurrencyAmount(500.6, "JPY"), 501);
    assert.equal(convertInrToCurrency(850, 85, "USD"), 10);
    assert.equal(convertInrToCurrency(1000, 108, "GBP"), 9.26);
});
