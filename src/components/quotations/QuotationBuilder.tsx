'use client';

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createQuotation, updateQuotation, type QuotationWithRelations } from "@/lib/actions/quotation-actions";
import { getProducts, upsertProduct } from "@/lib/actions/product-actions";
import { cn } from "@/lib/utils";
import {
    SUPPORTED_CURRENCIES,
    convertInrToCurrency,
    formatMoney,
    getCurrencyInfo,
    normalizeCurrencyCode,
    normalizeQuotationRegion,
    roundCurrencyAmount,
    type CurrencyCode,
    type QuotationRegion,
} from "@/lib/currency";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/Card";
import { Save, Plus, Trash2, Search, Database, Check, Globe } from "lucide-react";
import { Lead } from "@/lib/types/lead";
import { SearchableSelect, type Option } from "@/components/ui/SearchableSelect";

// Fallback type if Prisma client types are out of sync
export interface Product {
    id: string;
    name: string;
    rate: number;
    createdAt?: Date;
    updatedAt?: Date;
}

interface QuotationBuilderProps {
    leads: { id: string; name: string; city: string }[];
    initialData?: QuotationWithRelations;
    initialItems?: any[] | null;
    initialLeadId?: string;
}

interface LineItem {
    id: string;
    description: string;
    details?: string;
    quantity: number;
    rate: number;
    discount?: number;
    amount: number;
}

export default function QuotationBuilder({ leads, initialData, initialItems, initialLeadId }: QuotationBuilderProps) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [selectedLeadId, setSelectedLeadId] = useState(initialData?.leadId || initialLeadId || "");
    const [quotationNumber, setQuotationNumber] = useState(initialData?.number || "");
    const [searchQuery, setSearchQuery] = useState("");
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    const [items, setItems] = useState<LineItem[]>(
        initialItems ||
        initialData?.items.map((i: any) => ({ ...i, id: i.id, details: i.details || "", discount: i.discount || 0 })) ||
        [{ id: '1', description: '', details: '', quantity: 1, rate: 0, discount: 0, amount: 0 }]
    );
    const [products, setProducts] = useState<Product[]>([]);

    useEffect(() => {
        const leadIdToUse = initialData?.leadId || initialLeadId;
        if (leadIdToUse) {
            const lead = leads.find(l => l.id === leadIdToUse);
            if (lead) {
                setSearchQuery(lead.name);
            }
        }
    }, [initialData?.leadId, initialLeadId, leads]);

    const filteredLeads = leads.filter(lead =>
        lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        lead.city.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const fetchProducts = async () => {
        try {
            const res = await fetch('/api/products');
            const data = await res.json();
            if (data.success && data.data) {
                setProducts(data.data);
            }
        } catch (error) {
            console.error("Failed to fetch products for builder:", error);
        }
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    // Back-calculate rates if needed, or just set raw values
    // Assuming taxRate isn't stored explicitly as percentage in DB, but as amount. 
    // We might need to approximate or just show amount control.
    // For now, let's keep it simple: defaulting to 0 for tax/discount if valid calculation isn't easy, 
    // unless we store them. Schema has Tax/Discount amounts.
    // Let's allow editing amounts directly or reverse calculate percentage?
    // Let's stick to manual amounts for tax/discount if editing, or try to init.

    // Actually, schema has tax and discount as floats (amounts).
    // The builder uses rate/percentage for tax.
    // Let's initialize taxAmount directly?
    // The builder state says `taxRate` (percentage).
    // If we have `initialData.tax`, `subtotal` is known. `taxRate = (tax / subtotal) * 100`.

    const initialRegion: QuotationRegion = normalizeQuotationRegion(
        initialData?.region || (initialData?.currency && normalizeCurrencyCode(initialData.currency) !== "INR" ? "WORLDWIDE" : "INDIA")
    );
    const initialCurrency: CurrencyCode = normalizeCurrencyCode(
        initialData?.currency || (initialRegion === "WORLDWIDE" ? "USD" : "INR")
    );

    const [taxRate, setTaxRate] = useState(0);
    const [region, setRegion] = useState<QuotationRegion>(initialRegion);
    const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
    const [exchangeRate, setExchangeRate] = useState<number>(() => getCurrencyInfo(initialCurrency).approxInrRate);
    const [autoConvertCatalog, setAutoConvertCatalog] = useState<boolean>(true);
    const [discount, setDiscount] = useState(initialData?.discount || 0);
    const [discountType, setDiscountType] = useState(initialData?.discountType || 'FIXED');
    const [discountCode, setDiscountCode] = useState(initialData?.discountCode || "");
    const [receivedAmount, setReceivedAmount] = useState(initialData?.receivedAmount || 0);
    const [previousBalance, setPreviousBalance] = useState(initialData?.previousBalance || 0);
    const [description, setDescription] = useState(initialData?.description || "");
    const [services, setServices] = useState<{ id: string, label: string, enabled: boolean, rate: string | number }[]>(
        initialData?.services || [
            { id: '1', label: 'Installation', enabled: false, rate: 0 },
            { id: '2', label: 'Transport', enabled: false, rate: 0 },
            { id: '3', label: 'Site Measurement', enabled: false, rate: 0 },
        ]
    );
    const [savedProducts, setSavedProducts] = useState<Record<string, boolean>>({});

    const currencyInfo = getCurrencyInfo(currency);
    const currencySymbol = currencyInfo.symbol.trim();
    const isWorldwide = region === "WORLDWIDE";

    const handleRegionChange = (nextRegion: QuotationRegion) => {
        setRegion(nextRegion);
        if (nextRegion === "INDIA") {
            setCurrency("INR");
            setExchangeRate(1);
        } else if (currency === "INR") {
            setCurrency("USD");
            setExchangeRate(getCurrencyInfo("USD").approxInrRate);
        }
    };

    const handleCurrencyChange = (nextCode: CurrencyCode) => {
        setCurrency(nextCode);
        if (nextCode !== "INR" && region !== "WORLDWIDE") {
            setRegion("WORLDWIDE");
        }
        setExchangeRate(getCurrencyInfo(nextCode).approxInrRate);
    };

    const convertExistingItemsFromInr = () => {
        if (currency === "INR" || !(exchangeRate > 0)) return;
        setItems(prev =>
            prev.map(item => {
                const nextRate = convertInrToCurrency(item.rate, exchangeRate, currency);
                const d = item.discount || 0;
                const discountedRate = roundCurrencyAmount(nextRate * (1 - d / 100), currency);
                return {
                    ...item,
                    rate: nextRate,
                    amount: roundCurrencyAmount(item.quantity * discountedRate, currency),
                };
            })
        );
    };

    useEffect(() => {
        if (initialData) {
            const sub = (initialItems || initialData.items).reduce((sum: number, item: any) => sum + item.amount, 0);
            if (sub > 0 && initialData.tax) {
                setTaxRate((initialData.tax / sub) * 100);
            }
        }
    }, [initialData, initialItems]);

    // Calculations
    const subtotal = roundCurrencyAmount(
        items.reduce((sum: number, item: LineItem) => sum + item.amount, 0) || 0,
        currency
    );
    const safeTaxRate = taxRate || 0;
    const safeDiscount = discount || 0;
    const safePreviousBalance = previousBalance || 0;
    const safeReceivedAmount = receivedAmount || 0;

    const taxAmount = roundCurrencyAmount((subtotal * safeTaxRate) / 100 || 0, currency);

    const discountAmount = discountType === 'PERCENTAGE'
        ? roundCurrencyAmount((subtotal * safeDiscount) / 100, currency)
        : safeDiscount;

    const baseTotal = subtotal + taxAmount - discountAmount + safePreviousBalance;
    const total = roundCurrencyAmount(baseTotal, currency) || 0;
    const roundOff = total - baseTotal;
    
    const itemDiscountTotal = roundCurrencyAmount(
        items.reduce((sum, item) => {
            if (item.discount && item.discount > 0) {
                const discountedRate = roundCurrencyAmount(item.rate * (1 - item.discount / 100), currency);
                return sum + ((item.rate - discountedRate) * item.quantity);
            }
            return sum;
        }, 0),
        currency
    );

    const handleItemChange = (id: string, field: keyof LineItem, value: any) => {
        setItems(prev => prev.map(item => {
            if (item.id === id) {
                const updated = { ...item, [field]: value };

                // If description changes, check for product match to auto-fill rate
                if (field === 'description') {
                    const matchedProduct = products.find(p => p.name.toLowerCase() === value.toLowerCase());
                    if (matchedProduct) {
                        updated.rate =
                            currency !== "INR" && autoConvertCatalog && exchangeRate > 0
                                ? convertInrToCurrency(matchedProduct.rate, exchangeRate, currency)
                                : matchedProduct.rate;
                    }
                }

                // Auto-calc amount
                if (field === 'quantity' || field === 'rate' || field === 'discount' || (field === 'description' && updated.rate !== item.rate)) {
                    const d = updated.discount || 0;
                    const discountedRate = roundCurrencyAmount(updated.rate * (1 - d / 100), currency);
                    updated.amount = roundCurrencyAmount(updated.quantity * discountedRate, currency);
                }
                return updated;
            }
            return item;
        }));
    };

    const addItem = () => {
        setItems(prev => [
            ...prev,
            { id: Math.random().toString(), description: '', details: '', quantity: 1, rate: 0, discount: 0, amount: 0 }
        ]);
    };

    const removeItem = (id: string) => {
        if (items.length > 1) {
            setItems(prev => prev.filter(item => item.id !== id));
        }
    };

    const saveToCatalog = async (description: string, rate: number, itemId: string) => {
        if (!description) return;
        const result = await upsertProduct(description, rate);
        if (result?.success) {
            setSavedProducts(prev => ({ ...prev, [itemId]: true }));
            fetchProducts(); // Refresh the list for other rows
            setTimeout(() => {
                setSavedProducts(prev => ({ ...prev, [itemId]: false }));
            }, 2000);
        } else {
            alert("Failed to save product: " + (result?.error || "Unknown error"));
        }
    };

    const handleSubmit = async () => {
        if (!selectedLeadId) {
            alert("Please select a customer.");
            return;
        }

        // Validate items
        if (items.some(i => !i.description || i.amount <= 0)) {
            alert("Please ensure all items have a description and valid amount.");
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                number: quotationNumber || undefined,
                leadId: selectedLeadId,
                items: items.map(({ description, quantity, rate, discount, amount }) => ({
                    description,
                    quantity: quantity || 0,
                    rate: rate || 0,
                    discount: discount || 0,
                    amount: amount || 0
                })),
                subtotal: subtotal || 0,
                tax: taxAmount || 0,
                discount: safeDiscount || 0,
                discountCode: discountCode || undefined,
                discountType: discountType,
                total: total || 0,
                previousBalance: safePreviousBalance || 0,
                receivedAmount: safeReceivedAmount || 0,
                status: initialData?.status || 'DRAFT',
                description,
                services,
                region,
                currency,
            };

            let result;
            if (initialData) {
                result = await updateQuotation(initialData.id, payload);
            } else {
                result = await createQuotation(payload);
            }

            if (result.success) {
                router.push("/quotations");
                router.refresh();
            } else {
                alert("Failed to save quotation: " + result.error);
            }
        } catch (error) {
            console.error(error);
            alert("An unexpected error occurred.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT: Builder Form */}
                <div className="lg:col-span-2 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Quotation Details</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex flex-col space-y-2">
                                <label className="text-sm font-medium text-zinc-700">Quotation Number (Optional)</label>
                                <Input
                                    placeholder="Auto-generated if empty (e.g. EST-2024-001)"
                                    value={quotationNumber}
                                    onChange={(e) => setQuotationNumber(e.target.value)}
                                />
                                <p className="text-xs text-zinc-500">Leave empty to auto-generate a new number.</p>
                            </div>

                            {/* Region (India / Worldwide) & Currency Selector */}
                            <div className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 space-y-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <span className="text-sm font-medium text-zinc-700 flex items-center gap-1.5">
                                            <Globe className="h-4 w-4 text-zinc-500" />
                                            Order Scope / Region
                                        </span>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleRegionChange("INDIA")}
                                                className={cn(
                                                    "h-10 rounded-md border text-sm font-medium transition-colors",
                                                    region === "INDIA"
                                                        ? "bg-zinc-900 text-white border-zinc-900"
                                                        : "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50"
                                                )}
                                            >
                                                India (Domestic)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleRegionChange("WORLDWIDE")}
                                                className={cn(
                                                    "h-10 rounded-md border text-sm font-medium transition-colors",
                                                    region === "WORLDWIDE"
                                                        ? "bg-blue-600 text-white border-blue-600"
                                                        : "bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50"
                                                )}
                                            >
                                                Worldwide (Export)
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label htmlFor="quotation-currency" className="text-sm font-medium text-zinc-700 block">
                                            Currency
                                        </label>
                                        <select
                                            id="quotation-currency"
                                            value={currency}
                                            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                                            className="flex h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            {SUPPORTED_CURRENCIES.map((c) => (
                                                <option key={c.code} value={c.code}>
                                                    {c.code} ({c.symbol.trim()}) — {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {currency !== "INR" && (
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-200 text-xs text-zinc-600">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <label className="flex items-center gap-1.5 font-medium">
                                                <span>1 {currency} = ₹</span>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0.01"
                                                    value={exchangeRate}
                                                    onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 0)}
                                                    className="w-20 rounded border border-zinc-300 bg-white px-2 py-1 text-xs font-semibold text-zinc-900"
                                                />
                                            </label>
                                            <label className="flex items-center gap-1.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={autoConvertCatalog}
                                                    onChange={(e) => setAutoConvertCatalog(e.target.checked)}
                                                    className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600"
                                                />
                                                <span>Auto-convert catalog ₹ rates on pick</span>
                                            </label>
                                        </div>
                                        {items.some((i) => i.rate > 0) && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={convertExistingItemsFromInr}
                                                className="h-7 text-xs"
                                            >
                                                Convert existing rates from ₹
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="relative group">
                                <label className="text-sm font-medium text-zinc-700 mb-2 block">Select Customer</label>
                                <div className="relative">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        className="flex h-10 w-full rounded-md border border-zinc-300 bg-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        placeholder="Search customer by name or city..."
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setIsDropdownOpen(true);
                                            if (e.target.value === "") {
                                                setSelectedLeadId("");
                                            }
                                        }}
                                        onFocus={() => setIsDropdownOpen(true)}
                                        onBlur={() => setTimeout(() => setIsDropdownOpen(false), 200)}
                                    />
                                </div>

                                {isDropdownOpen && (
                                    <div className="absolute z-10 w-full mt-1 bg-white border border-zinc-200 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {filteredLeads.length > 0 ? (
                                            filteredLeads.map(lead => (
                                                <div
                                                    key={lead.id}
                                                    className={cn(
                                                        "px-3 py-2 text-sm cursor-pointer hover:bg-zinc-50 flex justify-between items-center",
                                                        selectedLeadId === lead.id ? "bg-blue-50 text-blue-700" : "text-zinc-700"
                                                    )}
                                                    onMouseDown={(e) => {
                                                        e.preventDefault(); // Prevent blur
                                                        setSelectedLeadId(lead.id);
                                                        setSearchQuery(lead.name);
                                                        setIsDropdownOpen(false);
                                                    }}
                                                >
                                                    <span className="font-medium">{lead.name}</span>
                                                    <span className="text-xs text-zinc-500">{lead.city}</span>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-3 py-2 text-sm text-zinc-400 text-center">
                                                No customers found.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                <div className="flex flex-col space-y-2">
                                    <label className="text-sm font-medium text-zinc-700">Description / Notes</label>
                                    <textarea
                                        className="flex min-h-[100px] w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        placeholder="Add any special instructions or notes here..."
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                    />
                                </div>

                                <div className="flex flex-col space-y-2">
                                    <label className="text-sm font-medium text-zinc-700">Additional Services (Optional)</label>
                                    <div className="border border-zinc-200 rounded-md p-3 space-y-2 bg-zinc-50/30">
                                        {services.map((service, idx) => (
                                            <div key={service.id} className="flex items-center space-x-2">
                                                <input
                                                    type="checkbox"
                                                    id={`service-${service.id}`}
                                                    checked={service.enabled}
                                                    onChange={(e) => {
                                                        const newServices = [...services];
                                                        newServices[idx].enabled = e.target.checked;
                                                        setServices(newServices);
                                                    }}
                                                    className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                                                />
                                                <div className="flex-1 flex items-center space-x-2">
                                                    <input
                                                        type="text"
                                                        placeholder="Service Name"
                                                        value={service.label}
                                                        onChange={(e) => {
                                                            const newServices = [...services];
                                                            newServices[idx].label = e.target.value;
                                                            setServices(newServices);
                                                        }}
                                                        className="bg-transparent text-sm border-none focus:ring-0 p-0 text-zinc-700 w-full"
                                                    />
                                                    <div className="flex items-center space-x-1 min-w-[80px]">
                                                        <span className="text-zinc-400 text-xs">{currencySymbol}</span>
                                                        <input
                                                            type="text"
                                                            placeholder="Price"
                                                            value={service.rate}
                                                            onChange={(e) => {
                                                                const newServices = [...services];
                                                                newServices[idx].rate = e.target.value;
                                                                setServices(newServices);
                                                            }}
                                                            className="bg-transparent text-sm border-none focus:ring-0 p-0 text-zinc-700 w-full text-right"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() => setServices([...services, { id: Math.random().toString(), label: '', enabled: true, rate: 0 }])}
                                            className="text-xs text-blue-600 hover:underline flex items-center pt-1"
                                        >
                                            <Plus className="h-3 w-3 mr-1" /> Add Service
                                        </button>
                                    </div>
                                    <p className="text-[10px] text-zinc-500 italic">* These appear on the estimate with a tick mark but don't add to the total.</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle>Items</CardTitle>
                            {/* @ts-ignore */}
                            <Button size="sm" variant="outline" onClick={addItem}>
                                <Plus className="h-4 w-4 mr-2" /> Add Item
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {items.map((item, index) => (
                                <div key={item.id} className="grid grid-cols-12 gap-2 items-end border-b border-zinc-100 pb-4 last:border-0 last:pb-0">
                                    <div className="col-span-12 md:col-span-3">
                                        <div className="relative group">
                                            <div className="flex items-center justify-between mb-1">
                                                <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Description</label>
                                                {item.description && (
                                                    products.some(p => p.name.toLowerCase() === item.description.toLowerCase()) ? (
                                                        <span className="text-[9px] px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full font-bold uppercase tracking-tighter">Catalogue</span>
                                                    ) : (
                                                        <span className="text-[9px] px-1.5 py-0.5 bg-zinc-100 text-zinc-500 rounded-full font-bold uppercase tracking-tighter">Manual Entry</span>
                                                    )
                                                )}
                                            </div>
                                            <div className="relative">
                                                <SearchableSelect
                                                    options={products.map(p => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                    value={item.description}
                                                    editable={true}
                                                    onChange={(val) => {
                                                        handleItemChange(item.id, 'description', val);
                                                    }}
                                                    placeholder="Item name (e.g. Roller Blind)"
                                                    renderOption={(opt: Option) => (
                                                        <div className="flex justify-between items-center w-full">
                                                            <div className="flex items-center">
                                                                <Database className="h-3 w-3 mr-2 text-zinc-400" />
                                                                <span className="font-medium text-sm">{opt.name}</span>
                                                            </div>
                                                            <span className="text-xs text-zinc-400">
                                                                {currency !== "INR" && autoConvertCatalog && exchangeRate > 0
                                                                    ? `${formatMoney(convertInrToCurrency(opt.rate, exchangeRate, currency), currency)} (₹${opt.rate})`
                                                                    : `₹${opt.rate}`}
                                                            </span>
                                                        </div>
                                                    )}
                                                    className="pr-10"
                                                />
                                                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 z-10 pointer-events-auto">
                                                    {!products.some(p => p.name.toLowerCase() === item.description.toLowerCase()) && item.description && (
                                                        <button
                                                            type="button"
                                                            onClick={() => saveToCatalog(item.description, item.rate, item.id)}
                                                            className={cn(
                                                                "p-1 hover:bg-zinc-100 rounded-md transition-colors",
                                                                savedProducts[item.id] ? "text-green-500" : "text-zinc-400 hover:text-blue-500"
                                                            )}
                                                            title="Save to Catalog"
                                                        >
                                                            {savedProducts[item.id] ? <Check className="h-4 w-4" /> : <Database className="h-4 w-4" />}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-span-4 md:col-span-1">
                                        <label className="text-xs font-medium text-zinc-500 mb-1 block">Qty</label>
                                        <Input
                                            type="number"
                                            min="0"
                                            value={item.quantity}
                                            onChange={(e) => handleItemChange(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                                        />
                                    </div>
                                    <div className="col-span-4 md:col-span-2">
                                        <label className="text-xs font-medium text-zinc-500 mb-1 block">Rate</label>
                                        <Input
                                            type="number"
                                            min="0"
                                            value={item.rate}
                                            onChange={(e) => handleItemChange(item.id, 'rate', parseFloat(e.target.value) || 0)}
                                        />
                                    </div>
                                    <div className="col-span-4 md:col-span-1">
                                        <label className="text-xs font-medium text-zinc-500 mb-1 block">Disc %</label>
                                        <Input
                                            type="number"
                                            min="0"
                                            max="100"
                                            value={item.discount !== undefined ? Number(item.discount.toFixed(2)) : ''}
                                            onChange={(e) => handleItemChange(item.id, 'discount', parseFloat(e.target.value) || 0)}
                                            placeholder="0"
                                        />
                                    </div>
                                    <div className="col-span-6 md:col-span-2">
                                        <label className="text-xs font-medium text-zinc-500 mb-1 block">Disc. Rate</label>
                                        <Input
                                            type="number"
                                            min="0"
                                            value={item.rate > 0 ? roundCurrencyAmount(item.rate * (1 - (item.discount || 0) / 100), currency) : ''}
                                            onChange={(e) => {
                                                const val = parseFloat(e.target.value);
                                                if (!isNaN(val)) {
                                                    const newDiscount = item.rate > 0 ? ((item.rate - val) / item.rate) * 100 : 0;
                                                    handleItemChange(item.id, 'discount', newDiscount);
                                                }
                                            }}
                                            placeholder="Disc Rate"
                                        />
                                    </div>
                                    <div className="col-span-6 md:col-span-2">
                                        <label className="text-xs font-medium text-zinc-500 mb-1 block">Amount</label>
                                        <div className="h-10 flex items-center px-3 bg-zinc-50 rounded-md text-sm font-semibold">
                                            {formatMoney(item.amount, currency)}
                                        </div>
                                    </div>
                                    <div className="col-span-12 md:col-span-11 mt-1">
                                        <Input
                                            placeholder="Details / Specs (Size, Fabric, Options...)"
                                            value={item.details || ''}
                                            onChange={(e) => handleItemChange(item.id, 'details', e.target.value)}
                                            className="h-8 text-[13px] bg-zinc-50/50 border-zinc-200"
                                        />
                                    </div>
                                    <div className="col-span-12 md:col-span-1 flex justify-end">
                                        <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50" onClick={() => removeItem(item.id)}>
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>

                {/* RIGHT: Summary */}
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0">
                            <CardTitle>Summary</CardTitle>
                            {(isWorldwide || currency !== "INR") && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                                    <Globe className="h-3 w-3" />
                                    {isWorldwide ? "Worldwide" : "India"} · {currency}
                                </span>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-zinc-500">Subtotal</span>
                                <span className="font-medium">{formatMoney(subtotal, currency, { minDecimals: currencyInfo.decimals, maxDecimals: 2 })}</span>
                            </div>
                            {itemDiscountTotal > 0 && (
                                <div className="flex justify-between items-center text-xs text-green-600 italic">
                                    <span>Item Discounts Savings</span>
                                    <span>- {formatMoney(itemDiscountTotal, currency, { minDecimals: currencyInfo.decimals, maxDecimals: 2 })}</span>
                                </div>
                            )}

                            <div className="space-y-2">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-zinc-500">{isWorldwide ? "Tax / VAT (%)" : "Tax (%)"}</span>
                                    <input
                                        type="number"
                                        className="w-16 text-right border rounded px-1 text-sm"
                                        value={taxRate}
                                        onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                                    />
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-zinc-500">Tax Amount</span>
                                    <span className="font-medium text-red-600">+ {formatMoney(taxAmount, currency, { minDecimals: currencyInfo.decimals, maxDecimals: 2 })}</span>
                                </div>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-zinc-100">
                                <div className="space-y-1">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-zinc-500">Discount ({discountType === 'PERCENTAGE' ? '%' : currencySymbol})</span>
                                        <div className="flex items-center gap-2">
                                            <select
                                                className="text-xs border rounded px-1 py-0.5"
                                                value={discountType}
                                                onChange={(e) => setDiscountType(e.target.value)}
                                            >
                                                <option value="FIXED">{currencySymbol}</option>
                                                <option value="PERCENTAGE">%</option>
                                            </select>
                                            <input
                                                type="number"
                                                className="w-16 text-right border rounded px-1 text-sm"
                                                value={discount}
                                                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                                            />
                                        </div>
                                    </div>
                                    {discountType === 'PERCENTAGE' && (
                                        <div className="flex justify-between items-center text-xs text-zinc-400 italic">
                                            <span>Discount Amount</span>
                                            <span>- {formatMoney(discountAmount, currency, { minDecimals: currencyInfo.decimals, maxDecimals: 2 })}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-zinc-500">Discount Code</span>
                                    <input
                                        type="text"
                                        placeholder="Code"
                                        className="w-24 text-right border rounded px-1 text-sm uppercase"
                                        value={discountCode}
                                        onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                                    />
                                </div>

                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-zinc-500">Prev. Balance ({currencySymbol})</span>
                                    <input
                                        type="number"
                                        className="w-20 text-right border rounded px-1 text-sm"
                                        value={previousBalance}
                                        onChange={(e) => setPreviousBalance(parseFloat(e.target.value) || 0)}
                                    />
                                </div>

                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-zinc-500">Received ({currencySymbol})</span>
                                    <input
                                        type="number"
                                        className="w-20 text-right border rounded px-1 text-sm"
                                        value={receivedAmount}
                                        onChange={(e) => setReceivedAmount(parseFloat(e.target.value) || 0)}
                                    />
                                </div>
                                {Math.abs(roundOff) > 0.001 && (
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-zinc-500 italic">Round Off</span>
                                        <span className={cn("font-medium", roundOff >= 0 ? "text-green-600" : "text-amber-600")}>
                                            {roundOff >= 0 ? "+" : ""}
                                            {roundOff.toFixed(2)}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t border-zinc-200 flex justify-between items-center">
                                <span className="text-lg font-bold text-zinc-900">Total</span>
                                <span className="text-xl font-bold text-blue-600">{formatMoney(total, currency)}</span>
                            </div>
                            <div className="flex justify-between items-center text-sm text-zinc-500">
                                <span>Balance</span>
                                <span>{formatMoney(roundCurrencyAmount(total - receivedAmount, currency), currency)}</span>
                            </div>
                        </CardContent>
                        <CardFooter>
                            {/* @ts-ignore */}
                            <Button className="w-full" size="lg" onClick={handleSubmit} disabled={isSubmitting}>
                                {isSubmitting ? "Saving..." : (
                                    <>
                                        <Save className="mr-2 h-4 w-4" /> Save Quotation
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </Card>
                </div>
            </div>

            {/* Global Datalist for Autocomplete */}
            <datalist id="products-datalist">
                {products.map(p => (
                    <option key={p.id} value={p.name}>
                        Rate: ₹{p.rate}
                    </option>
                ))}
            </datalist>
        </>
    );
}
