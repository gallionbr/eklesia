-- Visitas do evangelismo: quem vai visitar passa a ser escolhido entre os líderes cadastrados
-- (um ou mais), e cada um recebe notificação ao ser escolhido e no dia da visita.
alter table evangelismo_fichas add column if not exists visita_resp_ids uuid[] not null default '{}';
alter table evangelismo_fichas add column if not exists visita_lembrete_em timestamptz;
