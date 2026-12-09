"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
    CheckCircle2,
    Copy,
    History,
    Lock,
    Plus,
    Save,
    Shield,
    ShieldAlert,
    UserCheck,
    UserPlus,
    Users,
    Wrench,
    XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    createOrCloneRoleAction,
    type getRbacDashboardDataAction,
    inviteStaffUserAction,
    reviewApprovalRequestAction,
    saveWorkerAction,
    toggleRoleActiveAction,
    updateApprovalRuleAction,
    updateRolePermissionsAction,
    updateUserGovernanceAction,
} from "@/lib/actions/rbac-actions";
import {
    CRM_MODULES,
    matrixLevelToActionScopes,
    ORDER_SIDE_STATUSES,
    ORDER_STAGES,
    PERMISSION_ACTIONS,
    SPECIAL_PERMISSIONS,
    summarizeModuleMatrixLevel,
    type CrmModuleKey,
    type MatrixLevel,
    type PermissionScope,
    type UserStatus,
} from "@/lib/rbac";

type DashboardData = Extract<Awaited<ReturnType<typeof getRbacDashboardDataAction>>, { success: true }>;

type GovernanceTab = "matrix" | "users" | "approvals" | "workers" | "audit";

const LEVEL_STYLES: Record<MatrixLevel, { label: string; badge: string }> = {
    F: { label: "Full (F)", badge: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    E: { label: "Edit (E)", badge: "bg-sky-100 text-sky-800 border-sky-200" },
    V: { label: "View (V)", badge: "bg-amber-100 text-amber-800 border-amber-200" },
    O: { label: "Own (O)", badge: "bg-indigo-100 text-indigo-800 border-indigo-200" },
    "-": { label: "Blocked (-)", badge: "bg-slate-100 text-slate-500 border-slate-200" },
};

const SCOPE_OPTIONS: PermissionScope[] = ["ALL", "TEAM", "OWN", "NONE"];

const STATUS_BADGES: Record<string, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
    INVITED: "bg-sky-50 text-sky-700 border-sky-200",
    SUSPENDED: "bg-amber-50 text-amber-800 border-amber-200",
    DEACTIVATED: "bg-red-50 text-red-700 border-red-200",
};

const inputCls =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

export function PermissionsDashboard({ data }: { data: DashboardData }) {
    const router = useRouter();
    const isSA = data.currentUser.isSuperAdmin;
    const [tab, setTab] = React.useState<GovernanceTab>("matrix");
    const [busy, setBusy] = React.useState(false);

    // Role Matrix state
    const [selectedRoleId, setSelectedRoleId] = React.useState<string>(data.roles[0]?.id ?? "");
    const [viewMode, setViewMode] = React.useState<"editor" | "overview">("editor");
    const [roleGrantsDraft, setRoleGrantsDraft] = React.useState<Record<string, PermissionScope>>({});
    const [expandedModule, setExpandedModule] = React.useState<CrmModuleKey | null>(null);
    const [roleModalMode, setRoleModalMode] = React.useState<"create" | "clone" | null>(null);
    const [newRoleForm, setNewRoleForm] = React.useState({ code: "", name: "", responsibility: "" });

    // Invite Staff User state
    const [showInviteForm, setShowInviteForm] = React.useState(false);
    const [inviteForm, setInviteForm] = React.useState({
        name: "",
        email: "",
        phone: "",
        password: "",
        managerId: "",
        twoFactorEnabled: false,
        roleIds: [] as string[],
    });

    // Edit User Roles/Lifecycle state
    const [editingUserId, setEditingUserId] = React.useState<string | null>(null);
    const [userEditState, setUserEditState] = React.useState<{
        status: UserStatus;
        managerId: string;
        twoFactorEnabled: boolean;
        reassignToUserId: string;
        assignments: Record<string, { enabled: boolean; startsAt: string; endsAt: string }>;
    } | null>(null);

    // Approval Rules draft state
    const [ruleDrafts, setRuleDrafts] = React.useState(() =>
        data.approvalRules.map((r) => ({
            action: r.action,
            label: r.label,
            description: r.description ?? "",
            unit: r.unit,
            noApprovalLimit: r.noApprovalLimit === null ? "" : String(r.noApprovalLimit),
            nextLevelRoleCode: r.nextLevelRoleCode ?? "",
            nextLevelLimit: r.nextLevelLimit === null ? "" : String(r.nextLevelLimit),
            finalApproverCode: r.finalApproverCode,
        })),
    );

    // Worker form state
    const [workerForm, setWorkerForm] = React.useState<{
        name: string;
        type: "TAILOR" | "FITTER" | "HELPER";
        phone: string;
        notes: string;
    }>({ name: "", type: "TAILOR", phone: "", notes: "" });

    // Audit Log filters
    const [auditModuleFilter, setAuditModuleFilter] = React.useState<string>("ALL");
    const [auditSearch, setAuditSearch] = React.useState("");

    const selectedRole = React.useMemo(
        () => data.roles.find((r) => r.id === selectedRoleId) ?? data.roles[0],
        [data.roles, selectedRoleId],
    );

    React.useEffect(() => {
        if (!selectedRole) return;
        const map: Record<string, PermissionScope> = {};
        for (const rp of selectedRole.rolePermissions) {
            map[rp.permission.key] = rp.scope as PermissionScope;
        }
        setRoleGrantsDraft(map);
        setExpandedModule(null);
    }, [selectedRole]);

    const applyModuleLevel = (modKey: CrmModuleKey, level: MatrixLevel) => {
        const expanded = matrixLevelToActionScopes(modKey, level);
        setRoleGrantsDraft((prev) => {
            const next = { ...prev };
            for (const action of PERMISSION_ACTIONS) {
                next[`${modKey}.${action}`] = expanded[action];
            }
            return next;
        });
    };

    const setActionScope = (key: string, scope: PermissionScope) => {
        if (key === "audit.edit" || key === "audit.delete") return;
        setRoleGrantsDraft((prev) => ({ ...prev, [key]: scope }));
    };

    const saveRolePermissions = async () => {
        if (!selectedRole || !isSA) return;
        setBusy(true);
        try {
            const res = await updateRolePermissionsAction({
                roleId: selectedRole.id,
                actionOverrides: roleGrantsDraft,
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(`Updated permissions for ${selectedRole.name} (${selectedRole.code}).`);
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleCreateOrCloneRole = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!roleModalMode || !isSA) return;
        setBusy(true);
        try {
            const res = await createOrCloneRoleAction({
                mode: roleModalMode,
                sourceRoleId: roleModalMode === "clone" ? selectedRole?.id : undefined,
                ...newRoleForm,
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(`Role ${newRoleForm.code.toUpperCase()} saved.`);
            setRoleModalMode(null);
            setNewRoleForm({ code: "", name: "", responsibility: "" });
            setSelectedRoleId(res.roleId);
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleToggleRoleActive = async (roleId: string, isActive: boolean) => {
        if (!isSA) return;
        setBusy(true);
        try {
            const res = await toggleRoleActiveAction({ roleId, isActive });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(isActive ? "Role enabled." : "Role disabled.");
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const openEditUser = (u: DashboardData["users"][number]) => {
        const assignments: Record<string, { enabled: boolean; startsAt: string; endsAt: string }> = {};
        for (const role of data.roles) {
            const match = u.userRoles.find((ur) => ur.roleId === role.id);
            assignments[role.id] = {
                enabled: Boolean(match),
                startsAt: match?.startsAt ? new Date(match.startsAt).toISOString().slice(0, 10) : "",
                endsAt: match?.endsAt ? new Date(match.endsAt).toISOString().slice(0, 10) : "",
            };
        }
        setEditingUserId(u.id);
        setUserEditState({
            status: (u.status as UserStatus) || "ACTIVE",
            managerId: u.managerId ?? "",
            twoFactorEnabled: u.twoFactorEnabled,
            reassignToUserId: "",
            assignments,
        });
    };

    const handleSaveUserGovernance = async () => {
        if (!editingUserId || !userEditState || !isSA) return;
        setBusy(true);
        try {
            const selectedAssignments = Object.entries(userEditState.assignments)
                .filter(([, cfg]) => cfg.enabled)
                .map(([roleId, cfg]) => ({
                    roleId,
                    startsAt: cfg.startsAt || null,
                    endsAt: cfg.endsAt || null,
                }));

            const res = await updateUserGovernanceAction({
                userId: editingUserId,
                status: userEditState.status,
                managerId: userEditState.managerId || null,
                twoFactorEnabled: userEditState.twoFactorEnabled,
                assignments: selectedAssignments,
                reassignToUserId: userEditState.reassignToUserId || null,
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success("User roles & lifecycle status updated.");
            setEditingUserId(null);
            setUserEditState(null);
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleInviteUser = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isSA) return;
        setBusy(true);
        try {
            const res = await inviteStaffUserAction({
                name: inviteForm.name,
                email: inviteForm.email,
                phone: inviteForm.phone,
                password: inviteForm.password,
                managerId: inviteForm.managerId || null,
                twoFactorEnabled: inviteForm.twoFactorEnabled,
                assignments: inviteForm.roleIds.map((roleId) => ({ roleId })),
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success("Staff user invited & roles assigned.");
            setShowInviteForm(false);
            setInviteForm({
                name: "",
                email: "",
                phone: "",
                password: "",
                managerId: "",
                twoFactorEnabled: false,
                roleIds: [],
            });
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleSaveApprovalRule = async (draft: (typeof ruleDrafts)[number]) => {
        if (!isSA) return;
        setBusy(true);
        try {
            const res = await updateApprovalRuleAction({
                action: draft.action,
                noApprovalLimit: draft.noApprovalLimit.trim() === "" ? null : Number(draft.noApprovalLimit),
                nextLevelRoleCode: draft.nextLevelRoleCode.trim() || null,
                nextLevelLimit: draft.nextLevelLimit.trim() === "" ? null : Number(draft.nextLevelLimit),
                finalApproverCode: draft.finalApproverCode || "SA",
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(`Saved rule: ${draft.label}`);
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleReviewApproval = async (requestId: string, decision: "APPROVED" | "REJECTED") => {
        setBusy(true);
        try {
            const res = await reviewApprovalRequestAction({ requestId, decision });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(decision === "APPROVED" ? "Request approved." : "Request rejected.");
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleAddWorker = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        try {
            const res = await saveWorkerAction(workerForm);
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(`Added workshop ${workerForm.type.toLowerCase()}: ${workerForm.name}`);
            setWorkerForm({ name: "", type: "TAILOR", phone: "", notes: "" });
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const handleToggleWorker = async (worker: DashboardData["workers"][number]) => {
        setBusy(true);
        try {
            const res = await saveWorkerAction({
                id: worker.id,
                name: worker.name,
                type: worker.type as "TAILOR" | "FITTER" | "HELPER",
                phone: worker.phone ?? "",
                notes: worker.notes ?? "",
                active: !worker.active,
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(worker.active ? "Worker marked inactive." : "Worker activated.");
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const staffUsers = data.users.filter((u) => u.role !== "customer");
    const customerUsers = data.users.filter((u) => u.role === "customer");
    const pendingApprovalCount = data.approvalRequests.filter((r) => r.status === "PENDING").length;

    const filteredAuditLogs = React.useMemo(() => {
        const q = auditSearch.trim().toLowerCase();
        return data.auditLogs.filter((log) => {
            if (auditModuleFilter !== "ALL" && log.module !== auditModuleFilter) return false;
            if (!q) return true;
            return (
                log.action.toLowerCase().includes(q) ||
                (log.actorEmail ?? "").toLowerCase().includes(q) ||
                (log.recordId ?? "").toLowerCase().includes(q)
            );
        });
    }, [data.auditLogs, auditModuleFilter, auditSearch]);

    return (
        <div className="space-y-6 pb-12">
            {/* Header */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 border border-indigo-200">
                            <Shield className="h-3.5 w-3.5" />
                            CPW CRM Governance
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                            Your Roles: {data.currentUser.roleCodes.join(", ") || "None"}
                        </span>
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Roles, Permissions &amp; Approvals
                    </h1>
                    <p className="text-xs text-slate-500">
                        {isSA
                            ? "Super Admin mode: edit any role matrix, clone/create roles, manage multi-role staff access, approval limits, workers, and audit logs."
                            : "Read-only governance view. Only Super Admin (SA) can alter roles, permissions, or approval rules."}
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    {[
                        { id: "matrix" as const, label: `Roles Matrix (${data.roles.length})`, icon: Shield },
                        { id: "users" as const, label: `Staff & Customers (${data.users.length})`, icon: Users },
                        {
                            id: "approvals" as const,
                            label: `Approvals${pendingApprovalCount > 0 ? ` (${pendingApprovalCount})` : ""}`,
                            icon: UserCheck,
                        },
                        { id: "workers" as const, label: `Workers (${data.workers.length})`, icon: Wrench },
                        { id: "audit" as const, label: "Audit Log", icon: History },
                    ].map((t) => {
                        const Icon = t.icon;
                        const active = tab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setTab(t.id)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                                    active
                                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* TAB 1: ROLES & PERMISSION MATRIX */}
            {tab === "matrix" && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setViewMode("editor")}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                    viewMode === "editor"
                                        ? "bg-slate-900 text-white"
                                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                            >
                                Single Role Editor
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode("overview")}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                    viewMode === "overview"
                                        ? "bg-slate-900 text-white"
                                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                            >
                                Compare All Roles Matrix
                            </button>
                        </div>

                        {isSA && (
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        setRoleModalMode("clone");
                                        setNewRoleForm({
                                            code: `${selectedRole?.code ?? "ROLE"}_2`,
                                            name: `${selectedRole?.name ?? "Custom"} Copy`,
                                            responsibility: selectedRole?.responsibility ?? "",
                                        });
                                    }}
                                >
                                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                                    Clone Selected Role
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                        setRoleModalMode("create");
                                        setNewRoleForm({ code: "", name: "", responsibility: "" });
                                    }}
                                >
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    New Role
                                </Button>
                            </div>
                        )}
                    </div>

                    {roleModalMode && isSA && (
                        <form
                            onSubmit={handleCreateOrCloneRole}
                            className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-4"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="text-sm font-bold text-slate-900">
                                    {roleModalMode === "clone"
                                        ? `Clone Role (${selectedRole?.code})`
                                        : "Create New Custom Role"}
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setRoleModalMode(null)}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                                >
                                    Cancel
                                </button>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Role Code (2–16 chars)</label>
                                    <input
                                        type="text"
                                        required
                                        value={newRoleForm.code}
                                        onChange={(e) => setNewRoleForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                                        placeholder="e.g. QC_LEAD"
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Role Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={newRoleForm.name}
                                        onChange={(e) => setNewRoleForm((p) => ({ ...p, name: e.target.value }))}
                                        placeholder="e.g. Quality Control Lead"
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Responsibility</label>
                                    <input
                                        type="text"
                                        value={newRoleForm.responsibility}
                                        onChange={(e) => setNewRoleForm((p) => ({ ...p, responsibility: e.target.value }))}
                                        placeholder="Main module ownership"
                                        className={inputCls}
                                    />
                                </div>
                            </div>
                            <Button type="submit" size="sm" disabled={busy}>
                                Save Role
                            </Button>
                        </form>
                    )}

                    {viewMode === "overview" ? (
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th className="sticky left-0 bg-slate-50 px-4 py-3 font-bold text-slate-800">Module</th>
                                        {data.roles.map((r) => (
                                            <th key={r.id} className="px-2.5 py-3 text-center font-bold text-slate-800">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRoleId(r.id);
                                                        setViewMode("editor");
                                                    }}
                                                    className="hover:text-indigo-600 underline decoration-dotted"
                                                    title={r.name}
                                                >
                                                    {r.code}
                                                </button>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {CRM_MODULES.map((mod) => (
                                        <tr key={mod.key} className="hover:bg-slate-50/70">
                                            <td className="sticky left-0 bg-white px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                                                {mod.label}
                                            </td>
                                            {data.roles.map((r) => {
                                                const grants: Record<string, PermissionScope> = {};
                                                for (const rp of r.rolePermissions) {
                                                    grants[rp.permission.key] = rp.scope as PermissionScope;
                                                }
                                                const lvl = summarizeModuleMatrixLevel(grants, mod.key);
                                                return (
                                                    <td key={r.id} className="px-2 py-2 text-center">
                                                        <span
                                                            className={`inline-flex w-7 justify-center rounded border py-0.5 text-[11px] font-bold ${LEVEL_STYLES[lvl].badge}`}
                                                        >
                                                            {lvl}
                                                        </span>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="grid gap-6 lg:grid-cols-12">
                            {/* Role Selector List */}
                            <div className="lg:col-span-4 space-y-2.5">
                                {data.roles.map((r) => {
                                    const active = r.id === selectedRole?.id;
                                    return (
                                        <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => setSelectedRoleId(r.id)}
                                            className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                                                active
                                                    ? "border-indigo-500 bg-indigo-50/70 shadow-xs"
                                                    : "border-slate-200 bg-white hover:bg-slate-50"
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                                                        {r.code}
                                                    </span>
                                                    <span className="font-semibold text-sm text-slate-900">{r.name}</span>
                                                </div>
                                                <span className="text-[11px] text-slate-500">
                                                    {r._count.userRoles} {r._count.userRoles === 1 ? "user" : "users"}
                                                </span>
                                            </div>
                                            {r.responsibility && (
                                                <p className="mt-1 text-xs text-slate-500">{r.responsibility}</p>
                                            )}
                                            {!r.isActive && (
                                                <span className="mt-1 inline-block rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                                    Disabled
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}

                                {/* Customer isolation reference */}
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-emerald-900">CUST · Customer Portal</span>
                                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                            Isolated
                                        </span>
                                    </div>
                                    <p className="text-emerald-800">
                                        Can view Boutique Shop, track own Estimate Orders (`/my-orders`), and use public calculators. Blocked from all internal CRM modules.
                                    </p>
                                </div>
                            </div>

                            {/* Selected Role Matrix & Special Permissions Editor */}
                            {selectedRole && (
                                <div className="lg:col-span-8 space-y-5">
                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="rounded-md bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
                                                    {selectedRole.code}
                                                </span>
                                                <h2 className="text-lg font-bold text-slate-900">{selectedRole.name}</h2>
                                            </div>
                                            <p className="mt-0.5 text-xs text-slate-500">{selectedRole.responsibility}</p>
                                        </div>

                                        {isSA && (
                                            <div className="flex items-center gap-2">
                                                {selectedRole.code !== "SA" && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        disabled={busy}
                                                        onClick={() => handleToggleRoleActive(selectedRole.id, !selectedRole.isActive)}
                                                    >
                                                        {selectedRole.isActive ? "Disable Role" : "Enable Role"}
                                                    </Button>
                                                )}
                                                <Button type="button" size="sm" disabled={busy} onClick={saveRolePermissions}>
                                                    <Save className="mr-1.5 h-3.5 w-3.5" />
                                                    Save Permissions
                                                </Button>
                                            </div>
                                        )}
                                    </div>

                                    {/* 26 Module Permissions */}
                                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                                        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 flex items-center justify-between">
                                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                                Module Permissions (F = Full · E = Edit · V = View · O = Own · - = Blocked)
                                            </h3>
                                        </div>

                                        <div className="divide-y divide-slate-100">
                                            {CRM_MODULES.map((mod) => {
                                                const currentLevel = summarizeModuleMatrixLevel(roleGrantsDraft, mod.key);
                                                const isExpanded = expandedModule === mod.key;
                                                const levels: MatrixLevel[] = mod.immutableAudit
                                                    ? ["V", "-"]
                                                    : ["F", "E", "V", "O", "-"];

                                                return (
                                                    <div key={mod.key} className="px-5 py-3 space-y-2.5">
                                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-sm font-semibold text-slate-800">
                                                                    {mod.label}
                                                                </span>
                                                                {mod.immutableAudit && (
                                                                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                                                        <Lock className="h-3 w-3" />
                                                                        Immutable
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                {levels.map((lvl) => {
                                                                    const selected = currentLevel === lvl;
                                                                    return (
                                                                        <button
                                                                            key={lvl}
                                                                            type="button"
                                                                            disabled={!isSA}
                                                                            onClick={() => applyModuleLevel(mod.key, lvl)}
                                                                            className={`min-w-[36px] rounded-md border px-2 py-1 text-xs font-bold transition-colors ${
                                                                                selected
                                                                                    ? `${LEVEL_STYLES[lvl].badge} ring-1 ring-slate-400`
                                                                                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                                                                            }`}
                                                                            title={LEVEL_STYLES[lvl].label}
                                                                        >
                                                                            {lvl}
                                                                        </button>
                                                                    );
                                                                })}
                                                                {!mod.immutableAudit && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setExpandedModule(isExpanded ? null : mod.key)
                                                                        }
                                                                        className="ml-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
                                                                    >
                                                                        {isExpanded ? "Hide Actions" : "Fine-tune"}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {isExpanded && (
                                                            <div className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                                                                {PERMISSION_ACTIONS.map((action) => {
                                                                    const permKey = `${mod.key}.${action}`;
                                                                    const val = roleGrantsDraft[permKey] ?? "NONE";
                                                                    return (
                                                                        <div
                                                                            key={permKey}
                                                                            className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 border border-slate-200 text-xs"
                                                                        >
                                                                            <span className="font-medium capitalize text-slate-700">
                                                                                {action}
                                                                            </span>
                                                                            <select
                                                                                disabled={!isSA}
                                                                                value={val}
                                                                                onChange={(e) =>
                                                                                    setActionScope(
                                                                                        permKey,
                                                                                        e.target.value as PermissionScope,
                                                                                    )
                                                                                }
                                                                                className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-slate-800"
                                                                            >
                                                                                {SCOPE_OPTIONS.map((sc) => (
                                                                                    <option key={sc} value={sc}>
                                                                                        {sc}
                                                                                    </option>
                                                                                ))}
                                                                            </select>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Sensitive Data & Critical Actions */}
                                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
                                        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                                            <ShieldAlert className="h-4 w-4 text-amber-600" />
                                            <div>
                                                <h3 className="text-sm font-bold text-slate-900">
                                                    Sensitive Cost Data &amp; Critical Actions
                                                </h3>
                                                <p className="text-xs text-slate-500">
                                                    Purchase cost, landed cost, margin, profit, and vendor rates are stripped at the server &amp; API layer unless allowed here.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {SPECIAL_PERMISSIONS.map((sp) => {
                                                const allowed = (roleGrantsDraft[sp.key] ?? "NONE") !== "NONE";
                                                return (
                                                    <label
                                                        key={sp.key}
                                                        className={`flex items-start gap-3 rounded-xl border p-3 text-xs cursor-pointer ${
                                                            allowed
                                                                ? "border-indigo-200 bg-indigo-50/40"
                                                                : "border-slate-200 bg-white"
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            disabled={!isSA}
                                                            checked={allowed}
                                                            onChange={(e) =>
                                                                setActionScope(sp.key, e.target.checked ? "ALL" : "NONE")
                                                            }
                                                            className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
                                                        />
                                                        <div>
                                                            <p className="font-bold text-slate-900">{sp.label}</p>
                                                            <p className="text-slate-500 mt-0.5">{sp.description}</p>
                                                        </div>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: USERS & MULTI-ROLE ACCESS */}
            {tab === "users" && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Staff Lifecycle &amp; Multi-Role Access</h2>
                            <p className="text-xs text-slate-500">
                                Super Admin invites office staff only (no public staff signup). Supports temporary access windows, 2FA policy for SA/AC, and safe offboarding reassignment.
                            </p>
                        </div>
                        {isSA && (
                            <Button type="button" size="sm" onClick={() => setShowInviteForm(!showInviteForm)}>
                                <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                                Invite Staff Member
                            </Button>
                        )}
                    </div>

                    {showInviteForm && isSA && (
                        <form
                            onSubmit={handleInviteUser}
                            className="rounded-2xl border border-indigo-200 bg-indigo-50/30 p-5 space-y-4"
                        >
                            <h3 className="text-sm font-bold text-slate-900">Invite New CRM User</h3>
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                <input
                                    type="text"
                                    required
                                    placeholder="Full Name"
                                    value={inviteForm.name}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, name: e.target.value }))}
                                    className={inputCls}
                                />
                                <input
                                    type="email"
                                    required
                                    placeholder="Work Email"
                                    value={inviteForm.email}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                                    className={inputCls}
                                />
                                <input
                                    type="text"
                                    placeholder="Phone (+91...)"
                                    value={inviteForm.phone}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, phone: e.target.value }))}
                                    className={inputCls}
                                />
                                <input
                                    type="password"
                                    required
                                    minLength={6}
                                    placeholder="Initial Password (min 6)"
                                    value={inviteForm.password}
                                    onChange={(e) => setInviteForm((p) => ({ ...p, password: e.target.value }))}
                                    className={inputCls}
                                />
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Reports To (for Team Scope)
                                    </label>
                                    <select
                                        value={inviteForm.managerId}
                                        onChange={(e) => setInviteForm((p) => ({ ...p, managerId: e.target.value }))}
                                        className={inputCls}
                                    >
                                        <option value="">No Manager</option>
                                        {staffUsers.map((su) => (
                                            <option key={su.id} value={su.id}>
                                                {su.name} ({su.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-end">
                                    <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={inviteForm.twoFactorEnabled}
                                            onChange={(e) =>
                                                setInviteForm((p) => ({ ...p, twoFactorEnabled: e.target.checked }))
                                            }
                                        />
                                        Require Two-Step Verification (Auto-enabled for SA &amp; AC)
                                    </label>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <p className="text-xs font-semibold text-slate-700">Assign Roles (select one or more):</p>
                                <div className="flex flex-wrap gap-2">
                                    {data.roles.filter((r) => r.isActive).map((r) => {
                                        const checked = inviteForm.roleIds.includes(r.id);
                                        return (
                                            <label
                                                key={r.id}
                                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                                    checked
                                                        ? "border-indigo-500 bg-indigo-100 text-indigo-900"
                                                        : "border-slate-200 bg-white text-slate-700"
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) =>
                                                        setInviteForm((p) => ({
                                                            ...p,
                                                            roleIds: e.target.checked
                                                                ? [...p.roleIds, r.id]
                                                                : p.roleIds.filter((id) => id !== r.id),
                                                        }))
                                                    }
                                                />
                                                {r.code} · {r.name}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex gap-2">
                                <Button type="submit" size="sm" disabled={busy}>
                                    Send Invite &amp; Create Account
                                </Button>
                                <Button type="button" variant="outline" size="sm" onClick={() => setShowInviteForm(false)}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    )}

                    {/* Staff Users List */}
                    <div className="space-y-3">
                        {staffUsers.map((u) => {
                            const isEditing = editingUserId === u.id && userEditState;
                            return (
                                <div key={u.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-slate-900">{u.name}</span>
                                                <span
                                                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                                        STATUS_BADGES[u.status] ?? STATUS_BADGES.ACTIVE
                                                    }`}
                                                >
                                                    {u.status}
                                                </span>
                                                {u.twoFactorEnabled && (
                                                    <span className="rounded-full bg-violet-50 border border-violet-200 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                                                        2FA Compulsory
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500">
                                                {u.email}
                                                {u.phone ? ` · ${u.phone}` : ""}
                                                {u.lastLoginAt
                                                    ? ` · Last login: ${new Date(u.lastLoginAt).toLocaleString("en-IN")}`
                                                    : " · Never signed in"}
                                            </p>
                                            <div className="flex flex-wrap gap-1.5 pt-1">
                                                {u.userRoles.length === 0 ? (
                                                    <span className="text-xs text-amber-700 font-medium">
                                                        No explicit roles assigned
                                                    </span>
                                                ) : (
                                                    u.userRoles.map((ur) => (
                                                        <span
                                                            key={ur.id}
                                                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-800"
                                                        >
                                                            {ur.role.code} · {ur.role.name}
                                                            {(ur.startsAt || ur.endsAt) && (
                                                                <span className="text-[10px] text-slate-500">
                                                                    ({ur.startsAt ? new Date(ur.startsAt).toLocaleDateString() : "…"} →{" "}
                                                                    {ur.endsAt ? new Date(ur.endsAt).toLocaleDateString() : "…"})
                                                                </span>
                                                            )}
                                                        </span>
                                                    ))
                                                )}
                                            </div>
                                        </div>

                                        {isSA && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => (isEditing ? setEditingUserId(null) : openEditUser(u))}
                                            >
                                                {isEditing ? "Close" : "Manage Roles & Status"}
                                            </Button>
                                        )}
                                    </div>

                                    {isEditing && userEditState && (
                                        <div className="border-t border-slate-100 pt-4 space-y-4">
                                            <div className="grid gap-4 sm:grid-cols-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                        Account Status
                                                    </label>
                                                    <select
                                                        value={userEditState.status}
                                                        onChange={(e) =>
                                                            setUserEditState((p) =>
                                                                p ? { ...p, status: e.target.value as UserStatus } : p,
                                                            )
                                                        }
                                                        className={inputCls}
                                                    >
                                                        <option value="INVITED">INVITED</option>
                                                        <option value="ACTIVE">ACTIVE</option>
                                                        <option value="SUSPENDED">SUSPENDED</option>
                                                        <option value="DEACTIVATED">DEACTIVATED</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                                        Manager (Team Scope)
                                                    </label>
                                                    <select
                                                        value={userEditState.managerId}
                                                        onChange={(e) =>
                                                            setUserEditState((p) =>
                                                                p ? { ...p, managerId: e.target.value } : p,
                                                            )
                                                        }
                                                        className={inputCls}
                                                    >
                                                        <option value="">None</option>
                                                        {staffUsers
                                                            .filter((other) => other.id !== u.id)
                                                            .map((other) => (
                                                                <option key={other.id} value={other.id}>
                                                                    {other.name}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </div>

                                                {userEditState.status === "DEACTIVATED" && (
                                                    <div>
                                                        <label className="block text-xs font-semibold text-red-700 mb-1">
                                                            Reassign Open Leads &amp; Tasks To
                                                        </label>
                                                        <select
                                                            value={userEditState.reassignToUserId}
                                                            onChange={(e) =>
                                                                setUserEditState((p) =>
                                                                    p ? { ...p, reassignToUserId: e.target.value } : p,
                                                                )
                                                            }
                                                            className={inputCls}
                                                        >
                                                            <option value="">Leave unchanged</option>
                                                            {staffUsers
                                                                .filter((other) => other.id !== u.id && other.status === "ACTIVE")
                                                                .map((other) => (
                                                                    <option key={other.id} value={other.id}>
                                                                        {other.name} ({other.email})
                                                                    </option>
                                                                ))}
                                                        </select>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="space-y-2">
                                                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                                    Multi-Role Grants &amp; Temporary Windows (optional for leave cover / Auditor CA)
                                                </p>
                                                <div className="grid gap-2.5 sm:grid-cols-2">
                                                    {data.roles.map((r) => {
                                                        const cfg = userEditState.assignments[r.id] ?? {
                                                            enabled: false,
                                                            startsAt: "",
                                                            endsAt: "",
                                                        };
                                                        return (
                                                            <div
                                                                key={r.id}
                                                                className={`rounded-xl border p-3 space-y-2 ${
                                                                    cfg.enabled
                                                                        ? "border-indigo-300 bg-indigo-50/40"
                                                                        : "border-slate-200 bg-slate-50/50"
                                                                }`}
                                                            >
                                                                <label className="flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={cfg.enabled}
                                                                        onChange={(e) =>
                                                                            setUserEditState((p) =>
                                                                                p
                                                                                    ? {
                                                                                          ...p,
                                                                                          assignments: {
                                                                                              ...p.assignments,
                                                                                              [r.id]: {
                                                                                                  ...cfg,
                                                                                                  enabled: e.target.checked,
                                                                                              },
                                                                                          },
                                                                                      }
                                                                                    : p,
                                                                            )
                                                                        }
                                                                    />
                                                                    <span>
                                                                        {r.code} · {r.name}
                                                                    </span>
                                                                </label>
                                                                {cfg.enabled && (
                                                                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                                                                        <div>
                                                                            <span className="text-slate-500">Starts</span>
                                                                            <input
                                                                                type="date"
                                                                                value={cfg.startsAt}
                                                                                onChange={(e) =>
                                                                                    setUserEditState((p) =>
                                                                                        p
                                                                                            ? {
                                                                                                  ...p,
                                                                                                  assignments: {
                                                                                                      ...p.assignments,
                                                                                                      [r.id]: {
                                                                                                          ...cfg,
                                                                                                          startsAt: e.target.value,
                                                                                                      },
                                                                                                  },
                                                                                              }
                                                                                            : p,
                                                                                    )
                                                                                }
                                                                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                                                            />
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-slate-500">Ends</span>
                                                                            <input
                                                                                type="date"
                                                                                value={cfg.endsAt}
                                                                                onChange={(e) =>
                                                                                    setUserEditState((p) =>
                                                                                        p
                                                                                            ? {
                                                                                                  ...p,
                                                                                                  assignments: {
                                                                                                      ...p.assignments,
                                                                                                      [r.id]: {
                                                                                                          ...cfg,
                                                                                                          endsAt: e.target.value,
                                                                                                      },
                                                                                                  },
                                                                                              }
                                                                                            : p,
                                                                                    )
                                                                                }
                                                                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <Button type="button" size="sm" disabled={busy} onClick={handleSaveUserGovernance}>
                                                <Save className="mr-1.5 h-3.5 w-3.5" />
                                                Save User Access
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Customer Accounts Summary */}
                    <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-3">
                        <h3 className="text-sm font-bold text-slate-900">
                            Customer Portal Accounts ({customerUsers.length})
                        </h3>
                        <p className="text-xs text-slate-500">
                            Customers sign in at `/login` for Shop orders and Estimate tracking (`/my-orders`). They are isolated from staff CRM routes.
                        </p>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {customerUsers.map((cu) => (
                                <div key={cu.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                                    <p className="font-bold text-slate-900">{cu.name}</p>
                                    <p className="text-slate-500 truncate">{cu.email}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: APPROVAL LIMITS & INBOX */}
            {tab === "approvals" && (
                <div className="space-y-6">
                    {/* Approval Inbox */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Approvals Inbox</h2>
                            <p className="text-xs text-slate-500">
                                Quote discounts above threshold, expenses, refunds, payment edits, and low-advance orders. No user can approve their own request except Super Admin.
                            </p>
                        </div>

                        {data.approvalRequests.length === 0 ? (
                            <p className="text-xs text-slate-500 italic py-4">
                                No approval requests queued yet.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {data.approvalRequests.map((req) => (
                                    <div
                                        key={req.id}
                                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-bold text-slate-900">
                                                    {req.recordLabel || req.action}
                                                </span>
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                                        req.status === "APPROVED"
                                                            ? "bg-emerald-100 text-emerald-800"
                                                            : req.status === "REJECTED"
                                                              ? "bg-red-100 text-red-700"
                                                              : "bg-amber-100 text-amber-800"
                                                    }`}
                                                >
                                                    {req.status}
                                                </span>
                                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                                    Approver: {req.requiredRoleCode}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500">
                                                Requested by {req.requester.name} ({req.requester.email}) ·{" "}
                                                {req.reason ?? req.action}
                                            </p>
                                        </div>

                                        {req.status === "PENDING" && (
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    disabled={busy}
                                                    onClick={() => handleReviewApproval(req.id, "APPROVED")}
                                                >
                                                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                                    Approve
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    disabled={busy}
                                                    onClick={() => handleReviewApproval(req.id, "REJECTED")}
                                                >
                                                    <XCircle className="mr-1 h-3.5 w-3.5" />
                                                    Reject
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Configurable Approval Rules */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Editable Approval Thresholds</h2>
                            <p className="text-xs text-slate-500">
                                Starting thresholds recommended for Chawla Parde Wala. Super Admin can adjust limits anytime.
                            </p>
                        </div>

                        <div className="space-y-3">
                            {ruleDrafts.map((draft, idx) => (
                                <div
                                    key={draft.action}
                                    className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:grid-cols-12 sm:items-end"
                                >
                                    <div className="sm:col-span-4">
                                        <p className="text-sm font-bold text-slate-900">{draft.label}</p>
                                        <p className="text-[11px] text-slate-500">{draft.description}</p>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                                            Self Limit
                                        </label>
                                        <input
                                            type="text"
                                            disabled={!isSA}
                                            value={draft.noApprovalLimit}
                                            onChange={(e) =>
                                                setRuleDrafts((p) =>
                                                    p.map((d, i) => (i === idx ? { ...d, noApprovalLimit: e.target.value } : d)),
                                                )
                                            }
                                            placeholder="None"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                                            Next Role
                                        </label>
                                        <input
                                            type="text"
                                            disabled={!isSA}
                                            value={draft.nextLevelRoleCode}
                                            onChange={(e) =>
                                                setRuleDrafts((p) =>
                                                    p.map((d, i) =>
                                                        i === idx ? { ...d, nextLevelRoleCode: e.target.value.toUpperCase() } : d,
                                                    ),
                                                )
                                            }
                                            placeholder="e.g. SM / AD"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                                            Next Limit
                                        </label>
                                        <input
                                            type="text"
                                            disabled={!isSA}
                                            value={draft.nextLevelLimit}
                                            onChange={(e) =>
                                                setRuleDrafts((p) =>
                                                    p.map((d, i) => (i === idx ? { ...d, nextLevelLimit: e.target.value } : d)),
                                                )
                                            }
                                            placeholder="None"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="sm:col-span-2 flex justify-end">
                                        {isSA && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={busy}
                                                onClick={() => handleSaveApprovalRule(draft)}
                                            >
                                                Save
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* 12 Order Stages Reference */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base font-bold text-slate-900">12 Order Stages &amp; Owners</h2>
                            <span className="text-xs text-slate-500">
                                Side statuses: {ORDER_SIDE_STATUSES.join(" · ")}
                            </span>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                            {ORDER_STAGES.map((st) => (
                                <div key={st.key} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-slate-900">{st.label}</span>
                                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                            {st.ownerRoles.join(" / ")}
                                        </span>
                                    </div>
                                    <p className="text-slate-500">Required: {st.requiredSummary}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            )}

            {/* TAB 4: WORKSHOP WORKERS (NO LOGIN) */}
            {tab === "workers" && (
                <div className="space-y-6">
                    <form
                        onSubmit={handleAddWorker}
                        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs"
                    >
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Tailors, Fitters &amp; Helpers (No Login)</h2>
                            <p className="text-xs text-slate-500">
                                Workshop workers get no CRM login; they are stored cleanly so Order Manager can assign them to stitching &amp; fitting jobs.
                            </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-4">
                            <input
                                type="text"
                                required
                                placeholder="Worker Name"
                                value={workerForm.name}
                                onChange={(e) => setWorkerForm((p) => ({ ...p, name: e.target.value }))}
                                className={inputCls}
                            />
                            <select
                                value={workerForm.type}
                                onChange={(e) =>
                                    setWorkerForm((p) => ({
                                        ...p,
                                        type: e.target.value as "TAILOR" | "FITTER" | "HELPER",
                                    }))
                                }
                                className={inputCls}
                            >
                                <option value="TAILOR">Tailor</option>
                                <option value="FITTER">Fitter</option>
                                <option value="HELPER">Helper</option>
                            </select>
                            <input
                                type="text"
                                placeholder="Phone Number"
                                value={workerForm.phone}
                                onChange={(e) => setWorkerForm((p) => ({ ...p, phone: e.target.value }))}
                                className={inputCls}
                            />
                            <Button type="submit" disabled={busy}>
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Worker
                            </Button>
                        </div>
                    </form>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {data.workers.map((w) => (
                            <div
                                key={w.id}
                                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-sm text-slate-900">{w.name}</span>
                                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                            {w.type}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500">{w.phone || "No phone"}</p>
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => handleToggleWorker(w)}
                                >
                                    {w.active ? "Active" : "Inactive"}
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* TAB 5: IMMUTABLE AUDIT LOG */}
            {tab === "audit" && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                                <Lock className="h-4 w-4 text-slate-500" />
                                Immutable Audit Log
                            </h2>
                            <p className="text-xs text-slate-500">
                                Records logins, role changes, edits, deletes, and approvals. Cannot be edited or deleted by anyone including Super Admin.
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <input
                                type="text"
                                placeholder="Search email, action, record..."
                                value={auditSearch}
                                onChange={(e) => setAuditSearch(e.target.value)}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                            />
                            <select
                                value={auditModuleFilter}
                                onChange={(e) => setAuditModuleFilter(e.target.value)}
                                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            >
                                <option value="ALL">All Modules</option>
                                {CRM_MODULES.map((m) => (
                                    <option key={m.key} value={m.key}>
                                        {m.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                                <tr>
                                    <th className="px-3 py-2">Time</th>
                                    <th className="px-3 py-2">Actor</th>
                                    <th className="px-3 py-2">Module</th>
                                    <th className="px-3 py-2">Action</th>
                                    <th className="px-3 py-2">Record / Diff</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredAuditLogs.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                                            No audit log events match this filter yet.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredAuditLogs.map((log) => (
                                        <tr key={log.id} className="hover:bg-slate-50/70">
                                            <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                                                {new Date(log.createdAt).toLocaleString("en-IN")}
                                            </td>
                                            <td className="px-3 py-2 font-medium text-slate-800">
                                                {log.actorEmail || log.userId || "System"}
                                            </td>
                                            <td className="px-3 py-2 uppercase text-[10px] font-bold text-indigo-700">
                                                {log.module}
                                            </td>
                                            <td className="px-3 py-2 font-semibold text-slate-900">{log.action}</td>
                                            <td className="px-3 py-2 max-w-md truncate font-mono text-[11px] text-slate-600">
                                                {log.recordId ? `#${log.recordId} ` : ""}
                                                {log.newValue ? JSON.stringify(log.newValue) : ""}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </div>
    );
}
