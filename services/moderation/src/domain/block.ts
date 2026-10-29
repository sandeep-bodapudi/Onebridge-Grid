export interface BlockDoc {
  id: string;
  blockerPersonId: string;
  blockedPersonId: string;
  reason?: string;
  status: 'active' | 'removed';
  createdAt: string;
  updatedAt: string;
}
