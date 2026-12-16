-- Etapa 1 · parte 3: próximos passos, projetos e ministérios cadastrados pelo Painel.
create table if not exists cartoes (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('passo', 'projeto', 'ministerio')),
  slug text not null,                      -- âncora no Participe (#escolinha)
  titulo text not null check (char_length(titulo) between 1 and 60),
  sub text check (char_length(sub) <= 140),
  texto text check (char_length(texto) <= 2000),
  icone text not null default 'Heart',
  fundo text,                              -- CSS do cartão (degradê); a foto, quando houver, fica por cima
  cor text check (cor ~ '^#[0-9a-fA-F]{6}$'),
  foto_url text,
  acao text not null default 'nenhuma' check (acao in ('nenhuma', 'pagina', 'whatsapp', 'link')),
  destino text check (char_length(destino) <= 500),   -- página (/celulas), mensagem do WhatsApp ou link
  doar text,                               -- propósito na tela Doar (missoes, oferta…)
  lider text check (char_length(lider) <= 80),
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (tipo, slug)
);
alter table cartoes enable row level security;
drop policy if exists cartoes_ler on cartoes;
create policy cartoes_ler on cartoes for select to anon, authenticated using (true);
drop policy if exists cartoes_admin on cartoes;
create policy cartoes_admin on cartoes for all to authenticated using (privado.is_admin()) with check (privado.is_admin());
create index if not exists cartoes_tipo_ordem on cartoes (tipo, ordem);

-- Textos dos títulos do Participe.
alter table config add column if not exists participe jsonb not null default '{
  "sub": "Encontre o seu próximo passo na {igreja}",
  "projetos_titulo": "Projetos da {igreja}",
  "projetos_sub": "Servimos a comunidade com amor e ações práticas",
  "ministerios_titulo": "Ministérios",
  "ministerios_sub": "Encontre um lugar para servir com os seus dons"
}'::jsonb;

-- O que estava fixo no código.
insert into cartoes (tipo, slug, titulo, sub, texto, icone, fundo, acao, destino, doar, ordem) values
('passo', 'celula', 'Encontre um PG', 'Pequenos Grupos, comunhão perto de você durante a semana.', null, 'Users', 'radial-gradient(120% 70% at 20% 0%, #ffe0b8 0%, transparent 55%), linear-gradient(180deg, #f39a52 0%, #cf5419 55%, #3d1504 100%)', 'pagina', '/celulas', null, 0),
('passo', 'batismo', 'Seja batizado', 'Dê o próximo passo na sua fé', null, 'Droplets', 'radial-gradient(120% 70% at 75% 0%, #d7ecff 0%, transparent 55%), linear-gradient(180deg, #6c9cc8 0%, #2a527c 55%, #0a1422 100%)', 'whatsapp', 'Olá! Quero me batizar na Eklésia. Como faço?', null, 1),
('passo', 'servir', 'Sirva num ministério', 'Use seus dons para abençoar pessoas', null, 'HandHelping', 'radial-gradient(120% 70% at 20% 0%, #fff1c9 0%, transparent 55%), linear-gradient(180deg, #f2c25e 0%, #c8781b 55%, #3e2105 100%)', 'whatsapp', 'Olá! Quero servir em um ministério da Eklésia.', null, 2),
('passo', 'oracao', 'Peça oração', 'A igreja ora com você', null, 'MessageCircleHeart', 'radial-gradient(120% 70% at 70% 0%, #ffe3ea 0%, transparent 55%), linear-gradient(180deg, #e99aae 0%, #b04867 55%, #3a0e1c 100%)', 'pagina', '/oracao', null, 3),
('passo', 'agenda', 'Agenda', 'Cultos, encontros e eventos', null, 'CalendarDays', 'radial-gradient(120% 70% at 20% 0%, #e6f5ec 0%, transparent 55%), linear-gradient(180deg, #7fbf9a 0%, #2f7350 55%, #0b2617 100%)', 'pagina', '/agenda', null, 4),
('passo', 'biblia', 'Bíblia e devocional', 'Uma palavra para cada dia', null, 'BookOpen', 'radial-gradient(120% 70% at 75% 0%, #efe2ff 0%, transparent 55%), linear-gradient(180deg, #a98bd6 0%, #5e3f93 55%, #1b0f2e 100%)', 'pagina', '/biblia', null, 5),
('projeto', 'escolinha', 'Escolinha comunitária', 'Educação e cuidado para as crianças da comunidade', 'A Escolinha comunitária da Eklésia acolhe crianças da comunidade com reforço escolar, valores cristãos e cuidado. Você pode ajudar como voluntário, doando material escolar ou contribuindo com o projeto.', 'GraduationCap', 'radial-gradient(120% 70% at 20% 0%, #fff3c4 0%, transparent 55%), linear-gradient(180deg, #f5c85a 0%, #c47f14 55%, #3b2603 100%)', 'whatsapp', 'Olá! Quero ajudar a Escolinha comunitária da Eklésia.', null, 0),
('projeto', 'casm', 'CASM', 'Centro de Apoio à Saúde da Mulher', 'O CASM – Centro de Apoio à Saúde da Mulher oferece acolhimento, orientação e cuidado para mulheres da comunidade. Profissionais de saúde e voluntárias são muito bem-vindos.', 'HeartPulse', 'radial-gradient(120% 70% at 75% 0%, #ffe0e8 0%, transparent 55%), linear-gradient(180deg, #f08aa6 0%, #c0335e 55%, #3d0a1a 100%)', 'whatsapp', 'Olá! Quero ajudar o CASM – Centro de Apoio à Saúde da Mulher.', null, 1),
('projeto', 'missoes', 'Missões', 'Vila Apaco e interior do Maranhão', 'Missões de evangelismo e ajuda social na comunidade da Vila Apaco e no interior do Maranhão: cultos, distribuição de alimentos, atendimento e discipulado. Vá conosco, ore e contribua.', 'Globe2', 'radial-gradient(120% 70% at 20% 0%, #dcffef 0%, transparent 55%), linear-gradient(180deg, #5fcf9e 0%, #1f7d55 55%, #05261a 100%)', 'whatsapp', 'Olá! Quero participar das missões da Eklésia.', 'missoes', 2)
on conflict (tipo, slug) do nothing;

-- Cor de base (a do meio do degradê) para o seletor do Painel.
update cartoes set cor = substring(fundo from 'linear-gradient\(180deg, #[0-9a-fA-F]{6} 0%, (#[0-9a-fA-F]{6}) 55%') where cor is null and fundo is not null;
