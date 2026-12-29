import { MAX_LEADS, NoSePuede, REGLAS_INICIALES as reglas, aplicar, crearSemilla, leadAlAzar } from '@repechaje/compartido';
import pokedex from '@repechaje/compartido/pokedex.json';

let leads = crearSemilla({ pokedex, reglas });
let serie = 0;
const ahora = () => new Date().toISOString();

export default {
  demo: async () => ({ leads, reglas }),
  reiniciar: async () => ({ leads: (leads = crearSemilla({ pokedex, reglas })), reglas }),
  nuevo: async () => {
    if (leads.length >= MAX_LEADS) throw new NoSePuede(`El álbum llega a ${MAX_LEADS} leads. Reinicia la demo para empezar de nuevo.`);
    const lead = leadAlAzar({ id: `nuevo-${++serie}`, folio: leads.length + 1, pokedex, ahora: ahora() });
    leads = [...leads, lead];
    return lead;
  },
  accion: async ({ id }, accion, datos) => {
    const folioContrato = `RP-DEMO-${String(++serie).padStart(4, '0')}`;
    const nuevo = aplicar(leads.find((l) => l.id === id), accion, datos, { reglas, pokedex, ahora: ahora(), folioContrato });
    leads = leads.map((l) => (l.id === id ? nuevo : l));
    return nuevo;
  },
};
