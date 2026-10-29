/**
 * Formula Injection & Cell Sanitizer for Employee CSV / XLSX imports.
 * Neutralizes spreadsheet formula injection (CSV Injection) attacks
 * triggered when cells start with '=', '+', '-', '@', '\t', or '\r'.
 */

const FORMULA_INJECTION_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

export function isFormulaInjection(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trimStart();
  if (trimmed.length === 0) return false;
  return FORMULA_INJECTION_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (str.length === 0) return '';

  // If cell starts with dangerous formula prefix, prepend single quote to force text interpretation
  if (isFormulaInjection(str)) {
    return `'${str}`;
  }

  return str;
}
