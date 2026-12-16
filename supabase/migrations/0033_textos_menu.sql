-- Etapa 1 · parte 6: menu de baixo e títulos/frases das páginas (config.textos). Vazio = padrão do código.
alter table config add column if not exists textos jsonb;
