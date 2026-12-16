-- Etapa 1 · parte 2: Início, banners e vídeos editáveis pelo Painel.

-- Tipos de vídeo (abas do Assistir): cada um com as palavras que, no título, colocam o vídeo nele.
-- A ordem conta: o primeiro tipo que bater fica com o vídeo.
alter table config add column if not exists video_tipos jsonb not null default '[
  {"id":"missoes","rotulo":"Missões","palavras":["missao","missoes","missionari"]},
  {"id":"culto","rotulo":"Cultos","palavras":["ao vivo","culto","live"],"transmissoes":true},
  {"id":"louvor","rotulo":"Louvor","palavras":["louvor","musica","clipe","worship","cover","cantata","ministerio de louvor"]},
  {"id":"mensagem","rotulo":"Mensagens","palavras":["-","prega","ministra","palavra","mensagem","estudo","serie","congresso","conferencia","devocional"]}
]'::jsonb;

-- Início: destaque (quantas mensagens, qual tipo fica de fora) e seções (ordem, título, visível).
alter table config add column if not exists inicio jsonb not null default '{
  "destaque":{"videos":3,"excluir":["culto"],"rotulo":"Mensagem"},
  "secoes":[
    {"id":"escala","titulo":"Minha próxima escala","visivel":true},
    {"id":"agenda","titulo":"Esta semana","visivel":true},
    {"id":"aniversariantes","titulo":"Aniversariantes","visivel":true},
    {"id":"passos","titulo":"Seu próximo passo","visivel":true},
    {"id":"mensagens","titulo":"Mensagens","visivel":true},
    {"id":"novidades","titulo":"Novidades","visivel":true},
    {"id":"projetos","titulo":"Projetos da {igreja}","visivel":true},
    {"id":"visite","titulo":"Visite-nos","visivel":true}
  ]
}'::jsonb;

-- Banners do destaque da Início.
create table if not exists banners (
  id uuid primary key default gen_random_uuid(),
  imagem_url text not null,
  titulo text check (char_length(titulo) <= 120),
  rotulo text check (char_length(rotulo) <= 40),
  link text check (char_length(link) <= 500),
  botao text check (char_length(botao) <= 30),
  ordem int not null default 0,
  ativo boolean not null default true,
  inicio timestamptz,
  fim timestamptz,
  criado_em timestamptz not null default now()
);
alter table banners enable row level security;
drop policy if exists banners_ler on banners;
create policy banners_ler on banners for select to anon, authenticated using (true);
drop policy if exists banners_admin on banners;
create policy banners_admin on banners for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create index if not exists banners_ordem on banners (ordem);

-- O hífen da regra "Tema - Pregador" é guardado como "-" (fica legível no Painel).
update config set video_tipos = replace(video_tipos::text, '" - "', '"-"')::jsonb where id = 1;
