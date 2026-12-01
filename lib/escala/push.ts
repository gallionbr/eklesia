// Envio de notificações (Web Push) para os aparelhos de um membro. Só servidor.
import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

let pronto: boolean | null = null;
function configurar() {
  if (pronto !== null) return pronto;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  pronto = !!(pub && priv);
  if (pronto) webpush.setVapidDetails("https://eklesia.international", pub!, priv!);
  return pronto;
}

export interface Notificacao { titulo: string; corpo: string; url?: string; tag?: string }

/** Envia para todos os aparelhos de cada pessoa. Devolve quantos aparelhos receberam. */
export async function notificar(db: SupabaseClient, userIds: string[], n: Notificacao): Promise<number> {
  if (!configurar() || !userIds.length) return 0;
  const { data } = await db.from("push_inscricoes").select("endpoint, p256dh, auth").in("user_id", [...new Set(userIds)]);
  const subs = (data || []) as { endpoint: string; p256dh: string; auth: string }[];
  const corpo = JSON.stringify({ title: n.titulo, body: n.corpo, url: n.url || "/escala", tag: n.tag });
  let ok = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, corpo, { TTL: 86400 });
      ok++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await db.from("push_inscricoes").delete().eq("endpoint", s.endpoint);   // aparelho saiu
    }
  }));
  return ok;
}
