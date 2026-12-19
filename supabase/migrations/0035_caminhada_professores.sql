-- Caminhada: só professores (escolhidos pelo admin) e admins administram e aprovam.
create table if not exists trilha_professores (
  user_id uuid primary key references profiles(id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table trilha_professores enable row level security;
create policy trilha_prof_ler on trilha_professores for select to authenticated using (true);
create policy trilha_prof_admin on trilha_professores for all to authenticated using (privado.is_admin()) with check (privado.is_admin());

create or replace function privado.e_professor() returns boolean
language sql stable security definer set search_path = public as $$
  select privado.is_admin() or exists (select 1 from trilha_professores where user_id = auth.uid());
$$;

-- Conteúdo: professores e admins editam (apagar progresso das pessoas continua só com admin).
alter policy trilha_etapas_admin on trilha_etapas using (privado.e_professor()) with check (privado.e_professor());
alter policy trilha_aulas_admin on trilha_aulas using (privado.e_professor()) with check (privado.e_professor());
alter policy trilha_perguntas_admin on trilha_perguntas using (privado.e_professor()) with check (privado.e_professor());
alter policy trilha_etapas_ler on trilha_etapas using ((ativo and privado.e_membro()) or privado.e_professor());
alter policy trilha_aulas_ler on trilha_aulas using ((ativo and privado.e_membro()) or privado.e_professor());
-- Progresso dos outros: só professores e admins (antes: todos os líderes).
alter policy trilha_feitas_ler on trilha_aulas_feitas using (user_id = auth.uid() or privado.e_professor());
alter policy trilha_nivel_ler on trilha_nivel using (user_id = auth.uid() or privado.e_professor());
alter policy trilha_prog_ler on trilha_progresso using (user_id = auth.uid() or privado.e_professor());

-- PDF das aulas: professores podem enviar em posts/caminhada (líderes já podiam em posts/).
create policy midia_caminhada on storage.objects for insert to authenticated with check (
  bucket_id = 'midia' and (storage.foldername(name))[1] = 'posts' and (storage.foldername(name))[2] = 'caminhada' and privado.e_professor()
);

create or replace function public.trilha_decidir(aluno uuid, etapa uuid, aprovar boolean, observacao text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st text; ord int; eh_base boolean;
begin
  if not privado.e_professor() then raise exception 'Só professores e administradores.'; end if;
  select p.status, e.ordem, e.base into st, ord, eh_base from trilha_progresso p join trilha_etapas e on e.id = p.etapa_id
    where p.user_id = aluno and p.etapa_id = etapa;
  if st is null then raise exception 'Etapa não encontrada para esta pessoa.'; end if;
  if st not in ('aguardando', 'refazer', 'liberada', 'opcional') then raise exception 'Esta etapa já foi decidida.'; end if;
  update trilha_progresso set
    status = case when aprovar then 'aprovada' else 'refazer' end,
    decidida_em = now(), decidida_por = auth.uid(), obs = nullif(trim(observacao), ''), avisado_aluno_em = null
  where user_id = aluno and etapa_id = etapa;
  if aprovar then
    if eh_base then
      if not exists (select 1 from trilha_etapas e left join trilha_progresso p on p.etapa_id = e.id and p.user_id = aluno
                     where e.ativo and e.base and coalesce(p.status, '') <> 'aprovada') then
        perform privado.trilha_abrir_entrada(aluno);
      end if;
    else
      perform privado.trilha_liberar_proxima(aluno, ord);
    end if;
  end if;
  return jsonb_build_object('status', case when aprovar then 'aprovada' else 'refazer' end);
end $$;

create or replace function public.trilha_painel() returns table (
  user_id uuid, nome text, avatar_url text, etapa_id uuid, status text, enviada_em timestamptz,
  decidida_em timestamptz, obs text, aulas_feitas int, nivel text
)
language sql stable security definer set search_path = public as $$
  select p.user_id, pr.nome, pr.avatar_url, p.etapa_id, p.status, p.enviada_em, p.decidida_em, p.obs,
    (select count(*)::int from trilha_aulas_feitas f join trilha_aulas a on a.id = f.aula_id where f.user_id = p.user_id and a.etapa_id = p.etapa_id),
    n.nivel
  from trilha_progresso p join profiles pr on pr.id = p.user_id left join trilha_nivel n on n.user_id = p.user_id
  where privado.e_professor();
$$;
