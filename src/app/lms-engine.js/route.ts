import fs from "fs";
import path from "path";

// The bookmarklet loads the scraping engine from here, so it never goes stale.
// Read once at build time: the extension folder holds the only copy.
export const dynamic = "force-static";

export function GET() {
  const source = fs.readFileSync(path.join(process.cwd(), "extension", "engine.js"), "utf8");
  return new Response(source, {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
}
