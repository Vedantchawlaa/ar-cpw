import { getLeadById } from "@/lib/actions/lead-actions";
import { getMeasurementByLeadId } from "@/lib/actions/measurement-actions";
import { MeasurementEditor } from "@/components/leads/MeasurementEditor";
import { SizesToShare } from "@/components/leads/SizesToShare";
import { AccessoryCounter } from "@/components/leads/AccessoryCounter";
import { FabricToOrder } from "@/components/leads/FabricToOrder";
import type { MeasurementDataLike } from "@/lib/fabric-order";
import { LeadForm } from "@/components/leads/LeadForm";
import { ClientFile, DownloadClientFileButton } from "@/components/leads/ClientFile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

interface PageProps {
    params: Promise<{
        id: string;
    }>;
    searchParams: Promise<{ tab?: string }>;
}

export default async function LeadDetailPage({ params, searchParams }: PageProps) {
    const { id } = await params;
    const { tab } = await searchParams;
    const TABS = ["details", "measurements", "to-order", "sizes", "accessories", "client-file"];

    const lead = await getLeadById(id);

    if (!lead) {
        notFound();
    }

    const measurement = await getMeasurementByLeadId(id);

    return (
        <div className="flex-1 space-y-4 p-8 pt-6">
            <div className="flex items-center gap-4">
                <Link href="/leads">
                    <Button variant="ghost" size="icon">
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                </Link>
                <div className="flex-1">
                    <h2 className="text-3xl font-bold tracking-tight">{lead.name}</h2>
                    <p className="text-muted-foreground">{lead.city} • {lead.phone}</p>
                </div>
                <DownloadClientFileButton leadId={lead.id} />
            </div>

            <Tabs defaultValue={tab && TABS.includes(tab) ? tab : "measurements"} className="space-y-4">
                <TabsList>
                    <TabsTrigger value="details">Lead Details</TabsTrigger>
                    <TabsTrigger value="measurements">Measurements & Sizing</TabsTrigger>
                    <TabsTrigger value="to-order">To Order</TabsTrigger>
                    <TabsTrigger value="sizes">Sizes to Share</TabsTrigger>
                    <TabsTrigger value="accessories">Accessory Counter</TabsTrigger>
                    <TabsTrigger value="client-file">Client File</TabsTrigger>
                </TabsList>
                <TabsContent value="client-file" className="space-y-4">
                    <ClientFile leadId={lead.id} />
                </TabsContent>
                <TabsContent value="details" className="space-y-4">
                    <div className="max-w-2xl">
                        <div className="rounded-md border p-4 bg-white">
                            <LeadForm initialData={lead} />
                        </div>
                    </div>
                </TabsContent>
                <TabsContent value="measurements" className="space-y-4">
                    <MeasurementEditor
                        leadId={lead.id}
                        measurementId={measurement.data?.id}
                        initialData={measurement.data?.data}
                        initialNotes={measurement.data?.notes}
                        initialReferenceFiles={measurement.data?.referenceFiles || []}
                    />
                </TabsContent>
                <TabsContent value="to-order" className="space-y-4">
                    <FabricToOrder
                        initialData={(measurement.data?.data ?? null) as MeasurementDataLike | null}
                        customerName={lead.name}
                    />
                </TabsContent>
                <TabsContent value="sizes" className="space-y-4">
                    <SizesToShare
                        leadId={lead.id}
                        measurementId={measurement.data?.id}
                        initialData={measurement.data?.data}
                        customerName={lead.name}
                    />
                </TabsContent>
                <TabsContent value="accessories" className="space-y-4">
                    <AccessoryCounter 
                        initialData={measurement.data?.data}
                        measurementId={measurement.data?.id}
                        customerName={lead.name}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}
