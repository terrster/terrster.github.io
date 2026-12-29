import { aplicar, buscarPokemon, crearLead } from './leads.js';

// Los 17 leads de siempre. No se guardan "ya rechazados": cada uno recorre las mismas acciones
// que usa la app, así el historial, el rating y los motivos siempre cuadran con las reglas.
const E = ['enviar'];
const V = ['evaluar'];
const evo = (dexId) => ['evolucionar', { dexId }];
const baja = (monto) => ['monto', { monto }];
const HASTA_CONTRATO = [E, V, ['contrato']];

const LEADS = [
  // Nuevos: dos completos y dos con datos faltantes
  ['Lupe Ríos', 'Velas Medianoche', 92, 25000, []],
  ['Memo Tapia', 'Tamales El Comal', 58, 40000, []],
  ['Beto Luna', 'Faros La Costa', 25, 120000, [], ['domicilio']],
  ['Ximena Sol', 'Mudanzas Roble', 66, 45000, [], ['identificacion', 'estados']],
  // En evaluación
  ['Nadia Cruz', 'Baños Vapor Sur', 8, 48000, [E]],
  ['Gina Paz', 'Gimnasio Centro', 67, 70000, [E]],
  ['Iván Mora', 'Lecturas Tercer Ojo', 63, 30000, [E]],
  // Aprobados
  ['Inés Robles', 'Vivero Dos Ríos', 2, 35000, [E, V]],
  ['Olga Nieto', 'Estética Nueve Colas', 38, 95000, [E, V]],
  // Contrato
  ['Saúl Mota', 'Miel Aurora', 12, 55000, HASTA_CONTRATO],
  // Cierres exitosos
  ['Teo Salas', 'Panadería Brasa', 59, 60000, [...HASTA_CONTRATO, ['cerrar']]],
  ['Rita Campos', 'Nieves El Pico', 131, 40000, [...HASTA_CONTRATO, ['cerrar']]],
  // Repetidas que se pueden recuperar
  ['Omar Vega', 'Taller La Peña', 95, 90000, [E, V]],
  ['Tere Luna', 'Disfraces Mil Caras', 133, 65000, [E, V]],
  ['Chuy Prado', 'Materiales El Canto', 74, 45000, [E, V]],
  // Repetidas que agotaron sus 3 intentos
  ['Paco Lira', 'Colchones Siesta', 446, 150000, [E, V, evo(143), baja(130000), baja(110000)]],
  ['Fito Rey', 'Pescadería El Brinco', 129, 90000, [E, V, baja(75000), baja(60000), baja(50000)]],
];

const HORA = 3600000;

export function crearSemilla({ pokedex, reglas, ahora = new Date() }) {
  return LEADS.map(([persona, negocio, dexId, monto, pasos, sinDocumentos], i) => {
    const folio = i + 1;
    const total = pasos.length + 1;
    const cuando = (n) => new Date(ahora.getTime() - (total - n) * 5 * HORA - i * HORA / 4).toISOString();
    let lead = crearLead({ id: `lead-${folio}`, folio, persona, negocio, monto, sinDocumentos, pokemon: buscarPokemon(pokedex, dexId), ahora: cuando(0) });
    pasos.forEach(([accion, datos], n) => {
      lead = aplicar(lead, accion, datos, { reglas, pokedex, ahora: cuando(n + 1), folioContrato: `RP-DEMO-${String(folio).padStart(4, '0')}` });
    });
    return lead;
  });
}

const NOMBRES = ['Alma', 'Bruno', 'Celia', 'Darío', 'Elsa', 'Fabián', 'Greta', 'Hugo', 'Irma', 'Julián', 'Karla', 'Lalo', 'Mireya', 'Nico', 'Paty', 'Quique'];
const APELLIDOS = ['Arce', 'Bravo', 'Cano', 'Duarte', 'Esquivel', 'Farías', 'Garza', 'Huerta', 'Islas', 'Lara', 'Meza', 'Olvera', 'Pineda', 'Quiroz'];
const GIROS = ['Tacos', 'Papelería', 'Lavandería', 'Ferretería', 'Cafetería', 'Imprenta', 'Florería', 'Refacciones', 'Tortillería', 'Barbería'];
const APODOS = ['La Esquina', 'El Buen Trato', 'Los Primos', 'La Central', 'Tres Hermanas', 'El Porvenir', 'La Subida', 'Doña Chela', 'El Relámpago', 'La Bajadita'];

export function leadAlAzar({ id, folio, pokedex, ahora, azar = Math.random }) {
  const uno = (lista) => lista[Math.floor(azar() * lista.length)];
  return crearLead({
    id, folio, ahora,
    persona: `${uno(NOMBRES)} ${uno(APELLIDOS)}`,
    negocio: `${uno(GIROS)} ${uno(APODOS)}`,
    monto: (4 + Math.floor(azar() * 23)) * 5000,
    pokemon: uno(pokedex),
    sinDocumentos: azar() < 0.5 ? [uno(['identificacion', 'domicilio', 'estados'])] : [],
  });
}
