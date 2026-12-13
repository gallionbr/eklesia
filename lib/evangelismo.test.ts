import { test } from "node:test";
import assert from "node:assert/strict";
import { planoTrios, normalizarZap, linkConvite, SETORES, fatia } from "./evangelismo.ts";

test("trios mistos: 2M+1H ou 2H+1M, sem estourar ninguém", () => {
  for (let H = 0; H <= 15; H++) for (let M = 0; M <= 15; M++) {
    const { n, a, b } = planoTrios(H, M);
    assert.equal(a + b, n);
    assert.ok(a >= 0 && b >= 0);
    assert.ok(2 * a + b <= M, `mulheres ${H}/${M}`);
    assert.ok(a + 2 * b <= H, `homens ${H}/${M}`);
    assert.equal(n, Math.min(Math.floor((H + M) / 3), H, M));
  }
  assert.deepEqual(planoTrios(8, 12), { n: 6, a: 4, b: 2 });
});

test("WhatsApp: só celular ou fixo com DDD, com ou sem 55", () => {
  assert.equal(normalizarZap("(98) 98117-8806"), "98981178806");
  assert.equal(normalizarZap("+55 98 98117-8806"), "98981178806");
  assert.equal(normalizarZap("98 3222-1111"), "9832221111");
  assert.equal(normalizarZap("98117-8806"), "");
  assert.equal(linkConvite("", "oi"), "");
  assert.ok(linkConvite("98981178806", "Olá, Maria!").startsWith("https://wa.me/5598981178806?text=Ol%C3%A1"));
});

test("seis setores cobrem a volta inteira", () => {
  assert.equal(SETORES.length, 6);
  const graus = SETORES.reduce((t, s) => t + ((s.a[1] - s.a[0] + 360) % 360), 0);
  assert.equal(graus, 360);
  assert.match(fatia(SETORES[0]), /^M461 461 L/);
});
