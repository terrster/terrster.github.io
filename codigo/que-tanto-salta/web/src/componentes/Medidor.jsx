import { SALTOS } from '@salta/compartido';

// El punto del logo es el canguro: salta hasta su nivel y ahí se queda.
export default function Medidor({ nivel }) {
  const y = (n) => 270 - n * 48;
  return (
    <svg className="medidor" viewBox="0 0 420 300" role="img" aria-label={`Nivel ${nivel} de 5: ${SALTOS[nivel - 1]}`}>
      {SALTOS.map((s, i) => (
        <g key={s} className={i + 1 === nivel ? 'raya activa' : 'raya'}>
          <line x1="150" x2="420" y1={y(i + 1)} y2={y(i + 1)} />
          <text x="0" y={y(i + 1) + 5}>{s}</text>
        </g>
      ))}
      <line className="piso" x1="0" x2="420" y1="286" y2="286" />
      <ellipse className="canguro" key={nivel} cx="285" cy={y(nivel) - 15} rx="17" ry="15" style={{ '--caida': `${271 - (y(nivel) - 15)}px` }} />
    </svg>
  );
}
