-- Setor 0 = "Outro": casas fora dos 6 setores (outro bairro ou além dos 500 m).
alter table evangelismo_fichas drop constraint if exists evangelismo_fichas_setor_check;
alter table evangelismo_fichas add constraint evangelismo_fichas_setor_check check (setor between 0 and 6);
