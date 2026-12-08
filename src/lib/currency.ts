export type QuotationRegion = "INDIA" | "WORLDWIDE";

export type CurrencyCode =
    | "INR"
    | "USD"
    | "AED"
    | "GBP"
    | "EUR"
    | "CAD"
    | "AUD"
    | "SGD"
    | "SAR"
    | "QAR"
    | "NZD"
    | "CHF"
    | "JPY";

export interface CurrencyInfo {
    code: CurrencyCode;
    symbol: string;
    name: string;
    locale: string;
    unitSingular: string;
    unitPlural: string;
    subUnitSingular: string;
    subUnitPlural: string;
    decimals: 0 | 2;
    approxInrRate: number;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyInfo[] = [
    {
        code: "INR",
        symbol: "₹",
        name: "Indian Rupee",
        locale: "en-IN",
        unitSingular: "Rupee",
        unitPlural: "Rupees",
        subUnitSingular: "Paisa",
        subUnitPlural: "Paise",
        decimals: 0,
        approxInrRate: 1,
    },
    {
        code: "USD",
        symbol: "$",
        name: "US Dollar",
        locale: "en-US",
        unitSingular: "US Dollar",
        unitPlural: "US Dollars",
        subUnitSingular: "Cent",
        subUnitPlural: "Cents",
        decimals: 2,
        approxInrRate: 85,
    },
    {
        code: "AED",
        symbol: "AED ",
        name: "UAE Dirham",
        locale: "en-AE",
        unitSingular: "UAE Dirham",
        unitPlural: "UAE Dirhams",
        subUnitSingular: "Fil",
        subUnitPlural: "Fils",
        decimals: 2,
        approxInrRate: 23.2,
    },
    {
        code: "GBP",
        symbol: "£",
        name: "British Pound",
        locale: "en-GB",
        unitSingular: "Pound",
        unitPlural: "Pounds",
        subUnitSingular: "Penny",
        subUnitPlural: "Pence",
        decimals: 2,
        approxInrRate: 108,
    },
    {
        code: "EUR",
        symbol: "€",
        name: "Euro",
        locale: "en-IE",
        unitSingular: "Euro",
        unitPlural: "Euros",
        subUnitSingular: "Cent",
        subUnitPlural: "Cents",
        decimals: 2,
        approxInrRate: 92,
    },
    {
        code: "CAD",
        symbol: "CA$",
        name: "Canadian Dollar",
        locale: "en-CA",
        unitSingular: "Canadian Dollar",
        unitPlural: "Canadian Dollars",
        subUnitSingular: "Cent",
        subUnitPlural: "Cents",
        decimals: 2,
        approxInrRate: 61,
    },
    {
        code: "AUD",
        symbol: "A$",
        name: "Australian Dollar",
        locale: "en-AU",
        unitSingular: "Australian Dollar",
        unitPlural: "Australian Dollars",
        subUnitSingular: "Cent",
        subUnitPlural: "Cents",
        decimals: 2,
        approxInrRate: 55,
    },
    {
        code: "SGD",
        symbol: "S$",
        name: "Singapore Dollar",
        locale: "en-SG",
        unitSingular: "Singapore Dollar",
        unitPlural: "Singapore Dollars",
        subUnitSingular: "Cent",
        subUnitPlural: "Cents",
        decimals: 2,
        approxInrRate: 63,
    },
    {
        code: "SAR",
        symbol: "SAR ",
        name: "Saudi Riyal",
        locale: "en-SA",
        unitSingular: "Saudi Riyal",
        unitPlural: "Saudi Riyals",
        subUnitSingular: "Halala",
        subUnitPlural: "Halalas",
        decimals: 2,
        approxInrRate: 22.7,
    },
    {
        code: "QAR",
        symbol: "QAR ",
        name: "Qatari Riyal",
        locale: "en-QA",
        unitSingular: "Qatari Riyal",
        unitPlural: "Qatari Riyals",
        subUnitSingular: "Dirham",
        subUnitPlural: "Dirhams",
        decimals: 2,
        approxInrRate: 23.3,
    },
    {
        code: "NZD",
        symbol: "NZ$",
        name: "New Zealand Dollar",
        locale: "en-NZ",
        unitSingular: "New Zealand Dollar",
        unitPlural: "New Zealand Dollars",
        subUnitSingular: "Cent",
        subUnitPlural: "Cents",
        decimals: 2,
        approxInrRate: 50,
    },
    {
        code: "CHF",
        symbol: "CHF ",
        name: "Swiss Franc",
        locale: "de-CH",
        unitSingular: "Swiss Franc",
        unitPlural: "Swiss Francs",
        subUnitSingular: "Rappen",
        subUnitPlural: "Rappen",
        decimals: 2,
        approxInrRate: 96,
    },
    {
        code: "JPY",
        symbol: "¥",
        name: "Japanese Yen",
        locale: "ja-JP",
        unitSingular: "Yen",
        unitPlural: "Yen",
        subUnitSingular: "Sen",
        subUnitPlural: "Sen",
        decimals: 0,
        approxInrRate: 0.56,
    },
] as const;

const CURRENCY_MAP: Record<string, CurrencyInfo> = Object.fromEntries(
    SUPPORTED_CURRENCIES.map((c) => [c.code, c])
);

export function normalizeQuotationRegion(region?: string | null): QuotationRegion {
    return String(region || "").trim().toUpperCase() === "WORLDWIDE" ? "WORLDWIDE" : "INDIA";
}

export function normalizeCurrencyCode(currency?: string | null): CurrencyCode {
    const code = String(currency || "").trim().toUpperCase();
    return (CURRENCY_MAP[code]?.code ?? "INR") as CurrencyCode;
}

export function getCurrencyInfo(currency?: string | null): CurrencyInfo {
    const code = normalizeCurrencyCode(currency);
    return CURRENCY_MAP[code] ?? SUPPORTED_CURRENCIES[0];
}

export function roundCurrencyAmount(amount: number, currency?: string | null): number {
    if (!Number.isFinite(amount)) return 0;
    const info = getCurrencyInfo(currency);
    if (info.decimals === 0) return Math.round(amount);
    return Math.round(amount * 100) / 100;
}

export function convertInrToCurrency(
    inrAmount: number,
    inrPerCurrencyUnit: number,
    currency?: string | null
): number {
    if (!Number.isFinite(inrAmount) || !(inrPerCurrencyUnit > 0)) return 0;
    return roundCurrencyAmount(inrAmount / inrPerCurrencyUnit, currency);
}

/**
 * Formats an amount with the quotation currency symbol and locale separators.
 * Negative values are returned with a leading minus before the symbol (e.g., "-$120").
 */
export function formatMoney(
    amount: number,
    currency?: string | null,
    options?: { minDecimals?: number; maxDecimals?: number }
): string {
    const safe = Number.isFinite(amount) ? amount : 0;
    const info = getCurrencyInfo(currency);
    const sign = safe < 0 ? "-" : "";
    const absVal = Math.abs(safe);
    const minDigits = options?.minDecimals ?? 0;
    const maxDigits = options?.maxDecimals ?? 2;
    const formatted = absVal.toLocaleString(info.locale, {
        minimumFractionDigits: minDigits,
        maximumFractionDigits: Math.max(minDigits, maxDigits),
    });
    return `${sign}${info.symbol}${formatted}`;
}
