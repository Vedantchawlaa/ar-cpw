export interface Quotation {
    id: string;
    number: string;
    leadId: string;
    date: Date;
    subtotal: number;
    tax: number;
    discount: number;
    total: number;
    receivedAmount: number;
    previousBalance: number;
    status: string; // 'DRAFT', 'SENT', 'ACCEPTED', 'REJECTED'
    description?: string;
    discountCode?: string | null;
    discountType: string;
    services?: any; // Array of { label: string, enabled: boolean }
    deadline?: Date | string | null;
    orderProgress?: unknown;
    region?: string;
    currency?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface QuotationItem {
    id: string;
    quotationId: string;
    description: string;
    quantity: number;
    rate: number;
    discount?: number;
    amount: number;
    details?: string;
}

export interface QuotationWithRelations extends Quotation {
    lead: { name: string; city: string; phone: string };
    items: QuotationItem[];
}
export interface Product {
    id: string;
    name: string;
    category?: string;
    rate: number;
    createdAt?: Date;
    updatedAt?: Date;
}
