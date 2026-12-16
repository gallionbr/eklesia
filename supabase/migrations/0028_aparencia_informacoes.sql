-- Painel → Igreja: aparência (nome curto, logotipo, ícone do app, cores) e mais informações
-- de contato, para o app não depender de nada fixo no código (base para atender outras igrejas).
alter table config add column if not exists nome_curto text check (char_length(nome_curto) <= 30);
alter table config add column if not exists logo_url text;
alter table config add column if not exists icone_url text;
alter table config add column if not exists icone_fundo text not null default '#faf6ec' check (icone_fundo ~ '^#[0-9a-fA-F]{6}$');
alter table config add column if not exists cor_primaria text not null default '#c94a14' check (cor_primaria ~ '^#[0-9a-fA-F]{6}$');
alter table config add column if not exists cor_primaria_escuro text check (cor_primaria_escuro ~ '^#[0-9a-fA-F]{6}$');
alter table config add column if not exists email_contato text check (char_length(email_contato) <= 160);
alter table config add column if not exists facebook text check (char_length(facebook) <= 200);
alter table config add column if not exists site text check (char_length(site) <= 200);
alter table config add column if not exists paypal_email text check (char_length(paypal_email) <= 160);
alter table config add column if not exists cnpj text check (char_length(cnpj) <= 20);

-- Valores atuais da Eklésia (o que estava fixo no código).
update config set
  nome_curto = coalesce(nome_curto, 'Eklésia'),
  cor_primaria_escuro = coalesce(cor_primaria_escuro, '#f07a3a'),
  paypal_email = coalesce(paypal_email, 'call@eklesia.international'),
  cnpj = coalesce(cnpj, '24.564.837/0001-21')
where id = 1;
