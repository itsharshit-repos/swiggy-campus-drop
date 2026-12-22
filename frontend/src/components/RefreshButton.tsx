import { useState } from "react";
import { RefreshCw } from "lucide-react";

interface RefreshButtonProps {
  label: string;
  isFetching: boolean;
  dataUpdatedAt: number;
  onRefresh: () => Promise<unknown>;
}

export function RefreshButton({
  label,
  isFetching,
  dataUpdatedAt,
  onRefresh,
}: RefreshButtonProps) {
  const [manualSpin, setManualSpin] = useState(false);

  const isBusy = isFetching || manualSpin;
  const lastSynced =
    dataUpdatedAt > 0
      ? new Date(dataUpdatedAt).toLocaleTimeString("en-IN", {
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      : null;

  const handleClick = async () => {
    setManualSpin(true);
    const minFeedbackDelay = new Promise((resolve) => setTimeout(resolve, 350));
    try {
      await Promise.all([onRefresh(), minFeedbackDelay]);
    } finally {
      setManualSpin(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-2.5">
      {lastSynced && (
        <span className="hidden text-[11px] font-semibold text-ink-muted sm:inline">
          Synced {lastSynced}
        </span>
      )}
      <button
        type="button"
        disabled={isBusy}
        onClick={() => void handleClick()}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-strong bg-white px-4 py-2 text-xs font-bold text-ink-secondary transition-colors hover:bg-surface-muted disabled:cursor-wait disabled:opacity-70"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? "animate-spin text-swiggy-orange" : ""}`} />
        {isBusy ? "Refreshing..." : label}
      </button>
    </div>
  );
}