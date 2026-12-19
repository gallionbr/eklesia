-- Caminhada: trilha de cursos (etapas → aulas), teste de nível bíblico, progresso e aprovação por líderes.
-- Quem escreve o progresso: só as funções abaixo (security definer). O app lê o que é da pessoa;
-- líderes e admins leem tudo. O gabarito do teste nunca sai do banco.

create table if not exists trilha_etapas (
  id uuid primary key default gen_random_uuid(),
  ordem int not null default 0,
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  titulo text not null check (char_length(titulo) between 1 and 60),
  sub text check (char_length(sub) <= 140),
  descricao text check (char_length(descricao) <= 4000),
  icone text not null default 'BookOpen',
  cor text not null default '#cf5419' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  base boolean not null default false,       -- para todos, liberada desde o começo (ex.: Conhecendo a igreja)
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists trilha_aulas (
  id uuid primary key default gen_random_uuid(),
  etapa_id uuid not null references trilha_etapas(id) on delete cascade,
  ordem int not null default 0,
  titulo text not null check (char_length(titulo) between 1 and 120),
  texto text check (char_length(texto) <= 60000),
  video_url text check (char_length(video_url) <= 500),
  pdf_url text check (char_length(pdf_url) <= 500),
  minutos int check (minutos between 1 and 600),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists trilha_aulas_etapa on trilha_aulas (etapa_id, ordem);

-- Perguntas do teste de nível (só admins leem a tabela; o app recebe as perguntas sem a resposta).
create table if not exists trilha_perguntas (
  id uuid primary key default gen_random_uuid(),
  ordem int not null default 0,
  pergunta text not null check (char_length(pergunta) between 3 and 400),
  opcoes jsonb not null check (jsonb_typeof(opcoes) = 'array' and jsonb_array_length(opcoes) between 2 and 6),
  correta int not null check (correta >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists trilha_nivel (
  user_id uuid primary key references profiles(id) on delete cascade,
  nivel text not null check (nivel in ('iniciante', 'intermediario', 'avancado')),
  acertos int not null default 0,
  total int not null default 0,
  entrada_id uuid references trilha_etapas(id) on delete set null,   -- etapa sugerida pelo teste
  feito_em timestamptz not null default now()
);

create table if not exists trilha_aulas_feitas (
  user_id uuid not null references profiles(id) on delete cascade,
  aula_id uuid not null references trilha_aulas(id) on delete cascade,
  feita_em timestamptz not null default now(),
  primary key (user_id, aula_id)
);

create table if not exists trilha_progresso (
  user_id uuid not null references profiles(id) on delete cascade,
  etapa_id uuid not null references trilha_etapas(id) on delete cascade,
  -- liberada = em andamento; opcional = antes da sugerida (aberta, para quem quiser revisar)
  status text not null check (status in ('liberada', 'aguardando', 'aprovada', 'refazer', 'opcional')),
  liberada_em timestamptz not null default now(),
  enviada_em timestamptz,
  decidida_em timestamptz,
  decidida_por uuid references profiles(id) on delete set null,
  obs text check (char_length(obs) <= 600),
  avisado_lideres_em timestamptz,
  avisado_aluno_em timestamptz,
  primary key (user_id, etapa_id)
);
create index if not exists trilha_progresso_status on trilha_progresso (status);

-- Regras do teste e por onde cada nível começa (Painel → Caminhada).
alter table config add column if not exists trilha jsonb not null default '{
  "faixas": {"intermediario": 40, "avancado": 75},
  "entrada": {"iniciante": "recem-nascidos", "intermediario": "escola-de-discipulado", "avancado": "escola-de-discipulado"},
  "intro": "A caminhada é o seu passo a passo de crescimento na fé e na igreja. Comece pelo teste de nível: ele mostra por onde você começa."
}'::jsonb;

-- Só membros da igreja (vínculo "membro") e a liderança usam a Caminhada.
create or replace function privado.e_membro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and (vinculo = 'membro' or papel in ('lider', 'admin')));
$$;
create or replace function privado.exigir_membro() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not privado.e_membro() then raise exception 'A Caminhada é para membros da igreja.'; end if;
end $$;

alter table trilha_etapas enable row level security;
alter table trilha_aulas enable row level security;
alter table trilha_perguntas enable row level security;
alter table trilha_nivel enable row level security;
alter table trilha_aulas_feitas enable row level security;
alter table trilha_progresso enable row level security;

create policy trilha_etapas_ler on trilha_etapas for select to authenticated using ((ativo and privado.e_membro()) or privado.is_admin());
create policy trilha_etapas_admin on trilha_etapas for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create policy trilha_aulas_ler on trilha_aulas for select to authenticated using ((ativo and privado.e_membro()) or privado.is_admin());
create policy trilha_aulas_admin on trilha_aulas for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create policy trilha_perguntas_admin on trilha_perguntas for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create policy trilha_nivel_ler on trilha_nivel for select to authenticated using (user_id = auth.uid() or privado.is_lider());
create policy trilha_nivel_admin on trilha_nivel for delete to authenticated using (privado.is_admin());
create policy trilha_feitas_ler on trilha_aulas_feitas for select to authenticated using (user_id = auth.uid() or privado.is_lider());
create policy trilha_feitas_admin on trilha_aulas_feitas for delete to authenticated using (privado.is_admin());
create policy trilha_prog_ler on trilha_progresso for select to authenticated using (user_id = auth.uid() or privado.is_lider());
create policy trilha_prog_admin on trilha_progresso for delete to authenticated using (privado.is_admin());

-- Libera a próxima etapa (não-base, ativa) depois de `ordem`, se ainda não houver registro.
create or replace function privado.trilha_liberar_proxima(u uuid, depois int) returns void
language plpgsql security definer set search_path = public as $$
declare prox uuid;
begin
  select id into prox from trilha_etapas where ativo and not base and ordem > depois order by ordem limit 1;
  if prox is not null then
    insert into trilha_progresso (user_id, etapa_id, status) values (u, prox, 'liberada')
    on conflict (user_id, etapa_id) do update set status = 'liberada', liberada_em = now()
      where trilha_progresso.status = 'opcional';
  end if;
end $$;

-- Depois do "Conhecendo" (obrigatório): abre a etapa sugerida pelo teste e deixa as anteriores abertas (opcionais).
create or replace function privado.trilha_abrir_entrada(u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ent record;
begin
  select e.id, e.ordem into ent from trilha_nivel n join trilha_etapas e on e.id = n.entrada_id where n.user_id = u and e.ativo;
  if ent.id is null then
    select id, ordem into ent from trilha_etapas where ativo and not base order by ordem limit 1;
  end if;
  if ent.id is null then return; end if;
  insert into trilha_progresso (user_id, etapa_id, status)
    select u, id, 'opcional' from trilha_etapas where ativo and not base and ordem < ent.ordem
  on conflict do nothing;
  insert into trilha_progresso (user_id, etapa_id, status) values (u, ent.id, 'liberada')
  on conflict (user_id, etapa_id) do update set status = 'liberada', liberada_em = now() where trilha_progresso.status = 'opcional';
end $$;

-- Perguntas do teste, sem a resposta certa.
create or replace function public.trilha_teste() returns table (id uuid, pergunta text, opcoes jsonb)
language sql stable security definer set search_path = public as $$
  select id, pergunta, opcoes from trilha_perguntas where ativo and privado.e_membro() order by ordem, criado_em;
$$;

-- Corrige o teste, guarda o nível e libera as etapas por onde a pessoa começa.
-- respostas: {"<id da pergunta>": <índice escolhido>}. Sem respostas = "começar do início".
create or replace function public.trilha_enviar_teste(respostas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  cfg jsonb;
  ac int := 0; tot int := 0; pct numeric := 0;
  nv text; entrada_slug text; entrada record;
begin
  perform privado.exigir_membro();
  if exists (select 1 from trilha_nivel where user_id = u) then
    select jsonb_build_object('nivel', nivel, 'acertos', acertos, 'total', total, 'repetido', true) into cfg from trilha_nivel where user_id = u;
    return cfg;
  end if;
  select coalesce(trilha, '{}'::jsonb) into cfg from config where id = 1;
  if respostas is not null and jsonb_typeof(respostas) = 'object' then
    select count(*), count(*) filter (where (respostas ->> p.id::text) ~ '^\d+$' and (respostas ->> p.id::text)::int = p.correta)
      into tot, ac from trilha_perguntas p where p.ativo;
  end if;
  if tot > 0 then pct := ac * 100.0 / tot; end if;
  nv := case
    when tot > 0 and pct >= coalesce((cfg #>> '{faixas,avancado}')::numeric, 75) then 'avancado'
    when tot > 0 and pct >= coalesce((cfg #>> '{faixas,intermediario}')::numeric, 40) then 'intermediario'
    else 'iniciante' end;
  -- Etapa sugerida para o nível (ou a primeira da sequência).
  entrada_slug := cfg #>> array['entrada', nv];
  select id, ordem, titulo, slug into entrada from trilha_etapas where ativo and not base and slug = entrada_slug;
  if entrada.id is null then
    select id, ordem, titulo, slug into entrada from trilha_etapas where ativo and not base order by ordem limit 1;
  end if;
  insert into trilha_nivel (user_id, nivel, acertos, total, entrada_id) values (u, nv, ac, tot, entrada.id);

  -- Primeiro, o obrigatório para todos (ex.: Conhecendo a Eklésia). Sem etapa obrigatória, abre a sugerida já.
  if exists (select 1 from trilha_etapas where ativo and base) then
    insert into trilha_progresso (user_id, etapa_id, status)
      select u, id, 'liberada' from trilha_etapas where ativo and base
    on conflict do nothing;
  else
    perform privado.trilha_abrir_entrada(u);
  end if;
  return jsonb_build_object('nivel', nv, 'acertos', ac, 'total', tot, 'etapa', entrada.titulo, 'slug', entrada.slug);
end $$;

-- Marca a aula como feita; com todas as aulas feitas, a etapa vai para a aprovação dos líderes.
create or replace function public.trilha_concluir_aula(aula uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  et uuid; st text; feitas int; total int; novo text;
begin
  perform privado.exigir_membro();
  select etapa_id into et from trilha_aulas where id = aula and ativo;
  if et is null then raise exception 'Aula não encontrada.'; end if;
  select status into st from trilha_progresso where user_id = u and etapa_id = et;
  if st is null then raise exception 'Esta etapa ainda não foi liberada para você.'; end if;
  insert into trilha_aulas_feitas (user_id, aula_id) values (u, aula) on conflict do nothing;
  select count(*) filter (where f.aula_id is not null), count(*) into feitas, total
    from trilha_aulas a left join trilha_aulas_feitas f on f.aula_id = a.id and f.user_id = u
    where a.etapa_id = et and a.ativo;
  novo := st;
  if feitas >= total and st in ('liberada', 'refazer', 'opcional') then
    novo := 'aguardando';
    update trilha_progresso set status = 'aguardando', enviada_em = now(), avisado_lideres_em = null
      where user_id = u and etapa_id = et;
  end if;
  return jsonb_build_object('feitas', feitas, 'total', total, 'status', novo, 'mudou', novo <> st);
end $$;

-- Líder aprova (libera a próxima) ou pede para refazer, com uma observação.
create or replace function public.trilha_decidir(aluno uuid, etapa uuid, aprovar boolean, observacao text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st text; ord int; eh_base boolean;
begin
  if not privado.is_lider() then raise exception 'Só líderes e administradores.'; end if;
  select p.status, e.ordem, e.base into st, ord, eh_base from trilha_progresso p join trilha_etapas e on e.id = p.etapa_id
    where p.user_id = aluno and p.etapa_id = etapa;
  if st is null then raise exception 'Etapa não encontrada para esta pessoa.'; end if;
  if st not in ('aguardando', 'refazer', 'liberada', 'opcional') then raise exception 'Esta etapa já foi decidida.'; end if;
  update trilha_progresso set
    status = case when aprovar then 'aprovada' else 'refazer' end,
    decidida_em = now(), decidida_por = auth.uid(), obs = nullif(trim(observacao), ''), avisado_aluno_em = null
  where user_id = aluno and etapa_id = etapa;
  if aprovar then
    if eh_base then
      -- Obrigatórias todas aprovadas → abre o caminho sugerido pelo teste.
      if not exists (select 1 from trilha_etapas e left join trilha_progresso p on p.etapa_id = e.id and p.user_id = aluno
                     where e.ativo and e.base and coalesce(p.status, '') <> 'aprovada') then
        perform privado.trilha_abrir_entrada(aluno);
      end if;
    else
      perform privado.trilha_liberar_proxima(aluno, ord);
    end if;
  end if;
  return jsonb_build_object('status', case when aprovar then 'aprovada' else 'refazer' end);
end $$;

-- Quem pediu para refazer e já revisou as aulas manda de novo para aprovação.
create or replace function public.trilha_reenviar(etapa uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform privado.exigir_membro();
  update trilha_progresso set status = 'aguardando', enviada_em = now(), avisado_lideres_em = null
  where user_id = auth.uid() and etapa_id = etapa and status = 'refazer';
end $$;

-- Painel: progresso de todos, com nome e foto.
create or replace function public.trilha_painel() returns table (
  user_id uuid, nome text, avatar_url text, etapa_id uuid, status text, enviada_em timestamptz,
  decidida_em timestamptz, obs text, aulas_feitas int, nivel text
)
language sql stable security definer set search_path = public as $$
  select p.user_id, pr.nome, pr.avatar_url, p.etapa_id, p.status, p.enviada_em, p.decidida_em, p.obs,
    (select count(*)::int from trilha_aulas_feitas f join trilha_aulas a on a.id = f.aula_id where f.user_id = p.user_id and a.etapa_id = p.etapa_id),
    n.nivel
  from trilha_progresso p join profiles pr on pr.id = p.user_id left join trilha_nivel n on n.user_id = p.user_id
  where privado.is_lider();
$$;

revoke all on function public.trilha_teste() from public, anon;
revoke all on function public.trilha_enviar_teste(jsonb) from public, anon;
revoke all on function public.trilha_concluir_aula(uuid) from public, anon;
revoke all on function public.trilha_decidir(uuid, uuid, boolean, text) from public, anon;
revoke all on function public.trilha_reenviar(uuid) from public, anon;
revoke all on function public.trilha_painel() from public, anon;
grant execute on function public.trilha_teste() to authenticated;
grant execute on function public.trilha_enviar_teste(jsonb) to authenticated;
grant execute on function public.trilha_concluir_aula(uuid) to authenticated;
grant execute on function public.trilha_decidir(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.trilha_reenviar(uuid) to authenticated;
grant execute on function public.trilha_painel() to authenticated;

-- Etapas iniciais (as aulas entram pelo Painel).
insert into trilha_etapas (ordem, slug, titulo, sub, descricao, icone, cor, base) values
 (0, 'conhecendo-a-eklesia', 'Conhecendo a Eklésia', 'Como a igreja funciona, nossa história e no que cremos',
  'Para todos: membros novos, visitantes e quem já caminha conosco. Aqui você conhece a história da Eklésia, no que cremos e como a igreja funciona.', 'Church', '#cf5419', true),
 (1, 'recem-nascidos', 'Recém-nascidos', 'Os primeiros passos na fé',
  'Para quem está começando: o essencial da fé cristã, da salvação à vida com Deus no dia a dia.', 'Baby', '#2a527c', false),
 (2, 'escola-de-discipulado', 'Escola de Discipulado', 'Crescer como discípulo de Jesus',
  'Para firmar a fé e a vida cristã: a Palavra, a oração, a comunhão e o serviço.', 'BookOpen', '#2f7350', false),
 (3, 'escola-de-lideres', 'Escola de Líderes', 'Preparação para liderar e cuidar de pessoas',
  'Para quem foi chamado a liderar: caráter, cuidado das pessoas e multiplicação.', 'Flame', '#5e3f93', false)
on conflict (slug) do nothing;

-- Atalho "Caminhada" em primeiro lugar no "Seu próximo passo".
update cartoes set ordem = ordem + 1 where tipo = 'passo' and not exists (select 1 from cartoes where tipo = 'passo' and slug = 'caminhada');
insert into cartoes (tipo, slug, titulo, sub, icone, cor, fundo, acao, destino, ordem) values
 ('passo', 'caminhada', 'Sua caminhada', 'Cursos passo a passo: descubra por onde começar', 'Sparkles', '#c47f14',
  'radial-gradient(120% 70% at 20% 0%, #fff3c4 0%, transparent 55%), linear-gradient(180deg, #f5c85a 0%, #c47f14 55%, #3b2603 100%)',
  'pagina', '/caminhada', 0)
on conflict (tipo, slug) do nothing;

-- Teste de nível: rascunho para revisar no Painel (do básico ao avançado).
insert into trilha_perguntas (ordem, pergunta, opcoes, correta)
select * from (values
 (1, 'Quantos livros tem a Bíblia usada pelas igrejas evangélicas?', '["39","66","73","27"]'::jsonb, 1),
 (2, 'Quem construiu a arca, a pedido de Deus?', '["Moisés","Abraão","Noé","Davi"]'::jsonb, 2),
 (3, 'Qual é o primeiro livro da Bíblia?', '["Gênesis","Êxodo","Mateus","Salmos"]'::jsonb, 0),
 (4, 'Em que cidade Jesus nasceu?', '["Nazaré","Jerusalém","Cafarnaum","Belém"]'::jsonb, 3),
 (5, 'Quantos apóstolos Jesus escolheu?', '["7","12","10","70"]'::jsonb, 1),
 (6, 'Quem recebeu os Dez Mandamentos no monte Sinai?', '["Moisés","Josué","Elias","Arão"]'::jsonb, 0),
 (7, 'Quais são os quatro Evangelhos?', '["Atos, Romanos, Hebreus e Tiago","Mateus, Marcos, Lucas e João","Gênesis, Êxodo, Levítico e Números","Pedro, Paulo, Tiago e João"]'::jsonb, 1),
 (8, 'Quem escreveu a maior parte das cartas do Novo Testamento?', '["Pedro","João","Paulo","Tiago"]'::jsonb, 2),
 (9, 'Em qual livro está o Sermão do Monte na forma mais completa (capítulos 5 a 7)?', '["Lucas","João","Marcos","Mateus"]'::jsonb, 3),
 (10, 'Em qual carta Paulo lista o fruto do Espírito (amor, alegria, paz…)?', '["Gálatas","Efésios","Colossenses","Filipenses"]'::jsonb, 0),
 (11, 'O que significa "justificação pela fé" (Romanos 5:1)?', '["Ser declarado justo diante de Deus pela fé em Cristo","Tornar-se justo pelas boas obras","Ser batizado na igreja","Guardar todos os mandamentos"]'::jsonb, 0),
 (12, 'Qual rei de Judá fez uma grande reforma depois que o Livro da Lei foi achado no templo?', '["Ezequias","Salomão","Josias","Acabe"]'::jsonb, 2)
) as v(ordem, pergunta, opcoes, correta)
where not exists (select 1 from trilha_perguntas);
