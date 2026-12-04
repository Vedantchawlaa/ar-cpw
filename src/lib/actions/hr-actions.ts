"use server";

import { z } from "zod";
import db from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
    businessNow,
    calculateMonthlySalary,
    dateKeyToDate,
    daysInMonth,
    isValidDateKey,
    isValidTime,
    monthKey,
    salaryBalance,
    toDateKey,
} from "@/lib/staff-attendance";
import {
    CHECKLIST_PHASES,
    DEFAULT_ONBOARDING_CHECKLIST,
    DEFAULT_TERMINATION_CHECKLIST,
    EMPLOYMENT_TYPES,
    estimateFinalSettlement,
    isStaffActiveForStatus,
    nextEmployeeCode,
    TERMINATION_TYPES,
    type ChecklistPhase,
    type EmploymentType,
    type HrStatus,
    type TerminationType,
} from "@/lib/hr-portal";

interface AdminActor {
    id: string | null;
    name: string;
}

async function getAdminActor(): Promise<AdminActor | null> {
    const session = await auth();
    if (!session?.user) return null;
    const sessionRole = (session.user as { role?: string }).role;
    const actorName = session.user.name || session.user.email || "Admin";
    const actorId = session.user.id || null;

    if (sessionRole === "admin") return { id: actorId, name: actorName };
    if (session.user.email) {
        const dbUser = await db.user.findUnique({
            where: { email: session.user.email },
            select: { id: true, name: true, role: true },
        });
        if (dbUser?.role === "admin") {
            return { id: dbUser.id, name: dbUser.name || actorName };
        }
    }
    return null;
}

const UNAUTHORIZED = { success: false as const, error: "Unauthorized: Admin access required." };

const time = z.string().refine(isValidTime, "Use HH:mm time");
const dateKey = z.string().refine(isValidDateKey, "Invalid date");
const optionalShortText = z.string().trim().max(200).optional().transform(v => v || null);
const optionalLongText = z.string().trim().max(2000).optional().transform(v => v || null);
const optionalEmail = z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform(v => v || null)
    .refine(v => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email address");

const HrProfileSchema = z
    .object({
        employeeCode: z.string().trim().max(32).optional().transform(v => (v ? v.toUpperCase() : null)),
        name: z.string().trim().min(1, "Full name is required").max(100),
        email: optionalEmail,
        phone: optionalShortText,
        department: optionalShortText,
        designation: optionalShortText,
        employmentType: z.enum(EMPLOYMENT_TYPES).default("FULL_TIME"),
        monthlySalary: z.coerce.number().min(0, "Monthly salary cannot be negative"),
        shiftStart: time,
        shiftEnd: time,
        otRatePerHour: z
            .union([z.literal("").transform(() => null), z.null(), z.coerce.number().min(0, "OT rate cannot be negative")])
            .optional()
            .transform(v => v ?? null),
        joinedAt: dateKey,
        address: optionalLongText,
        emergencyContactName: optionalShortText,
        emergencyContactPhone: optionalShortText,
        idProofType: optionalShortText,
        idProofNumber: optionalShortText,
        bankAccountName: optionalShortText,
        bankAccountNumber: optionalShortText,
        bankIfsc: z.string().trim().max(20).optional().transform(v => (v ? v.toUpperCase() : null)),
        notes: optionalLongText,
    })
    .refine(s => s.shiftEnd > s.shiftStart, { message: "Shift end must be after shift start" });

const OnboardStaffSchema = HrProfileSchema.safeExtend({
    activateImmediately: z.boolean().default(false),
    seedDefaultChecklist: z.boolean().default(true),
    customTasks: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
});

export type HrProfileInput = z.input<typeof HrProfileSchema>;
export type OnboardStaffInput = z.input<typeof OnboardStaffSchema>;

const TerminationSchema = z.object({
    mode: z.enum(["NOTICE_PERIOD", "TERMINATE_NOW"]),
    lastWorkingDay: dateKey,
    terminationType: z.enum(TERMINATION_TYPES),
    terminationReason: z.string().trim().min(3, "Please provide a termination / exit reason").max(2000),
    exitNotes: optionalLongText,
    rehireEligible: z.boolean().default(true),
    finalSettlementAmount: z
        .union([z.literal("").transform(() => null), z.null(), z.coerce.number()])
        .optional()
        .transform(v => v ?? null),
    markSettlementPaid: z.boolean().default(false),
    recordAsSalaryPayment: z.boolean().default(false),
    seedExitChecklist: z.boolean().default(true),
});

export type TerminationInput = z.input<typeof TerminationSchema>;

const RehireSchema = z.object({
    joinedAt: dateKey,
    monthlySalary: z.coerce.number().min(0).optional(),
    department: optionalShortText,
    designation: optionalShortText,
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    startInOnboarding: z.boolean().default(false),
    note: optionalLongText,
});

export type RehireInput = z.input<typeof RehireSchema>;

function firstError(error: z.ZodError) {
    return error.issues[0]?.message ?? "Invalid input";
}

function revalidateHr(staffId?: string) {
    revalidatePath("/hr");
    revalidatePath("/staff");
    revalidatePath("/attendance");
    if (staffId) {
        revalidatePath(`/hr/${staffId}`);
        revalidatePath(`/attendance/${staffId}`);
    }
}

function serializeChecklistItem(item: {
    id: string;
    staffId: string;
    phase: string;
    category: string;
    title: string;
    completed: boolean;
    completedAt: Date | null;
    completedBy: string | null;
    notes: string | null;
    position: number;
}) {
    return {
        id: item.id,
        staffId: item.staffId,
        phase: item.phase as ChecklistPhase,
        category: item.category,
        title: item.title,
        completed: item.completed,
        completedAt: item.completedAt ? item.completedAt.toISOString() : null,
        completedBy: item.completedBy,
        notes: item.notes,
        position: item.position,
    };
}

function serializeAuditLog(log: {
    id: string;
    staffId: string;
    action: string;
    summary: string;
    actorName: string | null;
    createdAt: Date;
}) {
    return {
        id: log.id,
        staffId: log.staffId,
        action: log.action,
        summary: log.summary,
        actorName: log.actorName,
        createdAt: log.createdAt.toISOString(),
    };
}

function serializeHrStaff(s: {
    id: string;
    employeeCode: string | null;
    name: string;
    email: string | null;
    phone: string | null;
    department: string | null;
    designation: string | null;
    employmentType: string;
    status: string;
    monthlySalary: number;
    shiftStart: string;
    shiftEnd: string;
    otRatePerHour: number | null;
    joinedAt: Date;
    onboardedAt: Date | null;
    active: boolean;
    address: string | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    idProofType: string | null;
    idProofNumber: string | null;
    bankAccountName: string | null;
    bankAccountNumber: string | null;
    bankIfsc: string | null;
    notes: string | null;
    terminatedAt: Date | null;
    terminationType: string | null;
    terminationReason: string | null;
    exitNotes: string | null;
    finalSettlementAmount: number | null;
    finalSettlementPaid: boolean;
    rehireEligible: boolean;
}) {
    return {
        id: s.id,
        employeeCode: s.employeeCode,
        name: s.name,
        email: s.email,
        phone: s.phone,
        department: s.department,
        designation: s.designation,
        employmentType: (EMPLOYMENT_TYPES.includes(s.employmentType as EmploymentType)
            ? s.employmentType
            : "FULL_TIME") as EmploymentType,
        status: (s.status || (s.active ? "ACTIVE" : "TERMINATED")) as HrStatus,
        monthlySalary: s.monthlySalary,
        shiftStart: s.shiftStart,
        shiftEnd: s.shiftEnd,
        otRatePerHour: s.otRatePerHour,
        joinedAt: toDateKey(s.joinedAt),
        onboardedAt: s.onboardedAt ? s.onboardedAt.toISOString() : null,
        active: s.active,
        address: s.address,
        emergencyContactName: s.emergencyContactName,
        emergencyContactPhone: s.emergencyContactPhone,
        idProofType: s.idProofType,
        idProofNumber: s.idProofNumber,
        bankAccountName: s.bankAccountName,
        bankAccountNumber: s.bankAccountNumber,
        bankIfsc: s.bankIfsc,
        notes: s.notes,
        terminatedAt: s.terminatedAt ? toDateKey(s.terminatedAt) : null,
        terminationType: (s.terminationType as TerminationType | null) ?? null,
        terminationReason: s.terminationReason,
        exitNotes: s.exitNotes,
        finalSettlementAmount: s.finalSettlementAmount,
        finalSettlementPaid: s.finalSettlementPaid,
        rehireEligible: s.rehireEligible,
    };
}

export type HrStaffRecord = ReturnType<typeof serializeHrStaff>;
export type HrChecklistRecord = ReturnType<typeof serializeChecklistItem>;
export type HrAuditRecord = ReturnType<typeof serializeAuditLog>;

/** All staff with checklist summaries and recent HR audit trail for the HR Portal overview. */
export async function getHrDashboardData() {
    const actor = await getAdminActor();
    if (!actor) return null;

    const [staffRows, recentLogs] = await Promise.all([
        db.staff.findMany({
            include: {
                hrChecklists: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
                _count: { select: { attendance: true, payments: true } },
            },
            orderBy: [{ active: "desc" }, { joinedAt: "desc" }, { name: "asc" }],
        }),
        db.hrAuditLog.findMany({
            include: { staff: { select: { name: true, employeeCode: true } } },
            orderBy: { createdAt: "desc" },
            take: 15,
        }),
    ]);

    const today = businessNow().date;
    const employees = staffRows.map(s => ({
        staff: serializeHrStaff(s),
        checklists: s.hrChecklists.map(serializeChecklistItem),
        attendanceCount: s._count.attendance,
        paymentCount: s._count.payments,
    }));

    return {
        today,
        employees,
        recentActivity: recentLogs.map(log => ({
            ...serializeAuditLog(log),
            staffName: log.staff.name,
            employeeCode: log.staff.employeeCode,
        })),
    };
}

/** Full HR profile, checklists, audit history, and exit/F&F settlement calculation for one staff member. */
export async function getHrStaffDetail(staffId: string) {
    const actor = await getAdminActor();
    if (!actor) return null;

    const staff = await db.staff.findUnique({
        where: { id: staffId },
        include: {
            hrChecklists: { orderBy: [{ phase: "asc" }, { position: "asc" }, { createdAt: "asc" }] },
            hrAuditLogs: { orderBy: { createdAt: "desc" }, take: 50 },
        },
    });
    if (!staff) return null;

    const today = businessNow().date;
    const member = serializeHrStaff(staff);
    const refDate = member.terminatedAt ?? today;
    const [year, month] = refDate.split("-").map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 0));

    const [attendanceRows, paymentRows] = await Promise.all([
        db.staffAttendance.findMany({
            where: { staffId, date: { gte: start, lte: end } },
            orderBy: { date: "asc" },
        }),
        db.staffPayment.findMany({
            where: { staffId, year, month },
            orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
        }),
    ]);

    const attendanceRecords = attendanceRows.map(r => ({
        date: toDateKey(r.date),
        status: r.status,
        punchIn: r.punchIn,
        punchOut: r.punchOut,
    }));

    const first = `${monthKey(year, month)}-01`;
    const last = `${monthKey(year, month)}-${String(daysInMonth(year, month)).padStart(2, "0")}`;
    const upperBound = member.terminatedAt && member.terminatedAt < last ? member.terminatedAt : last;
    const summary = calculateMonthlySalary(
        staff.monthlySalary,
        year,
        month,
        attendanceRecords,
        {
            countFrom: member.joinedAt > first ? member.joinedAt : first,
            countTo: today < upperBound ? today : upperBound,
            joinedAt: member.joinedAt,
            terminatedAt: member.terminatedAt,
        },
        { shiftStart: member.shiftStart, shiftEnd: member.shiftEnd, ratePerHour: member.otRatePerHour }
    );
    const balance = salaryBalance(summary.netSalary, paymentRows, summary.netToDate);

    const settlementSummary = calculateMonthlySalary(
        staff.monthlySalary,
        year,
        month,
        attendanceRecords,
        {
            joinedAt: member.joinedAt,
            terminatedAt: refDate,
            countTo: refDate,
        },
        { shiftStart: member.shiftStart, shiftEnd: member.shiftEnd, ratePerHour: member.otRatePerHour }
    );
    const settlementEstimate = estimateFinalSettlement({
        summary: settlementSummary,
        payments: paymentRows,
    });

    return {
        today,
        staff: member,
        checklists: staff.hrChecklists.map(serializeChecklistItem),
        auditLogs: staff.hrAuditLogs.map(serializeAuditLog),
        payrollPreview: {
            year,
            month,
            summary,
            ...balance,
        },
        settlementEstimate,
    };
}

/** Onboards a new staff member (either in ONBOARDING workflow or activated immediately). */
export async function onboardStaff(input: OnboardStaffInput) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;
    const parsed = OnboardStaffSchema.safeParse(input);
    if (!parsed.success) return { success: false as const, error: firstError(parsed.error) };

    const data = parsed.data;
    const status: HrStatus = data.activateImmediately ? "ACTIVE" : "ONBOARDING";
    const active = isStaffActiveForStatus(status);

    try {
        const created = await db.$transaction(async tx => {
            let employeeCode = data.employeeCode;
            if (!employeeCode) {
                const existing = await tx.staff.findMany({ select: { employeeCode: true } });
                employeeCode = nextEmployeeCode(existing.map(e => e.employeeCode));
            } else {
                const clash = await tx.staff.findUnique({ where: { employeeCode }, select: { id: true } });
                if (clash) {
                    throw new Error(`DUPLICATE_CODE:${employeeCode}`);
                }
            }

            const staff = await tx.staff.create({
                data: {
                    employeeCode,
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    department: data.department,
                    designation: data.designation,
                    employmentType: data.employmentType,
                    status,
                    active,
                    monthlySalary: data.monthlySalary,
                    shiftStart: data.shiftStart,
                    shiftEnd: data.shiftEnd,
                    otRatePerHour: data.otRatePerHour,
                    joinedAt: dateKeyToDate(data.joinedAt),
                    onboardedAt: data.activateImmediately ? new Date() : null,
                    address: data.address,
                    emergencyContactName: data.emergencyContactName,
                    emergencyContactPhone: data.emergencyContactPhone,
                    idProofType: data.idProofType,
                    idProofNumber: data.idProofNumber,
                    bankAccountName: data.bankAccountName,
                    bankAccountNumber: data.bankAccountNumber,
                    bankIfsc: data.bankIfsc,
                    notes: data.notes,
                },
            });

            const checklistItems: Array<{
                staffId: string;
                phase: ChecklistPhase;
                category: string;
                title: string;
                completed: boolean;
                completedAt: Date | null;
                completedBy: string | null;
                position: number;
            }> = [];

            if (data.seedDefaultChecklist) {
                DEFAULT_ONBOARDING_CHECKLIST.forEach((item, idx) => {
                    checklistItems.push({
                        staffId: staff.id,
                        phase: "ONBOARDING",
                        category: item.category,
                        title: item.title,
                        completed: false,
                        completedAt: null,
                        completedBy: null,
                        position: idx,
                    });
                });
            }

            if (data.customTasks && data.customTasks.length > 0) {
                const basePos = checklistItems.length;
                data.customTasks.forEach((title, idx) => {
                    checklistItems.push({
                        staffId: staff.id,
                        phase: "ONBOARDING",
                        category: "Custom",
                        title,
                        completed: false,
                        completedAt: null,
                        completedBy: null,
                        position: basePos + idx,
                    });
                });
            }

            if (checklistItems.length > 0) {
                await tx.hrChecklistItem.createMany({ data: checklistItems });
            }

            await tx.hrAuditLog.create({
                data: {
                    staffId: staff.id,
                    action: data.activateImmediately ? "ONBOARDING_COMPLETED" : "ONBOARDING_STARTED",
                    summary: data.activateImmediately
                        ? `Onboarded and activated ${staff.name} (${employeeCode}) as ${data.designation || "Staff"}.`
                        : `Started onboarding workflow for ${staff.name} (${employeeCode}) with ${checklistItems.length} checklist tasks.`,
                    actorId: actor.id,
                    actorName: actor.name,
                    details: {
                        employeeCode,
                        department: data.department,
                        designation: data.designation,
                        employmentType: data.employmentType,
                        joinedAt: data.joinedAt,
                    },
                },
            });

            return staff;
        });

        revalidateHr(created.id);
        return { success: true as const, staffId: created.id, employeeCode: created.employeeCode };
    } catch (error: unknown) {
        if (error instanceof Error && error.message.startsWith("DUPLICATE_CODE:")) {
            const code = error.message.replace("DUPLICATE_CODE:", "");
            return { success: false as const, error: `Employee code ${code} is already assigned to another staff member.` };
        }
        console.error("Failed to onboard staff:", error);
        return { success: false as const, error: "Failed to onboard staff member." };
    }
}

export async function updateHrProfile(staffId: string, input: HrProfileInput) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;
    const parsed = HrProfileSchema.safeParse(input);
    if (!parsed.success) return { success: false as const, error: firstError(parsed.error) };

    const data = parsed.data;
    try {
        await db.$transaction(async tx => {
            if (data.employeeCode) {
                const clash = await tx.staff.findFirst({
                    where: { employeeCode: data.employeeCode, id: { not: staffId } },
                    select: { id: true },
                });
                if (clash) {
                    throw new Error(`DUPLICATE_CODE:${data.employeeCode}`);
                }
            }

            await tx.staff.update({
                where: { id: staffId },
                data: {
                    employeeCode: data.employeeCode ?? undefined,
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    department: data.department,
                    designation: data.designation,
                    employmentType: data.employmentType,
                    monthlySalary: data.monthlySalary,
                    shiftStart: data.shiftStart,
                    shiftEnd: data.shiftEnd,
                    otRatePerHour: data.otRatePerHour,
                    joinedAt: dateKeyToDate(data.joinedAt),
                    address: data.address,
                    emergencyContactName: data.emergencyContactName,
                    emergencyContactPhone: data.emergencyContactPhone,
                    idProofType: data.idProofType,
                    idProofNumber: data.idProofNumber,
                    bankAccountName: data.bankAccountName,
                    bankAccountNumber: data.bankAccountNumber,
                    bankIfsc: data.bankIfsc,
                    notes: data.notes,
                },
            });

            await tx.hrAuditLog.create({
                data: {
                    staffId,
                    action: "PROFILE_UPDATED",
                    summary: `Updated HR profile details for ${data.name}.`,
                    actorId: actor.id,
                    actorName: actor.name,
                },
            });
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error: unknown) {
        if (error instanceof Error && error.message.startsWith("DUPLICATE_CODE:")) {
            const code = error.message.replace("DUPLICATE_CODE:", "");
            return { success: false as const, error: `Employee code ${code} is already in use.` };
        }
        console.error("Failed to update HR profile:", error);
        return { success: false as const, error: "Failed to update HR profile." };
    }
}

export async function completeOnboarding(staffId: string) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;

    try {
        await db.$transaction(async tx => {
            const staff = await tx.staff.findUnique({ where: { id: staffId }, select: { name: true, status: true } });
            if (!staff) throw new Error("NOT_FOUND");

            await tx.staff.update({
                where: { id: staffId },
                data: {
                    status: "ACTIVE",
                    active: true,
                    onboardedAt: new Date(),
                },
            });

            await tx.hrAuditLog.create({
                data: {
                    staffId,
                    action: "ONBOARDING_COMPLETED",
                    summary: `Completed onboarding and activated ${staff.name} for daily attendance & payroll.`,
                    actorId: actor.id,
                    actorName: actor.name,
                },
            });
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to complete onboarding:", error);
        return { success: false as const, error: "Failed to complete onboarding." };
    }
}

export async function seedChecklistPhase(staffId: string, phase: ChecklistPhase) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;
    if (!CHECKLIST_PHASES.includes(phase)) return { success: false as const, error: "Invalid checklist phase" };

    try {
        const existingCount = await db.hrChecklistItem.count({ where: { staffId, phase } });
        if (existingCount > 0) return { success: true as const };

        const template = phase === "ONBOARDING" ? DEFAULT_ONBOARDING_CHECKLIST : DEFAULT_TERMINATION_CHECKLIST;
        await db.hrChecklistItem.createMany({
            data: template.map((item, idx) => ({
                staffId,
                phase,
                category: item.category,
                title: item.title,
                position: idx,
            })),
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to seed checklist:", error);
        return { success: false as const, error: "Failed to create checklist items." };
    }
}

export async function toggleChecklistItem(itemId: string, completed: boolean, notes?: string | null) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;

    try {
        const updated = await db.hrChecklistItem.update({
            where: { id: itemId },
            data: {
                completed,
                completedAt: completed ? new Date() : null,
                completedBy: completed ? actor.name : null,
                ...(notes !== undefined ? { notes: notes?.trim() || null } : {}),
            },
        });

        revalidateHr(updated.staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to update checklist item:", error);
        return { success: false as const, error: "Failed to update checklist item." };
    }
}

export async function addChecklistItem(staffId: string, phase: ChecklistPhase, category: string, title: string) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;

    const cleanTitle = title.trim().slice(0, 200);
    const cleanCategory = category.trim().slice(0, 80) || "Custom";
    if (!cleanTitle) return { success: false as const, error: "Task title is required." };
    if (!CHECKLIST_PHASES.includes(phase)) return { success: false as const, error: "Invalid phase." };

    try {
        const count = await db.hrChecklistItem.count({ where: { staffId, phase } });
        await db.hrChecklistItem.create({
            data: {
                staffId,
                phase,
                category: cleanCategory,
                title: cleanTitle,
                position: count,
            },
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to add checklist item:", error);
        return { success: false as const, error: "Failed to add checklist task." };
    }
}

export async function deleteChecklistItem(itemId: string) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;

    try {
        const deleted = await db.hrChecklistItem.delete({ where: { id: itemId } });
        revalidateHr(deleted.staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to delete checklist item:", error);
        return { success: false as const, error: "Failed to remove checklist task." };
    }
}

/** Places staff on Notice Period or terminates them immediately with F&F settlement & exit checklist. */
export async function terminateStaff(staffId: string, input: TerminationInput) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;
    const parsed = TerminationSchema.safeParse(input);
    if (!parsed.success) return { success: false as const, error: firstError(parsed.error) };

    const data = parsed.data;
    const targetStatus: HrStatus = data.mode === "NOTICE_PERIOD" ? "NOTICE_PERIOD" : "TERMINATED";
    const active = isStaffActiveForStatus(targetStatus);

    try {
        await db.$transaction(async tx => {
            const staff = await tx.staff.findUnique({ where: { id: staffId } });
            if (!staff) throw new Error("NOT_FOUND");
            if (data.lastWorkingDay < toDateKey(staff.joinedAt)) {
                throw new Error("EXIT_BEFORE_JOIN");
            }

            await tx.staff.update({
                where: { id: staffId },
                data: {
                    status: targetStatus,
                    active,
                    terminatedAt: dateKeyToDate(data.lastWorkingDay),
                    terminationType: data.terminationType,
                    terminationReason: data.terminationReason,
                    exitNotes: data.exitNotes,
                    rehireEligible: data.rehireEligible,
                    finalSettlementAmount: data.finalSettlementAmount,
                    finalSettlementPaid: data.mode === "TERMINATE_NOW" ? data.markSettlementPaid : false,
                },
            });

            if (data.seedExitChecklist) {
                const existingExitCount = await tx.hrChecklistItem.count({
                    where: { staffId, phase: "TERMINATION" },
                });
                if (existingExitCount === 0) {
                    await tx.hrChecklistItem.createMany({
                        data: DEFAULT_TERMINATION_CHECKLIST.map((item, idx) => ({
                            staffId,
                            phase: "TERMINATION",
                            category: item.category,
                            title: item.title,
                            position: idx,
                        })),
                    });
                }
            }

            if (
                data.mode === "TERMINATE_NOW" &&
                data.markSettlementPaid &&
                data.recordAsSalaryPayment &&
                data.finalSettlementAmount &&
                data.finalSettlementAmount > 0
            ) {
                const [year, month] = data.lastWorkingDay.split("-").map(Number);
                await tx.staffPayment.create({
                    data: {
                        staffId,
                        year,
                        month,
                        type: "PAYMENT",
                        amount: data.finalSettlementAmount,
                        paidOn: dateKeyToDate(data.lastWorkingDay),
                        note: "Full & Final settlement on termination",
                    },
                });
            }

            await tx.hrAuditLog.create({
                data: {
                    staffId,
                    action: data.mode === "NOTICE_PERIOD" ? "TERMINATION_INITIATED" : "TERMINATED",
                    summary:
                        data.mode === "NOTICE_PERIOD"
                            ? `Placed ${staff.name} on notice period (last working day: ${data.lastWorkingDay}).`
                            : `Terminated ${staff.name} effective ${data.lastWorkingDay} (${data.terminationType.replace(/_/g, " ").toLowerCase()}).`,
                    actorId: actor.id,
                    actorName: actor.name,
                    details: {
                        lastWorkingDay: data.lastWorkingDay,
                        terminationType: data.terminationType,
                        rehireEligible: data.rehireEligible,
                        finalSettlementAmount: data.finalSettlementAmount,
                    },
                },
            });
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error: unknown) {
        if (error instanceof Error && error.message === "EXIT_BEFORE_JOIN") {
            return { success: false as const, error: "Last working day cannot be before the staff member's joining date." };
        }
        console.error("Failed to terminate staff:", error);
        return { success: false as const, error: "Failed to process termination." };
    }
}

export async function markFinalSettlementPaid(
    staffId: string,
    amount: number,
    paidOn: string,
    recordAsSalaryPayment: boolean,
    note?: string | null
) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;
    if (!isValidDateKey(paidOn)) return { success: false as const, error: "Invalid settlement payment date." };
    if (!Number.isFinite(amount) || amount < 0) return { success: false as const, error: "Settlement amount cannot be negative." };

    try {
        await db.$transaction(async tx => {
            const staff = await tx.staff.findUnique({ where: { id: staffId }, select: { name: true } });
            if (!staff) throw new Error("NOT_FOUND");

            await tx.staff.update({
                where: { id: staffId },
                data: {
                    finalSettlementAmount: amount,
                    finalSettlementPaid: true,
                },
            });

            if (recordAsSalaryPayment && amount > 0) {
                const [year, month] = paidOn.split("-").map(Number);
                await tx.staffPayment.create({
                    data: {
                        staffId,
                        year,
                        month,
                        type: "PAYMENT",
                        amount,
                        paidOn: dateKeyToDate(paidOn),
                        note: note?.trim() || "Full & Final settlement",
                    },
                });
            }

            await tx.hrAuditLog.create({
                data: {
                    staffId,
                    action: "SETTLEMENT_PAID",
                    summary: `Marked Full & Final settlement (₹${amount.toLocaleString("en-IN")}) as paid for ${staff.name}.`,
                    actorId: actor.id,
                    actorName: actor.name,
                    details: { amount, paidOn, recordAsSalaryPayment },
                },
            });
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to mark F&F settlement paid:", error);
        return { success: false as const, error: "Failed to record settlement." };
    }
}

export async function rehireStaff(staffId: string, input: RehireInput) {
    const actor = await getAdminActor();
    if (!actor) return UNAUTHORIZED;
    const parsed = RehireSchema.safeParse(input);
    if (!parsed.success) return { success: false as const, error: firstError(parsed.error) };

    const data = parsed.data;
    const status: HrStatus = data.startInOnboarding ? "ONBOARDING" : "ACTIVE";
    const active = isStaffActiveForStatus(status);

    try {
        await db.$transaction(async tx => {
            const staff = await tx.staff.findUnique({ where: { id: staffId } });
            if (!staff) throw new Error("NOT_FOUND");

            await tx.staff.update({
                where: { id: staffId },
                data: {
                    status,
                    active,
                    joinedAt: dateKeyToDate(data.joinedAt),
                    ...(data.monthlySalary !== undefined ? { monthlySalary: data.monthlySalary } : {}),
                    ...(data.department !== undefined ? { department: data.department } : {}),
                    ...(data.designation !== undefined ? { designation: data.designation } : {}),
                    ...(data.employmentType !== undefined ? { employmentType: data.employmentType } : {}),
                    terminatedAt: null,
                    terminationType: null,
                    terminationReason: null,
                    exitNotes: null,
                    finalSettlementAmount: null,
                    finalSettlementPaid: false,
                    onboardedAt: data.startInOnboarding ? null : new Date(),
                },
            });

            if (data.startInOnboarding) {
                await tx.hrChecklistItem.deleteMany({ where: { staffId, phase: "ONBOARDING" } });
                await tx.hrChecklistItem.createMany({
                    data: DEFAULT_ONBOARDING_CHECKLIST.map((item, idx) => ({
                        staffId,
                        phase: "ONBOARDING",
                        category: item.category,
                        title: item.title,
                        position: idx,
                    })),
                });
            }

            await tx.hrAuditLog.create({
                data: {
                    staffId,
                    action: "REACTIVATED",
                    summary: `Rehired / reactivated ${staff.name} effective ${data.joinedAt}${data.note ? ` — ${data.note}` : ""}.`,
                    actorId: actor.id,
                    actorName: actor.name,
                    details: { joinedAt: data.joinedAt, status },
                },
            });
        });

        revalidateHr(staffId);
        return { success: true as const };
    } catch (error) {
        console.error("Failed to rehire staff:", error);
        return { success: false as const, error: "Failed to reactivate staff member." };
    }
}
