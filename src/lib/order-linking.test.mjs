// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
    mapQuotationStatusToTrackingStage,
    matchesEstimateOwner,
    normalizeEstimateId,
    normalizePhoneKey,
} from "./order-linking.ts";

test("normalizes estimate IDs and 10-digit Indian phone numbers", () => {
    assert.equal(normalizeEstimateId(" est-2026-001 "), "EST-2026-001");
    assert.equal(normalizeEstimateId("#EST-2026-014"), "EST-2026-014");
    assert.equal(normalizePhoneKey("+91 98120-18501"), "9812018501");
    assert.equal(normalizePhoneKey("09812018501"), "9812018501");
    assert.equal(normalizePhoneKey("12345"), "");
});

test("matchesEstimateOwner verifies both name and phone (including altPhone/whatsapp)", () => {
    const lead = {
        name: "Rahul Sharma",
        phone: "+91 98120-18501",
        altPhone: "9876543210",
        whatsapp: "9999988888",
    };

    assert.equal(matchesEstimateOwner(lead, "Rahul Sharma", "9812018501"), true);
    assert.equal(matchesEstimateOwner(lead, "  rahul   sharma ", "+91 98765 43210"), true);
    assert.equal(matchesEstimateOwner(lead, "Rahul", "9999988888"), true);

    // Wrong phone or wrong name must fail
    assert.equal(matchesEstimateOwner(lead, "Rahul Sharma", "9111111111"), false);
    assert.equal(matchesEstimateOwner(lead, "Amit Verma", "9812018501"), false);
    assert.equal(matchesEstimateOwner(lead, "R", "9812018501"), false);
});

test("maps quotation statuses to customer tracking stages", () => {
    assert.equal(mapQuotationStatusToTrackingStage("DRAFT").stepIndex, 0);
    assert.equal(mapQuotationStatusToTrackingStage("SALE").stepIndex, 0);
    assert.equal(mapQuotationStatusToTrackingStage("IN_PROGRESS").stepIndex, 1);
    assert.equal(mapQuotationStatusToTrackingStage("COMPLETED").stepIndex, 2);
    assert.equal(mapQuotationStatusToTrackingStage("DELIVERED").stepIndex, 3);
    assert.equal(mapQuotationStatusToTrackingStage("CANCELLED").stage, "cancelled");
});
