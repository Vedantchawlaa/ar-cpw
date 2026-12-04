import { CALENDAR_MARKS, calendarDayKind, monthDateKeys, type CalendarDayKind } from "@/lib/staff-attendance";
import { cn } from "@/lib/utils";

const KIND_CLASS: Record<CalendarDayKind, string> = {
    PRESENT: "bg-green-100 text-green-800 border-green-200",
    PRESENT_UNMARKED: "bg-green-100 text-green-800 border-green-200", // shown exactly like Present
    HALF_DAY: "bg-amber-100 text-amber-800 border-amber-200",
    LEAVE: "bg-red-100 text-red-700 border-red-200",
    COMPANY_LEAVE: "bg-blue-100 text-blue-700 border-blue-200",
    SUNDAY_OFF: "bg-slate-100 text-slate-500 border-slate-200",
    NOT_JOINED: "bg-white text-slate-300 border-slate-100",
    EXITED: "bg-white text-slate-300 border-slate-100",
    UPCOMING: "bg-white text-slate-300 border-slate-100",
};

const LEGEND: CalendarDayKind[] = ["PRESENT", "LEAVE", "HALF_DAY", "COMPANY_LEAVE", "SUNDAY_OFF"];

/** Full month calendar for one staff member: P / Ab / HD / H / Off under each date. */
export function MonthCalendar({
    year,
    month,
    records,
    joinedAt,
    terminatedAt,
    today,
}: {
    year: number;
    month: number;
    records: { date: string; status: string; punchIn?: string | null; punchOut?: string | null }[];
    joinedAt: string;
    terminatedAt?: string | null;
    today: string;
}) {
    const keys = monthDateKeys(year, month);
    const byDate = new Map(records.map((r) => [r.date, r]));
    const lead = new Date(`${keys[0]}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    const days = keys.map((date) => ({ date, record: byDate.get(date), kind: calendarDayKind(date, byDate.get(date), { joinedAt, terminatedAt, today }) }));
    const count = (...kinds: CalendarDayKind[]) => days.filter((d) => kinds.includes(d.kind)).length;
    const counts: Partial<Record<CalendarDayKind, number>> = {
        PRESENT: count("PRESENT", "PRESENT_UNMARKED"),
        LEAVE: count("LEAVE"),
        HALF_DAY: count("HALF_DAY"),
        COMPANY_LEAVE: count("COMPANY_LEAVE"),
        SUNDAY_OFF: count("SUNDAY_OFF"),
    };

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
                    <div key={d} className={cn("pb-1 text-center text-[11px] font-semibold uppercase tracking-wide", i === 0 ? "text-red-600" : "text-slate-500")}>
                        {d}
                    </div>
                ))}
                {Array.from({ length: lead }, (_, i) => <div key={`pad-${i}`} />)}
                {days.map(({ date, record, kind }) => {
                    const { mark, meaning } = CALENDAR_MARKS[kind];
                    const times = record?.punchIn || record?.punchOut ? `${record.punchIn || "--"}-${record.punchOut || "--"}` : "";
                    return (
                        <div
                            key={date}
                            title={`${date}: ${meaning}${times ? ` (${times})` : ""}`}
                            className={cn(
                                "flex min-h-[58px] flex-col rounded-md border p-1 sm:min-h-[76px] sm:p-1.5",
                                KIND_CLASS[kind],
                                date === today && "ring-2 ring-blue-500 ring-offset-1",
                            )}
                        >
                            <span className="text-[11px] font-semibold text-slate-700 sm:text-xs">{Number(date.slice(8))}</span>
                            <span className="flex flex-1 items-center justify-center text-base font-bold leading-none sm:text-xl">{mark}</span>
                            {times && <span className="hidden truncate text-center text-[10px] text-slate-500 sm:block">{times}</span>}
                        </div>
                    );
                })}
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
                {LEGEND.map((k) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                        <span className={cn("inline-flex h-5 min-w-[28px] items-center justify-center rounded border px-1 text-[11px] font-bold", KIND_CLASS[k])}>
                            {CALENDAR_MARKS[k].mark}
                        </span>
                        {k === "COMPANY_LEAVE" ? "Holiday (paid)" : k === "LEAVE" ? "Absent" : CALENDAR_MARKS[k].meaning}
                        <span className="font-semibold text-slate-900 tabular-nums">{counts[k]}</span>
                    </span>
                ))}
            </div>
        </div>
    );
}
