'use client';

import React, { useEffect, useState, useCallback } from 'react';
import type {
  Seat,
  Branch,
  Department,
  Team,
  CardSummary,
  InviteSummary,
  BulkSeatActionType,
  HandoverSummaryResponse,
} from '@onebridge/api-contracts';
import { SeatsManagement, type SeatItem, type NewSeatInput } from '@onebridge/ui-kit';
import { UploadCloud, CheckSquare } from 'lucide-react';
import { apiClient } from '../../api-client';
import { SeatInvitePanel } from './SeatInvitePanel';
import { ImportModal } from './ImportModal';
import { BulkActionsBar } from './BulkActionsBar';
import { OffboardDrawer } from './OffboardDrawer';
import { HandoverSummaryModal } from './HandoverSummaryModal';

export interface SeatsFeatureProps {
  tenantId: string;
  plan?: 'starter' | 'business' | 'enterprise';
  maxSeats?: number;
  /** Opens the card editor for a seat (the dashboard switches to Cards). */
  onEditCard?: (seatId: string) => void;
  className?: string;
}

export const SeatsFeature: React.FC<SeatsFeatureProps> = ({
  tenantId,
  plan = 'starter',
  maxSeats,
  onEditCard,
  className,
}) => {
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invites, setInvites] = useState<Map<string, InviteSummary>>(new Map());

  // M3 States: CSV Import, Bulk Actions, Offboarding
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [offboardTargetSeat, setOffboardTargetSeat] = useState<{
    id: string;
    title: string;
    personId?: string | null;
    personName?: string | null;
  } | null>(null);
  const [activeHandoverSummary, setActiveHandoverSummary] = useState<HandoverSummaryResponse | null>(
    null
  );

  /** quiet: refresh without the loading skeleton (keeps the open detail panel mounted). */
  const loadData = useCallback(
    async (quiet = false) => {
      if (!tenantId) return;
      if (!quiet) setIsLoading(true);
      setError(null);
      try {
        const [fetchedSeats, fetchedBranches, fetchedDepts, fetchedTeams, cards] = await Promise.all([
          apiClient.listSeats(tenantId).catch(() => ({ items: [], total: 0 })),
          apiClient.listBranches(tenantId, true).catch(() => [] as Branch[]),
          apiClient.listDepartments(tenantId, undefined, true).catch(() => [] as Department[]),
          apiClient.listTeams(tenantId).catch(() => [] as Team[]),
          apiClient.listCardSummaries(tenantId).catch(() => [] as CardSummary[]),
        ]);
        // F14: open invites for the people list (owners and admins only; others get none).
        apiClient
          .listInvites(tenantId)
          .then((items) => setInvites(new Map(items.map((i) => [i.seatId, i]))))
          .catch(() => setInvites(new Map()));
        const cardBySeat = new Map(cards.map((c) => [c.seatId || c.id, c]));

        const items = (fetchedSeats.items || []).map((s: Seat): SeatItem => ({
          id: s.id,
          tenantId: s.tenantId,
          title: s.title,
          branchId: s.branchId,
          departmentId: s.departmentId,
          teamId: s.teamId,
          managerSeatId: s.managerSeatId,
          personId: s.personId,
          status: s.status,
          isReadOnly: s.isReadOnly ?? false,
          cardBinding: s.cardBinding,
          displayName: cardBySeat.get(s.id)?.name || undefined,
          cardStatus: cardBySeat.get(s.id)?.status,
          cardPublicUrl: cardBySeat.get(s.id)?.publicUrl,
          stats: cardBySeat.get(s.id)?.stats,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        }));

        setSeats(items);
        setTotal(fetchedSeats.total || items.length);
        setBranches(fetchedBranches.map((b) => ({ id: b.id, name: b.name })));
        setDepartments(fetchedDepts.map((d) => ({ id: d.id, name: d.name })));
        setTeams(fetchedTeams.map((t) => ({ id: t.id, name: t.name })));
        setIsOffline(!navigator.onLine);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Could not load your people. Try again.';
        setError(msg);
      } finally {
        setIsLoading(false);
      }
    },
    [tenantId]
  );

  useEffect(() => {
    loadData();

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadData]);

  const handleCreateSeat = async (input: NewSeatInput) => {
    const { name, phone, email, ...dto } = input;
    try {
      const seat = await apiClient.createSeat(tenantId, dto);
      if (name || phone || email) {
        // The cards service creates the draft card from seat.created; fill in the person's details.
        const card = await apiClient.getCard(seat.id, tenantId);
        await apiClient.updateCard(
          card.id,
          {
            sections: card.sections.map((section) =>
              section.type === 'about'
                ? { ...section, content: { ...section.content, name, designation: dto.title, phone, email } }
                : section
            ),
          },
          tenantId
        );
      }
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not add this person. Try again.');
      throw err;
    }
  };

  const handleAssignPerson = async (seatId: string, personId: string) => {
    try {
      await apiClient.assignSeat(tenantId, seatId, { personId });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to assign person');
    }
  };

  const handleUpdateStatus = async (seatId: string, status: SeatItem['status']) => {
    try {
      await apiClient.updateSeat(tenantId, seatId, { status });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not change this card. Try again.');
    }
  };

  const handleArchiveSeat = async (seatId: string) => {
    const target = seats.find((s) => s.id === seatId);
    setOffboardTargetSeat(
      target
        ? { id: target.id, title: target.title, personId: target.personId, personName: target.displayName }
        : { id: seatId, title: 'Card' }
    );
  };

  const handleExecuteBulkAction = async (
    action: BulkSeatActionType,
    payload?: Record<string, unknown>
  ) => {
    try {
      await apiClient.bulkSeatAction(tenantId, {
        action,
        seatIds: selectedSeatIds,
        ...payload,
      });
      setSelectedSeatIds([]);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'That did not work for everyone selected. Try again.');
    }
  };

  return (
    <div className={className} data-testid="seats-feature-container">
      {/* M3 Employees Top Action Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            data-testid="import-employees-button"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-selected"
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            <span>Import a spreadsheet</span>
          </button>

          {seats.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (selectedSeatIds.length > 0) {
                  setSelectedSeatIds([]);
                } else {
                  setSelectedSeatIds(seats.map((s) => s.id));
                }
              }}
              data-testid="select-all-seats-button"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-line px-3.5 text-sm font-medium text-ink hover:bg-selected"
            >
              <CheckSquare className="h-4 w-4 text-muted" aria-hidden="true" />
              <span>
                {selectedSeatIds.length > 0
                  ? `Clear selection (${selectedSeatIds.length})`
                  : 'Select everyone'}
              </span>
            </button>
          )}
        </div>
      </div>

      <SeatsManagement
        seats={seats}
        total={total}
        plan={plan}
        maxSeats={maxSeats}
        isLoading={isLoading}
        isOffline={isOffline}
        error={error}
        branches={branches}
        departments={departments}
        teams={teams}
        onCreateSeat={handleCreateSeat}
        onAssignPerson={handleAssignPerson}
        onUpdateStatus={handleUpdateStatus}
        onArchiveSeat={handleArchiveSeat}
        onEditCard={onEditCard}
        renderInvite={(seat) => (
          <SeatInvitePanel
            key={seat.id}
            seat={seat}
            invite={invites.get(seat.id)}
            onSend={async (channel, contact) => {
              const sent = await apiClient.inviteToSeat(tenantId, seat.id, { channel, contact });
              await loadData(true);
              return sent;
            }}
            onResend={async () => {
              const sent = await apiClient.resendInvite(tenantId, seat.id);
              await loadData(true);
              return sent;
            }}
            onRevoke={async () => {
              await apiClient.revokeInvite(tenantId, seat.id);
              await loadData(true);
            }}
          />
        )}
      />

      {/* Bulk Actions Floating Bar */}
      <BulkActionsBar
        selectedSeatIds={selectedSeatIds}
        branches={branches}
        departments={departments}
        onClearSelection={() => setSelectedSeatIds([])}
        onExecuteAction={handleExecuteBulkAction}
      />

      {/* CSV/XLSX Import Modal */}
      <ImportModal
        tenantId={tenantId}
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => {
          setIsImportModalOpen(false);
          loadData();
        }}
      />

      {/* Offboarding Drawer (F16) */}
      {offboardTargetSeat && (
        <OffboardDrawer
          tenantId={tenantId}
          seat={offboardTargetSeat}
          availableSeats={seats.filter((s) => s.status !== 'offboarded').map((s) => ({ id: s.id, title: s.title, name: s.displayName }))}
          isOpen={Boolean(offboardTargetSeat)}
          onClose={() => setOffboardTargetSeat(null)}
          onSuccess={(summary) => {
            setActiveHandoverSummary({ ...summary, offboardedPersonName: offboardTargetSeat.personName || summary.offboardedPersonName || undefined });
            loadData();
          }}
        />
      )}

      {/* Handover Summary Modal (F16) */}
      <HandoverSummaryModal
        summary={activeHandoverSummary}
        isOpen={Boolean(activeHandoverSummary)}
        onClose={() => setActiveHandoverSummary(null)}
      />
    </div>
  );
};
