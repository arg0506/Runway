import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import type { PolicyStatus } from '@runway/engine';

export function StatusChip({ status }: { status: PolicyStatus }) {
  switch (status) {
    case 'HEALTHY':
      return (
        <span className="chip healthy">
          <CheckCircle2 size={14} /> Healthy
        </span>
      );
    case 'WATCH':
      return (
        <span className="chip watch">
          <AlertTriangle size={14} /> Watch
        </span>
      );
    case 'ACTION_NEEDED':
      return (
        <span className="chip critical">
          <ShieldAlert size={14} /> Action needed
        </span>
      );
    case 'INSUFFICIENT_DATA':
      return (
        <span className="chip info">
          <HelpCircle size={14} /> Insufficient data
        </span>
      );
  }
}
