import { evaluar, pesos } from './reglas.js';

export const MAX_INTENTOS = 3;
export const MAX_LEADS = 40;

export const DOCUMENTOS = {
  identificacion: 'Identificación',
  domicilio: 'Comprobante de domicilio',
  estados: 'Estados de cuenta',
};

export const ETAPAS = {
  nuevo: 'Nuevo',
  evaluacion: 'Evaluación',
  aprobado: 'Aprobado',
  contrato: 'Contrato',
  cierre: 'Cierre',
  repetida: 'Repetidas',
};

// Un paso que el proceso no permite. La API lo contesta con este estado HTTP.
export class NoSePuede extends Error {
  constructor(mensaje, estado = 409) {
    super(mensaje);
    this.estado = estado;
  }
}

export const faltantes = (lead) => Object.keys(DOCUMENTOS).filter((d) => !lead.documentos[d]);

export const nombreBonito = (nombre) => nombre.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');

export function buscarPokemon(pokedex, dexId) {
  const p = pokedex.find((x) => x.dexId === dexId);
  if (!p) throw new NoSePuede('No conocemos a ese Pokémon.', 422);
  return p;
}

// Qué opciones tiene una repetida. Si no queda ninguna, "sinSalida" explica por qué.
export function opcionesDeRepechaje(lead) {
  const quedan = MAX_INTENTOS - lead.intentos;
  const evoluciones = lead.pokemon.evoluciones;
  const bajarMonto = Boolean(lead.evaluacion?.motivos.some((m) => m.regla === 'monto'));
  let sinSalida = null;
  if (quedan <= 0) sinSalida = 'Ya usó sus 3 intentos.';
  else if (!evoluciones.length && !bajarMonto) sinSalida = 'Ya no evoluciona y su problema no es el monto.';
  return { quedan, evoluciones: sinSalida ? [] : evoluciones, bajarMonto: !sinSalida && bajarMonto, sinSalida };
}

const pedir = (condicion, mensaje, estado) => { if (!condicion) throw new NoSePuede(mensaje, estado); };

function decidir(lead, reglas) {
  const r = evaluar(lead, reglas);
  lead.evaluacion = r;
  lead.etapa = r.aprobado ? 'aprobado' : 'repetida';
  return r.aprobado
    ? `Aprobado con rating ${r.rating}.`
    : `Quedó fuera: ${r.motivos.map((m) => m.regla === 'hp' ? 'HP' : m.regla).join(', ')}.`;
}

function repechar(lead) {
  pedir(lead.etapa === 'repetida', 'Solo una estampa repetida entra al repechaje.');
  const opciones = opcionesDeRepechaje(lead);
  pedir(!opciones.sinSalida, opciones.sinSalida);
  return opciones;
}

const ACCIONES = {
  documento(lead, { documento }) {
    pedir(lead.etapa === 'nuevo', 'Los documentos se reciben antes de evaluar.');
    pedir(Object.hasOwn(DOCUMENTOS, documento ?? ''), 'No conocemos ese documento.', 422);
    pedir(!lead.documentos[documento], 'Ese documento ya estaba.');
    lead.documentos[documento] = true;
    const listo = faltantes(lead).length === 0;
    return `Llegó: ${DOCUMENTOS[documento]}.${listo ? ' Datos completos.' : ''}`;
  },

  enviar(lead) {
    pedir(lead.etapa === 'nuevo', 'Este lead ya pasó por aquí.');
    pedir(!faltantes(lead).length, 'Primero completa los documentos.', 422);
    lead.etapa = 'evaluacion';
    return 'Pasó a evaluación.';
  },

  evaluar(lead, _datos, { reglas }) {
    pedir(lead.etapa === 'evaluacion', 'Este lead no está en evaluación.');
    return decidir(lead, reglas);
  },

  // El intento se cobra aquí, una sola vez, y no otra vez si vuelve a quedar fuera.
  evolucionar(lead, { dexId }, { reglas, pokedex }) {
    const { evoluciones } = repechar(lead);
    pedir(evoluciones.length, `${nombreBonito(lead.pokemon.nombre)} ya no evoluciona.`);
    pedir(evoluciones.includes(dexId), 'Elige una evolución válida.', 422);
    const antes = nombreBonito(lead.pokemon.nombre);
    lead.pokemon = structuredClone(buscarPokemon(pokedex, dexId));
    lead.intentos += 1;
    return `${antes} evolucionó a ${nombreBonito(lead.pokemon.nombre)}. ${decidir(lead, reglas)}`;
  },

  monto(lead, { monto }, { reglas }) {
    const { bajarMonto } = repechar(lead);
    pedir(bajarMonto, 'Bajar el monto no cambia sus motivos.');
    pedir(Number.isInteger(monto) && monto >= 1000 && monto < lead.monto, `El monto debe ir de ${pesos(1000)} a menos de ${pesos(lead.monto)}.`, 422);
    const antes = lead.monto;
    lead.monto = monto;
    lead.intentos += 1;
    return `Bajó de ${pesos(antes)} a ${pesos(monto)}. ${decidir(lead, reglas)}`;
  },

  // Congela una copia: si mañana cambian las reglas, el contrato no.
  contrato(lead, _datos, { reglas, ahora, folioContrato }) {
    pedir(lead.etapa === 'aprobado', 'Solo un lead aprobado genera contrato.');
    const { historial, version, contrato, ...datos } = lead;
    lead.contrato = structuredClone({ folio: folioContrato, fecha: ahora, lead: datos, reglas });
    lead.etapa = 'contrato';
    return `Contrato ${folioContrato} generado.`;
  },

  cerrar(lead) {
    pedir(lead.etapa === 'contrato', 'Primero genera el contrato.');
    lead.etapa = 'cierre';
    return 'Cierre exitoso.';
  },
};

// Devuelve un lead nuevo. El original no se toca, así un error a medias no deja nada roto.
export function aplicar(original, accion, datos, contexto) {
  pedir(Object.hasOwn(ACCIONES, accion ?? ''), 'No conocemos esa acción.', 422);
  const lead = structuredClone(original);
  const texto = ACCIONES[accion](lead, datos ?? {}, contexto);
  lead.historial.push({ fecha: contexto.ahora, texto });
  lead.version += 1;
  return lead;
}

export function crearLead({ id, folio, persona, negocio, monto, pokemon, sinDocumentos = [], ahora }) {
  return {
    id, folio, persona, negocio, monto,
    pokemon: structuredClone(pokemon),
    documentos: Object.fromEntries(Object.keys(DOCUMENTOS).map((d) => [d, !sinDocumentos.includes(d)])),
    etapa: 'nuevo',
    evaluacion: null,
    intentos: 0,
    contrato: null,
    version: 1,
    historial: [{ fecha: ahora, texto: 'Llegó el lead.' }],
  };
}
