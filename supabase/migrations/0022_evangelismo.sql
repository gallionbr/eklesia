-- Evangelismo de casa em casa (página pública /evangelismo).
-- Os trios preenchem a ficha no celular sem precisar de conta. A ficha entra pelo servidor
-- (/api/evangelismo/ficha, com service role): ninguém de fora lê nem altera fichas.
-- Líderes e administradores veem e acompanham as fichas; só administradores apagam.

create table if not exists evangelismo_fichas (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  setor smallint not null check (setor between 1 and 6),
  trio text check (char_length(trio) <= 120),
  rua text not null check (char_length(rua) between 2 and 160),
  quem text check (char_length(quem) <= 80),
  whatsapp text check (whatsapp ~ '^[0-9]{10,13}$'),
  pedido text check (char_length(pedido) <= 600),
  aceita_voltar boolean,
  consentiu boolean not null default false,
  convite_enviado boolean not null default false,
  status text not null default 'novo' check (status in ('novo', 'retorno_feito', 'nao_voltar')),
  obs_lideranca text check (char_length(obs_lideranca) <= 600),
  -- chave devolvida só para o aparelho que criou a ficha: permite marcar "convite enviado" depois.
  chave uuid not null default gen_random_uuid(),
  -- hash do IP (com sal), só para limitar envios em sequência; o IP não é guardado.
  origem_hash text,
  -- WhatsApp só com autorização da pessoa (LGPD).
  constraint evangelismo_zap_com_aceite check (whatsapp is null or consentiu)
);
create index if not exists evangelismo_fichas_criado on evangelismo_fichas (criado_em desc);
create index if not exists evangelismo_fichas_origem on evangelismo_fichas (origem_hash, criado_em);

alter table evangelismo_fichas enable row level security;

create policy evangelismo_ver on evangelismo_fichas for select to authenticated using (privado.is_lider());
create policy evangelismo_acompanhar on evangelismo_fichas for update to authenticated
  using (privado.is_lider()) with check (privado.is_lider());
create policy evangelismo_apagar on evangelismo_fichas for delete to authenticated using (privado.is_admin());

-- Ninguém insere pela API pública: a inserção é só do servidor (service role ignora o RLS).
revoke insert on evangelismo_fichas from anon, authenticated;
revoke all on evangelismo_fichas from anon;
