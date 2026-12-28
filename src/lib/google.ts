import { auth } from "@googleapis/drive";
import { prisma } from "@/lib/db";
import type { Account } from "@/generated/prisma/client";

/** An OAuth client for a linked Google account that saves refreshed tokens. */
export function googleClient(account: Account) {
  const client = new auth.OAuth2(process.env.AUTH_GOOGLE_ID, process.env.AUTH_GOOGLE_SECRET);
  client.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token,
    expiry_date: account.expires_at ? account.expires_at * 1000 : undefined,
  });
  // Persist refreshed access tokens so we don't re-refresh on every request.
  client.on("tokens", async (tokens) => {
    try {
      await prisma.account.update({
        where: { id: account.id },
        data: {
          access_token: tokens.access_token ?? account.access_token,
          expires_at: tokens.expiry_date ? Math.floor(tokens.expiry_date / 1000) : account.expires_at,
        },
      });
    } catch {
      /* non-fatal */
    }
  });
  return client;
}
