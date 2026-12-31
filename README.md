# Santuário VTT — Guerra Santa

Mesa de RPG virtual dos Cavaleiros (CDZ), em tempo real, no mesmo motor
do Grimório VTT: React/Vite + Firebase Realtime Database com salas
(`rooms/<código>`), login anônimo, presença, fichas endereçáveis com
transações por campo (PV/Cosmo/Armadura), mensagens append-only, PIN do
GM com hash, sons com vibração e PWA instalável.

A versão antiga (arquivo único, `localStorage`) está preservada em
`legacy-index.html`; o `firebase_sync_snippet.js` (Firestore) ficou como
estava e **não** é mais usado pelo app novo. As fichas salvas no
`localStorage` da versão antiga não migram automaticamente.

## Sistema (extraído do original)

- Atributos **F/H/V/C/A/R**, mínimo 1, soma máxima de **40 pontos**.
- Patente pela soma: **<20 Bronze, ≥20 Prata, ≥30 Ouro**.
- **46 armaduras** (10 Bronze, 20 Prata, 12 Ouro, 4 Especiais GM/NPC),
  cada uma com ícone, cor, mito e técnicas próprias. Ficha nova de jogador só
  veste Bronze; evoluir os pontos libera Prata/Ouro; armadura já vestida
  por outro jogador some da lista; aleatório 1× por ficha (jogador).
- Padrão: **PV 10 / Cosmo 6 / Armadura 6** (máximos editáveis na ficha).
- **Golpe** 1d6+F · **Esquiva** 1d6+H · **Defesa** 1d6+A gastando 1 de
  Armadura (sem Armadura, 1d6 puro; ao zerar, ela quebra e volta à urna).
- **Técnica** i (0–2): custa i+1 de Cosmo, total 1d6+C+(i+2).
- Melhorias vindas do Grimório: erro crítico no 1 (0 pontos + malefício
  conforme a ação), atributo zerado bloqueia com alerta, status de vida
  (Saudável/Machucado/Sangrando/Desmaiado/Morto em PV −1), balões na cor
  do personagem, fala 💬 / grito 🗯️ (maiúsculas), cartões de narração
  `[IMG:<armadura|cena>] Legenda`, mensagem temporária `[TEMP:60] ...`,
  "Narrador digitando...", limpar tela sem apagar histórico.
- Cenários: Santuário, Vulcão, Asgard, Poseidon, Hades (paletas/templo
  do original; arte de fundo entra depois em `src/lib/sceneImages.js`,
  retratos em `src/lib/faceImages.js` — ids `c1..c20` reservados).

## Rodar local

```bash
npm install
npm test
npm run dev     # ou npm run build && npm run preview
```

Sem Firebase ativado (ou sem rede/permissão), o app cai para **modo
local** neste aparelho (`localStorage`), com aviso na tela — dá para
testar tudo offline. Sala padrão: `SANT01` (`?room=CODIGO` troca; toque
no código no topo para gerar um código forte).

## Ordem segura de ativação no Firebase (console)

Projeto: **santuario-cabc5** (o mesmo do snippet antigo). O app usa o
**Realtime Database** (`santuario-cabc5-default-rtdb.firebaseio.com`),
não o Firestore.

1. **Criar o Realtime Database** no console (se ainda não existir),
   começando em modo bloqueado/teste — as regras finais entram no passo 5.
2. **Authentication → Sign-in method → Anônimo: ativar.** Desmarcar a
   limpeza automática de contas anônimas (senão o `uid` muda em 30 dias
   e o jogador perde o dono da ficha).
3. **Publicar o app** (GitHub → Vercel) e todos recarregarem.
4. **Testar numa sala nova de código forte** em dois aparelhos: criar
   ficha, mensagem, rolagem, PV/Cosmo/Armadura, entrar como GM (o
   primeiro acesso **define** o PIN da sala — use um PIN forte, ele não
   pode ser trocado pela API depois).
5. **Aplicar `database.rules.json`** em Realtime Database → Regras →
   colar por cima → Publicar. (Guarde as regras anteriores para rollback.)
6. **Testar de novo** a sala de teste e depois a `SANT01`.
7. Rollback: colar as regras guardadas e publicar; as regras não apagam
   dados. Para voltar o app, reverter o commit no GitHub.

## Segurança (limites honestos)

Igual ao Grimório: as regras exigem login anônimo, validam
tipos/tamanhos/enums (armadura, cenário, atributos, PV/Cosmo/Armadura,
técnicas), presença só da própria sessão, mensagens append-only e PIN do
GM imutável depois de definido. Mas sem Cloud Functions/custom claims o
PIN é barreira de uso, não segurança total: quem souber o código da sala
e fizer login anônimo (grátis) lê a sala e grava fichas/mensagens
válidas. Use código de sala forte, não divulgue o link e não coloque
dados sensíveis nas fichas/chat. Login real (Google/e-mail) + regras por
dono/GM é o caminho futuro.
