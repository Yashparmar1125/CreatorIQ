import React, { useState } from 'react';
import { Calendar, Check, FileText, ShieldCheck, X } from 'lucide-react';
import type { PendingApproval } from '../../../stores/useStrategyStore';

interface HitlApprovalCardProps {
  approval: PendingApproval;
  isBusy: boolean;
  onApprove: (editedArguments?: Record<string, any>) => void;
  onDecline: () => void;
}

export const HitlApprovalCard: React.FC<HitlApprovalCardProps> = ({
  approval,
  isBusy,
  onApprove,
  onDecline,
}) => {
  const initialTitle = String(approval.arguments?.title || '');
  const [editedTitle, setEditedTitle] = useState(initialTitle);

  const isCalendar = approval.tool === 'schedule_content_milestone';
  const startIso = approval.arguments?.start_iso ? String(approval.arguments.start_iso) : null;
  const destination = approval.arguments?.destination ? String(approval.arguments.destination) : null;

  const handleConfirm = () => {
    const trimmed = editedTitle.trim();
    if (trimmed && trimmed !== initialTitle) {
      onApprove({ title: trimmed });
    } else {
      onApprove();
    }
  };

  return (
    <div
      role="region"
      aria-label="Confirm workspace action"
      className="my-2.5 rounded-2xl border border-[#D9CEF5] bg-[#F6F3FF] p-4 shadow-[0_4px_14px_rgba(74,46,143,0.06)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D9CEF5] bg-white text-[#4A2E8F]">
            {isCalendar ? <Calendar className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D9CEF5] bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4A2E8F]">
                <ShieldCheck className="h-3 w-3" />
                Approval required
              </span>
              <span className="text-[11px] font-semibold text-[#625D68]">
                {isCalendar ? 'Google Calendar' : destination === 'notion' ? 'Notion Workspace' : 'Google Docs / Vault'}
              </span>
            </div>
            <h4 className="mt-1 text-sm font-bold text-[#171717]">{approval.summary}</h4>
            {startIso && (
              <p className="mt-0.5 text-xs text-[#625D68]">
                Scheduled time: <span className="font-semibold text-[#171717]">{startIso}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Inline editable title before committing the external write */}
      {initialTitle && (
        <div className="mt-3">
          <label
            htmlFor={`hitl-title-${approval.action_id}`}
            className="block text-[11px] font-semibold text-[#625D68]"
          >
            Title to save (editable before confirming)
          </label>
          <input
            id={`hitl-title-${approval.action_id}`}
            type="text"
            value={editedTitle}
            onChange={(e) => setEditedTitle(e.target.value)}
            disabled={isBusy}
            className="mt-1 w-full rounded-xl border border-[#E5E0E8] bg-white px-3 py-2 text-xs font-medium text-[#171717] focus:border-[#7C5CD6] focus:outline-none"
          />
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={onDecline}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E0E8] bg-white px-3.5 py-2 text-xs font-semibold text-[#625D68] transition-colors hover:border-[#F5C6CE] hover:bg-[#FDECEF] hover:text-[#B42332] disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          Cancel action
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={handleConfirm}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#F27DA8] bg-[#FF98C1] px-4 py-2 text-xs font-bold text-[#171717] transition-colors hover:bg-[#FF8AB8] disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
          Approve &amp; execute
        </button>
      </div>
    </div>
  );
};
