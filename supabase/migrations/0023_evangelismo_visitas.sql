-- Área "Visitas" (líderes e administradores): pessoas evangelizadas que aceitaram nova visita.
-- A liderança agenda a visita (data, hora e responsável), marca como feita e anota o que aconteceu.
alter table evangelismo_fichas add column if not exists visita_em timestamptz;
alter table evangelismo_fichas add column if not exists visita_resp text check (char_length(visita_resp) <= 120);
alter table evangelismo_fichas add column if not exists visitado_em timestamptz;
alter table evangelismo_fichas drop constraint if exists evangelismo_fichas_status_check;
alter table evangelismo_fichas add constraint evangelismo_fichas_status_check
  check (status in ('novo', 'agendado', 'retorno_feito', 'nao_voltar'));
create index if not exists evangelismo_fichas_visita on evangelismo_fichas (status, visita_em);
