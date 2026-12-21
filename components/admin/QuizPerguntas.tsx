"use client";
// Painel → Caminhada → Quiz do dia: banco de perguntas (sorteio diário: 2 fáceis, 2 médias, 1 difícil).
import { useCallback, useEffect, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { lerReferencia, LIVROS } from "@/lib/biblia";
import { semAcento } from "@/lib/conteudo";
import { NOME_NIVEL_QUIZ } from "@/lib/quiz";
import { Campo, Carregando, Folha, Vazio, toast } from "@/components/ui";

type Nivel = keyof typeof NOME_NIVEL_QUIZ;
interface PQ { id: string; ordem: number; pergunta: string; opcoes: string[]; correta: number; explicacao: string | null; referencia: string | null; livro: number | null; cap: number | null; vers: number | null; nivel: Nivel; ativo: boolean }

export default function QuizPerguntas() {
  const [lista, setLista] = useState<PQ[] | null>(null);
  const [edit, setEdit] = useState<Partial<PQ> | null>(null);
  const [busca, setBusca] = useState("");
  const [nivel, setNivel] = useState<Nivel | "">("");
  const carregar = useCallback(async () => {
    const { data } = await sb().from("quiz_perguntas").select("*").order("ordem").order("criado_em");
    setLista((data as PQ[]) || []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  if (!lista) return <Carregando />;

  async function apagar(p: PQ) {
    if (!confirm("Apagar esta pergunta? Se ela já caiu em algum dia, prefira desmarcar \"Usar no quiz\".")) return;
    const { error } = await sb().from("quiz_perguntas").delete().eq("id", p.id);
    if (error) return toast(msgErro(error));
    carregar();
  }
  const cont = (n: Nivel) => lista.filter((p) => p.ativo && p.nivel === n).length;
  const q = semAcento(busca.toLowerCase());
  const vistas = lista.filter((p) => (!nivel || p.nivel === nivel) && (!q || semAcento(`${p.pergunta} ${p.referencia || ""}`.toLowerCase()).includes(q)));

  return (
    <>
      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Quiz do dia</h2>
        <p className="muted peq">Todo dia o app sorteia 10 perguntas, as mesmas para toda a igreja: 4 fáceis, 4 médias e 2 difíceis, sempre as que estão há mais tempo sem cair. Cada acerto vale 5 pontos na Caminhada. A resposta certa só vai para o celular depois que a pessoa responde.</p>
        <p className="peq"><b>Em uso:</b> {cont("facil")} fáceis · {cont("medio")} médias · {cont("dificil")} difíceis</p>
        {(cont("facil") < 60 || cont("medio") < 60 || cont("dificil") < 30) && <p className="muted peq">Dica: com 60 fáceis, 60 médias e 30 difíceis, cada pergunta volta só depois de uns 15 dias.</p>}
      </section>

      <section className="card form">
        <div className="linha" style={{ gap: 8 }}>
          <label className="cresce linha campo-busca" style={{ gap: 6 }}><Search size={16} /><input className="solto cresce" placeholder="Buscar pergunta" value={busca} onChange={(x) => setBusca(x.target.value)} /></label>
          <select value={nivel} onChange={(x) => setNivel(x.target.value as Nivel | "")} style={{ width: "auto" }}>
            <option value="">Todos</option>
            {(Object.keys(NOME_NIVEL_QUIZ) as Nivel[]).map((n) => <option key={n} value={n}>{NOME_NIVEL_QUIZ[n]}</option>)}
          </select>
        </div>
        {!vistas.length ? <Vazio>Nenhuma pergunta.</Vazio> : vistas.map((p, i) => (
          <div key={p.id} className="linha" style={{ gap: 6, opacity: p.ativo ? 1 : 0.55, paddingTop: 6, borderTop: i ? "1px solid var(--linha)" : 0 }}>
            <button type="button" className="cresce" style={{ textAlign: "left", background: "none", border: 0, padding: "4px 0", color: "inherit", cursor: "pointer", minWidth: 0 }} onClick={() => setEdit(p)}>
              <span className="muted peq">{NOME_NIVEL_QUIZ[p.nivel]}{p.referencia ? ` · ${p.referencia}` : ""} · Certa: {p.opcoes[p.correta]}</span>
              <b style={{ display: "block" }}>{p.pergunta}</b>
            </button>
            <button className="btn sec peq" aria-label="Apagar" onClick={() => apagar(p)}><Trash2 size={14} /></button>
          </div>
        ))}
        <button className="btn sec" onClick={() => setEdit({ opcoes: ["", "", "", ""], correta: 0, ativo: true, nivel: "medio", ordem: lista.length + 1 })}><Plus size={16} /> Nova pergunta</button>
      </section>
      <Editar p={edit} fechar={() => setEdit(null)} salvo={() => { setEdit(null); carregar(); }} />
    </>
  );
}

function Editar({ p, fechar, salvo }: { p: Partial<PQ> | null; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<PQ>>({});
  useEffect(() => { setF(p ? { ...p, opcoes: [...(p.opcoes || [])] } : {}); }, [p]);
  const opcoes = f.opcoes || [];
  const ref = f.referencia?.trim() ? lerReferencia(f.referencia) : null;
  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    const ops = opcoes.map((o) => o.trim());
    if (!f.pergunta?.trim()) return toast("Escreva a pergunta.");
    if (ops.length < 2 || ops.some((o) => !o)) return toast("Preencha todas as opções (de 2 a 6).");
    if (f.referencia?.trim() && !ref) return toast("Não entendi a referência. Ex.: João 3:16");
    const dados = {
      pergunta: f.pergunta.trim(), opcoes: ops, correta: Math.min(f.correta ?? 0, ops.length - 1),
      explicacao: f.explicacao?.trim() || null, referencia: f.referencia?.trim() || null,
      livro: ref ? ref.livro : null, cap: ref ? ref.cap : null, vers: ref?.vers || null,
      nivel: f.nivel || "medio", ativo: f.ativo ?? true,
    };
    const { error } = f.id ? await sb().from("quiz_perguntas").update(dados).eq("id", f.id) : await sb().from("quiz_perguntas").insert({ ...dados, ordem: f.ordem ?? 0 });
    if (error) return toast(msgErro(error));
    toast("Pergunta salva"); salvo();
  }
  return (
    <Folha aberta={!!p} fechar={fechar} titulo={f.id ? "Editar pergunta" : "Nova pergunta"}>
      <form className="form" onSubmit={salvar}>
        <Campo rotulo="Pergunta"><textarea value={f.pergunta || ""} maxLength={300} onChange={(x) => setF({ ...f, pergunta: x.target.value })} style={{ minHeight: 70 }} /></Campo>
        <span className="peq"><b>Opções</b> (marque a certa)</span>
        {opcoes.map((o, k) => (
          <div key={k} className="linha" style={{ gap: 8 }}>
            <input type="radio" name="certa" checked={f.correta === k} onChange={() => setF({ ...f, correta: k })} aria-label="Esta é a certa" />
            <input className="cresce solto" value={o} maxLength={160} onChange={(x) => setF({ ...f, opcoes: opcoes.map((y, j) => (j === k ? x.target.value : y)) })} />
            {opcoes.length > 2 && <button type="button" className="btn sec peq" aria-label="Tirar opção" onClick={() => setF({ ...f, opcoes: opcoes.filter((_, j) => j !== k), correta: (f.correta ?? 0) > k ? (f.correta ?? 0) - 1 : (f.correta === k ? 0 : f.correta) })}><Trash2 size={14} /></button>}
          </div>
        ))}
        {opcoes.length < 6 && <button type="button" className="btn sec peq" style={{ alignSelf: "flex-start" }} onClick={() => setF({ ...f, opcoes: [...opcoes, ""] })}><Plus size={14} /> Opção</button>}
        <Campo rotulo="Nível">
          <select value={f.nivel || "medio"} onChange={(x) => setF({ ...f, nivel: x.target.value as Nivel })}>
            {(Object.keys(NOME_NIVEL_QUIZ) as Nivel[]).map((n) => <option key={n} value={n}>{NOME_NIVEL_QUIZ[n]}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Referência bíblica (opcional)">
          <input value={f.referencia || ""} maxLength={60} onChange={(x) => setF({ ...f, referencia: x.target.value })} />
        </Campo>
        <span className="muted peq" style={{ marginTop: -6 }}>{ref ? `Abre em ${LIVROS[ref.livro].nome} ${ref.cap}${ref.vers ? ":" + ref.vers : ""}` : "Ex.: João 3:16. Depois de responder, a pessoa pode abrir o versículo."}</span>
        <Campo rotulo="Explicação (aparece depois da resposta)"><textarea value={f.explicacao || ""} maxLength={400} onChange={(x) => setF({ ...f, explicacao: x.target.value })} style={{ minHeight: 60 }} /></Campo>
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={f.ativo ?? true} onChange={(x) => setF({ ...f, ativo: x.target.checked })} /> Usar no quiz</label>
        <button className="btn bloco">Salvar pergunta</button>
      </form>
    </Folha>
  );
}
