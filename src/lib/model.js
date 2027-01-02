// Lógica pura do Santuário VTT — Guerra Santa.
// Sistema extraído do index.html original (legacy-index.html):
// - Atributos F/H/V/C/A/R, mínimo 1 cada, soma máxima de 40 pontos.
// - Patente pela soma: <20 Bronze, >=20 Prata, >=30 Ouro.
// - Armadura exige pontos mínimos (Bronze 10, Prata 20, Ouro 30,
//   Especiais 28–30 só GM/NPC); ficha nova de jogador só Bronze.
// - PV 10 / Cosmo 6 / Armadura 6 por padrão (máximos editáveis).
// - Golpe = 1d6+F, Esquiva = 1d6+H, Defesa = 1d6+A gastando 1 de
//   Armadura (sem Armadura, Defesa = 1d6 puro).
// - Técnica i (0..2): custa i+1 de Cosmo, total 1d6+C+(i+2).
// Sem dependência de React/Firebase: testável com node --test.
import { ALL_ARMORS, ARMOR_BY_NAME, AVATAR_FACES, SCENES } from './armors.js';

// Versão exibida no topo; a cada atualização publicada sobe 0.1 (1.8 → 1.9 → 2.0 → 2.1...).
export const APP_VERSION = '2.6';
export const SCHEMA_VERSION = 2;
export const MSG_PAGE_SIZE = 200;
export const LIMITS = { name: 40, author: 60, message: 500, attr: 20, statMax: 999, roomCodeMin: 3, roomCodeMax: 32 };
export const ATTR_KEYS = ['F', 'H', 'V', 'C', 'A', 'R'];
export const ATTR_LABELS = { F: 'Força', H: 'Habilidade', V: 'Vitalidade', C: 'Cosmo', A: 'Armadura', R: 'Resistência' };
export const DEFAULT_ATTRS = { F: 2, H: 2, V: 2, C: 1, A: 1, R: 2 };
export const MAX_POINTS = 40;
export const START_POINTS = 10;
export const pvMax = (attrs) => Math.max(1, (attrs?.V || 0) * 5);
export const NO_ARMOR = 'Sem armadura';
export const paMax = (attrs, armorName) => armorName === NO_ARMOR ? 0 : Math.max(0, (attrs?.R || 0) * 3);
export const SCENE_IDS = SCENES.map((s) => s.id);
export const sceneById = (id) => SCENES.find((s) => s.id === id) || null;
export const sceneLocalText = (id) => sceneById(id)?.local || `📍Local: ${sceneById(id)?.label || id}.`;
export const ARMOR_NAMES = ALL_ARMORS.map((a) => a.name);
// Rostos: retratos c1..c22 (src/lib/faceImages.js); emojis do original
// continuam aceitos para fichas/mensagens legadas.
export const FACE_IDS = Array.from({ length: 102 }, (_, i) => `c${i + 1}`);
export const NPC_FACES = [...Array.from({ length: 54 }, (_, i) => `c${26 + i}`), 'c82', 'c83', 'c84', 'c85', 'c86', 'c87', 'c88', 'c89', 'c90', 'c91', 'c92', 'c93'];
export const NPC_MALE_FACES = ['c26','c28','c29','c31','c33','c34','c36','c37','c42','c43','c44','c45','c46','c51','c52','c53','c54','c55','c56','c57','c58','c59','c61','c63','c65','c66','c67','c69','c70','c72','c74','c75','c76','c77','c78','c79','c83','c84','c85','c86','c87','c88','c89'];
export const NPC_FEMALE_FACES = ['c27','c30','c32','c35','c38','c39','c40','c41','c47','c48','c49','c50','c60','c62','c64','c68','c71','c73','c82','c90','c91','c92','c93'];
export const MALE_FACES = ['c1','c2','c3','c4','c5','c8','c9','c10','c13','c14','c15','c17','c18','c20','c21','c81','c98','c99','c100','c101','c102'];
export const FEMALE_FACES = ['c6','c7','c11','c12','c16','c19','c22','c23','c24','c25','c80','c94','c95','c96','c97'];
export const SYSTEM_AVATARS = ['📜', '✦', '⚠️', '🎲', '😵', '💀'];
// Rosto exclusivo do Guia do Sistema: aparece nas boas-vindas e nas
// dúvidas do sistema. Fica fora de FACE_IDS, das listas de
// jogador/NPC e de ALLOWED_AVATARS — ninguém consegue selecioná-lo
// numa ficha ou mensagem.
export const SYSTEM_FACE_ID = 'sistema';
export const ALLOWED_AVATARS = [...AVATAR_FACES, ...FACE_IDS, ...SYSTEM_AVATARS];
export const COLORS = ['#38bdf8', '#f59e0b', '#ec4899', '#22c55e', '#a855f7', '#ef4444', '#e2e8f0', '#f97316'];
export const ALLOWED_MSG_COLORS = [...new Set([...COLORS, ...ALL_ARMORS.map((a) => a.color), '#f5d487'])];
// Skins do dado por especial ("Dado de cada técnica" no editor):
// elemento envolvendo o número grego, com profundidade. Cada técnica
// escolhe a sua; padrão Cósmico p/ ficha antiga/sem escolha.
export const DICE_SKINS = [
  { id: 'agua', label: 'Água', icon: '🌊' },
  { id: 'raio', label: 'Raio', icon: '⚡' },
  { id: 'gelo', label: 'Gelo', icon: '❄️' },
  { id: 'fogo', label: 'Fogo', icon: '🔥' },
  { id: 'cosmico', label: 'Cósmico', icon: '🌌' },
  { id: 'correntes', label: 'Correntes', icon: '⛓️' },
  { id: 'pedra', label: 'Pedra', icon: '🪨' },
  { id: 'fera', label: 'Fera', icon: '🐺' },
  { id: 'musical', label: 'Nota Musical', icon: '🎵' },
  { id: 'vento', label: 'Vento/Furacão', icon: '🌪️' },
];
export const DICE_SKIN_IDS = DICE_SKINS.map((s) => s.id);
export const DEFAULT_DICE_SKIN = 'cosmico';
export const normalizeDiceSkin = (v) => (DICE_SKIN_IDS.includes(v) ? v : DEFAULT_DICE_SKIN);
export function normalizeSpecialDiceSkins(value, count = 3, legacy) {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : value && typeof value === 'object' ? [value[0], value[1], value[2]] : [];
  return Array.from({ length: Math.max(1, Math.min(3, count || 3)) }, (_, i) => normalizeDiceSkin(list[i] ?? legacy));
}
export const specialDiceSkin = (char, index) => normalizeDiceSkin(char?.specialDiceSkins?.[index]);
export const MSG_KINDS = ['chat', 'roll', 'spell', 'crit', 'zero', 'ko', 'dead', 'revive', 'armor', 'narrate', 'system', 'clear'];

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function randomInt(max, randomValues) {
  if (!Number.isInteger(max) || max <= 0) throw new RangeError('max inválido');
  const fill = randomValues || ((arr) => {
    if (globalThis.crypto?.getRandomValues) return globalThis.crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 4294967296);
    return arr;
  });
  const limit = Math.floor(4294967296 / max) * max;
  const buf = new Uint32Array(1);
  let value;
  do { fill(buf); value = buf[0] >>> 0; } while (value >= limit);
  return value % max;
}
export const d6 = (randomValues) => randomInt(6, randomValues) + 1;
export const pick = (arr, randomValues) => arr[randomInt(arr.length, randomValues)];

// Nomes sorteáveis da ficha: personagens dos animes — CDZ clássico,
// Lost Canvas, Saintia Shô, Soul of Gold e Fuma no Kojiro — separados
// pelo gênero escolhido (Cavaleiro/Amazona), valendo para jogador e NPC.
export const RANDOM_MALE_NAMES = [
  'Seiya', 'Shiryu', 'Hyoga', 'Shun', 'Ikki', 'Jabu', 'Ichi', 'Ban',
  'Geki', 'Nachi', 'Mu', 'Aldebaran', 'Saga', 'Aiolia', 'Shaka', 'Dohko',
  'Milo', 'Aiolos', 'Shura', 'Camus', 'Afrodite', 'Kanon', 'Misty', 'Moses',
  'Asterion', 'Babel', 'Jamian', 'Algol', 'Sirius', 'Dio', 'Algethi', 'Capella',
  'Dante', 'Orfeu', 'Tremy', 'Shiva', 'Agora', 'Arachne', 'Daidalos', 'Siegfried',
  'Hagen', 'Thor', 'Alberich', 'Fenrir', 'Mime', 'Bud', 'Syd', 'Julian',
  'Isaak', 'Baian', 'Io', 'Krishna', 'Kasa', 'Sorento', 'Radamanthys', 'Minos',
  'Aiacos', 'Valentine', 'Sylphid', 'Gordon', 'Queen', 'Faraó', 'Lune', 'Niobe',
  'Myu', 'Giganto', 'Zelos', 'Iwan', 'Rock', 'Stand', 'Cheshire', 'Tatsumi',
  'Mitsumasa', 'Guilty', 'Cassios', 'Kiki', 'Shion', 'Abel', 'Atlas', 'Berengue',
  'Jaoh', 'Loki', 'Touma', 'Ícaro', 'Tenma', 'Alone', 'Yato', 'Hasgard',
  'Aspros', 'Deuteros', 'Manigoldo', 'Regulus', 'Asmita', 'Kardia', 'Sísifo', 'El Cid',
  'Albafica', 'Sage', 'Hakurei', 'Kagaho', 'Tokusa', 'Yoma', 'Flegias', 'Fedor',
  'Wimber', 'Teneo', 'Saro', 'Junkers', 'Douglas', 'Rigel', 'Georg', 'Juan',
  'Aeson', 'Arcturus', 'Klaus', 'Phonos', 'Frodi', 'Sigmund', 'Surtr', 'Fafner',
  'Utgardar', 'Baldr', 'Heracles', 'Andreas', 'Kojiro', 'Ryoma', 'Musashi', 'Kirikaze',
  'Ryuho', 'Kou', 'Shoryu', 'Rinpyo', 'Kosuke', 'Byakko', 'Shiranui', 'Shien',
  'Raiden', 'Anki', 'Kurojishi', 'Yosui', 'Kagero', 'Sigma', 'Soshi', 'Nero',
  'Oz', 'Jackal', 'Kabutomaru', 'Juzo', 'Majin', 'Enrai', 'Shimon', 'Muma',
  'Rahien', 'Raizo', 'Máscara da Morte',
];
export const RANDOM_FEMALE_NAMES = [
  'Saori', 'Marin', 'Shina', 'June', 'Miho', 'Seika', 'Esmeralda', 'Hilda',
  'Freya', 'Flare', 'Pandora', 'Thetis', 'Eurydice', 'Natassia', 'Éris', 'Ártemis',
  'Ker', 'Geist', 'Callisto', 'Eri', 'Sasha', 'Yuzuriha', 'Partita', 'Serinsa',
  'Violet', 'Calvera', 'Agasha', 'Shoko', 'Kyoko', 'Mii', 'Xiaoling', 'Katya',
  'Erda', 'Mayura', 'Olivia', 'Rebecca', 'Alicia', 'Ate', 'Emony', 'Mania',
  'Dysnomia', 'Rumi', 'Mirai', 'Mito', 'Lifya', 'Helena', 'Himeko', 'Ranko',
  'Erina', 'Yasha', 'Komomo',
];
const nameKey = (name) => String(name || '').trim().toLocaleLowerCase('pt-BR');
// Sorteia sem repetir o nome atual nem nomes já usados na sala (se houver
// alternativa). Só muda quando o botão é tocado; tocar de novo sorteia outro.
export function randomName(gender, { current = '', taken = [] } = {}, randomValues) {
  const pool = gender === 'amazona' ? RANDOM_FEMALE_NAMES : RANDOM_MALE_NAMES;
  const blocked = new Set([current, ...taken].map(nameKey).filter(Boolean));
  const free = pool.filter((name) => !blocked.has(nameKey(name)));
  const choices = free.length ? free : pool.filter((name) => nameKey(name) !== nameKey(current));
  return pick(choices.length ? choices : pool, randomValues);
}
export function uid(prefix, randomValues) {
  const rand = Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(36, randomValues)]).join('');
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function generateRoomCode(randomValues) {
  const chars = Array.from({ length: 12 }, () => ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length, randomValues)]);
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}
export function normalizeRoomCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, LIMITS.roomCodeMax);
  return clean.length >= LIMITS.roomCodeMin ? clean : '';
}
export function isPredictableRoomCode(code) {
  const c = String(code || '').toUpperCase();
  if (c.length < 10) return true;
  if (/^(SANT|SALA|MESA|RPG|TESTE|DEMO)/.test(c)) return true;
  if (/^\d+$/.test(c.replace(/-/g, ''))) return true;
  return false;
}
export function toArray(v) {
  if (Array.isArray(v)) return v.filter(Boolean);
  if (v && typeof v === 'object') return Object.values(v).filter(Boolean);
  return [];
}

export const totalStats = (attrs) => ATTR_KEYS.reduce((s, k) => s + (Number(attrs?.[k]) || 0), 0);
export function tierForPoints(pts) {
  if (pts >= 30) return 'Ouro';
  if (pts >= 20) return 'Prata';
  return 'Bronze';
}
export function normalizeAttrs(attrs) {
  const out = {};
  ATTR_KEYS.forEach((k) => {
    const v = attrs?.[k];
    out[k] = clamp(Math.trunc(v === undefined || v === null ? DEFAULT_ATTRS[k] : Number(v) || 0), 0, LIMITS.attr);
  });
  return out;
}
// Armaduras que a ficha pode escolher (regras do original):
// ficha nova de jogador só Bronze; edição exige pontos >= minPts;
// Especiais só com GM + desbloqueio; armadura já vestida por outro some.
export function allowedArmors({ pts = 10, isNew = false, isGM = false, unlockSpecials = false, isNpc = false, taken = new Set(), current = '' } = {}) {
  return ALL_ARMORS.filter((a) => {
    if (a.name === current) return true;
    if (a.noArmor) return true; // sem armadura: vários ao mesmo tempo, sem minPts
    if (taken.has(a.name) && !a.repeatable) return false; // Soldado Raso: vários ao mesmo tempo
    if (a.specialOnly && !isNpc && !(isGM && unlockSpecials)) return false;
    if (isNpc) return true; // narrador monta NPC (qualquer sessão), incl. armaduras NPC
    if (isNew && !isGM) return a.tier === 'Bronze' && !a.specialOnly;
    if (isGM && unlockSpecials) return true;
    return pts >= a.minPts;
  });
}
// Rolagem de ação do original. Retorna {die,total,armorSpent} ou
// {blocked:'zero'} se o atributo estiver zerado (melhoria do Grimório:
// no original o mínimo era 1, então só acontece se o GM zerar).
export function rollAction(char, type, die) {
  const attrs = normalizeAttrs(char?.attrs);
  const key = { attack: 'F', defense: 'A', dodge: 'H' }[type];
  if (!key) throw new RangeError('ação inválida');
  if (type === 'defense' && (char?.armorName === NO_ARMOR || !(Number(char?.armorHp) > 0))) return { blocked: 'armor', key };
  if (attrs[key] <= 0) return { blocked: 'zero', key };
  const armorSpent = type === 'defense' ? 1 : 0;
  const bonus = attrs[key];
  return { die, total: die + bonus, armorSpent, key };
}
// Testes do universo CDZ (nomes curtos; explicação pequena no painel).
// Dificuldade é da narrativa: o cartão mostra o total e o narrador compara.
// Sem custo de Cosmo/PA. 1 = erro crítico (sem malefício); 6 é só total alto.
export const TESTS = [
  { id: 'sentir', icon: '👁️', name: 'Sentir', cardName: 'Sentir o cosmo', key: 'C', desc: 'Sentir o cosmo' },
  { id: 'ocultar', icon: '🌑', name: 'Ocultar', key: 'H', desc: 'esconder o cosmo' },
  { id: 'mental', icon: '🌀', name: 'Mental', key: 'C', desc: 'resistir à mente' },
  { id: 'suportar', icon: '💪', name: 'Suportar', key: 'V', desc: 'Veneno / Temperatura / pressão' },
];
export function rollTest(char, testId, die) {
  const test = TESTS.find((t) => t.id === testId);
  if (!test) throw new RangeError('teste inválido');
  const attrs = normalizeAttrs(char?.attrs);
  return { die, total: die + attrs[test.key], key: test.key, test };
}
export function techniqueCost(index) { return index + 1; }
export function rollTechnique(char, index, die) {
  const cost = techniqueCost(index);
  if (Number(char?.cosmo ?? 0) < cost) return { blocked: 'cosmo', cost };
  const attrs = normalizeAttrs(char?.attrs);
  return { die, cost, total: die + attrs.C + cost + 1 };
}

export function normalizeChar(c, idx = 0) {
  const attrs = normalizeAttrs(c?.attrs || c?.stats);
  const armor = ARMOR_BY_NAME[c?.armorName] || ALL_ARMORS[0];
  const isNpc = Boolean(c?.isNpc);
  const hpMax = clamp(Math.trunc(Number(c?.hpMax ?? c?.maxHp) || 10), 1, LIMITS.statMax);
  const cosmoMax = clamp(Math.trunc(Number(c?.cosmoMax ?? c?.maxCosmo) || 6), 0, LIMITS.statMax);
  const armorMax = armor.noArmor ? 0 : clamp(Math.trunc(Number(c?.armorMax ?? 6) || 0), 0, LIMITS.statMax);
  const storedSpecials = Array.isArray(c?.specials) ? c.specials : armor.specials;
  // Dragão passou a ter só 2 técnicas (Dragão Voador, Cólera do Dragão):
  // ficha antiga com a Cólera dos Cem Dragões migra pra lista nova, na ordem nova.
  const specialsIn = armor.name === 'Dragão' && storedSpecials.includes('Cólera dos Cem Dragões')
    ? armor.specials
    : storedSpecials;
  const specials = armor.specials.map((fallback, i) => String(specialsIn?.[i] || fallback || `Golpe Especial ${i + 1}`).slice(0, 60));
  return {
    id: String(c?.id || `c_${idx}`).slice(0, 64),
    name: String(c?.name || 'Cavaleiro').trim().slice(0, LIMITS.name) || 'Cavaleiro',
    avatar: ALLOWED_AVATARS.includes(c?.avatar) ? c.avatar : AVATAR_FACES.includes(c?.face) ? c.face : AVATAR_FACES[0],
    armorName: armor.name,
    color: ALLOWED_MSG_COLORS.includes(c?.color) ? c.color : armor.color,
    isNpc,
    hidden: isNpc && Boolean(c?.hidden),
    createdAt: Number(c?.createdAt) || 0,
    ownerId: c?.ownerId ? String(c.ownerId).slice(0, 64) : null,
    ownerUid: c?.ownerUid ? String(c.ownerUid).slice(0, 64) : null,
    randomUsed: Boolean(c?.randomUsed),
    specialDiceSkins: normalizeSpecialDiceSkins(c?.specialDice ?? c?.specialDiceSkins, specials.length, c?.diceSkin),
    attrs,
    hp: clamp(Math.trunc(Number(c?.hp ?? hpMax)), -1, hpMax),
    hpMax,
    cosmo: clamp(Math.trunc(Number(c?.cosmo ?? cosmoMax)), 0, cosmoMax),
    cosmoMax,
    armorHp: armor.noArmor ? 0 : clamp(Math.trunc(Number(c?.armorHp ?? armorMax)), 0, armorMax),
    armorMax,
    specials,
  };
}
export function serializeChar(c) {
  const n = normalizeChar(c);
  // Regras atuais do Firebase exigem specials com 3 itens: armadura com
  // 2 técnicas (Dragão) grava a última repetida no 3º lugar, que a
  // normalização corta na leitura — UI mostra só as 2, sem mexer no Firebase.
  const specials = [...n.specials];
  while (specials.length < 3) specials.push(specials[specials.length - 1] || 'Golpe Especial');
  const out = {
    id: n.id, name: n.name, avatar: n.avatar, armorName: n.armorName, color: n.color,
    isNpc: n.isNpc, randomUsed: n.randomUsed, specialDice: n.specialDiceSkins.join(','), attrs: n.attrs,
    hp: n.hp, hpMax: n.hpMax, cosmo: n.cosmo, cosmoMax: n.cosmoMax,
    armorHp: n.armorHp, armorMax: n.armorMax, specials,
  };
  if (n.hidden) out.hidden = true; // ausente = visível (fichas antigas)
  if (n.ownerId) out.ownerId = n.ownerId;
  if (n.ownerUid) out.ownerUid = n.ownerUid;
  return out;
}
export function validateChar(c) {
  const errors = [];
  const n = c || {};
  if (!n.id || String(n.id).length > 64) errors.push('id');
  if (!n.name || String(n.name).trim().length < 1 || String(n.name).length > LIMITS.name) errors.push('name');
  if (!ALLOWED_AVATARS.includes(n.avatar)) errors.push('avatar');
  if (!ARMOR_NAMES.includes(n.armorName)) errors.push('armorName');
  if (!ALLOWED_MSG_COLORS.includes(n.color)) errors.push('color');
  ATTR_KEYS.forEach((k) => {
    const v = n.attrs?.[k];
    if (!Number.isInteger(v) || v < 0 || v > LIMITS.attr) errors.push(`attrs.${k}`);
  });
  if (totalStats(n.attrs) > MAX_POINTS && !n.isNpc) errors.push('points>40');
  if (n.hidden !== undefined && typeof n.hidden !== 'boolean') errors.push('hidden');
  if (n.hidden && !n.isNpc) errors.push('hiddenJogador');
  if (n.diceSkin !== undefined && !DICE_SKIN_IDS.includes(n.diceSkin)) errors.push('diceSkin');
  if (n.specialDice !== undefined && (typeof n.specialDice !== 'string' || n.specialDice.split(',').length > 3 || n.specialDice.split(',').some((v) => !DICE_SKIN_IDS.includes(v)))) errors.push('specialDice');
  const stat = (key, min) => { if (!Number.isInteger(n[key]) || n[key] < min || n[key] > LIMITS.statMax) errors.push(key); };
  stat('hp', -1); stat('hpMax', 1); stat('cosmo', 0); stat('cosmoMax', 0); stat('armorHp', 0); stat('armorMax', 0);
  if (n.hp > n.hpMax) errors.push('hp>hpMax');
  if (n.cosmo > n.cosmoMax) errors.push('cosmo>cosmoMax');
  if (n.armorHp > n.armorMax) errors.push('armorHp>armorMax');
  if (n.armorName === NO_ARMOR && (n.armorHp !== 0 || n.armorMax !== 0)) errors.push('semArmaduraPA');
  if (!Array.isArray(n.specials) || n.specials.length < 1 || n.specials.length > 3 || n.specials.some((s) => typeof s !== 'string' || !s || s.length > 60)) errors.push('specials');
  return errors;
}
// Ordem da cena (chips do topo e lista da mesa), da esquerda para a
// direita: NPCs primeiro, depois jogadores — jogadores sabem quem é quem,
// mas não conhecem os NPCs, então eles ganham a frente. Cada grupo na
// ordem em que entrou (createdAt; senão o timestamp embutido no id
// uid(); senão a ordem de inserção, estável). NPC oculto mantém a
// posição para o GM (jogador não o vê).
const charOrderKey = (c) => {
  if (Number(c?.createdAt) > 0) return Number(c.createdAt);
  const m = /^[a-z]+_([0-9a-z]+)_/.exec(String(c?.id || ''));
  const ts = m ? parseInt(m[1], 36) : 0;
  return Number.isFinite(ts) && ts > 0 ? ts : 0;
};
export function sortCharsForScene(chars) {
  return (Array.isArray(chars) ? chars : [])
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (Number(Boolean(b.c.isNpc)) - Number(Boolean(a.c.isNpc)))
      || (charOrderKey(a.c) - charOrderKey(b.c))
      || (a.i - b.i)
      || String(a.c.id).localeCompare(String(b.c.id)))
    .map(({ c }) => c);
}
export function mergeCharacters(legacyChars, charactersMap, deletedMap) {
  const byId = new Map();
  toArray(legacyChars).forEach((c, i) => { const n = normalizeChar(c, i); byId.set(n.id, n); });
  if (charactersMap && typeof charactersMap === 'object') {
    Object.entries(charactersMap).forEach(([id, c]) => {
      if (!c || typeof c !== 'object') return;
      byId.set(id, normalizeChar({ ...c, id }, byId.size));
    });
  }
  if (deletedMap && typeof deletedMap === 'object') Object.keys(deletedMap).forEach((id) => byId.delete(id));
  return sortCharsForScene([...byId.values()]);
}
export function normalizeMsg(m, idx = 0) {
  const author = String(m?.author || m?.sender || 'Narrador').slice(0, LIMITS.author);
  const text = String(m?.text || '').slice(0, LIMITS.message);
  let kind = MSG_KINDS.includes(m?.kind) ? m.kind : null;
  if (!kind) {
    if (m?.narration || /narrador/i.test(author)) kind = 'narrate';
    else if (m?.system) kind = 'system';
    else if (/PONTOS/.test(text)) kind = 'roll';
    else kind = 'chat';
  }
  const createdAt = Number(m?.createdAt) || 0;
  return {
    id: String(m?.id || `m_${idx}`).slice(0, 64),
    author,
    avatar: ALLOWED_AVATARS.includes(m?.avatar) ? m.avatar : ALLOWED_AVATARS.includes(m?.face) ? m.face : kind === 'narrate' ? '📜' : AVATAR_FACES[0],
    hpText: String(m?.hpText || (m?.hp !== undefined ? `PV ${m.hp}/${m.maxHp}` : 'PV -')).slice(0, 24),
    rank: String(m?.rank || m?.armorName || '').slice(0, 40),
    isNpc: Boolean(m?.isNpc),
    color: ALLOWED_MSG_COLORS.includes(m?.color) ? m.color : '#f5d487',
    ownerId: m?.ownerId ? String(m.ownerId).slice(0, 64) : null,
    authorUid: m?.authorUid ? String(m.authorUid).slice(0, 64) : null,
    charId: m?.charId ? String(m.charId).slice(0, 64) : null,
    diceSkin: DICE_SKIN_IDS.includes(m?.diceSkin) ? m.diceSkin : null,
    kind, text,
    time: String(m?.time || '').slice(0, 10),
    ts: Number(m?.ts) || createdAt || 0,
    createdAt,
  };
}
export function serializeMsg(m) {
  const n = normalizeMsg(m);
  const out = {
    id: n.id, author: n.author, avatar: n.avatar, hpText: n.hpText, rank: n.rank,
    isNpc: n.isNpc, color: n.color, kind: n.kind, text: n.text, time: n.time, ts: n.ts,
  };
  if (n.hidden) out.hidden = true; // ausente = visível (fichas antigas)
  if (n.ownerId) out.ownerId = n.ownerId;
  if (n.authorUid) out.authorUid = n.authorUid;
  if (n.charId) out.charId = n.charId;
  if (n.diceSkin) out.diceSkin = n.diceSkin; // carimbo da rolagem: cartão antigo mantém o dado da época
  if (n.createdAt) out.createdAt = n.createdAt;
  return out;
}
export function validateMsg(m) {
  const errors = [];
  const n = m || {};
  if (!n.id || String(n.id).length > 64) errors.push('id');
  if (!n.author || String(n.author).length > LIMITS.author) errors.push('author');
  if (!n.text || String(n.text).length > LIMITS.message) errors.push('text');
  if (!MSG_KINDS.includes(n.kind)) errors.push('kind');
  if (!ALLOWED_AVATARS.includes(n.avatar)) errors.push('avatar');
  if (!ALLOWED_MSG_COLORS.includes(n.color)) errors.push('color');
  if (String(n.hpText || '').length > 24) errors.push('hpText');
  if (String(n.rank || '').length > 40) errors.push('rank');
  if (String(n.time || '').length > 10) errors.push('time');
  if (n.diceSkin !== undefined && n.diceSkin !== null && !DICE_SKIN_IDS.includes(n.diceSkin)) errors.push('diceSkin');
  return errors;
}
const msgSortKey = (m) => m.createdAt || m.ts || 0;
export function mergeMessages(legacyMsgs, messagesMapOrArray, { includeCleared = false } = {}) {
  const legacy = toArray(legacyMsgs).map((m, i) => normalizeMsg(m, i));
  const fresh = toArray(messagesMapOrArray).map((m, i) => normalizeMsg(m, i))
    .sort((a, b) => msgSortKey(a) - msgSortKey(b) || a.id.localeCompare(b.id));
  const seen = new Set();
  const merged = [];
  [...legacy, ...fresh].forEach((m) => { if (!seen.has(m.id)) { seen.add(m.id); merged.push(m); } });
  if (includeCleared) return merged;
  let clearIdx = -1;
  merged.forEach((m, i) => { if (m.kind === 'clear') clearIdx = i; });
  if (clearIdx === -1) return merged;
  // O marcador 'clear' continua na lista (escondendo tudo que veio
  // antes) mesmo depois que o aviso some da tela: limpar não pode
  // fazer as mensagens antigas voltarem.
  return [merged[clearIdx], ...merged.slice(clearIdx + 1).filter((m) => m.kind !== 'clear')];
}
export function isOwnChar(char, { uid: authUid, playerId } = {}) {
  if (!char || char.isNpc) return false;
  if (authUid && (char.ownerUid === authUid || char.ownerId === authUid)) return true;
  return Boolean(playerId && char.ownerId === playerId);
}
// Painel da ficha só abre para quem usa (dono) e para o GM (incl. Narrar).
// Jogador comum não abre painel de NPC nem de outro jogador: só vê o chip
// (nome/PV). NPC oculto nem chip mostra para jogador.
export function isNpcChar(char) {
  return Boolean(char && (char.isNpc || NPC_FACES.includes(char.avatar)));
}
// Criar NPC é só do GM: jogador comum nem vê o botão +NPC.
export function canCreateNpc({ gm = false } = {}) {
  return Boolean(gm);
}
export function canSeeChar(char, { gm = false } = {}) {
  if (!char) return false;
  return Boolean(gm || !char.hidden);
}
export function canOpenCharPanel(char, { gm = false, uid: authUid, playerId } = {}) {
  if (!char) return false;
  if (gm) return true;
  if (isNpcChar(char)) return false; // painel de NPC: só GM/Narrar
  return isOwnChar(char, { uid: authUid, playerId });
}
export function canControlChar(char, opts = {}) {
  return canOpenCharPanel(char, opts);
}
// Editar/apagar ficha continua restrito: GM ou dono (NPC assumido não apaga).
export function canManageChar(char, { gm = false, uid: authUid, playerId } = {}) {
  if (!char) return false;
  return Boolean(gm || isOwnChar(char, { uid: authUid, playerId }));
}
// Boas-vindas ao acessar a sala: cartão local, só para quem entrou
// (não posta no chat, não faz spam para a mesa). Só depois que as
// fichas carregaram — antes disso não dá para saber se a pessoa já
// tem ficha — e no máximo 1 vez a cada 30 min por sala/aparelho:
// recarregar a página não repete a mensagem.
export const WELCOME_COOLDOWN_MS = 30 * 60 * 1000;
export function shouldShowWelcome({ loaded = false, lastShownAt = 0, now = Date.now() } = {}) {
  if (!loaded) return false;
  const last = Number(lastShownAt) || 0;
  if (!last) return true;
  return now - last >= WELCOME_COOLDOWN_MS;
}
// Aviso de entrada na sala: quem acabou de entrar posta UMA mensagem
// temporária de 2s para a mesa sentir o cosmo chegando. Sem ficha é um
// cosmo diferente (ainda desconhecido); com ficha, anuncia o nome.
// Anti-spam: no máximo 1 aviso a cada 60s por sala neste aparelho —
// recarregar a página, reconectar ou abrir outra aba logo em seguida
// não repete; voltar de verdade depois disso avisa de novo.
export const ENTRY_NOTICE_TTL_SECONDS = 2;
export const ENTRY_NOTICE_COOLDOWN_MS = 60 * 1000;
export function shouldPostEntryNotice({ loaded = false, online = false, lastPostedAt = 0, now = Date.now() } = {}) {
  if (!loaded || !online) return false;
  const last = Number(lastPostedAt) || 0;
  if (!last) return true;
  return now - last >= ENTRY_NOTICE_COOLDOWN_MS;
}
export function entryNoticeText(chars, { uid: authUid, playerId } = {}) {
  const own = (Array.isArray(chars) ? chars : []).find((c) => isOwnChar(c, { uid: authUid, playerId })) || null;
  return own
    ? `[TEMP:${ENTRY_NOTICE_TTL_SECONDS}] ✦ O cosmo de ${own.name} acabou de chegar ao Santuário.`
    : `[TEMP:${ENTRY_NOTICE_TTL_SECONDS}] ✦ Um cosmo diferente acabou de chegar...`;
}
// TTL de mensagem temporária [TEMP:segundos]: aceita a partir de 1s
// (o aviso de entrada usa 2s) e no máximo 600s.
export function tempMessageTtlMs(text) {
  const m = String(text || '').match(/^\[TEMP:(\d+)\]\s*/);
  if (!m) return null;
  return clamp(Number(m[1]) || 60, 1, 600) * 1000;
}
export function isTempMessageVisible(msg, now = Date.now()) {
  const ttl = tempMessageTtlMs(msg?.text);
  if (ttl === null) return false;
  return now - (Number(msg.createdAt || msg.ts) || 0) <= ttl;
}
// Aviso de limpar a tela: aparece para a mesa saber que o Mestre
// limpou e some depois de 3 segundos, sem ficar fixo no chat limpo.
// Vale também para o aviso antigo já postado (sem [TEMP:3]): passado
// o tempo, ele some — mas o marcador continua escondendo o que veio
// antes (mergeMessages), então nada antigo volta.
export const CLEAR_MESSAGE_TTL_SECONDS = 3;
export function clearMessageText() {
  return `[TEMP:${CLEAR_MESSAGE_TTL_SECONDS}] ✦ A tela foi limpa pelo Mestre. Que o cosmo de vocês brilhe!`;
}
export function isClearNoticeVisible(msg, now = Date.now()) {
  if (!msg || msg.kind !== 'clear') return false;
  const ttl = tempMessageTtlMs(msg.text) ?? CLEAR_MESSAGE_TTL_SECONDS * 1000;
  return now - (Number(msg.createdAt || msg.ts) || 0) <= ttl;
}
// Mensagem 📍Local ao trocar de cenário: fica tempo suficiente para ler
// a descrição e depois some, sem acumular no chat. O tempo cresce com o
// tamanho do texto: 4s para perceber a troca + 0,45s por palavra
// (leitura calma no celular), no mínimo 10s e no máximo 30s. Nas
// descrições atuais (13–29 palavras) isso dá de 10 a 18 segundos.
export const LOCAL_MESSAGE_MIN_SECONDS = 10;
export const LOCAL_MESSAGE_MAX_SECONDS = 30;
export function readingTimeSeconds(text) {
  const words = String(text || '').replace(/^\[TEMP:\d+\]\s*/, '').trim().split(/\s+/).filter(Boolean).length;
  return clamp(Math.ceil(4 + words * 0.45), LOCAL_MESSAGE_MIN_SECONDS, LOCAL_MESSAGE_MAX_SECONDS);
}
export function sceneLocalMessageText(id) {
  const text = sceneLocalText(id);
  return `[TEMP:${readingTimeSeconds(text)}] ${text}`;
}
// Dúvidas do sistema: guia rápido local, apresentado pelo rosto
// exclusivo do sistema. Só explica — não posta nada no chat.
export const SYSTEM_HELP = [
  {
    title: '✦ Criar a ficha',
    body: 'Ficha nova de jogador tem 10 pontos para F/H/V/C/A/R. PV = V×5 e PA = R×3. Escolha rosto e armadura livres; o 🎲 Nomes sorteia um nome dos animes.',
  },
  {
    title: '⚔️ Golpe e ✦ Especial',
    body: 'Golpe é físico: 1d6 + F. Especial é técnica de Cosmo: gasta Cosmo e bate mais forte que o golpe normal.',
  },
  {
    title: '🛡️ Defesa e 💨 Esquiva',
    body: 'Defesa usa a armadura: bloqueia o dano, o que passar vai para o PV e a armadura sempre perde 1 PA. Esquiva é tudo ou nada. Com PA 0 ou sem armadura, só Esquiva.',
  },
  {
    title: '🎲 Testes',
    body: 'Sentir o cosmo, Ocultar, Mental e Suportar. A dificuldade é da narrativa: o narrador compara o total. Tirar 1 é erro crítico.',
  },
  {
    title: '⚔️ Arena — Melhor de 3',
    body: 'Precisa de dois jogadores online na Arena: desafie, o outro aceita e os dois apertam LUTAR. Cada aperto resolve uma troca (os dois atacam e reagem); primeiro a vencer 2 trocas ganha. É treino: não gasta PV/PA/Cosmo da campanha.',
  },
  {
    title: '🎲 Dado de cada técnica',
    body: 'Na ficha, cada técnica escolhe a skin do seu dado: Água, Raio, Gelo, Fogo, Cósmico, Correntes, Pedra, Fera, Nota Musical ou Vento/Furacão. Sem escolha, o padrão é Cósmico. Todos veem o dado da técnica lançada.',
  },
  {
    title: '🔔 Notificações',
    body: 'Toque no sino do topo para ativar. Com o app aberto ou minimizado, mensagem nova de outra pessoa avisa no celular; tocar no aviso volta para a sala. Se fechar o app de vez, não avisa.',
  },
  {
    title: '👁️ Olhar de perto',
    body: 'Toque num chip do topo para ampliar rosto e armadura, na tag da armadura para vê-la grande e no fundo do chat para espiar o cenário.',
  },
];
export const GUIDE_INTRO = 'Sou a sua guia neste Santuário. Se tiver dúvidas do sistema, toque em ❓ que eu explico.';
export function welcomeState(chars, { uid: authUid, playerId, installed = false } = {}) {
  const own = (Array.isArray(chars) ? chars : []).find((c) => isOwnChar(c, { uid: authUid, playerId })) || null;
  const installTip = installed ? null
    : '📱 Dica: instale o app no celular pelo Chrome ⋮ → “Instalar aplicativo”.';
  if (own) {
    return {
      hasSheet: true, char: own, installTip, guideAvatar: SYSTEM_FACE_ID, guideIntro: GUIDE_INTRO,
      title: `✦ Bem-vindo de volta, ${own.name}!`,
      body: own.armorName === NO_ARMOR
        ? `Sua ficha está pronta nesta sala — PV ${own.hp}/${own.hpMax}, sem armadura, só com o próprio cosmo.`
        : `Sua ficha está pronta nesta sala — Armadura de ${own.armorName} • PV ${own.hp}/${own.hpMax}.`,
    };
  }
  return {
    hasSheet: false, char: null, installTip, guideAvatar: SYSTEM_FACE_ID, guideIntro: GUIDE_INTRO,
    title: '✦ Bem-vindo ao Santuário!',
    body: 'Você ainda não tem ficha nesta sala. Toque em “Criar minha ficha”, escolha rosto e armadura e aguarde a narração.',
  };
}
// Notificações (opção 1): com o app aberto/minimizado, mensagem nova
// de OUTRA pessoa avisa no celular quando o jogo não está em primeiro
// plano. Sem servidor/push: se fechar o app de vez, não avisa. A mesma
// tag por sala agrupa/substitui o aviso anterior (sem empilhar spam).
export function notificationForMessages(messages, {
  uid: authUid, playerId, roomCode = 'SANT01', enabled = false,
  permission = 'default', visibilityState = 'visible', hasFocus = true,
} = {}) {
  if (!enabled || permission !== 'granted') return null;
  if (visibilityState === 'visible' && hasFocus) return null;
  const eligible = (Array.isArray(messages) ? messages : []).filter((m) => {
    if (!m || m.kind === 'clear') return false;
    if (/^\[TEMP:/i.test(String(m.text || '').trim())) return false;
    if (authUid && m.authorUid === authUid) return false;
    if (playerId && m.ownerId === playerId) return false;
    return true;
  });
  if (!eligible.length) return null;
  const last = eligible[eligible.length - 1];
  const clean = String(last.text || '')
    .replace(/\[IMG:[^\]]+\]/gi, '🖼️ imagem')
    .replace(/\s+/g, ' ').trim();
  const trecho = clean.length > 120 ? `${clean.slice(0, 117)}…` : clean;
  const room = String(roomCode || 'SANT01').toUpperCase();
  return {
    title: eligible.length > 1
      ? `✦ Guerra Santa · ${room} — ${eligible.length} mensagens novas`
      : `✦ ${last.author || 'Mensagem nova'} · ${room}`,
    body: eligible.length > 1 ? `${last.author || 'Alguém'}: ${trecho}` : trecho,
    tag: `santuario-${room}`,
    url: `/?room=${encodeURIComponent(room)}`,
    count: eligible.length,
  };
}
// Armadura despedaçada: transição de PA >0 para 0 da MESMA armadura,
// detectada ao sincronizar (qualquer sessão). Primeira carga/reload com
// PA já 0 não dispara (sem estado anterior), ficha nova já quebrada não
// dispara, "Sem armadura" nunca dispara e NPC oculto só aparece p/ GM
// (não vaza nome/armadura para jogador).
export function detectArmorBreaks(prevChars, nextChars, { gm = false } = {}) {
  if (!Array.isArray(prevChars) || !Array.isArray(nextChars)) return [];
  const prevById = new Map(prevChars.map((c) => [c.id, c]));
  return nextChars.filter((c) => {
    const prev = prevById.get(c.id);
    if (!prev) return false;
    if (c.armorName === NO_ARMOR || prev.armorName !== c.armorName) return false;
    if (!(Number(prev.armorHp) > 0) || Number(c.armorHp) !== 0) return false;
    return canSeeChar(c, { gm });
  });
}
// Cartão de imagem [IMG:id] do Narrador. O parser aceita o código em
// qualquer posição da mensagem (texto/emoji/quebra de linha antes ou
// depois viram legenda), caixa e espaços internos livres — antes o
// regex ancorado no início fazia "[IMG:Belerofonte]" com qualquer
// prefixo sair como texto literal no balão (bug de 2026-12-30).
// O casamento do id ignora acento/caixa e aceita parte inequívoca do
// nome da armadura/cenário (ex.: "Belerofonte", "Cavaleiro Negro de
// Belerofonte", "pegaso"). Id sem arte ainda vira cartão com fallback:
// o código literal nunca aparece para os jogadores.
export function normalizeLookup(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/\s+/g, ' ');
}
export function parseImgCard(text) {
  const raw = String(text || '');
  const m = raw.match(/\[IMG:\s*([^\]]*?)\s*\]/i);
  if (!m) return null;
  const clean = (s) => s.replace(/\[IMG:[^\]]*\]/gi, '').replace(/[ \t]+/g, ' ').trim();
  const before = clean(raw.slice(0, m.index));
  const after = clean(raw.slice(m.index + m[0].length));
  return { id: m[1].trim(), before, after, caption: [before, after].filter(Boolean).join('\n') };
}
function resolveByLookup(id, entries, keysOf) {
  const key = normalizeLookup(id);
  if (!key) return null;
  const exact = entries.find((e) => keysOf(e).some((k) => normalizeLookup(k) === key));
  if (exact) return exact;
  if (key.length < 3) return null;
  // Id que contém o nome ("Cavaleiro Negro de Belerofonte", "LeaoMenor"):
  // vence o nome mais longo, se inequívoco.
  const squash = (s) => s.replace(/\s+/g, '');
  const contained = entries
    .map((e) => ({ e, len: Math.max(0, ...keysOf(e).map((k) => squash(normalizeLookup(k))).filter((n) => n && squash(key).includes(n)).map((n) => n.length)) }))
    .filter((x) => x.len > 0)
    .sort((a, b) => b.len - a.len);
  if (contained.length) return contained.length === 1 || contained[0].len > contained[1].len ? contained[0].e : null;
  // Parte do nome ("Belerof"): só quando aponta para uma entrada só.
  const partial = entries.filter((e) => keysOf(e).some((k) => normalizeLookup(k).includes(key)));
  return partial.length === 1 ? partial[0] : null;
}
export function resolveArmorByImgId(id) {
  return resolveByLookup(id, ALL_ARMORS, (a) => [a.name]);
}
export function resolveSceneByImgId(id) {
  return resolveByLookup(id, SCENES, (s) => [s.id, s.label]);
}
// Status de vida: escada do Grimório sobre o original (0 Desmaiado, -1 Morto).
export function charStatus(hp, hpMax) {
  const max = Math.max(1, Number(hpMax) || 1);
  const cur = Number(hp) || 0;
  if (cur <= -1) return { id: 'morto', label: 'Morto', icon: '☠️', color: '#94a3b8', level: 4 };
  if (cur === 0) return { id: 'desmaiado', label: 'Desmaiado', icon: '😵', color: '#fb923c', level: 3 };
  const pct = cur / max;
  if (pct <= 0.2) return { id: 'sangrando', label: 'Sangrando', icon: '🩸', color: '#ef4444', level: 2 };
  if (pct <= 0.5) return { id: 'machucado', label: 'Machucado', icon: '🤕', color: '#f59e0b', level: 1 };
  return { id: 'saudavel', label: 'Saudável', icon: '💚', color: '#22c55e', level: 0 };
}
// Cara de bravo ao atacar: só no cartão de Golpe ou Especial (inclusive
// erro crítico de ataque). Defesa, Esquiva, Testes e 1d6 não mudam.
// Machucado/sangrando/desmaiado/morto mantém a expressão do status,
// para a cara brava não apagar o ferimento.
export function faceExpressionForRoll(text, kind, status) {
  if (status && status !== 'saudavel') return null;
  const rollText = String(text || '');
  const isGolpe = /^⚔️?\s*Golpe\s*:/.test(rollText);
  const isEspecial = kind === 'spell' || /^✦\s+/.test(rollText);
  return isGolpe || isEspecial ? 'bravo' : null;
}
// Arena de Luta Rápida — Melhor de 3 (dois jogadores online).
// Cada aperto no botão LUTAR (os dois apertam) resolve UMA troca:
// os dois atacam e reagem ao mesmo tempo; quem passar mais dano vence
// a troca. Primeiro a vencer 2 trocas ganha a luta. É treino: usa os
// atributos/técnicas da ficha, mas não gasta PV/PA/Cosmo da campanha.
// Troca 1 = Golpe físico (mais fraco); trocas 2+ = técnica de Cosmo
// (mais forte), como ele definiu para o sistema. Reação automática:
// Defesa com a armadura (PA cheio de treino) se A >= H, senão Esquiva;
// sem armadura, só Esquiva. Dado 1 = erro crítico (total 0).
export const ARENA_CHALLENGE_TTL_MS = 60 * 1000;
export const ARENA_TARGET_WINS = 2;
export const ARENA_MAX_EXCHANGES = 5;
export function arenaAttackPlan(char, round = 1) {
  const attrs = normalizeAttrs(char?.attrs);
  const specials = Array.isArray(char?.specials) && char.specials.length ? char.specials : ['Golpe Especial'];
  if (round <= 1) return { kind: 'golpe', label: '⚔️ Golpe', bonus: attrs.F, diceSkin: DEFAULT_DICE_SKIN };
  const index = Math.min(round - 2, specials.length - 1, 1);
  return { kind: 'especial', label: `✦ ${specials[index]}`, bonus: attrs.C + index + 2, diceSkin: specialDiceSkin(char, index) };
}
export function arenaReactionPlan(char) {
  const attrs = normalizeAttrs(char?.attrs);
  const hasArmor = char?.armorName !== NO_ARMOR && Number(char?.armorMax) > 0;
  if (hasArmor && attrs.A >= attrs.H) return { kind: 'defesa', label: '🛡️ Defesa', bonus: attrs.A };
  return { kind: 'esquiva', label: '💨 Esquiva', bonus: attrs.H };
}
const arenaSide = (char, round, atkDie, reactDie) => {
  const atk = arenaAttackPlan(char, round);
  const react = arenaReactionPlan(char);
  return {
    label: atk.label, reactLabel: react.label, reactKind: react.kind,
    atkDie, atkTotal: atkDie === 1 || atk.bonus <= 0 ? 0 : atkDie + atk.bonus,
    reactDie, reactTotal: reactDie === 1 || react.bonus <= 0 ? 0 : reactDie + react.bonus,
  };
};
export function resolveArenaExchange(fromChar, toChar, round, dice = {}) {
  const from = arenaSide(fromChar, round, dice.fromAtk, dice.fromReact);
  const to = arenaSide(toChar, round, dice.toAtk, dice.toReact);
  const fromDamage = Math.max(0, from.atkTotal - to.reactTotal);
  const toDamage = Math.max(0, to.atkTotal - from.reactTotal);
  let winner = 'draw';
  if (fromDamage !== toDamage) winner = fromDamage > toDamage ? 'from' : 'to';
  else if (from.atkTotal !== to.atkTotal) winner = from.atkTotal > to.atkTotal ? 'from' : 'to';
  return {
    round,
    fromLabel: from.label, fromAtkDie: from.atkDie, fromAtkTotal: from.atkTotal,
    fromReactKind: from.reactKind, fromReactLabel: from.reactLabel,
    fromReactDie: from.reactDie, fromReactTotal: from.reactTotal, fromDamage,
    toLabel: to.label, toAtkDie: to.atkDie, toAtkTotal: to.atkTotal,
    toReactKind: to.reactKind, toReactLabel: to.reactLabel,
    toReactDie: to.reactDie, toReactTotal: to.reactTotal, toDamage,
    winner,
  };
}
// Aplica a troca ao placar. Empate não pontua e a luta segue (troca
// extra) até alguém fazer 2 ou bater o teto de trocas; no teto, quem
// tiver mais trocas vence e placar igual é empate.
export function applyArenaExchange(match, exchange) {
  const scoreFrom = (Number(match?.scoreFrom) || 0) + (exchange.winner === 'from' ? 1 : 0);
  const scoreTo = (Number(match?.scoreTo) || 0) + (exchange.winner === 'to' ? 1 : 0);
  const exchanges = { ...(match?.exchanges || {}) };
  exchanges[String(Object.keys(exchanges).length)] = exchange;
  const played = Object.keys(exchanges).length;
  const done = scoreFrom >= ARENA_TARGET_WINS || scoreTo >= ARENA_TARGET_WINS || played >= ARENA_MAX_EXCHANGES;
  const next = {
    ...match, scoreFrom, scoreTo, exchanges,
    round: played + 1, readyFrom: false, readyTo: false,
    status: done ? 'done' : 'active', updatedAt: Date.now(),
  };
  if (done) {
    if (scoreFrom > scoreTo) {
      next.winnerUid = match.fromUid; next.winnerCharId = match.fromCharId; next.winnerName = match.fromName;
    } else if (scoreTo > scoreFrom) {
      next.winnerUid = match.toUid; next.winnerCharId = match.toCharId; next.winnerName = match.toName;
    } else {
      next.winnerUid = ''; next.winnerCharId = ''; next.winnerName = 'Empate';
    }
  }
  return next;
}
export function normalizeArenaPlayer(p, uidKey = '') {
  if (!p || typeof p !== 'object') return null;
  return {
    uid: String(uidKey || p.uid || '').slice(0, 64),
    charId: String(p.charId || '').slice(0, 64),
    name: String(p.name || 'Cavaleiro').slice(0, LIMITS.name),
    avatar: ALLOWED_AVATARS.includes(p.avatar) ? p.avatar : AVATAR_FACES[0],
    armorName: ARMOR_NAMES.includes(p.armorName) ? p.armorName : ALL_ARMORS[0].name,
    color: ALLOWED_MSG_COLORS.includes(p.color) ? p.color : '#f5d487',
    at: Number(p.at) || 0,
    sessionId: String(p.sessionId || '').slice(0, 64),
  };
}
export function normalizeArenaMatch(m, idKey = '') {
  if (!m || typeof m !== 'object') return null;
  const exchanges = toArray(m.exchanges)
    .filter((e) => e && typeof e === 'object')
    .sort((a, b) => (Number(a.round) || 0) - (Number(b.round) || 0));
  return {
    id: String(idKey || m.id || '').slice(0, 64),
    fromUid: String(m.fromUid || '').slice(0, 64), toUid: String(m.toUid || '').slice(0, 64),
    fromCharId: String(m.fromCharId || '').slice(0, 64), toCharId: String(m.toCharId || '').slice(0, 64),
    fromName: String(m.fromName || 'Cavaleiro').slice(0, LIMITS.name),
    toName: String(m.toName || 'Cavaleiro').slice(0, LIMITS.name),
    status: ['pending', 'active', 'done', 'declined', 'cancelled'].includes(m.status) ? m.status : 'pending',
    createdAt: Number(m.createdAt) || 0, expiresAt: Number(m.expiresAt) || 0,
    acceptedAt: Number(m.acceptedAt) || 0, updatedAt: Number(m.updatedAt) || 0,
    scoreFrom: clamp(Math.trunc(Number(m.scoreFrom) || 0), 0, ARENA_TARGET_WINS),
    scoreTo: clamp(Math.trunc(Number(m.scoreTo) || 0), 0, ARENA_TARGET_WINS),
    round: clamp(Math.trunc(Number(m.round) || 1), 1, ARENA_MAX_EXCHANGES + 1),
    readyFrom: Boolean(m.readyFrom), readyTo: Boolean(m.readyTo),
    exchanges,
    winnerUid: String(m.winnerUid || '').slice(0, 64),
    winnerCharId: String(m.winnerCharId || '').slice(0, 64),
    winnerName: String(m.winnerName || '').slice(0, LIMITS.name),
    announced: Boolean(m.announced), counted: Boolean(m.counted),
  };
}
export const arenaMatchExpired = (m, now = Date.now()) =>
  Boolean(m && m.status === 'pending' && m.expiresAt && now > m.expiresAt);
// Ocupado = já está num desafio pendente (não expirado) ou luta ativa.
export function arenaBusyUid(matches, uidValue, now = Date.now()) {
  return (Array.isArray(matches) ? matches : []).some((m) => m
    && (m.fromUid === uidValue || m.toUid === uidValue)
    && (m.status === 'active' || (m.status === 'pending' && !arenaMatchExpired(m, now))));
}
