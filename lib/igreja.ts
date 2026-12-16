// Identidade da igreja vinda do Painel (config): nome, logotipo e cores.
// Nada de nome ou cor fixos no código: é o que permite usar o app em outras igrejas.
import type { Config } from "./types";

export const PADRAO = { nome: "Igreja", logo: "/logo.svg", cor: "#c94a14", corEscuro: "#f07a3a", fundoIcone: "#faf6ec" };

export function nomeCurto(c?: Partial<Config> | null) { return c?.nome_curto?.trim() || c?.nome_igreja?.trim() || PADRAO.nome; }
export function nomeCompleto(c?: Partial<Config> | null) { return c?.nome_igreja?.trim() || c?.nome_curto?.trim() || PADRAO.nome; }
export function logoDe(c?: Partial<Config> | null) { return c?.logo_url || PADRAO.logo; }

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const paraHex = (r: number[]) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
/** Versão mais clara da cor, para o modo escuro, quando o Painel não define uma. */
export function clarear(h: string, t = 0.28) { const c = hex(h); return paraHex(c.map((v) => v + (255 - v) * t)); }
/** Texto sobre a cor: preto ou branco, o que tiver mais contraste. */
export function tintaSobre(h: string) {
  const [r, g, b] = hex(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}
const valida = (h?: string | null) => (h && /^#[0-9a-fA-F]{6}$/.test(h) ? h : null);

/** CSS das cores da igreja (claro e escuro). */
export function cssTema(c?: Partial<Config> | null) {
  const claro = valida(c?.cor_primaria) || PADRAO.cor;
  const escuro = valida(c?.cor_primaria_escuro) || (valida(c?.cor_primaria) ? clarear(claro) : PADRAO.corEscuro);
  return `:root{--primaria:${claro};--primaria-ink:${tintaSobre(claro)}}@media (prefers-color-scheme: dark){:root{--primaria:${escuro};--primaria-ink:${tintaSobre(escuro)}}}`;
}

/** Versão mais escura da cor. */
export function escurecer(h: string, t = 0.7) { const c = hex(h); return paraHex(c.map((v) => v * (1 - t))); }
/** Degradê dos cartões (passos, projetos, ministérios) a partir de uma cor. */
export function degrade(cor: string) {
  return `radial-gradient(120% 70% at 20% 0%, ${clarear(cor, 0.75)} 0%, transparent 55%), linear-gradient(180deg, ${clarear(cor, 0.3)} 0%, ${cor} 55%, ${escurecer(cor, 0.72)} 100%)`;
}
