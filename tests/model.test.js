import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ARMORS, ARMOR_BY_NAME } from '../src/lib/armors.js';
import {
  allowedArmors, canControlChar, canManageChar, charStatus, mergeCharacters, mergeMessages, normalizeChar,
  NO_ARMOR, paMax, rollAction, rollTechnique, serializeChar, serializeMsg, tierForPoints,
  totalStats, validateChar, validateMsg,
} from '../src/lib/model.js';

test('armaduras: 90 (jogador 11/20/12 c/ Sem armadura, NPC 18 Bronze/19 Prata/10 Ouro)', () => {
  assert.equal(ALL_ARMORS.length, 90);
  const by = (t, npc) => ALL_ARMORS.filter((a) => a.tier === t && Boolean(a.specialOnly) === npc).length;
  assert.deepEqual([by('Bronze', false), by('Prata', false), by('Ouro', false)], [11, 20, 12]);
  assert.deepEqual([by('Bronze', true), by('Prata', true), by('Ouro', true)], [18, 19, 10]);
  assert.deepEqual(ARMOR_BY_NAME['Pégaso'].specials, ['Meteoro de Pégaso', 'Turbilhão de Pégaso', 'Cometa de Pégaso']);
  assert.equal(ARMOR_BY_NAME['Sagitário'].minPts, 30);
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
  assert.deepEqual(validateMsg({ ...msgs[1], createdAt: 3 }), []);
  assert.equal(serializeMsg(msgs[1]).text, 'depois');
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

test('NPC assumível de outro aparelho; jogador só dono/GM', () => {
  const npc = normalizeChar({ name: 'Ancião de Rodório', armorName: 'Sem armadura', isNpc: true, avatar: 'c42' });
  const meu = normalizeChar({ name: 'Seiya', armorName: 'Pégaso', ownerUid: 'uid-1', ownerId: 'p1' });
  const alheio = normalizeChar({ name: 'Shiryu', armorName: 'Dragão', ownerUid: 'uid-2', ownerId: 'p2' });
  const eu = { uid: 'uid-1', playerId: 'p1' };
  assert.equal(canControlChar(npc, eu), true); // narrador assume NPC do GM
  assert.equal(canControlChar(meu, eu), true);
  assert.equal(canControlChar(alheio, eu), false);
  assert.equal(canControlChar(alheio, { ...eu, gm: true }), true);
  const npcSemFlag = normalizeChar({ name: 'Grande Mestre', armorName: 'Sem armadura', avatar: 'c52', ownerUid: 'uid-2' });
  assert.equal(canControlChar(npcSemFlag, eu), true); // rosto NPC também assume
  assert.equal(canManageChar(npc, eu), false); // assumir não edita/apaga
  assert.equal(canManageChar(npc, { ...eu, gm: true }), true);
  assert.equal(canManageChar(meu, eu), true);
  assert.equal(canManageChar(alheio, eu), false);
});

test('soldado raso: NPC fraco, repetível, criar NPC sem GM', () => {
  const soldado = ARMOR_BY_NAME['Soldado Raso'];
  assert.equal(soldado.specialOnly, true);
  assert.equal(soldado.repeatable, true);
  assert.deepEqual(soldado.specials, ['Punho de Treino', 'Investida de Lança', 'Grito de Guerra']);
  // vários soldados ao mesmo tempo (sem unicidade)
  const npc = allowedArmors({ pts: 7, isNew: true, isNpc: true, taken: new Set(['Soldado Raso', 'Belerofonte']) });
  assert.ok(npc.some((a) => a.name === 'Soldado Raso'));
  assert.ok(npc.some((a) => a.name === 'Wyvern')); // narrador acessa armaduras NPC
  assert.ok(!npc.some((a) => a.name === 'Belerofonte')); // única continua sumindo
  // jogador não vê armadura NPC nem soldado
  const jogador = allowedArmors({ pts: 10, isNew: true });
  assert.ok(!jogador.some((a) => a.specialOnly));
  const c = normalizeChar({ name: 'Aspirante', armorName: 'Soldado Raso', isNpc: true, avatar: 'c53', attrs: { F: 2, H: 1, V: 1, C: 1, A: 1, R: 1 }, hp: 5, hpMax: 5, cosmo: 3, cosmoMax: 3, armorHp: 3, armorMax: 3 });
  assert.deepEqual(validateChar(serializeChar(c)), []);
  assert.equal(canControlChar(c, {}), true);
  assert.equal(canManageChar(c, {}), false); // editar/apagar só GM/dono
});
