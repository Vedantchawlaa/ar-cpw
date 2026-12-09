// Pure CPW CRM Roles, Permission Matrix, Field Redaction, Approval Rules & Order Stage Engine.
// Zero relative imports so Node `--experimental-strip-types` runs unit tests directly.

export type RoleCode =
    | "SA"
    | "AD"
    | "OM"
    | "SM"
    | "SE"
    | "AC"
    | "PI"
    | "PM"
    | "DC"
    | "MK"
    | "EX"
    | "AU";

export type MatrixLevel = "F" | "E" | "V" | "O" | "-";
export type PermissionAction = "view" | "create" | "edit" | "delete" | "approve" | "export";
export type PermissionScope = "NONE" | "OWN" | "TEAM" | "ALL";
export type UserStatus = "INVITED" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
export type WorkerType = "TAILOR" | "FITTER" | "HELPER";

export interface RoleDefinition {
    code: RoleCode;
    name: string;
    responsibility: string;
    isSystem: boolean;
}

export const PRESET_ROLES: readonly RoleDefinition[] = [
    { code: "SA", name: "Super Admin", responsibility: "Everything, including users, settings and final approvals", isSystem: true },
    { code: "AD", name: "Admin / General Manager", responsibility: "Daily operations, team control, mid-level approvals", isSystem: true },
    { code: "OM", name: "Order Manager", responsibility: "Orders, measurements, stitching, installation", isSystem: true },
    { code: "SM", name: "Sales Manager", responsibility: "All leads, targets, quotes, discounts", isSystem: true },
    { code: "SE", name: "Sales Executive", responsibility: "Own leads, visits, quotes, follow-ups", isSystem: true },
    { code: "AC", name: "Accountant", responsibility: "Invoices, payments, expenses, GST", isSystem: true },
    { code: "PI", name: "Purchase & Inventory Manager", responsibility: "Vendors, stock, catalogues, China imports", isSystem: true },
    { code: "PM", name: "Project Manager", responsibility: "Hotel and corporate projects, multi-site work", isSystem: true },
    { code: "DC", name: "Design Consultant", responsibility: "Fabric selection, design advice, measurements", isSystem: true },
    { code: "MK", name: "Marketing Manager", responsibility: "Campaigns, lead sources, reviews, partner outreach", isSystem: true },
    { code: "EX", name: "Export Manager", responsibility: "Export buyers, packing, shipping documents", isSystem: true },
    { code: "AU", name: "Auditor / CA", responsibility: "Read-only finance access, time-limited", isSystem: true },
];

export type CrmModuleKey =
    | "dashboard"
    | "leads"
    | "customers"
    | "partners"
    | "site_visits"
    | "measurements"
    | "quotes"
    | "orders"
    | "stitching"
    | "installations"
    | "complaints"
    | "catalogue"
    | "inventory"
    | "vendors"
    | "imports"
    | "exports"
    | "invoices"
    | "payments"
    | "expenses"
    | "reports"
    | "marketing"
    | "tasks"
    | "documents"
    | "users"
    | "settings"
    | "audit";

export interface ModuleSpec {
    key: CrmModuleKey;
    label: string;
    immutableAudit?: boolean;
}

export const CRM_MODULES: readonly ModuleSpec[] = [
    { key: "dashboard", label: "Dashboard" },
    { key: "leads", label: "Leads and follow-ups" },
    { key: "customers", label: "Customers" },
    { key: "partners", label: "Designer and architect partners" },
    { key: "site_visits", label: "Site visits" },
    { key: "measurements", label: "Measurements" },
    { key: "quotes", label: "Quotations" },
    { key: "orders", label: "Orders" },
    { key: "stitching", label: "Stitching jobs" },
    { key: "installations", label: "Installation schedule" },
    { key: "complaints", label: "Complaints and service" },
    { key: "catalogue", label: "Catalogue and selling prices" },
    { key: "inventory", label: "Inventory" },
    { key: "vendors", label: "Vendors and purchases" },
    { key: "imports", label: "Imports" },
    { key: "exports", label: "Exports" },
    { key: "invoices", label: "Invoices and GST" },
    { key: "payments", label: "Customer payments" },
    { key: "expenses", label: "Expenses" },
    { key: "reports", label: "Reports" },
    { key: "marketing", label: "Marketing and campaigns" },
    { key: "tasks", label: "Tasks and reminders" },
    { key: "documents", label: "Documents and photos" },
    { key: "users", label: "Users and roles" },
    { key: "settings", label: "Settings" },
    { key: "audit", label: "Audit log", immutableAudit: true },
];

export const PERMISSION_ACTIONS: readonly PermissionAction[] = [
    "view",
    "create",
    "edit",
    "delete",
    "approve",
    "export",
];

// Official Permission Matrix across all 12 preset roles (F, E, V, O, -)
export const PRESET_PERMISSION_MATRIX: Record<CrmModuleKey, Record<RoleCode, MatrixLevel>> = {
    dashboard:     { SA: "F", AD: "V", OM: "V", SM: "V", SE: "O", AC: "V", PI: "V", PM: "O", DC: "O", MK: "V", EX: "O", AU: "V" },
    leads:         { SA: "F", AD: "F", OM: "V", SM: "F", SE: "O", AC: "-", PI: "-", PM: "O", DC: "O", MK: "E", EX: "O", AU: "-" },
    customers:     { SA: "F", AD: "F", OM: "E", SM: "F", SE: "O", AC: "V", PI: "-", PM: "O", DC: "O", MK: "V", EX: "O", AU: "V" },
    partners:      { SA: "F", AD: "F", OM: "V", SM: "F", SE: "O", AC: "V", PI: "-", PM: "V", DC: "O", MK: "E", EX: "-", AU: "-" },
    site_visits:   { SA: "F", AD: "F", OM: "F", SM: "F", SE: "O", AC: "-", PI: "-", PM: "O", DC: "O", MK: "-", EX: "-", AU: "-" },
    measurements:  { SA: "F", AD: "F", OM: "F", SM: "V", SE: "O", AC: "-", PI: "V", PM: "O", DC: "O", MK: "-", EX: "-", AU: "-" },
    quotes:        { SA: "F", AD: "F", OM: "E", SM: "F", SE: "O", AC: "V", PI: "V", PM: "O", DC: "O", MK: "-", EX: "O", AU: "V" },
    orders:        { SA: "F", AD: "F", OM: "F", SM: "E", SE: "O", AC: "V", PI: "V", PM: "O", DC: "O", MK: "-", EX: "O", AU: "V" },
    stitching:     { SA: "F", AD: "F", OM: "F", SM: "V", SE: "V", AC: "-", PI: "V", PM: "O", DC: "V", MK: "-", EX: "V", AU: "-" },
    installations: { SA: "F", AD: "F", OM: "F", SM: "V", SE: "O", AC: "-", PI: "-", PM: "O", DC: "V", MK: "-", EX: "-", AU: "-" },
    complaints:    { SA: "F", AD: "F", OM: "F", SM: "E", SE: "O", AC: "-", PI: "-", PM: "O", DC: "O", MK: "V", EX: "O", AU: "-" },
    catalogue:     { SA: "F", AD: "F", OM: "V", SM: "V", SE: "V", AC: "V", PI: "E", PM: "V", DC: "V", MK: "V", EX: "V", AU: "V" },
    inventory:     { SA: "F", AD: "F", OM: "E", SM: "V", SE: "V", AC: "V", PI: "F", PM: "V", DC: "V", MK: "-", EX: "V", AU: "V" },
    vendors:       { SA: "F", AD: "E", OM: "E", SM: "-", SE: "-", AC: "E", PI: "F", PM: "V", DC: "-", MK: "-", EX: "V", AU: "V" },
    imports:       { SA: "F", AD: "V", OM: "V", SM: "-", SE: "-", AC: "E", PI: "F", PM: "-", DC: "-", MK: "-", EX: "V", AU: "V" },
    exports:       { SA: "F", AD: "V", OM: "V", SM: "V", SE: "-", AC: "E", PI: "-", PM: "-", DC: "-", MK: "-", EX: "F", AU: "V" },
    invoices:      { SA: "F", AD: "V", OM: "V", SM: "V", SE: "O", AC: "F", PI: "V", PM: "V", DC: "-", MK: "-", EX: "O", AU: "V" },
    payments:      { SA: "F", AD: "V", OM: "V", SM: "V", SE: "O", AC: "F", PI: "-", PM: "V", DC: "-", MK: "-", EX: "O", AU: "V" },
    expenses:      { SA: "F", AD: "E", OM: "O", SM: "O", SE: "O", AC: "F", PI: "O", PM: "O", DC: "O", MK: "O", EX: "O", AU: "V" },
    reports:       { SA: "F", AD: "V", OM: "V", SM: "V", SE: "O", AC: "F", PI: "V", PM: "O", DC: "-", MK: "V", EX: "O", AU: "V" },
    marketing:     { SA: "F", AD: "E", OM: "-", SM: "E", SE: "-", AC: "-", PI: "-", PM: "-", DC: "-", MK: "F", EX: "-", AU: "-" },
    tasks:         { SA: "F", AD: "F", OM: "E", SM: "F", SE: "O", AC: "O", PI: "O", PM: "O", DC: "O", MK: "O", EX: "O", AU: "-" },
    documents:     { SA: "F", AD: "F", OM: "E", SM: "E", SE: "O", AC: "E", PI: "E", PM: "O", DC: "O", MK: "E", EX: "O", AU: "V" },
    users:         { SA: "F", AD: "V", OM: "-", SM: "-", SE: "-", AC: "-", PI: "-", PM: "-", DC: "-", MK: "-", EX: "-", AU: "-" },
    settings:      { SA: "F", AD: "E", OM: "-", SM: "-", SE: "-", AC: "-", PI: "-", PM: "-", DC: "-", MK: "-", EX: "-", AU: "-" },
    audit:         { SA: "V", AD: "V", OM: "-", SM: "-", SE: "-", AC: "-", PI: "-", PM: "-", DC: "-", MK: "-", EX: "-", AU: "V" },
};

export interface SpecialPermissionSpec {
    key: string;
    module: string;
    action: PermissionAction;
    label: string;
    description: string;
    allowedRoles: readonly RoleCode[];
    approverRoles?: readonly RoleCode[];
}

// Sensitive field-level & critical governance actions
export const SPECIAL_PERMISSIONS: readonly SpecialPermissionSpec[] = [
    {
        key: "costs.purchase",
        module: "costs",
        action: "view",
        label: "Purchase cost & landed cost",
        description: "View raw fabric/hardware purchase cost and landed cost fields",
        allowedRoles: ["SA", "AC", "PI"],
    },
    {
        key: "costs.margin",
        module: "costs",
        action: "view",
        label: "Margin & profit",
        description: "View gross margin and net profit fields",
        allowedRoles: ["SA", "AC"],
    },
    {
        key: "vendors.rates",
        module: "vendors",
        action: "view",
        label: "Vendor rates & China suppliers",
        description: "View vendor unit rates and China supplier terms",
        allowedRoles: ["SA", "PI", "AC"],
    },
    {
        key: "customers.export_all",
        module: "customers",
        action: "export",
        label: "Export full customer list",
        description: "Bulk export the complete customer database",
        allowedRoles: ["SA"],
    },
    {
        key: "system.bulk_action",
        module: "system",
        action: "delete",
        label: "Bulk delete or bulk import",
        description: "Perform bulk delete or bulk spreadsheet imports",
        allowedRoles: ["SA"],
    },
    {
        key: "leads.reassign",
        module: "leads",
        action: "edit",
        label: "Reassign leads",
        description: "Transfer lead ownership between team members",
        allowedRoles: ["SA", "AD", "SM"],
    },
    {
        key: "catalogue.price_change",
        module: "catalogue",
        action: "edit",
        label: "Change price list (SA approves)",
        description: "Propose selling price updates (Super Admin approves)",
        allowedRoles: ["SA", "PI"],
        approverRoles: ["SA"],
    },
    {
        key: "orders.cancel",
        module: "orders",
        action: "approve",
        label: "Cancel an order",
        description: "Cancel confirmed or active customer orders",
        allowedRoles: ["SA", "AD"],
    },
    {
        key: "orders.reopen",
        module: "orders",
        action: "approve",
        label: "Reopen a closed order",
        description: "Reopen an already closed order for modifications",
        allowedRoles: ["SA"],
    },
];

export interface ApprovalRuleSpec {
    action: string;
    label: string;
    description: string;
    unit: "PERCENT" | "INR" | "BOOLEAN";
    noApprovalRoleCode: string | null;
    noApprovalLimit: number | null;
    nextLevelRoleCode: string | null;
    nextLevelLimit: number | null;
    finalApproverCode: string;
}

export const DEFAULT_APPROVAL_RULES: readonly ApprovalRuleSpec[] = [
    {
        action: "discount_quote",
        label: "Discount on quote (%)",
        description: "SE up to 5%, SM up to 15%, above 15% requires Super Admin",
        unit: "PERCENT",
        noApprovalRoleCode: "SE",
        noApprovalLimit: 5,
        nextLevelRoleCode: "SM",
        nextLevelLimit: 15,
        finalApproverCode: "SA",
    },
    {
        action: "expense_approval",
        label: "Expense amount (INR)",
        description: "Up to ₹2,000 no approval, AD up to ₹10,000, above requires Super Admin",
        unit: "INR",
        noApprovalRoleCode: null,
        noApprovalLimit: 2000,
        nextLevelRoleCode: "AD",
        nextLevelLimit: 10000,
        finalApproverCode: "SA",
    },
    {
        action: "refund_credit_note",
        label: "Refund or credit note",
        description: "No auto-approval; Accountant raises, Super Admin approves",
        unit: "INR",
        noApprovalRoleCode: null,
        noApprovalLimit: 0,
        nextLevelRoleCode: "AC",
        nextLevelLimit: 0,
        finalApproverCode: "SA",
    },
    {
        action: "low_advance_order",
        label: "Start order below 50% advance",
        description: "Starting an order with under 50% advance requires Super Admin approval",
        unit: "PERCENT",
        noApprovalRoleCode: null,
        noApprovalLimit: 50,
        nextLevelRoleCode: null,
        nextLevelLimit: null,
        finalApproverCode: "SA",
    },
    {
        action: "edit_payment",
        label: "Edit a recorded payment",
        description: "Accountant requests change, Super Admin approves",
        unit: "INR",
        noApprovalRoleCode: null,
        noApprovalLimit: 0,
        nextLevelRoleCode: "AC",
        nextLevelLimit: 0,
        finalApproverCode: "SA",
    },
];

export interface OrderStageSpec {
    step: number;
    key: string;
    label: string;
    ownerRoles: readonly RoleCode[];
    requiredSummary: string;
}

export const ORDER_STAGES: readonly OrderStageSpec[] = [
    { step: 1, key: "NEW_LEAD", label: "1. New lead", ownerRoles: ["SE"], requiredSummary: "Name, phone, source, requirement" },
    { step: 2, key: "CONTACTED", label: "2. Contacted", ownerRoles: ["SE"], requiredSummary: "Next follow-up date" },
    { step: 3, key: "VISIT_SCHEDULED", label: "3. Visit scheduled", ownerRoles: ["SE"], requiredSummary: "Date, address, visit charge" },
    { step: 4, key: "MEASURED", label: "4. Measured", ownerRoles: ["SE", "DC"], requiredSummary: "Room-wise sizes and photos" },
    { step: 5, key: "QUOTED", label: "5. Quoted", ownerRoles: ["SE"], requiredSummary: "Quote sent" },
    { step: 6, key: "CONFIRMED", label: "6. Confirmed", ownerRoles: ["SM"], requiredSummary: "Customer approval and advance" },
    { step: 7, key: "MATERIAL_READY", label: "7. Material ready", ownerRoles: ["PI", "OM"], requiredSummary: "Fabric and hardware reserved" },
    { step: 8, key: "STITCHING", label: "8. Stitching", ownerRoles: ["OM"], requiredSummary: "Tailor assigned, due date" },
    { step: 9, key: "QUALITY_CHECK", label: "9. Quality check", ownerRoles: ["OM"], requiredSummary: "Sizes verified" },
    { step: 10, key: "INSTALLATION", label: "10. Installation", ownerRoles: ["OM"], requiredSummary: "Fitter assigned, slot confirmed" },
    { step: 11, key: "BALANCE_COLLECTED", label: "11. Balance collected", ownerRoles: ["AC"], requiredSummary: "Dues cleared or credit approved by SA" },
    { step: 12, key: "CLOSED", label: "12. Closed", ownerRoles: ["OM"], requiredSummary: "Customer sign-off, review requested" },
];

export const ORDER_SIDE_STATUSES = ["On hold", "Lost", "Cancelled", "Rework"] as const;

const SCOPE_RANK: Record<PermissionScope, number> = {
    NONE: 0,
    OWN: 1,
    TEAM: 2,
    ALL: 3,
};

export function maxScope(a: PermissionScope | undefined, b: PermissionScope | undefined): PermissionScope {
    const scopeA = a ?? "NONE";
    const scopeB = b ?? "NONE";
    return SCOPE_RANK[scopeA] >= SCOPE_RANK[scopeB] ? scopeA : scopeB;
}

export function matrixLevelToActionScopes(
    moduleKey: CrmModuleKey,
    level: MatrixLevel,
): Record<PermissionAction, PermissionScope> {
    if (moduleKey === "audit") {
        // Audit log is immutable: view-only at ALL scope for authorized roles; NEVER create/edit/delete
        return {
            view: level === "-" ? "NONE" : "ALL",
            create: "NONE",
            edit: "NONE",
            delete: "NONE",
            approve: "NONE",
            export: level === "F" ? "ALL" : "NONE",
        };
    }

    switch (level) {
        case "F":
            return { view: "ALL", create: "ALL", edit: "ALL", delete: "ALL", approve: "ALL", export: "ALL" };
        case "E":
            return { view: "ALL", create: "ALL", edit: "ALL", delete: "NONE", approve: "NONE", export: "NONE" };
        case "V":
            return { view: "ALL", create: "NONE", edit: "NONE", delete: "NONE", approve: "NONE", export: "NONE" };
        case "O":
            return { view: "OWN", create: "OWN", edit: "OWN", delete: "NONE", approve: "NONE", export: "NONE" };
        case "-":
        default:
            return { view: "NONE", create: "NONE", edit: "NONE", delete: "NONE", approve: "NONE", export: "NONE" };
    }
}

export interface CanonicalPermissionDef {
    key: string;
    module: string;
    action: PermissionAction;
    description: string;
}

/** Canonical list of all seeded permission keys across modules + sensitive actions. */
export function buildAllPermissionDefinitions(): CanonicalPermissionDef[] {
    const defs: CanonicalPermissionDef[] = [];
    for (const mod of CRM_MODULES) {
        for (const action of PERMISSION_ACTIONS) {
            defs.push({
                key: `${mod.key}.${action}`,
                module: mod.key,
                action,
                description: `${mod.label}: ${action}`,
            });
        }
    }
    for (const sp of SPECIAL_PERMISSIONS) {
        if (!defs.some((d) => d.key === sp.key)) {
            defs.push({
                key: sp.key,
                module: sp.module,
                action: sp.action,
                description: `${sp.label} — ${sp.description}`,
            });
        }
    }
    return defs;
}

/** Builds default permission key -> scope map for a preset role code. */
export function getPresetRolePermissions(roleCode: RoleCode): Record<string, PermissionScope> {
    const grants: Record<string, PermissionScope> = {};

    for (const mod of CRM_MODULES) {
        const level = PRESET_PERMISSION_MATRIX[mod.key][roleCode];
        const byAction = matrixLevelToActionScopes(mod.key, level);
        for (const action of PERMISSION_ACTIONS) {
            const scope = byAction[action];
            if (scope !== "NONE") {
                grants[`${mod.key}.${action}`] = scope;
            }
        }
    }

    for (const sp of SPECIAL_PERMISSIONS) {
        if (sp.allowedRoles.includes(roleCode)) {
            // Note: special module.action keys (like orders.cancel, orders.reopen, leads.reassign) stay explicit
            grants[sp.key] = maxScope(grants[sp.key], "ALL");
        }
    }

    // Never allow anyone to edit or delete audit logs, even SA
    grants["audit.edit"] = "NONE";
    grants["audit.delete"] = "NONE";

    return grants;
}

/** Summarizes a role's permissions per module back into display matrix codes (F, E, V, O, - or Custom). */
export function summarizeModuleMatrixLevel(
    roleGrants: Record<string, PermissionScope>,
    moduleKey: CrmModuleKey,
): MatrixLevel {
    const view = roleGrants[`${moduleKey}.view`] ?? "NONE";
    const create = roleGrants[`${moduleKey}.create`] ?? "NONE";
    const edit = roleGrants[`${moduleKey}.edit`] ?? "NONE";
    const del = roleGrants[`${moduleKey}.delete`] ?? "NONE";
    const approve = roleGrants[`${moduleKey}.approve`] ?? "NONE";
    const exp = roleGrants[`${moduleKey}.export`] ?? "NONE";

    if (view === "NONE" && create === "NONE" && edit === "NONE") return "-";
    if (moduleKey === "audit") return view !== "NONE" ? "V" : "-";
    if (view === "ALL" && create === "ALL" && edit === "ALL" && del === "ALL" && approve === "ALL" && exp === "ALL") {
        return "F";
    }
    if (view === "ALL" && create === "ALL" && edit === "ALL") return "E";
    if (view === "OWN" || create === "OWN" || edit === "OWN") return "O";
    if (view === "TEAM" || create === "TEAM" || edit === "TEAM") return "E";
    if (view === "ALL") return "V";
    return "-";
}

export interface RoleAssignmentInput {
    roleCode: string;
    startsAt?: Date | string | null;
    endsAt?: Date | string | null;
    grants: Record<string, PermissionScope>;
}

export function isAssignmentActive(
    assignment: Pick<RoleAssignmentInput, "startsAt" | "endsAt">,
    now = new Date(),
): boolean {
    if (assignment.startsAt) {
        const start = assignment.startsAt instanceof Date ? assignment.startsAt : new Date(assignment.startsAt);
        if (Number.isFinite(start.getTime()) && now < start) return false;
    }
    if (assignment.endsAt) {
        const end = assignment.endsAt instanceof Date ? assignment.endsAt : new Date(assignment.endsAt);
        if (Number.isFinite(end.getTime()) && now > end) return false;
    }
    return true;
}

export interface EffectivePermissions {
    roleCodes: string[];
    isSuperAdmin: boolean;
    permissions: Record<string, PermissionScope>;
}

/** Combines multiple active roles by taking the union (widest scope) for each permission key. */
export function resolveEffectivePermissions(
    assignments: RoleAssignmentInput[],
    userStatus: string = "ACTIVE",
    now = new Date(),
): EffectivePermissions {
    if (userStatus !== "ACTIVE" && userStatus !== "INVITED") {
        return { roleCodes: [], isSuperAdmin: false, permissions: {} };
    }

    const active = assignments.filter((a) => isAssignmentActive(a, now));
    const roleCodes = Array.from(new Set(active.map((a) => a.roleCode)));
    const merged: Record<string, PermissionScope> = {};

    for (const assignment of active) {
        for (const [key, scope] of Object.entries(assignment.grants)) {
            if (!scope || scope === "NONE") continue;
            merged[key] = maxScope(merged[key], scope);
        }
    }

    // Hard guarantee: audit log is strictly immutable
    delete merged["audit.edit"];
    delete merged["audit.delete"];

    return {
        roleCodes,
        isSuperAdmin: roleCodes.includes("SA"),
        permissions: merged,
    };
}

export function getPermissionScope(
    effective: Pick<EffectivePermissions, "permissions" | "isSuperAdmin">,
    permissionKey: string,
): PermissionScope {
    if (permissionKey === "audit.edit" || permissionKey === "audit.delete") return "NONE";
    if (effective.isSuperAdmin) return "ALL";
    return effective.permissions[permissionKey] ?? "NONE";
}

export function hasPermission(
    effective: Pick<EffectivePermissions, "permissions" | "isSuperAdmin">,
    permissionKey: string,
    minimumScope: Exclude<PermissionScope, "NONE"> = "OWN",
): boolean {
    const scope = getPermissionScope(effective, permissionKey);
    return SCOPE_RANK[scope] >= SCOPE_RANK[minimumScope];
}

export function canAccessScopedRecord(
    scope: PermissionScope,
    actorId: string,
    ownerIds: Array<string | null | undefined>,
    teamMemberIds: readonly string[] = [],
): boolean {
    if (scope === "ALL") return true;
    if (scope === "NONE") return false;
    const validOwners = ownerIds.filter((id): id is string => Boolean(id));
    if (scope === "OWN") {
        return validOwners.includes(actorId);
    }
    // TEAM: self + managed team members
    const allowedSet = new Set([actorId, ...teamMemberIds]);
    return validOwners.some((id) => allowedSet.has(id));
}

const PURCHASE_COST_KEYS = new Set([
    "purchaseCost",
    "purchasePrice",
    "landedCost",
    "costPrice",
    "unitCost",
    "chinaCost",
]);

const MARGIN_PROFIT_KEYS = new Set([
    "margin",
    "marginPercent",
    "profit",
    "netProfit",
    "grossMargin",
]);

const VENDOR_RATE_KEYS = new Set([
    "vendorRate",
    "supplierRate",
    "chinaSupplierName",
    "chinaSupplierContact",
    "supplierDetails",
]);

/** Strips sensitive cost, margin, and vendor rate fields at API/service level based on effective permissions. */
export function redactSensitiveFields<T>(
    value: T,
    effective: Pick<EffectivePermissions, "permissions" | "isSuperAdmin">,
): T {
    const allowPurchase = hasPermission(effective, "costs.purchase");
    const allowMargin = hasPermission(effective, "costs.margin");
    const allowVendorRates = hasPermission(effective, "vendors.rates");

    if (allowPurchase && allowMargin && allowVendorRates) {
        return value;
    }

    const redactNode = (node: unknown): unknown => {
        if (Array.isArray(node)) {
            return node.map(redactNode);
        }
        if (node && typeof node === "object" && !(node instanceof Date)) {
            const out: Record<string, unknown> = {};
            for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
                if (!allowPurchase && PURCHASE_COST_KEYS.has(key)) continue;
                if (!allowMargin && MARGIN_PROFIT_KEYS.has(key)) continue;
                if (!allowVendorRates && VENDOR_RATE_KEYS.has(key)) continue;
                out[key] = redactNode(val);
            }
            return out;
        }
        return node;
    };

    return redactNode(value) as T;
}

export interface ApprovalEvaluationInput {
    rule: ApprovalRuleSpec;
    requesterRoles: readonly string[];
    value: number;
    hasActiveAdminManager: boolean;
}

export interface ApprovalEvaluationResult {
    needsApproval: boolean;
    approverRoleCode: string | null;
    reason: string;
}

/** Determines whether an action auto-passes or who must approve it. */
export function evaluateApprovalRequirement({
    rule,
    requesterRoles,
    value,
    hasActiveAdminManager,
}: ApprovalEvaluationInput): ApprovalEvaluationResult {
    if (requesterRoles.includes("SA")) {
        return { needsApproval: false, approverRoleCode: null, reason: "Super Admin auto-approved" };
    }

    if (rule.action === "low_advance_order") {
        const minAdvancePct = rule.noApprovalLimit ?? 50;
        if (value >= minAdvancePct) {
            return { needsApproval: false, approverRoleCode: null, reason: `Advance >= ${minAdvancePct}%` };
        }
        return {
            needsApproval: true,
            approverRoleCode: "SA",
            reason: `Advance ${value}% is below ${minAdvancePct}% threshold`,
        };
    }

    if (rule.action === "discount_quote") {
        const seLimit = rule.noApprovalLimit ?? 5;
        const smLimit = rule.nextLevelLimit ?? 15;
        if (value <= seLimit) {
            return { needsApproval: false, approverRoleCode: null, reason: `Within ${seLimit}% self limit` };
        }
        if (requesterRoles.includes("SM") && value <= smLimit) {
            return { needsApproval: false, approverRoleCode: null, reason: `Within Sales Manager ${smLimit}% limit` };
        }
        if (value <= smLimit) {
            return {
                needsApproval: true,
                approverRoleCode: rule.nextLevelRoleCode ?? "SM",
                reason: `Discount ${value}% exceeds ${seLimit}% (requires SM up to ${smLimit}%)`,
            };
        }
        return {
            needsApproval: true,
            approverRoleCode: rule.finalApproverCode || "SA",
            reason: `Discount ${value}% exceeds ${smLimit}% (requires Super Admin)`,
        };
    }

    if (rule.action === "expense_approval") {
        const selfLimit = rule.noApprovalLimit ?? 2000;
        const adLimit = rule.nextLevelLimit ?? 10000;
        if (value <= selfLimit) {
            return { needsApproval: false, approverRoleCode: null, reason: `Within ₹${selfLimit} self limit` };
        }
        if (requesterRoles.includes("AD") && value <= adLimit) {
            return { needsApproval: false, approverRoleCode: null, reason: `Within Admin limit ₹${adLimit}` };
        }
        if (value <= adLimit && hasActiveAdminManager) {
            return {
                needsApproval: true,
                approverRoleCode: rule.nextLevelRoleCode ?? "AD",
                reason: `Expense ₹${value} requires Admin approval up to ₹${adLimit}`,
            };
        }
        return {
            needsApproval: true,
            approverRoleCode: rule.finalApproverCode || "SA",
            reason: hasActiveAdminManager
                ? `Expense ₹${value} exceeds ₹${adLimit} (requires Super Admin)`
                : "No Admin / GM assigned — escalated to Super Admin",
        };
    }

    return {
        needsApproval: true,
        approverRoleCode: rule.finalApproverCode || "SA",
        reason: `${rule.label} requires Super Admin approval`,
    };
}

/** Validates whether an approver can act on a pending approval request (no self-approval unless SA). */
export function canUserApproveRequest(opts: {
    approverId: string;
    requesterId: string;
    approverRoles: readonly string[];
    requiredApproverRoleCode: string;
    hasActiveAdminManager: boolean;
}): { allowed: boolean; error?: string } {
    const isSA = opts.approverRoles.includes("SA");
    if (opts.approverId === opts.requesterId && !isSA) {
        return { allowed: false, error: "Users cannot approve their own request (Super Admin only)." };
    }
    if (isSA) return { allowed: true };

    if (opts.requiredApproverRoleCode === "AD" && !opts.hasActiveAdminManager) {
        return { allowed: false, error: "Admin / GM unassigned — escalated to Super Admin." };
    }

    if (!opts.approverRoles.includes(opts.requiredApproverRoleCode)) {
        return { allowed: false, error: `Requires ${opts.requiredApproverRoleCode} or Super Admin role.` };
    }

    return { allowed: true };
}
