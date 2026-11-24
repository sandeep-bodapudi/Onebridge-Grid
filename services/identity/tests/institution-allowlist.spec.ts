import { describe, it, expect } from 'vitest';
import { validateInstitutionEmailDomain, isFreemailDomain } from '../src/domain/institution-allowlist.js';

describe('Institution Email Allowlist (F27 Student Plan)', () => {
  it('strictly rejects freemail domains', () => {
    const freemails = [
      'student@gmail.com',
      'user@yahoo.com',
      'user@yahoo.co.in',
      'test@outlook.com',
      'person@hotmail.com',
      'student@rediffmail.com',
      'applicant@icloud.com',
    ];

    for (const email of freemails) {
      expect(isFreemailDomain(email)).toBe(true);
      const res = validateInstitutionEmailDomain(email);
      expect(res.allowed).toBe(false);
      expect(res.isFreemail).toBe(true);
      expect(res.reason).toMatch(/Freemail domains/i);
    }
  });

  it('accepts legitimate Indian higher education domains (.ac.in, .edu, .edu.in)', () => {
    const validEmails = [
      'student@iitb.ac.in',
      'researcher@iisc.ac.in',
      'roll123@bits-pilani.ac.in',
      'admissions@du.ac.in',
      'student@stanford.edu',
      'learner@manipal.edu',
      'student@srmist.edu.in',
    ];

    for (const email of validEmails) {
      expect(isFreemailDomain(email)).toBe(false);
      const res = validateInstitutionEmailDomain(email);
      expect(res.allowed).toBe(true);
      expect(res.domain).toBeDefined();
    }
  });

  it('flags unlisted domains as requiring secondary proof for senior review', () => {
    const unlisted = [
      'student@local-polytechnic.org',
      'member@privatecollege.in',
    ];

    for (const email of unlisted) {
      expect(isFreemailDomain(email)).toBe(false);
      const res = validateInstitutionEmailDomain(email);
      expect(res.allowed).toBe(false);
      expect(res.requiresSecondaryProof).toBe(true);
      expect(res.reason).toMatch(/secondary proof/i);
    }
  });

  it('rejects invalid email formats', () => {
    expect(validateInstitutionEmailDomain('not-an-email').allowed).toBe(false);
    expect(validateInstitutionEmailDomain('@nodomain').allowed).toBe(false);
    expect(validateInstitutionEmailDomain('student@').allowed).toBe(false);
  });
});
