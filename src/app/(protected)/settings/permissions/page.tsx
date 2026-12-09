import { redirect } from "next/navigation";
import { getRbacDashboardDataAction } from "@/lib/actions/rbac-actions";
import { PermissionsDashboard } from "@/components/admin/PermissionsDashboard";

export const dynamic = "force-dynamic";

export default async function PermissionsSettingsPage() {
    const result = await getRbacDashboardDataAction();
    if (!result.success) {
        redirect("/leads");
    }

    return <PermissionsDashboard data={result} />;
}
