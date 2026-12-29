import { PAUSA_MS, almacenEnMemoria, apartadoVencido, correrRafaga, pagar } from '@tamal/motor';

const almacen = almacenEnMemoria();
let vaporeras = [];

export default {
  puesto: async () => ({ base: 'navegador', limite: almacen.limite, vaporeras }),
  rafaga: async (pausa) => {
    const _id = crypto.randomUUID();
    const pausaMs = pausa ? PAUSA_MS : 0;
    const v = { _id, creada: new Date().toISOString(), pausaMs, ...await correrRafaga(almacen, { vaporera: _id, pausaMs }) };
    for (const vieja of vaporeras.slice(4)) almacen.olvidar(vieja._id);
    vaporeras = [v, ...vaporeras.slice(0, 4)];
    return v;
  },
  vaporera: async (id) => vaporeras.find((v) => v._id === id),
  pagar: (cuenta) => pagar(almacen, `cuenta:${cuenta}`),
  apartadoVencido: () => apartadoVencido(almacen, `falla:${crypto.randomUUID()}`),
};
