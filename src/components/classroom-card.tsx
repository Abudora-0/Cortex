"use client";

import { useState, useTransition } from "react";
import { signIn } from "next-auth/react";
import { GraduationCap, RefreshCw } from "lucide-react";
import { syncClassroomAssignments } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function ClassroomControls({ connected }: { connected: boolean }) {
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  if (!connected) {
    return (
      <Button variant="secondary" onClick={() => signIn("google-classroom", { callbackUrl: "/assignments" })}>
        <GraduationCap size={15} /> Connect Google Classroom
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() => startTransition(async () => setStatus(await syncClassroomAssignments()))}
      >
        <RefreshCw size={15} className={cn(pending && "animate-spin")} />
        {pending ? "Syncing" : "Sync Classroom"}
      </Button>
      <button
        type="button"
        onClick={() => signIn("google-classroom", { callbackUrl: "/assignments" })}
        className="text-xs font-medium text-ink-soft underline underline-offset-2 hover:text-ink"
      >
        Reconnect
      </button>
      {status ? (
        <p role="status" className={cn("text-xs", status.ok ? "text-pass" : "text-fail")}>
          {status.text}
        </p>
      ) : null}
    </div>
  );
}
