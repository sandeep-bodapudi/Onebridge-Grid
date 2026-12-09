import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';
import { sanitizeSpreadsheetCell } from './import-sanitizer.js';
import type {
  ImportPreviewRow,
  ImportRowError,
  ImportRowWarning,
  CustomFieldDefinition,
} from '@onebridge/api-contracts';

export const MAX_IMPORT_ROWS = 5000;

export interface ParsedImportResult {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  warningRows: number;
  columnsFound: string[];
  missingColumns: string[];
  previewRows: ImportPreviewRow[];
}

export function normalizeMobileNumber(raw: string): { normalized: string | null; error?: string } {
  if (!raw) return { normalized: null, error: 'Mobile number is required' };
  // Remove spaces, hyphens, parentheses
  const cleaned = raw.replace(/[\s\-()]/g, '');

  // 10 digits Indian mobile (starts with 6-9)
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return { normalized: `+91${cleaned}` };
  }

  // With +91
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return { normalized: cleaned };
  }

  // With 91 prefix without plus
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return { normalized: `+${cleaned}` };
  }

  // With 0 prefix (e.g. 09876543210)
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    return { normalized: `+91${cleaned.substring(1)}` };
  }

  return { normalized: null, error: `Invalid Indian mobile number: "${raw}" (must be 10 digits)` };
}

export function isValidEmail(email: string): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export async function parseEmployeeImportBuffer(
  buffer: Buffer,
  filename: string,
  customFieldDefs: CustomFieldDefinition[] = []
): Promise<ParsedImportResult> {
  const workbook = new ExcelJS.Workbook();
  const lowerFilename = filename.toLowerCase();

  if (lowerFilename.endsWith('.csv')) {
    // Fast newline scan for max rows to avoid parsing massive files
    let lineCount = 0;
    for (let i = 0; i < buffer.length; i++) {
      if (buffer[i] === 10) {
        lineCount++;
        if (lineCount > MAX_IMPORT_ROWS) {
          throw new Error(`File row count exceeds maximum allowed limit of ${MAX_IMPORT_ROWS} rows.`);
        }
      }
    }
    const stream = Readable.from(buffer);
    await workbook.csv.read(stream);
  } else {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('Spreadsheet does not contain any sheets or valid data');
  }

  // Extract headers from row 1
  const headerRow = worksheet.getRow(1);
  const rawHeaders: string[] = [];
  headerRow.eachCell((cell, colNumber) => {
    rawHeaders[colNumber] = String(cell.value || '').trim();
  });

  const normalizedHeaderMap = new Map<string, number>(); // normalizedKey -> colNumber
  rawHeaders.forEach((raw, colNum) => {
    if (!raw) return;
    const key = raw.toLowerCase().replace(/[\s_-]+/g, '');
    normalizedHeaderMap.set(key, colNum);
  });
  // Common headings people use in their own spreadsheets, mapped to ours. A heading we already
  // have is never overridden.
  const HEADING_ALIASES: Record<string, string[]> = {
    name: ['fullname', 'employeename', 'personname'],
    designation: ['role', 'title', 'jobtitle', 'position'],
    mobile: ['phone', 'mobilenumber', 'phonenumber', 'contactnumber'],
  };
  for (const [standard, aliases] of Object.entries(HEADING_ALIASES)) {
    if (normalizedHeaderMap.has(standard)) continue;
    const found = aliases.find((alias) => normalizedHeaderMap.has(alias));
    if (found) normalizedHeaderMap.set(standard, normalizedHeaderMap.get(found) as number);
  }

  const standardColumnKeys = ['name', 'designation', 'mobile'];
  const columnsFound: string[] = [];
  const missingColumns: string[] = [];

  standardColumnKeys.forEach((key) => {
    if (normalizedHeaderMap.has(key)) {
      columnsFound.push(key);
    } else {
      missingColumns.push(key);
    }
  });

  const totalRowCount = worksheet.rowCount - 1;
  if (totalRowCount > MAX_IMPORT_ROWS) {
    throw new Error(`File row count (${totalRowCount}) exceeds maximum allowed limit of ${MAX_IMPORT_ROWS} rows.`);
  }

  const seenMobiles = new Map<string, number>(); // mobile -> first row seen
  const seenEmails = new Map<string, number>(); // email -> first row seen
  const previewRows: ImportPreviewRow[] = [];

  let validRows = 0;
  let invalidRows = 0;
  let warningRows = 0;

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    // Skip completely empty rows
    let hasAnyValue = false;
    row.eachCell(() => {
      hasAnyValue = true;
    });
    if (!hasAnyValue) continue;

    const errors: ImportRowError[] = [];
    const warnings: ImportRowWarning[] = [];

    const getCell = (colNamePattern: string): string => {
      const colNum = normalizedHeaderMap.get(colNamePattern.toLowerCase().replace(/[\s_-]+/g, ''));
      if (!colNum) return '';
      const cell = row.getCell(colNum);
      const val = cell.value;
      if (val === null || val === undefined) return '';
      if (typeof val === 'object' && 'text' in val) {
        return sanitizeSpreadsheetCell(val.text);
      }
      return sanitizeSpreadsheetCell(val);
    };

    const name = getCell('name');
    const designation = getCell('designation');
    const department = getCell('department') || undefined;
    const branch = getCell('branch') || undefined;
    const team = getCell('team') || undefined;
    const manager = getCell('manager') || undefined;
    const rawMobile = getCell('mobile');
    const rawWhatsapp = getCell('whatsapp');
    const rawEmail = getCell('email');

    // Name validation
    if (!name) {
      errors.push({ row: rowNumber, column: 'name', message: 'Name is required' });
    }

    // Designation validation
    if (!designation) {
      errors.push({ row: rowNumber, column: 'designation', message: 'Designation is required' });
    }

    // Mobile validation & normalization
    let mobile = rawMobile;
    if (!rawMobile) {
      errors.push({ row: rowNumber, column: 'mobile', message: 'Mobile number is required' });
    } else {
      const { normalized, error } = normalizeMobileNumber(rawMobile);
      if (error || !normalized) {
        errors.push({ row: rowNumber, column: 'mobile', message: error || 'Invalid mobile number', value: rawMobile });
      } else {
        mobile = normalized;
        if (seenMobiles.has(mobile)) {
          errors.push({
            row: rowNumber,
            column: 'mobile',
            message: `Duplicate mobile number in file (already on row ${seenMobiles.get(mobile)})`,
            value: mobile,
          });
        } else {
          seenMobiles.set(mobile, rowNumber);
        }
      }
    }

    // WhatsApp normalization
    let whatsapp: string | undefined = undefined;
    if (rawWhatsapp) {
      const { normalized, error } = normalizeMobileNumber(rawWhatsapp);
      if (error || !normalized) {
        warnings.push({ row: rowNumber, column: 'whatsapp', message: `Invalid WhatsApp number: ${rawWhatsapp}` });
      } else {
        whatsapp = normalized;
      }
    }

    // Email validation
    let email: string | undefined = undefined;
    if (rawEmail) {
      const cleanEmail = rawEmail.toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        errors.push({ row: rowNumber, column: 'email', message: `Invalid email address: ${rawEmail}`, value: rawEmail });
      } else {
        email = cleanEmail;
        if (seenEmails.has(email)) {
          errors.push({
            row: rowNumber,
            column: 'email',
            message: `Duplicate email in file (already on row ${seenEmails.get(email)})`,
            value: email,
          });
        } else {
          seenEmails.set(email, rowNumber);
        }
      }
    }

    // Custom fields extraction
    const customFields: Record<string, string> = {};
    for (const def of customFieldDefs) {
      const val = getCell(def.label) || getCell(def.key);
      if (def.required && !val) {
        errors.push({ row: rowNumber, column: def.label, message: `${def.label} is required` });
      } else if (val) {
        if (def.type === 'select' && def.options && def.options.length > 0) {
          const match = def.options.find((opt) => opt.toLowerCase() === val.toLowerCase());
          if (!match) {
            errors.push({
              row: rowNumber,
              column: def.label,
              message: `${def.label} must be one of: ${def.options.join(', ')}`,
              value: val,
            });
          } else {
            customFields[def.key] = match;
          }
        } else {
          customFields[def.key] = val;
        }
      }
    }

    const status: 'valid' | 'invalid' | 'warning' =
      errors.length > 0 ? 'invalid' : warnings.length > 0 ? 'warning' : 'valid';

    if (status === 'valid') validRows++;
    else if (status === 'invalid') invalidRows++;
    else warningRows++;

    previewRows.push({
      rowNumber,
      name,
      designation,
      department,
      branch,
      team,
      manager,
      mobile,
      whatsapp,
      email,
      customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
      status,
      errors,
      warnings,
    });
  }

  return {
    totalRows: previewRows.length,
    validRows,
    invalidRows,
    warningRows,
    columnsFound,
    missingColumns,
    previewRows,
  };
}
