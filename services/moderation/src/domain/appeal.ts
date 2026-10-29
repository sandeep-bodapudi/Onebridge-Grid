export interface AppealDoc {
  id: string;
  moderationActionId: string;
  appellantPersonId: string;
  reason: string;
  status: 'submitted' | 'approved' | 'rejected';
  originalReviewerPersonId: string;
  decidedByPersonId?: string;
  decisionNotes?: string;
  createdAt: string;
  decidedAt?: string;
}
