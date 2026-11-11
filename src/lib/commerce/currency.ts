/**
 * SHOPIFY-GRADE MULTI-CURRENCY & MONEY FORMATTING ENGINE
 * 
 * Supports currency conversion, custom money formatting strings,
 * rounding rules, and locale-aware monetary displays.
 */

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  formatWithCurrency: string;
  formatWithoutCurrency: string;
  rateAgainstBase: number; // Base currency: USD (1.0)
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  PKR: {
    code: "PKR",
    symbol: "Rs.",
    name: "Pakistani Rupee",
    decimals: 0,
    formatWithCurrency: "Rs. {{ amount }}",
    formatWithoutCurrency: "{{ amount }}",
    rateAgainstBase: 278.5,
  },
  USD: {
    code: "USD",
    symbol: "$",
    name: "United States Dollar",
    decimals: 2,
    formatWithCurrency: "${{ amount }} USD",
    formatWithoutCurrency: "${{ amount }}",
    rateAgainstBase: 1.0,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    name: "Euro",
    decimals: 2,
    formatWithCurrency: "€{{ amount }} EUR",
    formatWithoutCurrency: "€{{ amount }}",
    rateAgainstBase: 0.92,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    name: "British Pound",
    decimals: 2,
    formatWithCurrency: "£{{ amount }} GBP",
    formatWithoutCurrency: "£{{ amount }}",
    rateAgainstBase: 0.79,
  },
  AED: {
    code: "AED",
    symbol: "AED",
    name: "United Arab Emirates Dirham",
    decimals: 2,
    formatWithCurrency: "{{ amount }} AED",
    formatWithoutCurrency: "{{ amount }}",
    rateAgainstBase: 3.67,
  },
  SAR: {
    code: "SAR",
    symbol: "SAR",
    name: "Saudi Riyal",
    decimals: 2,
    formatWithCurrency: "{{ amount }} SAR",
    formatWithoutCurrency: "{{ amount }}",
    rateAgainstBase: 3.75,
  },
};

export class CurrencyEngine {
  /**
   * Formats a raw price (either in major units e.g. 29.99 or cents e.g. 2999)
   * into a formatted money string matching Shopify Money Filter conventions.
   */
  static formatMoney(
    amount: number,
    currencyCode = "PKR",
    options?: {
      showCurrencyCode?: boolean;
      isCents?: boolean;
    }
  ): string {
    const config = SUPPORTED_CURRENCIES[currencyCode.toUpperCase()] || SUPPORTED_CURRENCIES.PKR;
    const isCents = options?.isCents ?? false;
    const numericAmount = isCents ? amount / Math.pow(10, config.decimals) : amount;

    const formattedNumber = numericAmount.toLocaleString("en-US", {
      minimumFractionDigits: config.decimals,
      maximumFractionDigits: config.decimals,
    });

    const template = options?.showCurrencyCode
      ? config.formatWithCurrency
      : config.formatWithoutCurrency;

    return template.replace("{{ amount }}", formattedNumber);
  }

  /**
   * Converts an amount from one currency to another using exchange rate matrix.
   */
  static convert(
    amount: number,
    fromCurrency: string,
    toCurrency: string,
    round = true
  ): number {
    const fromConfig = SUPPORTED_CURRENCIES[fromCurrency.toUpperCase()] || SUPPORTED_CURRENCIES.USD;
    const toConfig = SUPPORTED_CURRENCIES[toCurrency.toUpperCase()] || SUPPORTED_CURRENCIES.USD;

    // Convert from source to base (USD), then base to target
    const amountInBase = amount / fromConfig.rateAgainstBase;
    const targetAmount = amountInBase * toConfig.rateAgainstBase;

    if (round) {
      const factor = Math.pow(10, toConfig.decimals);
      return Math.round(targetAmount * factor) / factor;
    }

    return targetAmount;
  }
}
