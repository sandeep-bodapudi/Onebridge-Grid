'use client';

import React, { useState } from 'react';
import type { BulkSeatActionType } from '@onebridge/api-contracts';
import { Layers, MapPin, Building2, UserX, Send, X, Loader2 } from 'lucide-react';

export interface BulkActionsBarProps {
  selectedSeatIds: string[];
  branches?: Array<{ id: string; name: string }>;
  departments?: Array<{ id: string; name: string }>;
  onClearSelection: () => void;
  onExecuteAction: (action: BulkSeatActionType, payload?: Record<string, unknown>) => Promise<void>;
  className?: string;
}

export const BulkActionsBar: React.FC<BulkActionsBarProps> = ({
  selectedSeatIds,
  branches = [],
  departments = [],
  onClearSelection,
  onExecuteAction,
  className = '',
}) => {
  const [activeDialog, setActiveDialog] = useState<BulkSeatActionType | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState('classic-charcoal');
  const [selectedBranch, setSelectedBranch] = useState(branches[0]?.id || '');
  const [selectedDept, setSelectedDept] = useState(departments[0]?.id || '');
  const [isExecuting, setIsExecuting] = useState(false);

  if (selectedSeatIds.length === 0) return null;

  const handleRun = async (action: BulkSeatActionType, payload?: Record<string, unknown>) => {
    setIsExecuting(true);
    try {
      await onExecuteAction(action, payload);
      setActiveDialog(null);
      onClearSelection();
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <>
      {/* Floating Bottom Bar */}
      <div
        role="region"
        aria-label="Bulk actions toolbar"
        className={`fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-2xl border border-white/20 bg-[#1a191a]/95 px-5 py-3 shadow-2xl backdrop-blur-md ${className}`}
        data-testid="bulk-actions-bar"
      >
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2 border-r border-white/10 pr-3">
            <span className="font-bold text-[#f37021]">{selectedSeatIds.length}</span>
            <span className="text-white/80">selected</span>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Action Buttons */}
          <button
            type="button"
            onClick={() => setActiveDialog('change_template')}
            disabled={isExecuting}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white hover:bg-white/10"
            data-testid="bulk-action-template"
          >
            <Layers className="h-4 w-4 text-[#f37021]" />
            Template
          </button>

          <button
            type="button"
            onClick={() => setActiveDialog('move_branch')}
            disabled={isExecuting}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white hover:bg-white/10"
            data-testid="bulk-action-branch"
          >
            <MapPin className="h-4 w-4 text-[#f37021]" />
            Branch
          </button>

          <button
            type="button"
            onClick={() => setActiveDialog('move_department')}
            disabled={isExecuting}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white hover:bg-white/10"
            data-testid="bulk-action-department"
          >
            <Building2 className="h-4 w-4 text-[#f37021]" />
            Department
          </button>

          <button
            type="button"
            onClick={() => handleRun('resend_invites')}
            disabled={isExecuting}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white hover:bg-white/10"
            data-testid="bulk-action-resend"
          >
            <Send className="h-4 w-4 text-[#f37021]" />
            Resend Invites
          </button>

          <button
            type="button"
            onClick={() => handleRun('deactivate')}
            disabled={isExecuting}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-950/30 px-3 py-2 text-red-300 hover:bg-red-900/40"
            data-testid="bulk-action-deactivate"
          >
            <UserX className="h-4 w-4 text-red-400" />
            Deactivate
          </button>
        </div>
      </div>

      {/* Modal Dialog for Template / Branch / Department selection */}
      {activeDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#161516] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white">
              {activeDialog === 'change_template' && 'Change card template for selected seats'}
              {activeDialog === 'move_branch' && 'Move selected seats to branch'}
              {activeDialog === 'move_department' && 'Move selected seats to department'}
            </h3>

            <div className="mt-4">
              {activeDialog === 'change_template' && (
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
                >
                  <option value="classic-charcoal">Classic Charcoal</option>
                  <option value="modern-teal">Modern Teal</option>
                  <option value="warm-terracotta">Warm Terracotta</option>
                  <option value="executive-navy">Executive Navy</option>
                  <option value="minimal-mono">Minimal Mono</option>
                  <option value="bold-crimson">Bold Crimson</option>
                  <option value="fresh-sage">Fresh Sage</option>
                  <option value="tech-slate">Tech Slate</option>
                </select>
              )}

              {activeDialog === 'move_branch' && (
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}

              {activeDialog === 'move_department' && (
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-sm text-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveDialog(null)}
                className="min-h-[44px] rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeDialog === 'change_template') {
                    handleRun('change_template', { templateId: selectedTemplate });
                  } else if (activeDialog === 'move_branch') {
                    handleRun('move_branch', { branchId: selectedBranch });
                  } else if (activeDialog === 'move_department') {
                    handleRun('move_department', { departmentId: selectedDept });
                  }
                }}
                disabled={isExecuting}
                className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#f37021] px-5 py-2 text-xs font-bold text-[#131213] hover:bg-[#e06214]"
              >
                {isExecuting && <Loader2 className="h-4 w-4 animate-spin" />}
                Apply to {selectedSeatIds.length} seats
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
