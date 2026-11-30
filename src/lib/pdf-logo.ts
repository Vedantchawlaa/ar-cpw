// Loads /logo.png as base64 for jsPDF, sized to 12 mm tall. Browser only.

export type PdfLogo = { base64: string; w: number; h: number } | null;

export async function loadPdfLogo(): Promise<PdfLogo> {
    try {
        const blob = await (await fetch("/logo.png")).blob();
        const base64: string = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
        return await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ base64, w: 12 * (img.width / img.height), h: 12 });
            img.onerror = () => resolve(null);
            img.src = base64;
        });
    } catch {
        return null;
    }
}
