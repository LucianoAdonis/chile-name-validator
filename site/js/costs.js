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
  // A hung mindicador.cl must never hold up a check: give it 3 seconds, then use the fallback.
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined;
  utmPromise ??= fetch('https://mindicador.cl/api/utm', { signal })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => ({ value: Math.round(d.serie[0].valor), date: d.serie[0].fecha.slice(0, 10) }))
    .catch(() => UTM_FALLBACK);
  return utmPromise;
}

/**
 * The steps to lock the name in, in the order that protects it best, each with its
 * official fee. The .cl and the trademark go to whoever asks first, so they come first.
 */
export function estimateCosts(category, utm, clTaken, handle) {
  const classes = mainClasses(category);
  const n = classes.length;
  const perClass = `${n} ${n === 1 ? 'clase' : 'clases'} (${classes.join(', ')})`;
  const domain = clTaken ? 0 : Math.round(CL_DOMAIN_YEAR * (1 + IVA));
  const steps = [
    {
      what: 'Inscribe el dominio .cl',
      detail: clTaken ? 'Ya está tomado: tendrías que negociarlo o elegir otro nombre.' : 'En NIC Chile, en minutos. Se lo queda quien llega primero. Un año, IVA incluido.',
      amount: domain,
      unknown: clTaken,
      link: ['NIC Chile', 'https://www.nic.cl/'],
    },
    {
      what: 'Pide la marca en INAPI',
      detail: `${perClass} × 1 UTM al presentar la solicitud, en línea.`,
      amount: n * utm.value,
      link: ['Solicitud en INAPI', 'https://www.inapi.cl/marcas/tramites/solicitud-nueva'],
    },
    {
      what: 'Crea la empresa',
      detail: 'Empresa en un Día, sin notaría. El nombre de la empresa no te da la marca.',
      amount: 0,
      link: ['Empresa en un Día', 'https://www.registrodeempresasysociedades.cl/'],
    },
    {
      what: 'Reserva las redes',
      detail: handle ? `Crea @${handle} en las redes que vayas a usar, aunque las publiques después.` : 'Crea tus cuentas aunque las publiques después.',
      amount: 0,
    },
    {
      what: 'Paga la concesión de la marca',
      detail: `Unos 4 a 6 meses después, si INAPI la aprueba: ${perClass} × 2 UTM. Dura 10 años.`,
      amount: n * 2 * utm.value,
    },
  ];
  return { utm, classes, steps, total: steps.reduce((t, s) => t + s.amount, 0) };
}
