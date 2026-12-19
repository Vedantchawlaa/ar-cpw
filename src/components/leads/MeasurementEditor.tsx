'use client';

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Plus, Trash2, ChevronDown, ChevronRight, Save, Camera, X, FileDown, Undo2, Upload, Paperclip, Check, CopyCheck, ListChecks, FileText } from "lucide-react";
import { saveMeasurement } from "@/lib/actions/measurement-actions";
import { getProducts } from "@/lib/actions/product-actions";
import { getLeads } from "@/lib/actions/lead-actions";
import { useRouter } from "next/navigation";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { mergeProductIntoPicker, quickAddProduct } from "@/lib/actions/stock-actions";
import { listedInPicker, looseProductName, type PickerKind } from "@/lib/stock-units";
import { calculateBlindSqft, calculateFabricBlindMeters } from "@/lib/client-file";

type ProductKind = PickerKind;

/** Adds the product to a list, or replaces the copy already there; keeps A-Z order. */
function upsertProduct<T extends { id: string; name: string }>(list: T[], product: T) {
    return [...list.filter((p) => p.id !== product.id), { ...list.find((p) => p.id === product.id), ...product }].sort((a, b) => a.name.localeCompare(b.name));
}

/** Same name (ignoring case/spaces/dashes), and other products whose name overlaps what was typed. */
function findExisting(catalogue: any[], name: string) {
    const key = looseProductName(name);
    if (key.length < 2) return { match: null, similar: [] as any[] };
    const match = catalogue.find((p) => looseProductName(p.name) === key) ?? null;
    const similar = catalogue
        .filter((p) => p !== match && (looseProductName(p.name).includes(key) || (looseProductName(p.name).length >= 3 && key.includes(looseProductName(p.name)))))
        .slice(0, 4);
    return { match, similar };
}
const KIND_LABEL: Record<ProductKind, string> = { TRACK: "track", FABRIC: "fabric", BLIND: "blind" };
/** The window field the new product is picked into once it is saved. */
type AddProductTarget = {
    kind: ProductKind;
    floorId: string;
    roomId: string;
    itemId: string;
    field: "trackProduct" | "sheerTrackProduct" | "fabricProduct" | "sheerFabricProduct" | "backingProduct" | "blindProduct";
};

interface MeasurementItem {
    id: string;
    name: string; // e.g., "Window 1"
    width: string;
    height: string;
    type: "Curtain" | "Blind" | "Fabric Blind";
    remarks: string;
    images?: string[];
    quantity?: string;
    fabricRequired?: string;
    sqft?: string;
    trackRequired?: boolean;
    trackProduct?: string; // Product ID of selected track / roman channel
    trackSize?: string; // Size of the track
    fabricProduct?: string; // Product ID of selected fabric
    blindProduct?: string; // Product ID of selected blind
    // Fabric Blind backing fields
    backingRequired?: boolean;
    backingProduct?: string; // Product ID of selected backing fabric
    backingFabricRequired?: string; // Same mtr as main fabric
    // Sheer curtain fields
    sheerRequired?: boolean; // Whether sheer layer is needed
    sheerFabricProduct?: string; // Product ID of selected sheer fabric
    sheerFabricRequired?: string; // Quantity of sheer fabric needed
    sheerQuantity?: string; // Number of panels for sheer curtain
    sheerTrackProduct?: string; // Product ID of selected track for sheer (defaults to main track)
    sheerTrackSize?: string; // Size of the sheer track in inches
    sheerWidth?: string; // Separate width for sheer
    sheerHeight?: string; // Separate height for sheer
    mountType?: "Ceiling" | "Wall"; // Mount preference
    curtainType?: "Pinch Pleat" | "Ripple Fold" | "Eyelet"; // Style type
    tiesRequired?: boolean; // Whether curtain ties are needed
    optional?: boolean; // Optional window/item (unchecked by default)
    optionalIncluded?: boolean; // Whether an optional item is included in file & totals
}

// ... (Rest of interfaces remain same)


interface Room {
    id: string;
    name: string;
    items: MeasurementItem[];
}

interface Floor {
    id: string;
    name: string;
    rooms: Room[];
}

interface MeasurementEditorProps {
    leadId?: string;
    measurementId?: string;
    initialData?: any;
    initialNotes?: string;
    initialTitle?: string;
    initialCustomerName?: string;
    initialReferenceFiles?: { name: string; url: string }[];
}

export function MeasurementEditor({
    leadId,
    measurementId,
    initialData,
    initialNotes,
    initialTitle,
    initialCustomerName,
    initialReferenceFiles
}: MeasurementEditorProps) {
    const router = useRouter();
    const [floors, setFloorsState] = useState<Floor[]>(initialData?.floors || []);
    const [floorsHistory, setFloorsHistory] = useState<Floor[][]>([]);
    const [panelWidth, setPanelWidth] = useState<string>(initialData?.panelWidth?.toString() || "18");
    const [notes, setNotes] = useState(initialNotes || "");
    const [title, setTitle] = useState(initialTitle || "");
    const [customerName, setCustomerName] = useState(initialCustomerName || "");
    const [loading, setLoading] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [trackProducts, setTrackProducts] = useState<any[]>([]);
    const [fabricProducts, setFabricProducts] = useState<any[]>([]);
    const [blindProducts, setBlindProducts] = useState<any[]>([]);
    const [addProduct, setAddProduct] = useState<(AddProductTarget & { name: string; rate: string; saving: boolean; error: string }) | null>(null);
    const [catalogue, setCatalogue] = useState<any[]>([]); // every product, to spot duplicates when adding
    const [leads, setLeads] = useState<any[]>([]);
    const [selectedLeadId, setSelectedLeadId] = useState<string>(leadId || "");
    const [showNewLeadForm, setShowNewLeadForm] = useState(false);
    const [referenceFiles, setReferenceFiles] = useState<{ name: string; url: string }[]>(initialReferenceFiles || []);
    const [uploadingFile, setUploadingFile] = useState(false);

    // Every edit to `floors` goes through here so it can be undone. Keeps a
    // capped history of prior snapshots (not a redo stack - undo only).
    const setFloors = (update: Floor[] | ((prev: Floor[]) => Floor[])) => {
        setFloorsState(prev => {
            const next = typeof update === 'function' ? (update as (p: Floor[]) => Floor[])(prev) : update;
            setFloorsHistory(h => [...h.slice(-49), prev]);
            return next;
        });
    };

    const undo = () => {
        setFloorsHistory(h => {
            if (h.length === 0) return h;
            const previous = h[h.length - 1];
            setFloorsState(previous);
            return h.slice(0, -1);
        });
    };

    const handleReferenceFileUpload = async (file: File) => {
        setUploadingFile(true);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/upload", { method: "POST", body: formData });
            const data = await res.json();
            if (data.success) {
                setReferenceFiles(prev => [...prev, { name: file.name, url: data.url }]);
            } else {
                alert("Failed to upload file: " + (data.details || data.error));
            }
        } catch (error) {
            alert("Error uploading file");
        } finally {
            setUploadingFile(false);
        }
    };

    const removeReferenceFile = (url: string) => {
        setReferenceFiles(prev => prev.filter(f => f.url !== url));
    };

    // Three-tier import: (1) our own PDFs carry their floors/notes/title data
    // hidden in the PDF metadata - re-uploading one restores the sheet
    // exactly. (2) If that marker is missing (metadata stripped by WhatsApp,
    // an older export, etc.), fall back to a best-effort text-layout parser
    // tailored to this app's own table format. (3) For anything else - a
    // different PDF layout, or a photo/screenshot of a table - fall back to
    // AI extraction, which only recovers name/type/width/height/notes, so
    // quantity/fabric/track are then computed from width via calculateValues.
    const [importingPdf, setImportingPdf] = useState(false);

    // Recompute quantity/fabric/track for freshly-imported items that only
    // have width/height/type set (AI-extracted rooms).
    const recalculateImportedFloors = (floors: Floor[]): Floor[] =>
        floors.map(floor => ({
            ...floor,
            rooms: floor.rooms.map(room => ({
                ...room,
                items: room.items.map(item =>
                    item.type === 'Curtain' || item.type === 'Fabric Blind' ? calculateValues(item, 'width', item.width) : item
                )
            }))
        }));

    const handleImportMeasurementPdf = async (file: File) => {
        setImportingPdf(true);
        try {
            if (file.type === "application/pdf") {
                const text = await file.text();
                const match = text.match(/CPW_DATA_START:([A-Za-z0-9+/=]+):CPW_DATA_END/);

                if (match) {
                    const jsonStr = decodeURIComponent(escape(atob(match[1])));
                    const payload = JSON.parse(jsonStr);

                    if (!confirm("Importing this PDF will replace the current floors, notes, and title with the data stored in it. This can be undone. Continue?")) {
                        return;
                    }

                    setFloors(payload.data?.floors || []);
                    if (payload.data?.panelWidth) setPanelWidth(payload.data.panelWidth.toString());
                    setNotes(payload.notes || "");
                    if (!leadId) {
                        setTitle(payload.title || "");
                        if (!selectedLeadId) setCustomerName(payload.customerName || "");
                    }
                    return;
                }

                // Tier 2: no embedded marker, try reading the visible table
                // text (best effort, only works for this app's own layout).
                const formData = new FormData();
                formData.append("file", file);
                const res = await fetch("/api/parse-measurement-pdf", { method: "POST", body: formData });
                const result = await res.json();

                if (result.success && result.itemCount > 0) {
                    const warningText = result.warnings?.length ? `\n\nNotes:\n- ${result.warnings.join("\n- ")}` : "";
                    if (!confirm(
                        `Read ${result.itemCount} window(s) from this PDF's visible text (no exact backup data was found, so some details like exact fabric/track figures or remarks may be missing or approximate). This will replace the current floors. Continue?${warningText}`
                    )) {
                        return;
                    }
                    setFloors(result.floors || []);
                    return;
                }
            }

            // Tier 3: AI extraction - handles PDFs in an unfamiliar layout
            // and photos/screenshots of a table. Not free (API call).
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/ai-parse-measurement", { method: "POST", body: formData });
            const result = await res.json();

            if (!result.success) {
                alert(`Couldn't read this file: ${result.error || "unknown error"}${result.details ? `\n\n${result.details}` : ""}`);
                return;
            }
            if (result.itemCount === 0) {
                alert("The AI couldn't find any recognizable window/measurement rows in this file.");
                return;
            }

            const unitNoteText = result.unitNote ? `\n\nNote: ${result.unitNote}` : "";
            if (!confirm(
                `Read ${result.itemCount} window(s) using AI (this file isn't in this app's own format, so widths/heights were read from the table but quantity/fabric/track will be recalculated from scratch, and product/track selections won't carry over). This will replace the current floors. Continue?${unitNoteText}`
            )) {
                return;
            }

            setFloors(recalculateImportedFloors(result.floors || []));
        } catch (error) {
            console.error("Failed to import measurement document:", error);
            alert("Failed to read measurement data from this file.");
        } finally {
            setImportingPdf(false);
        }
    };

    useEffect(() => {
        setMounted(true);
        // Fetch products for selection
        getProducts().then(result => {
            if (result.success && result.data) {
                const allProducts = result.data;
                setCatalogue(allProducts);
                // Filter products by type
                setTrackProducts(allProducts.filter((p: any) => listedInPicker("TRACK", p)));
                setFabricProducts(allProducts.filter((p: any) => listedInPicker("FABRIC", p)));
                setBlindProducts(allProducts.filter((p: any) => listedInPicker("BLIND", p)));
            }
        });

        // Fetch leads for selection
        if (!leadId) {
            getLeads().then(leads => {
                setLeads(leads || []);
            });
        }
    }, []);

    // Helper to generate IDs
    const generateId = () => Math.random().toString(36).substr(2, 9);

    const addFloor = () => {
        setFloors([...floors, {
            id: generateId(),
            name: `Floor ${floors.length + 1}`,
            rooms: []
        }]);
    };

    const removeFloor = (floorId: string) => {
        if (confirm("Delete this floor and all its contents?")) {
            setFloors(floors.filter(f => f.id !== floorId));
        }
    };

    const addRoom = (floorId: string) => {
        setFloors(floors.map(f => {
            if (f.id === floorId) {
                return {
                    ...f,
                    rooms: [...f.rooms, {
                        id: generateId(),
                        name: `Room ${f.rooms.length + 1}`,
                        items: []
                    }]
                };
            }
            return f;
        }));
    };

    const removeRoom = (floorId: string, roomId: string) => {
        if (confirm("Delete this room?")) {
            setFloors(floors.map(f => {
                if (f.id === floorId) {
                    return {
                        ...f,
                        rooms: f.rooms.filter(r => r.id !== roomId)
                    };
                }
                return f;
            }));
        }
    };

    const calculateValues = (item: MeasurementItem, field: keyof MeasurementItem, value: any): MeasurementItem => {
        const newItem = { ...item, [field]: value };
        const width = parseFloat(newItem.width) || 0;
        const height = parseFloat(newItem.height) || 0;
        const panelCoverage = parseFloat(panelWidth) || 18;

        // A window switched to curtain starts as the default: pinch pleat, ceiling
        if (field === 'type' && value === "Curtain") {
            newItem.curtainType = newItem.curtainType || "Pinch Pleat";
            newItem.mountType = newItem.mountType || "Ceiling";
        }

        // Switching to Fabric Blind enables Roman Track and Plain Lining backing by default (backing stays optional)
        if (field === 'type' && value === "Fabric Blind") {
            newItem.trackRequired = newItem.trackRequired ?? true;
            if (item.type !== "Fabric Blind") {
                newItem.backingRequired = true;
            }
            newItem.mountType = newItem.mountType || "Ceiling";
            if (!newItem.quantity || parseFloat(newItem.quantity) <= 0) {
                newItem.quantity = "1";
            }
        }

        if (field === 'optional' && value === false) {
            newItem.optionalIncluded = false;
        }

        if (field === 'trackRequired' && value === false) {
            newItem.trackProduct = undefined;
            newItem.trackSize = undefined;
            newItem.sheerTrackProduct = undefined;
        }

        // When sheer is turned on, carry over the main curtain's values so it
        // starts identical (width, height, quantity) instead of blank/qty=1.
        if (field === 'sheerRequired' && value === true) {
            newItem.sheerWidth = newItem.width;
            newItem.sheerHeight = newItem.height;
            newItem.sheerQuantity = newItem.quantity;
            if (!newItem.sheerTrackProduct && newItem.trackProduct) {
                newItem.sheerTrackProduct = newItem.trackProduct;
            }
        }

        if (newItem.type === "Curtain") {
            // Curtain Calculations
            if (field === 'width' || field === 'type') {
                newItem.quantity = Math.ceil(width / panelCoverage).toString();
            }

            // Fabric required: ((Height + 15) / 39) * Quantity
            // Round to .00 or .50: if decimal < .50 then .50, else next whole number
            const qty = parseFloat(newItem.quantity || "1") || 1;

            if (field === 'height' || field === 'type' || field === 'quantity' || field === 'width' || field === 'sheerRequired' || field === 'sheerWidth' || field === 'sheerHeight' || field === 'sheerQuantity') {
                const singleCurtainFabric = (height + 15) / 39;
                const rawTotal = singleCurtainFabric * qty;

                // Get the whole number and decimal parts
                const wholePart = Math.floor(rawTotal);
                const decimalPart = rawTotal - wholePart;

                let roundedTotal;
                if (decimalPart === 0) {
                    roundedTotal = wholePart; // Already .00
                } else if (decimalPart < 0.5) {
                    roundedTotal = wholePart + 0.5; // Round to .50
                } else {
                    roundedTotal = wholePart + 1; // Round up to next whole number
                }

                newItem.fabricRequired = roundedTotal.toFixed(2);

                // Track size auto-calculation (inches)
                if (newItem.trackRequired !== false) {
                    newItem.trackSize = width.toString();
                }

                // Also set sheer fabric required if sheer is enabled
                if (newItem.sheerRequired) {
                    const sWidth = parseFloat(newItem.sheerWidth || newItem.width) || 0;
                    const sHeight = parseFloat(newItem.sheerHeight || newItem.height) || 0;

                    if (field === 'sheerWidth' || field === 'type' || field === 'width') {
                        newItem.sheerQuantity = Math.ceil(sWidth / panelCoverage).toString();
                    }

                    const sQty = parseFloat(newItem.sheerQuantity || "1") || 1;
                    const sSingleCurtainFabric = (sHeight + 15) / 39;
                    const sRawTotal = sSingleCurtainFabric * sQty;

                    const sWholePart = Math.floor(sRawTotal);
                    const sDecimalPart = sRawTotal - sWholePart;

                    let sRoundedTotal;
                    if (sDecimalPart === 0) {
                        sRoundedTotal = sWholePart;
                    } else if (sDecimalPart < 0.5) {
                        sRoundedTotal = sWholePart + 0.5;
                    } else {
                        sRoundedTotal = sWholePart + 1;
                    }

                    newItem.sheerFabricRequired = sRoundedTotal.toFixed(2);

                    // Sheer track size calculation
                    if (newItem.trackRequired !== false) {
                        newItem.sheerTrackSize = sWidth.toString();
                        // Auto-populate sheer track product with main track if empty
                        if (!newItem.sheerTrackProduct && newItem.trackProduct) {
                            newItem.sheerTrackProduct = newItem.trackProduct;
                        }
                    }
                } else {
                    newItem.sheerFabricRequired = undefined;
                    newItem.sheerTrackSize = undefined;
                }
            }

            newItem.sqft = undefined;

        } else if (newItem.type === "Fabric Blind") {
            // Fabric Blind: ((Height + 20) / 39) * ceil(Width / 44)
            const qty = Math.max(1, parseFloat(newItem.quantity || "1") || 1);
            if (!newItem.quantity) newItem.quantity = "1";

            if (newItem.trackRequired !== false && !newItem.trackProduct) {
                const romanTrack =
                    trackProducts.find((p: { id: string; name?: string }) => /^roman\s*track$/i.test((p.name || "").trim())) ||
                    trackProducts.find((p: { id: string; name?: string }) => /roman/i.test(p.name || ""));
                if (romanTrack) newItem.trackProduct = romanTrack.id;
            }

            if (field === 'width' || field === 'height' || field === 'quantity' || field === 'type' || field === 'trackRequired') {
                const meters = calculateFabricBlindMeters(width, height, qty);
                newItem.fabricRequired = meters > 0 ? meters.toFixed(2) : "";
                if (newItem.trackRequired !== false) {
                    newItem.trackSize = width > 0 ? width.toString() : "";
                }
            }

            if (newItem.backingRequired) {
                if (!newItem.backingProduct) {
                    const plainLining =
                        fabricProducts.find((p: { id: string; name?: string }) => /^plain\s*lining$/i.test((p.name || "").trim())) ||
                        fabricProducts.find((p: { id: string; name?: string }) => /plain.*lining/i.test(p.name || ""));
                    if (plainLining) newItem.backingProduct = plainLining.id;
                }
                newItem.backingFabricRequired = newItem.fabricRequired || "";
            } else {
                newItem.backingFabricRequired = undefined;
            }

            const sqft = calculateBlindSqft(width, height, qty);
            newItem.sqft = sqft > 0 ? sqft.toFixed(2) : undefined;
            newItem.sheerRequired = false;
            newItem.sheerFabricRequired = undefined;
            newItem.sheerTrackSize = undefined;

        } else if (newItem.type === "Blind") {
            // Blind Calculations
            newItem.sqft = (calculateBlindSqft(width, height, 1) || 11).toFixed(2);

            newItem.fabricRequired = undefined;
            newItem.backingRequired = false;
            newItem.backingFabricRequired = undefined;
            newItem.quantity = "1";
        }
        return newItem;
    };

    // Recompute every curtain's quantity/fabric/track using the current panelWidth
    const applyPanelWidthToAll = () => {
        setFloors(prevFloors => prevFloors.map(floor => ({
            ...floor,
            rooms: floor.rooms.map(room => ({
                ...room,
                items: room.items.map(item =>
                    item.type === 'Curtain' || item.type === 'Fabric Blind' ? calculateValues(item, 'width', item.width) : item
                )
            }))
        })));
    };

    type BulkProductField = "trackProduct" | "fabricProduct" | "backingProduct" | "sheerFabricProduct" | "sheerTrackProduct";
    const [appliedFlash, setAppliedFlash] = useState<string | null>(null);

    /** Windows that show this picker, so a bulk apply only fills fields that are in use. */
    const showsPicker = (item: MeasurementItem, field: BulkProductField, type: string) => {
        if (item.type !== type) return false;
        switch (field) {
            case "trackProduct": return item.trackRequired !== false;
            case "fabricProduct": return true;
            case "backingProduct": return !!item.backingRequired;
            case "sheerFabricProduct": return !!item.sheerRequired;
            case "sheerTrackProduct": return !!item.sheerRequired && item.trackRequired !== false;
        }
    };

    /** Tick or untick "Include Base Track" on every curtain in one go (undo reverts it). */
    const setTrackOnAllCurtains = (on: boolean) => {
        setFloors(prevFloors => prevFloors.map(floor => ({
            ...floor,
            rooms: floor.rooms.map(room => ({
                ...room,
                items: room.items.map(item =>
                    item.type === 'Curtain' && (item.trackRequired !== false) !== on ? calculateValues(item, 'trackRequired', on) : item
                )
            }))
        })));
    };
    const curtainCount = floors.reduce((n, f) => n + f.rooms.reduce((m, r) => m + r.items.filter(i => i.type === 'Curtain').length, 0), 0);
    const curtainsWithTrack = floors.reduce((n, f) => n + f.rooms.reduce((m, r) => m + r.items.filter(i => i.type === 'Curtain' && i.trackRequired !== false).length, 0), 0);

    /** Copy this window's product to every window of the same type, or only to `onlyIds` (undo reverts it). */
    const applyProductToAll = (source: MeasurementItem, field: BulkProductField, onlyIds?: Set<string>) => {
        const value = source[field];
        if (!value) return;
        setFloors(prev => prev.map(floor => ({
            ...floor,
            rooms: floor.rooms.map(room => ({
                ...room,
                items: room.items.map(item => {
                    if (!showsPicker(item, field, source.type)) return item;
                    if (onlyIds && !onlyIds.has(item.id)) return item;
                    const next = { ...item, [field]: value };
                    // A sheer track still on its main-track default follows the new main track
                    if (field === "trackProduct" && item.sheerRequired && (!item.sheerTrackProduct || item.sheerTrackProduct === item.trackProduct)) {
                        next.sheerTrackProduct = value;
                    }
                    return next;
                })
            }))
        })));
        const key = `${source.id}:${field}`;
        setAppliedFlash(key);
        setTimeout(() => setAppliedFlash(k => (k === key ? null : k)), 1500);
    };

    /** "Apply to selected" picker: which windows get the source window's product. */
    const [applyPick, setApplyPick] = useState<{ source: MeasurementItem; field: BulkProductField; selected: Set<string> } | null>(null);

    const productNameFor = (field: BulkProductField, id?: string) => {
        if (!id) return "";
        const list = field === "trackProduct" || field === "sheerTrackProduct" ? trackProducts : fabricProducts;
        return list.find((p: { id: string; name?: string }) => p.id === id)?.name || "";
    };

    const toggleApplyPick = (ids: string[], on: boolean) => {
        setApplyPick(prev => {
            if (!prev) return prev;
            const selected = new Set(prev.selected);
            ids.forEach(id => (on ? selected.add(id) : selected.delete(id)));
            return { ...prev, selected };
        });
    };

    const applyAllButton = (item: MeasurementItem, field: BulkProductField) => {
        const done = appliedFlash === `${item.id}:${field}`;
        const typeLabel = item.type === "Fabric Blind" ? "fabric blinds" : "curtains";
        const linkClass = "inline-flex items-center gap-0.5 text-[10px] font-medium text-blue-600 hover:text-blue-800 hover:underline disabled:text-zinc-300 disabled:no-underline disabled:cursor-not-allowed";
        if (done) {
            return <span className="ml-2 inline-flex items-center gap-0.5 text-[10px] font-medium text-green-600"><Check className="h-3 w-3" /> Applied</span>;
        }
        return (
            <span className="ml-2 inline-flex items-center gap-2">
                <button
                    type="button"
                    disabled={!item[field]}
                    onClick={() => applyProductToAll(item, field)}
                    title={item[field] ? `Use this for all ${typeLabel}` : "Select a product first"}
                    className={linkClass}
                >
                    <CopyCheck className="h-3 w-3" /> All
                </button>
                <button
                    type="button"
                    disabled={!item[field]}
                    onClick={() => setApplyPick({ source: item, field, selected: new Set() })}
                    title={item[field] ? `Choose which ${typeLabel} get this` : "Select a product first"}
                    className={linkClass}
                >
                    <ListChecks className="h-3 w-3" /> Select…
                </button>
            </span>
        );
    };

    const addItem = (floorId: string, roomId: string) => {
        setFloors(floors.map(f => {
            if (f.id === floorId) {
                return {
                    ...f,
                    rooms: f.rooms.map(r => {
                        if (r.id === roomId) {
                            return {
                                ...r,
                                items: [...r.items, {
                                    id: generateId(),
                                    name: `Window ${r.items.length + 1}`,
                                    width: "",
                                    height: "",
                                    type: "Curtain",
                                    remarks: "",
                                    quantity: "1",
                                    sqft: "0",
                                    fabricRequired: "0",
                                    images: [],
                                    trackRequired: true,
                                    sheerRequired: false,
                                    optional: false,
                                    optionalIncluded: false,
                                    curtainType: "Pinch Pleat",
                                    mountType: "Ceiling"
                                }]
                            };
                        }
                        return r;
                    })
                };
            }
            return f;
        }));
    };

    const removeItem = (floorId: string, roomId: string, itemId: string) => {
        setFloors(floors.map(f => {
            if (f.id === floorId) {
                return {
                    ...f,
                    rooms: f.rooms.map(r => {
                        if (r.id === roomId) {
                            return {
                                ...r,
                                items: r.items.filter(i => i.id !== itemId)
                            };
                        }
                        return r;
                    })
                };
            }
            return f;
        }));
    };

    const openAddProduct = (target: AddProductTarget) => (query: string) =>
        setAddProduct({ ...target, name: query, rate: "", saving: false, error: "" });

    const saveNewProduct = async () => {
        if (!addProduct) return;
        const name = addProduct.name.trim();
        const rate = parseFloat(addProduct.rate);
        if (!name) return setAddProduct({ ...addProduct, error: "Enter a product name." });
        if (addProduct.rate.trim() && !(rate >= 0)) return setAddProduct({ ...addProduct, error: "Rate must be zero or more." });
        setAddProduct({ ...addProduct, saving: true, error: "" });
        const res = await quickAddProduct({ name, rate: Number.isFinite(rate) ? rate : 0, kind: addProduct.kind });
        if (!res.success) {
            // Someone added the same name meanwhile: put it in the list so the merge options show
            if ("duplicate" in res && res.duplicate) setCatalogue((list) => upsertProduct(list, res.duplicate));
            return setAddProduct({ ...addProduct, saving: false, error: res.error });
        }
        pickProduct(addProduct, res.product);
    };

    /** Use an existing product instead of adding a duplicate; optionally sync its rate. */
    const mergeExisting = async (existing: { id: string }, syncRate: boolean) => {
        if (!addProduct) return;
        const rate = parseFloat(addProduct.rate);
        setAddProduct({ ...addProduct, saving: true, error: "" });
        const res = await mergeProductIntoPicker({ id: existing.id, kind: addProduct.kind, rate: syncRate && Number.isFinite(rate) ? rate : null });
        if (!res.success) return setAddProduct({ ...addProduct, saving: false, error: res.error });
        pickProduct(addProduct, res.product);
    };

    /** Show the product in every picker of its kind straight away (new rate too), then pick it on this window. */
    const pickProduct = (target: AddProductTarget, product: { id: string; name: string; rate: number; category?: string | null }) => {
        setCatalogue((list) => upsertProduct(list, product));
        if (target.kind === "TRACK") setTrackProducts((list) => upsertProduct(list, product));
        else if (target.kind === "FABRIC") setFabricProducts((list) => upsertProduct(list, product));
        else setBlindProducts((list) => upsertProduct(list, product));
        updateItem(target.floorId, target.roomId, target.itemId, target.field, product.id);
        setAddProduct(null);
    };

    const updateItem = (floorId: string, roomId: string, itemId: string, field: keyof MeasurementItem, value: any) => {
        setFloors(floors.map(f => {
            if (f.id === floorId) {
                return {
                    ...f,
                    rooms: f.rooms.map(r => {
                        if (r.id === roomId) {
                            return {
                                ...r,
                                items: r.items.map(i => {
                                    if (i.id === itemId) {
                                        // Important: We pass the NEW field and value to calculateValues
                                        return calculateValues(i, field, value);
                                    }
                                    return i;
                                })
                            };
                        }
                        return r;
                    })
                };
            }
            return f;
        }));
    };

    const updateRoomName = (floorId: string, roomId: string, name: string) => {
        setFloors(floors.map(f => {
            if (f.id === floorId) {
                return {
                    ...f,
                    rooms: f.rooms.map(r => r.id === roomId ? { ...r, name } : r)
                };
            }
            return f;
        }));
    };

    const updateFloorName = (floorId: string, name: string) => {
        setFloors(floors.map(f => f.id === floorId ? { ...f, name } : f));
    }

    const handleImageUpload = async (floorId: string, roomId: string, itemId: string, file: File) => {
        if (!file) return;

        const formData = new FormData();
        formData.append("file", file);

        try {
            // Optimistic UI could be added here, but for now we wait for upload
            const res = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });
            const data = await res.json();

            if (data.success) {
                setFloors(floors.map(f => {
                    if (f.id === floorId) {
                        return {
                            ...f,
                            rooms: f.rooms.map(r => {
                                if (r.id === roomId) {
                                    return {
                                        ...r,
                                        items: r.items.map(i => {
                                            if (i.id === itemId) {
                                                const currentImages = i.images || [];
                                                return { ...i, images: [...currentImages, data.url] };
                                            }
                                            return i;
                                        })
                                    };
                                }
                                return r;
                            })
                        };
                    }
                    return f;
                }));
            } else {
                alert("Failed to upload image: " + (data.details || data.error));
            }
        } catch (error) {
            console.error("Upload error:", error);
            alert("Error uploading image");
        }
    };

    const removeImage = (floorId: string, roomId: string, itemId: string, imgIndex: number) => {
        if (!confirm("Delete this image?")) return;
        setFloors(floors.map(f => {
            if (f.id === floorId) {
                return {
                    ...f,
                    rooms: f.rooms.map(r => {
                        if (r.id === roomId) {
                            return {
                                ...r,
                                items: r.items.map(i => {
                                    if (i.id === itemId && i.images) {
                                        const newImages = [...i.images];
                                        newImages.splice(imgIndex, 1);
                                        return { ...i, images: newImages };
                                    }
                                    return i;
                                })
                            };
                        }
                        return r;
                    })
                };
            }
            return f;
        }));
    };

    /** Saves the sheet; returns the save result, or null when it can't be saved yet. */
    const persist = async () => {
        // Auto-populate customer name from selected lead if not provided
        let finalCustomerName = customerName;
        if (!finalCustomerName && selectedLeadId) {
            const selectedLead = leads.find(l => l.id === selectedLeadId);
            if (selectedLead) {
                finalCustomerName = selectedLead.name;
                setCustomerName(selectedLead.name);
            }
        }

        // Skip validation if we're on a lead page (leadId is already set)
        if (!leadId && !title && !finalCustomerName && !selectedLeadId) {
            alert("Please provide a Title or select a Lead.");
            return null;
        }

        setLoading(true);
        const result = await saveMeasurement({
            id: measurementId,
            leadId: selectedLeadId || leadId || null,
            data: { floors, panelWidth: parseFloat(panelWidth) || 18 },
            referenceFiles,
            notes,
            customerName: finalCustomerName,
            title
        });
        setLoading(false);
        return result;
    };

    /** One click: save the sheet, then open a draft quotation filled from it (fabric, tracks, blinds, stitching). */
    const [makingQuotation, setMakingQuotation] = useState(false);
    const handleMakeQuotation = async () => {
        setMakingQuotation(true);
        const result = await persist();
        const id = measurementId || result?.data?.id;
        if (result?.success && id) {
            router.push(`/quotations/new?measurementId=${id}`);
            return;
        }
        setMakingQuotation(false);
        if (result) alert(result.error || "Failed to save measurements");
    };

    const handleSave = async () => {
        const result = await persist();
        if (!result) return;
        if (result.success) {
            if (!measurementId && !leadId && !selectedLeadId && result.data?.id) {
                // If creating new standalone, redirect to edit page
                router.push(`/measurements/${result.data.id}`);
            } else {
                router.refresh();
                alert("Measurements saved successfully!");
            }
        } else {
            alert(result.error || "Failed to save measurements");
        }
    };


    return (
        <div className="space-y-6 print:hidden">

            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                <div className="flex-1">
                    <h2 className="text-xl font-semibold">Measurements & Sizing</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">Manage floors, rooms, and window specifications</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="outline"
                        onClick={undo}
                        disabled={floorsHistory.length === 0}
                        title="Undo last change"
                        className="gap-2"
                    >
                        <Undo2 className="h-4 w-4" />
                        Undo
                    </Button>
                    <Button
                        variant="outline"
                        onClick={handleMakeQuotation}
                        disabled={loading || makingQuotation}
                        title="Saves this sheet and opens a quotation filled from it, with curtain stitching"
                        className="gap-2"
                    >
                        <FileText className="h-4 w-4" />
                        {makingQuotation ? "Opening..." : "Make Quotation"}
                    </Button>
                    <Button
                        onClick={handleSave}
                        disabled={loading}
                        className="w-full sm:w-auto gap-2 bg-blue-600 hover:bg-blue-700 shadow-md transition-all active:scale-95"
                    >
                        <Save className="h-4 w-4" />
                        {loading ? "Saving..." : "Save Changes"}
                    </Button>
                </div>
            </div>

            <div className="flex flex-wrap items-end gap-3 p-3 border rounded-md bg-zinc-50">
                <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                        Curtain Coverage per Panel (inches)
                    </label>
                    <Input
                        type="number"
                        value={panelWidth}
                        onChange={(e) => setPanelWidth(e.target.value)}
                        className="h-9 w-28"
                    />
                </div>
                <Button
                    variant="outline"
                    onClick={applyPanelWidthToAll}
                    className="h-9"
                >
                    Apply to Whole Sheet
                </Button>
                <p className="text-xs text-muted-foreground pb-2">
                    Recalculates every curtain&apos;s quantity, fabric &amp; track using this coverage. Default: 18&quot;.
                </p>
                {curtainCount > 0 && (
                    <Button
                        variant="outline"
                        onClick={() => setTrackOnAllCurtains(curtainsWithTrack === 0)}
                        className="h-9 sm:ml-auto"
                        title="Ticks or unticks Include Base Track on every curtain. Undo reverts it."
                    >
                        {curtainsWithTrack > 0 ? `Remove track from all curtains (${curtainsWithTrack})` : "Add track to all curtains"}
                    </Button>
                )}
            </div>

            <div className="p-3 border rounded-md bg-zinc-50 space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                    Import Measurement PDF / Photo
                </label>
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="file"
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        id="import-measurement-pdf"
                        className="hidden"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleImportMeasurementPdf(file);
                            e.target.value = "";
                        }}
                    />
                    <label
                        htmlFor="import-measurement-pdf"
                        className={`inline-flex items-center gap-1.5 text-sm border border-dashed rounded-md px-2.5 py-1.5 transition-colors text-zinc-600 ${importingPdf ? "opacity-50 pointer-events-none" : "cursor-pointer hover:bg-white"}`}
                    >
                        <Upload className="h-3.5 w-3.5" />
                        {importingPdf ? "Reading..." : "Upload a PDF or Photo"}
                    </label>
                    <p className="text-xs text-muted-foreground">
                        Re-uploading a PDF exported from this app restores the sheet exactly. Other PDFs or a photo/screenshot of a measurement table are read with AI (best effort - only widths/heights carry over; quantity/fabric/track are recalculated).
                    </p>
                </div>
            </div>

            <div className="p-3 border rounded-md bg-zinc-50 space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                    Reference Files
                </label>
                <div className="flex flex-wrap items-center gap-2">
                    {referenceFiles.map((file) => (
                        <span
                            key={file.url}
                            className="inline-flex items-center gap-1.5 text-sm bg-white border rounded-md pl-2.5 pr-1.5 py-1"
                        >
                            <Paperclip className="h-3.5 w-3.5 text-zinc-400" />
                            <a href={file.url} target="_blank" rel="noopener noreferrer" className="hover:underline text-blue-700 max-w-[200px] truncate">
                                {file.name}
                            </a>
                            <button
                                onClick={() => removeReferenceFile(file.url)}
                                className="p-0.5 hover:bg-red-100 rounded"
                                title="Remove file"
                            >
                                <X className="h-3.5 w-3.5 text-red-500" />
                            </button>
                        </span>
                    ))}
                    <input
                        type="file"
                        id="reference-file-upload"
                        className="hidden"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleReferenceFileUpload(file);
                            e.target.value = "";
                        }}
                    />
                    <label
                        htmlFor="reference-file-upload"
                        className="inline-flex items-center gap-1.5 text-sm border border-dashed rounded-md px-2.5 py-1.5 cursor-pointer hover:bg-white transition-colors text-zinc-600"
                    >
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingFile ? "Uploading..." : "Upload PDF / File"}
                    </label>
                </div>
            </div>

            {!leadId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Title / Reference</label>
                        <Input
                            placeholder="e.g. Dream House, Office Renovation"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="h-10"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Lead / Customer</label>
                        <SearchableSelect
                            options={[
                                ...leads.map((l: any) => ({ id: l.id, name: `${l.name} - ${l.city || "No city"}` })),
                                { id: "new", name: "+ Create New Lead" }
                            ]}
                            value={selectedLeadId}
                            onChange={(value) => {
                                if (value === "new") {
                                    setShowNewLeadForm(true);
                                    setSelectedLeadId("");
                                } else {
                                    setSelectedLeadId(value);
                                    setShowNewLeadForm(false);
                                    const selected = leads.find(l => l.id === value);
                                    if (selected) {
                                        setCustomerName(selected.name);
                                    }
                                }
                            }}
                            placeholder="Select lead or create new..."
                            className="h-10"
                        />
                    </div>
                </div>
            )}

            <div className="space-y-6">


                {floors.map((floor) => (
                    <Card key={floor.id} className="border-l-4 border-l-blue-500">
                        <CardHeader className="bg-zinc-50 border-b py-3">
                            <div className="flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-lg text-blue-800">Floor:</span>
                                    <Input
                                        value={floor.name}
                                        onChange={(e) => updateFloorName(floor.id, e.target.value)}
                                        className="h-8 w-48 font-semibold bg-transparent border-transparent hover:border-input focus:border-input focus:bg-white transition-colors"
                                    />
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => removeFloor(floor.id)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4 space-y-4">
                            {floor.rooms.map((room) => (
                                <div key={room.id} className="border rounded-md p-4 bg-white shadow-sm">
                                    <div className="flex justify-between items-center mb-4 pb-2 border-b">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-zinc-600">Room:</span>
                                            <Input
                                                value={room.name}
                                                onChange={(e) => updateRoomName(floor.id, room.id, e.target.value)}
                                                className="h-7 w-40 font-medium bg-transparent border-transparent hover:border-input focus:border-input focus:bg-white transition-colors"
                                            />
                                        </div>
                                        <Button variant="ghost" size="sm" onClick={() => removeRoom(floor.id, room.id)} className="text-red-500 h-7 w-7 p-0">
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>

                                    <div className="space-y-3">
                                        {room.items.map((item) => (
                                            <div key={item.id} className={`grid grid-cols-1 md:grid-cols-12 gap-3 items-start p-3 rounded-md border ${item.optional ? "bg-amber-50/40 border-amber-200" : "bg-zinc-50 border-zinc-100"}`}>
                                                <div className="md:col-span-3">
                                                    <label className="text-xs text-zinc-500 block mb-1">Name</label>
                                                    <Input
                                                        value={item.name}
                                                        onChange={(e) => updateItem(floor.id, room.id, item.id, 'name', e.target.value)}
                                                        className="h-8 text-sm"
                                                        placeholder="Window/Door"
                                                    />
                                                </div>
                                                <div className="md:col-span-2">
                                                    <label className="text-xs text-zinc-500 block mb-1">Type</label>
                                                    <select
                                                        className="h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                                        value={item.type}
                                                        onChange={(e) => updateItem(floor.id, room.id, item.id, 'type', e.target.value)}
                                                    >
                                                        <option value="Curtain">Curtain</option>
                                                        <option value="Blind">Blind</option>
                                                        <option value="Fabric Blind">Fabric Blind</option>
                                                    </select>
                                                </div>
                                                <div className="md:col-span-2">
                                                    <label className="text-xs text-zinc-500 block mb-1">Width x Height</label>
                                                    <div className="flex gap-1">
                                                        <Input
                                                            placeholder="W"
                                                            className="h-8 text-sm px-2"
                                                            value={item.width}
                                                            onChange={(e) => updateItem(floor.id, room.id, item.id, 'width', e.target.value)}
                                                        />
                                                        <span className="text-zinc-400 self-center">x</span>
                                                        <Input
                                                            placeholder="H"
                                                            className="h-8 text-sm px-2"
                                                            value={item.height}
                                                            onChange={(e) => updateItem(floor.id, room.id, item.id, 'height', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className={item.type === 'Fabric Blind' ? 'md:col-span-3' : 'md:col-span-2'}>
                                                    <label className="text-xs text-zinc-500 block mb-1">
                                                        {item.type === 'Blind'
                                                            ? 'Sq/ft'
                                                            : item.type === 'Fabric Blind'
                                                            ? 'Qty, Fabric & Sq/ft'
                                                            : 'Qty & Fabric'}
                                                    </label>
                                                    <div className="flex gap-2">
                                                        {(item.type === 'Curtain' || item.type === 'Fabric Blind') && (
                                                            <div className="relative flex-1">
                                                                <Input
                                                                    type="number"
                                                                    className="h-8 text-sm px-2 bg-yellow-50"
                                                                    value={item.quantity}
                                                                    onChange={(e) => updateItem(floor.id, room.id, item.id, 'quantity', e.target.value)}
                                                                    title={item.type === 'Fabric Blind' ? "Number of Blinds" : "Suggested Quantity (Editable)"}
                                                                />
                                                                <span className="text-[10px] text-zinc-400 absolute -bottom-4 left-0">Qty</span>
                                                            </div>
                                                        )}

                                                        {(item.type === 'Curtain' || item.type === 'Fabric Blind') && (
                                                            <div className="relative flex-1">
                                                                <div className="relative flex-1">
                                                                    <Input
                                                                        type="text"
                                                                        className="h-8 text-sm px-2 bg-slate-50 text-slate-700 font-medium"
                                                                        value={item.fabricRequired || ""}
                                                                        onChange={(e) => updateItem(floor.id, room.id, item.id, 'fabricRequired', e.target.value)}
                                                                    />
                                                                    <span className="text-[10px] text-zinc-400 absolute -bottom-4 left-0">Fabric (m)</span>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {(item.type === 'Blind' || item.type === 'Fabric Blind') && (
                                                            <div className="relative flex-1">
                                                                <div
                                                                    className="h-8 text-sm px-2 flex items-center bg-slate-100 rounded-md border text-slate-600"
                                                                    title="Blind area in sq.ft. (min 11 sqft & 39 in height per blind)"
                                                                >
                                                                    {item.sqft || 0}
                                                                </div>
                                                                <span className="text-[10px] text-zinc-400 absolute -bottom-4 left-0">Sq/ft</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {(item.type === 'Curtain' || item.type === 'Fabric Blind') && (
                                                    <div className="md:col-span-2">
                                                        <label className="text-xs text-zinc-500 block mb-1">
                                                            {item.type === 'Fabric Blind' ? 'Roman Channel?' : 'Track Required?'}
                                                        </label>
                                                        <div className="flex items-center h-8">
                                                            <label className="flex items-center gap-2 cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={item.trackRequired !== false}
                                                                    onChange={(e) => updateItem(floor.id, room.id, item.id, 'trackRequired', e.target.checked)}
                                                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                                />
                                                                <span className="text-sm text-slate-700">
                                                                    {item.type === 'Fabric Blind' ? 'Roman Channel' : 'Include Base Track'}
                                                                </span>
                                                            </label>
                                                        </div>
                                                    </div>
                                                )}

                                                {item.type === 'Curtain' && (
                                                    <div className="md:col-span-full bg-slate-50 border rounded-md p-2 flex flex-wrap gap-4 items-center">
                                                        <span className="text-xs text-slate-500 uppercase tracking-wide font-semibold pr-2 border-r">Hardware Options</span>
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="radio"
                                                                checked={item.mountType === "Wall"}
                                                                onChange={() => updateItem(floor.id, room.id, item.id, 'mountType', "Wall")}
                                                                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                            />
                                                            <span className="text-sm font-medium text-slate-700 hover:text-blue-600">Wall Mount</span>
                                                        </label>
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="radio"
                                                                checked={item.mountType !== "Wall"}
                                                                onChange={() => updateItem(floor.id, room.id, item.id, 'mountType', "Ceiling")}
                                                                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                            />
                                                            <span className="text-sm font-medium text-slate-700 hover:text-blue-600">Ceiling Mount</span>
                                                        </label>

                                                        <div className="w-px h-4 bg-slate-300 mx-1 hidden sm:block"></div>
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="radio"
                                                                checked={item.curtainType === "Ripple Fold"}
                                                                onChange={() => updateItem(floor.id, room.id, item.id, 'curtainType', "Ripple Fold")}
                                                                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                            />
                                                            <span className="text-sm font-medium text-slate-700 hover:text-blue-600">Ripple Fold</span>
                                                        </label>
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="radio"
                                                                checked={item.curtainType !== "Ripple Fold" && item.curtainType !== "Eyelet"}
                                                                onChange={() => updateItem(floor.id, room.id, item.id, 'curtainType', "Pinch Pleat")}
                                                                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                            />
                                                            <span className="text-sm font-medium text-slate-700 hover:text-blue-600">Pinch Pleat</span>
                                                        </label>
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="radio"
                                                                checked={item.curtainType === "Eyelet"}
                                                                onChange={() => updateItem(floor.id, room.id, item.id, 'curtainType', "Eyelet")}
                                                                className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                            />
                                                            <span className="text-sm font-medium text-slate-700 hover:text-blue-600">Eyelet</span>
                                                        </label>

                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={!!item.tiesRequired}
                                                                onChange={(e) => updateItem(floor.id, room.id, item.id, 'tiesRequired', e.target.checked)}
                                                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                                                            />
                                                            <span className="text-sm font-medium text-slate-700 hover:text-blue-600">Ties Required</span>
                                                        </label>
                                                    </div>
                                                )}

                                                {(item.type === 'Curtain' || item.type === 'Fabric Blind') && item.trackRequired !== false && (
                                                    <>
                                                        <div className="md:col-span-2">
                                                            <label className="text-xs text-zinc-500 block mb-1">
                                                                {item.type === 'Fabric Blind' ? 'Track · Roman Channel' : 'Track Product'}
                                                                {applyAllButton(item, 'trackProduct')}
                                                            </label>
                                                            <SearchableSelect
                                                                options={trackProducts.map((p: any) => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                                value={item.trackProduct || ""}
                                                                onChange={(value) => updateItem(floor.id, room.id, item.id, 'trackProduct', value)}
                                                                placeholder={item.type === 'Fabric Blind' ? "Select Roman channel..." : "Select track..."}
                                                                onCreate={openAddProduct({ kind: "TRACK", floorId: floor.id, roomId: room.id, itemId: item.id, field: "trackProduct" })}
                                                                createLabel={item.type === 'Fabric Blind' ? "Add Roman channel" : "Add track product"}
                                                                className="h-8"
                                                                renderOption={(opt) => (
                                                                    <div className="flex justify-between items-center w-full">
                                                                        <span className="font-medium text-xs">{opt.name}</span>
                                                                        <span className="text-[10px] text-zinc-400">₹{opt.rate}</span>
                                                                    </div>
                                                                )}
                                                            />
                                                        </div>
                                                        <div className="md:col-span-1">
                                                            <label className="text-xs text-zinc-500 block mb-1">
                                                                {item.type === 'Fabric Blind' ? 'Channel Size (in)' : 'Track Size (inches)'}
                                                            </label>
                                                            <Input
                                                                placeholder="Size"
                                                                className="h-8 text-sm"
                                                                type="number"
                                                                value={item.trackSize || ""}
                                                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                                                    updateItem(floor.id, room.id, item.id, 'trackSize', e.target.value);
                                                                }}
                                                            />
                                                            {item.trackSize && (
                                                                <span className="text-[10px] text-zinc-500">
                                                                    {(parseFloat(item.trackSize) / 12).toFixed(2)} ft
                                                                </span>
                                                            )}
                                                        </div>
                                                    </>
                                                )}

                                                {(item.type === 'Curtain' || item.type === 'Fabric Blind') && (
                                                    <div className="md:col-span-3">
                                                        <label className="text-xs text-zinc-500 block mb-1">
                                                            {item.type === 'Fabric Blind' ? 'Main Fabric Product' : 'Fabric Product'}
                                                            {applyAllButton(item, 'fabricProduct')}
                                                        </label>
                                                        <SearchableSelect
                                                            options={fabricProducts.map((p: any) => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                            value={item.fabricProduct || ""}
                                                            onChange={(value) => updateItem(floor.id, room.id, item.id, 'fabricProduct', value)}
                                                            placeholder="Select fabric..."
                                                            onCreate={openAddProduct({ kind: "FABRIC", floorId: floor.id, roomId: room.id, itemId: item.id, field: "fabricProduct" })}
                                                            createLabel="Add fabric"
                                                            className="h-8"
                                                            renderOption={(opt) => (
                                                                <div className="flex justify-between items-center w-full">
                                                                    <span className="font-medium text-xs">{opt.name}</span>
                                                                    <span className="text-[10px] text-zinc-400">₹{opt.rate}</span>
                                                                </div>
                                                            )}
                                                        />
                                                    </div>
                                                )}

                                                {/* Fabric Blind Backing Option (optional, same mtr as main fabric) */}
                                                {item.type === 'Fabric Blind' && (
                                                    <>
                                                        <div className="md:col-span-2">
                                                            <label className="text-xs text-zinc-500 block mb-1">Backing (Optional)</label>
                                                            <div className="flex items-center h-8">
                                                                <label className="flex items-center gap-2 cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={item.backingRequired || false}
                                                                        onChange={(e) => updateItem(floor.id, room.id, item.id, 'backingRequired', e.target.checked)}
                                                                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                                    />
                                                                    <span className="text-sm text-zinc-700">
                                                                        {item.backingRequired ? 'Yes (same mtr)' : 'No'}
                                                                    </span>
                                                                </label>
                                                            </div>
                                                        </div>

                                                        {item.backingRequired && (
                                                            <>
                                                                <div className="md:col-span-3">
                                                                    <label className="text-xs text-zinc-500 block mb-1">Backing Fabric Product{applyAllButton(item, 'backingProduct')}</label>
                                                                    <SearchableSelect
                                                                        options={fabricProducts.map((p: any) => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                                        value={item.backingProduct || ""}
                                                                        onChange={(value) => updateItem(floor.id, room.id, item.id, 'backingProduct', value)}
                                                                        placeholder="Select backing fabric..."
                                                                        onCreate={openAddProduct({ kind: "FABRIC", floorId: floor.id, roomId: room.id, itemId: item.id, field: "backingProduct" })}
                                                                        createLabel="Add fabric"
                                                                        className="h-8"
                                                                        renderOption={(opt) => (
                                                                            <div className="flex justify-between items-center w-full">
                                                                                <span className="font-medium text-xs">{opt.name}</span>
                                                                                <span className="text-[10px] text-zinc-400">₹{opt.rate}</span>
                                                                            </div>
                                                                        )}
                                                                    />
                                                                </div>
                                                                <div className="md:col-span-1">
                                                                    <label className="text-xs text-zinc-500 block mb-1">Backing (m)</label>
                                                                    <Input
                                                                        type="text"
                                                                        readOnly
                                                                        className="h-8 text-sm px-2 bg-slate-100 text-slate-700 font-medium"
                                                                        value={item.backingFabricRequired || item.fabricRequired || ""}
                                                                        title="Automatically matches Main Fabric (m)"
                                                                    />
                                                                </div>
                                                            </>
                                                        )}
                                                    </>
                                                )}

                                                {/* Sheer Curtain Option */}
                                                {item.type === 'Curtain' && (
                                                    <div className="md:col-span-2">
                                                        <label className="text-xs text-zinc-500 block mb-1">Sheer Required?</label>
                                                        <div className="flex items-center h-8">
                                                            <label className="flex items-center gap-2 cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={item.sheerRequired || false}
                                                                    onChange={(e) => updateItem(floor.id, room.id, item.id, 'sheerRequired', e.target.checked)}
                                                                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                                />
                                                                <span className="text-sm text-zinc-700">
                                                                    {item.sheerRequired ? 'Yes' : 'No'}
                                                                </span>
                                                            </label>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Sheer Fabric and Track Selection */}
                                                {item.type === 'Curtain' && item.sheerRequired && (
                                                    <>
                                                        <div className="md:col-span-3">
                                                            <label className="text-xs text-zinc-500 block mb-1">Sheer Fabric Product{applyAllButton(item, 'sheerFabricProduct')}</label>
                                                            <SearchableSelect
                                                                options={fabricProducts.map((p: any) => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                                value={item.sheerFabricProduct || ""}
                                                                onChange={(value) => updateItem(floor.id, room.id, item.id, 'sheerFabricProduct', value)}
                                                                placeholder="Select sheer fabric..."
                                                                onCreate={openAddProduct({ kind: "FABRIC", floorId: floor.id, roomId: room.id, itemId: item.id, field: "sheerFabricProduct" })}
                                                                createLabel="Add fabric"
                                                                className="h-8"
                                                                renderOption={(opt) => (
                                                                    <div className="flex justify-between items-center w-full">
                                                                        <span className="font-medium text-xs">{opt.name}</span>
                                                                        <span className="text-[10px] text-zinc-400">₹{opt.rate}</span>
                                                                    </div>
                                                                )}
                                                            />
                                                        </div>

                                                        <div className="md:col-span-1">
                                                            <label className="text-xs text-zinc-500 block mb-1">Sheer W x H</label>
                                                            <div className="flex items-center gap-1">
                                                                <Input
                                                                    placeholder="W"
                                                                    className="h-8 text-sm px-2"
                                                                    value={item.sheerWidth || item.width}
                                                                    onChange={(e) => updateItem(floor.id, room.id, item.id, 'sheerWidth', e.target.value)}
                                                                />
                                                                <span className="text-zinc-400 text-xs">x</span>
                                                                <Input
                                                                    placeholder="H"
                                                                    className="h-8 text-sm px-2"
                                                                    value={item.sheerHeight || item.height}
                                                                    onChange={(e) => updateItem(floor.id, room.id, item.id, 'sheerHeight', e.target.value)}
                                                                />
                                                            </div>
                                                        </div>

                                                        <div className="md:col-span-1">
                                                            <label className="text-xs text-zinc-500 block mb-1">Sheer Qty</label>
                                                            <Input
                                                                type="number"
                                                                className="h-8 text-sm px-2"
                                                                value={item.sheerQuantity || ""}
                                                                onChange={(e) => updateItem(floor.id, room.id, item.id, 'sheerQuantity', e.target.value)}
                                                                placeholder="Qty"
                                                            />
                                                        </div>

                                                        <div className="md:col-span-1">
                                                            <label className="text-xs text-zinc-500 block mb-1">Sheer Fabric (m)</label>
                                                            <Input
                                                                type="text"
                                                                className="h-8 text-sm px-2 bg-slate-50 text-slate-700 font-medium"
                                                                value={item.sheerFabricRequired || ""}
                                                                onChange={(e) => updateItem(floor.id, room.id, item.id, 'sheerFabricRequired', e.target.value)}
                                                                placeholder="Calc..."
                                                            />
                                                        </div>

                                                        {item.trackRequired !== false && (
                                                            <>
                                                                <div className="md:col-span-2">
                                                                    <label className="text-xs text-zinc-500 block mb-1">Sheer Track Product{applyAllButton(item, 'sheerTrackProduct')}</label>
                                                                    <SearchableSelect
                                                                        options={trackProducts.map((p: any) => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                                        value={item.sheerTrackProduct || ""}
                                                                        onChange={(value) => updateItem(floor.id, room.id, item.id, 'sheerTrackProduct', value)}
                                                                        placeholder="Select sheer track..."
                                                                        onCreate={openAddProduct({ kind: "TRACK", floorId: floor.id, roomId: room.id, itemId: item.id, field: "sheerTrackProduct" })}
                                                                        createLabel="Add track product"
                                                                        className="h-8"
                                                                        renderOption={(opt) => (
                                                                            <div className="flex justify-between items-center w-full">
                                                                                <span className="font-medium text-xs">{opt.name}</span>
                                                                                <span className="text-[10px] text-zinc-400">₹{opt.rate}</span>
                                                                            </div>
                                                                        )}
                                                                    />
                                                                    <span className="text-[10px] text-zinc-400">Defaults to main track</span>
                                                                </div>

                                                                <div className="md:col-span-1">
                                                                    <label className="text-xs text-zinc-500 block mb-1">Sheer Track Size (inches)</label>
                                                                    <Input
                                                                        placeholder="Size"
                                                                        className="h-8 text-sm"
                                                                        type="number"
                                                                        value={item.sheerTrackSize || item.trackSize || ""}
                                                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                                                            updateItem(floor.id, room.id, item.id, 'sheerTrackSize', e.target.value);
                                                                        }}
                                                                    />
                                                                    {item.sheerTrackSize && (
                                                                        <span className="text-[10px] text-zinc-500">
                                                                            {(parseFloat(item.sheerTrackSize) / 12).toFixed(2)} ft
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </>
                                                        )}
                                                    </>
                                                )}

                                                {item.type === 'Blind' && (
                                                    <div className="md:col-span-5">
                                                        <label className="text-xs text-zinc-500 block mb-1">Blind Product</label>
                                                        <SearchableSelect
                                                            options={blindProducts.map((p: any) => ({ id: p.id, name: p.name, rate: p.rate }))}
                                                            value={item.blindProduct || ""}
                                                            onChange={(value) => updateItem(floor.id, room.id, item.id, 'blindProduct', value)}
                                                            placeholder="Select blind..."
                                                            onCreate={openAddProduct({ kind: "BLIND", floorId: floor.id, roomId: room.id, itemId: item.id, field: "blindProduct" })}
                                                            createLabel="Add blind product"
                                                            className="h-8"
                                                            renderOption={(opt) => (
                                                                <div className="flex justify-between items-center w-full">
                                                                    <span className="font-medium text-xs">{opt.name}</span>
                                                                    <span className="text-[10px] text-zinc-400">₹{opt.rate}</span>
                                                                </div>
                                                            )}
                                                        />
                                                    </div>
                                                )}

                                                <div className={
                                                    item.type === 'Curtain'
                                                        ? (item.trackRequired !== false ? 'md:col-span-3' : 'md:col-span-5')
                                                        : 'md:col-span-3'
                                                }>
                                                    <label className="text-xs text-zinc-500 block mb-1">Remarks</label>
                                                    <Input
                                                        placeholder="Fabric, color, notes..."
                                                        className="h-8 text-sm"
                                                        value={item.remarks}
                                                        onChange={(e) => updateItem(floor.id, room.id, item.id, 'remarks', e.target.value)}
                                                    />
                                                </div>
                                                <div className="md:col-span-11 flex flex-wrap items-center gap-4 rounded-md border border-slate-200/80 bg-white/80 px-3 py-2">
                                                    <label className="flex items-center gap-2 cursor-pointer text-sm">
                                                        <input
                                                            type="checkbox"
                                                            checked={!!item.optional}
                                                            onChange={(e) => updateItem(floor.id, room.id, item.id, 'optional', e.target.checked)}
                                                            className="rounded border-gray-300 text-amber-600 focus:ring-amber-500 w-4 h-4"
                                                        />
                                                        <span className="font-medium text-slate-700">Optional</span>
                                                    </label>
                                                    {item.optional && (
                                                        <>
                                                            <label className="flex items-center gap-2 cursor-pointer text-sm">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={!!item.optionalIncluded}
                                                                    onChange={(e) => updateItem(floor.id, room.id, item.id, 'optionalIncluded', e.target.checked)}
                                                                    className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                                                                />
                                                                <span className="font-medium text-slate-700">Included in measurement file &amp; totals</span>
                                                            </label>
                                                            <span
                                                                className={`ml-auto text-xs font-medium px-2 py-0.5 rounded-full border ${
                                                                    item.optionalIncluded
                                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                        : "bg-amber-50 text-amber-800 border-amber-200"
                                                                }`}
                                                            >
                                                                {item.optionalIncluded ? "Optional · Included" : "Optional · Not Included"}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="md:col-span-1 flex flex-col items-center gap-2 pt-5">
                                                    <Button variant="ghost" size="sm" onClick={() => removeItem(floor.id, room.id, item.id)} className="text-red-500 hover:bg-red-50 h-8 w-8 p-0">
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                    <div className="relative">
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            id={`upload-${item.id}`}
                                                            className="hidden"
                                                            onChange={(e) => {
                                                                if (e.target.files?.[0]) {
                                                                    handleImageUpload(floor.id, room.id, item.id, e.target.files[0]);
                                                                    e.target.value = ''; // Reset input
                                                                }
                                                            }}
                                                        />
                                                        <label
                                                            htmlFor={`upload-${item.id}`}
                                                            className="flex items-center justify-center h-8 w-8 rounded-md cursor-pointer hover:bg-zinc-100 text-blue-500 transition-colors"
                                                            title="Upload Photo"
                                                        >
                                                            <Camera className="h-4 w-4" />
                                                        </label>
                                                    </div>
                                                </div>
                                                {/* Image Thumbnails */}
                                                {item.images && item.images.length > 0 && (
                                                    <div className="col-span-12 flex gap-3 overflow-x-auto pb-2 mt-2">
                                                        {item.images.map((img, idx) => (
                                                            <div key={idx} className="relative group flex-shrink-0">
                                                                <div className="h-20 w-20 rounded-md border border-zinc-200 overflow-hidden bg-white">
                                                                    <img src={img} alt={`Window ${idx + 1}`} className="h-full w-full object-cover" />
                                                                </div>
                                                                <button
                                                                    onClick={() => removeImage(floor.id, room.id, item.id, idx)}
                                                                    className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                                                                >
                                                                    <X className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                        <Button variant="outline" size="sm" onClick={() => addItem(floor.id, room.id)} className="w-full border-dashed text-zinc-500 hover:text-zinc-900">
                                            + Add Window / Door
                                        </Button>
                                    </div>
                                </div>
                            ))}
                            <Button variant="outline" onClick={() => addRoom(floor.id)} className="w-full py-6 border-dashed border-2">
                                + Add Room to {floor.name}
                            </Button>
                        </CardContent>
                    </Card>
                ))}

                <Button onClick={addFloor} className="w-full py-8 border-dashed border-2 text-lg font-medium text-zinc-500 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100">
                    + Add Floor
                </Button>

                <Card>
                    <CardHeader>
                        <CardTitle>General Notes</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <Textarea
                            placeholder="Any additional notes for this site..."
                            value={notes}
                            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes(e.target.value)}
                            className="min-h-[120px]"
                        />

                        <div className="flex justify-center pt-4 border-t">
                            <Button
                                onClick={handleSave}
                                disabled={loading}
                                size="lg"
                                className="w-full sm:w-64 gap-3 bg-blue-600 hover:bg-blue-700 shadow-lg text-lg h-14"
                            >
                                <Save className="h-5 w-5" />
                                {loading ? "Saving..." : "Finalize & Save"}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Mobile Sticky Save Bar */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-md border-t border-slate-200 z-[100] sm:hidden flex items-center justify-between gap-4 shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
                <div className="flex-1 truncate">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Draft Changes</p>
                    <p className="text-xs font-semibold text-slate-900 truncate">{title || initialTitle || "New Measurement"}</p>
                </div>
                <Button
                    onClick={handleSave}
                    disabled={loading}
                    size="sm"
                    className="gap-2 bg-blue-600 hover:bg-blue-700 px-6 h-10 shadow-md font-bold"
                >
                    <Save className="h-4 w-4" />
                    {loading ? "..." : "SAVE"}
                </Button>
            </div>

            {/* Spacer for sticky bar */}
            <div className="h-20 sm:hidden" />

            <Dialog open={!!addProduct} onOpenChange={(open) => { if (!open && !addProduct?.saving) setAddProduct(null); }}>
                {addProduct && (() => {
                    const { match, similar } = findExisting(catalogue, addProduct.name);
                    const typedRate = parseFloat(addProduct.rate);
                    const rateDiffers = !!match && addProduct.rate.trim() !== "" && Number.isFinite(typedRate) && typedRate !== match.rate;
                    const rateUnit = addProduct.kind === "TRACK" ? "ft" : addProduct.kind === "FABRIC" ? "metre" : "sq ft";
                    const describe = (p: any) => `₹${p.rate}${p.category ? ` · ${p.category}` : ""}${listedInPicker(addProduct.kind, p) ? "" : ` · not in ${KIND_LABEL[addProduct.kind]} list yet`}`;
                    return (
                    <form
                        onSubmit={(e) => { e.preventDefault(); saveNewProduct(); }}
                        className="contents"
                    >
                        <DialogHeader>
                            <DialogTitle>Add {KIND_LABEL[addProduct.kind]} product</DialogTitle>
                            <DialogDescription>Saved to the product list and selected on this window.</DialogDescription>
                        </DialogHeader>
                        <DialogContent>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-slate-600">Name</label>
                                <Input
                                    autoFocus
                                    value={addProduct.name}
                                    onChange={(e) => setAddProduct({ ...addProduct, name: e.target.value, error: "" })}
                                    placeholder={addProduct.kind === "TRACK" ? "e.g. Jumbo Track" : addProduct.kind === "FABRIC" ? "e.g. Blush fabric" : "e.g. Zebra blind"}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-slate-600">
                                    Rate (₹ per {rateUnit})
                                </label>
                                <Input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={addProduct.rate}
                                    onChange={(e) => setAddProduct({ ...addProduct, rate: e.target.value, error: "" })}
                                    placeholder="0"
                                />
                            </div>
                            {match && (
                                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
                                    <p className="font-medium text-amber-900">Already in the product list</p>
                                    <p className="text-amber-800"><span className="font-semibold">{match.name}</span> · {describe(match)}</p>
                                    <div className="flex flex-wrap gap-2">
                                        <Button type="button" size="sm" onClick={() => mergeExisting(match, false)} disabled={addProduct.saving}>
                                            Use existing
                                        </Button>
                                        {rateDiffers && (
                                            <Button type="button" size="sm" variant="outline" onClick={() => mergeExisting(match, true)} disabled={addProduct.saving}>
                                                Use & update rate ₹{match.rate} → ₹{typedRate}
                                            </Button>
                                        )}
                                    </div>
                                    <p className="text-xs text-amber-700">Nothing is duplicated. Stock and other details stay as they are.</p>
                                </div>
                            )}
                            {similar.length > 0 && (
                                <div className="space-y-1 text-sm">
                                    <p className="text-xs font-medium text-slate-500">Similar products already in the list</p>
                                    <div className="divide-y rounded-md border">
                                        {similar.map((p: any) => (
                                            <div key={p.id} className="flex items-center gap-2 px-3 py-1.5">
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-medium">{p.name}</p>
                                                    <p className="truncate text-xs text-slate-500">{describe(p)}</p>
                                                </div>
                                                <Button type="button" size="sm" variant="ghost" className="h-7 text-blue-600" onClick={() => mergeExisting(p, false)} disabled={addProduct.saving}>
                                                    Use
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {addProduct.error && !match && <p className="text-sm text-red-600">{addProduct.error}</p>}
                        </DialogContent>
                        <DialogFooter className="gap-2">
                            <Button type="button" variant="outline" onClick={() => setAddProduct(null)} disabled={addProduct.saving}>Cancel</Button>
                            <Button type="submit" disabled={addProduct.saving || !!match} title={match ? "This name is already in the product list" : undefined}>
                                {addProduct.saving ? "Saving..." : "Add & select"}
                            </Button>
                        </DialogFooter>
                    </form>
                    );
                })()}
            </Dialog>

            <Dialog open={!!applyPick} onOpenChange={(open) => { if (!open) setApplyPick(null); }}>
                {applyPick && (() => {
                    const { source, field, selected } = applyPick;
                    const productName = productNameFor(field, source[field]) || "this product";
                    const groups = floors
                        .map(floor => ({
                            floor,
                            rooms: floor.rooms
                                .map(room => ({ room, items: room.items.filter(i => i.id !== source.id && showsPicker(i, field, source.type)) }))
                                .filter(g => g.items.length > 0)
                        }))
                        .filter(g => g.rooms.length > 0);
                    const allIds = groups.flatMap(g => g.rooms.flatMap(r => r.items.map(i => i.id)));
                    const fieldLabel = {
                        trackProduct: source.type === "Fabric Blind" ? "Roman channel" : "track",
                        fabricProduct: "fabric",
                        backingProduct: "backing fabric",
                        sheerFabricProduct: "sheer fabric",
                        sheerTrackProduct: "sheer track",
                    }[field];
                    return (
                        <>
                            <DialogHeader>
                                <DialogTitle>Apply {fieldLabel} to selected</DialogTitle>
                                <DialogDescription>
                                    Tick the windows or rooms that should use <span className="font-semibold text-slate-800">{productName}</span>.
                                </DialogDescription>
                            </DialogHeader>
                            <DialogContent>
                                {allIds.length === 0 ? (
                                    <p className="text-sm text-slate-500">No other {source.type === "Fabric Blind" ? "fabric blinds" : "curtains"} use this field.</p>
                                ) : (
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3 text-xs">
                                            <button type="button" className="font-medium text-blue-600 hover:underline" onClick={() => toggleApplyPick(allIds, true)}>Select all</button>
                                            <button type="button" className="font-medium text-blue-600 hover:underline" onClick={() => toggleApplyPick(allIds, false)}>Clear</button>
                                            <span className="ml-auto text-slate-500">{selected.size} selected</span>
                                        </div>
                                        <div className="max-h-[50vh] space-y-3 overflow-y-auto pr-1">
                                            {groups.map(({ floor, rooms }) => (
                                                <div key={floor.id} className="space-y-2">
                                                    {groups.length > 1 && <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{floor.name}</p>}
                                                    {rooms.map(({ room, items }) => {
                                                        const ids = items.map(i => i.id);
                                                        const picked = ids.filter(id => selected.has(id)).length;
                                                        return (
                                                            <div key={room.id} className="rounded-md border">
                                                                <label className="flex cursor-pointer items-center gap-2 bg-slate-50 px-3 py-1.5 text-sm font-medium">
                                                                    <input
                                                                        type="checkbox"
                                                                        className="h-4 w-4 rounded border-gray-300 text-blue-600"
                                                                        checked={picked === ids.length}
                                                                        ref={(el) => { if (el) el.indeterminate = picked > 0 && picked < ids.length; }}
                                                                        onChange={(e) => toggleApplyPick(ids, e.target.checked)}
                                                                    />
                                                                    {room.name}
                                                                </label>
                                                                <div className="divide-y">
                                                                    {items.map(i => {
                                                                        const current = productNameFor(field, i[field]);
                                                                        return (
                                                                            <label key={i.id} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 pl-8 text-sm">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    className="h-4 w-4 rounded border-gray-300 text-blue-600"
                                                                                    checked={selected.has(i.id)}
                                                                                    onChange={(e) => toggleApplyPick([i.id], e.target.checked)}
                                                                                />
                                                                                <span className="flex-1 truncate">{i.name}</span>
                                                                                <span className={`truncate text-xs ${current ? "text-slate-500" : "italic text-slate-400"}`}>
                                                                                    {current || "not set"}
                                                                                </span>
                                                                            </label>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </DialogContent>
                            <DialogFooter className="gap-2">
                                <Button type="button" variant="outline" onClick={() => setApplyPick(null)}>Cancel</Button>
                                <Button
                                    type="button"
                                    disabled={selected.size === 0}
                                    onClick={() => { applyProductToAll(source, field, selected); setApplyPick(null); }}
                                >
                                    Apply to {selected.size} window{selected.size === 1 ? "" : "s"}
                                </Button>
                            </DialogFooter>
                        </>
                    );
                })()}
            </Dialog>
        </div>

    );
}
