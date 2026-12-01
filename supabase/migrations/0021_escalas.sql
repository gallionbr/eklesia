-- Escalas: Palavra (pastores e líderes), Louvor (ministros de louvor) e Música (músicos).
-- Uma pessoa pode estar em mais de uma equipe (ex.: líder e músico). Avisos por notificação no celular.

-- Quem pode ser escalado em cada função. `detalhe` guarda o instrumento ou cargo (ex.: Teclado, Pastor).
create table if not exists equipe_escala (
  user_id uuid not null references profiles(id) on delete cascade,
  funcao text not null check (funcao in ('palavra', 'louvor', 'musico')),
  detalhe text check (char_length(detalhe) <= 40),
  criado_em timestamptz not null default now(),
  primary key (user_id, funcao)
);

create table if not exists escalas (
  id uuid primary key default gen_random_uuid(),
  inicio timestamptz not null,
  culto text not null default 'Culto' check (char_length(culto) between 1 and 80),
  funcao text not null check (funcao in ('palavra', 'louvor', 'musico')),
  user_id uuid not null references profiles(id) on delete cascade,
  tema text check (char_length(tema) <= 300),
  status text not null default 'escalado' check (status in ('escalado', 'confirmado', 'nao_posso')),
  resposta text check (char_length(resposta) <= 300),
  avisado_em timestamptz,
  lembrete_antes_em timestamptz,
  lembrete_dia_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists escalas_inicio on escalas (inicio);
create index if not exists escalas_user_inicio on escalas (user_id, inicio);

-- Aparelhos que aceitaram notificações (Web Push do app instalado).
create table if not exists push_inscricoes (
  endpoint text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
create index if not exists push_inscricoes_user on push_inscricoes (user_id);

create or replace function privado.na_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from equipe_escala where user_id = auth.uid());
$$;

alter table equipe_escala enable row level security;
alter table escalas enable row level security;
alter table push_inscricoes enable row level security;

create policy equipe_ver on equipe_escala for select to authenticated using (privado.na_equipe() or privado.is_admin());
create policy equipe_admin on equipe_escala for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create policy escalas_ver on escalas for select to authenticated using (user_id = auth.uid() or privado.na_equipe() or privado.is_admin());
create policy escalas_admin on escalas for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create policy push_proprio on push_inscricoes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Escala com nomes e fotos, para a equipe e a administração.
create or replace function public.escala_periodo(de timestamptz, ate timestamptz)
returns table (id uuid, inicio timestamptz, culto text, funcao text, user_id uuid, tema text, status text, resposta text,
               nome text, avatar_url text, detalhe text)
language sql stable security definer set search_path = public as $$
  select e.id, e.inicio, e.culto, e.funcao, e.user_id, e.tema, e.status, e.resposta, p.nome, p.avatar_url, q.detalhe
  from escalas e join profiles p on p.id = e.user_id
  left join equipe_escala q on q.user_id = e.user_id and q.funcao = e.funcao
  where e.inicio >= de and e.inicio < ate and (privado.na_equipe() or privado.is_admin() or e.user_id = auth.uid())
  order by e.inicio, array_position(array['palavra','louvor','musico'], e.funcao), p.nome;
$$;
grant execute on function public.escala_periodo(timestamptz, timestamptz) to authenticated;

-- Funções da própria pessoa (para abrir as áreas dela no app).
create or replace function public.minhas_funcoes() returns table (funcao text, detalhe text)
language sql stable security definer set search_path = public as $$
  select funcao, detalhe from equipe_escala where user_id = auth.uid();
$$;
grant execute on function public.minhas_funcoes() to authenticated;
