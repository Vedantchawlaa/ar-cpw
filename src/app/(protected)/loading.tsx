// Shown instantly on every click inside the portal while the next page loads on the server.
// The sidebar and header stay put (they live in the layout); only this area swaps.
export default function Loading() {
    return (
        <div className="w-full animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
            <div className="flex items-center justify-between gap-4">
                <div className="space-y-2">
                    <div className="h-7 w-56 rounded-md bg-slate-200" />
                    <div className="h-4 w-80 max-w-full rounded-md bg-slate-100" />
                </div>
                <div className="hidden h-9 w-40 rounded-md bg-slate-200 sm:block" />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="h-28 rounded-xl border border-slate-100 bg-white p-5">
                        <div className="h-3 w-24 rounded bg-slate-200" />
                        <div className="mt-4 h-7 w-32 rounded bg-slate-200" />
                    </div>
                ))}
            </div>
            <div className="rounded-xl border border-slate-100 bg-white p-5">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-4 border-b border-slate-50 py-3 last:border-0">
                        <div className="h-4 w-1/4 rounded bg-slate-200" />
                        <div className="h-4 w-1/3 rounded bg-slate-100" />
                        <div className="ml-auto h-4 w-16 rounded bg-slate-200" />
                    </div>
                ))}
            </div>
        </div>
    );
}
