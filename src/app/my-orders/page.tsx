import { redirect } from "next/navigation";
import { getMyAccountOrders } from "@/lib/actions/my-orders-actions";
import { MyOrdersClient } from "@/components/orders/MyOrdersClient";

export const dynamic = "force-dynamic";

export default async function MyOrdersPage() {
    const data = await getMyAccountOrders();

    if (!data) {
        redirect("/login?callbackUrl=/my-orders");
    }

    return (
        <MyOrdersClient
            orders={data.webOrders}
            linkedEstimates={data.linkedEstimates}
            isStaff={data.userRole === "admin" || data.userRole === "user"}
        />
    );
}
