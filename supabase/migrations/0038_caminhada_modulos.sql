-- Caminhada: cursos organizados em módulos e aulas.
create table if not exists trilha_modulos (
  id uuid primary key default gen_random_uuid(),
  etapa_id uuid not null references trilha_etapas(id) on delete cascade,
  ordem int not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  descricao text check (char_length(descricao) <= 600),
  criado_em timestamptz not null default now()
);
create index if not exists trilha_modulos_etapa on trilha_modulos (etapa_id, ordem);
-- Apagar um módulo não apaga as aulas: elas ficam "sem módulo".
alter table trilha_aulas add column if not exists modulo_id uuid references trilha_modulos(id) on delete set null;
create index if not exists trilha_aulas_modulo on trilha_aulas (modulo_id);
alter table trilha_modulos enable row level security;
drop policy if exists trilha_modulos_ler on trilha_modulos;
drop policy if exists trilha_modulos_prof on trilha_modulos;
create policy trilha_modulos_ler on trilha_modulos for select to authenticated using (privado.e_membro() or privado.e_professor());
create policy trilha_modulos_prof on trilha_modulos for all to authenticated using (privado.e_professor()) with check (privado.e_professor());
grant select, insert, update, delete on trilha_modulos to authenticated;
notify pgrst, 'reload schema';
