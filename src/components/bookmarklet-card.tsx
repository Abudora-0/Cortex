"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, RefreshCw, Check, Copy } from "lucide-react";
import { ensureSyncToken, regenerateSyncToken } from "@/lib/actions";
import { Button } from "@/components/ui/button";

/**
 * A small loader. It pulls the scraping engine from this app, so an installed
 * bookmarklet picks up fixes without being added again.
 */
function buildBookmarklet(appUrl: string, token: string): string {
  const app = JSON.stringify(appUrl);
  const code = `(()=>{if(location.hostname!=="lms.uet.edu.pk"){location.href="https://lms.uet.edu.pk/web/login";return}const s=document.createElement("script");s.src=${app}+"/lms-engine.js?t="+Date.now();s.onload=()=>CortexEngine.bookmarklet(${app},${JSON.stringify(token)});s.onerror=()=>alert("Cortex: could not load the sync script.");document.body.appendChild(s)})()`;
  return "javascript:" + encodeURIComponent(code);
}

export function BookmarkletCard() {
  const [token, setToken] = useState<string | null>(null);
  const [appUrl, setAppUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);

  const copyBookmarklet = async () => {
    if (!token || !appUrl) return;
    try {
      await navigator.clipboard.writeText(buildBookmarklet(appUrl, token));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked - user can still drag the button */
    }
  };

  useEffect(() => {
    ensureSyncToken()
      .then((t) => {
        setAppUrl(window.location.origin);
        setToken(t);
      })
      .catch(() => setToken(null));
  }, []);

  // React 19 blocks javascript: URLs passed via href, so set it directly on the
  // DOM node (that's what makes the anchor draggable to the bookmarks bar).
  useEffect(() => {
    if (linkRef.current && token && appUrl) {
      linkRef.current.setAttribute("href", buildBookmarklet(appUrl, token));
    }
  }, [token, appUrl]);

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink-soft">
        No install needed, and Cortex never sees your password. Drag this button to your
        bookmarks bar:
      </p>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-canvas/60 p-3">
        {token ? (
          <a
            ref={linkRef}
            onClick={(e) => e.preventDefault()}
            draggable
            className="inline-flex cursor-grab items-center gap-2 rounded-lg border border-garnet-700/60 bg-garnet-600 px-4 py-2 text-sm font-semibold text-white shadow-lift active:cursor-grabbing"
            title="Drag me to your bookmarks bar"
          >
            <Bookmark size={15} /> Cortex Sync
          </a>
        ) : (
          <span className="text-xs text-ink-faint">Preparing your bookmarklet…</span>
        )}
        <span className="text-xs text-ink-faint">← drag to your bookmarks bar</span>
        {token ? (
          <button
            onClick={copyBookmarklet}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-paper px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink hover:bg-canvas"
          >
            {copied ? <Check size={13} className="text-pass" /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy link"}
          </button>
        ) : null}
      </div>

      <ol className="ml-4 list-decimal space-y-1 text-xs leading-relaxed text-ink-soft">
        <li>
          Open <span className="font-mono">lms.uet.edu.pk</span> and log in (tick the captcha
          as usual).
        </li>
        <li>
          Click the <b>Cortex Sync</b> bookmark. A box at the bottom shows the progress.
        </li>
      </ol>

      <p className="text-[11px] leading-relaxed text-ink-faint">
        On a phone: tap <b>Copy link</b>, make any bookmark, name it Cortex Sync and paste the
        link as its address. Then, on the LMS page, type Cortex Sync in the address bar and tap
        the bookmark. Added it before this update? Add it again to get your timetable too.
      </p>

      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              setToken(await regenerateSyncToken());
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Check size={13} /> : <RefreshCw size={13} />} Reset token
        </Button>
        <span className="text-[11px] text-ink-faint">
          Resetting makes old copies of the bookmarklet stop working.
        </span>
      </div>
    </div>
  );
}
