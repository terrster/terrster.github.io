import { useEffect, useRef } from 'react';
import { Pagina } from './Album.jsx';
import BotonPdf from './Pdf.jsx';

// 900 ms, una sola vez: se despega, vuela a su casilla, se aplasta y brilla.
function volar(casilla) {
  const hueco = casilla.parentElement.getBoundingClientRect();
  const x = window.innerWidth / 2 - (hueco.left + hueco.width / 2);
  const y = window.innerHeight / 2 - (hueco.top + hueco.height / 2);
  const final = getComputedStyle(casilla).transform;
  const grande = Math.min(3.4, (window.innerWidth * 0.6) / hueco.width);
  const vuelo = casilla.animate([
    { transform: `translate(${x}px, ${y}px) rotate(-9deg) scale(${grande * 0.9})`, opacity: 0, offset: 0 },
    { transform: `translate(${x}px, ${y - 14}px) rotate(-5deg) scale(${grande})`, opacity: 1, offset: 0.17, easing: 'cubic-bezier(.5,0,.3,1)' },
    { transform: `translate(${x * 0.35}px, ${y * 0.35 - 46}px) rotate(6deg) scale(${1 + (grande - 1) * 0.45})`, offset: 0.45, easing: 'cubic-bezier(.4,0,.7,1)' },
    { transform: 'translate(0, 0) rotate(0deg) scale(1.1)', offset: 0.68 },
    { transform: 'translate(0, 0) rotate(0deg) scale(.93)', offset: 0.77 },
    { transform: final, offset: 0.9 },
    { transform: final, offset: 1 },
  ], { duration: 900 });
  casilla.animate([{ '--brillo': '-120%' }, { '--brillo': '-120%', offset: 0.68 }, { '--brillo': '120%' }], { duration: 900 });
  return vuelo;
}

export default function Pegada({ lead, leads, animar, visto, avisar }) {
  const caja = useRef(null);
  const debeAnimar = useRef(animar);
  const pegadas = leads.filter((l) => l.etapa === 'cierre').length;
  const completo = pegadas === leads.length;

  useEffect(() => {
    if (!debeAnimar.current) return undefined;
    const cuadro = requestAnimationFrame(() => {
      debeAnimar.current = false;
      visto();
      const casilla = caja.current.querySelector('.nueva .casilla');
      const { bottom } = casilla.getBoundingClientRect();
      if (bottom > window.innerHeight - 24) window.scrollBy(0, bottom - window.innerHeight + 90);
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) volar(casilla);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [visto]);

  return (
    <main className="ancho pegar" ref={caja}>
      <div className="logro">
        <h1 tabIndex={-1}>{completo ? '¡Álbum lleno!' : '¡Pegada!'}</h1>
        <p>{lead.persona}, de {lead.negocio}, ya está en el álbum{lead.intentos > 0 ? ', y eso que venía de las repetidas' : ''}.</p>
        <div className="acciones">
          <a className="boton primario" href="#/">Seguir con el álbum</a>
          <BotonPdf contrato={lead.contrato} avisar={avisar} />
        </div>
      </div>
      <Pagina leads={leads} nueva={lead.id} />
    </main>
  );
}
