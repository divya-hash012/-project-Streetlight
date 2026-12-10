import { Check, Clock, Wrench } from 'lucide-react';
import type { ComplaintStatus } from '../shared/types';

interface ComplaintProgressTrackerProps {
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
}

const STAGES: Array<{
  key: ComplaintStatus;
  title: string;
  description: string;
}> = [
  {
    key: 'PENDING',
    title: 'Pending',
    description: 'Complaint registered and waiting for action.',
  },
  {
    key: 'IN PROGRESS',
    title: 'In Progress',
    description: 'Administrator is working on the complaint.',
  },
  {
    key: 'RESOLVED',
    title: 'Resolved',
    description: 'Complaint has been successfully fixed.',
  },
];

export function ComplaintProgressTracker({
  status,
  createdAt,
  updatedAt,
}: ComplaintProgressTrackerProps) {
  const activeIndex = status === 'RESOLVED' ? 2 : status === 'IN PROGRESS' ? 1 : 0;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <h4 className="text-sm font-semibold text-slate-900">
          Resolution Progress Tracker
        </h4>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          Updated {new Date(updatedAt).toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
        {STAGES.map((stage, index) => {
          const isCompleted = index < activeIndex || (index === 2 && activeIndex === 2);
          const isCurrent = index === activeIndex && !(index === 2 && activeIndex === 2);

          return (
            <div
              key={stage.key}
              className={`relative rounded-lg border p-4 transition-colors ${
                isCurrent
                  ? 'bg-violet-50/70 border-violet-300'
                  : isCompleted
                    ? 'bg-white border-emerald-200'
                    : 'bg-white/60 border-slate-200 opacity-75'
              }`}
            >
              <div className="flex items-center gap-2.5 mb-2">
                <div
                  className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${
                    isCompleted
                      ? 'bg-emerald-600 text-white'
                      : isCurrent
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : stage.key === 'IN PROGRESS' ? (
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    Stage 0{index + 1}
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {stage.title}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{stage.description}</p>
              {index === 0 && (
                <p className="mt-2 text-[11px] font-mono text-slate-500 tabular-nums">
                  Logged {new Date(createdAt).toLocaleDateString()}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
