// The image check and metadata removal. sharp (installed by Next) decodes the
// files here to prove the picture is unchanged; the app does not use it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import sharp from "sharp";
import { bersihkanGambar } from "../../lib/karya/berkas.ts";

const WIDTH = 40;
const HEIGHT = 24;
const MARK = "UJIRAHASIA";

// Noise, so that an altered scan cannot decode to the same pixels by chance.
const pixels = Buffer.from(Array.from({ length: WIDTH * HEIGHT * 4 }, (_, i) => (i * 7919 + (i >> 3)) % 256));
const image = (channels = 3) =>
  sharp(pixels.subarray(0, WIDTH * HEIGHT * channels), { raw: { width: WIDTH, height: HEIGHT, channels } });
const decode = (bytes) => sharp(bytes).raw().toBuffer();

const gps = { IFD3: { GPSMapDatum: MARK, GPSLatitudeRef: "S", GPSLatitude: "6/1 10/1 30/1" } };
const has = (bytes, text) => Buffer.from(bytes).includes(text);

const segment = (marker, data) => {
  const length = Buffer.alloc(2);
  length.writeUInt16BE(data.length + 2);
  return Buffer.concat([Buffer.from([0xff, marker]), length, Buffer.from(data)]);
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), Buffer.from(data)]);
  const edge = Buffer.alloc(8);
  edge.writeUInt32BE(body.length - 4, 0);
  edge.writeUInt32BE(crc32(body), 4);
  return Buffer.concat([edge.subarray(0, 4), body, edge.subarray(4)]);
};

async function unchanged(input, type) {
  const result = bersihkanGambar(input);
  assert.ok(result, "accepted");
  assert.equal(result.contentType, type);
  assert.deepEqual(await decode(result.bytes), await decode(input));
  return Buffer.from(result.bytes);
}

for (const [name, options] of [
  ["baseline JPG", { progressive: false }],
  ["progressive JPG", { progressive: true }],
  ["JPG with restart markers and 4:2:0", { mozjpeg: false, chromaSubsampling: "4:2:0" }],
]) {
  test(`${name}: same pixels, no metadata, nothing after the end`, async () => {
    const source = await image().jpeg(options).withExif(gps).withIccProfile("p3").toBuffer();
    const extra = Buffer.concat([
      segment(0xfe, `${MARK} comment`),
      segment(0xed, `Photoshop 3.0\0${MARK}`),
      segment(0xe1, `http://ns.adobe.com/xap/1.0/\0<x>${MARK}</x>`),
      segment(0xe2, `MPF\0${MARK}`),
      segment(0xe0, `JFXX\0${MARK}`),
    ]);
    const input = Buffer.concat([source.subarray(0, 2), extra, source.subarray(2), Buffer.from(`${MARK} trailer`)]);
    assert.ok(has(input, MARK));

    const clean = await unchanged(input, "image/jpeg");
    assert.equal(has(clean, MARK), false);
    assert.equal(clean.includes(Buffer.from([0x88, 0x25])), false, "no GPS pointer");
    const metadata = await sharp(clean).metadata();
    assert.equal(metadata.exif, undefined);
    assert.equal(metadata.xmp, undefined);
    assert.ok(metadata.icc, "the color profile stays");
    assert.equal(metadata.isProgressive, options.progressive === true);
  });
}

test("the orientation survives and is the only EXIF left", async () => {
  const source = await image().jpeg().withExif(gps).withMetadata({ orientation: 6 }).toBuffer();
  assert.equal((await sharp(source).metadata()).orientation, 6);
  const clean = await unchanged(source, "image/jpeg");
  const metadata = await sharp(clean).metadata();
  assert.equal(metadata.orientation, 6);
  assert.equal(metadata.exif.length, 32);
  assert.equal(has(clean, MARK), false);
  assert.deepEqual(await sharp(clean).rotate().raw().toBuffer(), await sharp(source).rotate().raw().toBuffer());
});

test("a CMYK JPG keeps the Adobe segment and its pixels", async () => {
  const source = await image().toColourspace("cmyk").jpeg().toBuffer();
  assert.ok(has(source, "Adobe"));
  assert.ok(has(await unchanged(source, "image/jpeg"), "Adobe"));
});

test("a JFIF thumbnail is removed", async () => {
  const source = await image().jpeg().toBuffer();
  const header = segment(0xe0, Buffer.concat([Buffer.from("JFIF\0"), Buffer.from([1, 2, 0, 0, 1, 0, 1, 1, 1]), Buffer.from("abc")]));
  const input = Buffer.concat([source.subarray(0, 2), header, source.subarray(2)]);
  const clean = await unchanged(input, "image/jpeg");
  assert.equal(has(clean, "abc"), false);
});

for (const [name, build] of [
  ["PNG with alpha", () => image(4).png()],
  ["PNG with a palette and transparency", () => image(4).png({ palette: true, colours: 16 })],
  ["16-bit PNG with a color profile", () => image().toColourspace("rgb16").withIccProfile("p3").png()],
  ["interlaced PNG", () => image().png({ progressive: true })],
]) {
  test(`${name}: same pixels, no metadata, nothing after the end`, async () => {
    const source = await build().withExif(gps).toBuffer();
    const extra = ["tEXt", "zTXt", "iTXt", "tIME", "eXIf", "prVt"].map((type) => chunk(type, `k\0${MARK}`));
    // After the IHDR chunk: 8 signature + 25 bytes.
    const input = Buffer.concat([source.subarray(0, 33), ...extra, source.subarray(33), Buffer.from(MARK)]);

    const clean = await unchanged(input, "image/png");
    assert.equal(has(clean, MARK), false);
    for (const type of ["tEXt", "eXIf", "prVt"]) assert.equal(has(clean, type), false, type);
    const before = await sharp(source).metadata();
    const after = await sharp(clean).metadata();
    assert.equal(after.exif, undefined);
    assert.equal(after.hasAlpha, before.hasAlpha);
    assert.equal(Boolean(after.icc), Boolean(before.icc));
  });
}

test("other formats and malformed files are refused", async () => {
  const jpg = await image().jpeg().toBuffer();
  const png = await image().png().toBuffer();
  const corrupt = Buffer.from(png);
  corrupt[20] ^= 1; // inside IHDR, so its CRC no longer matches
  const longSegment = Buffer.from(jpg);
  longSegment.writeUInt16BE(0xffff, 4);

  const cases = {
    empty: Buffer.alloc(0),
    exe: Buffer.from("MZ\x90\0\x03\0\0\0"),
    svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    webp: await image().webp().toBuffer(),
    gif: await image().gif().toBuffer(),
    "JPG magic only": Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    "truncated JPG": jpg.subarray(0, jpg.length - 2),
    "JPG segment past the end": longSegment,
    "PNG magic only": png.subarray(0, 8),
    "PNG without IEND": png.subarray(0, png.length - 12),
    "PNG with a wrong CRC": corrupt,
    "PNG with an unknown critical chunk": Buffer.concat([png.subarray(0, 33), chunk("ABCD", "x"), png.subarray(33)]),
    "PNG without image data": Buffer.concat([png.subarray(0, 33), chunk("IEND", "")]),
  };
  for (const [name, bytes] of Object.entries(cases)) assert.equal(bersihkanGambar(bytes), null, name);
});
