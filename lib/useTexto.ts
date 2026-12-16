"use client";
import { useAuth } from "./auth";
import { textoDe, type ChaveTexto } from "./textos";

/** Títulos e frases das páginas, com o que o Painel salvou (Painel → Textos). */
export function useTexto() {
  const { config } = useAuth();
  return (k: ChaveTexto, vars?: Record<string, string>) => textoDe(config, k, vars);
}
