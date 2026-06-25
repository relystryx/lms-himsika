import { HiOutlineArrowDownTray, HiOutlineTrophy } from 'react-icons/hi2';
import Badge from '@/components/ui/Badge';
import { formatDateID } from '@/lib/utils';
import type { Certificate } from '@/types';

interface CertificateCardProps {
  certificate: Certificate;
  onDownload?: (certificate: Certificate) => void;
}

export default function CertificateCard({ certificate, onDownload }: CertificateCardProps) {
  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-all duration-200">
      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center flex-shrink-0 border border-amber-200/60">
        <HiOutlineTrophy className="w-5 h-5 text-amber-600" aria-hidden />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
          {certificate.course?.title}
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Mentor: {certificate.course?.mentor?.name} · {formatDateID(certificate.issuedAt)}
        </p>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <Badge variant="success">Terbit</Badge>
        {onDownload && (
          <button
            onClick={() => onDownload(certificate)}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--primary-light)] transition-all duration-150 cursor-pointer"
            title="Unduh sertifikat"
            aria-label="Unduh sertifikat"
          >
            <HiOutlineArrowDownTray className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
