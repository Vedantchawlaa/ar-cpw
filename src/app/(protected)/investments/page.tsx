import { redirect } from "next/navigation";
import { getInvestments } from "@/lib/actions/investment-actions";
import { InvestmentsPortal } from "@/components/investments/InvestmentsPortal";

export const dynamic = "force-dynamic";

export default async function InvestmentsPage() {
    const result = await getInvestments();
    if (!result) redirect("/leads");

    return (
        <div className="w-full max-w-7xl mx-auto">
            {result.ok ? (
                <InvestmentsPortal initialInvestments={result.investments} />
            ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">{result.error}</div>
            )}
        </div>
    );
}
