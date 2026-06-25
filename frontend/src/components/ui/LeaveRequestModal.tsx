'use client';

import { useState } from 'react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';

interface LeaveRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
  courseTitle: string;
}

const MAX_REASON_LENGTH = 1000;

/** Modal pengajuan keluar dari course (oleh student). */
export default function LeaveRequestModal({
  isOpen,
  onClose,
  onSubmit,
  courseTitle,
}: LeaveRequestModalProps) {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    const trimmed = reason.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    try {
      await onSubmit(trimmed);
      setReason('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ajukan keluar course">
      <div className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)]">
          Kamu akan mengajukan keluar dari course{' '}
          <span className="font-semibold text-[var(--text-primary)]">{courseTitle}</span>.
          Pengajuan dikirim ke mentor untuk ditinjau.
        </p>

        <div>
          <label
            htmlFor="leave-reason"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            Alasan keluar
          </label>
          <textarea
            id="leave-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Jelaskan alasan kamu secara singkat…"
            maxLength={MAX_REASON_LENGTH}
            rows={4}
            className="w-full px-3 py-2.5 rounded-xl text-sm bg-white text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--border-default)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)] transition-all resize-none"
          />
          <p className="text-xs text-[var(--text-muted)] mt-1 text-right">
            {reason.length}/{MAX_REASON_LENGTH}
          </p>
        </div>

        <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)] rounded-lg p-3">
          Pengajuan akan membuka diskusi privat dengan mentor. Mentor dapat berdiskusi dulu sebelum
          menyetujui atau menolak.
        </p>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={!reason.trim()}
            isLoading={isSubmitting}
          >
            Ajukan keluar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
