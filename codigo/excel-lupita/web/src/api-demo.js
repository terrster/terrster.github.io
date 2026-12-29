import { almacenEnMemoria, crearServicio } from '@lupita/motor';

const servicio = crearServicio(almacenEnMemoria());
let visita = 'v1';
const conBase = (r) => ({ ...r, base: 'navegador' });

export default {
  abrir: async () => conBase(await servicio.abrir(visita)),
  nueva: async () => { visita = crypto.randomUUID(); return conBase(await servicio.abrir(visita)); },
  guardar: (entrada) => servicio.guardar(visita, entrada),
  continuar: (id) => servicio.continuar(visita, id),
  deshacer: (id) => servicio.deshacer(visita, id),
  pagado: (id) => servicio.pagado(visita, id),
};
