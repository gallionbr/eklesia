// Livros da Bíblia: nome em português, nome em inglês (referência) e nº de capítulos.
// Texto: Bíblia Livre (BLIVRE), atualizada da Almeida, Licença CC BY 4.0 Brasil.
// Fica no próprio app: public/biblia/blivre/<nº do livro>.json = [capítulo][versículo].

export interface Livro { nome: string; api: string; caps: number; at: boolean }

const L = (nome: string, api: string, caps: number, at = true): Livro => ({ nome, api, caps, at });

export const LIVROS: Livro[] = [
  L("Gênesis", "genesis", 50), L("Êxodo", "exodus", 40), L("Levítico", "leviticus", 27), L("Números", "numbers", 36),
  L("Deuteronômio", "deuteronomy", 34), L("Josué", "joshua", 24), L("Juízes", "judges", 21), L("Rute", "ruth", 4),
  L("1 Samuel", "1 samuel", 31), L("2 Samuel", "2 samuel", 24), L("1 Reis", "1 kings", 22), L("2 Reis", "2 kings", 25),
  L("1 Crônicas", "1 chronicles", 29), L("2 Crônicas", "2 chronicles", 36), L("Esdras", "ezra", 10), L("Neemias", "nehemiah", 13),
  L("Ester", "esther", 10), L("Jó", "job", 42), L("Salmos", "psalms", 150), L("Provérbios", "proverbs", 31),
  L("Eclesiastes", "ecclesiastes", 12), L("Cânticos", "song of solomon", 8), L("Isaías", "isaiah", 66), L("Jeremias", "jeremiah", 52),
  L("Lamentações", "lamentations", 5), L("Ezequiel", "ezekiel", 48), L("Daniel", "daniel", 12), L("Oséias", "hosea", 14),
  L("Joel", "joel", 3), L("Amós", "amos", 9), L("Obadias", "obadiah", 1), L("Jonas", "jonah", 4), L("Miquéias", "micah", 7),
  L("Naum", "nahum", 3), L("Habacuque", "habakkuk", 3), L("Sofonias", "zephaniah", 3), L("Ageu", "haggai", 2),
  L("Zacarias", "zechariah", 14), L("Malaquias", "malachi", 4),
  L("Mateus", "matthew", 28, false), L("Marcos", "mark", 16, false), L("Lucas", "luke", 24, false), L("João", "john", 21, false),
  L("Atos", "acts", 28, false), L("Romanos", "romans", 16, false), L("1 Coríntios", "1 corinthians", 16, false),
  L("2 Coríntios", "2 corinthians", 13, false), L("Gálatas", "galatians", 6, false), L("Efésios", "ephesians", 6, false),
  L("Filipenses", "philippians", 4, false), L("Colossenses", "colossians", 4, false), L("1 Tessalonicenses", "1 thessalonians", 5, false),
  L("2 Tessalonicenses", "2 thessalonians", 3, false), L("1 Timóteo", "1 timothy", 6, false), L("2 Timóteo", "2 timothy", 4, false),
  L("Tito", "titus", 3, false), L("Filemom", "philemon", 1, false), L("Hebreus", "hebrews", 13, false), L("Tiago", "james", 5, false),
  L("1 Pedro", "1 peter", 5, false), L("2 Pedro", "2 peter", 3, false), L("1 João", "1 john", 5, false), L("2 João", "2 john", 1, false),
  L("3 João", "3 john", 1, false), L("Judas", "jude", 1, false), L("Apocalipse", "revelation", 22, false),
];

export interface Versiculo { verse: number; text: string }

export const CREDITO_BIBLIA = "Bíblia Livre (BLIVRE) © Diego Santos, Mario Sérgio e Marco Teles. Licença Creative Commons Atribuição 4.0 Brasil.";
export const LINK_BIBLIA = "https://sites.google.com/site/biblialivre/";
export const LINK_LICENCA = "https://creativecommons.org/licenses/by/4.0/deed.pt_BR";

const livrosCache = new Map<number, Promise<Versiculo[][]>>();

/** Um livro inteiro (um arquivo por livro, guardado em cache pelo navegador e pelo app). */
function lerLivro(i: number): Promise<Versiculo[][]> {
  let p = livrosCache.get(i);
  if (!p) {
    p = (async () => {
      for (let t = 0; t < 2; t++) {
        const r = await fetch(`/biblia/blivre/${i}.json`).catch(() => null);
        if (r?.ok) return (await r.json()) as Versiculo[][];
      }
      throw new Error("Não foi possível carregar o capítulo agora. Verifique a internet e tente de novo.");
    })();
    p.catch(() => livrosCache.delete(i));
    livrosCache.set(i, p);
  }
  return p;
}

export async function lerCapitulo(livro: Livro, cap: number): Promise<Versiculo[]> {
  const i = LIVROS.indexOf(livro);
  if (i < 0 || cap < 1 || cap > livro.caps) throw new Error("Referência inválida.");
  const caps = await lerLivro(i);
  return caps[cap - 1] || [];
}

// ───────── Busca por referência: "João 3:16", "jo 3 16", "1co 13", "Sl 23.1", "salmo 91"
const ABREV = [
  "gn", "ex", "lv", "nm", "dt", "js", "jz", "rt", "1sm", "2sm", "1rs", "2rs", "1cr", "2cr", "ed", "ne", "et", "jo*", "sl", "pv",
  "ec", "ct", "is", "jr", "lm", "ez", "dn", "os", "jl", "am", "ob", "jn", "mq", "na", "hc", "sf", "ag", "zc", "ml",
  "mt", "mc", "lc", "jo", "at", "rm", "1co", "2co", "gl", "ef", "fp", "cl", "1ts", "2ts", "1tm", "2tm", "tt", "fm", "hb", "tg",
  "1pe", "2pe", "1jo", "2jo", "3jo", "jd", "ap",
];
const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, "");

export interface Referencia { livro: number; cap: number; vers?: number }

/** Livros cujo nome (ou abreviação) começa com o texto digitado — para as sugestões. */
export function livrosQueCombinam(txt: string): number[] {
  const q = sem(txt.replace(/[\d:.,\s]+$/, (m) => (/^\s*\d\s*$/.test(txt) ? m : ""))).replace(/^(\d)(?=[a-z])/, "$1");
  if (!q) return [];
  // Nome exato com acento primeiro ("Jó" ≠ "jo" de João).
  const cru = txt.trim().toLowerCase().replace(/\s+/g, "");
  const nomeExato = LIVROS.map((l, i) => (l.nome.toLowerCase().replace(/\s+/g, "") === cru ? i : -1)).filter((i) => i >= 0);
  const exatos = ABREV.map((a, i) => (a === q ? i : -1)).filter((i) => i >= 0);
  const comeca = LIVROS.map((l, i) => (sem(l.nome).startsWith(q) || sem(l.nome).replace(/^salmos$/, "salmo").startsWith(q) ? i : -1)).filter((i) => i >= 0);
  return [...new Set([...nomeExato, ...exatos, ...comeca])];
}

/** Entende "Livro cap:vers" em várias formas. Null se não reconhecer o livro. */
export function lerReferencia(txt: string): Referencia | null {
  const m = txt.trim().match(/^([1-3]?\s*[^\d:.,]+?)\s*(\d+)?(?:\s*[:.,\s]\s*(\d+))?\s*$/);
  if (!m) return null;
  const [livro] = livrosQueCombinam(m[1]);
  if (livro === undefined) return null;
  const caps = LIVROS[livro].caps;
  const cap = Math.min(Math.max(Number(m[2] || 1), 1), caps);
  const vers = m[3] ? Number(m[3]) : undefined;
  return { livro, cap, vers };
}
