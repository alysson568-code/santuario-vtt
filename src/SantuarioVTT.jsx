import React, { useEffect, useMemo, useRef, useState } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getDatabase, limitToLast, onDisconnect, onValue, orderByChild, query,
  ref, runTransaction, serverTimestamp, set, update,
} from 'firebase/database';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import {
  Crown, Dices, Heart, Plus, ScrollText, Send, Share2, Shield, Sparkles,
  Trash2, Users, Wifi, X,
} from 'lucide-react';
import { FIREBASE_CONFIG } from './lib/firebaseConfig.js';
import {
  ACTION_PHRASES, ALL_ARMORS, ARMOR_BY_NAME, ARMOR_GROUPS, ARMOR_REINOS, armorReino, reinoLabel,
  LIFE_PHRASES, SCENES, SCENE_REGIONS,
} from './lib/armors.js';
import {
  ATTR_KEYS, ATTR_LABELS, COLORS, DEFAULT_ATTRS, FACE_IDS, FEMALE_FACES, LIMITS, MALE_FACES, NPC_FACES, NPC_MALE_FACES, NPC_FEMALE_FACES, MAX_POINTS, START_POINTS,
  APP_VERSION, MSG_PAGE_SIZE, SCHEMA_VERSION, allowedArmors, charStatus, clamp, d6,
  canControlChar, canCreateNpc, canManageChar, canOpenCharPanel, canSeeChar, detectArmorBreaks, generateRoomCode, isNpcChar, isOwnChar, mergeCharacters,
  mergeMessages, normalizeChar, normalizeMsg, normalizeRoomCode, notificationForMessages, parseImgCard, pick, randomName,
  resolveArmorByImgId, resolveSceneByImgId, sceneById, sceneLocalMessageText, shouldPostEntryNotice, shouldShowWelcome, entryNoticeText, isTempMessageVisible, tempMessageTtlMs, clearMessageText, isClearNoticeVisible, welcomeState, SYSTEM_FACE_ID, SYSTEM_HELP, faceExpressionForRoll,
  TESTS, DICE_SKINS, DEFAULT_DICE_SKIN, normalizeDiceSkin, normalizeSpecialDiceSkins, specialDiceSkin, rollAction, rollTechnique, rollTest, serializeChar, serializeMsg, sortCharsForScene, tierForPoints,
  ARENA_CHALLENGE_TTL_MS, applyArenaExchange, arenaAttackPlan, arenaBusyUid, arenaMatchExpired,
  normalizeArenaMatch, normalizeArenaPlayer, resolveArenaExchange,
  totalStats, uid, validateChar, validateMsg,
pvMax, paMax, NO_ARMOR, } from './lib/model.js';
import { SCENE_IMAGES } from './lib/sceneImages.js';
import { ARENA_IMAGE } from './lib/arenaImage.js';
import { FACE_IMAGES } from './lib/faceImages.js';
import { SYSTEM_FACE_IMAGE } from './lib/systemFaceImage.js';
import { FACE_STATUS_IMAGES } from './lib/faceStatusImages.js';
import { FACE_BRAVO_IMAGES } from './lib/faceBravoImages.js';
import { ARMOR_IMAGES } from './lib/armorImages.js';
import { ARMOR_BROKEN_IMAGES } from './lib/armorBrokenImages.js';
import { DICE_IMAGE, DICE_SKIN_IMAGES } from './lib/diceImage.js';
import { DEFESA_IMAGE, ESPECIAL_IMAGE, ESQUIVA_IMAGE, GOLPE_IMAGE, MENTAL_IMAGE, OCULTAR_IMAGE, SENTIR_IMAGE, SUPORTAR_IMAGE } from './lib/testImages.js';
import { sfx, soundEnabled, setSoundEnabled } from './lib/sound.js';

const nowT = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const bubbleStyle = (color) => {
  const c = /^#[0-9a-fA-F]{6}$/.test(color || '') ? color : '#f59e0b';
  return {
    background: `linear-gradient(135deg, ${c}3d, rgba(5,12,36,0.66) 72%)`,
    borderColor: `${c}b3`,
    boxShadow: `0 4px 16px rgba(0,0,0,0.35), 0 0 12px ${c}40, inset 0 1px 0 rgba(255,255,255,0.14)`,
    '--bubble-color': c,
  };
};
// Dado da ficha: skin elemental com profundidade, número grego e o
// elemento envolvendo o numeral (camada da frente mascarada).
function DiceSkin({ skin, points, size = 64, crit = false }) {
  const src = DICE_SKIN_IMAGES[normalizeDiceSkin(skin)] || DICE_IMAGE;
  const txt = String(points);
  return (
    <span className={`dice-skin${crit ? ' dice-skin-crit' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <img src={src} alt="" draggable="false" />
      <span className="dice-bevel" />
      <span className="font-grega dice-num" style={{ fontSize: Math.round(size * (txt.length > 1 ? 0.4 : 0.46)) }}>{txt}</span>
      <img src={src} alt="" draggable="false" className="dice-front" />
    </span>
  );
}
function StatusBadge({ char, always = false }) {
  const st = charStatus(char.hp, char.hpMax);
  if (!always && st.level === 0) return null;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${st.level >= 2 ? 'animate-pulse' : ''}`}
      style={{ color: st.color, borderColor: `${st.color}88`, background: `${st.color}22` }}>
      {st.icon} {st.label}
    </span>
  );
}
// Status a partir do hpText da mensagem ("PV x/y ..."), p/ rosto na mensagem.
function statusFromHpText(hpText) {
  const m = String(hpText || '').match(/PV\s*(-?\d+)\/(\d+)/);
  return m ? charStatus(Number(m[1]), Number(m[2])).id : null;
}
function Face({ avatar, size = 46, ring, status, expression }) {
  const variant = expression === 'bravo' ? FACE_BRAVO_IMAGES[avatar]
    : status === 'morto' ? FACE_STATUS_IMAGES.desmaiado?.[avatar]
      : FACE_STATUS_IMAGES[status]?.[avatar];
  // Rosto exclusivo do Guia do Sistema (boas-vindas/dúvidas): fora dos
  // seletores de jogador/NPC, nunca selecionável numa ficha.
  const src = avatar === SYSTEM_FACE_ID ? SYSTEM_FACE_IMAGE : (variant || FACE_IMAGES[avatar]);
  if (src) {
    return <span className="tag-ouro" style={{ borderRadius: Math.max(8, Math.round(size * 0.26)) }}><img src={src} alt="" width={size} height={Math.round(size * 1.6)}
      className="inline-block shrink-0 object-cover align-[-4px]"
      style={{ width: size, height: Math.round(size * 1.6), borderRadius: Math.max(6, Math.round(size * 0.22)), objectPosition: '50% 50%', filter: status === 'morto' ? 'grayscale(1) brightness(0.55)' : undefined, boxShadow: `inset 0 0 0 1px rgba(0,0,0,0.45)` }} /></span>;
  }
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full bg-slate-900/80"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.58), boxShadow: `0 0 0 1.5px ${ring || 'rgba(252,211,77,0.8)'}, 0 0 10px rgba(245,158,11,0.45)` }}>
      {avatar}
    </span>
  );
}
function ArmorEmblem({ armor, size = 38, broken = false }) {
  const a = armor || ALL_ARMORS[0];
  if (a.noArmor) {
    return <span className="urn-box shrink-0 inline-flex items-center justify-center relative"
      style={{ width: size, height: Math.round(size * 1.875), borderRadius: 12, border: `2px dashed ${a.color}`, background: 'rgba(15,23,42,0.85)', fontSize: Math.round(size * 0.72) }}
      title="Sem armadura — só o corpo e o cosmo">
      <span>{a.icon}</span>
    </span>;
  }
  const src = (broken && ARMOR_BROKEN_IMAGES[a.name]) || ARMOR_IMAGES[a.name];
  if (src) {
    return <span className="tag-ouro tag-ouro-armor" style={{ borderRadius: 14, boxShadow: `0 0 18px ${a.color}88, 0 0 8px rgba(245,158,11,0.55)` }}><img src={src} alt={`Armadura de ${a.name}`} width={size} height={Math.round(size * 1.875)}
      className="urn-box shrink-0 object-cover"
      style={{ width: size, height: Math.round(size * 1.875), borderRadius: 10 }}
      title={`Armadura de ${a.name}`} /></span>;
  }
  return (
    <span className="urn-box shrink-0 inline-flex items-center justify-center relative"
      style={{ width: size, height: size, borderRadius: 10, border: `2px solid ${a.color}`, fontSize: Math.round(size * 0.52) }}
      title={`Armadura de ${a.name}`}>
      <span>{a.icon}</span>
    </span>
  );
}
// Chip da cena em moldura templo (aprovado no mockup v4): frontão +
// coluninhas, rosto e totem em caixas do MESMO tamanho juntinhas com
// divisor dourado, contain sem cortar o topo. Sem armadura = foto
// única centralizada sobre fundo de cosmo, sem caixa nem texto.
// Armadura quebrada (PA 0) mostra o totem quebrado; rosto segue o
// status de PV; NPC oculto ganha 🙈 (só o GM o vê); ativo brilha.
function faceSrc(avatar, status) {
  if (avatar === SYSTEM_FACE_ID) return SYSTEM_FACE_IMAGE;
  const variant = status === 'morto' ? FACE_STATUS_IMAGES.desmaiado?.[avatar]
    : FACE_STATUS_IMAGES[status]?.[avatar];
  return variant || FACE_IMAGES[avatar] || null;
}
function SceneChip({ char, active, onClick }) {
  const st = charStatus(char.hp, char.hpMax);
  const armor = ARMOR_BY_NAME[char.armorName];
  const noArmor = !armor || armor.noArmor || char.armorName === NO_ARMOR;
  const broken = !noArmor && char.armorHp <= 0;
  const fSrc = faceSrc(char.avatar, st.id);
  const aSrc = noArmor ? null : ((broken && ARMOR_BROKEN_IMAGES[armor.name]) || ARMOR_IMAGES[armor.name] || null);
  const faceImg = fSrc
    ? <img src={fSrc} alt="" draggable="false" style={{ filter: st.id === 'morto' ? 'grayscale(1) brightness(0.55)' : undefined }} />
    : <span className="chip-foto-emoji" aria-hidden="true">{char.avatar}</span>;
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      title={`${char.name}${char.isNpc ? ' (NPC)' : ''}${char.hidden ? ' — oculto 🙈' : ''} · PV ${char.hp}/${char.hpMax}${noArmor ? '' : ` · Armadura de ${armor.name}${broken ? ' (quebrada)' : ''}`} — toque para ampliar as tags`}
      className={`chip-templo${active ? ' chip-templo-ativo' : ''}${char.hidden ? ' chip-templo-oculto' : ''}`}>
      <svg className="chip-frontao" viewBox="0 0 78 14" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="1,13 39,1.5 77,13" fill="none" strokeWidth="1.6" />
        <polyline points="6,13 39,4.5 72,13" fill="none" strokeWidth="0.8" opacity="0.7" />
        <rect x="36.4" y="6.4" width="5.2" height="5.2" transform="rotate(45 39 9)" />
      </svg>
      <span className="chip-corpo">
        <span className="chip-coluna" aria-hidden="true" />
        {noArmor ? (
          <span className="chip-foto-unica">{faceImg}</span>
        ) : (
          <span className="chip-fotos">
            <span className="chip-foto">{faceImg}</span>
            <span className="chip-foto chip-foto-armadura">
              {aSrc ? <img src={aSrc} alt="" draggable="false" /> : <span className="chip-foto-emoji" aria-hidden="true">{armor.icon}</span>}
            </span>
          </span>
        )}
        <span className="chip-coluna" aria-hidden="true" />
      </span>
      <span className="chip-nome">{char.name}{char.hidden ? ' 🙈' : ''}</span>
      <span className="chip-pv" style={{ color: st.level > 0 ? st.color : undefined }}>
        {st.level > 0 ? `${st.icon} ` : ''}PV {char.hp}/{char.hpMax}
      </span>
    </button>
  );
}
// Figura da armadura despedaçada (PA >0 -> 0): tela cheia por ~3s com a
// imagem da armadura QUEBRADA que já temos, só ampliada, cacos voando e
// banner. Toque fecha. Fila: se duas quebrarem juntas, uma de cada vez.
const SHARDS = Array.from({ length: 20 }, (_, i) => {
  const angle = (i / 20) * Math.PI * 2 + (i % 3) * 0.35;
  const dist = 90 + ((i * 53) % 130);
  return {
    x: Math.round(Math.cos(angle) * dist),
    y: Math.round(Math.sin(angle) * dist * 0.9 + 40),
    r: (i * 137) % 360,
    s: 5 + ((i * 29) % 11),
    d: (i % 5) * 0.05,
  };
});
function ArmorShatteredOverlay({ char, onClose }) {
  const armor = ARMOR_BY_NAME[char.armorName];
  const src = ARMOR_BROKEN_IMAGES[char.armorName] || ARMOR_IMAGES[char.armorName];
  return (
    <div role="dialog" aria-label={`Armadura de ${char.armorName} de ${char.name} despedaçada`}
      onClick={onClose} className="armor-shattered">
      <div className="armor-shattered-flash" aria-hidden="true" />
      <div className="armor-shattered-banner">💥 ARMADURA DESPEDAÇADA! 💥</div>
      <div className="armor-shattered-stage" aria-hidden="true">
        {src
          ? <img src={src} alt="" draggable="false" className="armor-shattered-img"
            style={{ filter: `drop-shadow(0 0 34px ${armor?.color || '#f59e0b'})` }} />
          : <span className="armor-shattered-emoji">{armor?.icon || '💥'}</span>}
        {SHARDS.map((sh, i) => (
          <span key={i} className="armor-shard" style={{
            width: sh.s, height: Math.round(sh.s * 1.5),
            background: i % 3 === 0 ? (armor?.color || '#f59e0b') : i % 3 === 1 ? '#cbd5e1' : '#64748b',
            '--shard-x': `${sh.x}px`, '--shard-y': `${sh.y}px`,
            '--shard-r': `${sh.r}deg`, animationDelay: `${sh.d}s`,
          }} />
        ))}
      </div>
      <div className="armor-shattered-name">{char.name}</div>
      <div className="armor-shattered-sub">Armadura de {char.armorName} · PA 0 — só Esquiva!</div>
      <div className="armor-shattered-hint">toque para fechar</div>
    </div>
  );
}

// Zoom da armadura: clicar na tag do painel amplia a figura por ~2s
// só para olhar (toque fecha antes). Quebrada (PA 0) mostra a arte
// quebrada; sem armadura nem abre (quem chama nem envolve em botão).
function ArmorZoomOverlay({ char, onClose }) {
  const armor = ARMOR_BY_NAME[char.armorName];
  const broken = char.armorHp <= 0;
  const src = (broken && ARMOR_BROKEN_IMAGES[char.armorName]) || ARMOR_IMAGES[char.armorName];
  return (
    <div role="dialog" aria-label={`Armadura de ${char.armorName} de ${char.name}${broken ? ' quebrada' : ''}`}
      onClick={onClose} className="armor-zoom">
      <div className="armor-zoom-stage" aria-hidden="true">
        {src
          ? <img src={src} alt="" draggable="false" className="armor-zoom-img"
            style={{ filter: `drop-shadow(0 0 34px ${armor?.color || '#f59e0b'})` }} />
          : <span className="armor-shattered-emoji">{armor?.icon || '✦'}</span>}
      </div>
      <div className="armor-shattered-name">Armadura de {char.armorName}</div>
      <div className="armor-zoom-sub">{char.name} · PA {char.armorHp}/{char.armorMax}{broken ? ' — quebrada, só Esquiva' : ''}</div>
      <div className="armor-shattered-hint">toque para fechar</div>
    </div>
  );
}
// Zoom das tags do chip: clicar num chip do topo amplia rosto +
// armadura lado a lado por 1,5s só para olhar as artes de perto
// (toque fecha antes). Sem armadura = só o rosto, centralizado.
// Quebrada (PA 0) mostra a arte quebrada; rosto segue o status de PV
// (morto em cinza). Não abre painel de ninguém: quem chama decide a
// seleção (dono/GM seleciona como antes; jogador em NPC/outro só olha).
function ChipZoomOverlay({ char, onClose }) {
  const st = charStatus(char.hp, char.hpMax);
  const armor = ARMOR_BY_NAME[char.armorName];
  const noArmor = !armor || armor.noArmor || char.armorName === NO_ARMOR;
  const broken = !noArmor && char.armorHp <= 0;
  const fSrc = faceSrc(char.avatar, st.id);
  const aSrc = noArmor ? null : ((broken && ARMOR_BROKEN_IMAGES[armor.name]) || ARMOR_IMAGES[armor.name] || null);
  return (
    <div role="dialog" aria-label={`Tags de ${char.name} ampliadas`}
      onClick={onClose} className="chip-zoom">
      <div className={`chip-zoom-stage${noArmor ? ' chip-zoom-stage-single' : ''}`} aria-hidden="true">
        <span className="tag-ouro chip-zoom-tag">
          {fSrc
            ? <img src={fSrc} alt="" draggable="false" className="chip-zoom-img"
              style={{ filter: st.id === 'morto' ? 'grayscale(1) brightness(0.55)' : undefined }} />
            : <span className="chip-zoom-emoji">{char.avatar}</span>}
        </span>
        {!noArmor && (
          <span className="tag-ouro chip-zoom-tag" style={{ boxShadow: `0 0 26px ${armor.color}88, 0 0 10px rgba(245,158,11,0.55)` }}>
            {aSrc
              ? <img src={aSrc} alt="" draggable="false" className="chip-zoom-img" />
              : <span className="chip-zoom-emoji">{armor.icon}</span>}
          </span>
        )}
      </div>
      <div className="armor-shattered-name">{char.name}{char.hidden ? ' 🙈' : ''}</div>
      <div className="armor-zoom-sub chip-zoom-sub">
        <div>{st.icon} PV {char.hp}/{char.hpMax} · {st.label}</div>
        <div>{noArmor ? 'Sem armadura' : `Armadura de ${armor.name} · PA ${char.armorHp}/${char.armorMax}${broken ? ' — quebrada' : ''}`}</div>
        {broken && <div>só Esquiva</div>}
      </div>
      <div className="armor-shattered-hint">toque para fechar</div>
    </div>
  );
}
// Espiada no cenário: tocar no fundo livre do chat mostra a imagem do
// cenário em tela cheia, SEM escrita e sem véu, por 1,5s (toque fecha).
function ScenePeekOverlay({ sceneId, onClose }) {
  const img = SCENE_IMAGES[sceneId];
  const label = SCENES.find((s) => s.id === sceneId)?.label || 'Cenário';
  return (
    <div role="dialog" aria-label={`Cenário ${label} em tela cheia`}
      onClick={onClose} className="scene-peek"
      style={img ? { backgroundImage: `url("${img}")` } : undefined} />
  );
}
const tierBadge = (tier) => tier === 'Ouro'
  ? 'bg-yellow-400/20 border-yellow-300/80 text-yellow-200'
  : tier === 'Prata' ? 'bg-slate-300/20 border-slate-200/60 text-slate-100'
  : tier === 'Especial' ? 'bg-purple-500/25 border-purple-400/70 text-purple-200'
  : 'bg-amber-950/80 border-amber-600/60 text-amber-300';

// Paletas e templo do original (sceneBackdropHTML), em React.
const PALETTES = {
  santuario: { skyTop: '#173ea8', skyMid: '#1d4ed8', skyBot: '#2563eb', hill1: '#1e3a8a', hill2: '#1d4ed8', pillar: '#cbd5e1', pillarDark: '#64748b', trim: '#eab308', roof: '#e2e8f0', accent: '#fde68a' },
  vulcao: { skyTop: '#2a0508', skyMid: '#7f1d1d', skyBot: '#b91c1c', hill1: '#450a0a', hill2: '#7f1d1d', pillar: '#57534e', pillarDark: '#1c1917', trim: '#f97316', roof: '#44403c', accent: '#fdba74' },
  asgard: { skyTop: '#082f49', skyMid: '#0369a1', skyBot: '#38bdf8', hill1: '#0f172a', hill2: '#1e293b', pillar: '#e2e8f0', pillarDark: '#64748b', trim: '#7dd3fc', roof: '#f1f5f9', accent: '#e0f2fe' },
  poseidon: { skyTop: '#042f2e', skyMid: '#0f766e', skyBot: '#0284c7', hill1: '#083344', hill2: '#164e63', pillar: '#99f6e4', pillarDark: '#0f766e', trim: '#facc15', roof: '#5eead4', accent: '#fef08a' },
  'doze-casas': { skyTop: '#1e1b4b', skyMid: '#92400e', skyBot: '#b45309', hill1: '#451a03', hill2: '#78350f', pillar: '#fde68a', pillarDark: '#92400e', trim: '#facc15', roof: '#fef3c7', accent: '#fde68a' },
  rozan: { skyTop: '#1c3a5e', skyMid: '#b45309', skyBot: '#f59e0b', hill1: '#14532d', hill2: '#166534', pillar: '#d6d3d1', pillarDark: '#57534e', trim: '#fbbf24', roof: '#44403c', accent: '#fde68a' },
  jamiel: { skyTop: '#172554', skyMid: '#1e40af', skyBot: '#7dd3fc', hill1: '#1e293b', hill2: '#334155', pillar: '#e2e8f0', pillarDark: '#64748b', trim: '#f59e0b', roof: '#475569', accent: '#fef3c7' },
  hades: { skyTop: '#09090b', skyMid: '#2e1065', skyBot: '#581c87', hill1: '#18181b', hill2: '#3b0764', pillar: '#6b7280', pillarDark: '#1f2937', trim: '#c084fc', roof: '#52525b', accent: '#e9d5ff' },
};
function SceneBackdrop({ sceneId }) {
  const p = PALETTES[sceneId] || PALETTES.santuario;
  const img = SCENE_IMAGES[sceneId];
  if (img) {
    return <div aria-hidden="true" className="fixed inset-0 pointer-events-none"
      style={{ background: `linear-gradient(rgba(5,10,32,0.38), rgba(5,10,32,0.68)), url("${img}") center / cover no-repeat, #050b1f` }} />;
  }
  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden flex items-center justify-center pt-24 pb-44 px-2"
      style={{ background: `linear-gradient(180deg, ${p.skyTop} 0%, ${p.skyMid} 52%, ${p.skyBot} 100%)` }}>
      <svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMid meet" className="w-full max-w-[42rem] max-h-full opacity-95">
        {[[95, 65, 2.2], [190, 42, 1.6], [310, 88, 2.4], [490, 52, 1.8], [620, 96, 2.2], [715, 48, 1.5]].map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} fill={p.accent} opacity="0.65" />
        ))}
        <polygon points="0,330 220,285 400,395 600,275 800,320 800,520 0,520" fill={p.hill1} opacity="0.65" />
        <polygon points="0,395 260,345 540,420 800,365 800,520 0,520" fill={p.hill2} opacity="0.55" />
        {sceneId === 'vulcao' && <path d="M0,455 Q200,435 400,460 T800,450 L800,520 L0,520 Z" fill="#ea580c" opacity="0.35" />}
        {sceneId === 'asgard' && <path d="M0,310 Q220,250 420,305 T800,285" fill="none" stroke={p.accent} strokeWidth="3" opacity="0.25" />}
        {sceneId === 'poseidon' && <path d="M0,440 Q100,415 200,440 T400,440 T600,440 T800,440 L800,520 L0,520 Z" fill="#06b6d4" opacity="0.35" />}
        {sceneId === 'hades' && <circle cx="670" cy="95" r="34" fill="#c084fc" opacity="0.16" />}
        <polygon points="400,14 372,76 428,76" fill={p.trim} />
        <circle cx="400" cy="12" r="10" fill={p.accent} />
        <polygon points="400,64 16,218 784,218" fill={p.roof} />
        <polygon points="400,82 68,210 732,210" fill={p.pillarDark} opacity="0.32" />
        <polygon points="400,104 128,205 672,205" fill="none" stroke={p.trim} strokeWidth="3" opacity="0.55" />
        <circle cx="400" cy="160" r="26" fill={p.trim} />
        <circle cx="400" cy="160" r="14" fill={p.accent} opacity="0.82" />
        <rect x="18" y="218" width="764" height="16" fill={p.pillar} />
        <rect x="18" y="234" width="764" height="14" fill={p.trim} />
        <rect x="18" y="248" width="764" height="12" fill={p.pillarDark} />
        {[48, 178, 308, 438, 568, 698].map((x) => (
          <g key={x}>
            <rect x={x - 6} y="260" width="66" height="10" fill={p.pillarDark} opacity="0.65" />
            <rect x={x} y="270" width="54" height="210" fill={p.pillar} />
            <rect x={x + 9} y="270" width="6" height="210" fill={p.pillarDark} opacity="0.45" />
            <rect x={x + 24} y="270" width="6" height="210" fill={p.pillarDark} opacity="0.45" />
            <rect x={x + 39} y="270" width="6" height="210" fill={p.pillarDark} opacity="0.45" />
            <rect x={x - 8} y="480" width="70" height="12" fill={p.pillar} />
          </g>
        ))}
        <rect x="0" y="492" width="800" height="12" fill={p.pillar} opacity="0.8" />
        <rect x="0" y="504" width="800" height="16" fill={p.pillarDark} />
      </svg>
    </div>
  );
}

const ZERO_MSGS = {
  F: ['O punho não tem força nem pra rasgar o ar!', 'Sem Força, o golpe morre antes de sair!'],
  H: ['Os pés não obedecem — a esquiva vira tropeço!', 'Sem Habilidade, o corpo fica parado na linha de fogo!'],
  A: ['Sem Armadura, o corpo fica totalmente exposto!', 'A defesa não se ergue: não há cosmo na armadura!'],
  C: ['O cosmo não acende... nada acontece!', 'Sem Cosmo, a técnica se apaga na mão!'],
};
const CRIT_MALUS = {
  attack: 'O golpe volta contra o próprio corpo e racha a postura! −1 PV',
  defense: 'A defesa abre na hora errada e o impacto trinca a armadura! −1 Armadura',
  dodge: 'A esquiva vira queda descontrolada sobre a pedra! −1 PV',
  special: 'O cosmo explode nas próprias mãos! −1 PV',
  d6: 'O dado rola para longe, como se fugisse do destino...',
};

function getRoomFromUrl() {
  try { return normalizeRoomCode(new URLSearchParams(window.location.search).get('room')) || 'SANT01'; }
  catch { return 'SANT01'; }
}
function getPlayerId() {
  try {
    let id = localStorage.getItem('santuario_vtt_player_id');
    if (!id) { id = uid('p'); localStorage.setItem('santuario_vtt_player_id', id); }
    return id;
  } catch { return 'p_temp'; }
}
async function hashPin(pin, roomCode) {
  const str = `santuario_vtt_gm:${roomCode}:${String(pin || '')}`;
  try {
    if (window.crypto?.subtle && window.TextEncoder) {
      const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* fallback abaixo */ }
  let h1 = 0x811c9dc5; let h2 = 0x01000193;
  for (let i = 0; i < str.length; i += 1) {
    h1 = Math.imul(h1 ^ str.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + str.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return `fallback:${h1.toString(16)}${h2.toString(16)}`;
}
const localKey = (room) => `santuario_vtt_local_${room}`;
function loadLocal(room) {
  try { return JSON.parse(localStorage.getItem(localKey(room)) || 'null'); } catch { return null; }
}

export default function SantuarioVTT() {
  const [roomCode, setRoomCode] = useState(getRoomFromUrl);
  const [playerId] = useState(getPlayerId);
  const [view, setView] = useState('chat');
  const [gm, setGm] = useState(false);
  const [narrateMode, setNarrateMode] = useState(false);
  const [unlockSpecials, setUnlockSpecials] = useState(false);
  const [gmPinHash, setGmPinHash] = useState('');
  const [gmModal, setGmModal] = useState(false);
  const [gmInput, setGmInput] = useState('');
  const [gmError, setGmError] = useState('');
  const [chars, setChars] = useState([]);
  const [msgs, setMsgs] = useState([]);
  const [, setTempTick] = useState(0);
  const [soundOn, setSoundOn] = useState(soundEnabled());
  const [notifPermission, setNotifPermission] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));
  const [notifOn, setNotifOn] = useState(() => {
    try {
      const saved = localStorage.getItem('santuario_vtt_notifications');
      if (saved !== null) return saved === '1';
    } catch { /* sem storage */ }
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  });
  const [sceneId, setSceneId] = useState('santuario');
  const [activeId, setActiveId] = useState('');
  const [status, setStatus] = useState('conectando'); // online|offline|local|erro
  const [authUid, setAuthUid] = useState(null);
  const [syncError, setSyncError] = useState('');
  const [presenceCount, setPresenceCount] = useState(0);
  const [charsLoaded, setCharsLoaded] = useState(false); // fichas já sincronizaram?
  const [charsLoadedRoom, setCharsLoadedRoom] = useState(''); // de qual sala são as fichas carregadas
  const [welcomeVisible, setWelcomeVisible] = useState(false);
  const [systemHelpVisible, setSystemHelpVisible] = useState(false);
  const [msgLimit, setMsgLimit] = useState(MSG_PAGE_SIZE);
  const [hasOlder, setHasOlder] = useState(false);
  const [text, setText] = useState(() => { try { return localStorage.getItem(`santuario_vtt_draft_${getRoomFromUrl()}`) || ''; } catch { return ''; } });
  const [showSpecials, setShowSpecials] = useState(false);
  const [showTests, setShowTests] = useState(false);
  const [shatteredQueue, setShatteredQueue] = useState([]); // figuras de armadura despedaçada
  const [armorZoom, setArmorZoom] = useState(null); // {key, char} zoom da tag da armadura
  const [chipZoom, setChipZoom] = useState(null); // {key, char} zoom das tags do chip do topo
  const [scenePeek, setScenePeek] = useState(null); // {key, sceneId} espiada no cenário
  const [scenePicker, setScenePicker] = useState(false); // painel de cenários por região (GM)
  const [sceneRegion, setSceneRegion] = useState('santuario');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [roomModal, setRoomModal] = useState(false);
  const [roomInput, setRoomInput] = useState('');
  const [form, setForm] = useState(null);
  const [armorReinoTab, setArmorReinoTab] = useState('Santuario'); // aba de reino do seletor de armadura
  // Arena Melhor de 3: presença na Arena, desafios/lutas e vitórias.
  const [arenaPlayers, setArenaPlayers] = useState([]);
  const [arenaMatches, setArenaMatches] = useState([]);
  const [arenaWins, setArenaWins] = useState({});
  const [arenaUnavailable, setArenaUnavailable] = useState(false); // regras da Arena ainda não coladas
  const [arenaDismissedId, setArenaDismissedId] = useState(''); // resultado já fechado neste aparelho

  const endRef = useRef(null);
  const chatTapRef = useRef(null); // posição do toque no fundo do chat (anti-rolagem)
  const charsRef = useRef(chars);
  const slicesRef = useRef({ charMap: {}, deleted: {}, newMsgs: [] });
  const localRef = useRef(false);
  const lastMsgIdRef = useRef(null);
  const sessionIdRef = useRef(uid('s'));
  const noticeTimer = useRef(null);
  const prevCharsRef = useRef(null); // null = ainda sem baseline (1ª carga não dispara)
  const gmRef = useRef(false);
  const welcomeCheckedRef = useRef(false);
  const entryNoticeCheckedRef = useRef(false); // aviso de entrada já avaliado nesta sala
  const arenaSeenRef = useRef({ exchanges: {}, incoming: new Set(), baseline: false });
  useEffect(() => { charsRef.current = chars; }, [chars]);
  useEffect(() => { gmRef.current = gm; }, [gm]);
  // Trocar de sala zera o baseline: PA já 0 na sala nova não dispara.
  useEffect(() => { prevCharsRef.current = null; lastMsgIdRef.current = null; setShatteredQueue([]); setCharsLoaded(false); setWelcomeVisible(false); welcomeCheckedRef.current = false; entryNoticeCheckedRef.current = false; }, [roomCode]);
  // Armadura despedaçada: detecta a transição PA >0 -> 0 ao sincronizar,
  // em qualquer sessão (quem apanhou, GM e os outros jogadores veem).
  useEffect(() => {
    const prev = prevCharsRef.current;
    prevCharsRef.current = chars;
    if (!prev) return; // primeira carga: só baseline, reload não repete
    const breaks = detectArmorBreaks(prev, chars, { gm: gmRef.current });
    if (breaks.length) {
      setShatteredQueue((q) => [...q, ...breaks.map((c) => ({ key: `${c.id}:${Date.now()}:${Math.random()}`, char: c }))]);
    }
  }, [chars]);
  // Figura fica ~3s e some sozinha (toque fecha antes); som/vibração
  // existentes do erro crítico, respeitando o liga/desliga.
  const shattered = shatteredQueue[0] || null;
  useEffect(() => {
    if (!shattered) return undefined;
    sfx.crit();
    const t = setTimeout(() => setShatteredQueue((q) => q.slice(1)), 3000);
    return () => clearTimeout(t);
  }, [shattered?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Zoom da armadura fica ~2s e volta sozinho (toque fecha antes).
  useEffect(() => {
    if (!armorZoom) return undefined;
    const t = setTimeout(() => setArmorZoom(null), 2000);
    return () => clearTimeout(t);
  }, [armorZoom?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const openArmorZoom = (char) => {
    if (!char || char.armorName === NO_ARMOR || ARMOR_BY_NAME[char.armorName]?.noArmor) return;
    setArmorZoom({ key: `${char.id}:${Date.now()}`, char });
  };
  // Zoom das tags do chip fica 1,5s e volta sozinho (toque fecha antes).
  useEffect(() => {
    if (!chipZoom) return undefined;
    const t = setTimeout(() => setChipZoom(null), 1500);
    return () => clearTimeout(t);
  }, [chipZoom?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const openChipZoom = (char) => {
    if (!char) return;
    setChipZoom({ key: `${char.id}:${Date.now()}`, char });
  };
  // Espiada no cenário fica 1,5s e volta sozinha (toque fecha antes).
  useEffect(() => {
    if (!scenePeek) return undefined;
    const t = setTimeout(() => setScenePeek(null), 1500);
    return () => clearTimeout(t);
  }, [scenePeek?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const openScenePeek = () => setScenePeek({ key: `${sceneId}:${Date.now()}`, sceneId });
  // Toque no fundo LIVRE do chat abre a espiada. Balão, cartão, rosto,
  // botão/link/campo e o botão de mensagens antigas não abrem; arrastar
  // para rolar também não (distância do toque conferida no clique).
  const onChatBackgroundTap = (e) => {
    const down = chatTapRef.current;
    chatTapRef.current = null;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return;
    if (e.target.closest('button, a, input, select, textarea, .wa-bubble-me, .wa-bubble-other, .roll-card, .narrate-card, .welcome-card, .tag-ouro')) return;
    openScenePeek();
  };
  // Mensagem temporária some na hora certa: enquanto houver uma viva,
// reavalia a cada 250ms (o aviso de entrada dura só 2s e o de
// limpar a tela, 3s).
  useEffect(() => {
    const hasLiveTemp = () => msgs.some((m) => isTempMessageVisible(m) || isClearNoticeVisible(m));
    if (!hasLiveTemp()) return undefined;
    const t = setInterval(() => {
      setTempTick((n) => n + 1);
      if (!hasLiveTemp()) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [msgs]);
  // Boas-vindas ao acessar: só depois que as fichas carregaram (para
  // saber se já tem ficha) e no máximo 1x a cada 30 min por sala neste
  // aparelho. É cartão local de quem entrou — não posta no chat.
  useEffect(() => {
    if (!charsLoaded || welcomeCheckedRef.current) return;
    welcomeCheckedRef.current = true;
    const key = `santuario_vtt_welcome_${roomCode}`;
    let last = 0;
    try { last = Number(localStorage.getItem(key)) || 0; } catch { /* sem storage */ }
    if (!shouldShowWelcome({ loaded: true, lastShownAt: last })) return;
    try { localStorage.setItem(key, String(Date.now())); } catch { /* sem storage */ }
    setWelcomeVisible(true);
  }, [charsLoaded, roomCode]);
  // Aviso de entrada: ao sincronizar na sala, posta a mensagem
  // temporária de 2s (cosmo diferente sem ficha / cosmo do personagem
  // com ficha). Só online e 1x a cada 60s por sala neste aparelho:
  // recarregar/reconectar/outra aba não faz spam na mesa.
  useEffect(() => {
    if (!charsLoaded || charsLoadedRoom !== roomCode || entryNoticeCheckedRef.current) return;
    entryNoticeCheckedRef.current = true;
    if (localRef.current || !authUid) return;
    const key = `santuario_vtt_entry_notice_${roomCode}`;
    let last = 0;
    try { last = Number(localStorage.getItem(key)) || 0; } catch { /* sem storage */ }
    if (!shouldPostEntryNotice({ loaded: true, online: true, lastPostedAt: last })) return;
    try { localStorage.setItem(key, String(Date.now())); } catch { /* sem storage */ }
    systemMsg(entryNoticeText(charsRef.current, { uid: authUid, playerId }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charsLoaded, charsLoadedRoom, authUid, playerId, roomCode]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length, view]);

  const firebase = useMemo(() => {
    try {
      const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
      return { db: getDatabase(app), auth: getAuth(app) };
    } catch { return null; }
  }, []);

  const showNotice = (msg) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 5000);
  };
  const roomRef = (path = '') => ref(firebase.db, `rooms/${roomCode}${path ? `/${path}` : ''}`);
  // Notificação do aparelho (app aberto/minimizado): usa o service
  // worker quando existe (Android/PWA exige), senão Notification direta.
  const showDeviceNotification = async ({ title, body, tag, url }) => {
    const options = {
      body, tag, renotify: true, icon: '/icon.svg?v=templo', badge: '/icon.svg?v=templo',
      vibrate: soundOn ? [80, 40, 80] : undefined, silent: !soundOn,
      data: { url: url || `/?room=${encodeURIComponent(roomCode)}` },
    };
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg?.showNotification) { await reg.showNotification(title, options); return true; }
      }
    } catch { /* tenta o caminho direto abaixo */ }
    try {
      const n = new Notification(title, options);
      n.onclick = () => { try { window.focus(); } catch { /* ok */ } n.close(); };
      return true;
    } catch { return false; }
  };
  const toggleNotifications = async () => {
    if (typeof Notification === 'undefined') {
      showNotice('Este navegador não suporta notificações. Instale o app pelo Chrome ⋮ → “Instalar aplicativo”.');
      return;
    }
    if (notifOn && Notification.permission === 'granted') {
      setNotifOn(false);
      try { localStorage.setItem('santuario_vtt_notifications', '0'); } catch { /* ok */ }
      showNotice('🔕 Notificações desligadas neste aparelho.');
      return;
    }
    let permission = Notification.permission;
    if (permission === 'default') {
      try { permission = await Notification.requestPermission(); } catch { permission = Notification.permission; }
      setNotifPermission(permission);
    }
    if (permission === 'denied') {
      showNotice('🔕 Notificações bloqueadas no navegador. Libere nas configurações do site/app e toque no sino de novo.');
      return;
    }
    if (permission !== 'granted') return;
    setNotifPermission('granted');
    setNotifOn(true);
    try { localStorage.setItem('santuario_vtt_notifications', '1'); } catch { /* ok */ }
    showNotice('🔔 Notificações ativadas: com o app aberto ou minimizado, mensagem nova avisa aqui.');
    showDeviceNotification({
      title: `✦ Guerra Santa · ${roomCode}`,
      body: 'Notificações ativadas neste aparelho. Toque para voltar à sala.',
      tag: `santuario-${roomCode}`, url: `/?room=${encodeURIComponent(roomCode)}`,
    });
  };

  // --- Modo local (fallback gracioso): Firebase ainda não ativado no
  // console, sem rede ou sem permissão => joga neste aparelho. ---
  const enterLocalMode = (reason) => {
    if (localRef.current) return;
    localRef.current = true;
    setStatus('local');
    if (reason) setSyncError(reason);
    const saved = loadLocal(roomCode);
    const localChars = (saved?.chars || []).map((c, i) => normalizeChar(c, i));
    setChars(localChars);
    setMsgs(mergeMessages([], saved?.msgs || []));
    setSceneId(saved?.sceneId || 'santuario');
    setGmPinHash(saved?.gmPinHash || '');
    setActiveId((cur) => cur || localChars.find((c) => isOwnChar(c, { playerId }))?.id || '');
    setCharsLoaded(true); setCharsLoadedRoom(roomCode);
  };
  const persistLocal = (next = {}) => {
    if (!localRef.current) return;
    try {
      localStorage.setItem(localKey(roomCode), JSON.stringify({
        chars: (next.chars || charsRef.current).map(serializeChar),
        msgs: (next.msgs || msgs).map(serializeMsg).slice(-300),
        sceneId: next.sceneId || sceneId,
        gmPinHash: next.gmPinHash ?? gmPinHash,
      }));
    } catch { /* sem espaço */ }
  };

  useEffect(() => {
    if (!firebase) { enterLocalMode('Firebase indisponível: modo local neste aparelho.'); return undefined; }
    let cancelled = false;
    const unsubAuth = onAuthStateChanged(firebase.auth, (user) => { if (!cancelled) setAuthUid(user?.uid || null); });
    signInAnonymously(firebase.auth).catch((err) => {
      if (cancelled) return;
      const code = String(err?.code || '');
      enterLocalMode(code.includes('configuration-not-found') || code.includes('operation-not-allowed')
        ? 'Login anônimo ainda não ativado no Firebase: modo local neste aparelho.'
        : 'Não foi possível conectar ao Firebase: modo local neste aparelho.');
    });
    const unsubConn = onValue(ref(firebase.db, '.info/connected'), (snap) => {
      if (cancelled || localRef.current) return;
      setStatus(snap.val() ? 'online' : 'offline');
    });
    return () => { cancelled = true; unsubAuth(); unsubConn(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebase]);

  useEffect(() => {
    if (!firebase || !authUid || localRef.current) return undefined;
    const unsubs = [];
    const onErr = () => enterLocalMode('Sem permissão no banco (regras/RTDB não ativados?): modo local neste aparelho.');
    const recomputeChars = () => {
      const sl = slicesRef.current;
      const merged = mergeCharacters([], sl.charMap, sl.deleted);
      setChars(merged);
      setActiveId((cur) => (merged.some((c) => c.id === cur) ? cur
        : merged.find((c) => isOwnChar(c, { uid: authUid, playerId }))?.id || ''));
    };
    unsubs.push(onValue(roomRef('characters'), (snap) => { slicesRef.current.charMap = snap.val() || {}; recomputeChars(); setCharsLoaded(true); setCharsLoadedRoom(roomCode); }, onErr));
    unsubs.push(onValue(roomRef('deletedCharacters'), (snap) => { slicesRef.current.deleted = snap.val() || {}; recomputeChars(); }, onErr));
    unsubs.push(onValue(roomRef('sceneId'), (snap) => { if (snap.val()) setSceneId(snap.val()); }, onErr));
    unsubs.push(onValue(roomRef('gmPinHash'), (snap) => setGmPinHash(snap.val() || ''), onErr));
    unsubs.push(onValue(roomRef('presence'), (snap) => {
      const v = snap.val() || {};
      setPresenceCount(Object.values(v).reduce((n, s) => n + Object.keys(s || {}).length, 0));
    }, onErr));
    unsubs.push(onValue(roomRef('arena'), (snap) => {
      const v = snap.val() || {};
      setArenaPlayers(Object.entries(v.players || {}).map(([uidKey, pl]) => normalizeArenaPlayer(pl, uidKey)).filter(Boolean));
      setArenaMatches(Object.entries(v.challenges || {}).map(([idKey, m]) => normalizeArenaMatch(m, idKey)).filter(Boolean)
        .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)));
      setArenaWins(v.wins && typeof v.wins === 'object' ? v.wins : {});
    }, () => setArenaUnavailable(true)));
    const presRef = roomRef(`presence/${authUid}/${sessionIdRef.current}`);
    set(presRef, { online: true, at: serverTimestamp() }).catch(() => {});
    onDisconnect(presRef).remove().catch(() => {});
    update(roomRef(), { schemaVersion: SCHEMA_VERSION, updatedAt: Date.now() }).catch(() => {});
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebase, authUid, roomCode]);

  useEffect(() => {
    if (!firebase || !authUid || localRef.current) return undefined;
    const q = query(roomRef('messages'), orderByChild('createdAt'), limitToLast(msgLimit + 1));
    const unsub = onValue(q, (snap) => {
      const arr = [];
      snap.forEach((child) => { arr.push({ ...child.val(), id: child.key }); });
      setHasOlder(arr.length > msgLimit);
      setMsgs(mergeMessages([], arr.slice(-msgLimit)));
    }, () => enterLocalMode('Sem permissão no banco: modo local neste aparelho.'));
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebase, authUid, roomCode, msgLimit]);

  // Som + notificação das mensagens dos outros (primeira carga não
  // toca nem avisa: só vira baseline). Notificação só fora de primeiro
  // plano, agrupada por sala; som segue o liga/desliga existente.
  useEffect(() => {
    const last = msgs[msgs.length - 1];
    if (!last) return;
    if (lastMsgIdRef.current === null) { lastMsgIdRef.current = last.id; return; }
    if (last.id === lastMsgIdRef.current) return;
    const idx = msgs.findIndex((m) => m.id === lastMsgIdRef.current);
    const fresh = idx >= 0 ? msgs.slice(idx + 1) : [last];
    lastMsgIdRef.current = last.id;
    const notif = notificationForMessages(fresh, {
      uid: authUid, playerId, roomCode, enabled: notifOn,
      permission: typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
      visibilityState: document.visibilityState,
      hasFocus: typeof document.hasFocus === 'function' ? document.hasFocus() : true,
    });
    if (notif) showDeviceNotification(notif);
    if ((authUid && last.authorUid === authUid) || last.ownerId === playerId) return;
    if (last.kind === 'crit') sfx.crit();
    else if (last.kind === 'dead') sfx.death();
    else if (last.kind === 'spell') sfx.magic();
    else if (last.kind === 'roll') sfx.dice();
    else if (last.kind === 'zero') sfx.alert();
    // kind 'armor': quem avisa é a figura da armadura despedaçada (sfx.crit)
    else if (last.kind === 'chat') sfx.pop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, authUid, playerId, roomCode, notifOn, soundOn]);

  // --- Arena de Luta Rápida — Melhor de 3 (dois jogadores online) ---
  // Só ficha própria de jogador entra (NPC/GM narrando não luta).
  // Presença na Arena = quem pode ser desafiado agora; desafio expira
  // em 60s; os dois apertam o mesmo botão LUTAR por troca e o sistema
  // resolve a troca numa transação (os dois celulares veem o mesmo
  // resultado). Treino: não gasta PV/PA/Cosmo da campanha.
  const ownChar = chars.find((c) => isOwnChar(c, { uid: authUid, playerId })) || null;
  const arenaNow = Date.now();
  const arenaOnlinePlayers = arenaPlayers.filter((pl) => pl.at > arenaNow - 60000);
  const myArenaMatches = arenaMatches.filter((m) => authUid && (m.fromUid === authUid || m.toUid === authUid));
  const myLiveArenaMatch = myArenaMatches.find((m) => m.status === 'active'
    || (m.status === 'pending' && !arenaMatchExpired(m))) || null;
  const myDoneArenaMatch = myArenaMatches.find((m) => m.status === 'done' && m.id !== arenaDismissedId) || null;
  const arenaMatchRaw = (m) => {
    const exchanges = {};
    (Array.isArray(m.exchanges) ? m.exchanges : []).forEach((e, i) => { exchanges[String(i)] = e; });
    const raw = {
      id: m.id, fromUid: m.fromUid, toUid: m.toUid,
      fromCharId: m.fromCharId, toCharId: m.toCharId,
      fromName: m.fromName, toName: m.toName, status: m.status,
      createdAt: m.createdAt, expiresAt: m.expiresAt,
      scoreFrom: m.scoreFrom, scoreTo: m.scoreTo, round: m.round,
      readyFrom: Boolean(m.readyFrom), readyTo: Boolean(m.readyTo),
      updatedAt: m.updatedAt || Date.now(),
    };
    if (Object.keys(exchanges).length) raw.exchanges = exchanges;
    if (m.acceptedAt) raw.acceptedAt = m.acceptedAt;
    if (m.status === 'done') {
      raw.winnerUid = m.winnerUid || ''; raw.winnerCharId = m.winnerCharId || '';
      raw.winnerName = m.winnerName || 'Empate';
    }
    if (m.announced) raw.announced = true;
    if (m.counted) raw.counted = true;
    return raw;
  };
  const arenaShouldBePresent = Boolean(authUid && ownChar && !localRef.current
    && (view === 'arena' || myLiveArenaMatch));
  const ownCharId = ownChar?.id || '';
  const ownCharName = ownChar?.name || '';
  const ownCharAvatar = ownChar?.avatar || '';
  const ownCharArmor = ownChar?.armorName || '';
  const ownCharColor = ownChar?.color || '';
  useEffect(() => {
    if (!arenaShouldBePresent || !firebase) return undefined;
    const presRef = roomRef(`arena/players/${authUid}`);
    const data = () => ({
      charId: ownCharId, name: ownCharName, avatar: ownCharAvatar,
      armorName: ownCharArmor, color: ownCharColor,
      at: Date.now(), sessionId: sessionIdRef.current,
    });
    const beat = () => set(presRef, data()).then(() => setArenaUnavailable(false)).catch(() => setArenaUnavailable(true));
    beat();
    onDisconnect(presRef).remove().catch(() => {});
    const t = setInterval(beat, 25000);
    return () => { clearInterval(t); set(presRef, null).catch(() => {}); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arenaShouldBePresent, authUid, roomCode, ownCharId, ownCharName, ownCharAvatar, ownCharArmor, ownCharColor]);
  // Desafio pendente expira sozinho (quem desafiou limpa).
  useEffect(() => {
    if (!authUid || localRef.current) return undefined;
    const t = setInterval(() => {
      arenaMatches.filter((m) => m.fromUid === authUid && arenaMatchExpired(m))
        .forEach((m) => update(roomRef(`arena/challenges/${m.id}`), { status: 'cancelled', updatedAt: Date.now() }).catch(() => {}));
    }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arenaMatches, authUid, roomCode]);
  // Som/aviso: desafio novo pra mim e troca nova da minha luta.
  useEffect(() => {
    const seen = arenaSeenRef.current;
    if (!seen.baseline) {
      seen.baseline = true;
      myArenaMatches.forEach((m) => {
        seen.exchanges[m.id] = m.exchanges.length;
        if (m.status === 'pending' && m.toUid === authUid) seen.incoming.add(m.id);
      });
      return;
    }
    myArenaMatches.forEach((m) => {
      if (m.status === 'pending' && m.toUid === authUid && !seen.incoming.has(m.id)) {
        seen.incoming.add(m.id);
        sfx.pop();
        showNotice(`⚔️ ${m.fromName} desafiou você na Arena! Aceite em até 60s.`);
      }
      const prevCount = seen.exchanges[m.id] || 0;
      if (m.exchanges.length > prevCount) {
        const last = m.exchanges[m.exchanges.length - 1];
        const iAmFrom = m.fromUid === authUid;
        if (m.status === 'done') sfx.magic();
        else if ((last.winner === 'from') === iAmFrom && last.winner !== 'draw') sfx.sword();
        else if (last.winner === 'draw') sfx.dice();
        else sfx.shield();
      }
      seen.exchanges[m.id] = m.exchanges.length;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arenaMatches, authUid]);
  // Resultado: anuncia 1 vez no chat e conta a vitória 1 vez.
  // Quem anuncia/conta é o vencedor (empate: quem desafiou); as flags
  // announced/counted são reivindicadas em transação (reload não repete).
  useEffect(() => {
    if (!authUid || localRef.current) return;
    const done = myArenaMatches.find((m) => m.status === 'done'
      && (m.winnerUid ? m.winnerUid === authUid : m.fromUid === authUid)
      && (!m.announced || !m.counted));
    if (!done) return;
    const claim = (field) => runTransaction(roomRef(`arena/challenges/${done.id}/${field}`),
      (cur) => (cur ? undefined : true)).then((r) => r.committed).catch(() => false);
    (async () => {
      if (!done.announced && await claim('announced')) {
        systemMsg(done.winnerUid
          ? `⚔️ Arena — Melhor de 3: ${done.winnerName} venceu ${done.winnerUid === done.fromUid ? done.toName : done.fromName} por ${done.scoreFrom} × ${done.scoreTo} nas trocas!`
          : `⚔️ Arena — Melhor de 3: ${done.fromName} × ${done.toName} terminou empatado (${done.scoreFrom} × ${done.scoreTo})!`, 'system', '✦');
      }
      if (!done.counted && done.winnerCharId && await claim('counted')) {
        runTransaction(roomRef(`arena/wins/${done.winnerCharId}`), (cur) => (Number(cur) || 0) + 1).catch(() => {});
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arenaMatches, authUid, roomCode]);
  const challengeArenaPlayer = (player) => {
    if (!ownChar || !authUid) { showNotice('Crie sua ficha para entrar na Arena.'); return; }
    if (!player || player.uid === authUid) return;
    if (arenaBusyUid(arenaMatches, authUid) || arenaBusyUid(arenaMatches, player.uid)) {
      showNotice('Um dos dois já está num desafio/luta da Arena.'); return;
    }
    const now = Date.now();
    const match = {
      id: uid('arena'), fromUid: authUid, toUid: player.uid,
      fromCharId: ownChar.id, toCharId: player.charId,
      fromName: ownChar.name, toName: player.name, status: 'pending',
      createdAt: now, expiresAt: now + ARENA_CHALLENGE_TTL_MS, updatedAt: now,
      scoreFrom: 0, scoreTo: 0, round: 1, readyFrom: false, readyTo: false, exchanges: [],
    };
    set(roomRef(`arena/challenges/${match.id}`), arenaMatchRaw(match))
      .then(() => showNotice(`⚔️ Desafio enviado para ${player.name}. Ele tem 60s para aceitar.`))
      .catch(() => { setArenaUnavailable(true); showNotice('Não foi possível desafiar (regras da Arena/rede).'); });
  };
  const respondArenaChallenge = (match, accept) => {
    runTransaction(roomRef(`arena/challenges/${match.id}`), (cur) => {
      if (!cur) return undefined;
      const m = normalizeArenaMatch(cur, match.id);
      if (m.status !== 'pending' || arenaMatchExpired(m)) return undefined;
      return arenaMatchRaw({
        ...m, status: accept ? 'active' : 'declined',
        acceptedAt: accept ? Date.now() : m.acceptedAt, updatedAt: Date.now(),
      });
    }).then((r) => {
      if (!r.committed) showNotice('Esse desafio já expirou ou foi resolvido.');
      else if (accept) { setView('arena'); sfx.sword(); }
    }).catch(() => showNotice('Não foi possível responder ao desafio (permissão/rede).'));
  };
  const cancelArenaMatch = (match, forfeit = false) => {
    runTransaction(roomRef(`arena/challenges/${match.id}`), (cur) => {
      if (!cur) return undefined;
      const m = normalizeArenaMatch(cur, match.id);
      if (forfeit) {
        if (m.status !== 'active') return undefined;
        const iAmFrom = m.fromUid === authUid;
        return arenaMatchRaw({
          ...m, status: 'done', readyFrom: false, readyTo: false, updatedAt: Date.now(),
          winnerUid: iAmFrom ? m.toUid : m.fromUid,
          winnerCharId: iAmFrom ? m.toCharId : m.fromCharId,
          winnerName: iAmFrom ? m.toName : m.fromName,
        });
      }
      if (m.status !== 'pending') return undefined;
      return arenaMatchRaw({ ...m, status: 'cancelled', updatedAt: Date.now() });
    }).catch(() => showNotice('Não foi possível cancelar (permissão/rede).'));
  };
  // O botão: aperta LUTAR, marca pronto; quando os dois estão prontos,
  // a mesma transação rola e grava a troca (resultado único pros dois).
  const pressArenaFight = (match) => {
    runTransaction(roomRef(`arena/challenges/${match.id}`), (cur) => {
      if (!cur) return undefined;
      const m = normalizeArenaMatch(cur, match.id);
      if (m.status !== 'active') return undefined;
      const iAmFrom = m.fromUid === authUid;
      if (!iAmFrom && m.toUid !== authUid) return undefined;
      const ready = { ...m, readyFrom: m.readyFrom || iAmFrom, readyTo: m.readyTo || !iAmFrom };
      if (!(ready.readyFrom && ready.readyTo)) return arenaMatchRaw({ ...ready, updatedAt: Date.now() });
      const fromChar = charsRef.current.find((c) => c.id === m.fromCharId);
      const toChar = charsRef.current.find((c) => c.id === m.toCharId);
      if (!fromChar || !toChar) return undefined;
      const exchange = resolveArenaExchange(fromChar, toChar, m.round, {
        fromAtk: d6(), fromReact: d6(), toAtk: d6(), toReact: d6(),
      });
      return arenaMatchRaw(applyArenaExchange(ready, exchange));
    }).then((r) => { if (!r.committed) showNotice('A luta mudou de estado — confira a Arena.'); })
      .catch(() => showNotice('Não foi possível lutar (permissão/rede).'));
  };

  // NPC oculto: só GM vê (chip/lista) até revelar. Painel só abre para
  // o dono da ficha e para o GM; jogador comum só vê os chips (nome/PV).
  // Chips/lista da esquerda para a direita: jogadores, depois NPCs na
  // ordem de entrada (oculto só aparece para o GM, na mesma posição).
  const visibleChars = sortCharsForScene(chars.filter((c) => canSeeChar(c, { gm })));
  const canOpenPanel = (c) => canOpenCharPanel(c, { gm, uid: authUid, playerId });
  const active = visibleChars.find((c) => c.id === activeId && canOpenPanel(c))
    || visibleChars.find((c) => isOwnChar(c, { uid: authUid, playerId }))
    || (gm ? visibleChars[0] : null) || null;
  const canControl = (c) => canControlChar(c, { gm, uid: authUid, playerId });
  // Clique no chip do topo: amplia as tags (rosto + armadura) por 1,5s
  // pra todo mundo olhar a arte de perto. Seleção/painel segue a trava:
  // dono e GM selecionam como antes (o zoom some e o painel já está no
  // personagem); jogador clicando em NPC ou em outro jogador SÓ vê o
  // zoom — não abre painel, não muda o ativo, não controla nada.
  const selectChar = (c) => { if (canOpenPanel(c)) setActiveId(c.id); };
  const onChipClick = (c) => {
    selectChar(c);
    openChipZoom(c);
  };
  const canManage = (c) => canManageChar(c, { gm, uid: authUid, playerId });
  const hpText = (c) => {
    const st = charStatus(c.hp, c.hpMax);
    return `PV ${c.hp}/${c.hpMax}${st.level >= 1 ? ` • ${st.icon} ${st.label}` : ''}`;
  };

  const postMsg = (partial) => {
    const m = normalizeMsg({
      id: uid('m'), time: nowT(), ts: Date.now(),
      ownerId: playerId, authorUid: authUid || undefined, ...partial,
    });
    const errors = validateMsg(m);
    if (errors.length) { showNotice(`Mensagem inválida (${errors.join(', ')}).`); return null; }
    if (localRef.current) {
      setMsgs((cur) => { const next = mergeMessages([], [...cur, m]); persistLocal({ msgs: next }); return next; });
    } else {
      set(roomRef(`messages/${m.id}`), { ...serializeMsg(m), createdAt: serverTimestamp() })
        .catch(() => showNotice('Não foi possível enviar (permissão/rede).'));
    }
    return m;
  };
  const charMsg = (c, partial) => postMsg({
    author: c.name, avatar: c.avatar, hpText: hpText(c),
    rank: `${c.armorName} • ${tierForPoints(totalStats(c.attrs))}`,
    isNpc: c.isNpc, color: c.color, charId: c.id, diceSkin: DEFAULT_DICE_SKIN, ...partial,
  });
  const systemMsg = (text, kind = 'system', avatar = '✦') => postMsg({
    author: 'Santuário', avatar, hpText: 'PV -', rank: 'Sistema', isNpc: true, color: '#f5d487', kind, text,
  });

  const writeChar = (char) => {
    const data = serializeChar(char);
    const errors = validateChar(data);
    if (errors.length) { showNotice(`Ficha inválida (${errors.join(', ')}).`); return false; }
    if (localRef.current) {
      setChars((cur) => {
        const next = [...cur.filter((c) => c.id !== data.id), normalizeChar(data)];
        persistLocal({ chars: next });
        return next;
      });
    } else {
      set(roomRef(`characters/${data.id}`), data).catch(() => showNotice('Não foi possível salvar a ficha (permissão/rede).'));
    }
    return true;
  };
  // Transação por campo (PV/Cosmo/Armadura), igual ao Grimório.
  const writeStatDelta = (char, field, delta, min, max) => {
    const nextVal = clamp((Number(char[field]) || 0) + delta, min, max);
    if (localRef.current) {
      const updated = normalizeChar({ ...char, [field]: nextVal });
      setChars((cur) => { const next = cur.map((c) => (c.id === char.id ? updated : c)); persistLocal({ chars: next }); return next; });
      return Promise.resolve(nextVal);
    }
    return runTransaction(roomRef(`characters/${char.id}/${field}`), (cur) => clamp((Number(cur) || 0) + delta, min, max))
      .then((r) => r.snapshot.val())
      .catch(() => { showNotice('Não foi possível atualizar a ficha (permissão/rede).'); return char[field]; });
  };

  const announceLife = (char, prevHp, nextHp) => {
    const prev = charStatus(prevHp, char.hpMax);
    const next = charStatus(nextHp, char.hpMax);
    if (prev.level === next.level) return;
    if (next.id === 'morto') charMsg(char, { kind: 'dead', text: `${pick(LIFE_PHRASES.dead)}\n☠️ MORTO ☠️` });
    else if (next.id === 'desmaiado') charMsg(char, { kind: 'ko', text: `${pick(LIFE_PHRASES.fainted)}\n⚠️ DESMAIADO ⚠️` });
    else if (prevHp <= 0 && nextHp >= 1) charMsg(char, { kind: 'revive', text: `${pick(LIFE_PHRASES.revived)}\n🌟 LEVANTOU 🌟` });
    else if (next.level > prev.level) charMsg(char, { kind: 'zero', text: `${next.icon} Status: ${next.label}! (PV ${nextHp}/${char.hpMax})` });
  };
  const adjustStat = async (field, delta) => {
    if (!active || !canControl(active)) return;
    const limits = { hp: [-1, active.hpMax], cosmo: [0, active.cosmoMax], armorHp: [0, active.armorMax] }[field];
    const prev = active[field];
    const next = await writeStatDelta(active, field, delta, limits[0], limits[1]);
    if (field === 'hp') announceLife(active, prev, next);
    if (field === 'armorHp' && prev > 0 && next === 0) {
      systemMsg(`⚠️ ARMADURA SE QUEBROU ⚠️ A Armadura de ${active.armorName} de ${active.name} se despedaçou e voltou para a urna!`, 'armor', '⚠️');
      // som/vibração vêm da figura em tela cheia ao sincronizar o PA 0
    }
  };

  const applyCritMalus = async (char, type) => {
    if (type === 'defense') await writeStatDelta(char, 'armorHp', -1, 0, char.armorMax);
    else if (type !== 'd6' && char.hp > -1) {
      const next = await writeStatDelta(char, 'hp', -1, -1, char.hpMax);
      announceLife(char, char.hp, next);
    }
  };
  const performRoll = async (type) => {
    if (!active || !canControl(active)) return;
    const die = d6();
    const result = rollAction(active, type, die);
    if (result.blocked) {
      charMsg(active, { kind: 'zero', text: result.blocked === 'armor' ? (active.armorName === NO_ARMOR ? '⚠️ Sem armadura não há Defesa — só Esquiva!' : '⚠️ A armadura está quebrada! Sem Defesa — só Esquiva!') : `⚠️ ${pick(ZERO_MSGS[result.key] || ZERO_MSGS.F)}` });
      sfx.alert();
      return;
    }
    if (result.armorSpent) {
      const next = await writeStatDelta(active, 'armorHp', -1, 0, active.armorMax);
      if (next === 0) systemMsg(`⚠️ ARMADURA SE QUEBROU ⚠️ A Armadura de ${active.armorName} de ${active.name} se despedaçou e voltou para a urna!`, 'armor', '⚠️');
    }
    const label = { attack: '⚔️ Golpe', defense: '🛡️ Defesa', dodge: '💨 Esquiva' }[type];
    if (die === 1) {
      charMsg(active, { kind: 'crit', text: `${label}: ${pick(ACTION_PHRASES[type])}\n❌ ERRO CRÍTICO ❌\n💀 Malefício: ${CRIT_MALUS[type]}\n0 PONTOS` });
      sfx.crit();
      await applyCritMalus(active, type);
      return;
    }
    charMsg(active, { kind: 'roll', text: `${label}: ${pick(ACTION_PHRASES[type])}\n${result.total} PONTOS` });
    if (type === 'attack') sfx.sword(); else if (type === 'defense') sfx.shield(); else sfx.dodge();
  };
  const castTechnique = async (index) => {
    if (!active || !canControl(active)) return;
    setShowSpecials(false);
    const die = d6();
    const result = rollTechnique(active, index, die);
    const move = active.specials[index];
    if (result.blocked) {
      systemMsg(`✦ Cosmo insuficiente para ${active.name} lançar ${move} (requer ${result.cost} ✦).`, 'zero');
      sfx.alert();
      return;
    }
    await writeStatDelta(active, 'cosmo', -result.cost, 0, active.cosmoMax);
    if (die === 1) {
      charMsg(active, { kind: 'crit', diceSkin: specialDiceSkin(active, index), text: `✦ ${move}\n${pick(ACTION_PHRASES.special)}\n❌ ERRO CRÍTICO ❌\n💀 Malefício: ${CRIT_MALUS.special}\n0 PONTOS` });
      sfx.crit();
      await applyCritMalus(active, 'special');
      return;
    }
    charMsg(active, { kind: 'spell', diceSkin: specialDiceSkin(active, index), text: `✦ ${move}\n${pick(ACTION_PHRASES.special)}\n${result.total} PONTOS` });
    sfx.magic();
  };
  const rollPlainD6 = async () => {
    if (!active || !canControl(active)) return;
    const die = d6();
    if (die === 1) {
      charMsg(active, { kind: 'crit', avatar: '🎲', text: `🎲 1d6\n❌ ERRO CRÍTICO ❌\n💀 Malefício: ${CRIT_MALUS.d6}\n1 PONTOS` });
      sfx.crit();
      return;
    }
    charMsg(active, { kind: 'roll', avatar: '🎲', text: `🎲 1d6\n${die} PONTOS` });
    sfx.dice();
  };
  // Teste CDZ: sem custo; dificuldade é da narrativa (narrador compara o total).
  const performTest = (testId) => {
    if (!active || !canControl(active)) return;
    setShowTests(false);
    const die = d6();
    const result = rollTest(active, testId, die);
    const label = `${result.test.icon} ${result.test.cardName ?? result.test.name}`;
    if (die === 1) {
      charMsg(active, { kind: 'crit', text: `${label}\n❌ ERRO CRÍTICO ❌\n${result.total} PONTOS` });
      sfx.crit();
      return;
    }
    charMsg(active, { kind: 'roll', text: `${label}\n${result.total} PONTOS` });
    sfx.dice();
  };
  const sendChat = (e) => {
    e.preventDefault();
    const value = text.trim().slice(0, LIMITS.message);
    if (!value) return;
    if (gm && narrateMode) {
      postMsg({ author: 'Narrador', avatar: '📜', hpText: 'PV -', rank: 'Mestre', isNpc: true, color: '#f5d487', kind: 'narrate', text: value });
    } else if (active && canControl(active)) {
      charMsg(active, { kind: 'chat', text: value });
    } else if (active) {
      showNotice(isNpcChar(active)
        ? `🔒 O painel de ${active.name} é só do GM.`
        : `Você não pode falar como ${active.name} (ficha de outro jogador). Selecione sua ficha.`); return;
    } else { showNotice('Crie sua ficha para falar na mesa.'); return; }
    setText('');
    try { localStorage.removeItem(`santuario_vtt_draft_${roomCode}`); } catch { /* ignora */ }
  };

  // --- Ficha (criar/editar) ---
  const takenArmors = (exceptId) => new Set(chars.filter((c) => c.id !== exceptId).map((c) => c.armorName));
  const takenFaces = (exceptId) => new Set(chars.filter((c) => c.id !== exceptId).map((c) => c.avatar));
  const faceList = (gender, isNpc) => isNpc
    ? (gender === 'amazona' ? NPC_FEMALE_FACES : NPC_MALE_FACES)
    : (gender === 'amazona' ? FEMALE_FACES : MALE_FACES);
  const freeFaces = (gender, exceptId, isNpc = false) => faceList(gender, isNpc).filter((f) => !takenFaces(exceptId).has(f));
  const openNew = (isNpc = false) => {
    if (isNpc && !canCreateNpc({ gm })) { showNotice('🔒 Criar NPC é só do GM.'); return; }
    const takenA = takenArmors(null);
    const armor = isNpc
      ? ARMOR_BY_NAME['Soldado Raso']
      : (ALL_ARMORS.filter((a) => a.tier === 'Bronze' && !a.specialOnly && !a.noArmor).find((a) => !takenA.has(a.name)) || ARMOR_BY_NAME['Pégaso']);
    setEditId(null);
    setArmorReinoTab(armorReino(armor.name));
    setForm({
      name: '', avatar: freeFaces('cavaleiro', null, isNpc)[0] || (isNpc ? NPC_MALE_FACES[0] : 'c1'), gender: 'cavaleiro', armorName: armor.name, color: armor.color, isNpc,
      attrs: isNpc ? { F: 2, H: 1, V: 1, C: 1, A: 1, R: 1 } : { ...DEFAULT_ATTRS }, cosmoMax: isNpc ? 3 : 6,
      specials: [...armor.specials], randomUsed: false, hidden: isNpc, specialDiceSkins: normalizeSpecialDiceSkins(null, armor.specials.length),
    });
    setModal(true);
  };
  const openEdit = (char) => {
    setEditId(char.id);
    setArmorReinoTab(armorReino(char.armorName));
    setForm({
      name: char.name, avatar: char.avatar, gender: (FEMALE_FACES.includes(char.avatar) || NPC_FEMALE_FACES.includes(char.avatar)) ? 'amazona' : 'cavaleiro', armorName: char.armorName, color: char.color,
      isNpc: char.isNpc, attrs: { ...char.attrs }, cosmoMax: char.cosmoMax,
      specials: [...char.specials], randomUsed: char.randomUsed, hidden: Boolean(char.hidden), specialDiceSkins: normalizeSpecialDiceSkins(char.specialDiceSkins, char.specials.length),
    });
    setModal(true);
  };
  const formPts = form ? totalStats(form.attrs) : 0;
  const formCap = (!editId && form && !form.isNpc && !gm) ? START_POINTS : MAX_POINTS;
  const formAllowed = form ? allowedArmors({
    pts: formPts, isNew: !editId, isGM: gm, unlockSpecials, isNpc: form.isNpc,
    taken: takenArmors(editId), current: form.armorName,
  }) : [];
  const takenNames = (exceptId) => chars.filter((c) => c.id !== exceptId).map((c) => c.name);
  // Botão ao lado do nome: sorteia só o nome (pelo gênero escolhido, jogador
  // ou NPC), sem tocar no resto da ficha e sem gastar o Aleatório da ficha.
  const randomizeName = () => {
    if (!form) return;
    setForm({ ...form, name: randomName(form.gender, { current: form.name, taken: takenNames(editId) }) });
  };
  const randomizeForm = () => {
    if (!form || (!gm && form.randomUsed)) return;
    const allowed = allowedArmors({
      pts: formPts, isNew: !editId, isGM: gm, unlockSpecials, isNpc: form.isNpc, taken: takenArmors(editId),
    });
    const poolReino = allowed.filter((a) => !a.noArmor && !a.repeatable && a.reino === armorReinoTab);
    const pool = poolReino.length ? poolReino : allowed.filter((a) => !a.noArmor && !a.repeatable);
    const armor = pick(pool.length ? pool : ALL_ARMORS.filter((a) => a.tier === 'Bronze' && !a.specialOnly && !a.noArmor));
    setArmorReinoTab(armorReino(armor.name));
    setForm({
      ...form, name: randomName(form.gender, { current: form.name, taken: takenNames(editId) }), avatar: pick(freeFaces(form.gender, editId, form.isNpc).length ? freeFaces(form.gender, editId, form.isNpc) : faceList(form.gender, form.isNpc)),
      armorName: armor.name, color: armor.color, specials: [...armor.specials], specialDiceSkins: normalizeSpecialDiceSkins(form.specialDiceSkins, armor.specials.length),
      randomUsed: gm ? form.randomUsed : true,
    });
  };
  const saveChar = (e) => {
    e.preventDefault();
    if (!form) return;
    if (form.isNpc && !editId && !canCreateNpc({ gm })) { showNotice('🔒 Criar NPC é só do GM.'); setModal(false); return; }
    const existing = editId ? chars.find((c) => c.id === editId) : null;
    const char = normalizeChar({
      ...(existing || {}),
      id: existing?.id || uid('c'),
      name: form.name.trim() || 'Cavaleiro',
      avatar: form.avatar, armorName: form.armorName, color: form.color,
      isNpc: form.isNpc, attrs: form.attrs, randomUsed: form.randomUsed, specialDiceSkins: normalizeSpecialDiceSkins(form.specialDiceSkins, form.specials.length), hidden: form.isNpc && (gm ? Boolean(form.hidden) : (existing ? Boolean(existing.hidden) : true)),
      hp: existing ? clamp(existing.hp, -1, pvMax(form.attrs)) : pvMax(form.attrs), hpMax: pvMax(form.attrs),
      cosmo: existing ? clamp(existing.cosmo, 0, form.cosmoMax) : form.cosmoMax, cosmoMax: form.cosmoMax,
      armorHp: existing ? clamp(existing.armorHp, 0, paMax(form.attrs, form.armorName)) : paMax(form.attrs, form.armorName), armorMax: paMax(form.attrs, form.armorName),
      specials: form.specials,
      ownerId: existing?.ownerId || (form.isNpc ? null : playerId),
      ownerUid: existing?.ownerUid || (form.isNpc ? null : authUid),
    });
    if (writeChar(char)) {
      if (canOpenCharPanel(char, { gm, uid: authUid, playerId })) setActiveId(char.id);
      setModal(false);
      showNotice(char.hidden ? 'NPC salvo oculto 🙈 — só o GM vê; ele revela quando a cena começar.' : 'Ficha salva.');
      if (!existing && !char.hidden) systemMsg(char.armorName === NO_ARMOR ? `✦ ${char.name} entrou no Santuário sem armadura, só com o próprio cosmo.` : `✦ ${char.name} entrou no Santuário vestindo a Armadura de ${char.armorName}.`);
    }
  };
  const deleteChar = (char) => {
    setDeleteId(null);
    if (localRef.current) {
      setChars((cur) => { const next = cur.filter((c) => c.id !== char.id); persistLocal({ chars: next }); return next; });
    } else {
      set(roomRef(`deletedCharacters/${char.id}`), Date.now()).catch(() => showNotice('Não foi possível apagar a ficha.'));
    }
    showNotice(`Ficha de ${char.name} apagada.`);
  };

  const toggleHidden = (char) => {
    if (!gm || !char.isNpc) return;
    const next = normalizeChar({ ...char, hidden: !char.hidden });
    if (!writeChar(next)) return;
    showNotice(next.hidden ? `${char.name} oculto 🙈 — jogadores não veem.` : `${char.name} revelado 👁️ — mesa vê o chip; painel só do GM.`);
    if (!next.hidden) systemMsg(next.armorName === NO_ARMOR ? `✦ ${next.name} entrou no Santuário sem armadura, só com o próprio cosmo.` : `✦ ${next.name} entrou no Santuário vestindo a Armadura de ${next.armorName}.`);
  };

  // --- GM ---
  const submitGm = async (e) => {
    e.preventDefault();
    const pin = gmInput.trim();
    if (pin.length < 4) { setGmError('Use um PIN de pelo menos 4 dígitos.'); return; }
    const hash = await hashPin(pin, roomCode);
    if (!gmPinHash) {
      if (localRef.current) { setGmPinHash(hash); persistLocal({ gmPinHash: hash }); }
      else {
        try { await set(roomRef('gmPinHash'), hash); }
        catch { setGmError('Não foi possível gravar o PIN (permissão/rede).'); return; }
      }
      setGmPinHash(hash);
      setGm(true); setGmModal(false); setGmInput(''); setGmError('');
      showNotice('PIN do GM definido. Você é o Mestre desta sala.');
    } else if (hash === gmPinHash) {
      setGm(true); setGmModal(false); setGmInput(''); setGmError('');
    } else setGmError('PIN incorreto.');
  };
  const changeScene = (id) => {
    setSceneId(id);
    if (localRef.current) persistLocal({ sceneId: id });
    else set(roomRef('sceneId'), id).catch(() => showNotice('Não foi possível trocar o cenário.'));
    setScenePicker(false);
    systemMsg(sceneLocalMessageText(id));
  };
  const clearChat = () => {
    postMsg({ author: 'Narrador', avatar: '📜', hpText: 'PV -', rank: 'Mestre', isNpc: true, color: '#f5d487', kind: 'clear', text: clearMessageText() });
  };
  const switchRoom = (code) => {
    const clean = normalizeRoomCode(code);
    if (!clean) { showNotice('Código de sala inválido (3–32 letras/números).'); return; }
    const url = new URL(window.location.href);
    url.searchParams.set('room', clean);
    window.location.href = url.toString();
  };
  const shareLink = `https://wa.me/?text=${encodeURIComponent(`✦ Santuário VTT — Guerra Santa\nEntra na mesa: ${window.location.origin}${window.location.pathname}?room=${roomCode}`)}`;

  const isShout = (t) => { const letters = String(t).replace(/[^A-Za-zÀ-ÿ]/g, ''); return letters.length >= 3 && letters === letters.toUpperCase(); };
  const renderMsg = (m) => {
    const mine = (authUid && m.authorUid === authUid) || m.ownerId === playerId;
    const hideMeta = m.kind === 'narrate' || m.kind === 'system' || /narrador|santuário/i.test(m.author);
    // Aviso de limpar a tela: cartão do Narrador por 3 segundos e
    // depois some (inclusive o aviso antigo já postado). O marcador
    // continua na lista escondendo as mensagens anteriores.
    if (m.kind === 'clear' && !isClearNoticeVisible(m)) return null;
    // Mensagem temporária [TEMP:segundos]: some depois do tempo de
    // leitura. O aviso de entrada vira cartão central; a mensagem
    // 📍Local mantém o balão do Santuário, só não fica fixa no chat.
    const temp = m.text.match(/^\[TEMP:(\d+)\]\s*/);
    const displayText = temp ? m.text.replace(temp[0], '') : m.text;
    if (temp && m.kind !== 'clear') {
      if (!isTempMessageVisible(m)) return null;
      if (!displayText.startsWith('📍Local:')) {
        return (
          <div key={m.id} className="flex justify-center">
            <div className="narrate-card max-w-[92%] px-4 py-2 text-center text-sm text-amber-100">{displayText}</div>
          </div>
        );
      }
    }
    // Cartão de imagem [IMG:id] legenda — id de armadura, cenário ou rosto.
    // Parser tolerante (model.js): código em qualquer posição, texto ao
    // redor vira legenda e o literal nunca aparece para os jogadores.
    const imgCard = parseImgCard(displayText);
    if (imgCard) {
      const armor = resolveArmorByImgId(imgCard.id);
      const scene = resolveSceneByImgId(imgCard.id);
      const faceSrc = FACE_IMAGES[imgCard.id] || FACE_IMAGES[imgCard.id.toLowerCase()];
      const armorSrc = armor ? ARMOR_IMAGES[armor.name] : null;
      const sceneSrc = scene ? SCENE_IMAGES[scene.id] : SCENE_IMAGES[imgCard.id];
      return (
        <div key={m.id} className="flex justify-center">
          {/* Cartão no tamanho da tag: imagem recortada dentro da
              moldura dourada, sem vazar, cantos seguindo a borda */}
          <div className="w-[84px] max-w-[92%] text-center">
            <span className="tag-ouro tag-ouro-armor" style={{ borderRadius: 12, boxShadow: '0 0 14px rgba(245,158,11,0.45)' }}>
              {faceSrc || sceneSrc || armorSrc
                ? <img src={faceSrc || sceneSrc || armorSrc} alt="" className="block h-[128px] w-[68px] object-cover" style={{ borderRadius: 8 }} />
                : (
                  <span className="flex h-[128px] w-[68px] items-center justify-center text-4xl"
                    style={{ borderRadius: 8, background: armor ? `radial-gradient(circle at 50% 35%, ${armor.color}55, rgba(5,12,36,0.9) 70%)` : 'rgba(5,12,36,0.9)' }}>
                    {armor?.icon || (scene ? '🏛️' : '✦')}
                  </span>
                )}
            </span>
            <div className="mt-1.5 whitespace-pre-line text-[10px] font-extrabold leading-tight text-amber-200">{imgCard.caption || armor?.name || scene?.label || imgCard.id}</div>
          </div>
        </div>
      );
    }
    if (/digitando/i.test(displayText) && m.id === msgs[msgs.length - 1]?.id && Date.now() - (m.createdAt || m.ts) < 25000) {
      return (
        <div key={m.id} className="flex items-end gap-2">
          <Face avatar={m.avatar} size={46} ring={m.color} status={statusFromHpText(m.hpText)} />
          <div className="wa-bubble-other animate-pulse px-3 py-2 text-sm text-amber-100" style={bubbleStyle(m.color)}>✍️ {m.author} digitando...</div>
        </div>
      );
    }
    if (m.kind === 'narrate' || m.kind === 'clear') {
      return (
        <div key={m.id} className="flex justify-center">
          <div className="narrate-card max-w-[92%] px-4 py-2.5 text-center">
            <div className="text-[10px] font-bold text-amber-300"><Face avatar={m.avatar} size={16} ring={m.color} /> {m.author}</div>
            <div className="whitespace-pre-line text-sm italic text-amber-50">{displayText}</div>
            <div className="text-[10px] text-slate-300/80">{m.time}</div>
          </div>
        </div>
      );
    }
    if (['roll', 'spell', 'crit'].includes(m.kind)) {
      const points = displayText.match(/(\d+)\s*PONTOS/)?.[1] ?? '?';
      const rollText = displayText.replace(/^([^\n]*\bSentir)(?=\n|$)/, '$1 o cosmo');
      const isSentir = /^[^\n]*\bSentir\b/.test(rollText);
      const isOcultar = /^🌑?\s*Ocultar\b/.test(rollText);
      const isMental = /^🌀?\s*Mental\b/.test(rollText);
      const isSuportar = /^💪?\s*Suportar\b/.test(rollText);
      const isGolpe = /^⚔️?\s*Golpe\s*:/.test(rollText);
      const isEsquiva = /^💨?\s*Esquiva\s*:/.test(rollText);
      const isDefesa = /^(?:🛡️?\s*)?Defesa\s*:/.test(rollText);
      // Especial/técnica: cartão spell ou erro crítico iniciado por ✦ (também vale p/ cartões antigos).
      const isEspecial = m.kind === 'spell' || /^✦\s+/.test(rollText);
      const cardArt = isSentir ? SENTIR_IMAGE : isOcultar ? OCULTAR_IMAGE : isMental ? MENTAL_IMAGE : isSuportar ? SUPORTAR_IMAGE : isGolpe ? GOLPE_IMAGE : isEspecial ? ESPECIAL_IMAGE : isEsquiva ? ESQUIVA_IMAGE : isDefesa ? DEFESA_IMAGE : null;
      const rollStatus = statusFromHpText(m.hpText);
      return (
        <div key={m.id} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
          <Face avatar={m.avatar} size={46} ring={m.color} status={rollStatus} expression={faceExpressionForRoll(rollText, m.kind, rollStatus)} />
          <div className={`roll-card max-w-[82%] p-3 ${isSentir ? 'roll-card-sentir' : ''} ${isOcultar ? 'roll-card-ocultar' : ''} ${isMental ? 'roll-card-mental' : ''} ${isSuportar ? 'roll-card-suportar' : ''} ${isGolpe ? 'roll-card-golpe' : ''} ${isEspecial ? 'roll-card-especial' : ''} ${isEsquiva ? 'roll-card-esquiva' : ''} ${isDefesa ? 'roll-card-defesa' : ''}`}
            style={cardArt ? {
              ...bubbleStyle(m.color),
              backgroundImage: `linear-gradient(90deg, rgba(5,12,36,0.90) 0%, rgba(5,12,36,0.68) 55%, rgba(5,12,36,${isOcultar || isMental || isSuportar || isGolpe || isEspecial || isEsquiva || isDefesa ? '0.16' : '0.28'}) 100%), url(${cardArt})`,
              backgroundSize: isSentir ? '112% auto' : 'cover',
              backgroundPosition: isSentir ? '0% 10%' : isOcultar ? 'center 20%' : isSuportar ? 'center 25%' : isGolpe ? 'center 14%' : isEspecial ? 'center 38%' : 'center',
            } : bubbleStyle(m.color)}>
            <div className="flex items-center gap-2">
              <DiceSkin skin={m.diceSkin || DEFAULT_DICE_SKIN} points={points} size={64} crit={m.kind === 'crit'} />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-amber-200">{m.author}{hideMeta ? '' : <span className="font-semibold text-slate-200"> • {m.rank} • {m.hpText}</span>}</div>
                <div className="whitespace-pre-line text-sm text-slate-50">{rollText.replace(/\n?\d+\s*PONTOS/, '')}</div>
              </div>
            </div>
            {m.kind === 'crit' && <div className="crit-banner">❌ ERRO CRÍTICO ❌</div>}
            <div className="mt-1 text-right text-[10px] text-slate-300/80">{m.time}</div>
          </div>
        </div>
      );
    }
    const shout = m.kind === 'chat' && isShout(displayText);
    const banner = m.kind === 'zero' || m.kind === 'armor' ? '⚠️ ALERTA ⚠️'
      : m.kind === 'dead' ? '💀 MORTO 💀' : null;
    return (
      <div key={m.id} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
        <Face avatar={m.avatar} size={46} ring={m.color} status={statusFromHpText(m.hpText)} />
        <div className={`${mine ? 'wa-bubble-me speech-bubble-me' : 'wa-bubble-other speech-bubble-other'} ${shout ? 'shout-bubble' : ''} max-w-[82%] px-3 py-2`}
          style={bubbleStyle(m.color)}>
          <div className="text-[11px] font-extrabold text-amber-200">
            {m.author}{hideMeta ? '' : <span className="font-semibold text-slate-200"> • {m.rank} • {m.hpText}</span>}
          </div>
          <div className={`whitespace-pre-line text-slate-50 ${shout ? 'text-base font-black uppercase' : 'text-sm'}`}>
            {m.kind === 'chat' ? `${shout ? '🗯️' : '💬'} ${displayText}` : displayText}
          </div>
          {banner && <div className={m.kind === 'dead' ? 'crit-banner' : 'alert-banner'}>{banner}</div>}
          <div className="text-right text-[10px] text-slate-300/80">{m.time}</div>
        </div>
      </div>
    );
  };


  const renderArenaFighter = (char, fallbackName, score, ready) => (
    <div className="arena-fighter">
      <div className="arena-fighter-art">
        <Face avatar={char?.avatar || 'c1'} size={54} ring={char?.color} />
        {char && char.armorName !== NO_ARMOR
          ? <ArmorEmblem armor={ARMOR_BY_NAME[char.armorName]} size={46} />
          : <span className="arena-fighter-noarmor" title="Sem armadura">👕</span>}
      </div>
      <div className="mt-1 truncate text-center text-sm font-extrabold text-white">{char?.name || fallbackName}</div>
      <div className="truncate text-center text-[11px] text-sky-200">
        {char ? (char.armorName === NO_ARMOR ? 'Sem armadura' : `Armadura de ${char.armorName}`) : ''}
      </div>
      <div className="mt-1 text-center text-base leading-none" aria-label={`${score} trocas vencidas`}>
        <span className={score >= 1 ? 'text-amber-300' : 'text-slate-600'}>●</span>{' '}
        <span className={score >= 2 ? 'text-amber-300' : 'text-slate-600'}>●</span>
      </div>
      {ready && <div className="mt-1 text-center text-[11px] font-extrabold text-emerald-300">✅ pronto</div>}
    </div>
  );
  const renderArenaExchanges = (m) => (m.exchanges.length ? (
    <div className="mt-3 space-y-1.5">
      {m.exchanges.map((e) => (
        <div key={e.round} className="rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-200">
          <strong className="text-amber-200">Troca {e.round}:</strong>{' '}
          <span className="inline-flex items-center gap-1 align-middle"><DiceSkin skin={arenaAttackPlan(chars.find((c) => c.id === m.fromCharId), e.round).diceSkin} points={e.fromAtkTotal} size={26} crit={e.fromAtkDie === 1} />{m.fromName} {e.fromLabel} <strong>{e.fromAtkTotal}</strong></span> × {e.toReactLabel} <strong>{e.toReactTotal}</strong> = {e.fromDamage} de dano
          {' · '}
          <span className="inline-flex items-center gap-1 align-middle"><DiceSkin skin={arenaAttackPlan(chars.find((c) => c.id === m.toCharId), e.round).diceSkin} points={e.toAtkTotal} size={26} crit={e.toAtkDie === 1} />{m.toName} {e.toLabel} <strong>{e.toAtkTotal}</strong></span> × {e.fromReactLabel} <strong>{e.fromReactTotal}</strong> = {e.toDamage} de dano
          {' — '}
          <strong className="text-amber-200">{e.winner === 'draw' ? 'empate na troca' : `${e.winner === 'from' ? m.fromName : m.toName} venceu a troca`}</strong>
        </div>
      ))}
    </div>
  ) : null);

  const statusLabel = { online: '● Online', offline: '● Offline', local: '● Local (neste aparelho)', erro: '● Erro', conectando: '● Conectando...' }[status];
  const activeArmor = active ? ARMOR_BY_NAME[active.armorName] : null;
  const activeTier = active ? tierForPoints(totalStats(active.attrs)) : 'Bronze';
  const appInstalled = (() => {
    try { return window.matchMedia('(display-mode: standalone)').matches || Boolean(window.navigator.standalone); }
    catch { return false; }
  })();
  const welcome = welcomeVisible
    ? welcomeState(chars, { uid: authUid, playerId, installed: appInstalled })
    : null;

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden">
      {view === 'arena' ? (
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none"
          style={{ background: `linear-gradient(rgba(5,10,32,0.30), rgba(5,10,32,0.62)), url("${ARENA_IMAGE}") center / cover no-repeat, #050b1f` }} />
      ) : <SceneBackdrop sceneId={sceneId} />}
      {shattered && (
        <ArmorShatteredOverlay key={shattered.key} char={shattered.char}
          onClose={() => setShatteredQueue((q) => q.slice(1))} />
      )}
      {chipZoom && !shattered && (
        <ChipZoomOverlay key={chipZoom.key} char={chipZoom.char}
          onClose={() => setChipZoom(null)} />
      )}
      {armorZoom && !shattered && !chipZoom && (
        <ArmorZoomOverlay key={armorZoom.key} char={armorZoom.char}
          onClose={() => setArmorZoom(null)} />
      )}
      {scenePeek && !shattered && !armorZoom && !chipZoom && (
        <ScenePeekOverlay key={scenePeek.key} sceneId={scenePeek.sceneId}
          onClose={() => setScenePeek(null)} />
      )}
      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col">
        <header className="glass-header relative shrink-0 px-3 py-2.5">
          <span className="absolute right-3 top-2 text-[7px] font-semibold leading-none tracking-wide text-amber-200/60" aria-label={`Versão ${APP_VERSION}`}>Versão {APP_VERSION}</span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg text-amber-400">✦</span>
              <div>
                <div className="flex items-center gap-2 leading-none">
                  <strong className="text-sm font-extrabold text-amber-200">Guerra Santa</strong>
                  <button type="button" onClick={() => { setRoomInput(roomCode); setRoomModal(true); }}
                    className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-200" title="Trocar de sala">
                    {roomCode}
                  </button>
                </div>
                <div className={`mt-0.5 text-[10px] font-semibold ${status === 'online' ? 'text-emerald-400' : 'text-amber-300'}`}>
                  <Wifi className="mr-1 inline h-3 w-3" />{statusLabel}
                  {status === 'online' && <span className="text-slate-300"> • <Users className="inline h-3 w-3" /> {presenceCount}</span>}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => setSystemHelpVisible(true)} className="btn-arcano rounded-lg px-2 py-1.5 text-xs font-bold" title="Dúvidas do sistema" aria-label="Dúvidas do sistema">❓</button>
              <button type="button" onClick={() => setSoundOn(setSoundEnabled(!soundOn))} className="btn-arcano rounded-lg px-2 py-1.5 text-xs font-bold" title="Sons e vibração">{soundOn ? '🔊' : '🔇'}</button>
              <button type="button" onClick={toggleNotifications} aria-pressed={notifOn && notifPermission === 'granted'}
                className="btn-arcano rounded-lg px-2 py-1.5 text-xs font-bold"
                title={notifOn && notifPermission === 'granted' ? 'Notificações ativadas — toque para desligar' : 'Ativar notificações de mensagens'}
                aria-label={notifOn && notifPermission === 'granted' ? 'Notificações ativadas, toque para desligar' : 'Ativar notificações de mensagens'}>{notifOn && notifPermission === 'granted' ? '🔔' : '🔕'}</button>
              <a href={shareLink} target="_blank" rel="noreferrer" className="btn-arcano rounded-lg px-2 py-1.5 text-xs font-bold" title="Compartilhar no WhatsApp"><Share2 className="h-3.5 w-3.5" /></a>
              <button type="button" onClick={() => openNew(false)} className="rounded-lg bg-amber-400 px-2.5 py-1.5 text-xs font-extrabold text-slate-950"><Plus className="inline h-3.5 w-3.5" /> Novo</button>
              {gm && <button type="button" onClick={() => openNew(true)} className="btn-arcano rounded-lg px-2.5 py-1.5 text-xs font-bold" title="Criar NPC (narrador)">+ NPC</button>}
              {gm ? (
                <>
                  <button type="button" onClick={() => setNarrateMode(!narrateMode)} className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${narrateMode ? 'border-purple-400/70 bg-purple-500/25 text-purple-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`}><ScrollText className="inline h-3.5 w-3.5" /> Narrar</button>
                  <button type="button" onClick={() => setUnlockSpecials(!unlockSpecials)} title="Liberar Armaduras Especiais" className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold ${unlockSpecials ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200' : 'border-slate-700 bg-slate-900 text-amber-300'}`}>{unlockSpecials ? '🔓' : '🔒'}</button>
                  <button type="button" onClick={() => { setSceneRegion(sceneById(sceneId)?.region || 'santuario'); setScenePicker(true); }}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200" aria-label="Trocar cenário" title="Trocar cenário">
                    📍 {sceneById(sceneId)?.label || 'Cenário'}
                  </button>
                  <button type="button" onClick={clearChat} className="btn-arcano rounded-lg px-2.5 py-1.5 text-xs font-bold">Limpar</button>
                  <button type="button" onClick={() => { setGm(false); setNarrateMode(false); setUnlockSpecials(false); if (form?.isNpc && !editId) setModal(false); }} className="rounded-lg border border-amber-400/70 bg-amber-500/20 px-2.5 py-1.5 text-xs font-bold text-amber-200"><Crown className="inline h-3.5 w-3.5" /> GM</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={openScenePeek} title="Ver o cenário em tela cheia"
                    className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-2 py-1.5 text-xs text-slate-300">{SCENES.find((s) => s.id === sceneId)?.label}</button>
                  <button type="button" onClick={() => { setGmInput(''); setGmError(''); setGmModal(true); }} className="btn-arcano rounded-lg px-2.5 py-1.5 text-xs font-bold"><Crown className="inline h-3.5 w-3.5" /> GM</button>
                </>
              )}
            </div>
          </div>
          <div className="mt-2 flex gap-1.5" role="tablist" aria-label="Abas">
            <button type="button" role="tab" aria-selected={view === 'chat'} onClick={() => setView('chat')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-extrabold ${view === 'chat' ? 'bg-amber-400 text-slate-950' : 'btn-arcano'}`}>Chat da Sala</button>
            <button type="button" role="tab" aria-selected={view === 'ficha'} onClick={() => setView('ficha')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-extrabold ${view === 'ficha' ? 'bg-sky-400 text-slate-950' : 'btn-arcano'}`}>Ficha</button>
            <button type="button" role="tab" aria-selected={view === 'arena'} onClick={() => setView('arena')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-extrabold ${view === 'arena' ? 'bg-red-500 text-white' : 'btn-arcano'}`}>⚔️ Arena</button>
          </div>
          {syncError && <div className="mt-1.5 rounded-lg border border-amber-400/60 bg-amber-950/80 px-2 py-1 text-[11px] font-semibold text-amber-200">{syncError}</div>}
          {notice && <div className="mt-1.5 rounded-lg border border-sky-400/60 bg-sky-950/80 px-2 py-1 text-[11px] font-semibold text-sky-200">{notice}</div>}
          {view !== 'arena' && myLiveArenaMatch && myLiveArenaMatch.status === 'pending' && myLiveArenaMatch.toUid === authUid && (
            <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-red-400/70 bg-red-950/85 px-2 py-1.5 text-[11px] font-bold text-red-100">
              <span className="min-w-0 flex-1 truncate">⚔️ {myLiveArenaMatch.fromName} desafiou você na Arena!</span>
              <button type="button" onClick={() => respondArenaChallenge(myLiveArenaMatch, true)} className="arena-fight-btn shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-extrabold text-white">Aceitar</button>
              <button type="button" onClick={() => setView('arena')} className="btn-arcano shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold">Ver</button>
            </div>
          )}
        </header>

        <div className="flex shrink-0 items-start gap-1 overflow-x-auto border-b border-slate-800/60 bg-[#050c24]/70 px-1.5 py-1.5">
          {visibleChars.map((c) => (
            <SceneChip key={c.id} char={c} active={c.id === active?.id} onClick={() => onChipClick(c)} />
          ))}
          {!visibleChars.length && <span className="text-xs text-slate-300">Nenhuma ficha ainda — toque em <strong>+ Novo</strong> para criar seu Cavaleiro.</span>}
        </div>

        {view === 'arena' ? (
          <main className="min-h-0 flex-1 overflow-y-auto p-3">
            <div className="space-y-3">
              <div className="welcome-card px-4 py-3 text-center">
                <div className="text-base font-extrabold text-amber-200">⚔️ Arena — Melhor de 3</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  Precisa de <strong className="text-amber-200">dois jogadores online</strong> na Arena.
                  Desafie, o outro aceita e os dois apertam <strong className="text-amber-200">LUTAR</strong>:
                  cada aperto resolve uma troca e o primeiro a vencer <strong className="text-amber-200">2 trocas</strong> ganha.
                </p>
                <p className="mt-1 text-[11px] font-semibold text-sky-200">Treino: não gasta PV, PA nem Cosmo da campanha.</p>
                {ownChar && <p className="mt-1 text-[11px] font-bold text-amber-300">🏆 Suas vitórias na Arena: {Number(arenaWins[ownChar.id]) || 0}</p>}
              </div>

              {arenaUnavailable && (
                <div className="rounded-xl border border-amber-400/60 bg-amber-950/80 px-3 py-2 text-center text-xs font-semibold text-amber-200">
                  A Arena ainda não foi liberada no banco desta sala (regras do Firebase). O resto do jogo segue normal.
                </div>
              )}
              {(status === 'local' || !authUid) && (
                <div className="rounded-xl border border-slate-600 bg-slate-900/85 px-3 py-3 text-center text-sm text-slate-200">
                  A Arena precisa de conexão e de outro jogador online. Entre na sala online para desafiar.
                </div>
              )}
              {authUid && status !== 'local' && !ownChar && (
                <div className="rounded-xl border border-slate-600 bg-slate-900/85 px-3 py-3 text-center">
                  <p className="mb-2 text-sm text-slate-200">Você precisa da sua ficha de jogador para lutar na Arena (NPC não entra).</p>
                  <button type="button" onClick={() => openNew(false)} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950">+ Criar meu Cavaleiro</button>
                </div>
              )}

              {myLiveArenaMatch && myLiveArenaMatch.status === 'pending' && (
                <div className="arena-card px-4 py-3 text-center">
                  {myLiveArenaMatch.toUid === authUid ? (
                    <>
                      <div className="text-sm font-extrabold text-amber-200">⚔️ {myLiveArenaMatch.fromName} desafiou você!</div>
                      <p className="mt-1 text-xs text-slate-300">Melhor de 3 trocas · aceite em até 60s</p>
                      <div className="mt-3 flex gap-2">
                        <button type="button" onClick={() => respondArenaChallenge(myLiveArenaMatch, true)}
                          className="arena-fight-btn flex-1 rounded-xl px-4 py-3 text-sm font-extrabold text-white">⚔️ Aceitar luta</button>
                        <button type="button" onClick={() => respondArenaChallenge(myLiveArenaMatch, false)}
                          className="btn-arcano flex-1 rounded-xl px-4 py-3 text-sm font-bold">Recusar</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-extrabold text-amber-200">⏳ Desafio enviado para {myLiveArenaMatch.toName}</div>
                      <p className="mt-1 text-xs text-slate-300">Aguardando ele aceitar (expira em 60s)...</p>
                      <button type="button" onClick={() => cancelArenaMatch(myLiveArenaMatch)}
                        className="btn-arcano mt-3 rounded-xl px-4 py-2 text-xs font-bold">Cancelar desafio</button>
                    </>
                  )}
                </div>
              )}

              {myLiveArenaMatch && myLiveArenaMatch.status === 'active' && (() => {
                const m = myLiveArenaMatch;
                const iAmFrom = m.fromUid === authUid;
                const myReady = iAmFrom ? m.readyFrom : m.readyTo;
                const oppReady = iAmFrom ? m.readyTo : m.readyFrom;
                const fromChar = chars.find((c) => c.id === m.fromCharId);
                const toChar = chars.find((c) => c.id === m.toCharId);
                const plan = arenaAttackPlan(iAmFrom ? fromChar : toChar, m.round);
                return (
                  <div className="arena-card px-3 py-3">
                    <div className="text-center text-sm font-extrabold text-amber-200">
                      Troca {m.round} · {plan.label}
                    </div>
                    <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
                      {renderArenaFighter(fromChar, m.fromName, m.scoreFrom, m.readyFrom)}
                      <div className="flex items-center justify-center">
                        <span className="arena-vs">VS</span>
                      </div>
                      {renderArenaFighter(toChar, m.toName, m.scoreTo, m.readyTo)}
                    </div>
                    <div className="mt-2 text-center text-xs font-bold text-slate-200">
                      {myReady && !oppReady ? '✅ Você apertou LUTAR — aguardando o outro...'
                        : oppReady && !myReady ? '⚔️ O outro já apertou LUTAR — sua vez!'
                        : 'Os dois apertam o botão e a troca decide.'}
                    </div>
                    <button type="button" disabled={myReady} onClick={() => pressArenaFight(m)}
                      className="arena-fight-btn mt-3 w-full rounded-2xl px-4 py-4 text-xl font-black tracking-wide text-white disabled:opacity-50">
                      {myReady ? '⏳ AGUARDANDO...' : '⚔️ LUTAR'}
                    </button>
                    {renderArenaExchanges(m)}
                    <div className="mt-2 text-center">
                      <button type="button" onClick={() => cancelArenaMatch(m, true)}
                        className="text-[11px] font-bold text-red-300 underline">Desistir da luta</button>
                    </div>
                  </div>
                );
              })()}

              {!myLiveArenaMatch && myDoneArenaMatch && (() => {
                const m = myDoneArenaMatch;
                const oppUid = m.fromUid === authUid ? m.toUid : m.fromUid;
                const oppPlayer = arenaOnlinePlayers.find((pl) => pl.uid === oppUid);
                const fromChar = chars.find((c) => c.id === m.fromCharId);
                const toChar = chars.find((c) => c.id === m.toCharId);
                return (
                  <div className="arena-card px-3 py-3">
                    <div className="text-center text-base font-extrabold text-amber-200">
                      {m.winnerUid ? `🏆 ${m.winnerName} venceu por ${m.scoreFrom} × ${m.scoreTo}!` : `🤝 Empate ${m.scoreFrom} × ${m.scoreTo}`}
                    </div>
                    <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
                      {renderArenaFighter(fromChar, m.fromName, m.scoreFrom, false)}
                      <div className="flex items-center justify-center"><span className="arena-vs">VS</span></div>
                      {renderArenaFighter(toChar, m.toName, m.scoreTo, false)}
                    </div>
                    {renderArenaExchanges(m)}
                    <p className="mt-2 text-center text-[11px] text-slate-300">Resultado anunciado no chat da sala.</p>
                    <div className="mt-3 flex gap-2">
                      <button type="button" disabled={!oppPlayer} onClick={() => challengeArenaPlayer(oppPlayer)}
                        className="arena-fight-btn flex-1 rounded-xl px-4 py-3 text-sm font-extrabold text-white disabled:opacity-40">
                        🔁 Revanche{oppPlayer ? '' : ' (ele saiu)'}
                      </button>
                      <button type="button" onClick={() => setArenaDismissedId(m.id)}
                        className="btn-arcano flex-1 rounded-xl px-4 py-3 text-sm font-bold">Fechar resultado</button>
                    </div>
                  </div>
                );
              })()}

              {ownChar && authUid && status !== 'local' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-200">Cavaleiros online na Arena agora</div>
                  {arenaOnlinePlayers.filter((pl) => pl.uid !== authUid).map((pl) => {
                    const busy = arenaBusyUid(arenaMatches, pl.uid) || arenaBusyUid(arenaMatches, authUid);
                    const plChar = chars.find((c) => c.id === pl.charId);
                    return (
                      <div key={pl.uid} className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/75 px-3 py-2">
                        <Face avatar={pl.avatar} size={34} ring={pl.color} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-white">{pl.name}</span>
                          <span className="block text-[11px] text-slate-300">
                            {pl.armorName === NO_ARMOR ? 'Sem armadura' : `Armadura de ${pl.armorName}`}
                            {plChar ? ` • ${tierForPoints(totalStats(plChar.attrs))}` : ''}
                            {' • '}🏆 {Number(arenaWins[pl.charId]) || 0}
                          </span>
                          <span className="block text-[11px] font-semibold text-emerald-300">● online na Arena{busy ? ' · ocupado' : ''}</span>
                        </span>
                        <button type="button" disabled={busy} onClick={() => challengeArenaPlayer(pl)}
                          className="arena-fight-btn shrink-0 rounded-xl px-3 py-2.5 text-xs font-extrabold text-white disabled:opacity-40">
                          Desafiar
                        </button>
                      </div>
                    );
                  })}
                  {!arenaOnlinePlayers.some((pl) => pl.uid !== authUid) && (
                    <div className="rounded-xl border border-slate-700 bg-slate-950/75 px-3 py-3 text-center text-xs text-slate-300">
                      Ninguém mais na Arena agora. Chame outro jogador para abrir a aba ⚔️ Arena — precisa de dois online.
                    </div>
                  )}
                </div>
              )}

              {arenaMatches.some((m) => m.status === 'active' && m.fromUid !== authUid && m.toUid !== authUid) && (
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-200">Lutas acontecendo</div>
                  {arenaMatches.filter((m) => m.status === 'active' && m.fromUid !== authUid && m.toUid !== authUid).map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-700 bg-slate-950/75 px-3 py-2 text-center text-xs font-bold text-slate-200">
                      ⚔️ {m.fromName} {m.scoreFrom} × {m.scoreTo} {m.toName} · troca {m.round}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </main>
        ) : view === 'chat' ? (
          <>
            <main className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3"
              onPointerDown={(e) => { chatTapRef.current = { x: e.clientX, y: e.clientY }; }}
              onClick={onChatBackgroundTap}>
              {welcome && (
                <div className="welcome-card px-4 py-3">
                  <div className="flex items-start gap-3">
                    <Face avatar={welcome.guideAvatar} size={52} ring="#f59e0b" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold text-amber-200">{welcome.title}</div>
                      <div className="mt-0.5 text-sm italic text-amber-100">{welcome.guideIntro}</div>
                      <div className="mt-1 text-sm text-amber-50">{welcome.body}</div>
                      {welcome.installTip && <div className="mt-1 text-xs font-semibold text-sky-200">{welcome.installTip}</div>}
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {welcome.hasSheet ? (
                          <button type="button" onClick={() => { setActiveId(welcome.char.id); setView('ficha'); setWelcomeVisible(false); }}
                            className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">Ver minha ficha</button>
                        ) : (
                          <button type="button" onClick={() => openNew(false)}
                            className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">✦ Criar minha ficha</button>
                        )}
                        <button type="button" onClick={() => setSystemHelpVisible(true)}
                          className="btn-arcano rounded-lg px-3 py-1.5 text-xs font-bold">❓ Dúvidas do sistema</button>
                        <button type="button" onClick={() => setWelcomeVisible(false)}
                          className="btn-arcano rounded-lg px-3 py-1.5 text-xs font-bold">Entendi</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {hasOlder && (
                <div className="text-center">
                  <button type="button" onClick={() => setMsgLimit((n) => n + MSG_PAGE_SIZE)} className="btn-arcano rounded-full px-3 py-1 text-[11px] font-bold">Ver mensagens anteriores</button>
                </div>
              )}
              {!msgs.length && (
                <div className="flex justify-center">
                  <div className="narrate-card max-w-[92%] px-4 py-2.5 text-center text-sm italic text-amber-50">
                    📜 As portas do Santuário se abrem. Crie sua ficha, vista sua armadura e aguarde a narração.
                  </div>
                </div>
              )}
              {msgs.map(renderMsg)}
              <div ref={endRef} />
            </main>
            {active ? (
              <footer className="shrink-0 space-y-2.5 border-t border-slate-700/80 bg-[#0a1430]/95 p-3 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Face avatar={active.avatar} size={46} ring={active.color} status={charStatus(active.hp, active.hpMax).id} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-amber-200">{active.name}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tierBadge(activeTier)}`}>{activeTier}</span>
                        <StatusBadge char={active} always />
                      </div>
                      <div className="mt-1 space-y-1 text-xs">
                        {[
                          ['hp', `PV ${active.hp}/${active.hpMax}`, 'text-emerald-300'],
                          ['cosmo', `✦ ${active.cosmo}/${active.cosmoMax}`, 'text-sky-300'],
                          ['armorHp', `🛡️ ${active.armorHp}/${active.armorMax}`, 'text-amber-300'],
                        ].map(([field, label, cls]) => (
                          <div key={field} className="flex items-center gap-1.5">
                            <span className={`w-20 font-bold ${cls}`}>{label}</span>
                            <button type="button" disabled={!canControl(active)} onClick={() => adjustStat(field, -1)} className="h-5 w-6 rounded border border-slate-600 bg-slate-800 font-bold leading-none disabled:opacity-40" aria-label={`Diminuir ${field}`}>-</button>
                            <button type="button" disabled={!canControl(active)} onClick={() => adjustStat(field, 1)} className="h-5 w-6 rounded border border-slate-600 bg-slate-800 font-bold leading-none disabled:opacity-40" aria-label={`Aumentar ${field}`}>+</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {active.armorName === NO_ARMOR
                      ? <ArmorEmblem armor={activeArmor} size={62} broken={active.armorHp <= 0} />
                      : (
                        <button type="button" onClick={() => openArmorZoom(active)} className="armor-zoom-btn"
                          title={`Ampliar a armadura de ${active.armorName}`}
                          aria-label={`Ampliar a armadura de ${active.armorName}`}>
                          <ArmorEmblem armor={activeArmor} size={62} broken={active.armorHp <= 0} />
                        </button>
                      )}
                    <button type="button" onClick={() => setView('ficha')} className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-100">Ficha</button>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  <button type="button" disabled={!canControl(active)} onClick={() => setShowSpecials(true)} className="btn-arcano-gold rounded-full py-1.5 text-[10px] font-extrabold disabled:opacity-40"><Sparkles className="inline h-3.5 w-3.5" /> ESPECIAL</button>
                  <button type="button" disabled={!canControl(active)} onClick={() => performRoll('attack')} className="btn-arcano rounded-full py-1.5 text-[10px] font-bold disabled:opacity-40">⚔️ Golpe</button>
                  <button type="button" disabled={!canControl(active) || active.armorHp <= 0} title={active.armorName === NO_ARMOR ? 'Sem armadura: só Esquiva' : active.armorHp <= 0 ? 'Armadura quebrada: só Esquiva' : ''} onClick={() => performRoll('defense')} className="btn-arcano rounded-full py-1.5 text-[10px] font-bold disabled:opacity-40"><Shield className="inline h-3.5 w-3.5" /> Defesa</button>
                  <button type="button" disabled={!canControl(active)} onClick={() => performRoll('dodge')} className="btn-arcano rounded-full py-1.5 text-[10px] font-bold disabled:opacity-40">💨 Esquiva</button>
                  <button type="button" disabled={!canControl(active)} onClick={() => setShowTests(true)} className="btn-arcano rounded-full py-1.5 text-[10px] font-bold disabled:opacity-40">🎲 Testes</button>
                </div>
                <form onSubmit={sendChat} className="flex items-center gap-2">
                  <button type="button" disabled={!canControl(active)} onClick={rollPlainD6} className="btn-arcano flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg disabled:opacity-40" title="Rolar 1d6"><Dices className="h-5 w-5" /></button>
                  <input value={text} maxLength={LIMITS.message} disabled={!(gm && narrateMode) && !canControl(active)}
                    onChange={(e) => { setText(e.target.value); try { localStorage.setItem(`santuario_vtt_draft_${roomCode}`, e.target.value); } catch { /* ignora */ } }}
                    placeholder={gm && narrateMode ? 'Narrar como Mestre (sem ficha)...' : `Falar como ${active.name}...`}
                    className={`input-arcano min-w-0 flex-1 rounded-full px-3 py-2.5 text-sm text-white outline-none disabled:opacity-50 ${gm && narrateMode ? 'border-purple-400/70' : ''}`} />
                  <button type="submit" disabled={!(gm && narrateMode) && !canControl(active)} className="btn-send-arcano flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-extrabold disabled:opacity-40" aria-label="Enviar"><Send className="h-4 w-4" /></button>
                </form>
              </footer>
            ) : (
              <footer className="shrink-0 border-t border-slate-700/80 bg-[#0a1430]/95 p-3 text-center">
                <button type="button" onClick={() => openNew(false)} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950">+ Criar meu Cavaleiro para entrar na mesa</button>
              </footer>
            )}
          </>
        ) : (
          <main className="min-h-0 flex-1 overflow-y-auto p-3">
            {active ? (
              <div className="space-y-3">
                <div className="narrate-card p-4" style={{ borderRadius: 20 }}>
                  <div className="flex items-center gap-3">
                    <Face avatar={active.avatar} size={64} ring={active.color} status={charStatus(active.hp, active.hpMax).id} />
                    <div className="min-w-0">
                      <div className="truncate text-lg font-extrabold text-amber-100">{active.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-200">
                        <span className={`rounded border px-1.5 py-0.5 font-bold ${tierBadge(activeTier)}`}>{activeTier}</span>
                        <span>{totalStats(active.attrs)}/{MAX_POINTS} pts</span>
                        <StatusBadge char={active} always />
                      </div>
                    </div>
                    <div className="ml-auto">
                      {active.armorName === NO_ARMOR
                        ? <ArmorEmblem armor={activeArmor} size={72} broken={active.armorHp <= 0} />
                        : (
                          <button type="button" onClick={() => openArmorZoom(active)} className="armor-zoom-btn"
                            title={`Ampliar a armadura de ${active.armorName}`}
                            aria-label={`Ampliar a armadura de ${active.armorName}`}>
                            <ArmorEmblem armor={activeArmor} size={72} broken={active.armorHp <= 0} />
                          </button>
                        )}
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-slate-200">
                    {active.armorName === NO_ARMOR ? <><strong className="text-amber-200">Sem armadura</strong> — {activeArmor?.myth}</> : <>Armadura de <strong className="text-amber-200">{active.armorName}</strong> — {activeArmor?.myth}</>}
                  </div>
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] font-bold text-slate-200">
                      <span><Heart className="inline h-3.5 w-3.5 text-emerald-300" /> PV {active.hp}/{active.hpMax}</span>
                      <span className="text-sky-300">✦ Cosmo {active.cosmo}/{active.cosmoMax}</span>
                      <span className="text-amber-300">🛡️ Armadura {active.armorHp}/{active.armorMax}</span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-900">
                      <div className="h-full rounded-full transition-all" style={{ width: `${clamp((active.hp / active.hpMax) * 100, 0, 100)}%`, background: charStatus(active.hp, active.hpMax).color }} />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {ATTR_KEYS.map((k) => (
                    <div key={k} className="rounded-xl border border-slate-700 bg-slate-900/85 p-2 text-center" title={ATTR_LABELS[k]}>
                      <div className="text-[11px] font-bold text-amber-300">{k}</div>
                      <div className="text-lg font-extrabold text-white">{active.attrs[k]}</div>
                      <div className="text-[9px] text-slate-400">{ATTR_LABELS[k]}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-200">✦ {active.armorName === NO_ARMOR ? 'Técnicas de Cosmo' : 'Técnicas da Armadura'}</div>
                  {active.specials.map((move, i) => (
                    <button key={move + i} type="button" disabled={!canControl(active) || active.cosmo < i + 1}
                      onClick={() => castTechnique(i)}
                      className="btn-arcano flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-bold disabled:opacity-40">
                      <span>{move} <span className="text-[10px] font-semibold text-amber-200/80">1d6 + C + {i + 2}</span></span>
                      <span className="rounded-lg border border-sky-400/50 bg-sky-500/20 px-2 py-1 text-xs font-extrabold text-sky-200">{i + 1} ✦</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  {canManage(active) && (
                    <button type="button" onClick={() => openEdit(active)} className="flex-1 rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950">Editar ficha</button>
                  )}
                  {canManage(active) && (
                    <button type="button" onClick={() => setDeleteId(active.id)} className="rounded-xl border border-red-500/60 bg-red-950/70 px-3 py-2.5 text-sm font-bold text-red-200"><Trash2 className="inline h-4 w-4" /> Apagar</button>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-200">Cavaleiros da mesa</div>
                  {visibleChars.map((c) => (
                    <div key={c.id} className="flex items-stretch gap-1.5">
                      <button type="button" onClick={() => selectChar(c)} disabled={!canOpenPanel(c)}
                        className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-left ${c.id === active.id ? 'border-amber-400 bg-slate-900/95' : 'border-slate-700 bg-slate-950/75'} ${c.hidden ? 'opacity-70' : ''}`}>
                        <Face avatar={c.avatar} size={34} ring={c.color} status={charStatus(c.hp, c.hpMax).id} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-white">{c.name}{c.isNpc ? ' (NPC)' : ''}{c.hidden ? ' 🙈 oculto' : ''}</span>
                          <span className="block text-[11px] text-slate-300">{c.armorName} • {tierForPoints(totalStats(c.attrs))} • PV {c.hp}/{c.hpMax}{canOpenPanel(c) ? ` • ✦ ${c.cosmo}/${c.cosmoMax}` : ''}</span>
                        </span>
                        <StatusBadge char={c} />
                      </button>
                      {gm && c.isNpc && (
                        <button type="button" onClick={() => toggleHidden(c)} title={c.hidden ? 'Revelar NPC para a mesa' : 'Ocultar NPC dos jogadores'}
                          className="shrink-0 rounded-xl border border-slate-600 bg-slate-800 px-2.5 text-sm font-bold text-slate-100">
                          {c.hidden ? '👁️ Revelar' : '🙈 Ocultar'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-10 text-center">
                <p className="mb-3 text-sm text-slate-200">Você ainda não tem ficha nesta sala. O painel dos outros é só do dono e do GM.</p>
                <button type="button" onClick={() => openNew(false)} className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-slate-950">+ Criar meu Cavaleiro</button>
              </div>
            )}
          </main>
        )}
      </div>

      {scenePicker && gm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Escolher cenário">
          <div className="max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#0a1430] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-amber-300">📍 Cenários</h3>
              <button type="button" onClick={() => setScenePicker(false)} className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-slate-300" aria-label="Fechar"><X className="mx-auto h-4 w-4" /></button>
            </div>
            <div className="flex gap-1.5" role="tablist" aria-label="Regiões">
              {SCENE_REGIONS.map((r) => (
                <button key={r.id} type="button" role="tab" aria-selected={sceneRegion === r.id} onClick={() => setSceneRegion(r.id)}
                  className={`flex-1 rounded-lg px-1 py-1.5 text-[11px] font-extrabold ${sceneRegion === r.id ? 'bg-amber-400 text-slate-950' : 'btn-arcano'}`}>
                  {r.icon} {r.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SCENES.filter((sc) => sc.region === sceneRegion).map((sc) => (
                <button key={sc.id} type="button" onClick={() => changeScene(sc.id)}
                  className={`overflow-hidden rounded-xl border text-left ${sc.id === sceneId ? 'border-amber-300 ring-2 ring-amber-400/70' : 'border-slate-700'}`}
                  aria-label={`Cenário ${sc.label}`}>
                  <span className="block aspect-[3/4] w-full bg-slate-900" style={SCENE_IMAGES[sc.id] ? { backgroundImage: `url("${SCENE_IMAGES[sc.id]}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />
                  <span className="block bg-slate-950/85 px-1.5 py-1 text-[10px] font-bold leading-tight text-slate-100">{sc.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400">Ao trocar, o chat posta a mensagem 📍Local por tempo suficiente para ler a descrição; depois ela some.</p>
          </div>
        </div>
      )}

      {showSpecials && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Escolher técnica">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-amber-500/40 bg-[#0a1430] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-amber-300">✦ Escolher Técnica</h3>
                <p className="text-[11px] text-slate-400">Cosmo de {active.name}: <strong className="text-sky-300">{active.cosmo}/{active.cosmoMax} ✦</strong></p>
              </div>
              <button type="button" onClick={() => setShowSpecials(false)} className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-slate-300" aria-label="Fechar"><X className="mx-auto h-4 w-4" /></button>
            </div>
            {active.specials.map((move, i) => (
              <button key={move + i} type="button" disabled={active.cosmo < i + 1} onClick={() => castTechnique(i)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-slate-900 p-3 text-left text-white disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950/60 disabled:text-slate-500">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{move}</span>
                  <span className="block text-[10px] text-amber-200/80">1d6 + C + {i + 2}</span>
                </span>
                <span className="shrink-0 rounded-lg border border-sky-400/50 bg-sky-500/20 px-2 py-1 text-xs font-extrabold text-sky-200">{i + 1} ✦</span>
              </button>
            ))}
            <button type="button" onClick={() => setShowSpecials(false)} className="w-full rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-300">Cancelar</button>
          </div>
        </div>
      )}

      {showTests && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Testes">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-amber-500/40 bg-[#0a1430] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-amber-300">🎲 Testes</h3>
                <p className="text-[10px] text-slate-400">Dificuldade é da narrativa — o narrador compara o total.</p>
              </div>
              <button type="button" onClick={() => setShowTests(false)} className="h-7 w-7 shrink-0 rounded-lg bg-slate-800 font-bold text-slate-300" aria-label="Fechar"><X className="mx-auto h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {TESTS.map((t) => (
                <button key={t.id} type="button" onClick={() => performTest(t.id)}
                  className="rounded-xl border border-amber-400/50 bg-slate-900 p-3 text-left text-white">
                  <span className="block text-sm font-bold">{t.icon} {t.name}</span>
                  <span className="mt-0.5 block text-[9px] leading-tight text-slate-400">{t.desc}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setShowTests(false)} className="w-full rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-300">Cancelar</button>
          </div>
        </div>
      )}

      {systemHelpVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Dúvidas do sistema"
          onClick={() => setSystemHelpVisible(false)}>
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-amber-500/40 bg-[#0a1430] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <Face avatar={SYSTEM_FACE_ID} size={58} ring="#f59e0b" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-extrabold text-amber-200">❓ Dúvidas do sistema</h3>
                  <button type="button" onClick={() => setSystemHelpVisible(false)} className="h-7 w-7 shrink-0 rounded-lg bg-slate-800 font-bold text-slate-300" aria-label="Fechar"><X className="mx-auto h-4 w-4" /></button>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">Sou a sua guia. Aqui vai o resumo rápido para jogar sem travar a mesa.</p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {SYSTEM_HELP.map((item) => (
                <section key={item.title} className="rounded-xl border border-amber-400/25 bg-slate-900/70 px-3 py-2.5">
                  <h4 className="text-sm font-extrabold text-amber-200">{item.title}</h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-200">{item.body}</p>
                </section>
              ))}
            </div>
            <button type="button" onClick={() => setSystemHelpVisible(false)}
              className="mt-3 w-full rounded-xl bg-amber-400 px-4 py-2 text-sm font-extrabold text-slate-950">Entendi</button>
          </div>
        </div>
      )}

      {gmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Acesso do Mestre">
          <form onSubmit={submitGm} className="w-full max-w-xs space-y-3 rounded-2xl border border-amber-500/40 bg-[#0a1430] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-amber-300">👑 Acesso do Mestre (GM)</h3>
              <button type="button" onClick={() => setGmModal(false)} className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-slate-300" aria-label="Fechar"><X className="mx-auto h-4 w-4" /></button>
            </div>
            <p className="text-xs text-slate-400">{gmPinHash ? 'Digite o PIN do GM desta sala.' : 'Esta sala ainda não tem PIN: defina o PIN do GM (mín. 4 dígitos) e guarde bem.'}</p>
            <input type="password" inputMode="numeric" autoFocus value={gmInput}
              onChange={(e) => { setGmInput(e.target.value); setGmError(''); }} placeholder="PIN"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400" />
            {gmError && <div className="text-xs font-semibold text-red-400">{gmError}</div>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setGmModal(false)} className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200">Cancelar</button>
              <button type="submit" className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950">Entrar</button>
            </div>
          </form>
        </div>
      )}

      {roomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Trocar de sala">
          <div className="w-full max-w-xs space-y-3 rounded-2xl border border-amber-500/40 bg-[#0a1430] p-4 shadow-2xl">
            <h3 className="text-sm font-extrabold text-amber-300">🏛️ Sala da mesa</h3>
            <input value={roomInput} onChange={(e) => setRoomInput(e.target.value.toUpperCase())} maxLength={32}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400" aria-label="Código da sala" />
            <button type="button" onClick={() => setRoomInput(generateRoomCode())} className="btn-arcano w-full rounded-xl py-2 text-xs font-bold">🎲 Gerar código forte</button>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRoomModal(false)} className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200">Cancelar</button>
              <button type="button" onClick={() => switchRoom(roomInput)} className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950">Entrar na sala</button>
            </div>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Apagar ficha">
          <div className="w-full max-w-xs space-y-3 rounded-2xl border border-red-500/50 bg-[#0a1430] p-4 shadow-2xl">
            <h3 className="text-sm font-extrabold text-red-300">Apagar ficha?</h3>
            <p className="text-xs text-slate-300">A ficha de {chars.find((c) => c.id === deleteId)?.name} some da mesa para todo mundo.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteId(null)} className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200">Cancelar</button>
              <button type="button" onClick={() => deleteChar(chars.find((c) => c.id === deleteId))} className="rounded-xl bg-red-500 px-4 py-2 text-xs font-extrabold text-white">Apagar</button>
            </div>
          </div>
        </div>
      )}

      {modal && form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Ficha do Cavaleiro">
          <form onSubmit={saveChar} className="max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-slate-700 bg-[#0a1430] p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-amber-300">{editId ? 'Ficha do Cavaleiro' : form.isNpc ? 'Novo NPC' : 'Nova Ficha'}</h2>
              <div className="flex items-center gap-2">
                <button type="button" disabled={!gm && form.randomUsed} onClick={randomizeForm}
                  className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-200 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500">
                  {!gm && form.randomUsed ? '🎲 Usado' : '🎲 Aleatório'}
                </button>
                <button type="button" onClick={() => setModal(false)} className="h-7 w-7 rounded-lg bg-slate-800 font-bold text-slate-300" aria-label="Fechar"><X className="mx-auto h-4 w-4" /></button>
              </div>
            </div>
            <div className="flex gap-2">
              <input value={form.name} maxLength={LIMITS.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nome do personagem" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400" />
              <button type="button" onClick={randomizeName} title="Sortear nome dos animes" aria-label="Sortear nome dos animes"
                className="shrink-0 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-2.5 text-xs font-bold text-amber-200 active:bg-amber-500/35">
                🎲 Nomes
              </button>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">{form.isNpc ? (form.gender === 'amazona' ? 'Rosto da NPC Amazona' : 'Rosto do NPC Cavaleiro') : form.gender === 'amazona' ? 'Rosto da Amazona' : 'Rosto do Cavaleiro'}</span>
                <span className="flex gap-1">
                  {[['cavaleiro', '♂ Cavaleiro'], ['amazona', '♀ Amazona']].map(([g, label]) => (
                    <button key={g} type="button" onClick={() => { const list = faceList(g, form.isNpc); const free = freeFaces(g, editId, form.isNpc); setForm({ ...form, gender: g, avatar: list.includes(form.avatar) && !takenFaces(editId).has(form.avatar) ? form.avatar : (free[0] || list[0]) }); }}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${form.gender === g ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-400'}`}>{label}</button>
                  ))}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-slate-700 bg-slate-900 p-2">
                {faceList(form.gender, form.isNpc).filter((face) => face === form.avatar || !takenFaces(editId).has(face)).map((face) => (
                  <button key={face} type="button" onClick={() => setForm({ ...form, avatar: face })} aria-label={`Rosto ${face}`}
                    className={`flex items-center justify-center rounded-2xl border-2 p-0.5 ${form.avatar === face ? 'border-amber-400 bg-amber-500/20' : 'border-transparent bg-slate-800/80'}`}>
                    <Face avatar={face} size={44} />
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-300">Total: <strong className="text-amber-300">{formPts}/{formCap} pts</strong></span>
              <span className={`rounded border px-2 py-0.5 text-[11px] font-bold ${tierBadge(tierForPoints(formPts))}`}>{tierForPoints(formPts)}</span>
              {!editId && !gm && !form.isNpc && <span className="text-slate-400">Ficha nova começa de Bronze; evolua os pontos para Prata/Ouro.</span>}
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-slate-400">Armadura / Reino</div>
              <div className="mb-1.5 grid grid-cols-4 gap-1" role="tablist" aria-label="Reino da armadura">
                {ARMOR_REINOS.map((r) => {
                  const qtd = formAllowed.filter((a) => a.reino === r.id).length;
                  const ativa = armorReinoTab === r.id;
                  return (
                    <button key={r.id} type="button" role="tab" aria-selected={ativa} disabled={!qtd}
                      onClick={() => setArmorReinoTab(r.id)}
                      className={`rounded-lg border px-1 py-1.5 text-[11px] font-bold leading-tight disabled:cursor-not-allowed disabled:opacity-35 ${ativa ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-400'}`}>
                      <span className="block">{r.icon} {r.label}</span>
                      <span className="block text-[9px] font-semibold opacity-80">{qtd} armadura{qtd === 1 ? '' : 's'}</span>
                    </button>
                  );
                })}
              </div>
              <select value={form.armorName} aria-label={`Armadura de ${reinoLabel(armorReinoTab)}`}
                onChange={(e) => { const a = ARMOR_BY_NAME[e.target.value]; setArmorReinoTab(armorReino(a.name)); setForm({ ...form, armorName: a.name, color: a.color, specials: [...a.specials], specialDiceSkins: normalizeSpecialDiceSkins(form.specialDiceSkins, a.specials.length) }); }}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none">
                {armorReino(form.armorName) !== armorReinoTab && ARMOR_BY_NAME[form.armorName] && (
                  <optgroup label={`Atual · ${reinoLabel(armorReino(form.armorName))}`}>
                    <option value={form.armorName}>{ARMOR_BY_NAME[form.armorName].icon} {form.armorName}</option>
                  </optgroup>
                )}
                {ARMOR_GROUPS.map((g) => {
                  const items = formAllowed.filter((a) => a.reino === armorReinoTab && a.tier === g.tier && Boolean(a.specialOnly) === Boolean(g.specialOnly));
                  if (!items.length) return null;
                  return (
                    <optgroup key={g.label} label={`${reinoLabel(armorReinoTab)} · ${g.label}`}>
                      {items.map((a) => <option key={a.name} value={a.name}>{a.icon} {a.name}{a.noArmor ? ' (PA 0, só Esquiva)' : ` (${a.minPts}+ pts)`}</option>)}
                    </optgroup>
                  );
                })}
              </select>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-900/90 p-3">
              <ArmorEmblem armor={ARMOR_BY_NAME[form.armorName]} size={56} />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{form.armorName === NO_ARMOR ? 'Sem urna' : 'Urna da Armadura'}</div>
                <div className="truncate text-sm font-extrabold text-white">{form.armorName}</div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${tierBadge(ARMOR_BY_NAME[form.armorName]?.tier)}`}>{ARMOR_BY_NAME[form.armorName]?.tier}</span>
                  <span className="shrink-0 rounded border border-slate-600 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">{ARMOR_REINOS.find((r) => r.id === armorReino(form.armorName))?.icon} {reinoLabel(armorReino(form.armorName))}</span>
                  <span className="truncate text-[11px] text-slate-400">{ARMOR_BY_NAME[form.armorName]?.myth}</span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {ATTR_KEYS.map((k) => (
                <div key={k} className="flex flex-col items-center rounded-xl border border-slate-700 bg-slate-900 p-1.5" title={ATTR_LABELS[k]}>
                  <span className="text-[11px] font-bold text-amber-300">{k}</span>
                  <button type="button" aria-label={`Aumentar ${k}`}
                    onClick={() => { if (formPts < formCap || gm) setForm({ ...form, attrs: { ...form.attrs, [k]: clamp(form.attrs[k] + 1, 0, LIMITS.attr) } }); }}
                    className="mt-1 w-full rounded bg-slate-800 py-0.5 text-xs font-bold">+</button>
                  <span className="my-1 text-sm font-extrabold">{form.attrs[k]}</span>
                  <button type="button" aria-label={`Diminuir ${k}`}
                    onClick={() => setForm({ ...form, attrs: { ...form.attrs, [k]: clamp(form.attrs[k] - 1, gm ? 0 : 1, LIMITS.attr) } })}
                    className="w-full rounded bg-slate-800 py-0.5 text-xs font-bold">-</button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-emerald-800 bg-slate-900 px-2.5 py-2 text-center"><span className="text-slate-400">PV (V×5) </span><b className="text-emerald-300">{pvMax(form.attrs)}</b></div>
              <div className="rounded-lg border border-amber-800 bg-slate-900 px-2.5 py-2 text-center"><span className="text-slate-400">{form.armorName === NO_ARMOR ? 'PA (sem armadura) ' : 'PA (R×3) '}</span><b className="text-amber-300">{paMax(form.attrs, form.armorName)}</b></div>
              {[['cosmoMax', 'Cosmo Máx']].map(([field, label]) => (
                <label key={field} className="space-y-1">
                  <span className="text-slate-400">{label}</span>
                  <input type="number" min="1" max="999" value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: clamp(Math.trunc(Number(e.target.value) || 1), 1, 999) })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-white" />
                </label>
              ))}
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Técnicas e dado de cada uma <span className="font-normal">(padrão: 🌌 Cósmico)</span></div>
              {form.specials.map((_, i) => {
                const selected = normalizeDiceSkin(form.specialDiceSkins?.[i]);
                const selectedSkin = DICE_SKINS.find((skin) => skin.id === selected);
                return (
                  <div key={i} className="space-y-1.5 rounded-xl border border-slate-700 bg-slate-900 p-2">
                    <input value={form.specials[i] || ''} maxLength={60} aria-label={`Nome da técnica ${i + 1}`}
                      onChange={(e) => { const specials = [...form.specials]; specials[i] = e.target.value; setForm({ ...form, specials }); }}
                      placeholder={`Golpe Especial ${i + 1}`}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                    <div className="flex items-center justify-between gap-2 px-0.5 text-[10px] font-bold text-slate-300">
                      <span>🎲 Dado desta técnica</span><span>{selectedSkin?.icon} {selectedSkin?.label}</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {DICE_SKINS.map((skin) => (
                        <button key={skin.id} type="button" title={skin.label} aria-label={`Técnica ${i + 1}: dado ${skin.label}`} aria-pressed={selected === skin.id}
                          onClick={() => { const specialDiceSkins = normalizeSpecialDiceSkins(form.specialDiceSkins, form.specials.length); specialDiceSkins[i] = skin.id; setForm({ ...form, specialDiceSkins }); }}
                          className={`flex items-center justify-center rounded-lg border-2 p-0.5 ${selected === skin.id ? 'border-amber-400 bg-amber-500/20' : 'border-transparent bg-slate-800/80'}`}>
                          <DiceSkin skin={skin.id} points="7" size={27} />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {form.isNpc && (
              <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-200">
                <input type="checkbox" checked={Boolean(form.hidden)} disabled={!gm}
                  onChange={(e) => setForm({ ...form, hidden: e.target.checked })} className="h-4 w-4 accent-amber-400" />
                🙈 Oculto até o GM revelar
                <span className="font-semibold text-slate-400">{gm ? 'jogadores não veem chip nem ficha' : 'nasce oculto; o GM revela pra você assumir'}</span>
              </label>
            )}
            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-400">Cor do balão</div>
              <div className="flex gap-1.5">
                {COLORS.map((c) => (
                  <button key={c} type="button" aria-label={`Cor ${c}`} onClick={() => setForm({ ...form, color: c })}
                    className="h-7 w-7 rounded-full" style={{ background: c, boxShadow: form.color === c ? '0 0 0 2px #fde68a' : 'none' }} />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setModal(false)} className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200">Cancelar</button>
              <button type="submit" className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950">Salvar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
