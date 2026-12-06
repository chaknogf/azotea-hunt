export interface Clue { id: number; emoji: string; title: string; text: string; question: string; x: number; y: number; timer?: boolean; timerLabel?: string; timerTip?: string; timerShort?: string; }

export const MAX_SCORE = 170;

export const CLUES: Clue[] = [
  { id: 1, emoji: '🗺️', title: 'El mapa de la finca', text: 'Antes de empezar, encuentra el gran mapa ilustrado de la finca. Te servirá para ubicar todo lo demás.', question: 'Según la leyenda, ¿cómo se llama el punto 21?', x: 34, y: 196 },
  { id: 2, emoji: '🐕', title: 'El campesino y su perrito', text: 'Un campesino con sombrero trabaja la tierra con una azada, acompañado de su mascota. Está pintado sobre madera, con un volcán detrás.', question: '¿Qué animal lo acompaña?', x: 90, y: 168 },
  { id: 3, emoji: '🌼', title: 'La enredadera de flores naranjas', text: 'Busca el rótulo de una trepadora que, si nadie la controla, ¡puede sofocar árboles!', question: '¿De qué dos países es originaria?', x: 46, y: 126 },
  { id: 4, emoji: '🪁', title: 'El barrilete de azulejos', text: 'Un mural de azulejos pintados con un barrilete multicolor y una cola con moñitos.', question: '¿Qué departamento nombra el azulejo?', x: 104, y: 98 },
  { id: 5, emoji: '🌳', title: 'El árbol de hormigo', text: 'Un rótulo verde, algo desgastado, habla de un árbol en grave peligro de extinción cuya madera da vida a un instrumento musical autóctono.', question: '¿Qué instrumento se construye con su madera?', x: 160, y: 124 },
  { id: 6, emoji: '🐊', title: 'El reptil del agua', text: 'Alguien te vigila desde el estanque... ¡pero no se mueve! Haz tu mejor cara de susto.', question: '¿De qué color tiene la lengua?', x: 168, y: 176 },
  { id: 7, emoji: '🌽', title: 'El Maizal', text: 'Encuentra un letrero de madera tallado sobre una puerta de piedra. Pista: busca entre los restaurantes del mapa.', question: '¿Qué planta está tallada a ambos lados del nombre?', x: 230, y: 198 },
  { id: 8, emoji: '🌋', title: 'El volcán gigante', text: 'Busca un espacio abierto de cemento desde donde se ve un volcán con una nube sobre la cima.', question: '¿Qué se ve saliendo de la punta del volcán?', x: 272, y: 150, timer: true, timerLabel: 'Cronómetro del recorrido en bicicleta', timerTip: 'Pulsa Inicio al salir en bicicleta y Fin al llegar. El tiempo queda guardado en este celular.', timerShort: 'Bici' },
  { id: 9, emoji: '🚙', title: 'El veterano de los cafetales', text: 'Un viejo vehículo descansa entre las plantas de café, cubierto de óxido y hojas secas.', question: '¿Qué marca y modelo dice en la parrilla?', x: 225, y: 110 },
  { id: 10, emoji: '🎄', title: 'El coche de ruedas rojas', text: 'Un carruaje antiguo, decorado con un árbol de Navidad, espera pasajeros muy especiales.', question: '¿Qué objeto de montar cuelga a la derecha del costal?', x: 270, y: 70 },
  { id: 11, emoji: '☕', title: 'El costal de la finca', text: 'En el mismo coche hay un costal de yute con el dibujo de la antigua casa de la finca y granos de café.', question: "¿Qué dice arriba, antes de 'La Azotea'?  (Beneficio de ...)", x: 200, y: 42 },
];
export const CHEST = { x: 120, y: 36 };
