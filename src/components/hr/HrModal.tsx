"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface HrModalProps {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    closeOnBackdrop?: boolean;
    maxWidthClass?: string;
    children: React.ReactNode;
}

/**
 * Native <dialog> modal following Modern Web Guidance:
 * - Uses showModal() for top-layer rendering, inert background, Esc dismissal, and focus return.
 * - Uses <h1> for the modal heading and aria-labelledby on <dialog>.
 * - Implements light-dismiss fallback when `closeOnBackdrop` is enabled and `closedby` is unsupported.
 */
export function HrModal({
    open,
    onClose,
    title,
    description,
    closeOnBackdrop = false,
    maxWidthClass = "max-w-2xl",
    children,
}: HrModalProps) {
    const dialogRef = React.useRef<HTMLDialogElement>(null);
    const titleId = React.useId();
    const descId = React.useId();
    const pressedOutsideRef = React.useRef(false);

    React.useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open && !dialog.open) {
            dialog.showModal();
        } else if (!open && dialog.open) {
            dialog.close();
        }
    }, [open]);

    React.useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        const handleClose = () => {
            dialog.returnValue = "";
            onClose();
        };

        const isOutside = (e: PointerEvent) => {
            const rect = dialog.getBoundingClientRect();
            return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
        };

        const handlePointerDown = (e: PointerEvent) => {
            pressedOutsideRef.current = closeOnBackdrop && isOutside(e);
        };

        const handlePointerUp = (e: PointerEvent) => {
            if (closeOnBackdrop && pressedOutsideRef.current && isOutside(e)) {
                dialog.close();
            }
            pressedOutsideRef.current = false;
        };

        dialog.addEventListener("close", handleClose);
        if (!("closedBy" in HTMLDialogElement.prototype)) {
            dialog.addEventListener("pointerdown", handlePointerDown);
            dialog.addEventListener("pointerup", handlePointerUp);
        }

        return () => {
            dialog.removeEventListener("close", handleClose);
            dialog.removeEventListener("pointerdown", handlePointerDown);
            dialog.removeEventListener("pointerup", handlePointerUp);
        };
    }, [closeOnBackdrop, onClose]);

    if (!open) return null;

    const dialogProps = {
        closedby: closeOnBackdrop ? "any" : "closerequest",
    } as Record<string, string>;

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            {...dialogProps}
            className={cn(
                "m-auto w-[calc(100%-1.5rem)] rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl open:flex open:flex-col max-h-[90dvh]",
                maxWidthClass
            )}
        >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
                <div className="space-y-1">
                    <h1 id={titleId} className="text-lg font-semibold leading-snug text-slate-900">
                        {title}
                    </h1>
                    {description && (
                        <p id={descId} className="text-sm text-slate-500">
                            {description}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    aria-label="Close dialog"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
        </dialog>
    );
}
