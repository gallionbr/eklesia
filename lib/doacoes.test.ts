import { test } from "node:test";
import assert from "node:assert/strict";
import { doacoesCfg, tiposVisiveis, PROPOSITOS } from "./doacoes.ts";

test("sem Painel: igual ao que era fixo", () => {
  const c = doacoesCfg(null);
  assert.deepEqual(c.tipos.map((t) => t.id), PROPOSITOS.map((p) => p.id));
  assert.equal(c.padrao, "oferta");
  assert.deepEqual(tiposVisiveis(c, []).map((t) => t.id), ["dizimo", "oferta"]);
  assert.deepEqual(tiposVisiveis(c, ["missoes"]).map((t) => t.id), ["dizimo", "oferta", "missoes"]);
});

test("Painel muda ordem, nome e visibilidade; ids estranhos são ignorados", () => {
  const c = doacoesCfg({ doacoes: { padrao: "dizimo", tipos: [
    { id: "missoes", nome: "Missões Nordeste", sub: "x", visivel: true },
    { id: "oferta", nome: "", sub: "", visivel: false },
    { id: "hackeado" as never, nome: "?", sub: "", visivel: true },
  ] } });
  assert.equal(c.tipos[0].id, "missoes");
  assert.equal(c.tipos[0].nome, "Missões Nordeste");
  assert.equal(c.tipos[1].nome, "Oferta");
  assert.equal(c.tipos.length, PROPOSITOS.length);
  assert.deepEqual(tiposVisiveis(c, ["missoes"]).map((t) => t.id), ["missoes", "dizimo"]);
  assert.equal(c.padrao, "dizimo");
});
