// Just enough PDF reading for the department timetable: where each piece of text
// sits and which boxes are filled and outlined (the class cells). Runs in the
// browser and in Node.

export interface PdfText {
  x: number;
  y: number;
  text: string;
}

export interface PdfBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PdfPage {
  texts: PdfText[];
  boxes: PdfBox[];
}

type Matrix = [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

// "latin1" is windows-1252: one character per byte, and the same encoding
// the timetable's fonts use.
const latin1 = new TextDecoder("latin1");

function ascii85(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const out: number[] = [];
  let value = 0;
  let count = 0;
  const flush = (length: number) => {
    for (let i = 0; i < length; i++) out.push((value >>> (24 - 8 * i)) & 0xff);
    value = 0;
    count = 0;
  };
  for (const byte of bytes) {
    if (byte === 0x7e) break; // "~>" ends the data
    if (byte === 0x7a && count === 0) out.push(0, 0, 0, 0);
    if (byte < 0x21 || byte > 0x75) continue;
    value = value * 85 + byte - 33;
    if (++count === 5) flush(4);
  }
  if (count > 1) {
    const length = count - 1;
    for (let i = count; i < 5; i++) value = value * 85 + 84;
    flush(length);
  }
  return new Uint8Array(out);
}

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

interface PdfObject {
  dict: string;
  stream?: Uint8Array<ArrayBuffer>;
}

async function readObjects(bytes: Uint8Array): Promise<Map<number, PdfObject>> {
  const source = latin1.decode(bytes);
  const objects = new Map<number, PdfObject>();
  const header = /(\d+)\s+\d+\s+obj\b/g;

  for (let match; (match = header.exec(source)); ) {
    const from = header.lastIndex;
    const end = source.indexOf("endobj", from);
    const streamAt = source.indexOf("stream", from);
    if (streamAt === -1 || (end !== -1 && end < streamAt)) {
      objects.set(Number(match[1]), { dict: source.slice(from, end) });
      continue;
    }
    const dict = source.slice(from, streamAt);
    const start = streamAt + (source[streamAt + 6] === "\r" ? 8 : 7);
    const declared = dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);
    let stop = declared ? start + Number(declared[1]) : source.indexOf("endstream", start);
    while (!declared && /[\r\n]/.test(source[stop - 1])) stop--;
    objects.set(Number(match[1]), { dict, stream: new Uint8Array(bytes.subarray(start, stop)) });
    // Skip the binary data so nothing inside it looks like an object.
    header.lastIndex = stop;
  }
  return objects;
}

// Images use filters this reader has no use for, so only text ones are handled.
async function decode({ dict, stream }: PdfObject): Promise<string> {
  let data = stream ?? new Uint8Array();
  const filters = dict.match(/\/Filter\s*(\[[^\]]*\]|\/\w+)/)?.[1].match(/\w+/g) ?? [];
  for (const filter of filters) {
    if (filter === "ASCII85Decode") data = ascii85(data);
    else if (filter === "FlateDecode") data = await inflate(data);
    else throw new Error(`Unsupported PDF filter: ${filter}`);
  }
  return latin1.decode(data);
}

// Objects packed into an object stream (how some tools re-save a PDF).
async function unpack(objects: Map<number, PdfObject>) {
  for (const object of [...objects.values()]) {
    if (!/\/Type\s*\/ObjStm/.test(object.dict)) continue;
    const body = await decode(object);
    const first = Number(object.dict.match(/\/First\s+(\d+)/)?.[1]);
    const numbers = body.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < numbers.length; i += 2) {
      const next = numbers[i + 3];
      const dict = body.slice(first + numbers[i + 1], next == null ? undefined : first + next);
      objects.set(numbers[i], { dict });
    }
  }
}

const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

const apply = (m: Matrix, x: number, y: number) => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

const TOKEN =
  /\((?:\\[\s\S]|\((?:\\[\s\S]|[^\\()])*\)|[^\\()])*\)|<<|>>|<[0-9A-Fa-f\s]*>|\[|\]|\/[^\s()<>[\]/%]*|[^\s()<>[\]/%]+/g;

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" };

const unescape = (literal: string) =>
  literal
    .slice(1, -1)
    .replace(/\\([0-7]{1,3}|[\s\S])/g, (_, c: string) =>
      /^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : (ESCAPES[c] ?? c),
    );

export function readContent(content: string): PdfPage {
  const texts: PdfText[] = [];
  const boxes: PdfBox[] = [];
  const saved: Matrix[] = [];
  let ctm = IDENTITY;
  let line = IDENTITY;
  let leading = 0;
  let block: PdfText[] = [];
  let pending: PdfBox[] = [];
  let numbers: number[] = [];
  let strings: string[] = [];

  const move = (x: number, y: number) => {
    line = multiply([1, 0, 0, 1, x, y], line);
  };

  for (const [token] of content.matchAll(TOKEN)) {
    if (token[0] === "(") {
      strings.push(unescape(token));
      continue;
    }
    if (/^[-+.\d]/.test(token)) {
      numbers.push(Number(token));
      continue;
    }
    if (token[0] === "/" || token[0] === "[" || token === "]") continue;

    const [a, b, c, d, e, f] = numbers;
    if (token === "q") saved.push(ctm);
    else if (token === "Q") ctm = saved.pop() ?? IDENTITY;
    else if (token === "cm") ctm = multiply([a, b, c, d, e, f], ctm);
    else if (token === "BT") {
      line = IDENTITY;
      block = [];
    } else if (token === "Tm") line = [a, b, c, d, e, f];
    else if (token === "Td") move(a, b);
    else if (token === "TD") {
      leading = -b;
      move(a, b);
    } else if (token === "TL") leading = a;
    else if (token === "T*") move(0, -leading);
    else if (token === "Tj" || token === "TJ") {
      const [x, y] = apply(ctm, line[4], line[5]);
      block.push({ x, y, text: strings.join("") });
    } else if (token === "ET" && block.length) {
      // An edited cell can draw the end of a label before its start.
      block.sort((left, right) => left.x - right.x);
      texts.push({ x: block[0].x, y: block[0].y, text: block.map((t) => t.text).join("") });
      block = [];
    } else if (token === "re") {
      const [x1, y1] = apply(ctm, a, b);
      const [x2, y2] = apply(ctm, a + c, b + d);
      pending.push({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) });
    } else if (/^(B\*?|b\*?)$/.test(token)) {
      boxes.push(...pending);
      pending = [];
    } else if (/^(f\*?|S|s|n|W\*?)$/.test(token)) pending = [];

    numbers = [];
    strings = [];
  }
  return { texts, boxes };
}

export async function readPdf(bytes: Uint8Array): Promise<PdfPage[]> {
  if (latin1.decode(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("That file is not a PDF.");
  const objects = await readObjects(bytes);
  await unpack(objects);

  const pages: PdfPage[] = [];
  for (const { dict } of objects.values()) {
    if (!/\/Type\s*\/Page(?![a-zA-Z])/.test(dict)) continue;
    const contents = dict.match(/\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/)?.[1] ?? "";
    let content = "";
    for (const [, id] of contents.matchAll(/(\d+)\s+\d+\s+R/g)) {
      const object = objects.get(Number(id));
      if (object) content += `${await decode(object)}\n`;
    }
    pages.push(readContent(content));
  }
  return pages;
}
