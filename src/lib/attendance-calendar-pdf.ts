// Builds the Attendance Calendar PDF (A4 portrait) in the browser with jsPDF:
// a summary page for all staff, then one month calendar per staff member
// showing each day as present / absent / half day / company leave / Sunday off.
// Day rules come from calendarDayKind, the same ones the salary sheet uses.

import type { jsPDF as JsPDF } from "jspdf";
import type { AttendanceCalendarData } from "@/lib/actions/staff-actions";
import { loadPdfLogo } from "@/lib/pdf-logo";
import { CALENDAR_MARKS, calendarDayKind, daysInMonth, monthDateKeys, type CalendarDayKind } from "@/lib/staff-attendance";

type RGB = [number, number, number];
const M = 12;
const PAGE_W = 210;
const PAGE_H = 297;
const DARK: RGB = [30, 41, 59];
const GREY: RGB = [100, 116, 139];
const LINE: RGB = [203, 213, 225];
const BLUE: RGB = [41, 128, 185];

const KIND_STYLE: Record<CalendarDayKind, { fill: RGB; text: RGB }> = {
    PRESENT: { fill: [187, 247, 208], text: [21, 128, 61] },
    PRESENT_UNMARKED: { fill: [187, 247, 208], text: [21, 128, 61] }, // shown exactly like Present
    HALF_DAY: { fill: [254, 240, 138], text: [161, 98, 7] },
    LEAVE: { fill: [254, 202, 202], text: [185, 28, 28] },
    COMPANY_LEAVE: { fill: [191, 219, 254], text: [29, 78, 216] },
    SUNDAY_OFF: { fill: [226, 232, 240], text: [100, 116, 139] },
    NOT_JOINED: { fill: [248, 250, 252], text: [148, 163, 184] },
    EXITED: { fill: [248, 250, 252], text: [148, 163, 184] },
    UPCOMING: { fill: [255, 255, 255], text: [148, 163, 184] },
};
const LEGEND_TEXT: Partial<Record<CalendarDayKind, string>> = {
    PRESENT: "Present",
    LEAVE: "Absent",
    HALF_DAY: "Half day",
    COMPANY_LEAVE: "Holiday (paid)",
    SUNDAY_OFF: "Sunday off",
};

const monthName = (year: number, month: number) =>
    new Date(Date.UTC(year, month - 1, 1)).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
// Helvetica cannot draw these; swap them for plain equivalents
const safe = (s: string) => s.replace(/₹/g, "Rs.").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
const fmt = (n: number) => String(parseFloat(n.toFixed(1)));

/** Present / absent / ... totals for one person, as shown on the calendar. */
function totals(p: AttendanceCalendarData["staff"][number]) {
    const s = p.summary;
    return {
        present: s.present,
        absent: s.leaves,
        halfDays: s.halfDays,
        companyLeaves: s.companyLeaves,
        sundaysWorked: s.sundaysWorked,
        // Days worked, a half day counting as half
        daysWorked: s.present + s.halfDays * 0.5,
    };
}

export async function downloadAttendanceCalendarPdf(data: AttendanceCalendarData) {
    const jspdfModule = await import("jspdf");
    const jsPDF = jspdfModule.jsPDF ?? jspdfModule.default;
    const autotableModule = await import("jspdf-autotable");
    const autoTable = autotableModule.autoTable ?? autotableModule.default;
    const logo = await loadPdfLogo();
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const title = monthName(data.year, data.month);
    const lastDay = `${data.year}-${String(data.month).padStart(2, "0")}-${String(daysInMonth(data.year, data.month)).padStart(2, "0")}`;
    const asOf = data.today < lastDay ? data.today : null; // month still running

    const header = (kicker: string, heading: string, sub: string) => {
        if (logo) doc.addImage(logo.base64, "PNG", PAGE_W - M - logo.w, 10, logo.w, logo.h);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(...GREY);
        doc.text(kicker, M, 15);
        doc.setFontSize(19);
        doc.setTextColor(...DARK);
        doc.text(safe(heading), M, 24);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(...GREY);
        doc.text(safe(sub), M, 30);
    };

    // ── Summary page (only when there is more than one person) ───────────
    let firstPage = true;
    if (data.staff.length > 1) {
        firstPage = false;
        header("ATTENDANCE CALENDAR", title, `${data.staff.length} staff${asOf ? `  |  Counted up to ${asOf}` : ""}`);
        const rows = data.staff.map((p) => {
            const t = totals(p);
            return [p.staff.name + (p.staff.designation ? `\n${p.staff.designation}` : ""), fmt(t.present), fmt(t.absent), fmt(t.halfDays), fmt(t.companyLeaves), fmt(t.sundaysWorked), fmt(t.daysWorked)];
        });
        autoTable(doc, {
            startY: 36,
            theme: "grid",
            margin: { left: M, right: M, bottom: 16 },
            head: [["Staff", "Present", "Absent", "Half day", "Company leave", "Sundays worked", "Days worked"]],
            body: rows.map((r) => r.map(safe)),
            styles: { font: "helvetica", fontSize: 9, cellPadding: 2, textColor: DARK, lineColor: LINE, lineWidth: 0.15, valign: "middle" },
            headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
            columnStyles: {
                0: { cellWidth: 52 },
                1: { halign: "center", textColor: KIND_STYLE.PRESENT.text, fontStyle: "bold" },
                2: { halign: "center", textColor: KIND_STYLE.LEAVE.text, fontStyle: "bold" },
                3: { halign: "center", textColor: KIND_STYLE.HALF_DAY.text },
                4: { halign: "center", textColor: KIND_STYLE.COMPANY_LEAVE.text },
                5: { halign: "center" },
                6: { halign: "center", fontStyle: "bold" },
            },
        });
        const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
        note(doc, y, "Absent = leave asked by staff (salary deducted). Holiday = company leave (paid). Days worked = present + half days x 0.5. One calendar per staff member follows.");
    }

    // ── One calendar page per person ─────────────────────────────────────
    const keys = monthDateKeys(data.year, data.month);
    const firstWeekday = new Date(`${keys[0]}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    const weeks = Math.ceil((firstWeekday + keys.length) / 7);
    const GRID_TOP = 66;
    const CELL_W = (PAGE_W - 2 * M) / 7;
    const CELL_H = Math.min(30, (PAGE_H - GRID_TOP - 40) / weeks);

    for (const p of data.staff) {
        if (!firstPage) doc.addPage();
        firstPage = false;
        const t = totals(p);
        header(
            `ATTENDANCE  |  ${title.toUpperCase()}`,
            p.staff.name,
            [p.staff.designation, `Shift ${p.staff.shiftStart}-${p.staff.shiftEnd}`, p.staff.joinedAt.slice(0, 7) === keys[0].slice(0, 7) ? `Joined ${p.staff.joinedAt}` : "", asOf ? `Up to ${asOf}` : ""]
                .filter(Boolean)
                .join("  |  "),
        );

        // Totals boxes
        const boxes: { label: string; value: string; kind: CalendarDayKind | null }[] = [
            { label: "Present", value: fmt(t.present), kind: "PRESENT" },
            { label: "Absent", value: fmt(t.absent), kind: "LEAVE" },
            { label: "Half day", value: fmt(t.halfDays), kind: "HALF_DAY" },
            { label: "Holiday", value: fmt(t.companyLeaves), kind: "COMPANY_LEAVE" },
            { label: "Sundays worked", value: fmt(t.sundaysWorked), kind: null },
            { label: "Days worked", value: fmt(t.daysWorked), kind: null },
        ];
        const BOX_W = (PAGE_W - 2 * M - 5 * 2.5) / 6;
        boxes.forEach((b, i) => {
            const x = M + i * (BOX_W + 2.5);
            const style = b.kind ? KIND_STYLE[b.kind] : { fill: [241, 245, 249] as RGB, text: DARK };
            doc.setFillColor(...style.fill);
            doc.roundedRect(x, 36, BOX_W, 18, 1.5, 1.5, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(15);
            doc.setTextColor(...style.text);
            doc.text(b.value, x + BOX_W / 2, 45, { align: "center" });
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            doc.text(b.label, x + BOX_W / 2, 51, { align: "center" });
        });

        // Weekday header
        ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((d, i) => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.5);
            doc.setTextColor(...(i === 0 ? ([185, 28, 28] as RGB) : GREY));
            doc.text(d, M + i * CELL_W + CELL_W / 2, GRID_TOP - 2.5, { align: "center" });
        });

        // Day cells
        const byDate = new Map(p.records.map((r) => [r.date, r]));
        keys.forEach((date, i) => {
            const slot = firstWeekday + i;
            const x = M + (slot % 7) * CELL_W;
            const y = GRID_TOP + Math.floor(slot / 7) * CELL_H;
            const record = byDate.get(date);
            const kind = calendarDayKind(date, record, { joinedAt: p.staff.joinedAt, terminatedAt: p.staff.terminatedAt, today: data.today });
            const style = KIND_STYLE[kind];
            doc.setFillColor(...style.fill);
            doc.setDrawColor(...LINE);
            doc.setLineWidth(0.2);
            doc.rect(x, y, CELL_W, CELL_H, "FD");
            if (date === data.today) {
                doc.setDrawColor(...BLUE);
                doc.setLineWidth(0.7);
                doc.rect(x + 0.4, y + 0.4, CELL_W - 0.8, CELL_H - 0.8, "S");
            }
            doc.setFont("helvetica", "bold");
            doc.setFontSize(10);
            doc.setTextColor(...DARK);
            doc.text(String(i + 1), x + 2, y + 5);
            const { mark } = CALENDAR_MARKS[kind];
            if (mark) {
                doc.setFontSize(16);
                doc.setTextColor(...style.text);
                doc.text(mark, x + CELL_W / 2, y + CELL_H / 2 + 3, { align: "center" });
            }
            if (record?.punchIn || record?.punchOut) {
                doc.setFont("helvetica", "normal");
                doc.setFontSize(6.5);
                doc.setTextColor(...GREY);
                doc.text(`${record.punchIn || "--"} - ${record.punchOut || "--"}`, x + CELL_W / 2, y + CELL_H - 2.5, { align: "center" });
            }
        });

        // Legend
        let lx = M;
        const ly = GRID_TOP + weeks * CELL_H + 6;
        (["PRESENT", "LEAVE", "HALF_DAY", "COMPANY_LEAVE", "SUNDAY_OFF"] as CalendarDayKind[]).forEach((k) => {
            const s = KIND_STYLE[k];
            const mark = CALENDAR_MARKS[k].mark;
            doc.setFillColor(...s.fill);
            doc.setDrawColor(...LINE);
            doc.rect(lx, ly - 3.6, 8, 5, "FD");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7.5);
            doc.setTextColor(...s.text);
            doc.text(mark, lx + 4, ly, { align: "center" });
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(...DARK);
            const label = LEGEND_TEXT[k] ?? "";
            doc.text(label, lx + 9.5, ly);
            lx += 9.5 + doc.getTextWidth(label) + 6;
        });
        note(doc, ly + 6, "Times under a date are punch in - punch out.");
    }

    // Footer
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(...GREY);
        doc.text(`Attendance - ${title}`, M, PAGE_H - 8);
        doc.text(`Printed ${data.today}  |  Page ${i} of ${pages}`, PAGE_W - M, PAGE_H - 8, { align: "right" });
    }

    const who = data.staff.length === 1 ? ` - ${data.staff[0].staff.name.replace(/[^\w\s-]/g, "").trim()}` : "";
    doc.save(`Attendance ${title}${who}.pdf`);
}

function note(doc: JsPDF, y: number, text: string) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GREY);
    doc.text(doc.splitTextToSize(safe(text), PAGE_W - 2 * M), M, y);
}
