import { useState } from 'react';

export default function BotonPdf({ contrato, avisar, primario }) {
  const [bajando, setBajando] = useState(false);
  async function bajar() {
    setBajando(true);
    try {
      const { descargarContrato } = await import('../contrato.js'); // la librería PDF solo se carga aquí
      await descargarContrato(contrato);
    } catch (e) {
      avisar(e.message === 'cancelado' ? 'No se guardó el PDF.' : 'No pudimos generar el PDF. Intenta otra vez.');
    } finally { setBajando(false); }
  }
  return <button className={`boton ${primario ? 'primario' : ''}`} disabled={bajando} onClick={bajar}>{bajando ? 'Preparando el PDF' : 'Descargar contrato'}</button>;
}
