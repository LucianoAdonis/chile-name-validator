// "¿Cuánto sale?": what it costs to lock the name in, from official fees.
// INAPI: 1 UTM per class to apply, 2 UTM per class once granted, valid 10 years.
// NIC Chile: about $9.990 + IVA a year for a .cl. Empresa en un Día: free.
// The UTM changes monthly; mindicador.cl gives the current one, with a fallback.
import { mainClasses } from './core/categories.js';

const UTM_FALLBACK = { value: 72440, date: '2026-11-01' };
export const CL_DOMAIN_YEAR = 9990;
const IVA = 0.19;

let utmPromise;
export function currentUtm() {
  utmPromise ??= fetch('https://mindicador.cl/api/utm')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => ({ value: Math.round(d.serie[0].valor), date: d.serie[0].fecha.slice(0, 10) }))
    .catch(() => UTM_FALLBACK);
  return utmPromise;
}

export function estimateCosts(category, utm, clTaken) {
  const classes = mainClasses(category);
  const mark = classes.length * 3 * utm.value;
  const domain = clTaken ? 0 : Math.round(CL_DOMAIN_YEAR * (1 + IVA));
  return {
    utm,
    classes,
    items: [
      { what: 'Marca en INAPI', detail: `${classes.length} ${classes.length === 1 ? 'clase' : 'clases'} (${classes.join(', ')}) × 3 UTM, dura 10 años`, amount: mark },
      { what: 'Dominio .cl', detail: clTaken ? 'Ya está tomado: tendrías que negociarlo o usar otro' : 'Un año en NIC Chile, IVA incluido', amount: domain, unknown: clTaken },
      { what: 'Crear la empresa', detail: 'Empresa en un Día, sin notaría', amount: 0 },
    ],
    total: mark + domain,
  };
}
