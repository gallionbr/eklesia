// Relatório de recebimentos: monta o Excel (.xlsx) e o PDF no navegador a partir do JSON
// de /api/admin/relatorio. As bibliotecas só carregam quando alguém clica para baixar.
import { logoNoPdf, logoRelatorio } from "./logo-relatorio";

export interface Relatorio {
  igreja: string;
  periodo: { inicio: string; fim: string };
  geradoEm: string;
  geradoPor: string;
  resumo: {
    entradas: number; bruto: number; taxas: number; liquido: number;
    porForma: { forma: string; valor: number }[];
    splitMissoes: number; splitPrimicias: number; splitOutros: number; splitRedes?: { nome: string; valor: number }[];
    pixRedes?: { nome: string; transferido: number; aguardando: number; erro: number }[];
    repasseTransferido: number; repasseAguardando: number; repasseSimulado: number; repasseErro: number;
    ficaNaIgreja: number;
  };
  porRede?: { rede: string; nome: string; entradas: number; bruto: number; liquido: number; repassado: number; aguardando: number; simulado: number; erro: number }[];
  entradas: {
    finalidade?: string; rede?: string;
    id: string; data: string; pagador: string; descricao: string; forma: string; situacao: string;
    bruto: number; taxa: number; liquido: number; split: number; destinoSplit: string;
  }[];
  splits: { id: string; cobranca: string; data: string; destino: string; valor: number; status: string; creditado: string }[];
  repasses: { cobranca: string; data: string; bruto: number; valor: number; percentual: number; status: string; erro: string; destino?: string; tipo?: string }[];
}

const POR_REDE_CAB = ["Rede / destino", "Entradas", "Recebido (bruto)", "Recebido (líquido)", "Repassado à conta", "Aguardando aprovação", "Simulado"];

const STATUS_SPLIT: Record<string, string> = {
  PENDING: "Pendente", PROCESSING: "Processando", AWAITING_CREDIT: "Aguardando crédito", DONE: "Creditado",
  CANCELLED: "Cancelado", REFUNDED: "Estornado", PROCESSING_REFUND: "Estornando", BLOCKED_BY_VALUE_DIVERGENCE: "Bloqueado",
};
const STATUS_REPASSE: Record<string, string> = {
  simulado: "Simulado", pendente: "Transferindo", aguardando: "Aguardando aprovação", transferido: "Transferido", no_pagamento: "Separado no pagamento", erro: "Recusado / erro",
};
export const statusSplit = (s: string) => STATUS_SPLIT[s] || s;
export const statusRepasse = (s: string) => STATUS_REPASSE[s] || s;

const brl = (centavos: number) => ((centavos || 0) / 100 + 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const nomeArquivo = (r: Relatorio, ext: string) => `recebimentos-${r.igreja.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}-${r.periodo.inicio}-a-${r.periodo.fim}.${ext}`;

function linhasResumo(r: Relatorio): [string, number | null][] {
  const s = r.resumo;
  const linhas: [string, number | null][] = [
    ["Entrada geral (bruto)", s.bruto],
    ["Taxas do Asaas", -s.taxas],
    ["Entrada líquida", s.liquido],
    ...s.porForma.map((f) => [`   ${f.forma} (bruto)`, f.valor] as [string, number]),
    ["Split — Missões", -s.splitMissoes],
    ["Split — Primícias (ofertas pelo app)", -s.splitPrimicias],
    ...(s.splitRedes || []).map((r) => [`Split — ${r.nome}`, -r.valor] as [string, number]),
    ...(s.splitOutros ? [["Split — outras contas", -s.splitOutros] as [string, number]] : []),
    ["Repasse 45% para Primícias (transferido)", -s.repasseTransferido],
    ["Repasse 45% para Primícias (aguardando aprovação)", -s.repasseAguardando],
    ...(s.pixRedes || []).flatMap((r) => [
      [`Pix para ${r.nome} (transferido)`, -r.transferido] as [string, number],
      ...(r.aguardando ? [[`Pix para ${r.nome} (aguardando aprovação)`, -r.aguardando] as [string, number]] : []),
    ]),
    [`Fica na conta da ${r.igreja}`, s.ficaNaIgreja],
    ["", null],
    ["Repasse 45% simulado (não transferido)", s.repasseSimulado],
    ["Repasse 45% recusado / com erro", s.repasseErro],
  ];
  return linhas.map(([rot, v]) => [rot, v === null ? null : v || 0]);  // sem "-R$ 0,00"
}

function baixar(blob: Blob, nome: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function baixarExcel(r: Relatorio) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = `App ${r.igreja}`;
  wb.created = new Date(r.geradoEm);
  const MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
  const cab = (ws: import("exceljs").Worksheet) => {
    const l = ws.getRow(1);
    l.font = { bold: true, color: { argb: "FFFFFFFF" } };
    l.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFC94A14" } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
  };
  const reais = (v: number) => v / 100;

  // Resumo
  const res = wb.addWorksheet("Resumo");
  res.columns = [{ width: 48 }, { width: 18 }, { width: 4 }, { width: 12 }];
  const logo = await logoRelatorio();
  if (logo) res.addImage(wb.addImage({ base64: logo.base64, extension: "png" }), { tl: { col: 3, row: 0 }, ext: { width: 49, height: 80 } });
  res.addRow([`Relatório de recebimentos — ${r.igreja}`]).font = { bold: true, size: 14 };
  res.addRow([`Período: ${dataBR(r.periodo.inicio)} a ${dataBR(r.periodo.fim)}`]);
  res.addRow([`Gerado em ${new Date(r.geradoEm).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })} por ${r.geradoPor}`]);
  res.addRow([`${r.resumo.entradas} recebimentos no período`]);
  res.addRow([]);
  for (const [rot, v] of linhasResumo(r)) {
    const row = res.addRow([rot, v === null ? null : reais(v)]);
    row.getCell(2).numFmt = MOEDA;
    if (rot.startsWith("Entrada geral") || rot.startsWith("Fica na conta")) row.font = { bold: true };
  }

  // Por rede: um quadro geral e uma aba para cada rede com as entradas dela.
  const pr = r.porRede || [];
  if (pr.length) {
    const ws = wb.addWorksheet("Por rede");
    ws.columns = [{ key: "nome", width: 24 }, { key: "entradas", width: 10 }, { key: "bruto", width: 18 }, { key: "liquido", width: 18 },
      { key: "repassado", width: 18 }, { key: "aguardando", width: 20 }, { key: "simulado", width: 14 }];
    ws.getRow(1).values = POR_REDE_CAB;
    for (const x of pr) ws.addRow({ ...x, bruto: reais(x.bruto), liquido: reais(x.liquido), repassado: reais(x.repassado), aguardando: reais(x.aguardando), simulado: reais(x.simulado) });
    ["bruto", "liquido", "repassado", "aguardando", "simulado"].forEach((k) => (ws.getColumn(k).numFmt = MOEDA));
    cab(ws);
    const t = (k: "bruto" | "liquido" | "repassado" | "aguardando" | "simulado") => reais(pr.reduce((s, x) => s + x[k], 0));
    ws.addRow({ nome: "TOTAL", entradas: pr.reduce((s, x) => s + x.entradas, 0), bruto: t("bruto"), liquido: t("liquido"), repassado: t("repassado"), aguardando: t("aguardando"), simulado: t("simulado") }).font = { bold: true };

    for (const x of pr) {
      const ents = r.entradas.filter((e) => e.rede === x.rede);
      const reps = r.repasses.filter((p) => p.tipo === x.rede);
      if (!ents.length && !reps.length) continue;
      const aba = wb.addWorksheet(x.nome.slice(0, 31));
      aba.columns = [
        { header: "Data", key: "data", width: 12 }, { header: "Pagador", key: "pagador", width: 30 },
        { header: "Finalidade", key: "finalidade", width: 34 }, { header: "Forma", key: "forma", width: 16 },
        { header: "Bruto", key: "bruto", width: 14 }, { header: "Taxa", key: "taxa", width: 12 }, { header: "Líquido", key: "liquido", width: 14 },
        { header: "Repasse", key: "repasse", width: 14 }, { header: "Situação do repasse", key: "status", width: 24 },
      ];
      const repDe = new Map(r.repasses.map((p) => [p.cobranca, p]));
      for (const e of ents) {
        const p = repDe.get(e.id);
        aba.addRow({ data: dataBR(e.data), pagador: e.pagador, finalidade: e.finalidade || e.descricao, forma: e.forma,
          bruto: reais(e.bruto), taxa: reais(e.taxa), liquido: reais(e.liquido),
          repasse: p ? reais(p.valor) : e.split ? reais(e.split) : null,
          status: p ? (p.tipo && p.tipo !== x.rede ? `${p.percentual}% para ${p.destino || "Primícias"}: ` : "") + statusRepasse(p.status) : e.split ? "Split no pagamento" : "" });
      }
      // Repasses de entradas de outras redes (ex.: os 45% para Primícias vindos de dízimos e ofertas).
      const idsEnt = new Set(ents.map((e) => e.id));
      for (const p of reps.filter((p) => !idsEnt.has(p.cobranca))) {
        aba.addRow({ data: dataBR(p.data), finalidade: `Repasse ${p.percentual}% de entrada geral`, bruto: null, repasse: reais(p.valor), status: statusRepasse(p.status) });
      }
      ["bruto", "taxa", "liquido", "repasse"].forEach((k) => (aba.getColumn(k).numFmt = MOEDA));
      cab(aba);
      aba.addRow({ data: "TOTAL", bruto: reais(x.bruto), liquido: reais(x.liquido), repasse: { formula: `SUM(H2:H${aba.rowCount})` } }).font = { bold: true };
    }
  }

  // Entradas
  const ent = wb.addWorksheet("Entradas");
  ent.columns = [
    { header: "Data", key: "data", width: 12 }, { header: "Pagador", key: "pagador", width: 30 },
    { header: "Descrição", key: "descricao", width: 36 }, { header: "Finalidade", key: "finalidade", width: 30 },
    { header: "Rede", key: "redeNome", width: 18 }, { header: "Forma", key: "forma", width: 16 },
    { header: "Situação", key: "situacao", width: 20 }, { header: "Bruto", key: "bruto", width: 14 },
    { header: "Taxa", key: "taxa", width: 12 }, { header: "Líquido", key: "liquido", width: 14 },
    { header: "Split", key: "split", width: 14 }, { header: "Destino do split", key: "destinoSplit", width: 18 },
    { header: "Cobrança (Asaas)", key: "id", width: 24 },
  ];
  for (const e of r.entradas) {
    ent.addRow({ ...e, redeNome: (r.porRede || []).find((x) => x.rede === e.rede)?.nome || (e.rede === "geral" ? `${r.igreja} (geral)` : ""), data: dataBR(e.data), bruto: reais(e.bruto), taxa: reais(e.taxa), liquido: reais(e.liquido), split: reais(e.split) });
  }
  ["bruto", "taxa", "liquido", "split"].forEach((k) => (ent.getColumn(k).numFmt = MOEDA));
  cab(ent);
  const totEnt = ent.addRow({ data: "TOTAL", bruto: reais(r.resumo.bruto), taxa: reais(r.resumo.taxas), liquido: reais(r.resumo.liquido),
    split: reais(r.entradas.reduce((t, e) => t + e.split, 0)) });
  totEnt.font = { bold: true };

  // Splits
  const spl = wb.addWorksheet("Splits (subcontas)");
  spl.columns = [
    { header: "Data", key: "data", width: 12 }, { header: "Destino", key: "destino", width: 16 },
    { header: "Valor", key: "valor", width: 14 }, { header: "Situação", key: "status", width: 20 },
    { header: "Creditado em", key: "creditado", width: 14 }, { header: "Cobrança (Asaas)", key: "cobranca", width: 24 },
  ];
  for (const s of r.splits) spl.addRow({ ...s, data: dataBR(s.data), creditado: dataBR(s.creditado), valor: reais(s.valor), status: statusSplit(s.status) });
  spl.getColumn("valor").numFmt = MOEDA;
  cab(spl);
  spl.addRow({ data: "Missões", valor: reais(r.resumo.splitMissoes) }).font = { bold: true };
  spl.addRow({ data: "Primícias", valor: reais(r.resumo.splitPrimicias) }).font = { bold: true };

  // Repasse 45%
  const rep = wb.addWorksheet("Repasses");
  rep.columns = [
    { header: "Data", key: "data", width: 12 }, { header: "Pix recebido (bruto)", key: "bruto", width: 20 },
    { header: "%", key: "percentual", width: 8 }, { header: "Repasse", key: "valor", width: 14 },
    { header: "Destino", key: "destino", width: 22 },
    { header: "Situação", key: "status", width: 22 }, { header: "Observação", key: "erro", width: 36 },
    { header: "Cobrança (Asaas)", key: "cobranca", width: 24 },
  ];
  for (const x of r.repasses) rep.addRow({ ...x, data: dataBR(x.data), bruto: reais(x.bruto), valor: reais(x.valor), status: statusRepasse(x.status) });
  ["bruto", "valor"].forEach((k) => (rep.getColumn(k).numFmt = MOEDA));
  cab(rep);
  rep.addRow({ data: "Transferido", valor: reais(r.resumo.repasseTransferido) }).font = { bold: true };
  rep.addRow({ data: "Aguardando", valor: reais(r.resumo.repasseAguardando) }).font = { bold: true };

  const buf = await wb.xlsx.writeBuffer();
  baixar(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nomeArquivo(r, "xlsx"));
}

export async function baixarPDF(r: Relatorio) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const AZUL: [number, number, number] = [201, 74, 20];  // laranja do tema
  const larg = doc.internal.pageSize.getWidth();
  logoNoPdf(doc, await logoRelatorio(), larg - 40 - 37, 24, 60);
  const fimY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...AZUL);
  doc.text(`Relatório de recebimentos — ${r.igreja}`, 40, 46);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(80);
  doc.text(`Período: ${dataBR(r.periodo.inicio)} a ${dataBR(r.periodo.fim)}  ·  ${r.resumo.entradas} recebimentos`, 40, 64);
  doc.text(`Gerado em ${new Date(r.geradoEm).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })} por ${r.geradoPor}`, 40, 78);

  const negrito = new Set(["Entrada geral (bruto)", "Entrada líquida", `Fica na conta da ${r.igreja}`]);
  autoTable(doc, {
    startY: 92, margin: { left: 40, right: larg / 2 },
    head: [["Resumo", "Valor"]],
    body: linhasResumo(r).filter(([rot]) => rot).map(([rot, v]) => [rot, v === null ? "" : brl(v)]),
    headStyles: { fillColor: AZUL }, styles: { fontSize: 9 },
    columnStyles: { 1: { halign: "right" } },
    didParseCell: (d) => { if (d.section === "body" && negrito.has(String(d.row.raw && (d.row.raw as string[])[0]))) d.cell.styles.fontStyle = "bold"; },
  });

  const secao = (titulo: string, y: number) => {
    doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...AZUL);
    doc.text(titulo, 40, y);
    return y + 8;
  };

  // Por rede
  const pr = r.porRede || [];
  if (pr.length) {
    doc.addPage();
    const t = (k: "bruto" | "liquido" | "repassado" | "aguardando" | "simulado") => brl(pr.reduce((s, x) => s + x[k], 0));
    autoTable(doc, {
      startY: secao("Por rede", 40),
      head: [POR_REDE_CAB],
      body: pr.map((x) => [x.nome, String(x.entradas), brl(x.bruto), brl(x.liquido), brl(x.repassado), x.aguardando ? brl(x.aguardando) : "", x.simulado ? brl(x.simulado) : ""]),
      foot: [["Total", String(pr.reduce((s, x) => s + x.entradas, 0)), t("bruto"), t("liquido"), t("repassado"), t("aguardando"), t("simulado")]],
      headStyles: { fillColor: AZUL }, footStyles: { fillColor: [253, 234, 219], textColor: 20, fontStyle: "bold" },
      styles: { fontSize: 9 }, columnStyles: { 1: { halign: "center" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
    });
    for (const x of pr) {
      const ents = r.entradas.filter((e) => e.rede === x.rede);
      const idsEnt = new Set(ents.map((e) => e.id));
      const vindos = r.repasses.filter((p) => p.tipo === x.rede && !idsEnt.has(p.cobranca));
      if (!ents.length && !vindos.length) continue;
      if (!ents.length) {
        let y0 = fimY() + 26;
        if (y0 > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y0 = 40; }
        autoTable(doc, {
          startY: secao(`${x.nome} — repasses recebidos`, y0),
          head: [["Data", "Entrada (bruto)", "%", "Repasse", "Situação", "Observação"]],
          body: vindos.map((p) => [dataBR(p.data), brl(p.bruto), `${p.percentual}%`, brl(p.valor), statusRepasse(p.status), p.erro]),
          foot: [["Total", "", "", brl(vindos.reduce((t, p) => t + p.valor, 0)), "", ""]],
          headStyles: { fillColor: AZUL }, footStyles: { fillColor: [253, 234, 219], textColor: 20, fontStyle: "bold" },
          styles: { fontSize: 8, cellPadding: 3 }, columnStyles: { 1: { halign: "right" }, 3: { halign: "right" } },
        });
        continue;
      }
      const repDe = new Map(r.repasses.map((p) => [p.cobranca, p]));
      let y = fimY() + 26;
      if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 40; }
      autoTable(doc, {
        startY: secao(x.nome, y),
        head: [["Data", "Pagador", "Finalidade", "Forma", "Bruto", "Líquido", "Repasse", "Situação"]],
        body: ents.map((e) => {
          const p = repDe.get(e.id);
          return [dataBR(e.data), e.pagador, e.finalidade || e.descricao, e.forma, brl(e.bruto), brl(e.liquido),
            p ? brl(p.valor) : e.split ? brl(e.split) : "", p ? (p.tipo && p.tipo !== x.rede ? `${p.percentual}% p/ ${p.destino || "Primícias"}: ` : "") + statusRepasse(p.status) : e.split ? "Split no pagamento" : ""];
        }),
        foot: [["Total", "", "", "", brl(x.bruto), brl(x.liquido), brl(ents.reduce((t, e) => t + (repDe.get(e.id)?.valor ?? e.split ?? 0), 0)), ""]],
        headStyles: { fillColor: AZUL }, footStyles: { fillColor: [253, 234, 219], textColor: 20, fontStyle: "bold" },
        styles: { fontSize: 8, cellPadding: 3 }, columnStyles: { 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
      });
    }
  }

  doc.addPage();
  autoTable(doc, {
    startY: secao("Entradas", 40),
    head: [["Data", "Pagador", "Finalidade", "Forma", "Situação", "Bruto", "Taxa", "Líquido", "Split", "Destino"]],
    body: r.entradas.map((e) => [dataBR(e.data), e.pagador, e.finalidade || e.descricao, e.forma, e.situacao, brl(e.bruto), brl(e.taxa), brl(e.liquido), e.split ? brl(e.split) : "", e.destinoSplit]),
    foot: [["Total", "", "", "", "", brl(r.resumo.bruto), brl(r.resumo.taxas), brl(r.resumo.liquido), brl(r.entradas.reduce((t, e) => t + e.split, 0)), ""]],
    headStyles: { fillColor: AZUL }, footStyles: { fillColor: [253, 234, 219], textColor: 20, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 3 }, columnStyles: { 5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right" }, 8: { halign: "right" } },
  });

  let y = fimY() + 30;
  if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 40; }
  autoTable(doc, {
    startY: secao("Splits — Missões, Primícias e Redes", y),
    head: [["Data", "Destino", "Valor", "Situação", "Creditado em", "Cobrança"]],
    body: r.splits.length ? r.splits.map((s) => [dataBR(s.data), s.destino, brl(s.valor), statusSplit(s.status), dataBR(s.creditado), s.cobranca]) : [["Nenhum split no período", "", "", "", "", ""]],
    foot: [["Total", `Missões ${brl(r.resumo.splitMissoes)} · Primícias ${brl(r.resumo.splitPrimicias)}`, "", "", "", ""]],
    headStyles: { fillColor: AZUL }, footStyles: { fillColor: [253, 234, 219], textColor: 20, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 3 }, columnStyles: { 2: { halign: "right" } },
  });

  y = fimY() + 30;
  if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 40; }
  autoTable(doc, {
    startY: secao("Repasses: 45% para Primícias e Pix para Redes/Missões", y),
    head: [["Data", "Recebido (bruto)", "%", "Repasse", "Destino", "Situação", "Observação"]],
    body: r.repasses.length ? r.repasses.map((x) => [dataBR(x.data), brl(x.bruto), `${x.percentual}%`, brl(x.valor), x.destino || "Primícias", statusRepasse(x.status), x.erro]) : [["Nenhum repasse no período", "", "", "", "", "", ""]],
    foot: [["Total 45%", "", "", `Transferido ${brl(r.resumo.repasseTransferido)} · Aguardando ${brl(r.resumo.repasseAguardando)}`, "", "", ""]],
    headStyles: { fillColor: AZUL }, footStyles: { fillColor: [253, 234, 219], textColor: 20, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 3 }, columnStyles: { 1: { halign: "right" }, 3: { halign: "right" } },
  });

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(130);
    doc.text(`${r.igreja} · Relatório de recebimentos · página ${i} de ${n}`, 40, doc.internal.pageSize.getHeight() - 20);
  }
  doc.save(nomeArquivo(r, "pdf"));
}
