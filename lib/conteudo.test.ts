import { test } from "node:test";
import assert from "node:assert/strict";
import { TIPOS_PADRAO, canalYoutube, classificar, inicioCfg, tituloSecao } from "./conteudo.ts";

test("classifica como antes", () => {
  const c = (t: string, d = "") => classificar(t, d, TIPOS_PADRAO);
  assert.equal(c("Noite de Missões"), "missoes");
  assert.equal(c("Culto de Domingo AO VIVO"), "culto");
  assert.equal(c("Louvor e adoração"), "louvor");
  assert.equal(c("A graça de Deus - Pr. João"), "mensagem");
  assert.equal(c("Domingo 18h", "via restream"), "culto");
  assert.equal(c("Bastidores"), "outro");
});

test("canal do YouTube em vários formatos", () => {
  assert.deepEqual(canalYoutube("http://youtube.com/eklesiainternational"), { handle: "eklesiainternational" });
  assert.deepEqual(canalYoutube("https://www.youtube.com/@igreja"), { handle: "igreja" });
  assert.deepEqual(canalYoutube("@igreja"), { handle: "igreja" });
  assert.deepEqual(canalYoutube("https://youtube.com/channel/UCabcdefghijklmnopqrstuv"), { id: "UCabcdefghijklmnopqrstuv" });
  assert.equal(canalYoutube(""), null);
});

test("seções: completa as que faltam e troca {igreja}", () => {
  const i = inicioCfg({ nome_curto: "Central", inicio: { secoes: [{ id: "visite", titulo: "Venha", visivel: false }] } });
  assert.equal(i.secoes[0].id, "visite");
  assert.equal(i.secoes.length, 9);
  assert.equal(tituloSecao(i.secoes.find((s) => s.id === "projetos")!, { nome_curto: "Central" }), "Projetos da Central");
  assert.equal(i.destaque.videos, 12);
});
