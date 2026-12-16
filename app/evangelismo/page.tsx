"use client";
// Evangelismo de casa em casa: mapa do raio de 500 m com os 6 setores, ficha de cada casa (salva no sistema),
// envio do convite pelo WhatsApp e sorteio dos trios. Página pública: qualquer pessoa com o link usa.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Copy, Download, ExternalLink, MapPin, MessageCircle, Shuffle, Users, ClipboardList } from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  SETOR_OUTRO, opcoesSetor, setorDe, MAPA, fatiaRaio, meio, ponto, linkMapa, evCfg,
  normalizarZap, mensagemConvite, linkConvite, planoTrios, type Setor,
} from "@/lib/evangelismo";
import { logoDe, nomeCurto } from "@/lib/igreja";
import type { Config } from "@/lib/types";

/** Configuração da página (Painel → Evangelismo) e o link "Ver a igreja". */
function useEv() {
  const { config } = useAuth();
  const ev = evCfg(config);
  const igreja = config?.maps_url || `https://www.google.com/maps/search/?api=1&query=${ev.centro.lat},${ev.centro.lng}`;
  return { ev, config, igreja, nome: nomeCurto(config) };
}
import s from "./evangelismo.module.css";

const ler = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(k); return v == null ? d : (JSON.parse(v) as T); } catch { return d; }
};
const gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };

export default function Evangelismo() {
  const { isLider } = useAuth();
  const { ev, config, nome } = useEv();
  const [setor, setSetor] = useState(1);
  useEffect(() => { setSetor(ler("ev.setor", 1)); }, []);
  const escolher = (n: number) => { setSetor(n); gravar("ev.setor", n); };
  const atual = setorDe(setor, ev.setores);

  return (
    <main className={s.pagina}>
      <header className={s.topo}>
        <Link href="/" aria-label={`Voltar para o app da ${nome}`} title="Voltar para o app" style={{ display: "inline-flex", flexShrink: 0 }}>
          <img src={logoDe(config as Partial<Config> | null)} alt="" height={58} style={{ width: "auto", maxWidth: 70, objectFit: "contain" }} />
        </Link>
        <div className="cresce">
          <h1>{ev.titulo.replace(/\{igreja\}/g, nome)}</h1>
          {ev.sub && <p className="muted">{ev.sub}</p>}
        </div>
      </header>
      <div className={s.acoes}>
        <a className="btn sec peq" href="#ficha"><ClipboardList size={16} />Ficha da casa</a>
        {isLider && <Link className="btn peq" href="/visitas"><ClipboardList size={16} />Visitas</Link>}
        {isLider && <Link className="btn sec peq" href="/evangelismo/fichas"><ClipboardList size={16} />Fichas recebidas</Link>}
        <a className="btn sec peq" href="#trios"><Users size={16} />Montar trios</a>
        {ev.pdf_url && <a className="btn sec peq" href={ev.pdf_url} download target="_blank" rel="noreferrer"><Download size={16} />PDF para imprimir (A4)</a>}
      </div>

      <section className={s.grade}>
        <Mapa setor={setor} escolher={escolher} />
        <div className={s.lado}>
          <div className={s.seletor}>
            {[...ev.setores, SETOR_OUTRO].map((x) => (
              <button key={x.n} className={x.n === 0 ? s.outro : undefined} style={{ ["--c" as string]: x.cor }} aria-pressed={x.n === setor} onClick={() => escolher(x.n)}>
                {x.n} · {x.nome}
              </button>
            ))}
          </div>
          <CartaoSetor s={atual} />
        </div>
      </section>

      <Convite />
      <FichaCasa setor={setor} escolher={escolher} />
      <Trios />
      <ComoFunciona />
      {ev.rodape && <p className="muted peq" style={{ textAlign: "center" }}>{ev.rodape}</p>}
    </main>
  );
}

/* ───────── Mapa com os setores por cima */
function Mapa({ setor, escolher }: { setor: number; escolher: (n: number) => void }) {
  const [mostrar, setMostrar] = useState(true);
  const { ev } = useEv();
  const { lado, centro } = MAPA;
  const raio = (centro * ev.raio_pct) / 100;
  return (
    <div className={s.mapaCaixa}>
      <div className={s.mapaTopo}>
        <h2>Mapa da região</h2>
        <label className={s.chk}><input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />Mostrar setores</label>
      </div>
      <div className={s.mapa}>
        <img src={ev.mapa_url} width={lado} height={lado} alt="Mapa de ruas ao redor da igreja" />
        <svg viewBox={`0 0 ${lado} ${lado}`} aria-label="Setores de visitação">
          {mostrar && ev.setores.map((x) => {
            const [lx, ly] = ponto(meio(x), raio * 0.86);
            const on = x.n === setor;
            return (
              <g key={x.n} className={s.fatia} onClick={() => escolher(x.n)} role="button" aria-label={`Setor ${x.n} ${x.nome}`}>
                <path d={fatiaRaio(x, raio)} fill={x.cor} fillOpacity={on ? 0.22 : 0.07} stroke={x.cor} strokeWidth={on ? 5 : 3} />
                <circle cx={lx} cy={ly} r={18} fill={x.cor} stroke="#fff" strokeWidth={2} />
                <text x={lx} y={ly + 8} textAnchor="middle" className={s.num}>{x.n}</text>
              </g>
            );
          })}
          <circle cx={centro} cy={centro} r={raio} fill="none" stroke="#c8102e" strokeWidth={3.5} />
          <circle cx={centro} cy={centro} r={11} fill="#c8102e" stroke="#fff" strokeWidth={3} />
        </svg>
      </div>
      <p className="muted peq">O círculo vermelho marca a área de visitação e o ponto vermelho é a igreja. Toque num setor para ver as ruas dele.</p>
    </div>
  );
}

/* ───────── Ruas do setor (marcadas neste aparelho) */
function CartaoSetor({ s: x }: { s: Setor }) {
  const { ev, igreja } = useEv();
  const [feitas, setFeitas] = useState<Record<string, boolean>>({});
  useEffect(() => { setFeitas(ler("ev.ruas", {})); }, []);
  const marcar = (k: string, v: boolean) => { const n = { ...feitas, [k]: v }; setFeitas(n); gravar("ev.ruas", n); };
  const total = x.ruas.filter((_, i) => feitas[`${x.n}-${i}`]).length;
  if (x.n === 0) return (
    <div className={s.cartao} style={{ ["--c" as string]: x.cor }}>
      <h2>0 — Outro</h2>
      <p className="muted">{x.sub}</p>
      <p className={s.rotulo}>Quando usar</p>
      <p>{x.nota}</p>
      <div className={s.linhaBtns}>
        <a className="btn sec" href="#ficha"><ClipboardList size={16} />Preencher a ficha</a>
        <a className="btn sec" href={igreja} target="_blank" rel="noreferrer"><ExternalLink size={16} />Ver a igreja</a>
      </div>
    </div>
  );
  return (
    <div className={s.cartao} style={{ ["--c" as string]: x.cor }}>
      <h2>Setor {x.n} — {x.nome}</h2>
      <p className="muted">{[x.sub, ev.raio_txt].filter(Boolean).join(" · ")}</p>
      {x.ref.length > 0 && <><p className={s.rotulo}>Referências</p>
      <div className={s.tags}>{x.ref.map((r) => <span key={r}>{r}</span>)}</div></>}
      <p className={s.rotulo}>Ruas — marque as visitadas ({total} de {x.ruas.length})</p>
      <div className={s.barra}><i style={{ width: `${x.ruas.length ? Math.round((total / x.ruas.length) * 100) : 0}%` }} /></div>
      <ul className={s.ruas}>
        {x.ruas.map((r, i) => {
          const k = `${x.n}-${i}`;
          return (
            <li key={k}><label><input type="checkbox" checked={!!feitas[k]} onChange={(e) => marcar(k, e.target.checked)} /><span>{r}</span></label></li>
          );
        })}
      </ul>
      {x.nota && <><p className={s.rotulo}>Observação</p>
      <p>{x.nota}</p></>}
      <div className={s.linhaBtns}>
        <a className={`btn ${s.btnCor}`} href={linkMapa(x, ev.centro)} target="_blank" rel="noreferrer"><MapPin size={16} />Abrir no Google Maps</a>
        <a className="btn sec" href={igreja} target="_blank" rel="noreferrer"><ExternalLink size={16} />Ver a igreja</a>
      </div>
    </div>
  );
}

/* ───────── Imagem do convite */
function ImagemConvite() {
  const { ev, nome } = useEv();
  const [erro, setErro] = useState(false);
  if (erro) return <div className={s.semConvite}>A imagem do convite entra aqui</div>;
  return <img className={s.convite} src={ev.convite_url} alt={`Convite para o culto da ${nome}`} onError={() => setErro(true)} />;
}

function Convite() {
  return (
    <section className={s.secao} id="convite">
      <h2>O convite</h2>
      <p className="muted">Antes de sair, salve a imagem do convite no celular: toque e segure na imagem e escolha "Salvar". Depois de orar com a família, envie para o WhatsApp de quem atendeu pela ficha abaixo.</p>
      <div className={s.conviteCaixa}><ImagemConvite /></div>
    </section>
  );
}

/* ───────── Ficha de cada casa */
interface Salva { id: string; chave: string; quem: string; whatsapp: string }

function FichaCasa({ setor, escolher }: { setor: number; escolher: (n: number) => void }) {
  const { ev, nome } = useEv();
  const [trio, setTrio] = useState("");
  const [rua, setRua] = useState("");
  const [quem, setQuem] = useState("");
  const [zap, setZap] = useState("");
  const [pedido, setPedido] = useState("");
  const [voltar, setVoltar] = useState<boolean | null>(null);
  const [aceite, setAceite] = useState(false);
  const [site, setSite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [salva, setSalva] = useState<Salva | null>(null);
  const [msg, setMsg] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [conta, setConta] = useState(0);
  useEffect(() => { setTrio(ler("ev.trio", "")); setConta(ler("ev.conta", 0)); }, []);

  const zapOk = !zap || !!normalizarZap(zap);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    if (rua.trim().length < 2) { setErro("Escreva a rua e o número da casa."); return; }
    if (!zapOk) { setErro("Confira o WhatsApp: DDD + número."); return; }
    if (zap && !aceite) { setErro("Marque que a pessoa autorizou o contato pelo WhatsApp."); return; }
    setEnviando(true);
    try {
      const r = await fetch("/api/evangelismo/ficha", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ setor, trio, rua, quem, whatsapp: zap, pedido, aceita_voltar: voltar, consentiu: aceite, site }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || "Não foi possível salvar.");
      gravar("ev.trio", trio);
      const n = conta + 1; setConta(n); gravar("ev.conta", n);
      setSalva({ id: j.id, chave: j.chave, quem, whatsapp: zap });
      setMsg(mensagemConvite(quem, ev.mensagem, nome));
      setEnviado(false);
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  function nova() {
    setRua(""); setQuem(""); setZap(""); setPedido(""); setVoltar(null); setAceite(false); setSalva(null); setErro("");
    document.getElementById("ficha")?.scrollIntoView({ behavior: "smooth" });
  }

  function marcarEnviado() {
    if (!salva) return;
    setEnviado(true);
    fetch("/api/evangelismo/ficha", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: salva.id, chave: salva.chave }) }).catch(() => {});
  }

  const link = salva ? linkConvite(salva.whatsapp, msg) : "";

  return (
    <section className={s.secao} id="ficha">
      <h2>Ficha de cada casa</h2>
      <p className="muted">Preencha na porta ou logo depois da visita. A ficha vai direto para a liderança da igreja; quem visita a página não vê as fichas.{conta > 0 && <> Este celular já enviou <b>{conta}</b> ficha{conta > 1 ? "s" : ""}.</>}</p>

      {salva ? (
        <div className={s.ok}>
          <p className={s.okTit}><Check size={20} />Ficha salva{salva.quem ? ` — ${salva.quem}` : ""}</p>
          {link ? (
            <>
              <p>Agora envie o convite. O WhatsApp abre com a mensagem pronta; anexe a imagem do convite e envie.</p>
              <div className="campo"><span>Mensagem</span><textarea value={msg} onChange={(e) => setMsg(e.target.value)} /></div>
              <div className={s.linhaBtns}>
                <a className={`btn ${s.btnZap}`} href={link} target="_blank" rel="noreferrer" onClick={marcarEnviado}><MessageCircle size={18} />Abrir conversa no WhatsApp</a>
                <button className="btn sec" onClick={nova}>Próxima casa</button>
              </div>
              {enviado && <p className="muted peq">Marcado como "convite enviado". Depois de enviar, toque em "Próxima casa".</p>}
            </>
          ) : (
            <>
              <p className="muted">Sem WhatsApp nesta casa: se puder, deixe o convite de papel ou fale do culto.</p>
              <div className={s.linhaBtns}><button className="btn" onClick={nova}>Próxima casa</button></div>
            </>
          )}
        </div>
      ) : (
        <form className={s.form} onSubmit={salvar}>
          <div className={s.duas}>
            <div className="campo"><span>Setor</span>
              <select value={setor} onChange={(e) => escolher(Number(e.target.value))}>
                {opcoesSetor(ev.setores).map((x) => <option key={x.n} value={x.n}>{x.n} · {x.nome} — {x.sub}</option>)}
              </select>
            </div>
            <div className="campo"><span>Trio (nomes)</span><input value={trio} onChange={(e) => setTrio(e.target.value)} maxLength={120} placeholder="Ex.: Ana, Bia e Carlos" /></div>
          </div>
          <div className="campo"><span>Rua e número *</span><input value={rua} onChange={(e) => setRua(e.target.value)} maxLength={160} placeholder="Ex.: R. Nazaré, 120" required /></div>
          <div className={s.duas}>
            <div className="campo"><span>Quem atendeu</span><input value={quem} onChange={(e) => setQuem(e.target.value)} maxLength={80} placeholder="Ex.: Dona Maria" /></div>
            <div className="campo"><span>WhatsApp com DDD</span><input value={zap} onChange={(e) => setZap(e.target.value)} inputMode="tel" maxLength={30} placeholder="(98) 9 0000-0000" aria-invalid={!zapOk} /></div>
          </div>
          {zap && (
            <label className={s.chk}><input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />A pessoa autorizou receber o convite e contato da {nome} pelo WhatsApp</label>
          )}
          <div className="campo"><span>Pedido de oração</span><textarea value={pedido} onChange={(e) => setPedido(e.target.value)} maxLength={600} /></div>
          <div className="campo"><span>Aceita nova visita?</span>
            <div className={s.simNao}>
              <button type="button" aria-pressed={voltar === true} onClick={() => setVoltar(voltar === true ? null : true)}>Sim</button>
              <button type="button" aria-pressed={voltar === false} onClick={() => setVoltar(voltar === false ? null : false)}>Não</button>
            </div>
          </div>
          <input className={s.isca} tabIndex={-1} autoComplete="off" value={site} onChange={(e) => setSite(e.target.value)} aria-hidden />
          {erro && <p className={s.erro}>{erro}</p>}
          <button className="btn bloco" disabled={enviando}>{enviando ? "Salvando…" : "Salvar ficha"}</button>
        </form>
      )}
    </section>
  );
}

/* ───────── Sorteio dos trios */
interface Trio { p: string[]; tipo: string }
const embaralhar = <T,>(a: T[]) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nomes = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

function Trios() {
  const { ev } = useEv();
  const SETORES = ev.setores;
  const [hm, setHm] = useState("");
  const [mm, setMm] = useState("");
  const [res, setRes] = useState<{ trios: Trio[]; base: string[] } | null>(null);
  const [aviso, setAviso] = useState("");
  useEffect(() => { const n = ler("ev.nomes", { h: "", m: "" }); setHm(n.h); setMm(n.m); setRes(ler("ev.trios", null)); }, []);
  useEffect(() => { gravar("ev.nomes", { h: hm, m: mm }); }, [hm, mm]);

  function sortear() {
    const H = embaralhar(nomes(hm)), M = embaralhar(nomes(mm));
    if (!H.length || !M.length) { setAviso("Cada trio precisa de pelo menos um homem e uma mulher: preencha as duas listas."); return; }
    const { n, a, b } = planoTrios(H.length, M.length);
    const trios: Trio[] = [];
    for (let i = 0; i < a; i++) trios.push({ p: [M.pop()!, M.pop()!, H.pop()!], tipo: "2 mulheres + 1 homem" });
    for (let i = 0; i < b; i++) trios.push({ p: [H.pop()!, H.pop()!, M.pop()!], tipo: "2 homens + 1 mulher" });
    const r = { trios: embaralhar(trios), base: [...H, ...M] };
    setRes(r); gravar("ev.trios", r);
    setAviso(n < SETORES.length ? `Com ${n} trio${n > 1 ? "s" : ""}, ${SETORES.length - n} setor(es) ficam para a próxima saída.` : "");
  }

  const texto = useMemo(() => {
    if (!res) return "";
    const l = res.trios.map((t, i) => { const x = SETORES[i % SETORES.length]; return `Trio ${i + 1} — Setor ${x.n} ${x.nome}: ${t.p.join(", ")}`; });
    if (res.base.length) l.push(`Base na igreja: ${res.base.join(", ")}`);
    return l.join("\n");
  }, [res, SETORES]);

  async function copiar() {
    try { await navigator.clipboard.writeText(texto); setAviso("Lista copiada — pode colar no grupo do WhatsApp."); }
    catch { setAviso("Não deu para copiar aqui; selecione os nomes na tela."); }
  }

  return (
    <section className={s.secao} id="trios">
      <h2>Montar os trios</h2>
      <p className="muted">Um nome por linha. O sorteio forma o maior número possível de trios com 2 mulheres e 1 homem ou 2 homens e 1 mulher, e põe cada trio num setor. Quem sobrar fica na base: intercessão, acolhida e fichas.</p>
      <div className={s.duas}>
        <div className="campo"><span>Homens ({nomes(hm).length})</span><textarea value={hm} onChange={(e) => setHm(e.target.value)} rows={8} placeholder="Um nome por linha" /></div>
        <div className="campo"><span>Mulheres ({nomes(mm).length})</span><textarea value={mm} onChange={(e) => setMm(e.target.value)} rows={8} placeholder="Um nome por linha" /></div>
      </div>
      <div className={s.linhaBtns}>
        <button className="btn" onClick={sortear}><Shuffle size={16} />Sortear trios</button>
        <button className="btn sec" onClick={copiar} disabled={!res}><Copy size={16} />Copiar lista</button>
      </div>
      {aviso && <p className="muted peq">{aviso}</p>}
      {res && (
        <>
          <p className={s.resumo}><b>{res.trios.length}</b> trios em campo · <b>{res.base.length}</b> na base</p>
          <div className={s.trios}>
            {res.trios.map((t, i) => {
              const x = SETORES[i % SETORES.length];
              return (
                <div key={i} className={s.trio} style={{ ["--c" as string]: x.cor }}>
                  <h3>Trio {i + 1} · Setor {x.n} {x.nome}</h3>
                  <p>{t.p.map((p) => <span key={p}>{p}<br /></span>)}</p>
                  <p className="muted peq">{t.tipo}{i >= SETORES.length ? " · reforço do setor" : ""}</p>
                </div>
              );
            })}
            {res.base.length > 0 && (
              <div className={s.trio} style={{ ["--c" as string]: "var(--ink-2)" }}>
                <h3>Base na igreja</h3>
                <p>{res.base.map((p) => <span key={p}>{p}<br /></span>)}</p>
                <p className="muted peq">Intercessão, acolhida e fichas</p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/* ───────── Como funciona */
function ComoFunciona() {
  const { ev, nome } = useEv();
  const itens = ev.como_funciona.map((p) => [p.titulo, p.texto.replace(/\{igreja\}/g, nome)]);
  if (!itens.length) return null;
  return (
    <section className={s.secao}>
      <h2>Como funciona</h2>
      <div className={s.cards}>{itens.map(([t, d]) => <div key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
    </section>
  );
}
