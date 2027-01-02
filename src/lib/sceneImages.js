// Imagens em arquivos (src/assets/), importadas pelo Vite como /assets/<nome>-<hash>.webp:
// baixam só quando aparecem na tela e ficam no cache imutável. Nomes/chaves iguais aos de antes.
import img0 from '../assets/scenes/santuario.webp';
import img1 from '../assets/scenes/vulcao.webp';
import img2 from '../assets/scenes/asgard.webp';
import img3 from '../assets/scenes/poseidon.webp';
import img4 from '../assets/scenes/hades.webp';
import img5 from '../assets/scenes/doze-casas.webp';
import img6 from '../assets/scenes/rodorio.webp';
import img7 from '../assets/scenes/rozan.webp';
import img8 from '../assets/scenes/jamiel.webp';
import img9 from '../assets/scenes/salao-grande-mestre.webp';
import img10 from '../assets/scenes/estatua-atena.webp';
import img11 from '../assets/scenes/colina-estrelas.webp';
import img12 from '../assets/scenes/cabo-sunion.webp';
import img13 from '../assets/scenes/ponte-jamiel.webp';
import img14 from '../assets/scenes/cemiterio-armaduras.webp';
import img15 from '../assets/scenes/palacio-mu.webp';
import { ARENA_IMAGE } from './arenaImage.js';

// Artes dos cenários (webp base64, grade 3x2 gerada): Santuário, Vulcão,
// Asgard, Poseidon, Hades, Doze Casas, Vilarejo de Rodório, Rozan e Jamiel. Fundo do chat com véu escuro leve.
export const SCENE_IMAGES = {
  'santuario': img0,
  'vulcao': img1,
  'asgard': img2,
  'poseidon': img3,
  'hades': img4,
  'doze-casas': img5,
  'rodorio': img6,
  'rozan': img7,
  'jamiel': img8,
  'coliseu': ARENA_IMAGE,
  'salao-grande-mestre': img9,
  'estatua-atena': img10,
  'colina-estrelas': img11,
  'cabo-sunion': img12,
  'ponte-jamiel': img13,
  'cemiterio-armaduras': img14,
  'palacio-mu': img15,
};
