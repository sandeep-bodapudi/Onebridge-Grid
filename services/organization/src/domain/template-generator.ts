import ExcelJS from 'exceljs';
import type { CustomFieldDefinition } from '@onebridge/api-contracts';

const STANDARD_COLUMNS = [
  'name',
  'designation',
  'department',
  'branch',
  'team',
  'manager',
  'mobile',
  'whatsapp',
  'email',
];

const SAMPLE_ROWS = [
  {
    name: 'Priya Sharma',
    designation: 'Senior Product Designer',
    department: 'Design',
    branch: 'Mumbai HQ',
    team: 'UI Systems',
    manager: 'Rajesh Patel',
    mobile: '9876543210',
    whatsapp: '9876543210',
    email: 'priya.sharma@example.com',
  },
  {
    name: 'Rajesh Patel',
    designation: 'VP of Engineering',
    department: 'Engineering',
    branch: 'Bangalore Tech Center',
    team: 'Platform',
    manager: '',
    mobile: '9123456780',
    whatsapp: '9123456780',
    email: 'rajesh.patel@example.com',
  },
];

export async function generateEmployeeTemplate(
  format: 'csv' | 'xlsx',
  customFields: CustomFieldDefinition[] = []
): Promise<string | Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Employee Template');

  const headers = [...STANDARD_COLUMNS, ...customFields.map((f) => f.label)];

  worksheet.columns = headers.map((header) => ({
    header,
    key: header,
    width: Math.max(header.length + 4, 18),
  }));

  // Style header row
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF131213' }, // OneBridge Span canvas dark color
  };

  // Add sample rows
  for (const sample of SAMPLE_ROWS) {
    const rowValues: Record<string, string> = { ...sample };
    for (const f of customFields) {
      rowValues[f.label] = f.type === 'date' ? '2024-01-15' : f.type === 'number' ? '1001' : 'Sample Value';
    }
    worksheet.addRow(rowValues);
  }

  if (format === 'csv') {
    const csvBuffer = await workbook.csv.writeBuffer();
    return Buffer.from(csvBuffer as unknown as Uint8Array).toString('utf-8');
  } else {
    const xlsxBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(xlsxBuffer);
  }
}
