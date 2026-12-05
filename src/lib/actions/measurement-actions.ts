'use server';

import { revalidatePath } from "next/cache";
import * as measurementService from "@/lib/services/measurement-service";
import { toActor } from "@/lib/services/types";
import { getStaffSession } from "@/lib/staff-auth";

// Fetch by Lead ID (for Lead Detail page)
export async function getMeasurementByLeadId(leadId: string) {
    try {
        if (!(await getStaffSession())) {
            return { success: false, error: "Unauthorized" };
        }
        const measurement = await measurementService.getMeasurementByLeadId(leadId);
        return { success: true, data: measurement };
    } catch (error) {
        console.error("Failed to fetch measurement by lead:", error);
        return { success: false, error: "Failed to fetch measurement" };
    }
}

// Fetch by Measurement ID (for Standalone page)
export async function getMeasurementById(id: string) {
    try {
        if (!(await getStaffSession())) {
            return { success: false, error: "Unauthorized" };
        }
        const measurement = await measurementService.getMeasurementById(id);
        return { success: true, data: measurement };
    } catch (error) {
        console.error("Failed to fetch measurement:", error);
        return { success: false, error: "Failed to fetch measurement" };
    }
}

// Fetch all measurements (for List page)
export async function getAllMeasurements() {
    try {
        if (!(await getStaffSession())) {
            return { success: false, error: "Unauthorized" };
        }
        const measurements = await measurementService.listMeasurements();
        return { success: true, data: measurements };
    } catch (error) {
        console.error("Failed to fetch measurements:", error);
        return { success: false, error: "Failed to fetch measurements" };
    }
}

// Unified Save Action
export async function saveMeasurement(params: measurementService.SaveMeasurementInput) {
    try {
        if (!(await getStaffSession())) {
            return { success: false, error: "Unauthorized" };
        }
        const measurement = await measurementService.saveMeasurement(params);

        revalidatePath("/measurements");
        if (params.leadId) revalidatePath(`/leads/${params.leadId}`);

        return { success: true, data: measurement };
    } catch (error: any) {
        console.error("Failed to save measurement:", error);
        return { success: false, error: error.message || "Failed to save measurement" };
    }
}

// Adapter for backward compatibility if needed, or update call sites.
// The previous signature was: saveMeasurement(leadId, data, notes)
export async function saveMeasurementLegacy(leadId: string, data: any, notes?: string) {
    return saveMeasurement({ leadId, data, notes });
}

// Delete measurement
export async function deleteMeasurement(id: string) {
    try {
        if (!(await getStaffSession())) {
            return { success: false, error: "Unauthorized" };
        }
        await measurementService.deleteMeasurement(id);

        revalidatePath("/measurements");
        return { success: true };
    } catch (error: any) {
        console.error("Failed to delete measurement:", error);
        return { success: false, error: error.message || "Failed to delete measurement" };
    }
}

export async function generateQuotationFromMeasurement(measurementId: string) {
    try {
        const session = await getStaffSession();
        if (!session?.user) {
            return { success: false, error: "Unauthorized" };
        }
        const result = await measurementService.generateQuotationFromMeasurement(
            toActor(session.user),
            measurementId
        );

        if (result.success) {
            revalidatePath("/quotations");
            revalidatePath("/products");
        }
        return result;
    } catch (error: any) {
        console.error("Failed to generate quotation:", error);
        return { success: false, error: error.message || "Failed to generate quotation" };
    }
}

export async function toggleVendorOrder(measurementId: string, type: 'tracks' | 'blinds' | 'curtains', isCompleted: boolean) {
    try {
        if (!(await getStaffSession())) {
            return { success: false, error: "Unauthorized" };
        }
        const result = await measurementService.toggleVendorOrder(measurementId, type, isCompleted);
        if (!result.success) return result;

        revalidatePath("/vendors");
        return { success: true };
    } catch (error: any) {
        console.error("Failed to toggle vendor order:", error);
        return { success: false, error: error.message };
    }
}
