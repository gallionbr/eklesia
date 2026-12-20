-- Quiz do dia: ranking com foto (os 10 que mais acertaram no mês ou no geral, mais a própria pessoa).
create or replace function public.quiz_ranking(periodo text default 'mes')
returns table (pos int, user_id uuid, nome text, avatar_url text, acertos int, eu boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare desde date := case when periodo = 'geral' then date '2000-01-01'
                           else date_trunc('month', privado.quiz_hoje())::date end;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  return query
  with t as (
    select r.user_id uid, count(*) filter (where r.acertou)::int ac, max(r.criado_em) ult
    from quiz_respostas r where r.dia >= desde group by r.user_id
  ), o as (
    select t.uid, t.ac, rank() over (order by t.ac desc)::int p,
           row_number() over (order by t.ac desc, t.ult asc) rn
    from t where t.ac > 0
  )
  select o.p, o.uid, pr.nome, pr.avatar_url, o.ac, o.uid = auth.uid()
  from o join profiles pr on pr.id = o.uid
  where o.rn <= 10 or o.uid = auth.uid()
  order by o.rn;
end $$;
revoke all on function public.quiz_ranking(text) from public, anon;
grant execute on function public.quiz_ranking(text) to authenticated;
notify pgrst, 'reload schema';
