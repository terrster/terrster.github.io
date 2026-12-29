import writeExcelFile from 'write-excel-file/browser';
import { CAMPOS } from '@lupita/motor';

// Fechas y cantidades salen con su tipo, no como texto. Así nadie vuelve a empezar.
const celda = (campo, v) => {
  if (v === null) return null;
  if (campo === 'desde') return { value: new Date(`${v}T00:00:00Z`), type: Date, format: 'dd/mm/yyyy' };
  if (campo === 'debe') return { value: v, type: Number, format: '#,##0.00' };
  return { value: v, type: String };
};

export async function descargarLimpio(clientes) {
  const llaves = Object.keys(CAMPOS);
  const filas = [llaves.map((k) => ({ value: CAMPOS[k], type: String, fontWeight: 'bold' })), ...clientes.map((c) => llaves.map((k) => celda(k, c.datos[k])))];
  const archivo = await writeExcelFile(filas, { columns: [{ width: 32 }, { width: 14 }, { width: 20 }, { width: 14 }, { width: 36 }, { width: 12 }], stickyRowsCount: 1 });
  const blob = await archivo.toBlob();
  const nombre = 'Clientes_limpios.xlsx';
  if (window.claude?.use) { // vista previa dentro de Claude
    const descargas = await window.claude.use('downloads');
    if (!descargas) throw new Error('sin descargas');
    await descargas.save({ filename: nombre, data: blob });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
