-- Quiz do dia: 10 perguntas por dia (4 fáceis, 4 médias, 2 difíceis), sempre as que estão há mais tempo sem cair,
-- e mais 85 perguntas (conferidas na Bíblia Livre).

create or replace function privado.quiz_sortear(d date) returns uuid[]
language plpgsql security definer set search_path = public as $$
-- Se o dia já tem menos de 10 (quiz antigo de 5), completa mantendo as que já estavam.
declare total constant int := 10; atual uuid[]; novos uuid[]; ids uuid[];
begin
  select perguntas into atual from quiz_dias where dia = d;
  if coalesce(array_length(atual, 1), 0) >= total then return atual; end if;
  atual := coalesce(atual, '{}');
  with uso as (
    select x id, max(dia) ult from quiz_dias, unnest(perguntas) x where dia < d group by x
  ), cota as (
    select v.n, v.c - (select count(*) from quiz_perguntas q where q.id = any(atual) and q.nivel = v.n) resta
    from (values ('facil', 4), ('medio', 4), ('dificil', 2)) v(n, c)
  ), cand as (
    select q.id, q.nivel, row_number() over (partition by q.nivel order by u.ult nulls first, md5(q.id::text || d::text)) rn
    from quiz_perguntas q left join uso u on u.id = q.id
    where q.ativo and not (q.id = any(atual))
  )
  select array_agg(cand.id order by md5(cand.id::text || d::text)) into novos
  from cand join cota on cota.n = cand.nivel where cand.rn <= cota.resta;
  ids := atual || coalesce(novos, '{}');
  if coalesce(array_length(ids, 1), 0) < total then
    select ids || coalesce(array_agg(id), '{}') into ids from (
      select q.id from quiz_perguntas q
      left join (select x id, max(dia) ult from quiz_dias, unnest(perguntas) x where dia < d group by x) u on u.id = q.id
      where q.ativo and not (q.id = any(ids))
      order by u.ult nulls first, md5(q.id::text || d::text)
      limit total - coalesce(array_length(ids, 1), 0)) t;
  end if;
  if coalesce(array_length(ids, 1), 0) = 0 then return '{}'; end if;
  insert into quiz_dias (dia, perguntas) values (d, ids)
  on conflict (dia) do update set perguntas = excluded.perguntas
    where coalesce(array_length(quiz_dias.perguntas, 1), 0) < total;
  select perguntas into ids from quiz_dias where dia = d;
  return ids;
end $$;

insert into quiz_perguntas (ordem, pergunta, opcoes, correta, explicacao, referencia, livro, cap, vers, nivel)
select * from (values
(66, 'O que Deus criou no primeiro dia?', '["O sol e a lua", "O homem", "Os animais", "A luz"]'::jsonb, 3, 'Deus disse: Haja luz; e houve luz.', 'Gênesis 1:3', 0, 1, 3, 'facil'),
(67, 'Quem foi a primeira mulher?', '["Raquel", "Sara", "Maria", "Eva"]'::jsonb, 3, 'Adão chamou sua mulher Eva, porque ela era a mãe de todos os viventes.', 'Gênesis 3:20', 0, 3, 20, 'facil'),
(68, 'Quem construiu a arca por ordem de Deus?', '["Moisés", "Noé", "Abraão", "Davi"]'::jsonb, 1, 'Deus mandou Noé fazer uma arca de madeira.', 'Gênesis 6:14', 0, 6, 14, 'facil'),
(69, 'Qual sinal Deus pôs nas nuvens depois do dilúvio?', '["Um relâmpago", "Uma estrela", "O arco-íris", "Uma pomba"]'::jsonb, 2, 'O arco nas nuvens é o sinal da aliança de Deus com a terra.', 'Gênesis 9:13', 0, 9, 13, 'facil'),
(70, 'Qual foi o filho que Deus prometeu a Abraão e Sara na velhice?', '["Isaque", "Jacó", "José", "Ismael"]'::jsonb, 0, 'Sara deu à luz um filho a Abraão na sua velhice, e ele o chamou Isaque.', 'Gênesis 21:2-3', 0, 21, 3, 'facil'),
(71, 'Quantos filhos teve Jacó, que deram origem às tribos de Israel?', '["Quarenta", "Dez", "Sete", "Doze"]'::jsonb, 3, 'Os filhos de Jacó foram doze.', 'Gênesis 35:22', 0, 35, 22, 'facil'),
(72, 'O que José ganhou do seu pai Jacó, que despertou a inveja dos irmãos?', '["Um camelo", "Um anel de ouro", "Uma roupa de diversas cores", "Um cajado"]'::jsonb, 2, 'Israel amava José mais que a todos os seus filhos e lhe fez uma roupa de diversas cores.', 'Gênesis 37:3', 0, 37, 3, 'facil'),
(73, 'De onde Deus falou com Moisés no monte Horebe?', '["De uma caverna", "De uma sarça que ardia sem se consumir", "De uma nuvem escura", "De dentro do mar"]'::jsonb, 1, 'O Anjo do SENHOR apareceu a Moisés numa chama de fogo no meio de uma sarça.', 'Êxodo 3:2', 1, 3, 2, 'facil'),
(74, 'Quantas pragas Deus enviou sobre o Egito?', '["Dez", "Três", "Doze", "Sete"]'::jsonb, 0, 'Depois das dez pragas, a última, a morte dos primogênitos, levou faraó a deixar o povo sair.', 'Êxodo 12:29', 1, 12, 29, 'facil'),
(75, 'Em que monte Moisés recebeu os Dez Mandamentos?', '["das Oliveiras", "Carmelo", "Sinai", "Sião"]'::jsonb, 2, 'O SENHOR desceu sobre o monte Sinai e chamou Moisés ao cume.', 'Êxodo 19:20', 1, 19, 20, 'facil'),
(76, 'Qual é o primeiro dos Dez Mandamentos?', '["Honra teu pai e tua mãe", "Não terás outros deuses diante de mim", "Não matarás", "Não furtarás"]'::jsonb, 1, 'Deus começa a Lei lembrando que só Ele é Deus.', 'Êxodo 20:3', 1, 20, 3, 'facil'),
(77, 'Que animal falou com o profeta Balaão?', '["Uma jumenta", "Uma serpente", "Um leão", "Um corvo"]'::jsonb, 0, 'O SENHOR abriu a boca da jumenta, que falou com Balaão.', 'Números 22:28', 3, 22, 28, 'facil'),
(78, 'Quem foi a mulher que escondeu os espias de Israel em Jericó?', '["Débora", "Rute", "Dalila", "Raabe"]'::jsonb, 3, 'Raabe escondeu os dois homens e os ajudou a escapar.', 'Josué 2:4', 5, 2, 4, 'facil'),
(79, 'Quem foi a juíza e profetisa que julgava Israel debaixo de uma palmeira?', '["Débora", "Ester", "Ana", "Miriã"]'::jsonb, 0, 'Débora, profetisa, julgava Israel naquele tempo.', 'Juízes 4:4', 6, 4, 4, 'facil'),
(80, 'Como se chamava a mãe de Samuel, que orou pedindo um filho?', '["Rute", "Isabel", "Penina", "Ana"]'::jsonb, 3, 'Ana orou ao SENHOR e chorou muito, pedindo um filho.', '1 Samuel 1:10', 8, 1, 10, 'facil'),
(81, 'Quem foi o primeiro rei de Israel?', '["Davi", "Saul", "Salomão", "Samuel"]'::jsonb, 1, 'Samuel ungiu Saul como príncipe sobre o povo do SENHOR.', '1 Samuel 10:1', 8, 10, 1, 'facil'),
(82, 'Antes de ser rei, qual era o trabalho de Davi?', '["Soldado", "Pastor de ovelhas", "Carpinteiro", "Pescador"]'::jsonb, 1, 'Davi apascentava as ovelhas de seu pai em Belém.', '1 Samuel 17:15', 8, 17, 15, 'facil'),
(83, 'Qual rei construiu o primeiro templo em Jerusalém?', '["Ezequias", "Davi", "Saul", "Salomão"]'::jsonb, 3, 'Salomão começou a edificar a casa do SENHOR.', '1 Reis 6:1', 10, 6, 1, 'facil'),
(84, 'Que aves levavam pão e carne ao profeta Elias junto ao ribeiro?', '["Águias", "Pardais", "Pombas", "Corvos"]'::jsonb, 3, 'Os corvos lhe traziam pão e carne pela manhã e à tarde.', '1 Reis 17:6', 10, 17, 6, 'facil'),
(85, 'Em que monte Elias desafiou os profetas de Baal?', '["Tabor", "Moriá", "Carmelo", "Sinai"]'::jsonb, 2, 'Elias reuniu todo Israel e os profetas de Baal no monte Carmelo.', '1 Reis 18:19-20', 10, 18, 20, 'facil'),
(86, 'Que livro da Bíblia tem 150 salmos e canções?', '["Provérbios", "Salmos", "Lamentações", "Cantares"]'::jsonb, 1, 'Salmos é o livro de oração e louvor do povo de Deus.', 'Salmos 150:6', 18, 150, 6, 'facil'),
(87, 'Segundo Provérbios, qual é o princípio da sabedoria?', '["A riqueza", "O estudo", "A idade", "O temor do SENHOR"]'::jsonb, 3, 'O temor do SENHOR é o princípio do conhecimento.', 'Provérbios 1:7', 19, 1, 7, 'facil'),
(88, 'Onde Maria deitou o menino Jesus logo que ele nasceu?', '["Numa manjedoura", "Num cesto no rio", "Numa cama no palácio", "Num berço no templo"]'::jsonb, 0, 'Maria o deitou numa manjedoura, porque não havia lugar para eles na hospedaria.', 'Lucas 2:7', 41, 2, 7, 'facil'),
(89, 'O que os magos seguiram para encontrar Jesus?', '["Um anjo", "Uma nuvem", "Um pastor", "Uma estrela"]'::jsonb, 3, 'A estrela que tinham visto no oriente ia adiante deles.', 'Mateus 2:9', 39, 2, 9, 'facil'),
(90, 'Quais presentes os magos deram ao menino Jesus?', '["Roupas, joias e perfume", "Prata, trigo e azeite", "Ovelhas, pombas e pão", "Ouro, incenso e mirra"]'::jsonb, 3, 'Abrindo os seus tesouros, ofereceram-lhe presentes: ouro, incenso e mirra.', 'Mateus 2:11', 39, 2, 11, 'facil'),
(91, 'Quantos discípulos (apóstolos) Jesus escolheu?', '["Doze", "Sete", "Dez", "Setenta"]'::jsonb, 0, 'Jesus chamou os seus doze discípulos.', 'Mateus 10:1', 39, 10, 1, 'facil'),
(92, 'Que oração Jesus ensinou aos discípulos, começando com "Pai nosso"?', '["O Pai Nosso", "O Magnificat", "O Salmo 23", "A oração de Jabez"]'::jsonb, 0, 'Jesus ensinou: Pai nosso que estás nos céus, santificado seja o teu nome.', 'Mateus 6:9', 39, 6, 9, 'facil'),
(93, 'Em qual sermão de Jesus estão as bem-aventuranças?', '["O Sermão do Monte", "O sermão no barco", "O sermão de Pentecostes", "O sermão no templo"]'::jsonb, 0, 'Jesus subiu a um monte e começou a ensinar: Bem-aventurados os pobres de espírito.', 'Mateus 5:1-3', 39, 5, 1, 'facil'),
(94, 'O que Jesus acalmou com uma palavra quando estava no barco com os discípulos?', '["A tempestade", "Um incêndio", "Um terremoto", "Uma multidão"]'::jsonb, 0, 'Ele repreendeu os ventos e o mar, e houve grande bonança.', 'Mateus 8:26', 39, 8, 26, 'facil'),
(95, 'Na parábola, quem ajudou o homem ferido no caminho de Jericó?', '["Um soldado romano", "Um samaritano", "Um levita", "Um sacerdote"]'::jsonb, 1, 'Um samaritano que ia de viagem teve compaixão dele.', 'Lucas 10:33', 41, 10, 33, 'facil'),
(96, 'Na parábola da ovelha perdida, quantas ovelhas o pastor deixou para buscar a que se perdeu?', '["Noventa e nove", "Cinquenta", "Dez", "Mil"]'::jsonb, 0, 'O pastor deixa as noventa e nove e vai atrás da perdida até achá-la.', 'Lucas 15:4', 41, 15, 4, 'facil'),
(97, 'Quem eram as duas irmãs de Lázaro?', '["Lia e Raquel", "Ana e Isabel", "Marta e Maria", "Rute e Orfa"]'::jsonb, 2, 'Lázaro era de Betânia, a aldeia de Maria e de sua irmã Marta.', 'João 11:1', 42, 11, 1, 'facil'),
(98, 'O que Jesus disse: "Eu sou o caminho, a verdade e..."?', '["...a porta", "...o pão", "...a vida", "...a luz"]'::jsonb, 2, 'Ninguém vem ao Pai senão por Jesus.', 'João 14:6', 42, 14, 6, 'facil'),
(99, 'Qual discípulo disse que só creria na ressurreição se tocasse nas feridas de Jesus?', '["Tomé", "Natanael", "Pedro", "Filipe"]'::jsonb, 0, 'Tomé disse que, se não visse e tocasse, não creria.', 'João 20:25', 42, 20, 25, 'facil'),
(100, 'Para onde Jesus foi quarenta dias depois da ressurreição, à vista dos discípulos?', '["Subiu ao céu", "Para Roma", "Para o Egito", "Para a Galileia"]'::jsonb, 0, 'Ele foi elevado, e uma nuvem o recebeu, ocultando-o dos seus olhos.', 'Atos 1:9', 43, 1, 9, 'facil'),
(101, 'Segundo Romanos 3:23, quantos pecaram?', '["Só os maus", "Todos", "Só os gentios", "Quase ninguém"]'::jsonb, 1, 'Todos pecaram e estão destituídos da glória de Deus.', 'Romanos 3:23', 44, 3, 23, 'facil'),
(102, 'Complete: "O salário do pecado é a morte, mas o dom gratuito de Deus é..."', '["...a vida eterna", "...a riqueza", "...a paz na terra", "...a sabedoria"]'::jsonb, 0, 'O dom de Deus é a vida eterna em Cristo Jesus, nosso Senhor.', 'Romanos 6:23', 44, 6, 23, 'facil'),
(103, 'Quantos dias Jesus jejuou no deserto antes de ser tentado?', '["Doze", "Quarenta", "Sete", "Três"]'::jsonb, 1, 'Depois de jejuar quarenta dias e quarenta noites, Jesus teve fome, e o tentador se aproximou.', 'Mateus 4:2', 39, 4, 2, 'facil'),
(104, 'Qual é o último livro da Bíblia?', '["Malaquias", "Apocalipse", "Judas", "Atos"]'::jsonb, 1, 'O Apocalipse fecha a Bíblia com a promessa: Certamente cedo venho.', 'Apocalipse 22:20', 65, 22, 20, 'facil'),
(105, 'Qual é o primeiro livro da Bíblia?', '["Mateus", "Gênesis", "Salmos", "Êxodo"]'::jsonb, 1, 'No princípio criou Deus os céus e a terra.', 'Gênesis 1:1', 0, 1, 1, 'facil'),
(106, 'Qual foi o primeiro filho de Adão e Eva?', '["Abel", "Enoque", "Caim", "Sete"]'::jsonb, 2, 'Eva deu à luz Caim, e depois Abel.', 'Gênesis 4:1-2', 0, 4, 1, 'medio'),
(107, 'Que cidades Deus destruiu com fogo e enxofre?', '["Sodoma e Gomorra", "Nínive e Babilônia", "Tiro e Sidom", "Jericó e Ai"]'::jsonb, 0, 'O SENHOR fez chover enxofre e fogo sobre Sodoma e Gomorra.', 'Gênesis 19:24', 0, 19, 24, 'medio'),
(108, 'Em que se transformou a mulher de Ló ao olhar para trás?', '["Numa estátua de sal", "Numa árvore", "Em pó", "Numa pedra"]'::jsonb, 0, 'A mulher de Ló olhou para trás e ficou convertida em estátua de sal.', 'Gênesis 19:26', 0, 19, 26, 'medio'),
(109, 'Quem trocou o direito de primogenitura por um prato de comida?', '["Esaú", "Ismael", "Rúben", "Jacó"]'::jsonb, 0, 'Esaú vendeu sua primogenitura a Jacó por pão e um guisado de lentilhas.', 'Gênesis 25:33-34', 0, 25, 33, 'medio'),
(110, 'Com quem Jacó trabalhou sete anos para se casar com Raquel?', '["Labão, pai de Raquel", "Isaque, seu pai", "Faraó", "Esaú, seu irmão"]'::jsonb, 0, 'Jacó serviu sete anos por Raquel, e lhe pareceram poucos dias pelo amor que lhe tinha.', 'Gênesis 29:20', 0, 29, 20, 'medio'),
(111, 'Que sonhos do faraó José interpretou?', '["Uma estátua de ouro", "Onze estrelas", "Sete vacas gordas e sete magras", "Uma escada até o céu"]'::jsonb, 2, 'As sete vacas gordas e as sete magras anunciavam fartura e fome no Egito.', 'Gênesis 41:26-27', 0, 41, 26, 'medio'),
(112, 'Quem tirou o bebê Moisés das águas do rio Nilo?', '["Miriã", "A mãe de Moisés", "Zípora", "A filha de faraó"]'::jsonb, 3, 'A filha de faraó viu o cesto entre os juncos e teve compaixão do menino.', 'Êxodo 2:5-6', 1, 2, 5, 'medio'),
(113, 'Que ídolo o povo fez enquanto Moisés estava no monte?', '["Uma serpente de bronze", "Uma estátua de Baal", "Um bezerro de ouro", "Um touro de prata"]'::jsonb, 2, 'Arão fez um bezerro de fundição com o ouro do povo.', 'Êxodo 32:4', 1, 32, 4, 'medio'),
(114, 'O que Moisés levantou no deserto para que quem olhasse fosse curado da picada das serpentes?', '["A arca da aliança", "Uma cruz de madeira", "Uma serpente de bronze", "O cajado de Arão"]'::jsonb, 2, 'Quem olhava para a serpente de bronze vivia.', 'Números 21:9', 3, 21, 9, 'medio'),
(115, 'Quantos anos Israel peregrinou no deserto?', '["Doze", "Setenta", "Sete", "Quarenta"]'::jsonb, 3, 'Os filhos de Israel comeram maná quarenta anos, até chegarem a terra habitada.', 'Êxodo 16:35', 1, 16, 35, 'medio'),
(116, 'Com quantos homens Gideão venceu os midianitas?', '["Trezentos", "Doze mil", "Setenta", "Mil"]'::jsonb, 0, 'O SENHOR disse: Com estes trezentos homens vos livrarei.', 'Juízes 7:7', 6, 7, 7, 'medio'),
(117, 'Com quem Rute se casou em Belém?', '["Obede", "Elimeleque", "Boaz", "Davi"]'::jsonb, 2, 'Boaz tomou Rute, e ela foi sua mulher.', 'Rute 4:13', 7, 4, 13, 'medio'),
(118, 'Quem era o grande amigo de Davi, filho do rei Saul?', '["Natã", "Jônatas", "Absalão", "Joabe"]'::jsonb, 1, 'A alma de Jônatas se ligou com a alma de Davi.', '1 Samuel 18:1', 8, 18, 1, 'medio'),
(119, 'Qual profeta confrontou Davi depois do pecado com Bate-Seba?', '["Natã", "Elias", "Isaías", "Samuel"]'::jsonb, 0, 'Natã disse a Davi: Tu és este homem.', '2 Samuel 12:7', 9, 12, 7, 'medio'),
(120, 'Quem recebeu porção dobrada do espírito de Elias?', '["Obadias", "Jonas", "Eliseu", "Geazi"]'::jsonb, 2, 'Eliseu pediu porção dobrada do espírito de Elias.', '2 Reis 2:9', 11, 2, 9, 'medio'),
(121, 'Qual chefe do exército sírio foi curado da lepra ao mergulhar sete vezes no Jordão?', '["Naamã", "Sísera", "Hazael", "Ben-Hadade"]'::jsonb, 0, 'Naamã mergulhou sete vezes no Jordão, e sua carne ficou como a de uma criança.', '2 Reis 5:14', 11, 5, 14, 'medio'),
(122, 'Que rainha veio de longe para provar a sabedoria de Salomão?', '["Ester", "A rainha de Sabá", "Jezabel", "Vasti"]'::jsonb, 1, 'A rainha de Sabá ouviu a fama de Salomão e veio prová-lo com perguntas difíceis.', '1 Reis 10:1', 10, 10, 1, 'medio'),
(123, 'Quais os nomes babilônicos dos três amigos de Daniel lançados na fornalha?', '["Belsazar, Nabucodonosor e Ciro", "Baltazar, Belsazar e Dario", "Esdras, Neemias e Ageu", "Sadraque, Mesaque e Abednego"]'::jsonb, 3, 'Sadraque, Mesaque e Abednego não adoraram a estátua e foram lançados na fornalha.', 'Daniel 3:20', 26, 3, 20, 'medio'),
(124, 'A que cidade Deus enviou Jonas para pregar?', '["Nínive", "Babilônia", "Társis", "Jerusalém"]'::jsonb, 0, 'Levanta-te, vai à grande cidade de Nínive e clama contra ela.', 'Jonas 1:2', 31, 1, 2, 'medio'),
(125, 'Qual era a profissão de Mateus antes de seguir Jesus?', '["Médico", "Fariseu", "Cobrador de impostos", "Pescador"]'::jsonb, 2, 'Jesus viu Mateus sentado na coletoria e disse: Segue-me.', 'Mateus 9:9', 39, 9, 9, 'medio'),
(126, 'Qual fariseu visitou Jesus à noite e ouviu que era preciso nascer de novo?', '["Caifás", "Gamaliel", "Simão", "Nicodemos"]'::jsonb, 3, 'Nicodemos foi a Jesus de noite.', 'João 3:1-2', 42, 3, 1, 'medio'),
(127, 'Com quem Jesus conversou junto ao poço de Jacó?', '["Marta", "Uma mulher samaritana", "A mãe de Tiago", "Maria Madalena"]'::jsonb, 1, 'Veio uma mulher de Samaria tirar água, e Jesus lhe pediu de beber.', 'João 4:7', 42, 4, 7, 'medio'),
(128, 'Qual mendigo cego Jesus curou perto de Jericó?', '["Malco", "Zaqueu", "Lázaro", "Bartimeu"]'::jsonb, 3, 'Bartimeu, o cego, filho de Timeu, estava sentado junto ao caminho mendigando.', 'Marcos 10:46', 40, 10, 46, 'medio'),
(129, 'Qual criminoso a multidão pediu que Pilatos soltasse no lugar de Jesus?', '["Malco", "Dimas", "Herodes", "Barrabás"]'::jsonb, 3, 'A multidão pediu Barrabás, e Jesus foi entregue para ser crucificado.', 'Mateus 27:21', 39, 27, 21, 'medio'),
(130, 'Quem foi escolhido para ocupar o lugar de Judas entre os apóstolos?', '["Estêvão", "Matias", "Paulo", "Barnabé"]'::jsonb, 1, 'A sorte caiu sobre Matias, que foi contado com os onze apóstolos.', 'Atos 1:26', 43, 1, 26, 'medio'),
(131, 'Qual oficial etíope Filipe batizou no caminho para Gaza?', '["O carcereiro de Filipos", "O centurião Cornélio", "Um eunuco, ministro da rainha Candace", "Simão, o mágico"]'::jsonb, 2, 'O eunuco lia o profeta Isaías, creu e foi batizado.', 'Atos 8:27', 43, 8, 27, 'medio'),
(132, 'Qual centurião romano recebeu a visita de Pedro e foi batizado com sua casa?', '["Félix", "Cornélio", "Cláudio Lísias", "Júlio"]'::jsonb, 1, 'Cornélio, centurião piedoso, mandou chamar Pedro a Jope.', 'Atos 10:1', 43, 10, 1, 'medio'),
(133, 'Quantos anos viveu Matusalém, o homem mais velho da Bíblia?', '["930", "777", "969", "1000"]'::jsonb, 2, 'Foram todos os dias de Matusalém novecentos e sessenta e nove anos.', 'Gênesis 5:27', 0, 5, 27, 'dificil'),
(134, 'Qual sacerdote e rei de Salém abençoou Abraão?', '["Abimeleque", "Melquisedeque", "Jetro", "Arão"]'::jsonb, 1, 'Melquisedeque, rei de Salém, trouxe pão e vinho e abençoou Abrão.', 'Gênesis 14:18', 0, 14, 18, 'dificil'),
(135, 'Onde Abraão foi oferecer Isaque, e Deus proveu um carneiro?', '["No monte Carmelo", "No monte Sinai", "Em Betel", "Na terra de Moriá"]'::jsonb, 3, 'Deus mandou Abraão ir à terra de Moriá.', 'Gênesis 22:2', 0, 22, 2, 'dificil'),
(136, 'Como Jacó chamou o lugar onde sonhou com uma escada até o céu?', '["Peniel", "Siquém", "Hebrom", "Betel"]'::jsonb, 3, 'Jacó chamou aquele lugar Betel, que quer dizer casa de Deus.', 'Gênesis 28:19', 0, 28, 19, 'dificil'),
(137, 'Qual era o nome da esposa de Moisés?', '["Miriã", "Joquebede", "Zípora", "Débora"]'::jsonb, 2, 'Jetro deu sua filha Zípora por mulher a Moisés.', 'Êxodo 2:21', 1, 2, 21, 'dificil'),
(138, 'Quais foram os dois espias que trouxeram um bom relatório de Canaã?', '["Josué e Calebe", "Arão e Hur", "Eleazar e Fineias", "Nadabe e Abiú"]'::jsonb, 0, 'Josué e Calebe disseram que a terra era muito boa e que o SENHOR os levaria.', 'Números 14:6-7', 3, 14, 6, 'dificil'),
(139, 'Qual rei mandou chamar a médium de En-Dor?', '["Acabe", "Manassés", "Saul", "Jeroboão"]'::jsonb, 2, 'Saul disfarçou-se e foi de noite à mulher de En-Dor.', '1 Samuel 28:8', 8, 28, 8, 'dificil'),
(140, 'Qual filho de Davi se revoltou contra o pai e morreu preso pelos cabelos numa árvore?', '["Amnom", "Absalão", "Adonias", "Salomão"]'::jsonb, 1, 'A cabeça de Absalão se prendeu no carvalho.', '2 Samuel 18:9', 9, 18, 9, 'dificil'),
(141, 'Qual rei de Judá teve a vida prolongada em quinze anos depois de orar?', '["Uzias", "Ezequias", "Asa", "Josias"]'::jsonb, 1, 'Deus disse a Ezequias: Ouvi a tua oração; acrescentarei aos teus dias quinze anos.', 'Isaías 38:5', 22, 38, 5, 'dificil'),
(142, 'Qual rei menino encontrou o livro da Lei no templo e fez uma reforma em Judá?', '["Uzias", "Joás", "Josias", "Ezequias"]'::jsonb, 2, 'O sumo sacerdote Hilquias achou o livro da Lei nos dias de Josias.', '2 Reis 22:8', 11, 22, 8, 'dificil'),
(143, 'Qual profeta é chamado de "profeta chorão" e escreveu Lamentações?', '["Jeremias", "Habacuque", "Isaías", "Ezequiel"]'::jsonb, 0, 'Jeremias disse: Ah, se minha cabeça se tornasse em águas! Então eu choraria dia e noite pelos mortos do meu povo.', 'Jeremias 9:1', 23, 9, 1, 'dificil'),
(144, 'Que palavras misteriosas uma mão escreveu na parede do palácio de Belsazar?', '["Mene, Mene, Tequel, Ufarsim", "Efatá", "Santo, santo, santo", "Maranata"]'::jsonb, 0, 'Daniel leu e interpretou a escrita: Mene, Mene, Tequel, Ufarsim.', 'Daniel 5:25', 26, 5, 25, 'dificil'),
(145, 'Qual profeta disse: "o justo viverá pela sua fé"?', '["Amós", "Sofonias", "Habacuque", "Miqueias"]'::jsonb, 2, 'Esta palavra de Habacuque é citada por Paulo em Romanos e Gálatas.', 'Habacuque 2:4', 34, 2, 4, 'dificil'),
(146, 'Qual profeta anunciou que o rei viria "montado sobre um jumentinho"?', '["Joel", "Zacarias", "Malaquias", "Isaías"]'::jsonb, 1, 'Eis que o teu rei virá a ti, justo e salvador, humilde, montado sobre um jumento.', 'Zacarias 9:9', 37, 9, 9, 'dificil'),
(147, 'Qual o nome do servo do sumo sacerdote cuja orelha Pedro cortou?', '["Caifás", "Anás", "Barrabás", "Malco"]'::jsonb, 3, 'Simão Pedro feriu o servo do sumo sacerdote e lhe cortou a orelha direita; o servo se chamava Malco.', 'João 18:10', 42, 18, 10, 'dificil'),
(148, 'Que casal mentiu sobre o preço de uma propriedade e caiu morto?', '["Áquila e Priscila", "Acabe e Jezabel", "Zacarias e Isabel", "Ananias e Safira"]'::jsonb, 3, 'Ananias, com sua mulher Safira, vendeu uma propriedade e reteve parte do preço.', 'Atos 5:1-2', 43, 5, 1, 'dificil'),
(149, 'Qual jovem caiu da janela durante uma longa pregação de Paulo e foi ressuscitado?', '["Onésimo", "Êutico", "Timóteo", "Tíquico"]'::jsonb, 1, 'Êutico adormeceu enquanto Paulo pregava e caiu do terceiro andar.', 'Atos 20:9', 43, 20, 9, 'dificil'),
(150, 'Por qual escravo fugitivo Paulo intercede na carta a Filemom?', '["Demas", "Onésimo", "Epafras", "Tito"]'::jsonb, 1, 'Paulo pede a Filemom que receba Onésimo como irmão amado.', 'Filemom 1:10', 56, 1, 10, 'dificil')
) as v(ordem, pergunta, opcoes, correta, explicacao, referencia, livro, cap, vers, nivel)
where not exists (select 1 from quiz_perguntas where ordem >= 66);
notify pgrst, 'reload schema';
