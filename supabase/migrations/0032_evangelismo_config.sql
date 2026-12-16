-- Etapa 1 · parte 5: página do evangelismo editável (textos, mapa, convite, PDF, setores).
-- O conteúdo fica em config.evangelismo; vazio = o padrão que estava no código.
alter table config add column if not exists evangelismo jsonb;
-- Até 12 setores (antes, 6).
alter table evangelismo_fichas drop constraint if exists evangelismo_fichas_setor_check;
alter table evangelismo_fichas add constraint evangelismo_fichas_setor_check check (setor between 0 and 12);
-- PDF do material de evangelismo no bucket de mídia (SVG continua fora: pode carregar script).
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm','application/pdf'] where id = 'midia';
