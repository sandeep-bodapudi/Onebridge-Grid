import { expect, type APIRequestContext } from '@playwright/test';
import { SEED_STAFF } from '../../services/identity/src/infrastructure/seed.data';
import { API, FAKE_CODE, OPS, apiSignIn, signInToOps, test } from './helpers';

// A fresh number each time: one person may hold only one application.
const newPhone = () => `+9170${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;

/** A brand-new person applies for the student plan, through the real API. */
async function apply(request: APIRequestContext, institution: string, collegeEmail?: string) {
  const headers = { authorization: `Bearer ${await apiSignIn(request, newPhone())}` };
  const course = 'B.Tech';
  const expectedGraduationYear = new Date().getFullYear() + 2;

  if (collegeEmail) {
    const sent = await request.post(`${API.identity}/students/verify-email`, {
      headers,
      data: { email: collegeEmail, institution, course, expectedGraduationYear },
    });
    expect(sent.status()).toBe(200);
    const confirmed = await request.post(`${API.identity}/students/verify-email:confirm`, {
      headers,
      data: { email: collegeEmail, code: FAKE_CODE },
    });
    expect(confirmed.status()).toBe(200);
  }

  const submitted = await request.post(`${API.identity}/students/verify-id`, {
    headers,
    data: {
      idDocumentUrl: 'https://example.com/demo-student-id.pdf',
      dpdpConsent: true,
      // Without a college email the application goes to senior review.
      fallbackDetails: collegeEmail ? undefined : { institution, course, expectedGraduationYear },
    },
  });
  expect(submitted.status()).toBe(200);
}

test.describe('E2E Student Plan Lifecycle & Ops Verification Queue (F27 / M9)', () => {
  test('rejects freemail domains, handles senior review queue, approves one applicant and rejects another', async ({
    page,
    request,
  }) => {
    // The student plan is off for the first release: staff switch it on first.
    const staff = await apiSignIn(request, SEED_STAFF.phone, SEED_STAFF.totpSecret);
    const switched = await request.put(`${API.identity}/ops/flags/student_plan`, {
      headers: { authorization: `Bearer ${staff}` },
      data: { description: 'Student plan', enabled: true },
    });
    expect(switched.status(), await switched.text()).toBe(200);

    // 1. Freemail addresses are refused per F27
    const headers = { authorization: `Bearer ${await apiSignIn(request, newPhone())}` };
    const freemail = await request.post(`${API.identity}/students/verify-email`, {
      headers,
      data: { email: 'student.applicant@gmail.com', institution: 'Any College', course: 'B.Tech', expectedGraduationYear: 2028 },
    });
    expect(freemail.status()).toBe(400);
    const refusal = await freemail.json();
    expect(refusal.message || refusal.detail).toMatch(/Freemail domains .* are not permitted/i);

    // 2. Two real applications: one with a college email, one without
    const run = Date.now().toString(36);
    const withEmail = `Demo Institute ${run}`;
    const withoutEmail = `Demo Polytechnic ${run}`;
    await apply(request, withEmail, `applicant.${run}@demo-college.ac.in`);
    await apply(request, withoutEmail);

    // 3. Staff see both in the review queue
    await signInToOps(page);
    await page.goto(`${OPS}/students`);
    await expect(page.getByRole('heading', { name: 'Student Verification Queue' })).toBeVisible();
    const approveRow = page.getByRole('row').filter({ hasText: withEmail });
    const seniorRow = page.getByRole('row').filter({ hasText: withoutEmail });
    await expect(approveRow).toBeVisible();
    await expect(seniorRow).toContainText('SENIOR REVIEW REQUIRED');

    // 4. The senior review filter keeps only the one without a college email
    const seniorOnly = page.getByRole('button', { name: /Senior Review Only/ });
    await seniorOnly.click();
    await expect(approveRow).toHaveCount(0);
    await expect(seniorRow).toBeVisible();
    await seniorOnly.click();

    // 5. Approve: the server issues the student ID
    await approveRow.getByRole('button', { name: 'Approve' }).click();
    await expect(page.getByText(/Issued Student ID: OB-S/)).toBeVisible();
    await expect(approveRow).toContainText('approved');

    // 6. Reject the other one, with a reason
    await seniorRow.getByRole('button', { name: 'Reject' }).click();
    await expect(page.getByRole('heading', { name: 'Reject Student Application' })).toBeVisible();
    await page.locator('textarea').fill('ID card expired; please upload current semester bonafide certificate.');
    await page.getByRole('button', { name: 'Confirm Rejection' }).click();
    await expect(page.getByText(`Rejected student verification for ${withoutEmail}.`)).toBeVisible();
    await expect(seniorRow).toContainText('rejected');
  });
});
