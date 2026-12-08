"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    ArrowDown,
    ArrowUp,
    Check,
    ExternalLink,
    Globe,
    ImagePlus,
    Loader2,
    Plus,
    RotateCcw,
    Save,
    Trash2,
    Video,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    resetSiteContentAction,
    saveSiteContentAction,
} from "@/lib/actions/site-content-actions";
import {
    DEFAULT_SITE_CONTENT,
    type SiteCollectionCard,
    type SiteContent,
    type SiteHeroSlide,
    type SiteLookbookRoom,
    type SitePastWorkItem,
    type SiteReelItem,
} from "@/lib/site-content";

type SectionTabId =
    | "announcement"
    | "hero"
    | "collections"
    | "lookbook"
    | "atelier"
    | "reels"
    | "featured"
    | "showroom";

const SECTION_TABS: { id: SectionTabId; label: string; summary: string }[] = [
    { id: "announcement", label: "Announcement & Highlights", summary: "Top promo strip & 4 studio badges" },
    { id: "hero", label: "Hero Carousel", summary: "Full-width slides, titles, photos & buttons" },
    { id: "collections", label: "Curated Collections", summary: "Collection cards & category photos" },
    { id: "lookbook", label: "Room Lookbook", summary: "Interactive room tabs, swatches & pairings" },
    { id: "atelier", label: "Atelier & Process", summary: "Workshop story, photo & 4 numbered steps" },
    { id: "reels", label: "Reels & Past Work", summary: "Instagram reels & completed home photos" },
    { id: "featured", label: "Boutique Header", summary: "Section title & Shop shortcut link" },
    { id: "showroom", label: "Showroom & Footer", summary: "WhatsApp, phones, address, hours & footer" },
];

const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

const textareaClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 min-h-[84px]";

function moveArrayItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return items;
    const copy = [...items];
    const [picked] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, picked);
    return copy;
}

function updateArrayItem<T>(items: T[], index: number, patch: Partial<T>): T[] {
    return items.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
}

function removeArrayItem<T>(items: T[], index: number, minLength = 1): T[] {
    if (items.length <= minLength) return items;
    return items.filter((_, idx) => idx !== index);
}

interface FieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    hint?: string;
    multiline?: boolean;
}

function TextField({ label, value, onChange, placeholder, hint, multiline }: FieldProps) {
    const id = React.useId();
    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                {label}
            </label>
            {multiline ? (
                <textarea
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className={textareaClass}
                />
            ) : (
                <input
                    id={id}
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className={inputClass}
                />
            )}
            {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
        </div>
    );
}

interface ImageFieldProps {
    label: string;
    imageUrl: string;
    imageAlt: string;
    onChangeUrl: (url: string) => void;
    onChangeAlt: (alt: string) => void;
}

function ImageUploadField({ label, imageUrl, imageAlt, onChangeUrl, onChangeAlt }: ImageFieldProps) {
    const [uploading, setUploading] = React.useState(false);
    const fileInputId = React.useId();
    const urlInputId = React.useId();
    const altInputId = React.useId();

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/upload", { method: "POST", body: formData });
            const json = await res.json();
            if (!res.ok || !json.success || !json.url) {
                throw new Error(json.error || "Upload failed");
            }
            onChangeUrl(json.url);
            toast.success("Image uploaded — remember to Save & Publish.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not upload image");
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    };

    return (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
                    {imageUrl ? (
                        <img src={imageUrl} alt={imageAlt || label} className="h-full w-full object-cover" />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                            No image
                        </div>
                    )}
                </div>

                <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor={urlInputId} className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            {label}
                        </label>
                        <div>
                            <input
                                id={fileInputId}
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                disabled={uploading}
                                className="sr-only"
                            />
                            <label
                                htmlFor={fileInputId}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-100"
                            >
                                {uploading ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <ImagePlus className="h-3.5 w-3.5 text-indigo-600" />
                                )}
                                {uploading ? "Uploading..." : "Upload New Photo"}
                            </label>
                        </div>
                    </div>
                    <input
                        id={urlInputId}
                        type="text"
                        value={imageUrl}
                        onChange={(e) => onChangeUrl(e.target.value)}
                        placeholder="/home/hero-curtains.jpg or https://..."
                        className={inputClass}
                    />
                </div>
            </div>

            <div className="space-y-1">
                <label htmlFor={altInputId} className="block text-[11px] font-medium text-slate-500">
                    Photo description (for accessibility & SEO)
                </label>
                <input
                    id={altInputId}
                    type="text"
                    value={imageAlt}
                    onChange={(e) => onChangeAlt(e.target.value)}
                    placeholder="Describe what appears in this image"
                    className={inputClass}
                />
            </div>
        </div>
    );
}

interface VideoUploadFieldProps {
    videoUrl: string;
    onChangeUrl: (url: string) => void;
}

function VideoUploadField({ videoUrl, onChangeUrl }: VideoUploadFieldProps) {
    const [uploading, setUploading] = React.useState(false);
    const fileInputId = React.useId();
    const urlInputId = React.useId();

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);
            const res = await fetch("/api/upload", { method: "POST", body: formData });
            const json = await res.json();
            if (!res.ok || !json.success || !json.url) {
                throw new Error(json.error || "Video upload failed");
            }
            onChangeUrl(json.url);
            toast.success("Reel video uploaded — click Save & Publish to go live.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not upload video");
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    };

    return (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={urlInputId} className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Playable Reel Video (MP4 / WebM / MOV)
                </label>
                <div>
                    <input
                        id={fileInputId}
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/*"
                        onChange={handleFileChange}
                        disabled={uploading}
                        className="sr-only"
                    />
                    <label
                        htmlFor={fileInputId}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs hover:bg-indigo-50"
                    >
                        {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Video className="h-3.5 w-3.5" />}
                        {uploading ? "Uploading..." : "Upload Reel Video"}
                    </label>
                </div>
            </div>
            <input
                id={urlInputId}
                type="text"
                value={videoUrl}
                onChange={(e) => onChangeUrl(e.target.value)}
                placeholder="Upload a reel MP4 above or paste a direct .mp4 URL to play inline"
                className={inputClass}
            />
        </div>
    );
}

interface OrderButtonsProps {
    index: number;
    total: number;
    minLength?: number;
    onMove: (dir: -1 | 1) => void;
    onRemove: () => void;
}

function ItemOrderControls({ index, total, minLength = 1, onMove, onRemove }: OrderButtonsProps) {
    return (
        <div className="flex items-center gap-1">
            <button
                type="button"
                aria-label="Move item up"
                disabled={index === 0}
                onClick={() => onMove(-1)}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
                <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
                type="button"
                aria-label="Move item down"
                disabled={index === total - 1}
                onClick={() => onMove(1)}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
                <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
                type="button"
                aria-label="Remove item"
                disabled={total <= minLength}
                onClick={onRemove}
                className="rounded-md border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:opacity-40"
            >
                <Trash2 className="h-3.5 w-3.5" />
            </button>
        </div>
    );
}

interface WebsiteContentEditorProps {
    initialContent: SiteContent;
}

export function WebsiteContentEditor({ initialContent }: WebsiteContentEditorProps) {
    const [content, setContent] = React.useState<SiteContent>(initialContent);
    const [savedSnapshot, setSavedSnapshot] = React.useState<string>(() => JSON.stringify(initialContent));
    const [activeTab, setActiveTab] = React.useState<SectionTabId>("announcement");
    const [saving, setSaving] = React.useState(false);
    const [confirmReset, setConfirmReset] = React.useState(false);
    const tabListId = React.useId();

    const isDirty = React.useMemo(
        () => JSON.stringify(content) !== savedSnapshot,
        [content, savedSnapshot],
    );

    React.useEffect(() => {
        if (!confirmReset) return;
        const timer = window.setTimeout(() => setConfirmReset(false), 5000);
        return () => window.clearTimeout(timer);
    }, [confirmReset]);

    const handleSave = async (e?: React.FormEvent) => {
        e?.preventDefault();
        setSaving(true);
        try {
            const res = await saveSiteContentAction(content);
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            setContent(res.content);
            setSavedSnapshot(JSON.stringify(res.content));
            toast.success("Website content published live!");
        } catch {
            toast.error("Failed to save website changes.");
        } finally {
            setSaving(false);
        }
    };

    const handleReset = async () => {
        if (!confirmReset) {
            setConfirmReset(true);
            return;
        }
        setConfirmReset(false);
        setSaving(true);
        try {
            const res = await resetSiteContentAction();
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            setContent(res.content);
            setSavedSnapshot(JSON.stringify(res.content));
            toast.success("Website restored to default studio copy & images.");
        } catch {
            toast.error("Failed to reset website content.");
        } finally {
            setSaving(false);
        }
    };

    const addHeroSlide = () => {
        const nextSlide: SiteHeroSlide = {
            ...DEFAULT_SITE_CONTENT.heroSlides[0],
            id: `slide-${Date.now()}`,
            eyebrow: "New Feature",
            headline: "Tailored Drapery",
            italicAccent: "Crafted for You.",
        };
        setContent((prev) => ({ ...prev, heroSlides: [...prev.heroSlides, nextSlide] }));
    };

    const addCollectionCard = () => {
        const nextCard: SiteCollectionCard = {
            id: `collection-${Date.now()}`,
            title: "New Collection",
            subtitle: "Textured · Bespoke",
            caption: "Hand-finished drapes and upholstery fabrics tailored to your space.",
            image: "/home/hero-curtains.jpg",
            alt: "Tailored curtain fabric display",
            href: "/shop",
        };
        setContent((prev) => ({
            ...prev,
            collectionsSection: {
                ...prev.collectionsSection,
                items: [...prev.collectionsSection.items, nextCard],
            },
        }));
    };

    const addLookbookRoom = () => {
        const nextRoom: SiteLookbookRoom = {
            ...DEFAULT_SITE_CONTENT.lookbookSection.rooms[0],
            id: `room-${Date.now()}`,
            tabLabel: "New Room",
            room: "Custom Space",
            title: "Custom Fabric Pairing",
            pairings: DEFAULT_SITE_CONTENT.lookbookSection.rooms[0].pairings.map((p) => ({ ...p })),
            swatches: DEFAULT_SITE_CONTENT.lookbookSection.rooms[0].swatches.map((s) => ({ ...s })),
        };
        setContent((prev) => ({
            ...prev,
            lookbookSection: {
                ...prev.lookbookSection,
                rooms: [...prev.lookbookSection.rooms, nextRoom],
            },
        }));
    };

    const addReelItem = () => {
        const nextReel: SiteReelItem = {
            id: `reel-${Date.now()}`,
            title: "New Studio Installation Reel",
            caption: "Tailored curtains and silent hardware crafted in Panipat.",
            reelUrl: content.reelsSection.instagramUrl,
            thumbnail: "/home/hero-curtains.jpg",
            thumbnailAlt: "Chawla Parde Wala Instagram reel thumbnail",
        };
        setContent((prev) => ({
            ...prev,
            reelsSection: {
                ...prev.reelsSection,
                items: [...prev.reelsSection.items, nextReel],
            },
        }));
    };

    const addPastWorkItem = () => {
        const nextWork: SitePastWorkItem = {
            id: `work-${Date.now()}`,
            title: "Completed Home Drapery Project",
            location: "Panipat, Haryana",
            scope: "Curtains · Sheers · Tracks",
            caption: "Custom laser measurement and clean site fitting completed within 2 weeks.",
            image: "/home/hero-curtains.jpg",
            alt: "Completed curtain installation",
        };
        setContent((prev) => ({
            ...prev,
            pastWorkSection: {
                ...prev.pastWorkSection,
                items: [...prev.pastWorkSection.items, nextWork],
            },
        }));
    };

    return (
        <form onSubmit={handleSave} className="space-y-6 pb-12">
            {/* Top Sticky Header */}
            <div className="sticky top-0 z-20 -mx-2 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur-md sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                <Globe className="h-5 w-5" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                                    Website Content Manager
                                </h1>
                                <p className="text-xs text-slate-500">
                                    Edit homepage banners, collections, lookbook, studio photos, and contact info without code.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {isDirty ? (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                                Unsaved changes
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                                <Check className="h-3.5 w-3.5" />
                                Live &amp; synced
                            </span>
                        )}

                        <a
                            href="/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            Preview Home
                            <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        <Button
                            type="button"
                            variant={confirmReset ? "destructive" : "outline"}
                            onClick={handleReset}
                            disabled={saving}
                            className="h-10 gap-1.5 text-xs"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {confirmReset ? "Click Again to Confirm Reset" : "Reset Defaults"}
                        </Button>

                        <Button type="submit" disabled={saving || !isDirty} className="h-10 gap-1.5 text-xs">
                            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                            {saving ? "Publishing..." : "Save & Publish"}
                        </Button>
                    </div>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                {/* Section Selector Sidebar */}
                <div
                    role="tablist"
                    aria-label="Website sections"
                    className="lg:col-span-3 flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
                >
                    {SECTION_TABS.map((tab) => {
                        const selected = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                id={`${tabListId}-tab-${tab.id}`}
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                aria-controls={`${tabListId}-panel`}
                                onClick={() => setActiveTab(tab.id)}
                                className={`min-w-[200px] lg:min-w-0 rounded-xl border p-3.5 text-left transition-all ${selected
                                    ? "border-indigo-500 bg-indigo-50/70 shadow-xs"
                                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                                    }`}
                            >
                                <p className={`text-sm font-semibold ${selected ? "text-indigo-900" : "text-slate-900"}`}>
                                    {tab.label}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500">{tab.summary}</p>
                            </button>
                        );
                    })}
                </div>

                {/* Active Editor Panel */}
                <div
                    id={`${tabListId}-panel`}
                    role="tabpanel"
                    aria-labelledby={`${tabListId}-tab-${activeTab}`}
                    className="lg:col-span-9 space-y-6"
                >
                    {activeTab === "announcement" && (
                        <>
                            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
                                <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">Top Announcement Strip</h2>
                                        <p className="text-xs text-slate-500">
                                            Dark bar above the navigation menu for offers, studio notices, or quick tracking links.
                                        </p>
                                    </div>
                                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={content.announcement.enabled}
                                            onChange={(e) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    announcement: { ...prev.announcement, enabled: e.target.checked },
                                                }))
                                            }
                                            className="h-4 w-4 rounded accent-indigo-600"
                                        />
                                        Show Bar
                                    </label>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <TextField
                                        label="Left Badge"
                                        value={content.announcement.badge}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                announcement: { ...prev.announcement, badge: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Middle Notice Text"
                                        value={content.announcement.text}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                announcement: { ...prev.announcement, text: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Link Label (optional)"
                                        value={content.announcement.ctaLabel}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                announcement: { ...prev.announcement, ctaLabel: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Link URL"
                                        value={content.announcement.ctaHref}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                announcement: { ...prev.announcement, ctaHref: v },
                                            }))
                                        }
                                        hint="e.g. /my-orders, /shop, or /contact"
                                    />
                                    <div className="sm:col-span-2">
                                        <TextField
                                            label="Header Tagline Line (below navigation)"
                                            value={content.announcement.headerTagline}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    announcement: { ...prev.announcement, headerTagline: v },
                                                }))
                                            }
                                            hint="Leave blank to hide the tagline bar under the main navigation."
                                        />
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">Studio Highlights Strip</h2>
                                        <p className="text-xs text-slate-500">Four trust badges displayed right below the main hero banner.</p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setContent((prev) => ({
                                                ...prev,
                                                highlights: [
                                                    ...prev.highlights,
                                                    { title: "New Highlight", sub: "Short supporting subtitle" },
                                                ],
                                            }))
                                        }
                                    >
                                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                                        Add Badge
                                    </Button>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    {content.highlights.map((item, idx) => (
                                        <fieldset
                                            key={idx}
                                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                                        >
                                            <div className="flex items-center justify-between">
                                                <legend className="text-xs font-bold text-slate-700">Badge {idx + 1}</legend>
                                                <ItemOrderControls
                                                    index={idx}
                                                    total={content.highlights.length}
                                                    onMove={(dir) =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            highlights: moveArrayItem(prev.highlights, idx, dir),
                                                        }))
                                                    }
                                                    onRemove={() =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            highlights: removeArrayItem(prev.highlights, idx, 1),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <TextField
                                                label="Title"
                                                value={item.title}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        highlights: updateArrayItem(prev.highlights, idx, { title: v }),
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Subtitle"
                                                value={item.sub}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        highlights: updateArrayItem(prev.highlights, idx, { sub: v }),
                                                    }))
                                                }
                                            />
                                        </fieldset>
                                    ))}
                                </div>
                            </section>
                        </>
                    )}

                    {activeTab === "hero" && (
                        <section className="space-y-4">
                            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">Hero Carousel Slides ({content.heroSlides.length})</h2>
                                    <p className="text-xs text-slate-500">Large editorial banners at the top of the home page.</p>
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={addHeroSlide}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add Slide
                                </Button>
                            </div>

                            {content.heroSlides.map((slide, idx) => (
                                <fieldset
                                    key={slide.id}
                                    className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs"
                                >
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                        <legend className="text-sm font-bold text-slate-900">
                                            Slide {idx + 1}: {slide.headline}
                                        </legend>
                                        <ItemOrderControls
                                            index={idx}
                                            total={content.heroSlides.length}
                                            onMove={(dir) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    heroSlides: moveArrayItem(prev.heroSlides, idx, dir),
                                                }))
                                            }
                                            onRemove={() =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    heroSlides: removeArrayItem(prev.heroSlides, idx, 1),
                                                }))
                                            }
                                        />
                                    </div>

                                    <ImageUploadField
                                        label="Slide Background Photo"
                                        imageUrl={slide.image}
                                        imageAlt={slide.imageAlt}
                                        onChangeUrl={(url) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                heroSlides: updateArrayItem(prev.heroSlides, idx, { image: url }),
                                            }))
                                        }
                                        onChangeAlt={(alt) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                heroSlides: updateArrayItem(prev.heroSlides, idx, { imageAlt: alt }),
                                            }))
                                        }
                                    />

                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <TextField
                                            label="Eyebrow Tag"
                                            value={slide.eyebrow}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    heroSlides: updateArrayItem(prev.heroSlides, idx, { eyebrow: v }),
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Main Headline"
                                            value={slide.headline}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    heroSlides: updateArrayItem(prev.heroSlides, idx, { headline: v }),
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Italic Accent Line"
                                            value={slide.italicAccent}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    heroSlides: updateArrayItem(prev.heroSlides, idx, { italicAccent: v }),
                                                }))
                                            }
                                        />
                                    </div>

                                    <TextField
                                        label="Description"
                                        multiline
                                        value={slide.description}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                heroSlides: updateArrayItem(prev.heroSlides, idx, { description: v }),
                                            }))
                                        }
                                    />

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                                            <p className="text-xs font-bold text-slate-700">Primary Button</p>
                                            <TextField
                                                label="Button Text"
                                                value={slide.primaryCtaLabel}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        heroSlides: updateArrayItem(prev.heroSlides, idx, { primaryCtaLabel: v }),
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Destination Link"
                                                value={slide.primaryCtaHref}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        heroSlides: updateArrayItem(prev.heroSlides, idx, { primaryCtaHref: v }),
                                                    }))
                                                }
                                            />
                                        </div>

                                        <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-bold text-slate-700">Secondary Button</p>
                                                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(slide.secondaryCtaExternal)}
                                                        onChange={(e) =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                heroSlides: updateArrayItem(prev.heroSlides, idx, {
                                                                    secondaryCtaExternal: e.target.checked,
                                                                }),
                                                            }))
                                                        }
                                                        className="h-3.5 w-3.5 accent-indigo-600"
                                                    />
                                                    Open in new tab
                                                </label>
                                            </div>
                                            <TextField
                                                label="Button Text"
                                                value={slide.secondaryCtaLabel}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        heroSlides: updateArrayItem(prev.heroSlides, idx, { secondaryCtaLabel: v }),
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Destination Link"
                                                value={slide.secondaryCtaHref}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        heroSlides: updateArrayItem(prev.heroSlides, idx, { secondaryCtaHref: v }),
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                </fieldset>
                            ))}
                        </section>
                    )}

                    {activeTab === "collections" && (
                        <section className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                                <h2 className="text-base font-bold text-slate-900">Curated Collections Section Heading</h2>
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <TextField
                                        label="Eyebrow"
                                        value={content.collectionsSection.eyebrow}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                collectionsSection: { ...prev.collectionsSection, eyebrow: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Heading"
                                        value={content.collectionsSection.heading}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                collectionsSection: { ...prev.collectionsSection, heading: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Italic Accent"
                                        value={content.collectionsSection.italicAccent}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                collectionsSection: { ...prev.collectionsSection, italicAccent: v },
                                            }))
                                        }
                                    />
                                </div>
                                <TextField
                                    label="Right-Side Summary"
                                    multiline
                                    value={content.collectionsSection.description}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            collectionsSection: { ...prev.collectionsSection, description: v },
                                        }))
                                    }
                                />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <TextField
                                        label="Link Label"
                                        value={content.collectionsSection.ctaLabel}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                collectionsSection: { ...prev.collectionsSection, ctaLabel: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Link URL"
                                        value={content.collectionsSection.ctaHref}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                collectionsSection: { ...prev.collectionsSection, ctaHref: v },
                                            }))
                                        }
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Collection Cards ({content.collectionsSection.items.length})</h3>
                                    <p className="text-xs text-slate-500">Portrait cards showcasing main fabric categories.</p>
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={addCollectionCard}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add Card
                                </Button>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                {content.collectionsSection.items.map((card, idx) => (
                                    <fieldset
                                        key={card.id}
                                        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-xs"
                                    >
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                            <legend className="text-sm font-bold text-slate-900">{card.title}</legend>
                                            <ItemOrderControls
                                                index={idx}
                                                total={content.collectionsSection.items.length}
                                                onMove={(dir) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        collectionsSection: {
                                                            ...prev.collectionsSection,
                                                            items: moveArrayItem(prev.collectionsSection.items, idx, dir),
                                                        },
                                                    }))
                                                }
                                                onRemove={() =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        collectionsSection: {
                                                            ...prev.collectionsSection,
                                                            items: removeArrayItem(prev.collectionsSection.items, idx, 1),
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>

                                        <ImageUploadField
                                            label="Card Portrait Photo"
                                            imageUrl={card.image}
                                            imageAlt={card.alt}
                                            onChangeUrl={(url) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    collectionsSection: {
                                                        ...prev.collectionsSection,
                                                        items: updateArrayItem(prev.collectionsSection.items, idx, { image: url }),
                                                    },
                                                }))
                                            }
                                            onChangeAlt={(alt) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    collectionsSection: {
                                                        ...prev.collectionsSection,
                                                        items: updateArrayItem(prev.collectionsSection.items, idx, { alt }),
                                                    },
                                                }))
                                            }
                                        />

                                        <TextField
                                            label="Title"
                                            value={card.title}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    collectionsSection: {
                                                        ...prev.collectionsSection,
                                                        items: updateArrayItem(prev.collectionsSection.items, idx, { title: v }),
                                                    },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Subtitle"
                                            value={card.subtitle}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    collectionsSection: {
                                                        ...prev.collectionsSection,
                                                        items: updateArrayItem(prev.collectionsSection.items, idx, { subtitle: v }),
                                                    },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Caption"
                                            multiline
                                            value={card.caption}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    collectionsSection: {
                                                        ...prev.collectionsSection,
                                                        items: updateArrayItem(prev.collectionsSection.items, idx, { caption: v }),
                                                    },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Target Link"
                                            value={card.href}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    collectionsSection: {
                                                        ...prev.collectionsSection,
                                                        items: updateArrayItem(prev.collectionsSection.items, idx, { href: v }),
                                                    },
                                                }))
                                            }
                                        />
                                    </fieldset>
                                ))}
                            </div>
                        </section>
                    )}

                    {activeTab === "lookbook" && (
                        <section className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                                <h2 className="text-base font-bold text-slate-900">Lookbook Section Heading</h2>
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <TextField
                                        label="Eyebrow"
                                        value={content.lookbookSection.eyebrow}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                lookbookSection: { ...prev.lookbookSection, eyebrow: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Heading"
                                        value={content.lookbookSection.heading}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                lookbookSection: { ...prev.lookbookSection, heading: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Italic Accent"
                                        value={content.lookbookSection.italicAccent}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                lookbookSection: { ...prev.lookbookSection, italicAccent: v },
                                            }))
                                        }
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Room Lookbook Tabs ({content.lookbookSection.rooms.length})</h3>
                                    <p className="text-xs text-slate-500">Interactive room pairings with swatches and fabric notes.</p>
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={addLookbookRoom}>
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add Room Tab
                                </Button>
                            </div>

                            {content.lookbookSection.rooms.map((room, rIdx) => (
                                <fieldset
                                    key={room.id}
                                    className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs"
                                >
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                        <legend className="text-sm font-bold text-slate-900">
                                            Tab {rIdx + 1}: {room.tabLabel} — {room.title}
                                        </legend>
                                        <ItemOrderControls
                                            index={rIdx}
                                            total={content.lookbookSection.rooms.length}
                                            onMove={(dir) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: moveArrayItem(prev.lookbookSection.rooms, rIdx, dir),
                                                    },
                                                }))
                                            }
                                            onRemove={() =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: removeArrayItem(prev.lookbookSection.rooms, rIdx, 1),
                                                    },
                                                }))
                                            }
                                        />
                                    </div>

                                    <ImageUploadField
                                        label="Room Lookbook Photo"
                                        imageUrl={room.image}
                                        imageAlt={room.imageAlt}
                                        onChangeUrl={(url) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                lookbookSection: {
                                                    ...prev.lookbookSection,
                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { image: url }),
                                                },
                                            }))
                                        }
                                        onChangeAlt={(alt) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                lookbookSection: {
                                                    ...prev.lookbookSection,
                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { imageAlt: alt }),
                                                },
                                            }))
                                        }
                                    />

                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <TextField
                                            label="Tab Pill Label"
                                            value={room.tabLabel}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { tabLabel: v }),
                                                    },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Room Eyebrow"
                                            value={room.room}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { room: v }),
                                                    },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Shop Button Link"
                                            value={room.shopHref}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { shopHref: v }),
                                                    },
                                                }))
                                            }
                                        />
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <TextField
                                            label="Room Title"
                                            value={room.title}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { title: v }),
                                                    },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Subtitle"
                                            value={room.subtitle}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    lookbookSection: {
                                                        ...prev.lookbookSection,
                                                        rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { subtitle: v }),
                                                    },
                                                }))
                                            }
                                        />
                                    </div>

                                    <TextField
                                        label="Story / Description"
                                        multiline
                                        value={room.description}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                lookbookSection: {
                                                    ...prev.lookbookSection,
                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, { description: v }),
                                                },
                                            }))
                                        }
                                    />

                                    <div className="grid gap-4 lg:grid-cols-2">
                                        {/* Pairings */}
                                        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-bold text-slate-700">Pairing Notes</p>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            lookbookSection: {
                                                                ...prev.lookbookSection,
                                                                rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                    pairings: [...room.pairings, { label: "Layer", value: "Custom texture" }],
                                                                }),
                                                            },
                                                        }))
                                                    }
                                                    className="text-xs font-semibold text-indigo-600 hover:underline"
                                                >
                                                    + Add Line
                                                </button>
                                            </div>
                                            {room.pairings.map((pair, pIdx) => (
                                                <div key={pIdx} className="grid grid-cols-[1fr_1.4fr_auto] gap-2 items-center">
                                                    <input
                                                        type="text"
                                                        aria-label={`Pairing ${pIdx + 1} label`}
                                                        value={pair.label}
                                                        onChange={(e) =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        pairings: updateArrayItem(room.pairings, pIdx, {
                                                                            label: e.target.value,
                                                                        }),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className={inputClass}
                                                    />
                                                    <input
                                                        type="text"
                                                        aria-label={`Pairing ${pIdx + 1} value`}
                                                        value={pair.value}
                                                        onChange={(e) =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        pairings: updateArrayItem(room.pairings, pIdx, {
                                                                            value: e.target.value,
                                                                        }),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className={inputClass}
                                                    />
                                                    <button
                                                        type="button"
                                                        aria-label="Remove pairing"
                                                        disabled={room.pairings.length <= 1}
                                                        onClick={() =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        pairings: removeArrayItem(room.pairings, pIdx, 1),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className="rounded-md p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Color Swatches */}
                                        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <p className="text-xs font-bold text-slate-700">Palette Swatches</p>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            lookbookSection: {
                                                                ...prev.lookbookSection,
                                                                rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                    swatches: [...room.swatches, { name: "Warm Linen", hex: "#D5C8B6" }],
                                                                }),
                                                            },
                                                        }))
                                                    }
                                                    className="text-xs font-semibold text-indigo-600 hover:underline"
                                                >
                                                    + Add Swatch
                                                </button>
                                            </div>
                                            {room.swatches.map((swatch, sIdx) => (
                                                <div key={sIdx} className="grid grid-cols-[auto_1fr_92px_auto] gap-2 items-center">
                                                    <input
                                                        type="color"
                                                        aria-label={`Swatch ${sIdx + 1} picker`}
                                                        value={swatch.hex}
                                                        onChange={(e) =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        swatches: updateArrayItem(room.swatches, sIdx, {
                                                                            hex: e.target.value,
                                                                        }),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className="h-9 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                                                    />
                                                    <input
                                                        type="text"
                                                        aria-label={`Swatch ${sIdx + 1} name`}
                                                        value={swatch.name}
                                                        onChange={(e) =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        swatches: updateArrayItem(room.swatches, sIdx, {
                                                                            name: e.target.value,
                                                                        }),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className={inputClass}
                                                    />
                                                    <input
                                                        type="text"
                                                        aria-label={`Swatch ${sIdx + 1} hex`}
                                                        value={swatch.hex}
                                                        onChange={(e) =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        swatches: updateArrayItem(room.swatches, sIdx, {
                                                                            hex: e.target.value,
                                                                        }),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className={`${inputClass} font-mono text-xs`}
                                                    />
                                                    <button
                                                        type="button"
                                                        aria-label="Remove swatch"
                                                        disabled={room.swatches.length <= 1}
                                                        onClick={() =>
                                                            setContent((prev) => ({
                                                                ...prev,
                                                                lookbookSection: {
                                                                    ...prev.lookbookSection,
                                                                    rooms: updateArrayItem(prev.lookbookSection.rooms, rIdx, {
                                                                        swatches: removeArrayItem(room.swatches, sIdx, 1),
                                                                    }),
                                                                },
                                                            }))
                                                        }
                                                        className="rounded-md p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </fieldset>
                            ))}
                        </section>
                    )}

                    {activeTab === "atelier" && (
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
                            <h2 className="text-base font-bold text-slate-900">Atelier &amp; Bespoke Process Section</h2>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <TextField
                                    label="Eyebrow"
                                    value={content.atelierSection.eyebrow}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            atelierSection: { ...prev.atelierSection, eyebrow: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Heading"
                                    value={content.atelierSection.heading}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            atelierSection: { ...prev.atelierSection, heading: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Italic Accent"
                                    value={content.atelierSection.italicAccent}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            atelierSection: { ...prev.atelierSection, italicAccent: v },
                                        }))
                                    }
                                />
                            </div>

                            <TextField
                                label="Atelier Introduction"
                                multiline
                                value={content.atelierSection.description}
                                onChange={(v) =>
                                    setContent((prev) => ({
                                        ...prev,
                                        atelierSection: { ...prev.atelierSection, description: v },
                                    }))
                                }
                            />

                            <ImageUploadField
                                label="Atelier Craft Photo"
                                imageUrl={content.atelierSection.image}
                                imageAlt={content.atelierSection.imageAlt}
                                onChangeUrl={(url) =>
                                    setContent((prev) => ({
                                        ...prev,
                                        atelierSection: { ...prev.atelierSection, image: url },
                                    }))
                                }
                                onChangeAlt={(alt) =>
                                    setContent((prev) => ({
                                        ...prev,
                                        atelierSection: { ...prev.atelierSection, imageAlt: alt },
                                    }))
                                }
                            />

                            <div className="grid gap-4 sm:grid-cols-2">
                                <TextField
                                    label="Button Label"
                                    value={content.atelierSection.ctaLabel}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            atelierSection: { ...prev.atelierSection, ctaLabel: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Button Link"
                                    value={content.atelierSection.ctaHref}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            atelierSection: { ...prev.atelierSection, ctaHref: v },
                                        }))
                                    }
                                />
                            </div>

                            <div className="space-y-3 border-t border-slate-100 pt-4">
                                <h3 className="text-sm font-bold text-slate-800">4 Atelier Steps</h3>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {content.atelierSection.steps.map((stepItem, idx) => (
                                        <fieldset
                                            key={idx}
                                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                                        >
                                            <legend className="text-xs font-bold text-indigo-700">Step {stepItem.step}</legend>
                                            <TextField
                                                label="Step Number"
                                                value={stepItem.step}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        atelierSection: {
                                                            ...prev.atelierSection,
                                                            steps: updateArrayItem(prev.atelierSection.steps, idx, { step: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Step Title"
                                                value={stepItem.title}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        atelierSection: {
                                                            ...prev.atelierSection,
                                                            steps: updateArrayItem(prev.atelierSection.steps, idx, { title: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Step Description"
                                                multiline
                                                value={stepItem.description}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        atelierSection: {
                                                            ...prev.atelierSection,
                                                            steps: updateArrayItem(prev.atelierSection.steps, idx, { description: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                        </fieldset>
                                    ))}
                                </div>
                            </div>
                        </section>
                    )}

                    {activeTab === "reels" && (
                        <>
                            <section className="space-y-4">
                                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">Our Latest Instagram Reels</h2>
                                        <p className="text-xs text-slate-500">
                                            Paste any individual Instagram Reel URL (e.g. https://www.instagram.com/reel/.../) to embed it directly on the homepage.
                                        </p>
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <TextField
                                            label="Eyebrow"
                                            value={content.reelsSection.eyebrow}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    reelsSection: { ...prev.reelsSection, eyebrow: v },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Heading"
                                            value={content.reelsSection.heading}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    reelsSection: { ...prev.reelsSection, heading: v },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Italic Accent"
                                            value={content.reelsSection.italicAccent}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    reelsSection: { ...prev.reelsSection, italicAccent: v },
                                                }))
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <TextField
                                            label="Instagram Handle"
                                            value={content.reelsSection.instagramHandle}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    reelsSection: { ...prev.reelsSection, instagramHandle: v },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Instagram Reels Page URL"
                                            value={content.reelsSection.instagramUrl}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    reelsSection: { ...prev.reelsSection, instagramUrl: v },
                                                }))
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">Reel Cards ({content.reelsSection.items.length})</h3>
                                        <p className="text-xs text-slate-500">Embed real Reels by pasting their /reel/ links, or customize preview covers.</p>
                                    </div>
                                    <Button type="button" variant="outline" size="sm" onClick={addReelItem}>
                                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                                        Add Reel
                                    </Button>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    {content.reelsSection.items.map((reel, idx) => (
                                        <fieldset
                                            key={reel.id}
                                            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-xs"
                                        >
                                            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                                <legend className="text-sm font-bold text-slate-900">Reel {idx + 1}</legend>
                                                <ItemOrderControls
                                                    index={idx}
                                                    total={content.reelsSection.items.length}
                                                    onMove={(dir) =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            reelsSection: {
                                                                ...prev.reelsSection,
                                                                items: moveArrayItem(prev.reelsSection.items, idx, dir),
                                                            },
                                                        }))
                                                    }
                                                    onRemove={() =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            reelsSection: {
                                                                ...prev.reelsSection,
                                                                items: removeArrayItem(prev.reelsSection.items, idx, 1),
                                                            },
                                                        }))
                                                    }
                                                />
                                            </div>

                                            <VideoUploadField
                                                videoUrl={reel.videoUrl ?? ""}
                                                onChangeUrl={(url) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        reelsSection: {
                                                            ...prev.reelsSection,
                                                            items: updateArrayItem(prev.reelsSection.items, idx, { videoUrl: url }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Or Instagram Reel Link"
                                                value={reel.reelUrl}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        reelsSection: {
                                                            ...prev.reelsSection,
                                                            items: updateArrayItem(prev.reelsSection.items, idx, { reelUrl: v }),
                                                        },
                                                    }))
                                                }
                                                hint="Paste e.g. https://www.instagram.com/reel/CODE/ to embed the reel player"
                                            />
                                            <TextField
                                                label="Reel Title"
                                                value={reel.title}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        reelsSection: {
                                                            ...prev.reelsSection,
                                                            items: updateArrayItem(prev.reelsSection.items, idx, { title: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Short Caption"
                                                multiline
                                                value={reel.caption}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        reelsSection: {
                                                            ...prev.reelsSection,
                                                            items: updateArrayItem(prev.reelsSection.items, idx, { caption: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <ImageUploadField
                                                label="Cover Image (used when link is profile URL)"
                                                imageUrl={reel.thumbnail}
                                                imageAlt={reel.thumbnailAlt}
                                                onChangeUrl={(url) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        reelsSection: {
                                                            ...prev.reelsSection,
                                                            items: updateArrayItem(prev.reelsSection.items, idx, { thumbnail: url }),
                                                        },
                                                    }))
                                                }
                                                onChangeAlt={(alt) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        reelsSection: {
                                                            ...prev.reelsSection,
                                                            items: updateArrayItem(prev.reelsSection.items, idx, { thumbnailAlt: alt }),
                                                        },
                                                    }))
                                                }
                                            />
                                        </fieldset>
                                    ))}
                                </div>
                            </section>

                            <section className="space-y-4">
                                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                                    <h2 className="text-base font-bold text-slate-900">Recent Past Work Section</h2>
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <TextField
                                            label="Eyebrow"
                                            value={content.pastWorkSection.eyebrow}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    pastWorkSection: { ...prev.pastWorkSection, eyebrow: v },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Heading"
                                            value={content.pastWorkSection.heading}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    pastWorkSection: { ...prev.pastWorkSection, heading: v },
                                                }))
                                            }
                                        />
                                        <TextField
                                            label="Italic Accent"
                                            value={content.pastWorkSection.italicAccent}
                                            onChange={(v) =>
                                                setContent((prev) => ({
                                                    ...prev,
                                                    pastWorkSection: { ...prev.pastWorkSection, italicAccent: v },
                                                }))
                                            }
                                        />
                                    </div>
                                    <TextField
                                        label="Section Summary"
                                        multiline
                                        value={content.pastWorkSection.description}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                pastWorkSection: { ...prev.pastWorkSection, description: v },
                                            }))
                                        }
                                    />
                                </div>

                                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                                    <div>
                                        <h3 className="text-sm font-bold text-slate-900">Completed Projects ({content.pastWorkSection.items.length})</h3>
                                        <p className="text-xs text-slate-500">Upload photos of real homes fitted by Chawla Parde Wala.</p>
                                    </div>
                                    <Button type="button" variant="outline" size="sm" onClick={addPastWorkItem}>
                                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                                        Add Project
                                    </Button>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    {content.pastWorkSection.items.map((work, idx) => (
                                        <fieldset
                                            key={work.id}
                                            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 shadow-xs"
                                        >
                                            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                                <legend className="text-sm font-bold text-slate-900">{work.title}</legend>
                                                <ItemOrderControls
                                                    index={idx}
                                                    total={content.pastWorkSection.items.length}
                                                    onMove={(dir) =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            pastWorkSection: {
                                                                ...prev.pastWorkSection,
                                                                items: moveArrayItem(prev.pastWorkSection.items, idx, dir),
                                                            },
                                                        }))
                                                    }
                                                    onRemove={() =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            pastWorkSection: {
                                                                ...prev.pastWorkSection,
                                                                items: removeArrayItem(prev.pastWorkSection.items, idx, 1),
                                                            },
                                                        }))
                                                    }
                                                />
                                            </div>

                                            <ImageUploadField
                                                label="Installation Photo"
                                                imageUrl={work.image}
                                                imageAlt={work.alt}
                                                onChangeUrl={(url) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        pastWorkSection: {
                                                            ...prev.pastWorkSection,
                                                            items: updateArrayItem(prev.pastWorkSection.items, idx, { image: url }),
                                                        },
                                                    }))
                                                }
                                                onChangeAlt={(alt) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        pastWorkSection: {
                                                            ...prev.pastWorkSection,
                                                            items: updateArrayItem(prev.pastWorkSection.items, idx, { alt }),
                                                        },
                                                    }))
                                                }
                                            />

                                            <TextField
                                                label="Project Title"
                                                value={work.title}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        pastWorkSection: {
                                                            ...prev.pastWorkSection,
                                                            items: updateArrayItem(prev.pastWorkSection.items, idx, { title: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <div className="grid gap-3 sm:grid-cols-2">
                                                <TextField
                                                    label="Location"
                                                    value={work.location}
                                                    onChange={(v) =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            pastWorkSection: {
                                                                ...prev.pastWorkSection,
                                                                items: updateArrayItem(prev.pastWorkSection.items, idx, { location: v }),
                                                            },
                                                        }))
                                                    }
                                                />
                                                <TextField
                                                    label="Scope Summary"
                                                    value={work.scope}
                                                    onChange={(v) =>
                                                        setContent((prev) => ({
                                                            ...prev,
                                                            pastWorkSection: {
                                                                ...prev.pastWorkSection,
                                                                items: updateArrayItem(prev.pastWorkSection.items, idx, { scope: v }),
                                                            },
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <TextField
                                                label="Description"
                                                multiline
                                                value={work.caption}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        pastWorkSection: {
                                                            ...prev.pastWorkSection,
                                                            items: updateArrayItem(prev.pastWorkSection.items, idx, { caption: v }),
                                                        },
                                                    }))
                                                }
                                            />
                                            <TextField
                                                label="Instagram Post / Reel URL (optional)"
                                                value={work.postUrl ?? ""}
                                                onChange={(v) =>
                                                    setContent((prev) => ({
                                                        ...prev,
                                                        pastWorkSection: {
                                                            ...prev.pastWorkSection,
                                                            items: updateArrayItem(prev.pastWorkSection.items, idx, { postUrl: v }),
                                                        },
                                                    }))
                                                }
                                                hint="Paste e.g. https://www.instagram.com/chawlapardewala/p/DfCQDanpb8Z/ to embed a live Before/After post"
                                            />
                                        </fieldset>
                                    ))}
                                </div>
                            </section>
                        </>
                    )}

                    {activeTab === "featured" && (
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
                            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">Featured Boutique Section</h2>
                                    <p className="text-xs text-slate-500">
                                        Automatically shows your top 4 items from the Boutique Shop catalogue.
                                    </p>
                                </div>
                                <Link
                                    href="/shop"
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                                >
                                    Manage Boutique Products
                                    <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <TextField
                                    label="Eyebrow"
                                    value={content.featuredSection.eyebrow}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            featuredSection: { ...prev.featuredSection, eyebrow: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Heading"
                                    value={content.featuredSection.heading}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            featuredSection: { ...prev.featuredSection, heading: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Italic Accent"
                                    value={content.featuredSection.italicAccent}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            featuredSection: { ...prev.featuredSection, italicAccent: v },
                                        }))
                                    }
                                />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <TextField
                                    label="Browse Link Label"
                                    value={content.featuredSection.ctaLabel}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            featuredSection: { ...prev.featuredSection, ctaLabel: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Browse Link URL"
                                    value={content.featuredSection.ctaHref}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            featuredSection: { ...prev.featuredSection, ctaHref: v },
                                        }))
                                    }
                                />
                            </div>
                        </section>
                    )}

                    {activeTab === "showroom" && (
                        <>
                            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs">
                                <h2 className="text-base font-bold text-slate-900">Home Consultation &amp; Showroom Banner</h2>

                                <div className="grid gap-4 sm:grid-cols-3">
                                    <TextField
                                        label="Eyebrow"
                                        value={content.showroomSection.eyebrow}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, eyebrow: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Heading"
                                        value={content.showroomSection.heading}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, heading: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Italic Accent"
                                        value={content.showroomSection.italicAccent}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, italicAccent: v },
                                            }))
                                        }
                                    />
                                </div>

                                <TextField
                                    label="Consultation Description"
                                    multiline
                                    value={content.showroomSection.description}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            showroomSection: { ...prev.showroomSection, description: v },
                                        }))
                                    }
                                />

                                <div className="grid gap-4 sm:grid-cols-3">
                                    <TextField
                                        label="WhatsApp Number (with country code)"
                                        value={content.showroomSection.whatsappNumber}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, whatsappNumber: v },
                                            }))
                                        }
                                        hint="Digits only recommended, e.g. 917404618501"
                                    />
                                    <TextField
                                        label="WhatsApp Button Label"
                                        value={content.showroomSection.whatsappLabel}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, whatsappLabel: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Primary Phone Display"
                                        value={content.showroomSection.phoneDisplay}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, phoneDisplay: v },
                                            }))
                                        }
                                    />
                                </div>

                                <TextField
                                    label="Pre-filled WhatsApp Consultation Message"
                                    value={content.showroomSection.whatsappMessage}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            showroomSection: { ...prev.showroomSection, whatsappMessage: v },
                                        }))
                                    }
                                />

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <TextField
                                        label="Showroom Card Label"
                                        value={content.showroomSection.showroomBadge}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, showroomBadge: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Showroom Name"
                                        value={content.showroomSection.showroomName}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, showroomName: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Street Address (also shown in Footer)"
                                        value={content.showroomSection.address}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, address: v },
                                            }))
                                        }
                                    />
                                    <TextField
                                        label="Opening Hours"
                                        value={content.showroomSection.hours}
                                        onChange={(v) =>
                                            setContent((prev) => ({
                                                ...prev,
                                                showroomSection: { ...prev.showroomSection, hours: v },
                                            }))
                                        }
                                    />
                                </div>

                                <TextField
                                    label="Google Maps Link"
                                    value={content.showroomSection.mapsUrl}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            showroomSection: { ...prev.showroomSection, mapsUrl: v },
                                        }))
                                    }
                                />
                            </section>

                            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
                                <h2 className="text-base font-bold text-slate-900">Website Footer</h2>
                                <TextField
                                    label="Studio Tagline"
                                    multiline
                                    value={content.footer.tagline}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            footer: { ...prev.footer, tagline: v },
                                        }))
                                    }
                                />
                                <TextField
                                    label="Copyright Line"
                                    value={content.footer.copyright}
                                    onChange={(v) =>
                                        setContent((prev) => ({
                                            ...prev,
                                            footer: { ...prev.footer, copyright: v },
                                        }))
                                    }
                                />
                            </section>
                        </>
                    )}
                </div>
            </div>
        </form>
    );
}
