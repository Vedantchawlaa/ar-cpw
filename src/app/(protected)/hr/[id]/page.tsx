import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, FileBadge, History, Phone, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { getHrStaffDetail } from "@/lib/actions/hr-actions";
import { EMPLOYMENT_TYPE_LABELS, TERMINATION_TYPE_LABELS } from "@/lib/hr-portal";
import { HrStatusBadge, formatDateKey, formatRupees } from "@/components/hr/HrStatusBadge";
import { OnboardStaffDialog } from "@/components/hr/OnboardStaffDialog";
import { TerminateStaffDialog } from "@/components/hr/TerminateStaffDialog";
import { RehireStaffDialog } from "@/components/hr/RehireStaffDialog";
import { HrChecklistPanel } from "@/components/hr/HrChecklistPanel";
import { FinalSettlementCard } from "@/components/hr/FinalSettlementCard";

export const dynamic = "force-dynamic";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function HrStaffDetailPage({ params }: PageProps) {
    const { id } = await params;
    const data = await getHrStaffDetail(id);
    if (!data) notFound();

    const { today, staff, checklists, auditLogs, payrollPreview, settlementEstimate } = data;
    const monthLabel = new Date(Date.UTC(payrollPreview.year, payrollPreview.month - 1, 1)).toLocaleString("en-IN", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });

    const showExitSection =
        staff.status === "NOTICE_PERIOD" ||
        staff.status === "TERMINATED" ||
        checklists.some(c => c.phase === "TERMINATION");

    return (
        <div className="p-2 md:p-6 max-w-6xl mx-auto w-full space-y-6">
            <Link href="/hr">
                <Button variant="ghost" size="sm" className="gap-2 text-slate-500 hover:text-slate-900 -ml-2">
                    <ArrowLeft className="h-4 w-4" /> Back to HR Portal
                </Button>
            </Link>

            {/* Profile Header */}
            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        {staff.employeeCode && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                                {staff.employeeCode}
                            </span>
                        )}
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{staff.name}</h1>
                        <HrStatusBadge status={staff.status} />
                    </div>
                    <p className="text-sm text-slate-500">
                        {[
                            staff.designation || "No designation",
                            staff.department || "Unassigned department",
                            EMPLOYMENT_TYPE_LABELS[staff.employmentType],
                            `Joined ${formatDateKey(staff.joinedAt)}`,
                        ].join(" · ")}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/attendance/${staff.id}`}>
                        <Button variant="outline" size="sm" className="gap-1.5">
                            <Clock className="h-4 w-4" /> Attendance &amp; Salary
                        </Button>
                    </Link>
                    <OnboardStaffDialog staff={staff} defaultJoinedAt={today} />
                    {staff.status !== "TERMINATED" ? (
                        <TerminateStaffDialog
                            staff={staff}
                            defaultExitDate={today}
                            estimatedSettlement={settlementEstimate.salaryBalanceDue}
                        />
                    ) : (
                        <RehireStaffDialog staff={staff} defaultJoinedAt={today} />
                    )}
                </div>
            </div>

            {/* Termination Banner if Notice Period or Terminated */}
            {(staff.status === "NOTICE_PERIOD" || staff.status === "TERMINATED") && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-rose-900">
                            <ShieldAlert className="h-4 w-4" />
                            {staff.status === "NOTICE_PERIOD"
                                ? `Serving Notice Period · Last Working Day: ${formatDateKey(staff.terminatedAt)}`
                                : `Terminated Effective ${formatDateKey(staff.terminatedAt)}`}
                        </div>
                        <span className="text-xs font-medium text-rose-800">
                            {staff.rehireEligible ? "Eligible for rehire" : "Not eligible for rehire"}
                        </span>
                    </div>
                    <div className="text-sm text-rose-900/90 space-y-1">
                        {staff.terminationType && (
                            <p>
                                <span className="font-medium">Separation Type:</span> {TERMINATION_TYPE_LABELS[staff.terminationType]}
                            </p>
                        )}
                        {staff.terminationReason && (
                            <p>
                                <span className="font-medium">Reason:</span> {staff.terminationReason}
                            </p>
                        )}
                        {staff.exitNotes && (
                            <p>
                                <span className="font-medium">Exit Notes:</span> {staff.exitNotes}
                            </p>
                        )}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Main Checklists & Settlement Column */}
                <div className="space-y-6 lg:col-span-2">
                    {showExitSection && (
                        <>
                            <FinalSettlementCard
                                staff={staff}
                                today={today}
                                estimate={settlementEstimate}
                                monthLabel={monthLabel}
                            />
                            <HrChecklistPanel
                                staffId={staff.id}
                                staffName={staff.name}
                                staffStatus={staff.status}
                                phase="TERMINATION"
                                items={checklists}
                            />
                        </>
                    )}

                    <HrChecklistPanel
                        staffId={staff.id}
                        staffName={staff.name}
                        staffStatus={staff.status}
                        phase="ONBOARDING"
                        items={checklists}
                    />
                </div>

                {/* Sidebar: Employee Profile & Audit Log */}
                <div className="space-y-6">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <CalendarDays className="h-4 w-4 text-slate-600" />
                                Compensation &amp; Shift
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-sm">
                            <InfoRow label="Monthly Salary" value={formatRupees(staff.monthlySalary)} />
                            <InfoRow label="Shift Window" value={`${staff.shiftStart} – ${staff.shiftEnd}`} />
                            <InfoRow
                                label="OT Rate / Hour"
                                value={staff.otRatePerHour != null ? formatRupees(staff.otRatePerHour) : "Auto"}
                            />
                            <InfoRow label="Current Month Earned" value={formatRupees(payrollPreview.payToDate)} />
                            <InfoRow label="Current Month Balance" value={formatRupees(payrollPreview.balance)} />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Phone className="h-4 w-4 text-slate-600" />
                                Contact &amp; Emergency
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-sm">
                            <InfoRow label="Phone" value={staff.phone || "—"} />
                            <InfoRow label="Email" value={staff.email || "—"} />
                            <InfoRow label="Address" value={staff.address || "—"} />
                            <InfoRow
                                label="Emergency Contact"
                                value={
                                    [staff.emergencyContactName, staff.emergencyContactPhone].filter(Boolean).join(" · ") || "—"
                                }
                            />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <FileBadge className="h-4 w-4 text-slate-600" />
                                KYC &amp; Bank Details
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-sm">
                            <InfoRow label="ID Proof Type" value={staff.idProofType || "—"} />
                            <InfoRow label="ID Number" value={staff.idProofNumber || "—"} />
                            <InfoRow label="Account Holder" value={staff.bankAccountName || "—"} />
                            <InfoRow label="Account Number" value={staff.bankAccountNumber || "—"} />
                            <InfoRow label="IFSC" value={staff.bankIfsc || "—"} />
                            {staff.notes && (
                                <div className="pt-2 border-t text-xs text-slate-600">
                                    <span className="font-semibold text-slate-700 block mb-0.5">HR Notes</span>
                                    {staff.notes}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <History className="h-4 w-4 text-slate-600" />
                                HR Audit Timeline
                            </CardTitle>
                            <CardDescription>Lifecycle events for {staff.name}.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {auditLogs.length === 0 ? (
                                <p className="text-sm text-slate-500">No HR events recorded yet.</p>
                            ) : (
                                <ol className="space-y-3 border-l border-slate-200 pl-3.5">
                                    {auditLogs.map(log => (
                                        <li key={log.id} className="relative text-xs space-y-0.5">
                                            <span className="absolute -left-[19px] top-1 h-2 w-2 rounded-full bg-slate-400" />
                                            <p className="font-medium text-slate-800">{log.summary}</p>
                                            <p className="text-slate-400">
                                                {log.actorName ? `${log.actorName} · ` : ""}
                                                {new Date(log.createdAt).toLocaleString("en-IN", {
                                                    day: "numeric",
                                                    month: "short",
                                                    year: "numeric",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </p>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}

function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-3">
            <span className="text-slate-500 shrink-0">{label}</span>
            <span className="text-right font-medium text-slate-900 break-all">{value}</span>
        </div>
    );
}
