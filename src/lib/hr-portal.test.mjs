// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateMonthlySalary } from "./staff-attendance.ts";
import {
    checklistProgress,
    DEFAULT_ONBOARDING_CHECKLIST,
    DEFAULT_TERMINATION_CHECKLIST,
    estimateFinalSettlement,
    formatEmployeeCode,
    isStaffActiveForStatus,
    nextEmployeeCode,
} from "./hr-portal.ts";

test("employee code generation finds the next sequential EMP code", () => {
    assert.equal(formatEmployeeCode(1), "EMP-001");
    assert.equal(nextEmployeeCode([]), "EMP-001");
    assert.equal(nextEmployeeCode(["EMP-001", "EMP-004", null, "CUSTOM-9"]), "EMP-005");
    assert.equal(nextEmployeeCode(["emp-012"]), "EMP-013");
});

test("active status mapping treats ACTIVE and NOTICE_PERIOD as active on daily board", () => {
    assert.equal(isStaffActiveForStatus("ONBOARDING"), false);
    assert.equal(isStaffActiveForStatus("ACTIVE"), true);
    assert.equal(isStaffActiveForStatus("NOTICE_PERIOD"), true);
    assert.equal(isStaffActiveForStatus("TERMINATED"), false);
});

test("checklist progress computes counts and percentage", () => {
    assert.deepEqual(checklistProgress([]), { total: 0, completed: 0, pending: 0, percent: 0 });
    assert.deepEqual(
        checklistProgress([{ completed: true }, { completed: false }, { completed: true }]),
        { total: 3, completed: 2, pending: 1, percent: 67 }
    );
    assert.ok(DEFAULT_ONBOARDING_CHECKLIST.length >= 5);
    assert.ok(DEFAULT_TERMINATION_CHECKLIST.length >= 5);
});

test("estimateFinalSettlement calculates pro-rata pay, prior payments, severance, and deductions", () => {
    // 30-day month (Sep 2026), ₹30,000/month => ₹1,000/day.
    // Joined before Sep, last working day Sep 15 => 15 payable days = ₹15,000.
    // 1 leave on Sep 5 => -₹1,000 => earned ₹14,000.
    // Already paid ₹5,000 advance, +₹2,000 notice pay, -₹500 asset deduction => ₹10,500 due.
    const summary = calculateMonthlySalary(
        30000,
        2026,
        9,
        [
            { date: "2026-09-05", status: "LEAVE" },
            { date: "2026-09-20", status: "LEAVE" }, // after lastWorkingDay -> ignored
        ],
        {
            joinedAt: "2026-01-10",
            terminatedAt: "2026-09-15",
            countTo: "2026-09-15",
        }
    );
    const estimate = estimateFinalSettlement({
        summary,
        payments: [{ type: "PAYMENT", amount: 5000 }],
        severanceOrNoticePay: 2000,
        otherDeductions: 500,
    });

    assert.equal(estimate.payableDays, 15);
    assert.equal(estimate.proRataBaseSalary, 15000);
    assert.equal(estimate.attendanceDeduction, 1000);
    assert.equal(estimate.earnedNetSalary, 14000);
    assert.equal(estimate.paymentsAlreadyPaid, 5000);
    assert.equal(estimate.salaryBalanceDue, 9000);
    assert.equal(estimate.finalSettlementTotal, 10500);
});
