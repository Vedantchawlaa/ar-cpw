import { getQuotation } from "@/lib/actions/quotation-actions";
import { QuotationWithRelations } from "@/lib/types/quotation";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";
import Link from "next/link";
import { ArrowLeft, Printer, Share2 } from "lucide-react";
import QuotationPrint from "@/components/quotations/QuotationPrint";
import { QuotationStatusSelect } from "@/components/quotations/QuotationStatusSelect";
import { OrderProgressDialog } from "@/components/quotations/OrderProgressDialog";
import { DownloadClientFileButton } from "@/components/leads/ClientFileButton";

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function QuotationPage({ params }: PageProps) {
    const { id } = await params;
    const result = await getQuotation(id);

    if (!result.success || !result.data) {
        notFound();
    }

    const quotation = result.data as unknown as QuotationWithRelations;

    return (
        <div className="space-y-6">
            {/* Header - Hidden in Print */}
            <div className="flex items-center justify-between print:hidden">
                <div className="flex items-center gap-4">
                    <Link href="/quotations">
                        <Button variant="outline" size="icon">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                        Quotation {quotation.number}
                    </h1>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <QuotationStatusSelect
                        quotationId={quotation.id}
                        currentStatus={quotation.status}
                    />
                    <OrderProgressDialog
                        quotationId={quotation.id}
                        orderNumber={quotation.number}
                        customerName={quotation.lead?.name}
                        currentStatus={quotation.status}
                        initialProgress={quotation.orderProgress}
                        initialDeadline={quotation.deadline}
                    />
                    <DownloadClientFileButton leadId={quotation.leadId} variant="outline" />
                </div>
            </div>

            {/* Print View Component */}
            <QuotationPrint quotation={quotation} />
        </div>
    );
}
