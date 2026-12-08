import test from "node:test";
import assert from "node:assert/strict";
import {
    DEFAULT_SITE_CONTENT,
    normalizeSiteContent,
    sanitizeSiteUrl,
    sanitizeImageUrl,
    sanitizeHexColor,
    buildPhoneHref,
    buildWhatsAppHref,
    parseInstagramEmbedUrl,
} from "./site-content.ts";

test("normalizeSiteContent returns defaults for null or invalid inputs", () => {
    const empty = normalizeSiteContent(null);
    assert.deepEqual(empty, DEFAULT_SITE_CONTENT);

    const badShape = normalizeSiteContent("invalid");
    assert.deepEqual(badShape, DEFAULT_SITE_CONTENT);
});

test("normalizeSiteContent merges partial updates and preserves missing defaults", () => {
    const partial = normalizeSiteContent({
        announcement: {
            enabled: false,
            text: "Festive Drapery Sale — Free Measuring",
        },
        showroomSection: {
            phoneDisplay: "+91 98120 18501",
            whatsappNumber: "+91 98120-18501",
        },
    });

    assert.equal(partial.announcement.enabled, false);
    assert.equal(partial.announcement.text, "Festive Drapery Sale — Free Measuring");
    assert.equal(partial.announcement.badge, DEFAULT_SITE_CONTENT.announcement.badge);
    assert.equal(partial.announcement.headerTagline, "From Mill to your Home within 2 weeks");
    assert.equal(partial.showroomSection.phoneDisplay, "+91 98120 18501");
    assert.equal(partial.showroomSection.whatsappNumber, "919812018501");
    assert.equal(partial.heroSlides.length, DEFAULT_SITE_CONTENT.heroSlides.length);
});

test("sanitizeSiteUrl and sanitizeImageUrl block unsafe protocols", () => {
    assert.equal(sanitizeSiteUrl("javascript:alert(1)", "/shop"), "/shop");
    assert.equal(sanitizeSiteUrl("data:text/html,hi", "/shop"), "/shop");
    assert.equal(sanitizeSiteUrl("//evil.com", "/shop"), "/shop");
    assert.equal(sanitizeSiteUrl("/shop?category=Blinds", "/"), "/shop?category=Blinds");
    assert.equal(sanitizeSiteUrl("https://wa.me/917404618501", "/"), "https://wa.me/917404618501");

    assert.equal(sanitizeImageUrl("javascript:alert(1)", "/home/hero-curtains.jpg"), "/home/hero-curtains.jpg");
    assert.equal(sanitizeImageUrl("data:image/svg+xml,<svg/>", "/home/hero-curtains.jpg"), "/home/hero-curtains.jpg");
    assert.equal(sanitizeImageUrl("/api/files/abc123", "/home/hero-curtains.jpg"), "/api/files/abc123");
});

test("sanitizeHexColor validates hex swatch colors", () => {
    assert.equal(sanitizeHexColor("#CBB89D"), "#CBB89D");
    assert.equal(sanitizeHexColor("#fff"), "#fff");
    assert.equal(sanitizeHexColor("red; background:url(x)", "#111111"), "#111111");
});

test("buildPhoneHref and buildWhatsAppHref format clean contact links", () => {
    assert.equal(buildPhoneHref("+91 74046-18501"), "tel:+917404618501");
    assert.equal(
        buildWhatsAppHref("+91 74046-18501", "Hello studio!"),
        "https://wa.me/917404618501?text=Hello%20studio!",
    );
});

test("parseInstagramEmbedUrl extracts embeddable reel/post URLs and ignores profile URLs", () => {
    assert.equal(
        parseInstagramEmbedUrl("https://www.instagram.com/reel/CxYZ123_abc/?igsh=foo"),
        "https://www.instagram.com/reel/CxYZ123_abc/embed/",
    );
    assert.equal(
        parseInstagramEmbedUrl("https://instagram.com/chawlapardewala/reel/AbC99/"),
        "https://www.instagram.com/reel/AbC99/embed/",
    );
    assert.equal(
        parseInstagramEmbedUrl("https://www.instagram.com/p/PostId123/"),
        "https://www.instagram.com/p/PostId123/embed/",
    );
    assert.equal(
        parseInstagramEmbedUrl("https://www.instagram.com/chawlapardewala/p/DfCQDanpb8Z/"),
        "https://www.instagram.com/p/DfCQDanpb8Z/embed/",
    );
    assert.equal(
        parseInstagramEmbedUrl("https://www.instagram.com/chawlapardewala/reels/"),
        null,
    );
});

test("normalizeSiteContent preserves safe reel videoUrl and drops unsafe video URLs", () => {
    const normalized = normalizeSiteContent({
        reelsSection: {
            items: [
                {
                    id: "r1",
                    title: "Uploaded Reel",
                    videoUrl: "/api/files/abc123",
                },
                {
                    id: "r2",
                    title: "Unsafe Reel",
                    videoUrl: "javascript:alert(1)",
                },
            ],
        },
    });

    assert.equal(normalized.reelsSection.items[0].videoUrl, "/api/files/abc123");
    assert.equal(normalized.reelsSection.items[1].videoUrl, undefined);
});
