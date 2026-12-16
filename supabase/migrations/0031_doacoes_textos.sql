-- Etapa 1 · parte 4: textos e ordem da tela Doar (só aparência; split, repasses e contas não mudam).
alter table config add column if not exists doacoes jsonb not null default '{
  "sub": "Contribua com a obra e com os projetos da {igreja}",
  "versiculo": "“Cada um contribua segundo propôs no seu coração; não com tristeza, ou por necessidade; porque Deus ama ao que dá com alegria.” — 2 Coríntios 9:7",
  "padrao": "oferta",
  "exterior": true,
  "tipos": [
    {"id":"dizimo","nome":"Dízimo","sub":"A décima parte, entregue com gratidão","visivel":true},
    {"id":"oferta","nome":"Oferta","sub":"Para a obra e os projetos da {igreja}","visivel":true},
    {"id":"missoes","nome":"Missões","sub":"Evangelismo e ajuda social na Vila Apaco e no interior do Maranhão","visivel":true},
    {"id":"primicias","nome":"Primícias","sub":"As primeiras porções, consagradas ao Senhor","visivel":true},
    {"id":"rede_rosa","nome":"Rede Rosa","sub":"Vai direto para a conta da Rede Rosa","visivel":true},
    {"id":"rede_azul","nome":"Rede Azul","sub":"Vai direto para a conta da Rede Azul","visivel":true},
    {"id":"rede_santa","nome":"Rede Santa","sub":"Vai direto para a conta da Rede Santa","visivel":true},
    {"id":"rede_familia","nome":"Rede da Família","sub":"Vai direto para a conta da Rede da Família","visivel":true}
  ]
}'::jsonb;
