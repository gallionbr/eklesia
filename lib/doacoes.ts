// Tela Doar: os tipos de doação são fixos no código (cada um tem seu caminho do dinheiro:
// split, subconta, repasse). O Painel só muda nome, frase, ordem, o que aparece e os textos.
import type { Config } from "./types";
import { nomeCurto } from "./igreja.ts";

export type Proposito = "dizimo" | "oferta" | "missoes" | "primicias" | "rede_rosa" | "rede_azul" | "rede_santa" | "rede_familia";
/** split = vai para conta própria; só aparece se a conta (subconta ou chave Pix) estiver cadastrada. */
export const PROPOSITOS: { id: Proposito; nome: string; sub: string; split?: true }[] = [
  { id: "dizimo", nome: "Dízimo", sub: "A décima parte, entregue com gratidão" },
  { id: "oferta", nome: "Oferta", sub: "Para a obra e os projetos da {igreja}" },
  { id: "missoes", nome: "Missões", sub: "Evangelismo e ajuda social na Vila Apaco e no interior do Maranhão", split: true },
  { id: "primicias", nome: "Primícias", sub: "As primeiras porções, consagradas ao Senhor", split: true },
  { id: "rede_rosa", nome: "Rede Rosa", sub: "Vai direto para a conta da Rede Rosa", split: true },
  { id: "rede_azul", nome: "Rede Azul", sub: "Vai direto para a conta da Rede Azul", split: true },
  { id: "rede_santa", nome: "Rede Santa", sub: "Vai direto para a conta da Rede Santa", split: true },
  { id: "rede_familia", nome: "Rede da Família", sub: "Vai direto para a conta da Rede da Família", split: true },
];

export interface TipoDoacaoCfg { id: Proposito; nome: string; sub: string; visivel: boolean }
export interface DoacoesCfg { sub: string; versiculo: string; padrao: Proposito; exterior: boolean; tipos: TipoDoacaoCfg[] }

export const DOACOES_PADRAO: DoacoesCfg = {
  sub: "Contribua com a obra e com os projetos da {igreja}",
  versiculo: "“Cada um contribua segundo propôs no seu coração; não com tristeza, ou por necessidade; porque Deus ama ao que dá com alegria.” — 2 Coríntios 9:7",
  padrao: "oferta",
  exterior: true,
  tipos: PROPOSITOS.map((p) => ({ id: p.id, nome: p.nome, sub: p.sub, visivel: true })),
};

/** Junta o Painel com a lista fixa: ignora ids desconhecidos e completa os que faltarem (visíveis). */
export function doacoesCfg(c?: Partial<Config> | null): DoacoesCfg {
  const d = (c?.doacoes || {}) as Partial<DoacoesCfg>;
  const salvos = (Array.isArray(d.tipos) ? d.tipos : []).filter((t) => t && PROPOSITOS.some((p) => p.id === t.id));
  const vistos = new Set<string>();
  const tipos: TipoDoacaoCfg[] = [];
  for (const t of salvos) {
    if (vistos.has(t.id)) continue;
    vistos.add(t.id);
    const base = PROPOSITOS.find((p) => p.id === t.id)!;
    tipos.push({ id: t.id, nome: t.nome?.trim() || base.nome, sub: t.sub ?? base.sub, visivel: t.visivel !== false });
  }
  for (const p of PROPOSITOS) if (!vistos.has(p.id)) tipos.push({ id: p.id, nome: p.nome, sub: p.sub, visivel: true });
  return {
    sub: d.sub ?? DOACOES_PADRAO.sub,
    versiculo: d.versiculo ?? DOACOES_PADRAO.versiculo,
    padrao: PROPOSITOS.some((p) => p.id === d.padrao) ? d.padrao! : "oferta",
    exterior: d.exterior !== false,
    tipos,
  };
}

/** Tipos que aparecem agora: visíveis no Painel e, se forem de conta própria, com a conta cadastrada. */
export function tiposVisiveis(cfg: DoacoesCfg, comSplit: string[]) {
  return cfg.tipos.filter((t) => t.visivel && (!PROPOSITOS.find((p) => p.id === t.id)!.split || comSplit.includes(t.id)));
}
export const ehContaPropria = (id: string) => !!PROPOSITOS.find((p) => p.id === id)?.split;
export const comIgreja = (txt: string, c?: Partial<Config> | null) => txt.replace(/\{igreja\}/g, nomeCurto(c));
