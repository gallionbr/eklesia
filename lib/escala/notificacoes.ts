"use client";
// Ativa as notificações deste aparelho (Web Push). No iPhone, só funciona com o app
// instalado na tela de início (Safari → Compartilhar → Adicionar à Tela de Início), iOS 16.4+.
import { sb } from "@/lib/supabase";

export type EstadoNotif = "ativo" | "desligado" | "bloqueado" | "instalar" | "sem_suporte";

const chave = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalado = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

function paraBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function token() {
  const { data } = await sb().auth.getSession();
  return data.session?.access_token || "";
}

export async function estadoNotificacoes(): Promise<EstadoNotif> {
  if (typeof window === "undefined") return "sem_suporte";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return ehIOS() && !instalado() ? "instalar" : "sem_suporte";
  }
  if (Notification.permission === "denied") return "bloqueado";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "ativo" : "desligado";
}

export async function ativarNotificacoes(): Promise<EstadoNotif> {
  const atual = await estadoNotificacoes();
  if (atual === "instalar" || atual === "sem_suporte" || atual === "bloqueado") return atual;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "bloqueado" : "desligado";
  const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(chave()) }));
  const r = await fetch("/api/push/inscrever", {
    method: "POST", headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || "Não foi possível ativar.");
  return "ativo";
}
