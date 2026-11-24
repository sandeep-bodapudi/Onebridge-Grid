export type StudentStatus =
  | 'pending_email'
  | 'pending_id'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'lapsed';

export interface StudentProps {
  id: string; // ULID
  studentId: string; // OB-S<6 char base32>
  personId: string; // unique
  institution: string;
  course: string;
  expectedGraduationYear: number;
  collegeEmail?: string;
  collegeEmailVerified: boolean;
  collegeEmailVerifiedAt?: string;
  idDocumentUrl?: string;
  idBackDocumentUrl?: string;
  secondProofDocumentUrl?: string;
  needsSeniorReview: boolean;
  status: StudentStatus;
  rejectionReason?: string;
  cardId?: string;
  annualReverificationDue: string;
  reviewedAt?: string;
  reviewedBy?: string;
  idDocumentPurged?: boolean;
  idDocumentPurgedAt?: string;
  dpdpConsentRecordedAt: string;
  dpdpNoticeVersion: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentVerificationDecidedPayload {
  studentId: string;
  personId: string;
  decision: 'approved' | 'rejected';
  reason?: string;
  institution: string;
  course: string;
  cardId?: string;
}
