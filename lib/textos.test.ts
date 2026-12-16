import { test } from "node:test";
import assert from "node:assert/strict";
import { navDe, itemAtivo, textoDe, NAV_PADRAO } from "./textos.ts";

test("menu: padrão e item aceso como antes", () => {
  assert.deepEqual(navDe(null), NAV_PADRAO);
  assert.equal(itemAtivo(NAV_PADRAO, "/biblia"), "/participe");
  assert.equal(itemAtivo(NAV_PADRAO, "/post/1"), "/inicio");
  assert.equal(itemAtivo(NAV_PADRAO, "/perfil"), null);
});

test("menu do Painel: página própria acende ela mesma", () => {
  const nav = navDe({ textos: { nav: [{ href: "/inicio", rotulo: "Casa" }, { href: "/biblia", rotulo: "" }, { href: "/xx", rotulo: "?" }] } });
  assert.deepEqual(nav.map((x) => x.rotulo), ["Casa", "Bíblia"]);
  assert.equal(itemAtivo(nav, "/biblia"), "/biblia");
});

test("textos com {igreja} e {nome}", () => {
  assert.equal(textoDe({ nome_curto: "Central" }, "assistir.sub"), "Cultos, pregações e louvor da Central");
  assert.equal(textoDe({ textos: { paginas: { "inicio.ola": "Paz, {nome}!" } } }, "inicio.ola", { nome: "Ana" }), "Paz, Ana!");
});

test("frase vazia some; título vazio volta ao padrão", () => {
  assert.equal(textoDe({ textos: { paginas: { "agenda.sub": "", "agenda.titulo": " " } } }, "agenda.sub"), "");
  assert.equal(textoDe({ textos: { paginas: { "agenda.titulo": " " } } }, "agenda.titulo"), "Agenda");
});
