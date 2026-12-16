-- 1) App aberto para visitantes (sem login): leitura do conteúdo que um membro comum vê.
-- 2) Membro / Não membro no cadastro, data de decisão (aceitou a Cristo).
-- 3) Ficha do evangelismo pode virar membro (e-mail, data de decisão, usuário criado).

-- 1) Leitura pública
create policy avisos_publico on avisos for select to anon using (true);
create policy campanhas_publico on campanhas for select to anon using (ativa);
create policy celulas_publico on celulas for select to anon using (ativa);
create policy config_publico on config for select to anon using (true);
create policy devocionais_publico on devocionais for select to anon using (true);
create policy eventos_publico on eventos for select to anon using (true);
create policy posts_publico on posts for select to anon using (true);
create policy amens_publico on post_amens for select to anon using (true);
create policy coment_publico on post_comentarios for select to anon using (true);
create policy pedidos_publico on pedidos_oracao for select to anon using (publico);
create policy stories_publico on stories for select to anon using (expira_em is null or expira_em > now());
grant execute on function public.inscritos_por_evento() to anon;
grant execute on function public.oracoes_por_pedido() to anon;

-- 2) Membro / Não membro e data de decisão
alter table profiles add column if not exists vinculo text not null default 'membro'
  check (vinculo in ('membro', 'nao_membro'));
alter table profiles add column if not exists data_decisao date;

create or replace function privado.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, nome, email, papel, vinculo, telefone, data_decisao)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    case when exists (select 1 from profiles where papel = 'admin') then 'membro'::papel else 'admin'::papel end,
    case when new.raw_user_meta_data->>'vinculo' = 'nao_membro' then 'nao_membro' else 'membro' end,
    nullif(new.raw_user_meta_data->>'telefone', ''),
    case when (new.raw_user_meta_data->>'data_decisao') ~ '^\d{4}-\d{2}-\d{2}$' then (new.raw_user_meta_data->>'data_decisao')::date end
  );
  return new;
end $$;

-- Papel: só administrador. Vínculo e data de decisão: a própria pessoa (ex.: não membro que se torna membro
-- no cadastro), líderes, administradores e o servidor.
create or replace function privado.proteger_papel() returns trigger
language plpgsql security definer set search_path = public, privado as $$
begin
  if new.papel is distinct from old.papel and not is_admin() and auth.uid() is not null then
    raise exception 'Somente administradores podem alterar papéis';
  end if;
  if (new.vinculo is distinct from old.vinculo or new.data_decisao is distinct from old.data_decisao)
     and auth.uid() is not null and auth.uid() <> old.id and not is_lider() then
    raise exception 'Somente a liderança pode alterar o vínculo de outra pessoa';
  end if;
  return new;
end $$;

-- 3) Ficha → membro
alter table evangelismo_fichas add column if not exists email text check (char_length(email) <= 160);
alter table evangelismo_fichas add column if not exists membro boolean not null default false;
alter table evangelismo_fichas add column if not exists data_decisao date;
alter table evangelismo_fichas add column if not exists membro_user_id uuid references profiles(id) on delete set null;
