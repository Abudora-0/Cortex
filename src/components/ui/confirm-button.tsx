"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** A delete button that submits its form only on the second press. */
export function ConfirmButton({
  label,
  size = 14,
  className,
}: {
  label: string;
  size?: number;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);

  return (
    <button
      type="submit"
      aria-label={armed ? `Confirm: ${label}` : label}
      onClick={(e) => {
        if (armed) return;
        e.preventDefault();
        setArmed(true);
      }}
      onBlur={() => setArmed(false)}
      onMouseLeave={() => setArmed(false)}
      className={cn(
        "rounded-md p-1.5 text-ink-faint transition-colors hover:bg-fail-soft hover:text-fail",
        className,
        armed && "visible bg-fail-soft px-2 text-xs font-semibold text-fail"
      )}
    >
      {armed ? "Delete?" : <Trash2 size={size} />}
    </button>
  );
}
