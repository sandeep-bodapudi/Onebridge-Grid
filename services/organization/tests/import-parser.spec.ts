import { describe, it, expect } from 'vitest';
import { sanitizeSpreadsheetCell, isFormulaInjection } from '../src/domain/import-sanitizer';
import { parseEmployeeImportBuffer } from '../src/domain/import-parser';
import { generateEmployeeTemplate } from '../src/domain/template-generator';

describe('F15 CSV/XLSX Import Sanitizer & Security', () => {
  it('detects and neutralizes formula injection cells', () => {
    expect(isFormulaInjection('=1+1')).toBe(true);
    expect(isFormulaInjection('+cmd|/C calc')).toBe(true);
    expect(isFormulaInjection('-1234')).toBe(true);
    expect(isFormulaInjection('@SUM(A1:A10)')).toBe(true);
    expect(isFormulaInjection('\t=cmd')).toBe(true);
    expect(isFormulaInjection('\r=cmd')).toBe(true);
    expect(isFormulaInjection('Normal Text')).toBe(false);

    expect(sanitizeSpreadsheetCell('=1+1')).toBe("'=1+1");
    expect(sanitizeSpreadsheetCell('+cmd|/C calc')).toBe("'+cmd|/C calc");
    expect(sanitizeSpreadsheetCell('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
    expect(sanitizeSpreadsheetCell('Normal Name')).toBe('Normal Name');
    expect(sanitizeSpreadsheetCell('  Trimmed Text  ')).toBe('Trimmed Text');
  });
});

describe('F15 CSV/XLSX Parser & Duplicate Detection', () => {
  it('accepts common headings such as Full name, Role and Phone', async () => {
    const csv = ['Full name,Role,Phone', 'Neha Kulkarni,Regional Manager,9822011111'].join('\n');
    const result = await parseEmployeeImportBuffer(Buffer.from(csv, 'utf-8'), 'people.csv');
    expect(result.validRows).toBe(1);
    expect(result.previewRows[0].name).toBe('Neha Kulkarni');
    expect(result.previewRows[0].designation).toBe('Regional Manager');
    expect(result.previewRows[0].mobile).toBe('+919822011111');
  });

  it('parses valid CSV data and normalizes phone numbers to E.164', async () => {
    const csvContent = [
      'name,designation,department,branch,team,manager,mobile,whatsapp,email',
      'Priya Sharma,Senior Engineer,Engineering,Mumbai HQ,Frontend,,9876543210,9876543210,priya@example.com',
      'Rajesh Patel,Product Manager,Product,Bangalore Tech,Growth,,+919123456780,,rajesh@example.com',
    ].join('\n');

    const result = await parseEmployeeImportBuffer(Buffer.from(csvContent, 'utf-8'), 'employees.csv');

    expect(result.totalRows).toBe(2);
    expect(result.validRows).toBe(2);
    expect(result.invalidRows).toBe(0);
    expect(result.previewRows[0].mobile).toBe('+919876543210');
    expect(result.previewRows[0].whatsapp).toBe('+919876543210');
    expect(result.previewRows[0].status).toBe('valid');
    expect(result.previewRows[1].mobile).toBe('+919123456780');
  });

  it('detects in-file duplicate mobile numbers and emails', async () => {
    const csvContent = [
      'name,designation,mobile,email',
      'User One,Lead,9876543210,user1@example.com',
      'User Two,Engineer,9876543210,user2@example.com',
      'User Three,Analyst,9876543219,user1@example.com',
    ].join('\n');

    const result = await parseEmployeeImportBuffer(Buffer.from(csvContent, 'utf-8'), 'duplicates.csv');

    expect(result.totalRows).toBe(3);
    expect(result.invalidRows).toBe(2);
    const row2 = result.previewRows[1];
    expect(row2.status).toBe('invalid');
    expect(row2.errors.some((e) => e.column === 'mobile' && e.message.includes('Duplicate'))).toBe(true);

    const row3 = result.previewRows[2];
    expect(row3.status).toBe('invalid');
    expect(row3.errors.some((e) => e.column === 'email' && e.message.includes('Duplicate'))).toBe(true);
  });

  it('rejects missing mandatory fields and invalid phone numbers', async () => {
    const csvContent = [
      'name,designation,mobile',
      ',Developer,9876543210',
      'Aarav Patel,,9876543210',
      'Sara Khan,Designer,12345',
    ].join('\n');

    const result = await parseEmployeeImportBuffer(Buffer.from(csvContent, 'utf-8'), 'invalid.csv');

    expect(result.invalidRows).toBe(3);
    expect(result.previewRows[0].errors.some((e) => e.column === 'name')).toBe(true);
    expect(result.previewRows[1].errors.some((e) => e.column === 'designation')).toBe(true);
    expect(result.previewRows[2].errors.some((e) => e.column === 'mobile')).toBe(true);
  });

  it('extracts custom fields defined for tenant', async () => {
    const csvContent = [
      'name,designation,mobile,email,Employee ID,LinkedIn',
      'Priya Sharma,Engineer,9876543210,priya@example.com,EMP-1001,https://linkedin.com/in/priya',
    ].join('\n');

    const customFields = [
      { key: 'employee_id', label: 'Employee ID', type: 'text' as const, required: true },
      { key: 'linkedin', label: 'LinkedIn', type: 'url' as const, required: false },
    ];

    const result = await parseEmployeeImportBuffer(
      Buffer.from(csvContent, 'utf-8'),
      'employees_custom.csv',
      customFields
    );

    expect(result.validRows).toBe(1);
    expect(result.previewRows[0].customFields).toEqual({
      employee_id: 'EMP-1001',
      linkedin: 'https://linkedin.com/in/priya',
    });
  });

  it('validates select and link custom fields against allowed options', async () => {
    const csvContent = [
      'name,designation,mobile,Work Type,Portfolio',
      'Valid Worker,Staff,9876543210,Remote,https://portfolio.dev',
      'Invalid Worker,Staff,9876543211,UnknownType,https://portfolio.dev',
    ].join('\n');

    const customFields = [
      {
        key: 'work_type',
        label: 'Work Type',
        type: 'select' as const,
        required: true,
        options: ['Remote', 'Hybrid', 'Onsite'],
      },
      {
        key: 'portfolio',
        label: 'Portfolio',
        type: 'link' as const,
        required: false,
      },
    ];

    const result = await parseEmployeeImportBuffer(
      Buffer.from(csvContent, 'utf-8'),
      'employees_select.csv',
      customFields
    );

    expect(result.validRows).toBe(1);
    expect(result.invalidRows).toBe(1);
    expect(result.previewRows[0].customFields).toEqual({
      work_type: 'Remote',
      portfolio: 'https://portfolio.dev',
    });
    expect(result.previewRows[1].errors.some((e) => e.column === 'Work Type')).toBe(true);
  });

  it('rejects files exceeding 5,000 rows', async () => {
    const rows = ['name,designation,mobile'];
    for (let i = 0; i < 5001; i++) {
      rows.push(`Person ${i},Engineer,98765${String(i).padStart(5, '0')}`);
    }
    const csvContent = rows.join('\n');

    await expect(
      parseEmployeeImportBuffer(Buffer.from(csvContent, 'utf-8'), 'large.csv')
    ).rejects.toThrow(/exceeds maximum allowed limit of 5000 rows/i);
  }, 15000);
});

describe('F15 Template Generator', () => {
  it('generates CSV template with standard headers and sample rows', async () => {
    const csv = await generateEmployeeTemplate('csv', [
      { key: 'employee_id', label: 'Employee ID', type: 'text', required: true },
    ]);

    expect(typeof csv).toBe('string');
    expect(csv).toContain('name,designation,department,branch,team,manager,mobile,whatsapp,email,Employee ID');
    expect(csv).toContain('Priya Sharma');
  });

  it('generates valid XLSX buffer', async () => {
    const buffer = await generateEmployeeTemplate('xlsx');
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);
  });
});
