"use client";
// Endereço antigo: agora é /caminhada/painel.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Aprovar() {
  const router = useRouter();
  useEffect(() => { router.replace("/caminhada/painel"); }, [router]);
  return null;
}
