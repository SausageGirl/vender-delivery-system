"use client";

import { STATUS_META } from "@/lib/constants";
import type { DeliveryStatus } from "@/lib/types";

const BADGE_CLASSES: Record<
  DeliveryStatus,
  { container: string; dot: string }
> = {
  completed: {
    container:
      "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100",
    dot: "bg-emerald-500",
  },
  in_progress: {
    container:
      "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100",
    dot: "bg-amber-500",
  },
  waiting: {
    container: "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100",
    dot: "bg-rose-500",
  },
};

interface StatusBadgeProps {
  status: DeliveryStatus;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  onClick?: () => void;
  title?: string;
}

export function StatusBadge({
  status,
  size = "md",
  interactive = false,
  onClick,
  title,
}: StatusBadgeProps) {
  const style = BADGE_CLASSES[status];
  const label = STATUS_META[status].label;

  const sizeClass =
    size === "sm"
      ? "px-2 py-0.5 text-xs gap-1.5"
      : size === "lg"
        ? "px-3.5 py-1.5 text-sm gap-2"
        : "px-2.5 py-1 text-xs gap-1.5";

  const dotClass = size === "lg" ? "h-2.5 w-2.5" : "h-2 w-2";

  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title ?? "คลิกเพื่อสลับสถานะ"}
        className={`inline-flex items-center rounded-full border font-semibold transition-colors cursor-pointer select-none ${sizeClass} ${style.container}`}
      >
        <span className={`rounded-full ${dotClass} ${style.dot}`} />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <span
      title={title}
      className={`inline-flex items-center rounded-full border font-semibold select-none ${sizeClass} ${style.container.replace(/hover:[^\s]+/g, "")}`}
    >
      <span className={`rounded-full ${dotClass} ${style.dot}`} />
      <span>{label}</span>
    </span>
  );
}
