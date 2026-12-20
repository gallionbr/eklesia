// Caminhada: tipos, estados, pontos (XP) e leitura das aulas. Sem dependência de React para testar no Node.
export interface Etapa { id: string; ordem: number; slug: string; titulo: string; sub: string | null; descricao: string | null; icone: string; cor: string; base: boolean; ativo: boolean }
export interface Modulo { id: string; etapa_id: string; ordem: number; titulo: string; descricao: string | null }
export interface Aula { id: string; etapa_id: string; modulo_id: string | null; ordem: number; titulo: string; texto: string | null; video_url: string | null; pdf_url: string | null; minutos: number | null; ativo: boolean }
export type StatusEtapa = "liberada" | "aguardando" | "aprovada" | "refazer" | "opcional";
export interface Progresso { etapa_id: string; status: StatusEtapa; obs: string | null; decidida_em: string | null; enviada_em: string | null }
export interface Nivel { nivel: "iniciante" | "intermediario" | "avancado"; acertos: number; total: number; entrada_id: string | null; feito_em: string }
export interface Pergunta { id: string; pergunta: string; opcoes: string[] }

export const NOME_NIVEL: Record<Nivel["nivel"], string> = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };

/** Rótulo e tom de cada estado (bloqueada = sem registro). */
export function estadoEtapa(p?: Progresso | null): { rotulo: string; tom: "ok" | "andamento" | "espera" | "aviso" | "aberta" | "bloqueada" } {
  switch (p?.status) {
    case "aprovada": return { rotulo: "Concluída", tom: "ok" };
    case "liberada": return { rotulo: "Em andamento", tom: "andamento" };
    case "aguardando": return { rotulo: "Aguardando aprovação", tom: "espera" };
    case "refazer": return { rotulo: "Revisar", tom: "aviso" };
    case "opcional": return { rotulo: "Aberta (opcional)", tom: "aberta" };
    default: return { rotulo: "Bloqueada", tom: "bloqueada" };
  }
}
export const podeEstudar = (p?: Progresso | null) => !!p;

export const XP = { aula: 10, etapa: 100, teste: 20 } as const;
export function pontos(aulasFeitas: number, aprovadas: number, fezTeste: boolean, acertosQuiz = 0) {
  return aulasFeitas * XP.aula + aprovadas * XP.etapa + (fezTeste ? XP.teste : 0) + acertosQuiz * 5;
}
/** Patamares da caminhada pelos pontos. */
export const PATAMARES = [
  { min: 0, nome: "Semente" }, { min: 100, nome: "Broto" }, { min: 300, nome: "Raiz firme" },
  { min: 600, nome: "Árvore" }, { min: 1000, nome: "Árvore frutífera" },
];
export function patamar(xp: number) {
  let i = 0;
  for (let k = 0; k < PATAMARES.length; k++) if (xp >= PATAMARES[k].min) i = k;
  const prox = PATAMARES[i + 1];
  return { nome: PATAMARES[i].nome, proximo: prox?.nome || null, falta: prox ? prox.min - xp : 0, pct: prox ? Math.round(((xp - PATAMARES[i].min) / (prox.min - PATAMARES[i].min)) * 100) : 100 };
}

/** ID do vídeo do YouTube (watch, youtu.be, shorts, live, embed). */
export function idYoutube(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** Texto da aula em blocos simples: # título, ## subtítulo, - item, > citação, parágrafo. */
export type Bloco = { t: "h1" | "h2" | "p" | "cit"; x: string } | { t: "lista"; itens: string[] };
export function blocos(texto: string): Bloco[] {
  const out: Bloco[] = [];
  let par: string[] = [];
  const fecha = () => { if (par.length) { out.push({ t: "p", x: par.join(" ") }); par = []; } };
  for (const bruta of texto.replace(/\r/g, "").split("\n")) {
    const l = bruta.trim();
    if (!l) { fecha(); continue; }
    if (l.startsWith("## ")) { fecha(); out.push({ t: "h2", x: l.slice(3) }); continue; }
    if (l.startsWith("# ")) { fecha(); out.push({ t: "h1", x: l.slice(2) }); continue; }
    if (l.startsWith("> ")) { fecha(); out.push({ t: "cit", x: l.slice(2) }); continue; }
    if (/^[-•*] /.test(l)) {
      fecha();
      const ult = out[out.length - 1];
      if (ult && ult.t === "lista") ult.itens.push(l.slice(2)); else out.push({ t: "lista", itens: [l.slice(2)] });
      continue;
    }
    par.push(l);
  }
  fecha();
  return out;
}
/** Trechos de uma linha: **negrito**, *itálico* e [texto](https://link). */
export type Trecho = { t: "txt" | "b" | "i"; x: string } | { t: "a"; x: string; href: string };
export function trechos(s: string): Trecho[] {
  const out: Trecho[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > i) out.push({ t: "txt", x: s.slice(i, m.index) });
    if (m[1]) out.push({ t: "b", x: m[1] });
    else if (m[2]) out.push({ t: "i", x: m[2] });
    else out.push({ t: "a", x: m[3], href: m[4] });
    i = re.lastIndex;
  }
  if (i < s.length) out.push({ t: "txt", x: s.slice(i) });
  return out;
}

/** Aulas de um curso agrupadas por módulo: primeiro as sem módulo, depois cada módulo na ordem. */
export function agruparAulas<A extends Pick<Aula, "modulo_id" | "ordem">, M extends Pick<Modulo, "id" | "ordem">>(aulas: A[], modulos: M[]) {
  const ord = <T extends { ordem: number }>(l: T[]) => [...l].sort((x, y) => x.ordem - y.ordem);
  const ids = new Set(modulos.map((m) => m.id));
  const grupos: { modulo: M | null; aulas: A[] }[] = [];
  const soltas = ord(aulas.filter((a) => !a.modulo_id || !ids.has(a.modulo_id)));
  if (soltas.length) grupos.push({ modulo: null, aulas: soltas });
  for (const m of ord(modulos)) grupos.push({ modulo: m, aulas: ord(aulas.filter((a) => a.modulo_id === m.id)) });
  return grupos;
}

/** Ordem em que as aulas são feitas: sem módulo primeiro, depois módulo a módulo. */
export function ordenarAulas<A extends Pick<Aula, "etapa_id" | "modulo_id" | "ordem">, M extends Pick<Modulo, "id" | "etapa_id" | "ordem">>(aulas: A[], modulos: M[]) {
  const etapas = [...new Set(aulas.map((a) => a.etapa_id))];
  return etapas.flatMap((e) => agruparAulas(aulas.filter((a) => a.etapa_id === e), modulos.filter((m) => m.etapa_id === e)).flatMap((g) => g.aulas));
}
