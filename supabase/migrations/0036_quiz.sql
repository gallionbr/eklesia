-- Quiz do dia: 5 perguntas por dia (as mesmas para todos), correção no servidor, sequência de dias e XP.
create table if not exists quiz_perguntas (
  id uuid primary key default gen_random_uuid(),
  ordem int not null default 0,
  pergunta text not null check (char_length(pergunta) between 3 and 400),
  opcoes jsonb not null check (jsonb_typeof(opcoes) = 'array' and jsonb_array_length(opcoes) between 2 and 6),
  correta int not null check (correta >= 0),
  explicacao text check (char_length(explicacao) <= 600),
  referencia text check (char_length(referencia) <= 60),
  livro int check (livro between 0 and 65), cap int, vers int,
  nivel text not null default 'medio' check (nivel in ('facil', 'medio', 'dificil')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists quiz_dias (
  dia date primary key,
  perguntas uuid[] not null
);
create table if not exists quiz_respostas (
  user_id uuid not null references profiles(id) on delete cascade,
  dia date not null,
  pergunta_id uuid not null references quiz_perguntas(id) on delete cascade,
  escolha int not null,
  acertou boolean not null,
  criado_em timestamptz not null default now(),
  primary key (user_id, dia, pergunta_id)
);
create index if not exists quiz_respostas_user on quiz_respostas (user_id, dia);

alter table quiz_perguntas enable row level security;
alter table quiz_dias enable row level security;
alter table quiz_respostas enable row level security;
create policy quiz_perguntas_prof on quiz_perguntas for all to authenticated using (privado.e_professor()) with check (privado.e_professor());
create policy quiz_respostas_ler on quiz_respostas for select to authenticated using (user_id = auth.uid() or privado.e_professor());

create or replace function privado.quiz_hoje() returns date language sql stable as $$
  select (now() at time zone 'America/Fortaleza')::date;
$$;

-- Sorteia (uma vez por dia) 5 perguntas: 2 fáceis, 2 médias e 1 difícil, evitando as dos últimos 20 dias.
create or replace function privado.quiz_sortear(d date) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; recentes uuid[];
begin
  select perguntas into ids from quiz_dias where dia = d;
  if ids is not null then return ids; end if;
  select coalesce(array_agg(x), '{}') into recentes from quiz_dias, unnest(perguntas) x where dia >= d - 20 and dia < d;
  with cand as (
    select id, nivel, row_number() over (partition by nivel order by (id = any(recentes)), md5(id::text || d::text)) rn
    from quiz_perguntas where ativo
  ), escolha as (
    select id from cand where (nivel = 'facil' and rn <= 2) or (nivel = 'medio' and rn <= 2) or (nivel = 'dificil' and rn <= 1)
  )
  select array_agg(id order by md5(id::text || d::text)) into ids from escolha;
  if coalesce(array_length(ids, 1), 0) < 5 then
    select array_agg(id) into ids from (
      select id from quiz_perguntas where ativo order by (id = any(recentes)), md5(id::text || d::text) limit 5) t;
  end if;
  if ids is null then return '{}'; end if;
  insert into quiz_dias (dia, perguntas) values (d, ids) on conflict (dia) do nothing;
  select perguntas into ids from quiz_dias where dia = d;
  return ids;
end $$;

-- Perguntas de hoje; a resposta certa e a explicação só vêm depois de respondida.
create or replace function public.quiz_do_dia() returns table (
  ordem int, id uuid, pergunta text, opcoes jsonb, nivel text,
  escolha int, acertou boolean, correta int, explicacao text, referencia text, livro int, cap int, vers int
)
language plpgsql security definer set search_path = public as $$
declare d date := privado.quiz_hoje(); ids uuid[];
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  ids := privado.quiz_sortear(d);
  return query
    select k::int, p.id, p.pergunta, p.opcoes, p.nivel, r.escolha, r.acertou,
      case when r.pergunta_id is not null then p.correta end,
      case when r.pergunta_id is not null then p.explicacao end,
      case when r.pergunta_id is not null then p.referencia end,
      case when r.pergunta_id is not null then p.livro end,
      case when r.pergunta_id is not null then p.cap end,
      case when r.pergunta_id is not null then p.vers end
    from unnest(ids) with ordinality as u(pid, k)
    join quiz_perguntas p on p.id = u.pid
    left join quiz_respostas r on r.pergunta_id = p.id and r.user_id = auth.uid() and r.dia = d
    order by k;
end $$;

-- Responde uma pergunta de hoje (vale a primeira resposta).
create or replace function public.quiz_responder(pergunta uuid, escolha int) returns jsonb
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare d date := privado.quiz_hoje(); p record; r record;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not (pergunta = any(privado.quiz_sortear(d))) then raise exception 'Esta pergunta não é do quiz de hoje.'; end if;
  select * into p from quiz_perguntas q where q.id = pergunta;
  insert into quiz_respostas (user_id, dia, pergunta_id, escolha, acertou)
    values (auth.uid(), d, pergunta, escolha, escolha = p.correta)
  on conflict do nothing;
  select * into r from quiz_respostas x where x.user_id = auth.uid() and x.dia = d and x.pergunta_id = pergunta;
  return jsonb_build_object('acertou', r.acertou, 'escolha', r.escolha, 'correta', p.correta, 'explicacao', p.explicacao,
    'referencia', p.referencia, 'livro', p.livro, 'cap', p.cap, 'vers', p.vers);
end $$;

-- Placar da pessoa: sequência de dias jogados, acertos e o dia de hoje.
create or replace function public.quiz_resumo() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); d date := privado.quiz_hoje(); seq int := 0; dd date; res jsonb;
begin
  if u is null then return null; end if;
  dd := case when exists (select 1 from quiz_respostas where user_id = u and dia = d) then d else d - 1 end;
  while exists (select 1 from quiz_respostas where user_id = u and dia = dd) loop
    seq := seq + 1; dd := dd - 1;
  end loop;
  select jsonb_build_object(
    'sequencia', seq,
    'acertos', count(*) filter (where acertou),
    'respondidas', count(*),
    'dias', count(distinct dia),
    'hoje', count(*) filter (where dia = d),
    'hoje_acertos', count(*) filter (where dia = d and acertou)
  ) into res from quiz_respostas where user_id = u;
  return res;
end $$;

revoke all on function public.quiz_do_dia() from public, anon;
revoke all on function public.quiz_responder(uuid, int) from public, anon;
revoke all on function public.quiz_resumo() from public, anon;
grant execute on function public.quiz_do_dia() to authenticated;
grant execute on function public.quiz_responder(uuid, int) to authenticated;
grant execute on function public.quiz_resumo() to authenticated;

-- Banco inicial (referências conferidas na Bíblia Livre).
insert into quiz_perguntas (ordem, pergunta, opcoes, correta, explicacao, referencia, livro, cap, vers, nivel)
select * from (values
(1, 'Quem foi o primeiro homem criado por Deus?', '["Abraão", "Sete", "Noé", "Adão"]'::jsonb, 3, 'Deus formou o homem do pó da terra e soprou nele o fôlego de vida.', 'Gênesis 2:7', 0, 2, 7, 'facil'),
(2, 'Segundo os Dez Mandamentos, em quantos dias o SENHOR fez os céus e a terra, descansando no sétimo?', '["Seis", "Quarenta", "Cinco", "Sete"]'::jsonb, 0, 'Em seis dias o SENHOR fez os céus e a terra, e no sétimo descansou.', 'Êxodo 20:11', 1, 20, 11, 'facil'),
(3, 'Quem foi engolido por um grande peixe?', '["Jonas", "Elias", "Pedro", "Daniel"]'::jsonb, 0, 'Jonas fugiu da ordem de Deus e foi engolido por um grande peixe, onde ficou três dias e três noites.', 'Jonas 1:17', 31, 1, 17, 'facil'),
(4, 'Quem venceu o gigante Golias?', '["Jônatas", "Sansão", "Davi", "Saul"]'::jsonb, 2, 'Davi venceu Golias com uma funda e uma pedra, confiando no SENHOR.', '1 Samuel 17:50', 8, 17, 50, 'facil'),
(5, 'Qual era a profissão de Pedro e André quando Jesus os chamou?', '["Carpinteiros", "Pastores de ovelhas", "Cobradores de impostos", "Pescadores"]'::jsonb, 3, 'Jesus os viu lançando a rede ao mar, pois eram pescadores.', 'Mateus 4:18', 39, 4, 18, 'facil'),
(6, 'Qual discípulo traiu Jesus?', '["Tomé", "Pedro", "Judas Iscariotes", "Tiago"]'::jsonb, 2, 'Judas Iscariotes combinou com os chefes dos sacerdotes entregar Jesus por trinta moedas de prata.', 'Mateus 26:14-15', 39, 26, 14, 'facil'),
(7, 'Quem foi lançado na cova dos leões?', '["Samuel", "José", "Daniel", "Jeremias"]'::jsonb, 2, 'Daniel continuou orando ao seu Deus e foi lançado na cova dos leões, mas Deus o livrou.', 'Daniel 6:16', 26, 6, 16, 'facil'),
(8, 'Segundo o Evangelho de João, qual foi o primeiro sinal (milagre) de Jesus?', '["Transformar água em vinho", "Curar um cego", "Multiplicar pães e peixes", "Andar sobre as águas"]'::jsonb, 0, 'Em Caná da Galileia, Jesus transformou água em vinho: foi o primeiro dos seus sinais.', 'João 2:11', 42, 2, 11, 'facil'),
(9, 'Quem foi vendido como escravo pelos próprios irmãos?', '["Benjamim", "José", "Moisés", "Davi"]'::jsonb, 1, 'Os irmãos de José o venderam aos ismaelitas por vinte peças de prata.', 'Gênesis 37:28', 0, 37, 28, 'facil'),
(10, 'Quantos dias e noites choveu no dilúvio?', '["Cem", "Sete", "Quarenta", "Doze"]'::jsonb, 2, 'Houve chuva sobre a terra quarenta dias e quarenta noites.', 'Gênesis 7:12', 0, 7, 12, 'facil'),
(11, 'Que mar Deus abriu para o povo de Israel atravessar?', '["O mar Mediterrâneo", "O mar Vermelho", "O mar da Galileia", "O mar Morto"]'::jsonb, 1, 'Moisés estendeu a mão sobre o mar, e o SENHOR fez o povo passar em seco.', 'Êxodo 14:21-22', 1, 14, 21, 'facil'),
(12, 'Quem foi a mãe de Jesus?', '["Ana", "Marta", "Maria", "Isabel"]'::jsonb, 2, 'O anjo Gabriel anunciou a Maria que ela daria à luz um filho e o chamaria Jesus.', 'Lucas 1:30-31', 41, 1, 31, 'facil'),
(13, 'Quem batizou Jesus no rio Jordão?', '["João Batista", "Elias", "Pedro", "André"]'::jsonb, 0, 'Jesus veio da Galileia ao Jordão para ser batizado por João.', 'Mateus 3:13', 39, 3, 13, 'facil'),
(14, 'Qual salmo começa com "O SENHOR é meu pastor"?', '["Salmo 119", "Salmo 91", "Salmo 1", "Salmo 23"]'::jsonb, 3, '"O SENHOR é meu pastor, nada me faltará."', 'Salmos 23:1', 18, 23, 1, 'facil'),
(15, 'Quem Deus chamou para tirar o povo de Israel do Egito?', '["Arão", "Abraão", "Josué", "Moisés"]'::jsonb, 3, 'Deus falou a Moisés na sarça ardente e o enviou ao faraó.', 'Êxodo 3:10', 1, 3, 10, 'facil'),
(16, 'Em que cidade Jesus nasceu?', '["Belém", "Nazaré", "Jerusalém", "Cafarnaum"]'::jsonb, 0, 'Jesus nasceu em Belém da Judeia, nos dias do rei Herodes.', 'Mateus 2:1', 39, 2, 1, 'facil'),
(17, 'Quem pediu ao Senhor para andar sobre as águas ao encontro de Jesus?', '["Pedro", "João", "André", "Tomé"]'::jsonb, 0, 'Pedro desceu do barco e andou sobre as águas para ir até Jesus.', 'Mateus 14:29', 39, 14, 29, 'facil'),
(18, 'Quantas vezes Pedro negou Jesus antes de o galo cantar?', '["Duas", "Uma", "Sete", "Três"]'::jsonb, 3, 'Jesus tinha dito: "Antes que o galo cante, tu me negarás três vezes".', 'Mateus 26:75', 39, 26, 75, 'facil'),
(19, 'Qual é o versículo que diz: "Porque Deus amou o mundo de tal maneira, que deu o seu Filho unigênito"?', '["Salmos 23:1", "Gênesis 1:1", "João 3:16", "Romanos 5:8"]'::jsonb, 2, 'É o resumo do evangelho: quem nele crê não perece, mas tem a vida eterna.', 'João 3:16', 42, 3, 16, 'facil'),
(20, 'Qual o nome do jardim onde Jesus orou antes de ser preso?', '["Siló", "Getsêmani", "Éden", "Betânia"]'::jsonb, 1, 'Jesus foi com os discípulos a um lugar chamado Getsêmani e disse: "Assentai-vos aqui, enquanto eu vou orar".', 'Mateus 26:36', 39, 26, 36, 'facil'),
(21, 'Quem sucedeu Moisés e levou Israel à terra prometida?', '["Calebe", "Gideão", "Josué", "Samuel"]'::jsonb, 2, 'Depois da morte de Moisés, o SENHOR mandou Josué passar o Jordão com todo o povo.', 'Josué 1:2', 5, 1, 2, 'medio'),
(22, 'Que cidade teve as muralhas derrubadas depois que o povo a rodeou por sete dias?', '["Jericó", "Ai", "Jerusalém", "Babilônia"]'::jsonb, 0, 'O povo gritou ao som das trombetas e o muro de Jericó caiu.', 'Josué 6:20', 5, 6, 20, 'medio'),
(23, 'Qual juiz de Israel tinha uma força extraordinária ligada ao voto de nazireu (o cabelo)?', '["Sansão", "Gideão", "Eúde", "Baraque"]'::jsonb, 0, 'Sansão contou a Dalila que, se fosse rapado, a força o deixaria.', 'Juízes 16:17', 6, 16, 17, 'medio'),
(24, 'Quem disse à sogra: "Teu povo será meu povo, e teu Deus meu Deus"?', '["Rute", "Orfa", "Ester", "Noemi"]'::jsonb, 0, 'Rute, a moabita, decidiu seguir Noemi e o Deus de Israel.', 'Rute 1:16', 7, 1, 16, 'medio'),
(25, 'Qual rei pediu a Deus um coração entendido para governar o povo?', '["Saul", "Salomão", "Davi", "Ezequias"]'::jsonb, 1, 'Salomão pediu sabedoria em vez de riquezas, e isso agradou ao Senhor.', '1 Reis 3:9', 10, 3, 9, 'medio'),
(26, 'Qual profeta foi levado ao céu num redemoinho?', '["Enoque", "Elias", "Eliseu", "Isaías"]'::jsonb, 1, 'Um carro de fogo separou Elias e Eliseu, e Elias subiu ao céu num redemoinho.', '2 Reis 2:11', 11, 2, 11, 'medio'),
(27, 'Que rainha disse: "se eu perecer, perecerei", antes de ir ao rei para salvar seu povo?', '["Jezabel", "Vasti", "A rainha de Sabá", "Ester"]'::jsonb, 3, 'Ester pediu que o povo jejuasse por ela e foi ao rei, mesmo contra a lei.', 'Ester 4:16', 16, 4, 16, 'medio'),
(28, 'Quem perdeu os bens, os filhos e a saúde, mas não pecou nem culpou a Deus?', '["Jonas", "Jó", "Davi", "Abraão"]'::jsonb, 1, 'Em tudo isto Jó não pecou, nem atribuiu a Deus falta alguma.', 'Jó 1:22', 17, 1, 22, 'medio'),
(29, 'Quem liderou a reconstrução dos muros de Jerusalém depois do exílio?', '["Neemias", "Esdras", "Ageu", "Zorobabel"]'::jsonb, 0, 'Neemias convocou o povo: "Vinde, e reconstruamos o muro de Jerusalém".', 'Neemias 2:17', 15, 2, 17, 'medio'),
(30, 'Quantos pães e peixes Jesus usou para alimentar uma multidão de cinco mil homens?', '["Cinco pães e dois peixes", "Sete pães e três peixes", "Dois pães e cinco peixes", "Doze pães e um peixe"]'::jsonb, 0, 'Os discípulos tinham apenas cinco pães e dois peixes, e todos comeram e se fartaram.', 'Mateus 14:17', 39, 14, 17, 'medio'),
(31, 'Qual o nome do cobrador de impostos que subiu numa árvore para ver Jesus?', '["Mateus", "Zaqueu", "Nicodemos", "Bartimeu"]'::jsonb, 1, 'Zaqueu era baixo e subiu num sicômoro para ver Jesus passar.', 'Lucas 19:4', 41, 19, 4, 'medio'),
(32, 'Quem Jesus ressuscitou depois de quatro dias no túmulo?', '["Lázaro", "Tabita", "A filha de Jairo", "Estêvão"]'::jsonb, 0, 'Jesus clamou em alta voz: "Lázaro, vem para fora!"', 'João 11:43', 42, 11, 43, 'medio'),
(33, 'Em qual parábola o pai corre ao encontro do filho que volta para casa?', '["Os talentos", "O semeador", "O bom samaritano", "O filho pródigo"]'::jsonb, 3, 'Quando o filho ainda estava longe, o pai o viu, teve compaixão e correu ao seu encontro.', 'Lucas 15:20', 41, 15, 20, 'medio'),
(34, 'Quem pediu a Pilatos o corpo de Jesus para sepultá-lo?', '["Pedro", "Nicodemos", "José de Arimateia", "João"]'::jsonb, 2, 'José de Arimateia, que também era discípulo de Jesus, pediu o corpo a Pilatos.', 'Mateus 27:57-58', 39, 27, 58, 'medio'),
(35, 'Em que dia da semana as mulheres encontraram o túmulo de Jesus vazio?', '["Na sexta-feira", "No sábado", "No primeiro dia da semana", "No quarto dia"]'::jsonb, 2, 'Passado o sábado, ao amanhecer do primeiro dia da semana, foram ver o sepulcro.', 'Mateus 28:1', 39, 28, 1, 'medio'),
(36, 'O que aconteceu no dia de Pentecostes, em Atos 2?', '["Paulo se converteu", "O Espírito Santo veio sobre os discípulos", "Jesus subiu ao céu", "Pedro foi preso"]'::jsonb, 1, 'Todos foram cheios do Espírito Santo e começaram a falar em outras línguas.', 'Atos 2:4', 43, 2, 4, 'medio'),
(37, 'Quem foi o primeiro mártir da igreja, apedrejado em Jerusalém?', '["Estêvão", "Filipe", "Paulo", "Tiago"]'::jsonb, 0, 'Enquanto o apedrejavam, Estêvão orava: "Senhor Jesus, recebe o meu espírito".', 'Atos 7:59', 43, 7, 59, 'medio'),
(38, 'Qual era o nome do apóstolo Paulo antes de ficar conhecido como Paulo?', '["Silas", "Saulo", "Barnabé", "Simão"]'::jsonb, 1, 'Saulo, também chamado Paulo, cheio do Espírito Santo…', 'Atos 13:9', 43, 13, 9, 'medio'),
(39, 'Onde Saulo viu uma luz do céu e se converteu?', '["Em Antioquia", "Em Jerusalém", "Em Roma", "No caminho de Damasco"]'::jsonb, 3, 'Indo para Damasco, uma luz do céu brilhou ao seu redor.', 'Atos 9:3', 43, 9, 3, 'medio'),
(40, 'Qual capítulo é conhecido como "o capítulo do amor"?', '["Romanos 8", "Hebreus 11", "João 3", "1 Coríntios 13"]'::jsonb, 3, '"O amor é paciente, é bondoso…" Paulo mostra que sem amor nada somos.', '1 Coríntios 13:4', 45, 13, 4, 'medio'),
(41, 'Qual capítulo de Hebreus fala dos heróis da fé (Abel, Noé, Abraão, Moisés…)?', '["Hebreus 13", "Hebreus 4", "Hebreus 11", "Hebreus 1"]'::jsonb, 2, 'Hebreus 11 começa definindo a fé e lembra os que viveram por ela.', 'Hebreus 11:1', 57, 11, 1, 'medio'),
(42, 'Na armadura de Deus, em Efésios 6, o que é a Palavra de Deus?', '["A espada do Espírito", "O escudo da fé", "A couraça da justiça", "O capacete da salvação"]'::jsonb, 0, '"Pegai… a espada do Espírito, que é a palavra de Deus."', 'Efésios 6:17', 48, 6, 17, 'medio'),
(43, 'Qual é o primeiro fruto do Espírito citado em Gálatas 5:22?', '["Paz", "Fé", "Amor", "Alegria"]'::jsonb, 2, 'O fruto do Espírito é: amor, alegria, paz, paciência, benignidade, bondade, fidelidade, mansidão, domínio próprio.', 'Gálatas 5:22', 47, 5, 22, 'medio'),
(44, 'Em qual carta está escrito: "pela graça sois salvos, por meio da fé"?', '["Romanos", "Efésios", "Tiago", "Hebreus"]'::jsonb, 1, 'A salvação é dom de Deus, não vem das obras.', 'Efésios 2:8', 48, 2, 8, 'medio'),
(45, 'Qual carta afirma que "a fé sem obras é morta"?', '["Gálatas", "Tiago", "1 João", "Romanos"]'::jsonb, 1, 'Assim como o corpo sem espírito está morto, a fé sem obras também está.', 'Tiago 2:26', 58, 2, 26, 'medio'),
(46, 'Quem era o irmão de Moisés que falava por ele diante do faraó?', '["Jetro", "Josué", "Arão", "Calebe"]'::jsonb, 2, 'Deus disse a Moisés que Arão, seu irmão, que falava bem, falaria por ele ao povo.', 'Êxodo 4:14-16', 1, 4, 14, 'medio'),
(47, 'Como se chamava o alimento que Deus deu a Israel no deserto?', '["Pão de cevada", "Figos secos", "Maná", "Mel silvestre"]'::jsonb, 2, 'A casa de Israel chamou aquele alimento de maná.', 'Êxodo 16:31', 1, 16, 31, 'medio'),
(48, 'A quem Deus prometeu uma descendência tão numerosa como as estrelas do céu?', '["Noé", "Abraão", "Isaque", "Jacó"]'::jsonb, 1, 'Deus o levou para fora e disse: "Olha agora aos céus, e conta as estrelas, se as podes contar".', 'Gênesis 15:5', 0, 15, 5, 'medio'),
(49, 'Que novo nome Deus deu a Jacó?', '["Judá", "Israel", "Efraim", "Abraão"]'::jsonb, 1, '"Não se dirá mais teu nome Jacó, mas sim Israel."', 'Gênesis 32:28', 0, 32, 28, 'medio'),
(50, 'Quem carregou a cruz de Jesus no caminho para o Calvário?', '["Pedro", "Barrabás", "José de Arimateia", "Simão Cireneu"]'::jsonb, 3, 'Obrigaram Simão Cireneu, que vinha do campo, a levar a cruz de Jesus.', 'Marcos 15:21', 40, 15, 21, 'medio'),
(51, 'Qual governador romano entregou Jesus para ser crucificado?', '["Félix", "César Augusto", "Herodes", "Pôncio Pilatos"]'::jsonb, 3, 'Pilatos soltou Barrabás e entregou Jesus para ser crucificado.', 'Mateus 27:26', 39, 27, 26, 'medio'),
(52, 'Na parábola do semeador, o que representa a semente?', '["O dinheiro", "A fé", "O Reino dos céus", "A palavra de Deus"]'::jsonb, 3, '"A semente é a palavra de Deus."', 'Lucas 8:11', 41, 8, 11, 'medio'),
(53, 'Qual profeta anunciou que a virgem conceberia e daria à luz um filho chamado Emanuel?', '["Isaías", "Jeremias", "Malaquias", "Miqueias"]'::jsonb, 0, 'Isaías 7:14 é citado em Mateus 1:23 sobre o nascimento de Jesus.', 'Isaías 7:14', 22, 7, 14, 'dificil'),
(54, 'Qual profeta anunciou que o governante de Israel sairia de Belém Efrata?', '["Daniel", "Miqueias", "Isaías", "Zacarias"]'::jsonb, 1, 'Miqueias 5:2 é citado pelos escribas a Herodes em Mateus 2:6.', 'Miqueias 5:2', 32, 5, 2, 'dificil'),
(55, 'Em qual livro está escrito: "Trazei todos os dízimos à casa do tesouro"?', '["Ageu", "Malaquias", "Levítico", "Deuteronômio"]'::jsonb, 1, 'Deus desafia o povo: provai-me nisto, e vede se não vos abrirei as janelas dos céus.', 'Malaquias 3:10', 38, 3, 10, 'dificil'),
(56, 'Quantas igrejas da Ásia recebem cartas no início do Apocalipse?', '["Dez", "Sete", "Três", "Doze"]'::jsonb, 1, 'Éfeso, Esmirna, Pérgamo, Tiatira, Sardes, Filadélfia e Laodiceia.', 'Apocalipse 1:11', 65, 1, 11, 'dificil'),
(57, 'Em que ilha estava João quando recebeu a revelação do Apocalipse?', '["Patmos", "Creta", "Chipre", "Malta"]'::jsonb, 0, 'João estava na ilha chamada Patmos por causa da palavra de Deus.', 'Apocalipse 1:9', 65, 1, 9, 'dificil'),
(58, 'Qual era o nome do pai de João Batista?', '["José", "Zacarias", "Simeão", "Eli"]'::jsonb, 1, 'O anjo disse a Zacarias que sua mulher Isabel lhe daria um filho chamado João.', 'Lucas 1:13', 41, 1, 13, 'dificil'),
(59, 'Com que sacerdote o menino Samuel servia ao SENHOR no templo?', '["Zadoque", "Arão", "Zacarias", "Eli"]'::jsonb, 3, 'O jovem Samuel servia ao SENHOR diante de Eli.', '1 Samuel 3:1', 8, 3, 1, 'dificil'),
(60, 'Qual profeta teve a visão de um vale de ossos secos que voltaram à vida?', '["Daniel", "Jeremias", "Joel", "Ezequiel"]'::jsonb, 3, 'O Espírito do SENHOR levou Ezequiel a um vale cheio de ossos.', 'Ezequiel 37:1', 25, 37, 1, 'dificil'),
(61, 'Qual profeta se casou com Gômer como sinal do amor fiel de Deus por Israel?', '["Amós", "Habacuque", "Joel", "Oseias"]'::jsonb, 3, 'Oseias tomou Gômer por mulher, como Deus lhe ordenou.', 'Oseias 1:3', 27, 1, 3, 'dificil'),
(62, 'Qual mandamento Jesus chamou de "o primeiro e grande mandamento"?', '["Honrar pai e mãe", "Amar a Deus de todo o coração, alma e entendimento", "Não matar", "Guardar o sábado"]'::jsonb, 1, 'Jesus resumiu a Lei no amor a Deus e, em seguida, no amor ao próximo.', 'Mateus 22:37-38', 39, 22, 37, 'dificil'),
(63, 'Em que cidade os discípulos foram chamados de "cristãos" pela primeira vez?', '["Jerusalém", "Antioquia", "Roma", "Corinto"]'::jsonb, 1, 'Em Antioquia os discípulos foram chamados cristãos pela primeira vez.', 'Atos 11:26', 43, 11, 26, 'dificil'),
(64, 'Quem ajudou a explicar com mais exatidão o caminho de Deus ao pregador Apolo?', '["Barnabé e Marcos", "Priscila e Áquila", "Paulo e Silas", "Pedro e João"]'::jsonb, 1, 'Priscila e Áquila o receberam e lhe explicaram mais precisamente o caminho de Deus.', 'Atos 18:26', 43, 18, 26, 'dificil'),
(65, 'A qual igreja Paulo escreveu: "Posso todas as coisas em Cristo que me fortalece"?', '["Tessalonicenses", "Gálatas", "Filipenses", "Colossenses"]'::jsonb, 2, 'Paulo escreveu aos filipenses que aprendeu a viver contente em toda situação.', 'Filipenses 4:13', 49, 4, 13, 'dificil')
) as v(ordem, pergunta, opcoes, correta, explicacao, referencia, livro, cap, vers, nivel)
where not exists (select 1 from quiz_perguntas);

notify pgrst, 'reload schema';
