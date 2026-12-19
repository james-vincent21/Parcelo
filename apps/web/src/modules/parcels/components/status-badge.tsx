import { STATUS_LABEL, type ParcelStatus } from "@parcelo/shared";
import { cn } from "@/lib/utils";
import { STATUS_TONE } from "../lib/format";

export function StatusBadge({ status, className }: { status: ParcelStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1",
        STATUS_TONE[status],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full bg-current",
          (status === "PENDING" || status === "IN_TRANSIT") && "motion-safe:animate-pulse",
        )}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}
