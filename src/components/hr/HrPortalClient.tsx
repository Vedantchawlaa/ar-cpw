"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
    Activity,
    ArrowUpRight,
    Briefcase,
    CheckCircle2,
    Clock,
    Search,
    UserCheck,
    UserCog,
    UserPlus,
    Users,
    UserX,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { completeOnboarding, type HrChecklistRecord, type HrStaffRecord } from "@/lib/actions/hr-actions";
import {
    checklistProgress,
    DEPARTMENTS,
    EMPLOYMENT_TYPE_LABELS,
    HR_STATUS_META,
    TERMINATION_TYPE_LABELS,
    type HrStatus,
} from "@/lib/hr-portal";
import { cn } from "@/lib/utils";
import { HrStatusBadge, formatDateKey, formatRupees } from "./HrStatusBadge";
import { OnboardStaffDialog } from "./OnboardStaffDialog";
import { TerminateStaffDialog } from "./TerminateStaffDialog";
import { RehireStaffDialog } from "./RehireStaffDialog";

interface EmployeeRow {
    staff: HrStaffRecord;
    checklists: HrChecklistRecord[];
    attendanceCount: number;
    paymentCount: number;
}

interface ActivityItem {
    id: string;
    staffId: string;
    action: string;
    summary: string;
    actorName: string | null;
    createdAt: string;
    staffName: string;
    employeeCode: string | null;
}

interface HrPortalClientProps {
    today: string;
    employees: EmployeeRow[];
    recentActivity: ActivityItem[];
}

type StatusFilter = "ALL" | HrStatus;

export function HrPortalClient({ today, employees, recentActivity }: HrPortalClientProps) {
    const router = useRouter();
    const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
    const [departmentFilter, setDepartmentFilter] = React.useState<string>("ALL");
    const [query, setQuery] = React.useState("");
    const [activatingId, setActivatingId] = React.useState<string | null>(null);
    const searchId = React.useId();
    const deptId = React.useId();
    const tableCaptionId = React.useId();

    const counts = React.useMemo(() => {
        const c = { ALL: employees.length, ONBOARDING: 0, ACTIVE: 0, NOTICE_PERIOD: 0, TERMINATED: 0 };
        for (const e of employees) {
            c[e.staff.status] = (c[e.staff.status] ?? 0) + 1;
        }
        return c;
    }, [employees]);

    const filtered = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        return employees.filter(({ staff }) => {
            if (statusFilter !== "ALL" && staff.status !== statusFilter) return false;
            if (departmentFilter !== "ALL" && (staff.department ?? "Unassigned") !== departmentFilter) return false;
            if (!q) return true;
            return (
                staff.name.toLowerCase().includes(q) ||
                (staff.employeeCode ?? "").toLowerCase().includes(q) ||
                (staff.phone ?? "").toLowerCase().includes(q) ||
                (staff.designation ?? "").toLowerCase().includes(q) ||
                (staff.department ?? "").toLowerCase().includes(q)
            );
        });
    }, [employees, statusFilter, departmentFilter, query]);

    const onboardingQueue = employees.filter(e => e.staff.status === "ONBOARDING");
    const offboardingQueue = employees.filter(e => e.staff.status === "NOTICE_PERIOD" || (e.staff.status === "TERMINATED" && !e.staff.finalSettlementPaid));

    const handleActivate = async (staff: HrStaffRecord) => {
        setActivatingId(staff.id);
        const res = await completeOnboarding(staff.id);
        setActivatingId(null);
        if (res.success) {
            toast.success(`${staff.name} activated`);
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    const kpis: Array<{ key: StatusFilter; label: string; count: number; icon: React.ComponentType<{ className?: string }>; tone: string }> = [
        { key: "ALL", label: "Total Workforce", count: counts.ALL, icon: Users, tone: "bg-slate-100 text-slate-700" },
        { key: "ACTIVE", label: "Active Staff", count: counts.ACTIVE, icon: UserCheck, tone: "bg-emerald-100 text-emerald-700" },
        { key: "ONBOARDING", label: "Onboarding", count: counts.ONBOARDING, icon: UserPlus, tone: "bg-amber-100 text-amber-700" },
        { key: "NOTICE_PERIOD", label: "Notice Period", count: counts.NOTICE_PERIOD, icon: Clock, tone: "bg-orange-100 text-orange-700" },
        { key: "TERMINATED", label: "Terminated", count: counts.TERMINATED, icon: UserX, tone: "bg-rose-100 text-rose-700" },
    ];

    return (
        <div className="p-2 md:p-6 max-w-7xl mx-auto w-full space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-slate-900 text-white rounded-xl shadow-sm">
                        <Briefcase className="h-6 w-6" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900">HR Portal</h1>
                        <p className="text-slate-500 text-sm">
                            Staff onboarding, lifecycle checklists, terminations, and full &amp; final settlements.
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link href="/staff">
                        <Button variant="outline" className="gap-2">
                            <UserCog className="h-4 w-4" /> Staff Directory
                        </Button>
                    </Link>
                    <Link href="/attendance">
                        <Button variant="outline" className="gap-2">
                            <Clock className="h-4 w-4" /> Attendance &amp; Salary
                        </Button>
                    </Link>
                    <OnboardStaffDialog defaultJoinedAt={today} />
                </div>
            </div>

            {/* KPI Filter Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {kpis.map(kpi => {
                    const Icon = kpi.icon;
                    const selected = statusFilter === kpi.key;
                    return (
                        <button
                            key={kpi.key}
                            type="button"
                            onClick={() => setStatusFilter(kpi.key)}
                            className={cn(
                                "text-left rounded-xl border bg-white p-4 transition-all hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900",
                                selected ? "border-slate-900 ring-1 ring-slate-900 shadow-sm" : "border-slate-200"
                            )}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                                <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg", kpi.tone)}>
                                    <Icon className="h-4 w-4" />
                                </span>
                            </div>
                            <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{kpi.count}</div>
                        </button>
                    );
                })}
            </div>

            {/* Action Queues: Onboarding & Offboarding / Termination */}
            {(onboardingQueue.length > 0 || offboardingQueue.length > 0) && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center justify-between text-base">
                                <span className="flex items-center gap-2">
                                    <UserPlus className="h-4 w-4 text-amber-600" />
                                    Onboarding Queue ({onboardingQueue.length})
                                </span>
                                <OnboardStaffDialog defaultJoinedAt={today} triggerVariant="outline" triggerSize="sm" triggerLabel="New Onboarding" />
                            </CardTitle>
                            <CardDescription>Staff completing documentation and induction checklists.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2.5">
                            {onboardingQueue.length === 0 ? (
                                <p className="text-sm text-slate-500 py-3">No pending onboardings right now.</p>
                            ) : (
                                onboardingQueue.map(({ staff, checklists }) => {
                                    const prog = checklistProgress(checklists.filter(c => c.phase === "ONBOARDING"));
                                    return (
                                        <div key={staff.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200/80 bg-amber-50/40 p-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <Link href={`/hr/${staff.id}`} className="font-semibold text-slate-900 hover:underline truncate">
                                                        {staff.name}
                                                    </Link>
                                                    {staff.employeeCode && (
                                                        <span className="text-[11px] font-mono text-slate-500">{staff.employeeCode}</span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-slate-500">
                                                    {[staff.department, staff.designation, `Joining ${formatDateKey(staff.joinedAt)}`].filter(Boolean).join(" · ")}
                                                </div>
                                                <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600">
                                                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-amber-200">
                                                        <div className="h-full bg-amber-600" style={{ width: `${prog.percent}%` }} />
                                                    </div>
                                                    <span className="tabular-nums">{prog.completed}/{prog.total} tasks</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <Link href={`/hr/${staff.id}`}>
                                                    <Button variant="outline" size="sm">Checklist</Button>
                                                </Link>
                                                <Button
                                                    size="sm"
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                                                    disabled={activatingId === staff.id}
                                                    onClick={() => handleActivate(staff)}
                                                >
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    {activatingId === staff.id ? "..." : "Activate"}
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <UserX className="h-4 w-4 text-rose-600" />
                                Offboarding &amp; Settlement Attention ({offboardingQueue.length})
                            </CardTitle>
                            <CardDescription>Staff on notice period or awaiting exit checklist / F&amp;F settlement.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2.5">
                            {offboardingQueue.length === 0 ? (
                                <p className="text-sm text-slate-500 py-3">No active notice periods or pending settlements.</p>
                            ) : (
                                offboardingQueue.map(({ staff, checklists }) => {
                                    const exitProg = checklistProgress(checklists.filter(c => c.phase === "TERMINATION"));
                                    return (
                                        <div key={staff.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-rose-200/80 bg-rose-50/40 p-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <Link href={`/hr/${staff.id}`} className="font-semibold text-slate-900 hover:underline truncate">
                                                        {staff.name}
                                                    </Link>
                                                    <HrStatusBadge status={staff.status} />
                                                </div>
                                                <div className="text-xs text-slate-600 mt-0.5">
                                                    {[
                                                        staff.terminatedAt ? `Exit: ${formatDateKey(staff.terminatedAt)}` : null,
                                                        staff.terminationType ? TERMINATION_TYPE_LABELS[staff.terminationType] : null,
                                                        exitProg.total > 0 ? `Exit tasks: ${exitProg.completed}/${exitProg.total}` : null,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(" · ")}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <Link href={`/hr/${staff.id}`}>
                                                    <Button variant="outline" size="sm">Manage Exit</Button>
                                                </Link>
                                                {staff.status === "NOTICE_PERIOD" && (
                                                    <TerminateStaffDialog staff={staff} defaultExitDate={today} triggerLabel="Finalize" />
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Search & Filters + Directory Table */}
            <Card className="overflow-hidden">
                <CardHeader className="border-b bg-slate-50/60 px-5 py-4 space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="text-lg">Staff Lifecycle Directory</CardTitle>
                            <CardDescription>
                                {filtered.length} of {employees.length} staff members shown. Click any name to open full onboarding, termination &amp; F&amp;F details.
                            </CardDescription>
                        </div>
                        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by lifecycle status">
                            {(["ALL", "ACTIVE", "ONBOARDING", "NOTICE_PERIOD", "TERMINATED"] as StatusFilter[]).map(tab => (
                                <button
                                    key={tab}
                                    type="button"
                                    role="tab"
                                    aria-selected={statusFilter === tab}
                                    onClick={() => setStatusFilter(tab)}
                                    className={cn(
                                        "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                                        statusFilter === tab
                                            ? "bg-slate-900 text-white"
                                            : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                                    )}
                                >
                                    {tab === "ALL" ? "All" : HR_STATUS_META[tab].label} ({counts[tab]})
                                </button>
                            ))}
                        </div>
                    </div>

                    <search>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="relative flex-1">
                                <label htmlFor={searchId} className="sr-only">Search staff by name, employee code, phone, or role</label>
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    id={searchId}
                                    type="search"
                                    value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    placeholder="Search by name, EMP code, phone, role..."
                                    spellCheck={false}
                                    className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                            <div className="sm:w-56">
                                <label htmlFor={deptId} className="sr-only">Filter by department</label>
                                <select
                                    id={deptId}
                                    value={departmentFilter}
                                    onChange={e => setDepartmentFilter(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                >
                                    <option value="ALL">All Departments</option>
                                    {DEPARTMENTS.map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                    <option value="Unassigned">Unassigned</option>
                                </select>
                            </div>
                        </div>
                    </search>
                </CardHeader>

                <CardContent className="p-0">
                    {filtered.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-center text-slate-500">
                            <Users className="h-10 w-10 text-slate-300 mb-3" />
                            <p className="font-medium text-slate-700">No matching staff records</p>
                            <p className="text-sm mt-1">
                                {employees.length === 0
                                    ? "Use Onboard Staff to add your first employee."
                                    : "Adjust your search or status filter."}
                            </p>
                        </div>
                    ) : (
                        <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="hr-table-wrapper">
                            <table className="hr-table text-sm">
                                <caption id={tableCaptionId} className="sr-only">
                                    Staff HR lifecycle directory with onboarding and termination controls
                                </caption>
                                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide border-b">
                                    <tr>
                                        <th scope="col" className="px-4 py-3 text-left font-medium bg-slate-50">Employee</th>
                                        <th scope="col" className="px-3 py-3 text-left font-medium bg-slate-50">Department &amp; Role</th>
                                        <th scope="col" className="px-3 py-3 text-left font-medium bg-slate-50">Type</th>
                                        <th scope="col" className="px-3 py-3 text-right font-medium bg-slate-50">Monthly Salary</th>
                                        <th scope="col" className="px-3 py-3 text-left font-medium bg-slate-50">Joined / Exit</th>
                                        <th scope="col" className="px-3 py-3 text-left font-medium bg-slate-50">Checklist</th>
                                        <th scope="col" className="px-3 py-3 text-left font-medium bg-slate-50">Status</th>
                                        <th scope="col" className="px-4 py-3 text-right font-medium bg-slate-50">Lifecycle Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filtered.map(({ staff, checklists }) => {
                                        const activePhase =
                                            staff.status === "NOTICE_PERIOD" || staff.status === "TERMINATED"
                                                ? "TERMINATION"
                                                : "ONBOARDING";
                                        const prog = checklistProgress(checklists.filter(c => c.phase === activePhase));

                                        return (
                                            <tr key={staff.id} className="hover:bg-slate-50/70">
                                                <th scope="row" className="px-4 py-3">
                                                    <div className="flex flex-col">
                                                        <div className="flex items-center gap-2">
                                                            <Link
                                                                href={`/hr/${staff.id}`}
                                                                className="font-semibold text-slate-900 hover:underline inline-flex items-center gap-1"
                                                            >
                                                                {staff.name}
                                                                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                                                            </Link>
                                                        </div>
                                                        <span className="text-xs text-slate-500 font-normal">
                                                            {[staff.employeeCode, staff.phone].filter(Boolean).join(" · ") || "No code/phone"}
                                                        </span>
                                                    </div>
                                                </th>
                                                <td data-label="Department & Role" className="px-3 py-3">
                                                    <div className="text-slate-900">{staff.designation || "—"}</div>
                                                    <div className="text-xs text-slate-500">{staff.department || "Unassigned"}</div>
                                                </td>
                                                <td data-label="Type" className="px-3 py-3 whitespace-nowrap text-slate-600">
                                                    {EMPLOYMENT_TYPE_LABELS[staff.employmentType]}
                                                </td>
                                                <td data-label="Monthly Salary" className="px-3 py-3 text-right tabular-nums whitespace-nowrap font-medium text-slate-900">
                                                    {formatRupees(staff.monthlySalary)}
                                                </td>
                                                <td data-label="Joined / Exit" className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                                                    <div>Joined: {formatDateKey(staff.joinedAt)}</div>
                                                    {staff.terminatedAt && (
                                                        <div className="text-rose-600 font-medium">
                                                            Exit: {formatDateKey(staff.terminatedAt)}
                                                        </div>
                                                    )}
                                                </td>
                                                <td data-label="Checklist" className="px-3 py-3 whitespace-nowrap">
                                                    {prog.total === 0 ? (
                                                        <span className="text-xs text-slate-400">—</span>
                                                    ) : (
                                                        <div className="flex items-center gap-2 justify-end sm:justify-start">
                                                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                                                                <div
                                                                    className={cn(
                                                                        "h-full",
                                                                        prog.percent === 100 ? "bg-emerald-600" : "bg-slate-700"
                                                                    )}
                                                                    style={{ width: `${prog.percent}%` }}
                                                                />
                                                            </div>
                                                            <span className="text-xs tabular-nums text-slate-600">
                                                                {prog.completed}/{prog.total}
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td data-label="Status" className="px-3 py-3">
                                                    <HrStatusBadge status={staff.status} />
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex flex-wrap justify-end gap-1.5">
                                                        <Link href={`/hr/${staff.id}`}>
                                                            <Button variant="ghost" size="sm">Profile</Button>
                                                        </Link>
                                                        {staff.status === "ONBOARDING" && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                                disabled={activatingId === staff.id}
                                                                onClick={() => handleActivate(staff)}
                                                            >
                                                                {activatingId === staff.id ? "..." : "Activate"}
                                                            </Button>
                                                        )}
                                                        {(staff.status === "ACTIVE" || staff.status === "NOTICE_PERIOD" || staff.status === "ONBOARDING") && (
                                                            <TerminateStaffDialog staff={staff} defaultExitDate={today} />
                                                        )}
                                                        {staff.status === "TERMINATED" && (
                                                            <RehireStaffDialog staff={staff} defaultJoinedAt={today} />
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Recent HR Lifecycle Activity */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Activity className="h-4 w-4 text-slate-600" />
                        Recent HR Lifecycle Activity
                    </CardTitle>
                    <CardDescription>Audit log of onboarding, activations, notice periods, terminations, and settlements.</CardDescription>
                </CardHeader>
                <CardContent>
                    {recentActivity.length === 0 ? (
                        <p className="text-sm text-slate-500">No HR activity recorded yet. Onboard or update a staff member to start the timeline.</p>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {recentActivity.map(item => (
                                <li key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2.5 text-sm">
                                    <div>
                                        <Link href={`/hr/${item.staffId}`} className="font-medium text-slate-900 hover:underline mr-1.5">
                                            {item.staffName}
                                        </Link>
                                        <span className="text-slate-600">{item.summary}</span>
                                    </div>
                                    <span className="text-xs text-slate-400 whitespace-nowrap">
                                        {item.actorName ? `${item.actorName} · ` : ""}
                                        {new Date(item.createdAt).toLocaleDateString("en-IN", {
                                            day: "numeric",
                                            month: "short",
                                            year: "numeric",
                                        })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
