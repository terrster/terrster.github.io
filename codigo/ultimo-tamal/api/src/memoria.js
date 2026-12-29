import { almacenEnMemoria } from '@tamal/motor';

const POR_VISITA = 5;
const TOTAL = 200;

// Agrega al almacén en memoria lo que solo necesita la API.
export function memoriaParaApi() {
  const almacen = almacenEnMemoria();
  let vaporeras = [];
  const corta = ({ visita, sin, con, ...v }) => ({ ...v, sin: { ...sin, personas: undefined }, con: { ...con, personas: undefined } });
  return {
    ...almacen,
    async guardarVaporera(v) {
      const suyas = vaporeras.filter((x) => x.visita === v.visita);
      const sobran = new Set([...suyas.slice(POR_VISITA - 1), ...vaporeras.slice(TOTAL - 1)]);
      for (const x of sobran) almacen.olvidar(x._id);
      vaporeras = [v, ...vaporeras.filter((x) => !sobran.has(x))];
    },
    async leerVaporera(visita, id) {
      const v = vaporeras.find((x) => x._id === id && x.visita === visita);
      return v ? { ...v, visita: undefined } : null;
    },
    async ultimas(visita, cuantas) { return vaporeras.filter((x) => x.visita === visita).slice(0, cuantas).map(corta); },
    async cuantas() { return 0; },
  };
}
