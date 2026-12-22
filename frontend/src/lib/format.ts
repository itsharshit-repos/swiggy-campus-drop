export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? `Rs. ${rupees}` : `Rs. ${rupees.toFixed(2)}`;
}

export function formatShortTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatDateTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

const STATUS_LABELS: Record<string, string> = {
  created: "Order Created",
  confirmed: "Order Confirmed",
  batched: "Added to Campus Batch",
  forming: "Forming Batch",
  threshold_met: "Threshold Met",
  preparing: "Kitchen Preparing",
  ready: "Ready for Pickup",
  assigned: "Rider Assigned",
  picked_up: "Rider Picked Up",
  at_drop_point: "At Campus Drop Point",
  collected: "Collected",
  completed: "Completed",
  cancelled: "Cancelled",
  delayed: "Delayed",
  paused: "Paused",
  underfilled: "Underfilled",
  failed: "Failed",
};

export function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}