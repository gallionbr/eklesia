import { test } from "node:test";
import assert from "node:assert/strict";
import { blocos, trechos, idYoutube, patamar, pontos, estadoEtapa } from "./caminhada.ts";

test("texto da aula em blocos", () => {
  const b = blocos("# Título\nLinha um\nlinha dois\n\n- a\n- b\n> Jo 3:16\n## Sub");
  assert.deepEqual(b.map((x) => x.t), ["h1", "p", "lista", "cit", "h2"]);
  assert.equal((b[1] as { x: string }).x, "Linha um linha dois");
  assert.deepEqual((b[2] as { itens: string[] }).itens, ["a", "b"]);
});

test("negrito, itálico e link (só http/https)", () => {
  assert.deepEqual(trechos("Deus **ama** *você* [ver](https://x.com)").map((t) => t.t), ["txt", "b", "txt", "i", "txt", "a"]);
  assert.equal(trechos("[x](javascript:alert(1))").length, 1);
});

test("YouTube e pontos", () => {
  assert.equal(idYoutube("https://youtu.be/Q58M_25tx4M"), "Q58M_25tx4M");
  assert.equal(idYoutube("https://www.youtube.com/watch?v=Q58M_25tx4M&t=3"), "Q58M_25tx4M");
  assert.equal(idYoutube("https://site.com"), null);
  assert.equal(pontos(3, 1, true), 150);
  assert.equal(patamar(150).nome, "Broto");
  assert.equal(estadoEtapa(null).rotulo, "Bloqueada");
});
