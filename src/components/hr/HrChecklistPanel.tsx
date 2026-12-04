"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, ListChecks, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import {
    addChecklistItem,
    completeOnboarding,
    deleteChecklistItem,
    seedChecklistPhase,
    toggleChecklistItem,
    type HrChecklistRecord,
} from "@/lib/actions/hr-actions";
import { checklistProgress, type ChecklistPhase, type HrStatus } from "@/lib/hr-portal";
import { cn } from "@/lib/utils";

interface HrChecklistPanelProps {
    staffId: string;
    staffName: string;
    staffStatus: HrStatus;
    phase: ChecklistPhase;
    items: HrChecklistRecord[];
}

export function HrChecklistPanel({ staffId, staffName, staffStatus, phase, items }: HrChecklistPanelProps) {
    const router = useRouter();
    const [busyId, setBusyId] = useState<string | null>(null);
    const [seeding, setSeeding] = useState(false);
    const [completing, setCompleting] = useState(false);
    const [newTitle, setNewTitle] = useState("");
    const [newCategory, setNewCategory] = useState("Custom");
    const [adding, setAdding] = useState(false);

    const phaseItems = items.filter(i => i.phase === phase);
    const progress = checklistProgress(phaseItems);
    const isOnboarding = phase === "ONBOARDING";

    const grouped = new Map<string, HrChecklistRecord[]>();
    for (const item of phaseItems) {
        const list = grouped.get(item.category) ?? [];
        list.push(item);
        grouped.set(item.category, list);
    }

    const handleToggle = async (item: HrChecklistRecord) => {
        setBusyId(item.id);
        const res = await toggleChecklistItem(item.id, !item.completed);
        setBusyId(null);
        if (res.success) {
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim()) return;
        setAdding(true);
        const res = await addChecklistItem(staffId, phase, newCategory, newTitle);
        setAdding(false);
        if (res.success) {
            setNewTitle("");
            toast.success("Checklist task added");
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    const handleDelete = async (itemId: string) => {
        setBusyId(itemId);
        const res = await deleteChecklistItem(itemId);
        setBusyId(null);
        if (res.success) {
            toast.success("Task removed");
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    const handleSeed = async () => {
        setSeeding(true);
        const res = await seedChecklistPhase(staffId, phase);
        setSeeding(false);
        if (res.success) {
            toast.success(`${isOnboarding ? "Onboarding" : "Offboarding"} template loaded`);
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    const handleCompleteOnboarding = async () => {
        setCompleting(true);
        const res = await completeOnboarding(staffId);
        setCompleting(false);
        if (res.success) {
            toast.success(`${staffName} is now Active`);
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    return (
        <Card className="overflow-hidden">
            <CardHeader className="bg-slate-50/70 border-b px-5 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <ListChecks className="h-4 w-4 text-slate-600" />
                            {isOnboarding ? "Onboarding Checklist" : "Termination & Exit Checklist"}
                        </CardTitle>
                        <CardDescription>
                            {progress.total === 0
                                ? `No ${isOnboarding ? "onboarding" : "exit"} tasks yet.`
                                : `${progress.completed} of ${progress.total} completed (${progress.percent}%)`}
                        </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {phaseItems.length === 0 && (
                            <Button type="button" variant="outline" size="sm" onClick={handleSeed} disabled={seeding}>
                                {seeding ? "Loading..." : "Load Standard Checklist"}
                            </Button>
                        )}
                        {isOnboarding && staffStatus === "ONBOARDING" && (
                            <Button
                                type="button"
                                size="sm"
                                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={handleCompleteOnboarding}
                                disabled={completing}
                            >
                                <CheckCircle2 className="h-4 w-4" />
                                {completing ? "Activating..." : "Complete Onboarding & Activate"}
                            </Button>
                        )}
                    </div>
                </div>
                {progress.total > 0 && (
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
                        <div
                            className={cn(
                                "h-full transition-all duration-300",
                                progress.percent === 100
                                    ? "bg-emerald-600"
                                    : isOnboarding
                                    ? "bg-amber-500"
                                    : "bg-rose-500"
                            )}
                            style={{ width: `${progress.percent}%` }}
                        />
                    </div>
                )}
            </CardHeader>

            <CardContent className="p-5 space-y-5">
                {Array.from(grouped.entries()).map(([category, groupItems]) => (
                    <div key={category} className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{category}</h3>
                        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                            {groupItems.map(item => {
                                const inputId = `chk-${item.id}`;
                                return (
                                    <li key={item.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50/70">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <input
                                                id={inputId}
                                                type="checkbox"
                                                checked={item.completed}
                                                disabled={busyId === item.id}
                                                onChange={() => handleToggle(item)}
                                                className="mt-1 h-4 w-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
                                            />
                                            <label htmlFor={inputId} className="text-sm cursor-pointer min-w-0">
                                                <span className={cn("block font-medium", item.completed ? "line-through text-slate-400" : "text-slate-800")}>
                                                    {item.title}
                                                </span>
                                                {item.completed && item.completedBy && (
                                                    <span className="block text-xs text-slate-400 mt-0.5">
                                                        Done by {item.completedBy}
                                                    </span>
                                                )}
                                            </label>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(item.id)}
                                            disabled={busyId === item.id}
                                            aria-label={`Remove task ${item.title}`}
                                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}

                <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                    <label htmlFor={`cat-${phase}`} className="sr-only">Task category</label>
                    <Input
                        id={`cat-${phase}`}
                        value={newCategory}
                        onChange={e => setNewCategory(e.target.value)}
                        placeholder="Category"
                        className="sm:w-40 min-h-[44px]"
                    />
                    <label htmlFor={`title-${phase}`} className="sr-only">New checklist task</label>
                    <Input
                        id={`title-${phase}`}
                        value={newTitle}
                        onChange={e => setNewTitle(e.target.value)}
                        placeholder={`Add ${isOnboarding ? "onboarding" : "exit"} task...`}
                        className="flex-1 min-h-[44px]"
                    />
                    <Button type="submit" variant="outline" className="gap-1.5 min-h-[44px]" disabled={adding || !newTitle.trim()}>
                        <Plus className="h-4 w-4" />
                        {adding ? "Adding..." : "Add Task"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
