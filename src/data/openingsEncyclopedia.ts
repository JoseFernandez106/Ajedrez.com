import type { Color } from 'chess.js';

export type EcoCategory = 'Abiertas' | 'Semiabiertas' | 'Cerradas' | 'Indias' | 'Flanco';

export interface OpeningTheoryStep {
  san: string;
  plan: string;
}

export interface OpeningEncyclopediaEntry {
  id: string;
  eco: string;
  category: EcoCategory;
  name: string;
  variation: string;
  recommendedSide: Color;
  stats: {
    whiteWin: number;
    draw: number;
    blackWin: number;
    gamesLabel: string;
  };
  summary: string;
  keyIdeas: string[];
  steps: OpeningTheoryStep[];
}

export const OPENINGS_ENCYCLOPEDIA: OpeningEncyclopediaEntry[] = [
  {
    id: 'italiana-giuoco',
    eco: 'C50',
    category: 'Abiertas',
    name: 'Apertura Italiana',
    variation: 'Giuoco Piano (Línea clásica c3-d3)',
    recommendedSide: 'w',
    stats: { whiteWin: 38, draw: 34, blackWin: 28, gamesLabel: '142,800 partidas magistrales' },
    summary:
      'Desarrollo armónico que apunta al punto vulnerable f7 mientras prepara la ruptura central d4.',
    keyIdeas: ['Presión temprana sobre f7', 'Centro flexible con c3 y d3', 'Maniobra Cb1-d2-f1-g3'],
    steps: [
      { san: 'e4', plan: 'Ocupa el centro con el peón de rey y abre diagonales para dama y alfil.' },
      { san: 'e5', plan: 'Las negras responden simétricamente disputando la casilla d4.' },
      { san: 'Nf3', plan: 'Desarrolla el caballo atacando e5 y controlando d4.' },
      { san: 'Nc6', plan: 'Defiende e5 y suma control sobre el centro.' },
      { san: 'Bc4', plan: 'Alfil Italiano: apunta directamente al punto débil f7.' },
      { san: 'Bc5', plan: 'Contrajuego activo hacia f2 y desarrollo rápido.' },
      { san: 'c3', plan: 'Prepara d4 para construir un centro de peones sólido.' },
      { san: 'Nf6', plan: 'Contraataca el peón de e4 antes de enrocar.' },
      { san: 'd3', plan: 'Sostiene e4 de forma firme siguiendo el estilo moderno del Giuoco Pianissimo.' },
      { san: 'O-O', plan: 'Las negras aseguran a su rey antes de definir la ruptura central.' },
    ],
  },
  {
    id: 'espanola-ruy-lopez',
    eco: 'C84',
    category: 'Abiertas',
    name: 'Apertura Española (Ruy López)',
    variation: 'Defensa Morphy cerrada',
    recommendedSide: 'w',
    stats: { whiteWin: 39, draw: 37, blackWin: 24, gamesLabel: '218,400 partidas magistrales' },
    summary:
      'La prueba posicional más respetada tras 1.e4 e5: presiona al defensor de e5 y genera ventaja espacial duradera.',
    keyIdeas: ['Presión indirecta sobre e5 vía Cc6', 'Ruptura c3-d4', 'Retiro estratégico Ab3 para evitar cambios'],
    steps: [
      { san: 'e4', plan: 'Control central inmediato y libertad para las piezas menores.' },
      { san: 'e5', plan: 'Establece simetría en el centro.' },
      { san: 'Nf3', plan: 'Ataca e5 y prepara el enroque corto.' },
      { san: 'Nc6', plan: 'Defensor natural de e5.' },
      { san: 'Bb5', plan: 'Presiona al caballo que sostiene e5 y plantea una lucha estratégica profunda.' },
      { san: 'a6', plan: 'Defensa Morphy: cuestiona al alfil para ganar espacio en el flanco de dama.' },
      { san: 'Ba4', plan: 'Mantiene la clavada potencial sobre la diagonal a4-e8.' },
      { san: 'Nf6', plan: 'Ataca e4 y acelera la movilización del flanco de rey.' },
      { san: 'O-O', plan: 'Protege al rey y habilita Te1 para defender e4.' },
      { san: 'Be7', plan: 'Desclava el futuro caballo de f6 y prepara el enroque negro.' },
    ],
  },
  {
    id: 'siciliana-najdorf',
    eco: 'B90',
    category: 'Semiabiertas',
    name: 'Defensa Siciliana',
    variation: 'Variante Najdorf (5...a6)',
    recommendedSide: 'b',
    stats: { whiteWin: 35, draw: 31, blackWin: 34, gamesLabel: '189,500 partidas magistrales' },
    summary:
      'El arma predilecta de Fischer y Kasparov para jugar a ganar con negras mediante asimetría y columna c.',
    keyIdeas: ['Evitar jaques y saltos blancos en b5', 'Ruptura temática ...e5 o ...d5', 'Columna semiabierta c para la torre'],
    steps: [
      { san: 'e4', plan: 'Las blancas buscan juego abierto en el centro.' },
      { san: 'c5', plan: 'Combate d4 de forma asimétrica para desequilibrar la estructura.' },
      { san: 'Nf3', plan: 'Prepara el avance d4 y el desarrollo del flanco de rey.' },
      { san: 'd6', plan: 'Controla e5 y abre paso al alfil de casillas blancas.' },
      { san: 'd4', plan: 'Abre el centro inmediatamente.' },
      { san: 'cxd4', plan: 'Cambia peón lateral por peón central, abriendo la columna c para las negras.' },
      { san: 'Nxd4', plan: 'Centraliza el caballo.' },
      { san: 'Nf6', plan: 'Ataca e4 y obliga al blanco a defenderlo con Cc3.' },
      { san: 'Nc3', plan: 'Sostiene e4 y refuerza el control de d5.' },
      { san: 'a6', plan: 'La jugada Najdorf: controla b5, prepara ...e5 y habilita expansión ...b5.' },
    ],
  },
  {
    id: 'francesa-clasica',
    eco: 'C02',
    category: 'Semiabiertas',
    name: 'Defensa Francesa',
    variation: 'Variante del Avance (3.e5 c5)',
    recommendedSide: 'b',
    stats: { whiteWin: 37, draw: 31, blackWin: 32, gamesLabel: '94,200 partidas magistrales' },
    summary:
      'Estructura sólida de cadenas de peones donde las negras atacan la base d4 con ...c5 y ...Db6.',
    keyIdeas: ['Minar la cadena d4-e5 con ...c5', 'Presión de Cc6 y Db6 sobre d4', 'Activar el alfil de c8 vía ...Ad7-b5'],
    steps: [
      { san: 'e4', plan: 'Apertura de peón rey.' },
      { san: 'e6', plan: 'Prepara d5 con sólido respaldo para desafiar el centro blanco.' },
      { san: 'd4', plan: 'Ocupación plena del centro.' },
      { san: 'd5', plan: 'Ataca directamente el peón de e4.' },
      { san: 'e5', plan: 'Gana espacio en el flanco de rey pero fija la cadena en d4.' },
      { san: 'c5', plan: 'Golpe temático inmediato a la base de la cadena de peones.' },
      { san: 'c3', plan: 'Refuerza d4 manteniendo un peón en esa casilla si hay cambios.' },
      { san: 'Nc6', plan: 'Aumenta la presión sobre d4.' },
      { san: 'Nf3', plan: 'Sostiene d4 y desarrolla el flanco de rey.' },
      { san: 'Qb6', plan: 'Presiona d4 y b2 simultáneamente, dificultando el desarrollo del alfil de c1.' },
    ],
  },
  {
    id: 'caro-kann-clasica',
    eco: 'B12',
    category: 'Semiabiertas',
    name: 'Defensa Caro-Kann',
    variation: 'Variante Clásica / Avance (3...Bf5)',
    recommendedSide: 'b',
    stats: { whiteWin: 34, draw: 36, blackWin: 30, gamesLabel: '87,600 partidas magistrales' },
    summary:
      'Defensa ultrarrígida y posicional que desarrolla el alfil de casillas claras fuera de la cadena antes de cerrar con ...e6.',
    keyIdeas: ['Alfil en f5 activo fuera de la cadena', 'Estructura casi invulnerable para finales', 'Ruptura oportuna con ...c5'],
    steps: [
      { san: 'e4', plan: 'Las blancas abren líneas desde la primera jugada.' },
      { san: 'c6', plan: 'Prepara d5 dejando libre al alfil de c8 en comparación con la Francesa.' },
      { san: 'd4', plan: 'Control central completo.' },
      { san: 'd5', plan: 'Desafía e4 buscando estructura sólida.' },
      { san: 'e5', plan: 'Gana espacio central y busca restringir al caballo de g8.' },
      { san: 'Bf5', plan: 'Saca el alfil antes de jugar ...e6 para no dejarlo encerrado.' },
      { san: 'Nf3', plan: 'Desarrolla con tranquilidad.' },
      { san: 'e6', plan: 'Cierra la cadena con c6-d5-e6 dejando una posición muy sólida.' },
      { san: 'Be2', plan: 'Prepara el enroque corto.' },
      { san: 'c5', plan: 'Ataca el centro blanco una vez asegurada la armonía de piezas.' },
    ],
  },
  {
    id: 'gambito-dama-declinado',
    eco: 'D37',
    category: 'Cerradas',
    name: 'Gambito de Dama Declinado',
    variation: 'Línea Ortodoxa (4.Nc3 Be7)',
    recommendedSide: 'w',
    stats: { whiteWin: 38, draw: 41, blackWin: 21, gamesLabel: '164,900 partidas magistrales' },
    summary:
      'Pilar del ajedrez clásico de campeones mundiales como Capablanca, Alekhine y Karpov.',
    keyIdeas: ['Presión en d5 y la columna c', 'Ataque de minorías en el flanco de dama', 'Desarrollo sólido de ambos alfiles'],
    steps: [
      { san: 'd4', plan: 'Toma el centro con apoyo directo de la dama.' },
      { san: 'd5', plan: 'Fija el centro y bloquea e4.' },
      { san: 'c4', plan: 'Cuestiona el peón de d5 desde el flanco para ganar mayoría central.' },
      { san: 'e6', plan: 'Defiende d5 manteniendo un peón central fuerte.' },
      { san: 'Nc3', plan: 'Presiona d5 y controla e4.' },
      { san: 'Nf6', plan: 'Desarrolla y defiende d5.' },
      { san: 'Bg5', plan: 'Clava el caballo defensor de d5.' },
      { san: 'Be7', plan: 'Rompe la clavada y prepara el enroque.' },
      { san: 'e3', plan: 'Consolida d4 y abre diagonal para el alfil de f1.' },
      { san: 'O-O', plan: 'Pone al rey negro a salvo.' },
    ],
  },
  {
    id: 'india-de-rey',
    eco: 'E97',
    category: 'Indias',
    name: 'Defensa India de Rey',
    variation: 'Variante Mar del Plata',
    recommendedSide: 'b',
    stats: { whiteWin: 38, draw: 27, blackWin: 35, gamesLabel: '112,300 partidas magistrales' },
    summary:
      'Contrachoque hipermoderno con fianchetto en g7 que cede espacio temporalmente para lanzar una avalancha sobre el rey blanco.',
    keyIdeas: ['Alfil dragón en g7 vigilando el centro', 'Ruptura ...e5 seguida de ...f5', 'Ataque directo al enroque blanco'],
    steps: [
      { san: 'd4', plan: 'Las blancas reclaman espacio en el centro.' },
      { san: 'Nf6', plan: 'Impide e4 inmediato y mantiene flexibilidad.' },
      { san: 'c4', plan: 'Gana territorio en el flanco de dama.' },
      { san: 'g6', plan: 'Prepara el fianchetto del alfil de rey.' },
      { san: 'Nc3', plan: 'Prepara e4 para construir un gran centro.' },
      { san: 'Bg7', plan: 'Coloca el alfil en la gran diagonal.' },
      { san: 'e4', plan: 'Ocupación total del centro.' },
      { san: 'd6', plan: 'Controla e5 y frena la expansión directa.' },
      { san: 'Nf3', plan: 'Completa el desarrollo menor clásico.' },
      { san: 'O-O', plan: 'Enroque rápido para iniciar la ruptura temática ...e5.' },
    ],
  },
  {
    id: 'nimzoindia-rubinstein',
    eco: 'E46',
    category: 'Indias',
    name: 'Defensa Nimzoindia',
    variation: 'Sistema Rubinstein (4.e3)',
    recommendedSide: 'b',
    stats: { whiteWin: 32, draw: 40, blackWin: 28, gamesLabel: '129,400 partidas magistrales' },
    summary:
      'Control de la casilla e4 mediante piezas y clavada posicional sobre el caballo de c3.',
    keyIdeas: ['Control estricto de e4', 'Flexibilidad para doblar peones blancos en c3', 'Rupturas centrales ...c5 y ...d5'],
    steps: [
      { san: 'd4', plan: 'Control central de dama.' },
      { san: 'Nf6', plan: 'Controla e4 y d5.' },
      { san: 'c4', plan: 'Expande el flanco de dama.' },
      { san: 'e6', plan: 'Abre la diagonal al alfil de f8.' },
      { san: 'Nc3', plan: 'Amenaza e4.' },
      { san: 'Bb4', plan: 'La Nimzoindia: clava Cc3 para neutralizar e4 y dominar el centro.' },
      { san: 'e3', plan: 'Sistema Rubinstein: evita daños estructurales y prepara Ad3.' },
      { san: 'O-O', plan: 'Asegura el rey antes de golpear el centro.' },
      { san: 'Bd3', plan: 'Apunta hacia h7 y prepara Cge2 o Cf3.' },
      { san: 'd5', plan: 'Reclama el centro antes de que las blancas puedan expandirse.' },
    ],
  },
  {
    id: 'inglesa-simetrica',
    eco: 'A20',
    category: 'Flanco',
    name: 'Apertura Inglesa',
    variation: 'Sistema Siciliano Invertido (1.c4 e5)',
    recommendedSide: 'w',
    stats: { whiteWin: 37, draw: 38, blackWin: 25, gamesLabel: '104,700 partidas magistrales' },
    summary:
      'Apertura de flanco altamente flexible que transpone con facilidad y domina d5 desde el inicio.',
    keyIdeas: ['Control de la casilla d5 con c4, Cc3 y Ag2', 'Siciliana con un tiempo de más', 'Presión prolongada en la gran diagonal'],
    steps: [
      { san: 'c4', plan: 'Controla d5 desde el flanco sin comprometer los peones centrales.' },
      { san: 'e5', plan: 'Las negras ocupan el centro jugando una Siciliana con colores invertidos.' },
      { san: 'Nc3', plan: 'Suma fuerza sobre d5 y e4.' },
      { san: 'Nf6', plan: 'Desarrollo natural que vigila e4 y d5.' },
      { san: 'g3', plan: 'Prepara el fianchetto para potenciar el dominio de las casillas claras.' },
      { san: 'd5', plan: 'Golpe central inmediato aprovechando la diagonal abierta.' },
      { san: 'cxd5', plan: 'Cambia peón lateral por central obteniendo ventaja en la columna c.' },
      { san: 'Nxd5', plan: 'Centraliza el caballo negro.' },
      { san: 'Bg2', plan: 'Ataca al caballo de d5 desde la esquina.' },
      { san: 'Nb6', plan: 'Mantiene el caballo activo evitando simplificaciones tempranas.' },
    ],
  },
];
