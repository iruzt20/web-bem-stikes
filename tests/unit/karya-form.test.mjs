import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { MAX_IMAGE_BYTES } from "../../lib/karya/berkas.ts";
import { badanKarya, buangSampul, panjang, periksaKarya } from "../../lib/karya/form.ts";
import { BYTE_MAKS, perkecil, ukuranBaru } from "../../lib/karya/perkecil.ts";

const ISI = { categoryId: "k", judul: "J", deskripsi: "D", kontributor: "K", isiPuisi: "P" };

test("the form asks for what the chosen kind of work needs", () => {
  assert.deepEqual(periksaKarya(ISI, "puisi", false), {});
  assert.deepEqual(periksaKarya({ ...ISI, isiPuisi: "" }, "gambar", true), {});
  assert.deepEqual(Object.keys(periksaKarya(ISI, "gambar", false)), ["file"]);
  assert.deepEqual(Object.keys(periksaKarya({ ...ISI, isiPuisi: " " }, "puisi", true)), ["isiPuisi"]);
  assert.deepEqual(Object.keys(periksaKarya({ ...ISI, judul: "a".repeat(151) }, null, false)), ["categoryId", "judul"]);
});

test("lengths are counted as the server counts them", () => {
  assert.equal(panjang("  a\r\nb 😀 "), 5);
});

test("the body carries only what applies to the work", () => {
  const picture = badanKarya(ISI, "gambar", null, false);
  assert.equal(picture.get("isiPuisi"), null);
  assert.equal(picture.get("file"), null);
  assert.equal(picture.get("hapusGambar"), null);
  const poem = badanKarya(ISI, "puisi", null, true);
  assert.equal(poem.get("isiPuisi"), "P");
  assert.equal(poem.get("hapusGambar"), "true");
  const replaced = badanKarya(ISI, "puisi", new File(["x"], "a.png"), true);
  assert.equal(replaced.get("hapusGambar"), null);
  assert.ok(replaced.get("file"));
});

test("a ticked cover removal counts only while the work is a poem", () => {
  assert.equal(buangSampul("puisi", true), true);
  assert.equal(buangSampul("gambar", true), false);
  assert.equal(buangSampul(null, true), false);
  // Ticked on a poem, then switched to an illustration: the image is kept.
  assert.equal(badanKarya(ISI, "gambar", null, true).get("hapusGambar"), null);
});

test("the browser uses the size limit of the server", () => {
  assert.equal(BYTE_MAKS, MAX_IMAGE_BYTES);
});

test("the longest side becomes at most 1600px, at the same ratio", () => {
  assert.deepEqual(ukuranBaru(4000, 3000), { lebar: 1600, tinggi: 1200 });
  assert.deepEqual(ukuranBaru(3000, 4000), { lebar: 1200, tinggi: 1600 });
  assert.deepEqual(ukuranBaru(800, 600), { lebar: 800, tinggi: 600 });
  assert.deepEqual(ukuranBaru(20000, 5), { lebar: 1600, tinggi: 1 });
});

// The canvas itself is proven in a browser; here, which file is sent.
test("a file that fails to shrink, or is no image, is sent as it is", async (t) => {
  const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "a.jpg");
  const text = new File(["hello"], "a.png");
  t.after(() => delete globalThis.createImageBitmap);
  globalThis.createImageBitmap = async () => {
    throw new Error("cannot decode");
  };
  assert.equal(await perkecil(jpeg), jpeg);
  assert.equal(await perkecil(text), text);
  globalThis.createImageBitmap = async () => ({ width: 1200, height: 900, close() {} });
  assert.equal(await perkecil(jpeg), jpeg);
});

// sharp stands in for the canvas, which also writes full colour.
test("an indexed PNG that grows when shrunk is sent as it is", async (t) => {
  const side = 2000;
  const pixels = Buffer.alloc(side * side * 3);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) pixels.fill((x >> 2) % 2 === (y >> 2) % 2 ? 0 : 255, (y * side + x) * 3, (y * side + x) * 3 + 3);
  }
  const raw = { raw: { width: side, height: side, channels: 3 } };
  const indexed = await sharp(pixels, raw).png({ palette: true, colours: 2 }).toBuffer();
  assert.equal(indexed[25], 3, "an indexed PNG");
  const shrunk = await sharp(indexed).resize(1600, 1600).png({ palette: false }).toBuffer();
  assert.ok(shrunk.length > indexed.length, `${shrunk.length} > ${indexed.length}`);

  t.after(() => {
    delete globalThis.createImageBitmap;
    delete globalThis.document;
  });
  let drawn = 0;
  globalThis.createImageBitmap = async () => ({ width: side, height: side, close() {} });
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ drawImage: () => drawn++ }),
      toBlob: (done, type) => done(new Blob([shrunk], { type })),
    }),
  };
  const file = new File([indexed], "a.png", { type: "image/png" });
  assert.equal(await perkecil(file), file);
  assert.equal(drawn, 1, "it was shrunk, then dropped");
});
