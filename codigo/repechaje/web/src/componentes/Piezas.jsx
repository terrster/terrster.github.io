import { useEffect, useState } from 'react';
import { STATS, faltantes, nombreBonito, pesos } from '@repechaje/compartido';

const TRAZOS = {
  ok: 'M4 13l5 5L20 7',
  no: 'M6 6l12 12M18 6L6 18',
  reloj: 'M12 7v6l4 2M12 3a9 9 0 1 0 .01 0',
  falta: 'M12 7v7M12 18v.01M12 3a9 9 0 1 0 .01 0',
  vuelta: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5',
  estrella: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.500l6.3-.7z',
  mas: 'M12 5v14M5 12h14',
  atras: 'M19 12H5M11 6l-6 6 6 6',
  adelante: 'M5 12h14M13 6l6 6-6 6',
};

export function Icono({ nombre }) {
  return <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d={TRAZOS[nombre]} /></svg>;
}

const ESTADOS = {
  nuevo: ['Nuevo', 'mas', 'neutro'],
  falta: ['Faltan datos', 'falta', 'pendiente'],
  evaluacion: ['En evaluación', 'reloj', 'neutro'],
  aprobado: ['Aprobado', 'ok', 'aprobado'],
  contrato: ['Con contrato', 'ok', 'aprobado'],
  cierre: ['Cierre exitoso', 'estrella', 'aprobado'],
  repetida: ['Repetida', 'vuelta', 'rechazado'],
};

export const estadoDe = (lead) => (lead.etapa === 'nuevo' && faltantes(lead).length ? 'falta' : lead.etapa);

export function Estado({ estado }) {
  const [texto, icono, tono] = ESTADOS[estado];
  return <span className={`estado ${tono}`}><Icono nombre={icono} />{texto}</span>;
}

export const TIPOS = {
  normal: 'Normal', fire: 'Fuego', water: 'Agua', grass: 'Planta', electric: 'Eléctrico', ice: 'Hielo',
  fighting: 'Lucha', poison: 'Veneno', ground: 'Tierra', flying: 'Volador', psychic: 'Psíquico', bug: 'Bicho',
  rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro', steel: 'Acero', fairy: 'Hada',
};
const colorDe = (tipo) => `var(--tipo-${TIPOS[tipo].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')})`;

export function Tipo({ tipo }) {
  return <span className="tipo" style={{ background: colorDe(tipo) }}>{TIPOS[tipo]}</span>;
}

// Criatura de muestra de la guía. Sale si el sprite de PokéAPI no carga.
const COPETES = [
  'M34 46L26 14 50 32M86 46L94 14 70 32',
  'M60 34C40 26 40 8 40 8s20 0 20 26c0-26 20-26 20-26s0 18-20 26',
  'M22 66L4 54 18 86M98 66l18-12-14 32',
  'M44 34C36 26 38 12 38 12s14 6 16 20M76 34c8-8 6-22 6-22S68 18 66 32',
  'M36 40l10-18 14 10 14-12 10 20',
];
function Criatura({ pokemon }) {
  return (
    <svg viewBox="0 0 120 124" className="criatura" aria-hidden="true" style={{ '--c': colorDe(pokemon.tipos[0]) }}>
      <g className="trazo"><path d={COPETES[pokemon.dexId % COPETES.length]} /><path d="M38 104v12M82 104v12" />
        <path d="M60 30c30 0 44 22 44 46 0 22-16 32-44 32S16 98 16 76c0-24 14-46 44-46z" /><path className="boca" d="M50 84q10 9 20 0" /></g>
      <circle cx="42" cy="68" r="6" /><circle cx="78" cy="68" r="6" />
    </svg>
  );
}

const SIN_SPRITES = import.meta.env.MODE === 'demo';
// En Pages no hay servidor que los guarde, así que van directo a PokéAPI.
const DE_DONDE = (id) => (import.meta.env.MODE === 'pages' ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png` : `/api/sprites/${id}`);

export function Sprite({ pokemon }) {
  const [fallo, setFallo] = useState(SIN_SPRITES);
  useEffect(() => setFallo(SIN_SPRITES), [pokemon.dexId]);
  if (fallo) return <Criatura pokemon={pokemon} />;
  return <img className="sprite" src={DE_DONDE(pokemon.dexId)} alt="" width="96" height="96" loading="lazy" onError={() => setFallo(true)} />;
}

export function Estampa({ lead, grande = false }) {
  const estado = estadoDe(lead);
  const { pokemon } = lead;
  return (
    <div className={`estampa es-${estado} ${grande ? 'grande' : ''}`}>
      <div className="foto">
        <span className="folio">{String(lead.folio).padStart(3, '0')}</span>
        <Tipo tipo={pokemon.tipos[0]} />
        <Sprite pokemon={pokemon} />
      </div>
      <div className="datos">
        <div className="quien"><strong>{lead.persona}</strong><span>{lead.negocio}</span></div>
        <span className="rating" aria-label={lead.evaluacion ? `Rating ${lead.evaluacion.rating}` : 'Sin rating'}>{lead.evaluacion?.rating ?? '--'}</span>
      </div>
      <div className="pie"><Estado estado={estado} /><span className="cifra">{pesos(lead.monto)}</span></div>
      {grande && <p className="mote">Su Pokémon es {nombreBonito(pokemon.nombre)}</p>}
    </div>
  );
}

// Estampa acostada: se lee de un vistazo y todas miden lo mismo.
export function Fila({ lead }) {
  const estado = estadoDe(lead);
  return (
    <a className={`fila es-${estado}`} href={`#/lead/${lead.id}`}>
      <span className="foto"><Sprite pokemon={lead.pokemon} /><span className="folio">{String(lead.folio).padStart(3, '0')}</span></span>
      <span className="quien"><strong>{lead.persona}</strong><span>{lead.negocio}</span><Estado estado={estado} /></span>
      <span className="numeros">
        <Tipo tipo={lead.pokemon.tipos[0]} />
        {lead.evaluacion ? <span className="rating" aria-label={`Rating ${lead.evaluacion.rating}`}>{lead.evaluacion.rating}</span> : <span />}
        <span className="cifra">{pesos(lead.monto)}</span>
      </span>
    </a>
  );
}

export function Barras({ stats, antes, minimos = {} }) {
  return (
    <dl className="barras">
      {Object.entries(STATS).map(([k, nombre]) => {
        const cambio = antes ? stats[k] - antes[k] : 0;
        return (
          <div key={k}>
            <dt>{nombre}</dt>
            <dd className="barra" aria-hidden="true"><span className={stats[k] < minimos[k] ? 'corta' : ''} style={{ width: `${stats[k] / 2.55}%` }} />{minimos[k] && <i style={{ left: `${minimos[k] / 2.55}%` }} />}</dd>
            <dd className="cifra">{stats[k]}</dd>
            {antes && <dd className={`cifra cambio ${cambio < 0 ? 'baja' : ''}`}>{cambio > 0 ? `+${cambio}` : cambio || '='}</dd>}
          </div>
        );
      })}
    </dl>
  );
}

// Puntitos de intentos: llenos los que quedan, huecos los gastados.
export function Intentos({ quedan, total }) {
  return <span className="intentos" role="img" aria-label={`Quedan ${quedan} de ${total} intentos`}>{Array.from({ length: total }, (_, i) => <i key={i} className={i < quedan ? '' : 'gastado'} />)}</span>;
}

export function Motivos({ evaluacion }) {
  if (evaluacion.aprobado) return <p className="aviso aprobado"><Icono nombre="ok" />Pasa todas las reglas. Su tope es {pesos(evaluacion.tope)}.</p>;
  return <ul className="motivos">{evaluacion.motivos.map((m) => <li key={m.regla}><Icono nombre="no" />{m.texto}</li>)}</ul>;
}
