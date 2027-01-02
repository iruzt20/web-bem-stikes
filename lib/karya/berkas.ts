// Checks an uploaded image by its content and rebuilds it from an allowlist of
// parts, so that photo metadata (EXIF, GPS, XMP, comments) and anything after
// the end of the image are not stored. The compressed pixels are copied as they
// are; nothing is decoded or re-encoded.
import { crc32 } from "node:zlib";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type Gambar = {
  ext: "png" | "jpg";
  contentType: "image/png" | "image/jpeg";
  bytes: Uint8Array<ArrayBuffer>;
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const startsWith = (bytes: Uint8Array, prefix: readonly number[]) =>
  prefix.every((value, i) => bytes[i] === value);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

function join(parts: (Uint8Array | number[])[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

// The orientation tag of an EXIF block (2 to 8), or null when it is absent,
// normal, or unreadable.
function readOrientation(tiff: Uint8Array): number | null {
  const little = startsWith(tiff, ascii("II"));
  if (tiff.length < 8 || (!little && !startsWith(tiff, ascii("MM")))) return null;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  if (view.getUint16(2, little) !== 42) return null;
  const directory = view.getUint32(4, little);
  if (directory + 2 > tiff.length) return null;
  const count = view.getUint16(directory, little);
  for (let i = 0; i < count; i += 1) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (view.getUint16(entry, little) === 0x0112 && view.getUint16(entry + 2, little) === 3) {
      const value = view.getUint16(entry + 8, little);
      return value >= 2 && value <= 8 ? value : null;
    }
  }
  return null;
}

// An EXIF segment holding the orientation tag and nothing else.
const orientationSegment = (value: number) => [
  0xff, 0xe1, 0x00, 0x22, ...ascii("Exif"), 0, 0,
  ...ascii("MM"), 0, 42, 0, 0, 0, 8,
  0, 1,
  0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0,
  0, 0, 0, 0,
];

function cleanJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const parts: (Uint8Array | number[])[] = [bytes.subarray(0, 2)];
  let orientationAt = 1; // after SOI, or after the JFIF header
  let orientation: number | null = null;
  let hasFrame = false;
  let hasScan = false;
  let i = 2;

  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    while (bytes[i] === 0xff) i += 1; // fill bytes
    const marker = bytes[i];
    i += 1;

    if (marker === 0xd9) {
      if (!hasScan) return null;
      parts.push([0xff, 0xd9]);
      if (orientation !== null) parts.splice(orientationAt, 0, orientationSegment(orientation));
      return join(parts);
    }
    // Missing, or a marker without a length that cannot stand here.
    if (marker === undefined || marker <= 0x01 || (marker >= 0xd0 && marker <= 0xd8)) return null;

    if (i + 2 > bytes.length) return null;
    const length = (bytes[i] << 8) | bytes[i + 1];
    if (length < 2 || i + length > bytes.length) return null;
    const segment = bytes.subarray(i - 2, i + length);
    const data = bytes.subarray(i + 2, i + length);
    i += length;

    // SOF0-SOF15 share their range with DHT (C4), JPG (C8) and DAC (CC).
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    // DHT, DAC, DQT, DNL, DRI, DHP, EXP: tables and settings of the decoder.
    const isTable = [0xc4, 0xcc, 0xdb, 0xdc, 0xdd, 0xde, 0xdf].includes(marker);

    if (isFrame || isTable) {
      hasFrame ||= isFrame;
      parts.push(segment);
    } else if (marker === 0xda) {
      if (!hasFrame) return null;
      hasScan = true;
      parts.push(segment);
      // Compressed data runs to the next marker that is not a stuffed byte or a
      // restart marker.
      let end = i;
      while (end < bytes.length) {
        const next = bytes[end + 1];
        if (bytes[end] !== 0xff) end += 1;
        else if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) end += 2;
        else break;
      }
      parts.push(bytes.subarray(i, end));
      i = end;
    } else if (marker === 0xe0 && startsWith(data, [...ascii("JFIF"), 0]) && data.length >= 14) {
      // Version and density only: the thumbnail is set to 0 x 0.
      parts.push([0xff, 0xe0, 0x00, 0x10, ...data.subarray(0, 12), 0, 0]);
      orientationAt = parts.length;
    } else if (marker === 0xe1 && startsWith(data, [...ascii("Exif"), 0, 0])) {
      orientation ??= readOrientation(data.subarray(6));
    } else if (marker === 0xe2 && startsWith(data, [...ascii("ICC_PROFILE"), 0])) {
      parts.push(segment);
    } else if (marker === 0xee && startsWith(data, ascii("Adobe")) && data.length >= 12) {
      parts.push([0xff, 0xee, 0x00, 0x0e, ...data.subarray(0, 12)]);
    }
  }
  return null; // no end of image
}

const PNG_CRITICAL = ["IHDR", "PLTE", "IDAT", "IEND"];
// Color, transparency and pixel size.
const PNG_KEPT = ["tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT", "cICP", "pHYs"];

function cleanPng(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let hasData = false;

  for (let i = 8; i + 12 <= bytes.length; ) {
    const length = view.getUint32(i);
    const end = i + 12 + length;
    if (end > bytes.length) return null;
    const type = String.fromCharCode(...bytes.subarray(i + 4, i + 8));
    if (!/^[A-Za-z]{4}$/.test(type)) return null;
    if (i === 8 && (type !== "IHDR" || length !== 13)) return null;

    // An upper-case first letter marks a chunk a decoder must understand.
    if (type[0] === type[0].toUpperCase() && !PNG_CRITICAL.includes(type)) return null;
    if (PNG_CRITICAL.includes(type) || PNG_KEPT.includes(type)) {
      if (crc32(bytes.subarray(i + 4, end - 4)) !== view.getUint32(end - 4)) return null;
      parts.push(bytes.subarray(i, end));
    }
    hasData ||= type === "IDAT";
    if (type === "IEND") return hasData && length === 0 ? join(parts) : null;
    i = end;
  }
  return null; // no IEND
}

/** Null when the content is not a well-formed PNG or JPEG. */
export function bersihkanGambar(bytes: Uint8Array): Gambar | null {
  if (startsWith(bytes, PNG_SIGNATURE)) {
    const clean = cleanPng(bytes);
    return clean && { ext: "png", contentType: "image/png", bytes: clean };
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    const clean = cleanJpeg(bytes);
    return clean && { ext: "jpg", contentType: "image/jpeg", bytes: clean };
  }
  return null;
}
