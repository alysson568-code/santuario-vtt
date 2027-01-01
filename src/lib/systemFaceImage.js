// Imagens em arquivos (src/assets/), importadas pelo Vite como /assets/<nome>-<hash>.webp:
// baixam só quando aparecem na tela e ficam no cache imutável. Nomes/chaves iguais aos de antes.
import img0 from '../assets/system-face.webp';

// Rosto exclusivo do Guia do Sistema (boas-vindas e dúvidas).
// Não entra em FACE_IDS nem nos seletores de jogador/NPC: não é selecionável.
export const SYSTEM_FACE_IMAGE = img0;
