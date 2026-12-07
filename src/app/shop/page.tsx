import { getAllShopProducts } from "@/lib/actions/shop-product-actions";
import { ShopClient } from "@/components/shop/ShopClient";

export default async function ShopPage({
    searchParams,
}: {
    searchParams: Promise<{ category?: string }>;
}) {
    const [products, params] = await Promise.all([
        getAllShopProducts(),
        searchParams,
    ]);

    return <ShopClient products={products} initialCategory={params.category} />;
}
