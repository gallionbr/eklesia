"use client";
// Ouvir a Bíblia com a voz do próprio aparelho (Web Speech API). Lê versículo por versículo
// (frases longas travam no Chrome), destaca o que está sendo lido e segue para o próximo capítulo.
import { useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play, Square, Settings2 } from "lucide-react";
import type { Versiculo } from "@/lib/biblia";
import { Folha } from "@/components/ui";

const CHAVE = "eklesia:ouvir";
const VELOCIDADES = [0.8, 1, 1.2, 1.4];

function vozesPt(): SpeechSynthesisVoice[] {
  const todas = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : [];
  const pt = todas.filter((v) => v.lang?.toLowerCase().startsWith("pt"));
  // Português do Brasil primeiro; vozes "naturais"/online (melhores) antes das básicas.
  const nota = (v: SpeechSynthesisVoice) =>
    (v.lang.toLowerCase() === "pt-br" || v.lang.toLowerCase() === "pt_br" ? 0 : 10) +
    (/natural|online|neural|premium|enhanced|google|luciana|felipe|francisca|antonio/i.test(v.name) ? 0 : 5);
  return pt.sort((a, b) => nota(a) - nota(b));
}

export default function OuvirBiblia({ titulo, versos, aoTerminar, aoVersiculo }: {
  titulo: string;
  versos: Versiculo[] | null;
  aoTerminar: () => boolean;          // vai para o próximo capítulo; false se acabou a Bíblia
  aoVersiculo: (n: number | null) => void;
}) {
  const [suporta, setSuporta] = useState(true);
  const [tocando, setTocando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [ajustes, setAjustes] = useState(false);
  const [vozes, setVozes] = useState<SpeechSynthesisVoice[]>([]);
  const [pref, setPref] = useState<{ voz?: string; vel: number; seguir: boolean }>({ vel: 1, seguir: true });
  const pos = useRef(0);                 // próximo índice a ler (-1 = o título)
  const continuar = useRef(false);       // tocar sozinho quando o próximo capítulo carregar
  const geracao = useRef(0);             // invalida falas antigas depois de parar/pular

  useEffect(() => {
    if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") { setSuporta(false); return; }
    try { const s = JSON.parse(localStorage.getItem(CHAVE) || "null"); if (s) setPref((p) => ({ ...p, ...s })); } catch {}
    const carregar = () => setVozes(vozesPt());
    carregar();
    speechSynthesis.addEventListener?.("voiceschanged", carregar);
    return () => { speechSynthesis.removeEventListener?.("voiceschanged", carregar); speechSynthesis.cancel(); };
  }, []);

  function salvarPref(p: typeof pref) {
    setPref(p);
    try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch {}
  }

  function falar(i: number) {
    if (!versos) return;
    const g = geracao.current;
    if (i >= versos.length) {
      aoVersiculo(null);
      if (pref.seguir && aoTerminar()) { continuar.current = true; return; }
      parar();
      return;
    }
    const texto = i < 0 ? `${titulo}.` : versos[i].text;
    const u = new SpeechSynthesisUtterance(texto);
    const voz = vozes.find((v) => v.name === pref.voz) || vozes[0];
    if (voz) u.voice = voz;
    u.lang = voz?.lang || "pt-BR";
    u.rate = pref.vel;
    u.onstart = () => { if (g === geracao.current) aoVersiculo(i < 0 ? null : versos[i].verse); };
    u.onend = () => { if (g !== geracao.current) return; pos.current = i + 1; falar(i + 1); };
    u.onerror = (e) => { if (g !== geracao.current || e.error === "interrupted" || e.error === "canceled") return; pos.current = i + 1; falar(i + 1); };
    speechSynthesis.speak(u);
  }

  function iniciar(de = -1) {
    geracao.current++;
    speechSynthesis.cancel();
    pos.current = de;
    setTocando(true); setPausado(false);
    falar(de);
  }
  // Pausa = para e guarda o versículo (o pause() nativo falha em vários Android).
  function pausar() {
    geracao.current++;
    speechSynthesis.cancel();
    pos.current = Math.max(-1, pos.current);
    setPausado(true);
  }
  function parar() {
    geracao.current++;
    continuar.current = false;
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setTocando(false); setPausado(false);
    aoVersiculo(null);
  }

  // Capítulo novo: se veio da leitura contínua, segue tocando; se a pessoa trocou à mão, para.
  useEffect(() => {
    if (!versos) return;
    if (continuar.current) { continuar.current = false; iniciar(-1); }
    else if (tocando) parar();
  }, [versos]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!suporta) return null;
  return (
    <>
      <div className="ouvir">
        {!tocando ? (
          <button type="button" className="btn sec cresce" onClick={() => iniciar(-1)} disabled={!versos}><Headphones size={18} /> Ouvir capítulo</button>
        ) : (
          <>
            <button type="button" className="btn cresce" onClick={() => (pausado ? iniciar(pos.current) : pausar())}>
              {pausado ? <><Play size={18} /> Continuar</> : <><Pause size={18} /> Pausar</>}
            </button>
            <button type="button" className="btn sec" onClick={parar} aria-label="Parar"><Square size={16} /></button>
          </>
        )}
        <button type="button" className="btn sec" onClick={() => setAjustes(true)} aria-label="Voz e velocidade"><Settings2 size={18} /></button>
      </div>

      <Folha aberta={ajustes} fechar={() => setAjustes(false)} titulo="Ouvir a Bíblia">
        <div className="form">
          <div>
            <b className="peq">Velocidade</b>
            <div className="linha" style={{ gap: 6, marginTop: 6 }}>
              {VELOCIDADES.map((v) => (
                <button key={v} type="button" className={`aba ${pref.vel === v ? "ativa" : ""}`} onClick={() => salvarPref({ ...pref, vel: v })}>{String(v).replace(".", ",")}×</button>
              ))}
            </div>
          </div>
          {vozes.length > 1 && (
            <label className="campo"><span>Voz</span>
              <select value={pref.voz || vozes[0]?.name} onChange={(e) => salvarPref({ ...pref, voz: e.target.value })}>
                {vozes.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/Microsoft |Google /, "")} ({v.lang})</option>)}
              </select>
            </label>
          )}
          {!vozes.length && <p className="muted peq">Seu aparelho não tem voz em português instalada. No Android, instale em Configurações → Idioma → Saída de texto para fala; no iPhone, em Ajustes → Acessibilidade → Conteúdo Falado → Vozes.</p>}
          <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={pref.seguir} onChange={(e) => salvarPref({ ...pref, seguir: e.target.checked })} /> Seguir para o próximo capítulo</label>
          <p className="muted peq">A leitura usa a voz do seu celular, sem gastar internet. Com a tela apagada, alguns aparelhos pausam a leitura.</p>
        </div>
      </Folha>
    </>
  );
}
