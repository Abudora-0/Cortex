"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2 } from "lucide-react";
import { ensureSyncToken } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ExtensionMessage {
  source?: string;
  type?: "ready" | "status" | "done" | "error";
  message?: string;
}

interface Status {
  tone: "busy" | "ok" | "error";
  text: string;
}

const post = (message: object) =>
  window.postMessage({ ...message, source: "cortex-page" }, window.location.origin);

/** Sign in through a small LMS window, handled by the Cortex Connect extension. */
export function LmsConnect() {
  const router = useRouter();
  const [installed, setInstalled] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent<ExtensionMessage>) => {
      if (event.source !== window || event.data?.source !== "cortex-extension") return;
      const { type, message = "" } = event.data;
      if (type === "ready") setInstalled(true);
      if (type === "status") setStatus({ tone: "busy", text: message });
      if (type === "error") setStatus({ tone: "error", text: message });
      if (type === "done") {
        setStatus({ tone: "ok", text: message });
        router.refresh();
      }
    };
    window.addEventListener("message", onMessage);
    post({ type: "ping" });
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  const connect = async () => {
    setStatus({ tone: "busy", text: "Opening the LMS…" });
    try {
      post({ type: "connect", token: await ensureSyncToken() });
    } catch {
      setStatus({ tone: "error", text: "Could not start. Reload the page and try again." });
    }
  };

  return (
    <div className="space-y-3 max-md:hidden">
      {installed ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={connect}>
            <ExternalLink size={15} /> Connect LMS
          </Button>
          <span className="text-xs text-ink-faint">
            Opens the LMS in a small window. Sign in there and it syncs by itself.
          </span>
        </div>
      ) : (
        <div className="rounded-lg border border-line bg-canvas/60 p-3">
          <p className="text-sm font-semibold text-ink">One-click sync for laptop and desktop</p>
          <ol className="ml-4 mt-1.5 list-decimal space-y-1 text-xs leading-relaxed text-ink-soft">
            <li>
              <a
                href="/cortex-connect.zip"
                download
                className="font-medium text-garnet-600 underline underline-offset-2"
              >
                Download Cortex Connect
              </a>{" "}
              and unzip it.
            </li>
            <li>
              Open <span className="font-mono">chrome://extensions</span> and turn on Developer
              mode.
            </li>
            <li>
              Click <b>Load unpacked</b>, pick the <span className="font-mono">cortex-connect</span>{" "}
              folder, then reload this page.
            </li>
          </ol>
        </div>
      )}

      {status ? (
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs",
            status.tone === "ok" && "border-pass/25 bg-pass-soft text-pass",
            status.tone === "error" && "border-warn/25 bg-warn-soft text-warn",
            status.tone === "busy" && "border-line bg-canvas/60 text-ink-soft"
          )}
        >
          {status.tone === "busy" ? <Loader2 size={13} className="shrink-0 animate-spin" /> : null}
          {status.text}
        </p>
      ) : null}
    </div>
  );
}
