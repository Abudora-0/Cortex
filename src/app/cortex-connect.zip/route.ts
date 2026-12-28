import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { crc32 } from "node:zlib";

// The extension folder as a download, packed once at build time.
export const dynamic = "force-static";

// An uncompressed zip is enough for a few small scripts.
function zip(files: { name: string; data: Buffer }[]) {
  const locals: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const { name, data } of files) {
    const title = Buffer.from(name);
    // version 2.0, no flags, stored, 1 Jan 2026, then CRC and sizes
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(((2026 - 1980) << 9) | (1 << 5) | 1, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(title.length, 22);

    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), common, title, data]);
    const entry = Buffer.alloc(14);
    entry.writeUInt32LE(offset, 10);
    directory.push(
      Buffer.concat([Buffer.from("PK\x01\x02\x14\x00", "latin1"), common, entry, title])
    );
    locals.push(local);
    offset += local.length;
  }

  const size = directory.reduce((sum, entry) => sum + entry.length, 0);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...directory, end]);
}

export function GET() {
  const folder = path.join(process.cwd(), "extension");
  const files = readdirSync(folder).map((file) => ({
    name: `cortex-connect/${file}`,
    data: readFileSync(path.join(folder, file)),
  }));
  return new Response(new Uint8Array(zip(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="cortex-connect.zip"',
    },
  });
}
