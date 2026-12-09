"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, MessageCircle, Search, X, ZoomIn } from "lucide-react";
import { buildWhatsAppHref } from "@/lib/site-content";
import {
    fabricLabel,
    fabricTypeFor,
    groupCollectionsByType,
    type CatalogueFabric,
    type FabricCollectionGroup,
} from "@/lib/fabric-catalogue";

interface FabricLibraryProps {
    groups: FabricCollectionGroup[];
    initialCollection?: string;
    initialType?: string;
    whatsappNumber: string;
}

const ALL = "all";
const PREVIEW_COUNT = 8; // swatches in a closed collection's preview strip

function matches(f: CatalogueFabric, q: string): boolean {
    if (!q) return true;
    const hay = `${f.collection} ${f.shade} ${f.serial} ${f.catalogue ?? f.volume}`.toLowerCase();
    return q
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((t) => hay.includes(t));
}

export function FabricLibrary({ groups, initialCollection, initialType, whatsappNumber }: FabricLibraryProps) {
    const allTypes = useMemo(() => groupCollectionsByType(groups), [groups]);
    const initialGroup = groups.find((g) => g.slug === initialCollection);

    const [typeSlug, setTypeSlug] = useState<string>(
        initialGroup
            ? allTypes.find((t) => t.type === initialGroup.type)!.slug
            : allTypes.some((t) => t.slug === initialType)
              ? initialType!
              : ALL,
    );
    const [collectionSlug, setCollectionSlug] = useState<string>(initialGroup ? initialGroup.slug : ALL);
    const [query, setQuery] = useState("");
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [openId, setOpenId] = useState<string | null>(null);

    const total = useMemo(() => groups.reduce((n, g) => n + g.fabrics.length, 0), [groups]);

    // Collections offered in the second dropdown follow the chosen type.
    const collectionOptions = useMemo(
        () => (typeSlug === ALL ? allTypes : allTypes.filter((t) => t.slug === typeSlug)),
        [allTypes, typeSlug],
    );

    const visibleTypes = useMemo(
        () =>
            collectionOptions
                .map((t) => ({
                    ...t,
                    collections: t.collections
                        .filter((c) => collectionSlug === ALL || c.slug === collectionSlug)
                        .map((c) => ({ ...c, fabrics: c.fabrics.filter((f) => matches(f, query)) }))
                        .filter((c) => c.fabrics.length > 0),
                }))
                .filter((t) => t.collections.length > 0),
        [collectionOptions, collectionSlug, query],
    );

    const visibleCollections = useMemo(() => visibleTypes.flatMap((t) => t.collections), [visibleTypes]);
    const shownCount = visibleCollections.reduce((n, c) => n + c.fabrics.length, 0);

    // A single collection or an active search shows everything; otherwise collections start closed.
    const forceOpen = collectionSlug !== ALL || query.trim() !== "";
    const isOpen = (slug: string) => forceOpen || expanded.has(slug);
    const allOpen = forceOpen || visibleCollections.every((c) => expanded.has(c.slug));

    // The viewer browses every matching fabric, including ones hidden in closed collections.
    const flat = useMemo(() => visibleCollections.flatMap((c) => c.fabrics), [visibleCollections]);
    const openIndex = openId ? flat.findIndex((f) => f.id === openId) : -1;
    // Paired fabrics can sit outside the current filters, so fall back to the full catalogue.
    const allById = useMemo(() => new Map(groups.flatMap((g) => g.fabrics).map((f) => [f.id, f])), [groups]);
    const openFabric = openIndex >= 0 ? flat[openIndex] : openId ? (allById.get(openId) ?? null) : null;
    const openSiblings = openFabric
        ? openIndex >= 0
            ? flat.filter((f) => f.collection === openFabric.collection)
            : (groups.find((g) => g.name === openFabric.collection)?.fabrics ?? [openFabric])
        : [];
    // Double-layer partners: only the other layer (sheer for a blackout, blackouts for a sheer).
    const openPairs = openFabric
        ? (openFabric.pairs ?? [])
              .map((id) => allById.get(id))
              .filter((f): f is CatalogueFabric => !!f && fabricTypeFor(f.collection, f.family) !== fabricTypeFor(openFabric.collection, openFabric.family))
        : [];

    const syncUrl = (type: string, collection: string) => {
        const url = new URL(window.location.href);
        url.searchParams.delete("type");
        url.searchParams.delete("collection");
        if (collection !== ALL) url.searchParams.set("collection", collection);
        else if (type !== ALL) url.searchParams.set("type", type);
        window.history.replaceState(null, "", url);
    };

    const chooseType = (slug: string) => {
        setTypeSlug(slug);
        setCollectionSlug(ALL);
        syncUrl(slug, ALL);
    };

    const chooseCollection = (slug: string) => {
        const owner = allTypes.find((t) => t.collections.some((c) => c.slug === slug));
        const nextType = slug === ALL ? typeSlug : (owner?.slug ?? typeSlug);
        setTypeSlug(nextType);
        setCollectionSlug(slug);
        syncUrl(nextType, slug);
    };

    const toggle = (slug: string) =>
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(slug)) next.delete(slug);
            else next.add(slug);
            return next;
        });

    const toggleAll = () =>
        setExpanded(allOpen ? new Set() : new Set(visibleCollections.map((c) => c.slug)));

    const resetFilters = () => {
        setQuery("");
        setTypeSlug(ALL);
        setCollectionSlug(ALL);
        syncUrl(ALL, ALL);
    };

    const filtered = typeSlug !== ALL || collectionSlug !== ALL || query.trim() !== "";

    return (
        <>
            <section className="border-b border-[#E6DDD0] pt-16 pb-8 md:pt-24">
                <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                    <div className="max-w-2xl space-y-3">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                            Fabric Library
                        </p>
                        <h1 className="font-serif text-4xl font-medium tracking-tight sm:text-6xl">
                            Every weave, <span className="italic font-normal text-[#6C5840]">shade by shade</span>
                        </h1>
                        <p className="max-w-lg text-sm leading-relaxed text-[#5F5850]">
                            {total} fabrics across {groups.length} collections. Tap any swatch to see the texture up
                            close, then send it to us on WhatsApp to get a quote or a home sample.
                        </p>
                    </div>

                    {/* Type cards double as the quickest way in */}
                    <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
                        {allTypes.map((t) => {
                            const count = t.collections.reduce((n, c) => n + c.fabrics.length, 0);
                            const active = typeSlug === t.slug;
                            const preview = t.collections.flatMap((c) => c.fabrics.slice(0, 2)).slice(0, 3);
                            return (
                                <button
                                    key={t.slug}
                                    type="button"
                                    onClick={() => chooseType(active ? ALL : t.slug)}
                                    aria-pressed={active}
                                    className={`group flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                                        active
                                            ? "border-[#1A1816] bg-[#1A1816] text-[#FAF8F5]"
                                            : "border-[#E6DDD0] bg-white hover:border-[#CFC3B2]"
                                    }`}
                                >
                                    <span className="relative h-12 w-14 shrink-0" aria-hidden>
                                        {preview.map((f, i) => (
                                            <img
                                                key={f.id}
                                                src={f.thumb}
                                                alt=""
                                                className="absolute top-0 h-12 w-8 rounded-md object-cover ring-2 ring-white"
                                                style={{ left: i * 11, zIndex: 3 - i, background: f.tone }}
                                            />
                                        ))}
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-semibold">{t.type}</span>
                                        <span className={`block text-xs ${active ? "text-[#CFC3B2]" : "text-[#8B7F72]"}`}>
                                            {t.collections.length} {t.collections.length === 1 ? "collection" : "collections"} · {count}
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Sticky filter bar so the dropdowns stay in reach while scrolling */}
            <div className="sticky top-[92px] z-30 border-b border-[#E6DDD0] bg-[#FAF8F5]/95 backdrop-blur">
                <div className="container mx-auto flex max-w-screen-2xl flex-col gap-3 px-6 py-3 md:flex-row md:items-center md:px-10">
                    <div className="grid grid-cols-2 gap-3 md:flex md:gap-3">
                        <Dropdown label="Fabric type" value={typeSlug} onChange={chooseType}>
                            <option value={ALL}>All types</option>
                            {allTypes.map((t) => (
                                <option key={t.slug} value={t.slug}>
                                    {t.type}
                                </option>
                            ))}
                        </Dropdown>
                        <Dropdown label="Collection" value={collectionSlug} onChange={chooseCollection}>
                            <option value={ALL}>All collections</option>
                            {collectionOptions.map((t) => (
                                <optgroup key={t.slug} label={t.type}>
                                    {t.collections.map((c) => (
                                        <option key={c.slug} value={c.slug}>
                                            {c.name} ({c.fabrics.length})
                                        </option>
                                    ))}
                                </optgroup>
                            ))}
                        </Dropdown>
                    </div>
                    <label className="relative md:ml-auto md:w-72">
                        <span className="sr-only">Search fabrics</span>
                        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B7F72]" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search shade or no."
                            className="h-11 w-full rounded-full border border-[#CFC3B2] bg-white pl-11 pr-4 text-sm text-[#1A1816] placeholder:text-[#9A8F82] focus:border-[#1A1816] focus:outline-none"
                        />
                    </label>
                </div>
            </div>

            <section className="py-10 md:py-14">
                <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#5F5850]">
                        <p>
                            Showing <strong className="text-[#1A1816]">{shownCount}</strong> of {total} fabrics
                            {filtered && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="ml-3 font-semibold text-[#8B6E4B] underline underline-offset-4 hover:text-[#1A1816]"
                                >
                                    Clear filters
                                </button>
                            )}
                        </p>
                        {!forceOpen && visibleCollections.length > 1 && (
                            <button
                                type="button"
                                onClick={toggleAll}
                                className="font-semibold uppercase tracking-[0.18em] text-[#1A1816] hover:text-[#8B6E4B]"
                            >
                                {allOpen ? "Collapse all" : "Expand all"}
                            </button>
                        )}
                    </div>

                    {visibleTypes.length === 0 && (
                        <div className="space-y-4 py-24 text-center text-sm text-[#5F5850]">
                            <p>No fabrics match “{query}” with these filters.</p>
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="inline-flex min-h-[40px] items-center rounded-full border border-[#1A1816] px-5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] hover:bg-[#F4EFE8]"
                            >
                                Search all fabrics
                            </button>
                        </div>
                    )}

                    <div className="space-y-16">
                        {visibleTypes.map((t) => (
                            <div key={t.slug}>
                                <div className="mb-6">
                                    <h2 className="font-serif text-3xl font-medium sm:text-4xl">{t.type}</h2>
                                    <p className="mt-1 text-sm text-[#5F5850]">{t.blurb}</p>
                                </div>
                                <div className="space-y-4">
                                    {t.collections.map((c) => (
                                        <CollectionSection
                                            key={c.slug}
                                            collection={c}
                                            open={isOpen(c.slug)}
                                            canToggle={!forceOpen}
                                            onToggle={() => toggle(c.slug)}
                                            onOpenFabric={setOpenId}
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {openFabric && (
                <FabricViewer
                    fabric={openFabric}
                    siblings={openSiblings}
                    pairs={openPairs}
                    whatsappNumber={whatsappNumber}
                    onClose={() => setOpenId(null)}
                    onSelect={setOpenId}
                    onPrev={openIndex > 0 ? () => setOpenId(flat[openIndex - 1].id) : undefined}
                    onNext={openIndex >= 0 && openIndex < flat.length - 1 ? () => setOpenId(flat[openIndex + 1].id) : undefined}
                />
            )}
        </>
    );
}

function Dropdown({
    label,
    value,
    onChange,
    children,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    children: React.ReactNode;
}) {
    return (
        <label className="relative block min-w-0 md:w-60">
            <span className="pointer-events-none absolute left-4 top-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#8B6E4B]">
                {label}
            </span>
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="h-11 w-full appearance-none truncate rounded-xl border border-[#CFC3B2] bg-white pl-4 pr-9 pt-3.5 text-sm font-medium text-[#1A1816] focus:border-[#1A1816] focus:outline-none"
            >
                {children}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5F5850]" />
        </label>
    );
}

function CollectionSection({
    collection,
    open,
    canToggle,
    onToggle,
    onOpenFabric,
}: {
    collection: FabricCollectionGroup;
    open: boolean;
    canToggle: boolean;
    onToggle: () => void;
    onOpenFabric: (id: string) => void;
}) {
    const { fabrics } = collection;
    const preview = fabrics.slice(0, PREVIEW_COUNT);
    const hidden = fabrics.length - preview.length;
    const panelId = `collection-${collection.slug}`;

    return (
        <div className="overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white">
            <button
                type="button"
                onClick={canToggle ? onToggle : undefined}
                aria-expanded={open}
                aria-controls={panelId}
                disabled={!canToggle}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors enabled:hover:bg-[#FAF8F5] disabled:cursor-default sm:gap-4 sm:px-5 sm:py-4"
            >
                <span className="hidden -space-x-1.5 sm:flex" aria-hidden>
                    {fabrics.slice(0, 5).map((f) => (
                        <span key={f.id} className="h-6 w-6 rounded-full ring-2 ring-white" style={{ background: f.tone }} />
                    ))}
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block font-serif text-xl font-medium text-[#1A1816] sm:text-2xl">{collection.name}</span>
                    <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8B6E4B]">
                        {fabrics.length} {fabrics.length === 1 ? "shade" : "shades"}
                        {(fabrics[0].composition || fabrics[0].width) && (
                            <span className="hidden sm:inline">
                                {" "}
                                ·{" "}
                                {[fabrics[0].composition, fabrics[0].width && `${fabrics[0].width} wide`]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        )}
                    </span>
                </span>
                {canToggle && (
                    <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5F5850]">
                        <span className="hidden sm:inline">{open ? "Close" : "View all"}</span>
                        <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} />
                    </span>
                )}
            </button>

            <div id={panelId} className="border-t border-[#F0E9DF]">
                {open ? (
                    <div className="p-4 sm:p-5">
                        <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-6 2xl:grid-cols-8">
                            {fabrics.map((f) => (
                                <SwatchCard key={f.id} fabric={f} onOpen={() => onOpenFabric(f.id)} />
                            ))}
                        </div>
                        {canToggle && fabrics.length > PREVIEW_COUNT && (
                            <button
                                type="button"
                                onClick={onToggle}
                                className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full text-xs font-semibold uppercase tracking-[0.18em] text-[#5F5850] hover:bg-[#F4EFE8]"
                            >
                                Show less
                                <ChevronDown className="h-4 w-4 rotate-180" />
                            </button>
                        )}
                    </div>
                ) : (
                    // Closed: one sideways strip of small swatches, ending in a "+N more" tile.
                    <div className="flex gap-2.5 overflow-x-auto p-3 sm:gap-3 sm:p-4 [scrollbar-width:thin]">
                        {preview.map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => onOpenFabric(f.id)}
                                aria-label={`${f.collection}, ${fabricLabel(f)}. View texture`}
                                className="group w-[5.5rem] shrink-0 text-left focus-visible:outline-none sm:w-28 lg:w-32"
                            >
                                <span
                                    className="block aspect-square overflow-hidden rounded-lg ring-1 ring-black/5 group-focus-visible:ring-2 group-focus-visible:ring-[#1A1816]"
                                    style={{ background: f.tone }}
                                >
                                    <img
                                        src={f.thumb}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                                    />
                                </span>
                                <span className="mt-1.5 block truncate text-[11px] font-medium text-[#5F5850]">
                                    {f.shade ? `Shade ${f.shade}` : `No. ${f.serial}`}
                                </span>
                            </button>
                        ))}
                        {hidden > 0 && (
                            <button
                                type="button"
                                onClick={onToggle}
                                className="flex aspect-square w-[5.5rem] shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-[#CFC3B2] text-[#1A1816] hover:bg-[#F4EFE8] sm:w-28 lg:w-32"
                            >
                                <span className="font-serif text-2xl">+{hidden}</span>
                                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B6E4B]">more</span>
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

function SwatchCard({ fabric, onOpen }: { fabric: CatalogueFabric; onOpen: () => void }) {
    return (
        <button
            type="button"
            onClick={onOpen}
            className="group block min-w-0 text-left focus-visible:outline-none"
            aria-label={`${fabric.collection}, ${fabricLabel(fabric)}. View texture`}
        >
            <div
                className="relative aspect-[10/11] w-full overflow-hidden rounded-xl shadow-sm ring-1 ring-black/5 transition-shadow duration-300 group-hover:shadow-xl group-focus-visible:ring-2 group-focus-visible:ring-[#1A1816]"
                style={{ background: fabric.tone }}
            >
                <img
                    src={fabric.thumb}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
                <span className="absolute right-2 top-2 hidden h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#1A1816] opacity-0 shadow transition-opacity group-hover:opacity-100 sm:flex">
                    <ZoomIn className="h-4 w-4" />
                </span>
            </div>
            <p className="mt-2 truncate text-sm font-medium text-[#1A1816]">
                {fabric.shade ? `Shade ${fabric.shade}` : `No. ${fabric.serial}`}
            </p>
            {fabric.shade && <p className="text-[11px] text-[#8B7F72]">No. {fabric.serial}</p>}
        </button>
    );
}

function FabricViewer({
    fabric,
    siblings,
    pairs,
    whatsappNumber,
    onClose,
    onSelect,
    onPrev,
    onNext,
}: {
    fabric: CatalogueFabric;
    siblings: CatalogueFabric[];
    pairs: CatalogueFabric[];
    whatsappNumber: string;
    onClose: () => void;
    onSelect: (id: string) => void;
    onPrev?: () => void;
    onNext?: () => void;
}) {
    const [zoomState, setZoom] = useState<{ id: string; x: number; y: number } | null>(null);
    const zoom = zoomState?.id === fabric.id ? zoomState : null;
    const closeRef = useRef<HTMLButtonElement>(null);
    const stripRef = useRef<HTMLDivElement>(null);

    const onKey = useCallback(
        (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
            else if (e.key === "ArrowLeft") onPrev?.();
            else if (e.key === "ArrowRight") onNext?.();
        },
        [onClose, onPrev, onNext],
    );

    useEffect(() => {
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onKey]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeRef.current?.focus();
        return () => {
            document.body.style.overflow = prev;
        };
    }, []);

    useEffect(() => {
        stripRef.current
            ?.querySelector<HTMLElement>(`[data-id="${fabric.id}"]`)
            ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }, [fabric.id]);

    const moveZoom = (e: React.PointerEvent<HTMLDivElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        setZoom({ id: fabric.id, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
    };

    const enquiry = buildWhatsAppHref(
        whatsappNumber,
        `Hi, I'm interested in this fabric from your Fabric Library:\n${fabric.collection}, ${fabricLabel(fabric)} (${fabric.catalogue ?? fabric.volume}).\nPlease share the price and availability.`,
    );

    return (
        <div
            className="fixed inset-0 z-[100] flex items-stretch justify-center bg-[#1A1714]/90 backdrop-blur-sm md:items-center md:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={`${fabric.collection} ${fabricLabel(fabric)}`}
            onClick={onClose}
        >
            <div
                className="relative flex w-full max-w-6xl flex-col overflow-hidden bg-[#FAF8F5] md:max-h-full md:flex-row md:rounded-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className="relative aspect-[10/11] w-full shrink-0 cursor-zoom-in touch-none overflow-hidden md:aspect-auto md:h-[min(80vh,760px)] md:w-auto md:max-w-[62%] md:basis-[62%]"
                    style={{ background: fabric.tone }}
                    onPointerMove={moveZoom}
                    onPointerDown={moveZoom}
                    onPointerLeave={() => setZoom(null)}
                    onPointerUp={(e) => e.pointerType !== "mouse" && setZoom(null)}
                >
                    <img
                        key={fabric.id}
                        src={fabric.image}
                        alt={`${fabric.collection} fabric, ${fabricLabel(fabric)}`}
                        className="h-full w-full object-cover transition-transform duration-150 ease-out"
                        style={
                            zoom
                                ? { transform: "scale(2.4)", transformOrigin: `${zoom.x}% ${zoom.y}%` }
                                : { transform: "scale(1)" }
                        }
                        draggable={false}
                    />
                    {!zoom && (
                        <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">
                            <span className="hidden md:inline">Hover to see the weave</span>
                            <span className="md:hidden">Press and hold to zoom</span>
                        </span>
                    )}
                    {onPrev && (
                        <NavButton side="left" label="Previous fabric" onClick={onPrev}>
                            <ChevronLeft className="h-5 w-5" />
                        </NavButton>
                    )}
                    {onNext && (
                        <NavButton side="right" label="Next fabric" onClick={onNext}>
                            <ChevronRight className="h-5 w-5" />
                        </NavButton>
                    )}
                </div>

                <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6 md:p-8">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B6E4B]">
                                {fabric.collection}
                            </p>
                            <h2 className="mt-1 font-serif text-3xl font-medium text-[#1A1816]">
                                {fabric.shade ? `Shade ${fabric.shade}` : `No. ${fabric.serial}`}
                            </h2>
                        </div>
                        <button
                            ref={closeRef}
                            type="button"
                            onClick={onClose}
                            aria-label="Close"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#CFC3B2] text-[#1A1816] hover:bg-[#F4EFE8]"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-[#E6DDD0] py-5 text-sm">
                        <Spec term="Composition" value={fabric.composition} />
                        <Spec term="Width" value={fabric.width} />
                        {fabric.weight && <Spec term="Weight" value={fabric.weight} />}
                        <Spec term="Serial no." value={fabric.serial} />
                        <Spec term="Catalogue" value={fabric.catalogue ?? fabric.volume} />
                    </dl>

                    {pairs.length > 0 && (
                        <div className="rounded-xl border border-[#E6DDD0] bg-white p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6E4B]">
                                Double-layer pairing
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#5F5850]">
                                {fabricTypeFor(fabric.collection, fabric.family) === "Sheers"
                                    ? "Hang this sheer at the back, with one of these blackouts in front."
                                    : pairs.length === 1
                                      ? "Hang this sheer at the back, with this blackout in front."
                                      : "Hang one of these sheers at the back, with this blackout in front."}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-3">
                                {pairs.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => onSelect(p.id)}
                                        className="group flex items-center gap-3 rounded-lg p-1 pr-3 text-left hover:bg-[#F4EFE8]"
                                    >
                                        <span
                                            className="h-14 w-14 shrink-0 overflow-hidden rounded-md ring-1 ring-black/5"
                                            style={{ background: p.tone }}
                                        >
                                            <img src={p.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                                        </span>
                                        <span>
                                            <span className="block text-sm font-medium text-[#1A1816]">{p.collection}</span>
                                            <span className="block text-xs text-[#8B7F72]">{fabricLabel(p)}</span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {siblings.length > 1 && (
                        <div>
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5F5850]">
                                Other shades in {fabric.collection}
                            </p>
                            <div ref={stripRef} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                                {siblings.map((s) => (
                                    <button
                                        key={s.id}
                                        data-id={s.id}
                                        type="button"
                                        onClick={() => onSelect(s.id)}
                                        aria-label={fabricLabel(s)}
                                        aria-current={s.id === fabric.id}
                                        className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg ring-offset-2 ring-offset-[#FAF8F5] transition ${
                                            s.id === fabric.id ? "ring-2 ring-[#1A1816]" : "opacity-80 hover:opacity-100"
                                        }`}
                                        style={{ background: s.tone }}
                                    >
                                        <img src={s.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="sticky bottom-0 -mx-6 mt-auto space-y-3 bg-[#FAF8F5] px-6 pb-1 pt-3 md:static md:mx-0 md:bg-transparent md:p-0">
                        <a
                            href={enquiry}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#1A1816] px-6 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF8F5] hover:bg-[#332E2A]"
                        >
                            <MessageCircle className="h-4 w-4" />
                            Ask about this fabric
                        </a>
                        <p className="text-center text-[11px] leading-relaxed text-[#8B7F72]">
                            Colours can look different on screen and vary slightly between dye lots. Ask us for a
                            physical sample before you order.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Spec({ term, value }: { term: string; value: string }) {
    return (
        <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8B7F72]">{term}</dt>
            <dd className="mt-0.5 text-[#1A1816]">{value || "-"}</dd>
        </div>
    );
}

function NavButton({
    side,
    label,
    onClick,
    children,
}: {
    side: "left" | "right";
    label: string;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            className={`absolute top-1/2 ${side === "left" ? "left-3" : "right-3"} flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1A1816] shadow-lg hover:bg-white`}
        >
            {children}
        </button>
    );
}
