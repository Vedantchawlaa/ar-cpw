'use client';

// "To Order" tab on a measurement: metres of each fabric and shade to order.
// The maths lives in src/lib/fabric-order.ts.
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { getProducts } from "@/lib/actions/product-actions";
import {
    ORDER_ALLOWANCE_INCHES,
    buildOrderLines,
    formatMeters,
    groupOrderLines,
    orderListText,
    type MeasurementDataLike,
} from "@/lib/fabric-order";

interface FabricToOrderProps {
    initialData: MeasurementDataLike | null;
    customerName?: string | null;
    title?: string | null;
}

export function FabricToOrder({ initialData, customerName, title }: FabricToOrderProps) {
    const [productNames, setProductNames] = useState<Record<string, string>>({});
    const [unticked, setUnticked] = useState<Set<string>>(new Set());
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        getProducts().then((res) => {
            if (res.success && res.data) {
                const map: Record<string, string> = {};
                res.data.forEach((p: { id: string; name: string }) => {
                    map[p.id] = p.name;
                });
                setProductNames(map);
            }
        });
    }, []);

    const lines = useMemo(() => buildOrderLines(initialData, productNames), [initialData, productNames]);
    const selected = useMemo(() => new Set(lines.filter((l) => !unticked.has(l.id)).map((l) => l.id)), [lines, unticked]);
    const groups = useMemo(() => groupOrderLines(lines, selected), [lines, selected]);
    // Every line, ticked or not, grouped the same way, so a fabric stays on screen with all its lines unticked.
    const allGroups = useMemo(() => groupOrderLines(lines), [lines]);
    const totals = new Map(groups.map((g) => [g.key, g]));
    const grandTotal = groups.reduce((s, g) => s + g.orderMeters, 0);

    const toggle = (id: string) =>
        setUnticked((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    const setGroup = (ids: string[], on: boolean) =>
        setUnticked((prev) => {
            const next = new Set(prev);
            ids.forEach((id) => (on ? next.delete(id) : next.add(id)));
            return next;
        });

    const copyList = async () => {
        await navigator.clipboard.writeText(orderListText(groups, customerName || title || undefined));
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (lines.length === 0) {
        return (
            <Card>
                <CardContent className="py-10 text-center text-sm text-gray-500">No curtains or fabric blinds in this measurement yet.</CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h2 className="text-xl font-semibold">To Order</h2>
                    <p className="text-sm text-gray-500">
                        Curtains: (ready panel + {ORDER_ALLOWANCE_INCHES}&quot;) ÷ 39 × panels. Shades come from each window&apos;s remarks (&quot;04,155&quot; = main 04, sheer 155).
                    </p>
                </div>
                <Button onClick={copyList} disabled={groups.length === 0} className="flex w-full items-center gap-2 sm:w-auto">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied" : "Copy order list"}
                </Button>
            </div>

            {/* Summary: one line per fabric + shade */}
            <Card>
                <CardHeader className="border-b pb-3">
                    <CardTitle className="flex items-center justify-between gap-4">
                        <span>Fabric to order</span>
                        <span className="rounded-full border border-blue-200 bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-800">
                            Total: {formatMeters(grandTotal)} mtr
                        </span>
                    </CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                    {groups.length === 0 ? (
                        <p className="py-4 text-sm text-gray-500">Nothing ticked.</p>
                    ) : (
                        <ul className="divide-y">
                            {groups.map((g) => (
                                <li key={g.key} className="flex items-baseline justify-between gap-4 py-2.5">
                                    <span className="font-medium text-slate-900">
                                        {g.fabric}
                                        {g.shade && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-sm font-semibold text-slate-700">{g.shade}</span>}
                                    </span>
                                    <span className="text-right">
                                        <span className="text-lg font-bold text-blue-700">{formatMeters(g.orderMeters)} mtr</span>
                                        <span className="ml-2 text-xs text-gray-400">({g.meters.toFixed(2)})</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="mt-2 text-xs text-gray-400">Each total is rounded up to the next 0.5 m; the exact figure is in brackets.</p>
                </CardContent>
            </Card>

            {/* Working: every window line, tick to include */}
            {allGroups.map((g) => {
                const ids = g.lines.map((l) => l.id);
                const live = totals.get(g.key);
                const allOn = ids.every((id) => selected.has(id));
                return (
                    <div key={g.key} className="overflow-hidden rounded-lg border bg-white">
                        <div className="flex items-center justify-between gap-3 border-b bg-slate-100 px-4 py-2">
                            <label className="flex items-center gap-2 font-semibold text-slate-800">
                                <input type="checkbox" checked={allOn} onChange={(e) => setGroup(ids, e.target.checked)} />
                                {g.fabric}
                                {g.shade && <span className="text-blue-700">{g.shade}</span>}
                            </label>
                            <span className="rounded-full border bg-white px-2 py-1 text-xs font-medium text-slate-600">
                                {live ? `${live.meters.toFixed(2)} → ${formatMeters(live.orderMeters)} mtr` : "not ticked"}
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="w-8 px-4 py-2" />
                                        <th className="px-4 py-2">Room / Window</th>
                                        <th className="px-4 py-2">Layer</th>
                                        <th className="px-4 py-2 text-right">Height</th>
                                        <th className="px-4 py-2 text-right">Ready panel</th>
                                        <th className="px-4 py-2 text-right">Panels</th>
                                        <th className="px-4 py-2 text-right text-blue-600">Metres</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {g.lines.map((l) => {
                                        const on = selected.has(l.id);
                                        return (
                                            <tr key={l.id} className={`border-b last:border-0 ${on ? "" : "text-slate-400"}`}>
                                                <td className="px-4 py-2.5">
                                                    <input type="checkbox" checked={on} onChange={() => toggle(l.id)} aria-label={`Include ${l.room} ${l.window} ${l.layer}`} />
                                                </td>
                                                <td className="px-4 py-2.5 font-medium">
                                                    {l.room} <span className="mx-1 text-slate-400">{">"}</span> {l.window}
                                                    {l.note && <div className="mt-0.5 text-xs font-normal text-slate-500">Remark: {l.note}</div>}
                                                    {l.warning && (
                                                        <div className="mt-0.5 flex items-center gap-1 text-xs font-normal text-amber-700">
                                                            <AlertTriangle className="h-3 w-3" /> {l.warning}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5">{l.layer === "Blind" ? "Fabric blind" : l.layer}</td>
                                                <td className="px-4 py-2.5 text-right">{l.height}&quot;</td>
                                                <td className="px-4 py-2.5 text-right">{l.readyHeight !== undefined ? `${l.readyHeight}"` : "—"}</td>
                                                <td className="px-4 py-2.5 text-right">{l.panels}</td>
                                                <td className="px-4 py-2.5 text-right font-semibold text-blue-700">{l.meters.toFixed(2)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
