// Mismo contrato que el almacén de Mongo.
export function almacenEnMemoria() {
  const visitas = new Map();
  const de = (v) => visitas.get(v) ?? { clientes: new Map(), lotes: new Map() };
  const copia = structuredClone;
  return {
    tipo: 'memoria',
    async existe(v) { return visitas.has(v); },
    async abrir(v, base) {
      if (visitas.has(v)) return;
      if (visitas.size >= 300) visitas.delete(visitas.keys().next().value);
      visitas.set(v, { clientes: new Map(base.map((c) => [c.id, copia({ ...c, visita: v, version: 1, aplicados: [], deshechos: [] })])), lotes: new Map() });
    },
    async clientes(v) { return copia([...de(v).clientes.values()]); },
    async leer(v, id) { return copia(de(v).clientes.get(id) ?? null); },
    async insertar(c) {
      const { clientes } = de(c.visita);
      if (clientes.has(c.id)) return false;
      clientes.set(c.id, copia(c));
      return true;
    },
    async cambiar(v, id, version, { datos, aplicado, deshecho }) {
      const c = de(v).clientes.get(id);
      if (c?.version !== version) return false;
      Object.assign(c, { datos: { ...c.datos, ...copia(datos) }, version: version + 1 });
      if (aplicado) c.aplicados.push(aplicado);
      if (deshecho) c.deshechos.push(deshecho);
      return true;
    },
    async borrar(v, id, version) { return de(v).clientes.get(id)?.version === version && de(v).clientes.delete(id); },
    async guardarLote(l) {
      const { lotes } = de(l.visita);
      if ([...lotes.values()].some((x) => x.numero === l.numero)) return false;
      lotes.set(l._id, copia(l));
      return true;
    },
    async lote(v, id) { return copia(de(v).lotes.get(id) ?? null); },
    async lotes(v) { return [...de(v).lotes.values()].reverse().map(({ operaciones, visita, ...l }) => copia(l)); },
    async moverLote(v, id, desde, estado, extra = {}) {
      const l = de(v).lotes.get(id);
      if (!l || !desde.includes(l.estado)) return false;
      Object.assign(l, { estado }, copia(extra));
      return true;
    },
  };
}
