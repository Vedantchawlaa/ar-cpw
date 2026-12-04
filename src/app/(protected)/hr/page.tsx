import { redirect } from "next/navigation";
import { getHrDashboardData } from "@/lib/actions/hr-actions";
import { HrPortalClient } from "@/components/hr/HrPortalClient";

export const dynamic = "force-dynamic";

export default async function HrPortalPage() {
    const data = await getHrDashboardData();
    if (!data) redirect("/leads");

    return (
        <HrPortalClient
            today={data.today}
            employees={data.employees}
            recentActivity={data.recentActivity}
        />
    );
}
