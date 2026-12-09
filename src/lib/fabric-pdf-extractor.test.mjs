import test from "node:test";
import assert from "node:assert/strict";
import { parseFabricPageMetadata } from "./fabric-pdf-extractor.ts";

test("parseFabricPageMetadata extracts fabric name, code, price, width, material, and category", () => {
    const sample = `
        Page 3 of 12
        Champagne Belgian Linen
        Code: CPW-408
        Width: 54" · 320 GSM · 100% Linen Blackout
        Rate: ₹ 850 per mtr
    `;
    const meta = parseFabricPageMetadata(sample, 3);
    assert.equal(meta.name, "Champagne Belgian Linen");
    assert.equal(meta.code, "CPW-408");
    assert.equal(meta.category, "Curtains");
    assert.equal(meta.rate, 850);
    assert.match(meta.subtitle, /Width 54"/);
    assert.match(meta.subtitle, /320 GSM/);
});

test("parseFabricPageMetadata detects Sheers, Blinds, and Upholstery categories accurately", () => {
    assert.equal(parseFabricPageMetadata("Ivory Organza Voile Tissue\n280 cm", 1).category, "Sheers");
    assert.equal(parseFabricPageMetadata("Motorized Zebra Blind Charcoal", 2).category, "Blinds");
    assert.equal(parseFabricPageMetadata("Oatmeal Sofa Boucle Upholstery\n50000 Martindale", 4).category, "Upholstery");
});

test("parseFabricPageMetadata falls back cleanly when PDF page text is empty (scanned image page)", () => {
    const meta = parseFabricPageMetadata("   \n 5 \n", 5, "Drapery Swatch");
    assert.equal(meta.name, "Drapery Swatch #5");
    assert.equal(meta.category, "Curtains");
    assert.equal(meta.rate, null);
});
