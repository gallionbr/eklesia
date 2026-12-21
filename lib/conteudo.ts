// Conteúdo da Início e do Assistir que o Painel controla: tipos de vídeo, destaque e seções.
import type { Config } from "./types";
import { nomeCurto } from "./igreja.ts";

export interface TipoVideo { id: string; rotulo: string; palavras: string[]; transmissoes?: boolean }
export interface SecaoInicio { id: IdSecao; titulo: string; visivel: boolean }
export interface InicioCfg { destaque: { videos: number; excluir: string[]; rotulo: string }; secoes: SecaoInicio[] }

export const SECOES = {
  escala: "Minha próxima escala",
  agenda: "Esta semana",
  aniversariantes: "Aniversariantes",
  passos: "Seu próximo passo",
  quiz: "Quiz do dia",
  mensagens: "Mensagens",
  novidades: "Novidades",
  projetos: "Projetos da {igreja}",
  visite: "Visite-nos",
} as const;
export type IdSecao = keyof typeof SECOES;
export const DESCRICAO_SECAO: Record<IdSecao, string> = {
  escala: "Aviso da próxima escala de quem serve (só aparece para quem está escalado)",
  agenda: "Próximos eventos da Agenda",
  aniversariantes: "Aniversariantes da semana (só para quem entrou)",
  passos: "Cartões de próximos passos",
  quiz: "Seu placar e as 10 perguntas bíblicas do dia",
  mensagens: "Últimos vídeos do YouTube",
  novidades: "Publicações da liderança",
  projetos: "Cartões dos projetos",
  visite: "Horários, endereço e como chegar",
};

export const TIPOS_PADRAO: TipoVideo[] = [
  { id: "missoes", rotulo: "Missões", palavras: ["missao", "missoes", "missionari"] },
  { id: "culto", rotulo: "Cultos", palavras: ["ao vivo", "culto", "live"], transmissoes: true },
  { id: "louvor", rotulo: "Louvor", palavras: ["louvor", "musica", "clipe", "worship", "cover", "cantata", "ministerio de louvor"] },
  { id: "mensagem", rotulo: "Mensagens", palavras: ["-", "prega", "ministra", "palavra", "mensagem", "estudo", "serie", "congresso", "conferencia", "devocional"] },
];

export const semAcento = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function tiposVideo(c?: Partial<Config> | null): TipoVideo[] {
  const t = c?.video_tipos;
  return Array.isArray(t) && t.length ? t.filter((x) => x && x.id && x.rotulo) : TIPOS_PADRAO;
}

/** Primeiro tipo cuja palavra aparece no título; "transmissoes" também pega retransmissões sem título de mensagem. */
export function classificar(titulo: string, descricao: string, tipos: TipoVideo[]): string {
  const t = semAcento(titulo), d = semAcento(descricao);
  for (const tp of tipos) {
    // "-" sozinho = título no formato "Tema - Pregador".
    if ((tp.palavras || []).some((p) => p.trim() && t.includes(p.trim() === "-" ? " - " : semAcento(p.trim())))) return tp.id;
    if (tp.transmissoes && /restream/.test(d) && !/ - /.test(titulo)) return tp.id;
  }
  return "outro";
}

export function inicioCfg(c?: Partial<Config> | null): InicioCfg {
  const i = (c?.inicio || {}) as Partial<InicioCfg>;
  const salvas = (Array.isArray(i.secoes) ? i.secoes : []).filter((s) => s && s.id in SECOES);
  // Seções novas (de versões futuras do app) entram no fim, visíveis.
  const faltam = (Object.keys(SECOES) as IdSecao[]).filter((id) => !salvas.some((s) => s.id === id))
    .map((id) => ({ id, titulo: SECOES[id], visivel: true }));
  return {
    destaque: {
      videos: Math.max(0, Math.min(12, Number(i.destaque?.videos ?? 12))),
      excluir: Array.isArray(i.destaque?.excluir) ? i.destaque!.excluir : [],
      rotulo: i.destaque?.rotulo || "Mensagem",
    },
    secoes: [...salvas, ...faltam],
  };
}

export function tituloSecao(s: SecaoInicio, c?: Partial<Config> | null) {
  return (s.titulo?.trim() || SECOES[s.id]).replace(/\{igreja\}/g, nomeCurto(c));
}

/** Aceita @handle, link do canal (/@x, /channel/UC…, /c/x, /user/x, /x) ou o ID do canal. */
export function canalYoutube(v?: string | null): { handle?: string; id?: string } | null {
  const s = (v || "").trim();
  if (!s) return null;
  const id = s.match(/(UC[\w-]{22})/)?.[1];
  if (id) return { id };
  if (s.startsWith("@")) return { handle: s.slice(1) };
  try {
    const u = new URL(s.startsWith("http") ? s : `https://${s}`);
    const partes = u.pathname.split("/").filter(Boolean);
    if (!partes.length) return null;
    const p = partes[0].startsWith("@") ? partes[0].slice(1) : ["c", "user"].includes(partes[0]) ? partes[1] : partes[0];
    return p ? { handle: p } : null;
  } catch { return { handle: s.replace(/^@/, "") }; }
}
