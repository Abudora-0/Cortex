import { drive as driveApi } from "@googleapis/drive";
import { prisma } from "@/lib/db";
import { googleClient } from "@/lib/google";

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string | null;
  modifiedTime: string | null;
  size: string | null;
  isFolder: boolean;
}

// The account that actually carries the Drive grant. Drive is now an optional
// incremental connection (provider "google-drive"), but older logins stored the
// scope on the base "google" account - matching by scope handles both.
function driveAccount(userId: string) {
  return prisma.account.findFirst({
    where: { userId, scope: { contains: DRIVE_SCOPE } },
  });
}

export async function getDriveStatus(userId: string) {
  const account = await driveAccount(userId);
  const hasScope = !!account;
  return { account, connected: hasScope, hasScope };
}

async function getDriveClient(userId: string) {
  const account = await driveAccount(userId);
  if (!account) return null;

  return driveApi({ version: "v3", auth: googleClient(account) });
}

export async function listFolder(
  userId: string,
  folderId: string
): Promise<{ items: DriveItem[]; folderName: string | null } | { error: string }> {
  const drive = await getDriveClient(userId);
  if (!drive) return { error: "not_connected" };

  try {
    const [list, meta] = await Promise.all([
      drive.files.list({
        q: `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`,
        fields: "files(id, name, mimeType, webViewLink, modifiedTime, size)",
        orderBy: "folder,name",
        pageSize: 200,
      }),
      drive.files
        .get({ fileId: folderId, fields: "name" })
        .catch(() => null),
    ]);
    const items: DriveItem[] = (list.data.files ?? []).map((f) => ({
      id: f.id!,
      name: f.name ?? "Untitled",
      mimeType: f.mimeType ?? "",
      webViewLink: f.webViewLink ?? null,
      modifiedTime: f.modifiedTime ?? null,
      size: f.size ?? null,
      isFolder: f.mimeType === "application/vnd.google-apps.folder",
    }));
    return { items, folderName: meta?.data.name ?? null };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Drive request failed";
    return { error: msg };
  }
}
