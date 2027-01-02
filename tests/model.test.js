import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ARMORS, ARMOR_BY_NAME, ARMOR_REINOS, armorReino, SCENES, SCENE_REGIONS } from '../src/lib/armors.js';
import {
  ALLOWED_AVATARS, FACE_IDS, FEMALE_FACES, MALE_FACES, NPC_FACES, NPC_FEMALE_FACES, NPC_MALE_FACES,
  allowedArmors, canControlChar, canCreateNpc, canOpenCharPanel, canManageChar, canSeeChar, charStatus, detectArmorBreaks, mergeCharacters, mergeMessages, normalizeChar, normalizeMsg, notificationForMessages, parseImgCard, resolveArmorByImgId, resolveSceneByImgId, sortCharsForScene, shouldShowWelcome, welcomeState, WELCOME_COOLDOWN_MS, entryNoticeText, shouldPostEntryNotice, ENTRY_NOTICE_COOLDOWN_MS, ENTRY_NOTICE_TTL_SECONDS, tempMessageTtlMs, isTempMessageVisible, SYSTEM_FACE_ID, SYSTEM_HELP, GUIDE_INTRO,
  NO_ARMOR, RANDOM_FEMALE_NAMES, RANDOM_MALE_NAMES, TESTS, paMax, randomName, rollAction, rollTechnique, rollTest, serializeChar, serializeMsg, tierForPoints,
  totalStats, validateChar, validateMsg, DICE_SKINS, DICE_SKIN_IDS, DEFAULT_DICE_SKIN, normalizeDiceSkin, normalizeSpecialDiceSkins, specialDiceSkin,
  ARENA_MAX_EXCHANGES, applyArenaExchange, arenaAttackPlan, arenaBusyUid, arenaMatchExpired, arenaReactionPlan, normalizeArenaMatch, normalizeArenaPlayer, resolveArenaExchange,
  APP_VERSION, sceneById, sceneLocalText, sceneLocalMessageText, readingTimeSeconds, LOCAL_MESSAGE_MIN_SECONDS, LOCAL_MESSAGE_MAX_SECONDS,
  CLEAR_MESSAGE_TTL_SECONDS, clearMessageText, isClearNoticeVisible, faceExpressionForRoll,
} from '../src/lib/model.js';

test('versão do jogo exibida no topo', () => {
  assert.equal(APP_VERSION, '2.6');
});

test('cara de bravo só ao atacar saudável (Golpe/Especial, inclusive crítico)', () => {
  assert.equal(faceExpressionForRoll('⚔️ Golpe: avança\n8 PONTOS', 'roll', 'saudavel'), 'bravo');
  assert.equal(faceExpressionForRoll('✦ Meteoro de Pégaso\n9 PONTOS', 'spell', 'saudavel'), 'bravo');
  assert.equal(faceExpressionForRoll('⚔️ Golpe: avança\n❌ ERRO CRÍTICO ❌\n0 PONTOS', 'crit', 'saudavel'), 'bravo');
  assert.equal(faceExpressionForRoll('✦ Meteoro de Pégaso\n❌ ERRO CRÍTICO ❌\n0 PONTOS', 'crit', null), 'bravo');
  assert.equal(faceExpressionForRoll('🛡️ Defesa: bloqueia\n7 PONTOS', 'roll', 'saudavel'), null);
  assert.equal(faceExpressionForRoll('💨 Esquiva: salta\n7 PONTOS', 'roll', 'saudavel'), null);
  assert.equal(faceExpressionForRoll('👁️ Sentir o cosmo\n7 PONTOS', 'roll', 'saudavel'), null);
  assert.equal(faceExpressionForRoll('🎲 1d6\n4 PONTOS', 'roll', 'saudavel'), null);
  // Ferido mantém a expressão do status: a cara brava não apaga o dano.
  assert.equal(faceExpressionForRoll('⚔️ Golpe: avança\n8 PONTOS', 'roll', 'machucado'), null);
  assert.equal(faceExpressionForRoll('✦ Meteoro de Pégaso\n9 PONTOS', 'spell', 'sangrando'), null);
  assert.equal(faceExpressionForRoll('⚔️ Golpe: avança\n8 PONTOS', 'roll', 'desmaiado'), null);
});

test('armaduras: 96 (jogador 14/20/12 c/ Sem armadura, NPC 21 Bronze/19 Prata/10 Ouro)', () => {
  assert.equal(ALL_ARMORS.length, 96);
  const by = (t, npc) => ALL_ARMORS.filter((a) => a.tier === t && Boolean(a.specialOnly) === npc).length;
  assert.deepEqual([by('Bronze', false), by('Prata', false), by('Ouro', false)], [14, 20, 12]);
  assert.deepEqual([by('Bronze', true), by('Prata', true), by('Ouro', true)], [21, 19, 10]);
  assert.deepEqual(ARMOR_BY_NAME['Pégaso'].specials, ['Meteoro de Pégaso', 'Turbilhão de Pégaso', 'Cometa de Pégaso']);
  assert.deepEqual(ARMOR_BY_NAME['Dragão'].specials, ['Dragão Voador', 'Cólera do Dragão']); // só 2 técnicas
  assert.equal(ARMOR_BY_NAME['Sagitário'].minPts, 30);
  assert.equal(ARMOR_BY_NAME['Peixe Austral'].specials.length, 3);
  assert.equal(ARMOR_BY_NAME['Cassiopeia'].specials.length, 3);
  assert.equal(ARMOR_BY_NAME['Camaleão'].specials.length, 3);
});

test('armaduras separadas por reino (Santuário/Asgard/Fortaleza/Submundo)', () => {
  assert.deepEqual(ARMOR_REINOS.map((r) => r.label), ['Santuário', 'Asgard', 'Fortaleza', 'Submundo']);
  const conta = (reino) => ALL_ARMORS.filter((a) => a.reino === reino).length;
  assert.deepEqual(['Santuario', 'Asgard', 'Fortaleza', 'Submundo'].map(conta), [52, 8, 8, 28]);
  assert.equal(armorReino('Pégaso'), 'Santuario');
  assert.equal(armorReino('Belerofonte'), 'Santuario'); // Cavaleiro Negro
  assert.equal(armorReino('Soldado Raso'), 'Santuario');
  assert.equal(armorReino('Benetnash Eta'), 'Asgard');
  assert.equal(armorReino('Soldado Asgardiano'), 'Asgard');
  assert.equal(armorReino('Soldado Marina'), 'Fortaleza');
  assert.equal(armorReino('Espectro Raso'), 'Submundo');
  assert.equal(armorReino('Sirene'), 'Fortaleza'); // Marina de Poseidon
  assert.equal(armorReino('Esqueleto'), 'Submundo');
  assert.equal(armorReino('Wyvern'), 'Submundo'); // Juiz de Hades
  assert.ok(ALL_ARMORS.every((a) => a.reino));
});

test('pontos e patente do original', () => {
  assert.equal(totalStats({ F: 2, H: 2, V: 2, C: 2, A: 1, R: 1 }), 10);
  assert.equal(tierForPoints(10), 'Bronze');
  assert.equal(tierForPoints(20), 'Prata');
  assert.equal(tierForPoints(30), 'Ouro');
});

test('ficha nova de jogador só Bronze; evolução libera Prata/Ouro', () => {
  const nova = allowedArmors({ pts: 10, isNew: true });
  assert.ok(nova.every((a) => a.tier === 'Bronze'));
  const prata = allowedArmors({ pts: 20 });
  assert.ok(prata.some((a) => a.name === 'Águia'));
  assert.ok(!prata.some((a) => a.name === 'Leão'));
  const ouro = allowedArmors({ pts: 30, taken: new Set(['Leão']) });
  assert.ok(!ouro.some((a) => a.name === 'Leão'));
  assert.ok(!ouro.some((a) => a.specialOnly));
  const gm = allowedArmors({ pts: 10, isGM: true, unlockSpecials: true });
  assert.ok(gm.some((a) => a.name === 'Wyvern'));
});

test('rolagens do original: golpe/defesa/esquiva e técnica', () => {
  const c = normalizeChar({ name: 'Seiya', armorName: 'Pégaso' });
  assert.equal(rollAction(c, 'attack', 4).total, 6); // 4+F2
  assert.equal(rollAction(c, 'dodge', 4).total, 6); // 4+H2
  const def = rollAction(c, 'defense', 4);
  assert.equal(def.total, 5); // 4+A1
  assert.equal(def.armorSpent, 1);
  const semArmadura = rollAction({ ...c, armorHp: 0 }, 'defense', 4);
  assert.equal(semArmadura.blocked, 'armor'); // quebrada: só esquiva
  assert.equal(rollTechnique(c, 0, 4).total, 7); // 4+C1+2, custo 1
  assert.equal(rollTechnique(c, 2, 4).total, 9); // 4+C1+4, custo 3
  assert.equal(rollTechnique({ ...c, cosmo: 1 }, 2, 4).blocked, 'cosmo');
});

test('atributo zerado bloqueia a ação', () => {
  const c = normalizeChar({ name: 'Fraco', attrs: { F: 0, H: 1, V: 1, C: 1, A: 1, R: 1 } });
  assert.equal(rollAction(c, 'attack', 6).blocked, 'zero');
});

test('normalização, serialização e validação da ficha', () => {
  const c = normalizeChar({ id: 'c1', name: 'Shiryu', face: '🧑🏻', armorName: 'Dragão', stats: { F: 2, H: 2, V: 2, C: 2, A: 1, R: 1 }, hp: 99, maxHp: 10 });
  assert.equal(c.hp, 10);
  assert.equal(c.cosmoMax, 6);
  assert.deepEqual(validateChar(serializeChar(c)), []);
  assert.ok(validateChar({ ...serializeChar(c), armorName: 'Inexistente' }).length);
  // Dragão: 2 técnicas na ficha/UI; ficha antiga migra e some a Cólera dos Cem Dragões
  assert.deepEqual(c.specials, ['Dragão Voador', 'Cólera do Dragão']);
  const antigo = normalizeChar({ ...c, specials: ['Cólera do Dragão', 'Dragão Voador', 'Cólera dos Cem Dragões'] });
  assert.deepEqual(antigo.specials, ['Dragão Voador', 'Cólera do Dragão']);
  assert.equal(serializeChar(c).specials.length, 3); // compatível com as regras atuais do Firebase
  assert.deepEqual(normalizeChar(serializeChar(c)).specials, c.specials);
});

test('status de vida', () => {
  assert.equal(charStatus(10, 10).id, 'saudavel');
  assert.equal(charStatus(5, 10).id, 'machucado');
  assert.equal(charStatus(2, 10).id, 'sangrando');
  assert.equal(charStatus(0, 10).id, 'desmaiado');
  assert.equal(charStatus(-1, 10).id, 'morto');
});

test('merge de fichas/mensagens e limpar tela append-only', () => {
  const chars = mergeCharacters([], { c1: { name: 'Ban', armorName: 'Leão Menor' } }, {});
  assert.equal(chars[0].name, 'Ban');
  const msgs = mergeMessages([], [
    { id: 'm1', author: 'Ban', text: 'oi', createdAt: 1, ts: 1 },
    { id: 'm2', author: 'Narrador', text: 'limpou', kind: 'clear', createdAt: 2, ts: 2 },
    { id: 'm3', author: 'Ban', text: 'depois', createdAt: 3, ts: 3 },
  ]);
  assert.deepEqual(msgs.map((m) => m.id), ['m2', 'm3']);
  assert.equal(msgs[0].kind, 'clear'); // marcador fica, escondendo o que veio antes
  assert.deepEqual(validateMsg({ ...msgs[1], createdAt: 3 }), []);
  assert.equal(serializeMsg(msgs[1]).text, 'depois');
});

test('aviso de limpar a tela some depois de 3 segundos', () => {
  assert.equal(CLEAR_MESSAGE_TTL_SECONDS, 3);
  const text = clearMessageText();
  assert.equal(text, '[TEMP:3] ✦ A tela foi limpa pelo Mestre. Que o cosmo de vocês brilhe!');
  assert.equal(tempMessageTtlMs(text), 3000);
  const now = 100000;
  const novo = { id: 'c1', author: 'Narrador', text, kind: 'clear', createdAt: now, ts: now };
  assert.equal(isClearNoticeVisible(novo, now + 2999), true);
  assert.equal(isClearNoticeVisible(novo, now + 3001), false);
  // Aviso antigo já postado (sem [TEMP:3]) também some passado o tempo.
  const antigo = { ...novo, text: '✦ A tela foi limpa pelo Mestre. Que o cosmo de vocês brilhe!' };
  assert.equal(isClearNoticeVisible(antigo, now + 2999), true);
  assert.equal(isClearNoticeVisible(antigo, now + 3001), false);
  assert.equal(isClearNoticeVisible({ ...novo, kind: 'narrate' }, now), false);
  // Depois que o aviso some, as mensagens de antes da limpeza não voltam.
  const msgs = mergeMessages([], [
    { id: 'm1', author: 'Ban', text: 'antes', createdAt: now - 1000, ts: now - 1000 },
    novo,
    { id: 'm3', author: 'Ban', text: 'depois', createdAt: now + 4000, ts: now + 4000 },
  ]);
  assert.deepEqual(msgs.map((m) => m.id), ['c1', 'm3']);
  assert.equal(isClearNoticeVisible(msgs[0], now + 4000), false);
});

test('sem armadura: PA 0, só Esquiva, vários ao mesmo tempo', () => {
  assert.deepEqual(ARMOR_BY_NAME[NO_ARMOR].specials, ['Punho de Cosmo', 'Rajada de Cosmo', 'Explosão de Cosmo']);
  assert.equal(paMax({ R: 5 }, NO_ARMOR), 0);
  assert.equal(paMax({ R: 2 }, 'Pégaso'), 6);
  const c = normalizeChar({ name: 'Treinando', armorName: NO_ARMOR, attrs: { F: 2, H: 2, V: 2, C: 2, A: 1, R: 5 }, armorHp: 9, armorMax: 15 });
  assert.equal(c.armorHp, 0);
  assert.equal(c.armorMax, 0);
  assert.deepEqual(validateChar(serializeChar(c)), []);
  assert.equal(rollAction(c, 'defense', 6).blocked, 'armor');
  assert.equal(rollAction(c, 'dodge', 4).total, 6);
  assert.equal(rollTechnique(c, 0, 4).total, 8); // 4+C2+2
  // aparece p/ ficha nova e mesmo já havendo outro sem armadura (sem unicidade)
  const nova = allowedArmors({ pts: 10, isNew: true, taken: new Set([NO_ARMOR]) });
  assert.ok(nova.some((a) => a.name === NO_ARMOR));
  const gm = allowedArmors({ pts: 10, isGM: true, unlockSpecials: true, taken: new Set([NO_ARMOR]) });
  assert.ok(gm.some((a) => a.name === NO_ARMOR));
});

test('NPC só GM controla; jogador só a própria ficha', () => {
  const npc = normalizeChar({ name: 'Ancião de Rodório', armorName: 'Sem armadura', isNpc: true, avatar: 'c42' });
  const meu = normalizeChar({ name: 'Seiya', armorName: 'Pégaso', ownerUid: 'uid-1', ownerId: 'p1' });
  const alheio = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', ownerUid: 'uid-2', ownerId: 'p2' });
  const eu = { uid: 'uid-1', playerId: 'p1' };
  assert.equal(canControlChar(npc, eu), false); // jogador não controla NPC
  assert.equal(canOpenCharPanel(npc, eu), false); // nem abre o painel do NPC
  assert.equal(canOpenCharPanel(npc, { ...eu, gm: true }), true); // GM abre
  assert.equal(canControlChar(npc, { ...eu, gm: true }), true); // GM/Narrar controla NPC
  assert.equal(canControlChar(meu, eu), true);
  assert.equal(canControlChar(alheio, eu), false);
  assert.equal(canOpenCharPanel(alheio, eu), false); // painel alheio não abre
  assert.equal(canOpenCharPanel(meu, eu), true); // dono abre o próprio
  assert.equal(canOpenCharPanel(alheio, { ...eu, gm: true }), true); // GM abre qualquer um
  assert.equal(canControlChar(alheio, { ...eu, gm: true }), true);
  const npcSemFlag = normalizeChar({ name: 'Grande Mestre', armorName: 'Sem armadura', avatar: 'c52', ownerUid: 'uid-2' });
  assert.equal(canControlChar(npcSemFlag, eu), false); // rosto NPC também é só GM
  assert.equal(canManageChar(npc, eu), false); // assumir não edita/apaga
  assert.equal(canManageChar(npc, { ...eu, gm: true }), true);
  assert.equal(canManageChar(meu, eu), true);
  assert.equal(canManageChar(alheio, eu), false);
});

test('soldado raso: NPC fraco, repetível, criar NPC só GM', () => {
  assert.equal(canCreateNpc({ gm: false }), false); // jogador não tem acesso ao +NPC
  assert.equal(canCreateNpc({}), false);
  assert.equal(canCreateNpc({ gm: true }), true); // GM mantém
  const soldado = ARMOR_BY_NAME['Soldado Raso'];
  assert.equal(soldado.specialOnly, true);
  assert.equal(soldado.repeatable, true);
  assert.deepEqual(soldado.specials, ['Punho de Treino', 'Investida de Lança', 'Grito de Guerra']);
  // vários soldados ao mesmo tempo (sem unicidade)
  const npc = allowedArmors({ pts: 7, isNew: true, isNpc: true, taken: new Set(['Soldado Raso', 'Soldado Asgardiano', 'Soldado Marina', 'Espectro Raso', 'Belerofonte']) });
  assert.ok(npc.some((a) => a.name === 'Soldado Raso'));
  for (const nome of ['Soldado Asgardiano', 'Soldado Marina', 'Espectro Raso']) {
    assert.equal(ARMOR_BY_NAME[nome].repeatable, true);
    assert.equal(ARMOR_BY_NAME[nome].minPts, 0);
    assert.ok(npc.some((a) => a.name === nome));
  }
  assert.ok(npc.some((a) => a.name === 'Wyvern')); // narrador acessa armaduras NPC
  assert.ok(!npc.some((a) => a.name === 'Belerofonte')); // única continua sumindo
  // jogador não vê armadura NPC nem soldado
  const jogador = allowedArmors({ pts: 10, isNew: true });
  assert.ok(!jogador.some((a) => a.specialOnly));
  const c = normalizeChar({ name: 'Aspirante', armorName: 'Soldado Raso', isNpc: true, avatar: 'c53', attrs: { F: 2, H: 1, V: 1, C: 1, A: 1, R: 1 }, hp: 5, hpMax: 5, cosmo: 3, cosmoMax: 3, armorHp: 3, armorMax: 3 });
  assert.deepEqual(validateChar(serializeChar(c)), []);
  assert.equal(canControlChar(c, {}), false); // soldado NPC: jogador não mexe
  assert.equal(canControlChar(c, { gm: true }), true);
  assert.equal(canManageChar(c, {}), false); // editar/apagar só GM/dono
});

test('NPC oculto: jogador não vê; revelado vê somente leitura; GM controla', () => {
  const oculto = normalizeChar({ name: 'Vilão Surpresa', armorName: 'Wyvern', isNpc: true, avatar: 'c44', hidden: true });
  const antigo = normalizeChar({ name: 'Ancião de Rodório', armorName: 'Sem armadura', isNpc: true, avatar: 'c42' });
  const jogador = { uid: 'uid-1', playerId: 'p1' };
  assert.equal(antigo.hidden, false); // campo ausente = visível
  assert.equal(serializeChar(antigo).hidden, undefined);
  assert.equal(serializeChar(oculto).hidden, true);
  assert.deepEqual(validateChar(serializeChar(oculto)), []);
  assert.equal(canSeeChar(oculto, jogador), false);
  assert.equal(canControlChar(oculto, jogador), false);
  assert.equal(canSeeChar(oculto, { ...jogador, gm: true }), true);
  assert.equal(canControlChar(oculto, { ...jogador, gm: true }), true);
  const revelado = normalizeChar({ ...oculto, hidden: false });
  assert.equal(canSeeChar(revelado, jogador), true);
  assert.equal(canControlChar(revelado, jogador), false); // revelado: jogador só vê o chip
  assert.equal(canOpenCharPanel(revelado, jogador), false); // painel do NPC não abre
  assert.equal(canControlChar(revelado, { ...jogador, gm: true }), true);
  const jogadorOculto = normalizeChar({ name: 'Seiya', armorName: 'Pégaso', hidden: true, ownerUid: 'uid-1' });
  assert.equal(jogadorOculto.hidden, false); // jogador nunca oculto
});

test('ordem da cena: NPCs primeiro da esquerda para a direita, depois jogadores', () => {
  const t = (ms) => `c_${ms.toString(36)}_abcdefghij`;
  const base = 1767000000000;
  const mk = (id, name, extra = {}) => normalizeChar({ id, name, armorName: 'Sem armadura', ...extra });
  // entrada embaralhada (mapa do Firebase não garante ordem)
  const chars = [
    mk(t(base + 4000), 'Soldado Veterano', { isNpc: true, avatar: 'c58' }),
    mk(t(base + 2000), 'Soldado Raso', { isNpc: true, avatar: 'c53' }),
    mk(t(base + 5000), 'Shiryu', { avatar: 'c2', ownerUid: 'uid-1' }),
    mk(t(base + 1000), 'Ancião de Rodório', { isNpc: true, avatar: 'c42' }),
    mk(t(base + 3000), 'Aspirante', { isNpc: true, avatar: 'c54', hidden: true }),
  ];
  const gmView = sortCharsForScene(chars.filter((c) => canSeeChar(c, { gm: true })));
  assert.deepEqual(gmView.map((c) => c.name),
    ['Ancião de Rodório', 'Soldado Raso', 'Aspirante', 'Soldado Veterano', 'Shiryu']);
  assert.equal(gmView[2].hidden, true); // GM vê o oculto na posição dele (🙈)
  const playerView = sortCharsForScene(chars.filter((c) => canSeeChar(c, {})));
  assert.deepEqual(playerView.map((c) => c.name),
    ['Ancião de Rodório', 'Soldado Raso', 'Soldado Veterano', 'Shiryu']); // oculto some p/ jogador
  // createdAt manda quando existe; sem timestamp, ordem de inserção estável
  const comData = sortCharsForScene([
    mk('x2', 'NPC B', { isNpc: true, avatar: 'c53', createdAt: 200 }),
    mk('x1', 'NPC A', { isNpc: true, avatar: 'c54', createdAt: 100 }),
    mk('x3', 'NPC C', { isNpc: true, avatar: 'c55' }),
    mk('x4', 'NPC D', { isNpc: true, avatar: 'c56' }),
  ]);
  assert.deepEqual(comData.map((c) => c.name), ['NPC C', 'NPC D', 'NPC A', 'NPC B']);
});

test('testes CDZ: nomes curtos, 1d6+atributo, sem custo', () => {
  assert.deepEqual(TESTS.map((t) => [t.name, t.key]), [
    ['Sentir', 'C'], ['Ocultar', 'H'],
    ['Mental', 'C'], ['Suportar', 'V'],
  ]);
  const c = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', attrs: { F: 2, H: 3, V: 2, C: 1, A: 1, R: 1 }, cosmo: 4, armorHp: 3 });
  assert.equal(rollTest(c, 'sentir', 6).total, 7); // 6+C1 (total alto, sem banner especial)
  assert.equal(rollTest(c, 'ocultar', 4).total, 7); // 4+H3
  assert.equal(rollTest(c, 'suportar', 1).total, 3); // 1+V2 (erro crítico no cartão)
  assert.equal(rollTest(c, 'mental', 5).total, 6); // 5+C1
  assert.equal(TESTS[0].desc, 'Sentir o cosmo');
  assert.equal(TESTS[0].cardName, 'Sentir o cosmo'); // frase completa no cartão; botão segue curto
  assert.equal(c.cosmo, 4); // sem custo de Cosmo/PA
  assert.equal(c.armorHp, 3);
  assert.throws(() => rollTest(c, 'furtividade', 4), RangeError);
});

test('armadura despedaçada: só na transição PA >0 -> 0', () => {
  const vilao = (armorHp, extra = {}) => normalizeChar({
    id: 'c_vilao', name: 'Cavaleiro das Trevas', armorName: 'Belerofonte',
    isNpc: true, avatar: 'c51', armorHp, armorMax: 3, ...extra,
  });
  // transição dispara (qualquer sessão que sincronizar)
  assert.deepEqual(detectArmorBreaks([vilao(1)], [vilao(0)]).map((c) => c.name), ['Cavaleiro das Trevas']);
  assert.deepEqual(detectArmorBreaks([vilao(3)], [vilao(0)]).length, 1); // golpe forte direto a 0
  // reload/primeira carga já em 0: não repete
  assert.deepEqual(detectArmorBreaks([], [vilao(0)]), []);
  assert.deepEqual(detectArmorBreaks([vilao(0)], [vilao(0)]), []);
  // ainda não quebrou / reparou: nada
  assert.deepEqual(detectArmorBreaks([vilao(2)], [vilao(1)]), []);
  assert.deepEqual(detectArmorBreaks([vilao(0)], [vilao(3)]), []);
  // ficha nova já quebrada não dispara
  assert.deepEqual(detectArmorBreaks([], [vilao(0)]), []);
  // sem armadura nunca dispara
  const sem = (armorHp) => normalizeChar({ id: 'c_sem', name: 'Ancião', armorName: NO_ARMOR, isNpc: true, avatar: 'c42', armorHp, armorMax: 0 });
  assert.deepEqual(detectArmorBreaks([sem(0)], [sem(0)]), []);
  // trocou de armadura no editor já em 0: não é despedaçar em cena
  const trocou = normalizeChar({ id: 'c_vilao', name: 'Cavaleiro das Trevas', armorName: 'Cólquida', isNpc: true, avatar: 'c51', armorHp: 0, armorMax: 3 });
  assert.deepEqual(detectArmorBreaks([vilao(1)], [trocou]), []);
  // NPC oculto: jogador não vê a figura (não vaza), GM vê
  assert.deepEqual(detectArmorBreaks([vilao(1, { hidden: true })], [vilao(0, { hidden: true })]), []);
  assert.equal(detectArmorBreaks([vilao(1, { hidden: true })], [vilao(0, { hidden: true })], { gm: true }).length, 1);
});

test('cartão [IMG:id]: código em qualquer posição, legenda limpa, id tolerante', () => {
  // caso do bug (2026-12-30): apresentação do vilão na SANT01
  const puro = parseImgCard('[IMG:Belerofonte]');
  assert.equal(puro.id, 'Belerofonte');
  assert.equal(puro.caption, '');
  assert.equal(resolveArmorByImgId(puro.id)?.name, 'Belerofonte');
  // prefixo (texto/emoji/quebra/espaços) não pode derrubar o cartão
  for (const texto of [
    '✦ Ele surge das trevas!\n[IMG:Belerofonte] Cavaleiro Negro — PV 10/10',
    '\n  [IMG:Belerofonte] Cavaleiro Negro',
    '⚠️ [img: belerofonte ]',
  ]) {
    const card = parseImgCard(texto);
    assert.ok(card, texto);
    assert.equal(resolveArmorByImgId(card.id)?.name, 'Belerofonte', texto);
    assert.ok(!card.caption.includes('[IMG'), texto); // literal nunca vaza
  }
  const comLegenda = parseImgCard('✦ Ele surge das trevas!\n[IMG:Belerofonte] Cavaleiro Negro — PV 10/10');
  assert.equal(comLegenda.caption, '✦ Ele surge das trevas!\nCavaleiro Negro — PV 10/10');
  // casamento sem acento/caixa e por parte inequívoca do nome
  assert.equal(resolveArmorByImgId('pegaso')?.name, 'Pégaso');
  assert.equal(resolveArmorByImgId('Cavaleiro Negro de Belerofonte')?.name, 'Belerofonte');
  assert.equal(resolveArmorByImgId('Belerof')?.name, 'Belerofonte');
  assert.equal(resolveArmorByImgId('Leão')?.name, 'Leão'); // exato vence Leão Menor
  assert.equal(resolveArmorByImgId('LeaoMenor')?.name, 'Leão Menor'); // nome mais longo vence
  assert.equal(resolveSceneByImgId('rodorio')?.label, 'Vilarejo de Rodório');
  assert.equal(resolveSceneByImgId('Vilarejo de Rodorio')?.id, 'rodorio');
  assert.equal(resolveSceneByImgId('vulcao')?.label, 'Ilha Kanon');
  assert.equal(resolveSceneByImgId('hades')?.label, 'Submundo');
  assert.equal(resolveSceneByImgId('Rozan')?.id, 'rozan');
  assert.equal(resolveSceneByImgId('jamiel')?.label, 'Jamiel');
  // id inexistente/vazio: sem arte, mas ainda é cartão (fallback), sem literal
  const desconhecido = parseImgCard('[IMG:ZumbiAncestral] Ele desperta!');
  assert.equal(resolveArmorByImgId(desconhecido.id), null);
  assert.equal(resolveSceneByImgId(desconhecido.id), null);
  assert.equal(desconhecido.caption, 'Ele desperta!');
  assert.equal(parseImgCard('[IMG:] legenda').id, '');
  assert.equal(resolveArmorByImgId(''), null);
  // segundo código na mesma mensagem também some da legenda
  assert.equal(parseImgCard('[IMG:Belerofonte] a [IMG:Cicno] b').caption, 'a b');
  // mensagem comum não vira cartão
  assert.equal(parseImgCard('Ele surge das trevas!'), null);
  assert.equal(parseImgCard(''), null);
});


test('nome aleatório: gênero, sem repetir atual/usados, toque sorteia outro', () => {
  const zero = (arr) => { arr[0] = 0; return arr; };
  assert.ok(RANDOM_MALE_NAMES.length >= 100);
  for (const n of ['Seiya','Tenma','Frodi','Kojiro','Rigel']) assert.ok(RANDOM_MALE_NAMES.includes(n), n);
  assert.ok(RANDOM_FEMALE_NAMES.length >= 50);
  for (const n of ['Saori','Yuzuriha','Shoko','Lifya','Himeko']) assert.ok(RANDOM_FEMALE_NAMES.includes(n), n);
  assert.equal(new Set(RANDOM_MALE_NAMES).size, RANDOM_MALE_NAMES.length);
  assert.equal(new Set(RANDOM_FEMALE_NAMES).size, RANDOM_FEMALE_NAMES.length);
  assert.ok(RANDOM_MALE_NAMES.includes(randomName('cavaleiro', {}, zero)));
  assert.ok(RANDOM_FEMALE_NAMES.includes(randomName('amazona', {}, zero)));
  // não repete o nome que já está no campo: tocar de novo traz outro
  const first = randomName('cavaleiro', {}, zero);
  assert.notEqual(randomName('cavaleiro', { current: first }, zero), first);
  const firstF = randomName('amazona', {}, zero);
  assert.notEqual(randomName('amazona', { current: firstF }, zero), firstF);
  // evita nome já usado por outra ficha da sala quando há alternativa
  const taken = RANDOM_MALE_NAMES.slice(0, -1);
  assert.equal(randomName('cavaleiro', { taken }, zero), RANDOM_MALE_NAMES.at(-1));
  // todos os nomes cabem no limite da ficha
  assert.ok([...RANDOM_MALE_NAMES, ...RANDOM_FEMALE_NAMES].every((n) => n.length <= 40));
});


test('boas-vindas ao acessar: ficha conferida, criar/instalar, sem spam', () => {
  const now = 1_800_000_000_000;
  // antes das fichas carregarem nunca mostra (não sabe se já tem ficha)
  assert.equal(shouldShowWelcome({ loaded: false, lastShownAt: 0, now }), false);
  // primeira vez nesta sala/aparelho: mostra
  assert.equal(shouldShowWelcome({ loaded: true, lastShownAt: 0, now }), true);
  // recarregar logo depois: não repete (anti-spam)
  assert.equal(shouldShowWelcome({ loaded: true, lastShownAt: now - 60_000, now }), false);
  assert.equal(shouldShowWelcome({ loaded: true, lastShownAt: now - WELCOME_COOLDOWN_MS + 1, now }), false);
  // passados 30 min: recebe de novo ao voltar
  assert.equal(shouldShowWelcome({ loaded: true, lastShownAt: now - WELCOME_COOLDOWN_MS, now }), true);

  const shiryu = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', ownerUid: 'uid-1', ownerId: 'p1', hp: 8, hpMax: 10 });
  const npc = normalizeChar({ name: 'Ancião de Rodório', armorName: 'Sem armadura', isNpc: true, avatar: 'c42' });
  // com ficha própria (uid ou playerId legado): bem-vindo de volta com nome/PV
  for (const quem of [{ uid: 'uid-1' }, { playerId: 'p1' }]) {
    const w = welcomeState([npc, shiryu], quem);
    assert.equal(w.hasSheet, true);
    assert.match(w.title, /Bem-vindo de volta, Shiryu/);
    assert.match(w.body, /Armadura de Dragão • PV 8\/10/);
    assert.match(w.installTip, /Instalar aplicativo/);
  }
  // sem ficha (só NPC/alheia na sala): orienta criar
  const sem = welcomeState([npc], { uid: 'uid-9', playerId: 'p9' });
  assert.equal(sem.hasSheet, false);
  assert.match(sem.title, /Bem-vindo ao Santuário/);
  assert.match(sem.body, /ainda não tem ficha/);
  assert.match(sem.body, /Criar minha ficha/);
  // já instalado como app: sem dica de instalar
  assert.equal(welcomeState([shiryu], { uid: 'uid-1', installed: true }).installTip, null);
  assert.equal(welcomeState([], { installed: true }).installTip, null);
  // sem armadura: frase própria, sem "Armadura de Sem armadura"
  const livre = normalizeChar({ name: 'Aspirante', armorName: 'Sem armadura', ownerId: 'p2', hp: 10, hpMax: 10 });
  const wLivre = welcomeState([livre], { playerId: 'p2' });
  assert.match(wLivre.body, /sem armadura, só com o próprio cosmo/);
  assert.ok(!wLivre.body.includes('Armadura de Sem armadura'));
});

test('aviso de entrada: temporário de 2s, sem/com ficha, sem spam', () => {
  const now = 1_800_000_000_000;
  assert.equal(ENTRY_NOTICE_TTL_SECONDS, 2);
  // só depois de sincronizar e online; primeira entrada avisa
  assert.equal(shouldPostEntryNotice({ loaded: false, online: true, now }), false);
  assert.equal(shouldPostEntryNotice({ loaded: true, online: false, now }), false);
  assert.equal(shouldPostEntryNotice({ loaded: true, online: true, lastPostedAt: 0, now }), true);
  // recarregar/reconectar/outra aba em seguida não repete
  assert.equal(shouldPostEntryNotice({ loaded: true, online: true, lastPostedAt: now - 1000, now }), false);
  assert.equal(shouldPostEntryNotice({ loaded: true, online: true, lastPostedAt: now - ENTRY_NOTICE_COOLDOWN_MS + 1, now }), false);
  // voltar depois do anti-spam avisa de novo
  assert.equal(shouldPostEntryNotice({ loaded: true, online: true, lastPostedAt: now - ENTRY_NOTICE_COOLDOWN_MS, now }), true);

  const shiryu = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', ownerUid: 'uid-1', ownerId: 'p1' });
  const npc = normalizeChar({ name: 'Ancião de Rodório', armorName: 'Sem armadura', isNpc: true, avatar: 'c42', ownerUid: 'uid-9' });
  // sem ficha própria: cosmo diferente (NPC/alheia não conta)
  assert.equal(entryNoticeText([npc, shiryu], { uid: 'uid-9', playerId: 'p9' }),
    '[TEMP:2] ✦ Um cosmo diferente acabou de chegar...');
  // com ficha própria (uid ou playerId legado): anuncia o personagem
  for (const quem of [{ uid: 'uid-1' }, { playerId: 'p1' }]) {
    assert.equal(entryNoticeText([npc, shiryu], quem),
      '[TEMP:2] ✦ O cosmo de Shiryu acabou de chegar ao Santuário.');
  }
  // TTL de 2s é respeitado de verdade (antes o mínimo era 5s)
  assert.equal(tempMessageTtlMs('[TEMP:2] aviso'), 2000);
  assert.equal(tempMessageTtlMs('mensagem comum'), null);
  const msg = { text: '[TEMP:2] aviso', createdAt: now };
  assert.equal(isTempMessageVisible(msg, now + 1999), true);
  assert.equal(isTempMessageVisible(msg, now + 2001), false);
  // temporária não vira notificação no celular
  assert.equal(notificationForMessages(
    [normalizeMsg({ author: 'Santuário', authorUid: 'outro', kind: 'system', text: entryNoticeText([], {}) })],
    { uid: 'eu', playerId: 'p-eu', enabled: true, permission: 'granted', visibilityState: 'hidden', hasFocus: false },
  ), null);
});

test('rosto do sistema: exclusivo das boas-vindas/dúvidas, não selecionável', () => {
  // fora de todas as listas que alimentam os seletores
  for (const lista of [FACE_IDS, MALE_FACES, FEMALE_FACES, NPC_FACES, NPC_MALE_FACES, NPC_FEMALE_FACES, ALLOWED_AVATARS]) {
    assert.ok(!lista.includes(SYSTEM_FACE_ID));
  }
  // tentar usar numa ficha/mensagem cai no avatar padrão, nunca no guia
  assert.notEqual(normalizeChar({ name: 'Teste', avatar: SYSTEM_FACE_ID }).avatar, SYSTEM_FACE_ID);
  assert.notEqual(normalizeMsg({ author: 'Teste', avatar: SYSTEM_FACE_ID, text: 'oi' }).avatar, SYSTEM_FACE_ID);
  // boas-vindas sempre apresentadas pelo guia, com ou sem ficha
  assert.equal(welcomeState([], {}).guideAvatar, SYSTEM_FACE_ID);
  const own = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', ownerId: 'p1' });
  assert.equal(welcomeState([own], { playerId: 'p1' }).guideAvatar, SYSTEM_FACE_ID);
  // a guia se apresenta nas boas-vindas, com ou sem ficha
  assert.match(GUIDE_INTRO, /^Sou a sua guia/);
  assert.equal(welcomeState([], {}).guideIntro, GUIDE_INTRO);
  assert.equal(welcomeState([own], { playerId: 'p1' }).guideIntro, GUIDE_INTRO);
  // dúvidas cobrem o essencial do sistema atual
  const ajuda = SYSTEM_HELP.map((i) => `${i.title} ${i.body}`).join('\n');
  for (const trecho of ['10 pontos', 'PV = V×5', 'PA = R×3', 'Golpe', 'Especial', 'Defesa usa a armadura', 'sempre perde 1 PA', 'Esquiva é tudo ou nada', 'Sentir o cosmo', 'erro crítico']) {
    assert.ok(ajuda.includes(trecho), trecho);
  }
});


test('notificações opção 1: fora de foco avisa, agrupado, sem spam da própria', () => {
  const base = { uid: 'eu', playerId: 'p-eu', roomCode: 'SANT01', enabled: true, permission: 'granted', visibilityState: 'hidden', hasFocus: false };
  const outra = normalizeMsg({ id: 'm1', author: 'Shiryu', authorUid: 'outro', ownerId: 'p-outro', kind: 'chat', text: 'Ancião, senti um cosmo estranho na colina!' });
  const n = notificationForMessages([outra], base);
  assert.match(n.title, /Shiryu · SANT01/);
  assert.match(n.body, /cosmo estranho/);
  assert.equal(n.tag, 'santuario-SANT01');
  assert.equal(n.url, '/?room=SANT01');
  // em primeiro plano não avisa (já está vendo o chat)
  assert.equal(notificationForMessages([outra], { ...base, visibilityState: 'visible', hasFocus: true }), null);
  // visível mas sem foco (outra janela na frente) avisa
  assert.ok(notificationForMessages([outra], { ...base, visibilityState: 'visible', hasFocus: false }));
  // desligado ou sem permissão não avisa
  assert.equal(notificationForMessages([outra], { ...base, enabled: false }), null);
  assert.equal(notificationForMessages([outra], { ...base, permission: 'default' }), null);
  assert.equal(notificationForMessages([outra], { ...base, permission: 'denied' }), null);
  // própria mensagem (uid ou playerId legado), limpar tela e temporária não avisam
  assert.equal(notificationForMessages([{ ...outra, authorUid: 'eu' }], base), null);
  assert.equal(notificationForMessages([{ ...outra, authorUid: null, ownerId: 'p-eu' }], base), null);
  assert.equal(notificationForMessages([{ ...outra, kind: 'clear' }], base), null);
  assert.equal(notificationForMessages([{ ...outra, text: '[TEMP:60] dica' }], base), null);
  // várias de uma vez: um aviso agrupado com a última
  const segunda = normalizeMsg({ id: 'm2', author: 'Ancião de Rodório', authorUid: 'gm', kind: 'narrate', text: '[IMG:Belerofonte] Uma silhueta surge entre as árvores.' });
  const grupo = notificationForMessages([outra, segunda], base);
  assert.match(grupo.title, /2 mensagens novas/);
  assert.match(grupo.body, /Ancião de Rodório: 🖼️ imagem Uma silhueta/);
  assert.equal(grupo.count, 2);
  // ajuda explica o limite honesto (app fechado não avisa)
  const ajuda = SYSTEM_HELP.map((i) => `${i.title} ${i.body}`).join('\n');
  assert.ok(ajuda.includes('🔔 Notificações'));
  assert.ok(ajuda.includes('fechar o app de vez, não avisa'));
});

test('arena melhor de 3: troca decide por dano que passa, golpe mais fraco que técnica', () => {
  const seiya = normalizeChar({ name: 'Seiya', armorName: 'Pégaso', attrs: { F: 3, H: 2, V: 2, C: 2, A: 1, R: 2 } });
  const shiryu = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', attrs: { F: 2, H: 2, V: 2, C: 2, A: 3, R: 2 } });
  // troca 1 = Golpe (F), troca 2/3 = técnica de Cosmo (mais forte)
  assert.equal(arenaAttackPlan(seiya, 1).bonus, 3);
  assert.match(arenaAttackPlan(seiya, 2).label, /Meteoro de Pégaso/);
  assert.equal(arenaAttackPlan(seiya, 2).bonus, 4); // C2+2
  assert.equal(arenaAttackPlan(seiya, 3).bonus, 5); // C2+3
  // reação: Defesa com armadura se A>=H, senão Esquiva; sem armadura só Esquiva
  assert.equal(arenaReactionPlan(shiryu).kind, 'defesa'); // A3>=H2
  assert.equal(arenaReactionPlan(seiya).kind, 'esquiva'); // A1<H2
  assert.equal(arenaReactionPlan(normalizeChar({ armorName: NO_ARMOR, attrs: { F: 2, H: 1, V: 2, C: 2, A: 5, R: 1 } })).kind, 'esquiva');
  // Seiya golpe 5+3=8 contra Defesa 2+3=5 => 3 de dano; Shiryu golpe 3+2=5 contra Esquiva 4+2=6 => 0
  const ex = resolveArenaExchange(seiya, shiryu, 1, { fromAtk: 5, fromReact: 4, toAtk: 3, toReact: 2 });
  assert.equal(ex.fromDamage, 3);
  assert.equal(ex.toDamage, 0);
  assert.equal(ex.winner, 'from');
  // erro crítico no ataque = total 0
  const crit = resolveArenaExchange(seiya, shiryu, 1, { fromAtk: 1, fromReact: 4, toAtk: 3, toReact: 2 });
  assert.equal(crit.fromAtkTotal, 0);
  assert.equal(crit.winner, 'to');
});

test('arena melhor de 3: primeiro a 2 trocas, empate segue até o teto', () => {
  const base = { id: 'arena_1', fromUid: 'u1', toUid: 'u2', fromCharId: 'c1', toCharId: 'c2', fromName: 'Seiya', toName: 'Shiryu', status: 'active', scoreFrom: 0, scoreTo: 0, round: 1, exchanges: {} };
  const win = (round, winner) => ({ round, winner });
  let m = applyArenaExchange(base, win(1, 'from'));
  assert.equal(m.status, 'active');
  assert.equal(m.scoreFrom, 1);
  m = applyArenaExchange(m, win(2, 'to'));
  assert.equal(m.status, 'active'); // 1x1, terceira troca decide
  m = applyArenaExchange(m, win(3, 'from'));
  assert.equal(m.status, 'done');
  assert.equal(m.winnerName, 'Seiya');
  assert.equal(Object.keys(m.exchanges).length, 3);
  // 2x0 fecha na segunda troca
  let m2 = applyArenaExchange(applyArenaExchange(base, win(1, 'to')), win(2, 'to'));
  assert.equal(m2.status, 'done');
  assert.equal(m2.winnerUid, 'u2');
  // empates não pontuam; no teto, placar igual é empate
  let m3 = base;
  for (let r = 1; r <= ARENA_MAX_EXCHANGES; r += 1) m3 = applyArenaExchange(m3, win(r, 'draw'));
  assert.equal(m3.status, 'done');
  assert.equal(m3.winnerName, 'Empate');
});

test('arena: presença, desafio expirado e ocupado', () => {
  const player = normalizeArenaPlayer({ charId: 'c_x', name: 'Seiya', avatar: 'c5', armorName: 'Pégaso', color: '#38bdf8', at: 10, sessionId: 's_1' }, 'uid-1');
  assert.equal(player.uid, 'uid-1');
  assert.equal(player.armorName, 'Pégaso');
  assert.equal(normalizeArenaPlayer(null, 'u'), null);
  const match = normalizeArenaMatch({ fromUid: 'u1', toUid: 'u2', status: 'pending', expiresAt: 1000, exchanges: { 0: { round: 1, winner: 'from' } } }, 'arena_9');
  assert.equal(match.id, 'arena_9');
  assert.equal(match.exchanges.length, 1);
  assert.equal(arenaMatchExpired(match, 999), false);
  assert.equal(arenaMatchExpired(match, 1001), true);
  assert.equal(arenaBusyUid([match], 'u1', 999), true);
  assert.equal(arenaBusyUid([match], 'u1', 1001), false); // expirado libera
  assert.equal(arenaBusyUid([{ ...match, status: 'active', expiresAt: 0 }], 'u2', 5000), true);
  assert.equal(arenaBusyUid([{ ...match, status: 'done' }], 'u1', 999), false);
  const ajuda = SYSTEM_HELP.map((i) => `${i.title} ${i.body}`).join('\n');
  assert.ok(ajuda.includes('Arena — Melhor de 3'));
  assert.ok(ajuda.includes('dois jogadores online'));
});

test('dado de cada técnica: padrão Cósmico, escolha por especial e carimbo', () => {
  assert.deepEqual(DICE_SKIN_IDS, ['agua','raio','gelo','fogo','cosmico','correntes','pedra','fera','musical','vento']);
  assert.equal(DICE_SKINS.length, 10);
  assert.equal(normalizeDiceSkin(undefined), DEFAULT_DICE_SKIN);
  assert.deepEqual(normalizeSpecialDiceSkins(undefined, 3), ['cosmico','cosmico','cosmico']);
  const c = normalizeChar({ name: 'Shun', armorName: 'Andrômeda', specialDice: 'correntes,vento' });
  assert.deepEqual(c.specialDiceSkins, ['correntes','vento','cosmico']);
  assert.equal(specialDiceSkin(c, 0), 'correntes');
  assert.equal(specialDiceSkin(c, 1), 'vento');
  assert.equal(specialDiceSkin(c, 2), 'cosmico');
  assert.equal(serializeChar(c).specialDice, 'correntes,vento,cosmico');
  assert.deepEqual(normalizeChar(serializeChar(c)).specialDiceSkins, c.specialDiceSkins);
  assert.deepEqual(validateChar(serializeChar(c)), []);
  assert.ok(validateChar({ ...serializeChar(c), specialDice: 'correntes,x' }).length);
  assert.deepEqual(normalizeChar({ name: 'Antigo', armorName: 'Pégaso' }).specialDiceSkins, ['cosmico','cosmico','cosmico']);
  assert.equal(arenaAttackPlan(c, 1).diceSkin, 'cosmico'); // golpe comum
  assert.equal(arenaAttackPlan(c, 2).diceSkin, 'correntes'); // técnica 1
  assert.equal(arenaAttackPlan(c, 3).diceSkin, 'vento'); // técnica 2
  const m = normalizeMsg({ author: 'Shun', avatar: 'c4', color: '#ec4899', kind: 'spell', text: 'Corrente\n9 PONTOS', diceSkin: 'correntes' });
  assert.equal(serializeMsg(m).diceSkin, 'correntes');
  assert.deepEqual(validateMsg(m), []);
  assert.equal(normalizeMsg({ author: 'A', text: 'oi' }).diceSkin, null);
  assert.ok(SYSTEM_HELP.some((h) => h.title.includes('Dado de cada técnica')));
});

test('cenários por região fase 1 (Santuário + Jamiel) e mensagem Local', () => {
  assert.equal(SCENES.length, 17);
  assert.deepEqual(SCENE_REGIONS.map((r) => r.id), ['santuario', 'jamiel', 'outras']);
  const conta = (reg) => SCENES.filter((sc) => sc.region === reg).length;
  assert.deepEqual(['santuario', 'jamiel', 'outras'].map(conta), [8, 4, 5]);
  for (const sc of SCENES) {
    assert.match(sc.id, /^[a-z][a-z-]{2,31}$/); // padrão das regras Firebase
    assert.ok(sc.local.startsWith('📍Local:'), sc.id);
    assert.ok(sc.local.length <= 500, sc.id);
  }
  assert.equal(sceneLocalText('santuario'), '📍Local: Santuário é a base de operação da ordem dos Cavaleiros de Atena.');
  assert.match(sceneLocalText('doze-casas'), /mini fortalezas/);
  assert.match(sceneLocalText('palacio-mu'), /não tem porta de entrada/);
  assert.equal(sceneById('coliseu').region, 'santuario');
  // 📍Local temporária: tempo de leitura pelo tamanho da descrição
  // (4s + 0,45s/palavra, mínimo 10s, máximo 30s), depois some do chat.
  assert.equal(readingTimeSeconds(sceneLocalText('santuario')), 10); // curta: mínimo
  assert.equal(readingTimeSeconds(sceneLocalText('doze-casas')), 16);
  assert.equal(readingTimeSeconds(sceneLocalText('salao-grande-mestre')), 18); // a mais longa
  assert.equal(readingTimeSeconds('curto'), LOCAL_MESSAGE_MIN_SECONDS);
  assert.equal(readingTimeSeconds('palavra '.repeat(200)), LOCAL_MESSAGE_MAX_SECONDS);
  for (const sc of SCENES) {
    const msg = sceneLocalMessageText(sc.id);
    assert.ok(msg.endsWith(sc.local), sc.id);
    const ttl = tempMessageTtlMs(msg);
    assert.ok(ttl >= LOCAL_MESSAGE_MIN_SECONDS * 1000 && ttl <= 18 * 1000, `${sc.id}: ${ttl}`);
    const posted = { text: msg, createdAt: 1000 };
    assert.equal(isTempMessageVisible(posted, 1000 + ttl - 1), true, sc.id);
    assert.equal(isTempMessageVisible(posted, 1000 + ttl + 1), false, sc.id);
  }
});
