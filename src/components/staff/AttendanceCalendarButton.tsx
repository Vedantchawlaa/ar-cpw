"use client";

import { useState } from "react";
import { CalendarDays, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { getAttendanceCalendar } from "@/lib/actions/staff-actions";

/** One click: downloads the month's attendance calendar PDF (all staff, or one person). */
export function AttendanceCalendarButton({ year, month, staffId, label = "Download calendar", iconOnly, staffName }: { year: number; month: number; staffId?: string; label?: string; iconOnly?: boolean; staffName?: string }) {
    const [busy, setBusy] = useState(false);

    const download = async () => {
        setBusy(true);
        try {
            const data = await getAttendanceCalendar(year, month, staffId);
            if (!data) return alert("Only an admin can download attendance.");
            if (data.staff.length === 0) return alert("No staff were employed in this month.");
            const { downloadAttendanceCalendarPdf } = await import("@/lib/attendance-calendar-pdf");
            await downloadAttendanceCalendarPdf(data);
        } catch (err) {
            console.error(err);
            alert("Could not create the attendance calendar.");
        } finally {
            setBusy(false);
        }
    };

    if (iconOnly) {
        const title = `Download ${staffName ? `${staffName}'s ` : ""}attendance calendar`;
        return (
            <Button type="button" variant="outline" size="sm" onClick={download} disabled={busy} title={title} aria-label={title} className="px-2.5">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
            </Button>
        );
    }

    return (
        <Button type="button" variant="outline" size="sm" onClick={download} disabled={busy} className="gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarDays className="h-4 w-4" />}
            {busy ? "Preparing..." : label}
        </Button>
    );
}
