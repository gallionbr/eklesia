-- Relatório de cada encontro de visita: data e hora, quem acompanhou e o relato.
-- Uma pessoa pode ser visitada várias vezes; o histórico fica ligado à ficha (que vira
-- o cadastro de membro quando a pessoa toma a decisão por Cristo).
create table if not exists evangelismo_visitas (
  id uuid primary key default gen_random_uuid(),
  ficha_id uuid not null references evangelismo_fichas(id) on delete cascade,
  visita_em timestamptz not null,
  acompanhantes_ids uuid[] not null default '{}',
  acompanhantes text not null check (char_length(acompanhantes) between 1 and 300),
  relato text not null check (char_length(relato) between 3 and 4000),
  criado_por uuid references profiles(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists evangelismo_visitas_ficha on evangelismo_visitas (ficha_id, visita_em desc);

alter table evangelismo_visitas enable row level security;
create policy visitas_lideres on evangelismo_visitas for all to authenticated
  using (privado.is_lider()) with check (privado.is_lider());
revoke all on evangelismo_visitas from anon;
