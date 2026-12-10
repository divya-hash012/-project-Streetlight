import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, Wrench } from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus } from '../shared/types';

interface StatusIndicatorProps {
  status: ComplaintStatus;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  if (status === 'RESOLVED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        <span>RESOLVED</span>
      </span>
    );
  }

  if (status === 'IN PROGRESS') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
        <Wrench className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
        <span>IN PROGRESS</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 whitespace-nowrap shrink-0">
      <Clock className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
      <span>PENDING</span>
    </span>
  );
}

export function PriorityIndicator({ priority }: { priority: ComplaintPriority }) {
  if (priority === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 whitespace-nowrap shrink-0">
        <ShieldAlert className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
        <span>High Priority</span>
      </span>
    );
  }

  if (priority === 'MEDIUM') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
        <AlertTriangle className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
        <span>Medium Priority</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0">
      <span>Standard Priority</span>
    </span>
  );
}

export function getStatusDescription(status: ComplaintStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Complaint registered and waiting for action.';
    case 'IN PROGRESS':
      return 'Administrator is working on the complaint.';
    case 'RESOLVED':
      return 'Complaint has been successfully fixed.';
  }
}
