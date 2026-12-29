const dia = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const largo = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export const pesos = (n) => `$${n.toLocaleString('en-US')}`;
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const diaLargo = (iso) => largo.format(new Date(`${iso}T00:00:00Z`));

// Los espacios de más no se ven; aquí se marcan con un punto.
export const conEspacios = (t) => t.replace(/^ +| +$| {2,}/g, (s) => '·'.repeat(s.length));

// Lo que de verdad se guarda, sin adornos.
export function guardado(campo, valor) {
  return campo === 'desde' ? mostrar(campo, valor) : String(valor ?? '');
}

export function mostrar(campo, valor) {
  if (valor === null || valor === '') return '';
  if (campo === 'debe') return pesos(valor);
  if (campo === 'desde') return dia.format(new Date(`${valor}T00:00:00Z`));
  if (campo === 'telefono') return `${valor.slice(0, 2)} ${valor.slice(2, 6)} ${valor.slice(6)}`;
  return valor;
}
