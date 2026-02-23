/**
 * Currency utilities
 * All amounts stored as integers in smallest unit (cents for USD/EUR, etc.)
 */

const CURRENCY_DECIMALS: Record<string, number> = {
    USD: 2, EUR: 2, GBP: 2, JPY: 0, INR: 2, CAD: 2, AUD: 2, CHF: 2,
    CNY: 2, SEK: 2, NZD: 2, MXN: 2, SGD: 2, HKD: 2, NOK: 2, KRW: 0,
    TRY: 2, RUB: 2, BRL: 2, ZAR: 2, TWD: 2, PLN: 2, THB: 2, IDR: 2,
};

const CURRENCY_SYMBOLS: Record<string, string> = {
    USD: '$', EUR: '€', GBP: '£', JPY: '¥', INR: '₹', CAD: 'C$',
    AUD: 'A$', CHF: 'CHF', CNY: '¥', KRW: '₩', BRL: 'R$', TRY: '₺',
};

export function getDecimals(currency: string): number {
    return CURRENCY_DECIMALS[currency.toUpperCase()] ?? 2;
}

export function toCents(amount: number, currency: string): number {
    const decimals = getDecimals(currency);
    return Math.round(amount * Math.pow(10, decimals));
}

export function fromCents(cents: number, currency: string): number {
    const decimals = getDecimals(currency);
    return cents / Math.pow(10, decimals);
}

export function formatCurrency(cents: number, currency: string): string {
    const decimals = getDecimals(currency);
    const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()] || currency + ' ';
    const value = fromCents(cents, currency);
    return `${symbol}${value.toFixed(decimals)}`;
}

export function isValidCurrencyCode(code: string): boolean {
    return code.length === 3 && /^[A-Z]{3}$/.test(code.toUpperCase());
}
