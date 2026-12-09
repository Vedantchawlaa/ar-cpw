import test from "node:test";
import assert from "node:assert/strict";
import {
    PRESET_ROLES,
    CRM_MODULES,
    DEFAULT_APPROVAL_RULES,
    ORDER_STAGES,
    getPresetRolePermissions,
    resolveEffectivePermissions,
    hasPermission,
    getPermissionScope,
    canAccessScopedRecord,
    redactSensitiveFields,
    evaluateApprovalRequirement,
    canUserApproveRequest,
    summarizeModuleMatrixLevel,
} from "./rbac.ts";

test("all 12 preset roles and 26 CRM modules plus 12 order stages are defined", () => {
    assert.equal(PRESET_ROLES.length, 12);
    assert.equal(CRM_MODULES.length, 26);
    assert.equal(ORDER_STAGES.length, 12);
});

test("single user holding multiple roles receives union of permissions", () => {
    const seGrants = getPresetRolePermissions("SE");
    const dcGrants = getPresetRolePermissions("DC");
    const omGrants = getPresetRolePermissions("OM");

    const combined = resolveEffectivePermissions([
        { roleCode: "SE", grants: seGrants },
        { roleCode: "DC", grants: dcGrants },
    ]);

    assert.equal(getPermissionScope(combined, "leads.view"), "OWN");
    assert.equal(getPermissionScope(combined, "orders.cancel"), "NONE");

    const withOm = resolveEffectivePermissions([
        { roleCode: "SE", grants: seGrants },
        { roleCode: "OM", grants: omGrants },
    ]);
    // OM upgrades orders from OWN to ALL (F)
    assert.equal(getPermissionScope(withOm, "orders.view"), "ALL");
    assert.equal(getPermissionScope(withOm, "orders.edit"), "ALL");
    assert.equal(getPermissionScope(withOm, "stitching.create"), "ALL");
});

test("temporary role assignment respects startsAt and endsAt window", () => {
    const auGrants = getPresetRolePermissions("AU");
    const now = new Date("2026-12-08T12:00:00Z");

    const expired = resolveEffectivePermissions(
        [{ roleCode: "AU", grants: auGrants, endsAt: new Date("2026-12-01T00:00:00Z") }],
        "ACTIVE",
        now,
    );
    assert.equal(expired.roleCodes.length, 0);
    assert.equal(hasPermission(expired, "audit.view"), false);

    const active = resolveEffectivePermissions(
        [
            {
                roleCode: "AU",
                grants: auGrants,
                startsAt: new Date("2026-12-01T00:00:00Z"),
                endsAt: new Date("2026-12-20T00:00:00Z"),
            },
        ],
        "ACTIVE",
        now,
    );
    assert.equal(hasPermission(active, "audit.view"), true);
    assert.equal(hasPermission(active, "invoices.view"), true);
    assert.equal(hasPermission(active, "invoices.edit"), false);
});

test("audit log cannot be edited or deleted even by Super Admin", () => {
    const saGrants = getPresetRolePermissions("SA");
    const sa = resolveEffectivePermissions([{ roleCode: "SA", grants: saGrants }]);

    assert.equal(getPermissionScope(sa, "audit.view"), "ALL");
    assert.equal(getPermissionScope(sa, "audit.edit"), "NONE");
    assert.equal(getPermissionScope(sa, "audit.delete"), "NONE");
    assert.equal(summarizeModuleMatrixLevel(saGrants, "audit"), "V");
});

test("suspended or deactivated users have zero effective access", () => {
    const sa = resolveEffectivePermissions(
        [{ roleCode: "SA", grants: getPresetRolePermissions("SA") }],
        "SUSPENDED",
    );
    assert.equal(sa.roleCodes.length, 0);
    assert.equal(hasPermission(sa, "leads.view"), false);
});

test("OWN, TEAM, and ALL scopes enforce record boundaries accurately", () => {
    assert.equal(canAccessScopedRecord("ALL", "u1", ["u99"], []), true);
    assert.equal(canAccessScopedRecord("OWN", "u1", ["u1"], ["u2"]), true);
    assert.equal(canAccessScopedRecord("OWN", "u1", ["u2"], ["u2"]), false);
    assert.equal(canAccessScopedRecord("TEAM", "mgr1", ["rep2"], ["rep1", "rep2"]), true);
    assert.equal(canAccessScopedRecord("TEAM", "mgr1", ["rep9"], ["rep1", "rep2"]), false);
    assert.equal(canAccessScopedRecord("NONE", "u1", ["u1"], []), false);
});

test("sensitive cost, margin, and vendor rate fields are stripped based on role", () => {
    const sample = {
        id: "q1",
        name: "Living Linen",
        sellingPrice: 1200,
        purchaseCost: 650,
        landedCost: 710,
        margin: 40,
        profit: 490,
        vendorRate: 620,
    };

    const sm = resolveEffectivePermissions([{ roleCode: "SM", grants: getPresetRolePermissions("SM") }]);
    const pi = resolveEffectivePermissions([{ roleCode: "PI", grants: getPresetRolePermissions("PI") }]);
    const ac = resolveEffectivePermissions([{ roleCode: "AC", grants: getPresetRolePermissions("AC") }]);

    const smView = redactSensitiveFields(sample, sm);
    assert.equal(smView.sellingPrice, 1200);
    assert.equal("purchaseCost" in smView, false);
    assert.equal("margin" in smView, false);
    assert.equal("vendorRate" in smView, false);

    // PI sees purchaseCost & vendorRate, but NOT margin/profit
    const piView = redactSensitiveFields(sample, pi);
    assert.equal(piView.purchaseCost, 650);
    assert.equal(piView.vendorRate, 620);
    assert.equal("margin" in piView, false);
    assert.equal("profit" in piView, false);

    // AC sees all cost, margin & vendor rate fields
    const acView = redactSensitiveFields(sample, ac);
    assert.equal(acView.purchaseCost, 650);
    assert.equal(acView.margin, 40);
    assert.equal(acView.vendorRate, 620);
});

test("approval evaluation and self-approval blocking match specification", () => {
    const discountRule = DEFAULT_APPROVAL_RULES.find((r) => r.action === "discount_quote");
    const expenseRule = DEFAULT_APPROVAL_RULES.find((r) => r.action === "expense_approval");
    assert.ok(discountRule);
    assert.ok(expenseRule);

    assert.equal(
        evaluateApprovalRequirement({
            rule: discountRule,
            requesterRoles: ["SE"],
            value: 5,
            hasActiveAdminManager: true,
        }).needsApproval,
        false,
    );
    assert.equal(
        evaluateApprovalRequirement({
            rule: discountRule,
            requesterRoles: ["SE"],
            value: 10,
            hasActiveAdminManager: true,
        }).approverRoleCode,
        "SM",
    );
    assert.equal(
        evaluateApprovalRequirement({
            rule: discountRule,
            requesterRoles: ["SM"],
            value: 18,
            hasActiveAdminManager: true,
        }).approverRoleCode,
        "SA",
    );

    // If AD is unassigned, expense > 2000 escalates directly to SA
    const escalated = evaluateApprovalRequirement({
        rule: expenseRule,
        requesterRoles: ["OM"],
        value: 5000,
        hasActiveAdminManager: false,
    });
    assert.equal(escalated.needsApproval, true);
    assert.equal(escalated.approverRoleCode, "SA");

    // Non-SA cannot approve own request; SA can
    assert.equal(
        canUserApproveRequest({
            approverId: "sm1",
            requesterId: "sm1",
            approverRoles: ["SM"],
            requiredApproverRoleCode: "SM",
            hasActiveAdminManager: true,
        }).allowed,
        false,
    );
    assert.equal(
        canUserApproveRequest({
            approverId: "sa1",
            requesterId: "sa1",
            approverRoles: ["SA"],
            requiredApproverRoleCode: "SA",
            hasActiveAdminManager: true,
        }).allowed,
        true,
    );
});
