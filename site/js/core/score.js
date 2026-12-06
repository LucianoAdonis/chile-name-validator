// Turns raw hits into a traffic light: red (stop), amber (look closer), green (nothing found).
import { activityInCategory } from './categories.js';

export const LEVEL = { green: 0, manual: 0, unknown: 1, amber: 2, red: 3 };
export const worst = (levels) => levels.reduce((a, b) => (LEVEL[b] > LEVEL[a] ? b : a), 'green');

// INAPI statuses that still protect (or may soon protect) a sign.
const LIVE_STATUSES = ['registrada', 'en tramite', 'en tramitacion', 'renovada', 'vigente'];

export function isLiveMark(mark, today = new Date()) {
  const status = (mark.status ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (!LIVE_STATUSES.some((s) => status.startsWith(s))) return false;
  if (mark.expires && status.startsWith('registrada')) {
    // A registration is good for 10 years and can be renewed; one past its date with
    // no newer record may simply be renewed under a later number, so treat it as live
    // for a 6-month grace window only.
    const grace = new Date(mark.expires);
    grace.setMonth(grace.getMonth() + 6);
    if (grace < today) return false;
  }
  return true;
}

/**
 * Rate one trademark hit.
 * mark: { similarity, classes: number[], status, expires }
 */
export function rateMark(mark, category, today = new Date()) {
  const live = isLiveMark(mark, today);
  const sameClass = category ? mark.classes.some((c) => category.nice.includes(c)) : false;
  const s = mark.similarity;
  let level = 'green';
  let reason = 'Coincidencia lejana';
  if (!live) {
    level = 'green';
    reason = 'Marca no vigente (solo referencia)';
  } else if (sameClass && s >= 0.9) {
    level = 'red';
    reason = 'Marca vigente casi idéntica en una clase de tu rubro';
  } else if (sameClass && s >= 0.78) {
    level = 'amber';
    reason = 'Marca vigente parecida en una clase de tu rubro';
  } else if (!sameClass && s >= 0.97) {
    level = 'amber';
    reason = 'Marca vigente idéntica en otro rubro (cuidado si es una marca conocida)';
  }
  return { ...mark, live, sameClass, level, reason };
}

/**
 * Rate one company hit.
 * company: { similarity, activities: string[], active }
 */
export function rateCompany(company, category) {
  const sameActivity = category ? company.activities.some((a) => activityInCategory(a, category)) : false;
  const s = company.similarity;
  let level = 'green';
  let reason = 'Coincidencia lejana';
  if (!company.active) {
    reason = 'Empresa con término de giro (solo referencia)';
  } else if (sameActivity && s >= 0.92) {
    level = 'red';
    reason = 'Empresa activa con casi el mismo nombre en tu rubro';
  } else if (sameActivity && s >= 0.8) {
    level = 'amber';
    reason = 'Empresa activa con nombre parecido en tu rubro';
  } else if (!sameActivity && s >= 0.97) {
    level = 'amber';
    reason = 'Empresa activa con el mismo nombre en otro rubro';
  }
  return { ...company, sameActivity, level, reason };
}

const ORDER = (a, b) => LEVEL[b.level] - LEVEL[a.level] || b.similarity - a.similarity;
export const sortHits = (hits) => [...hits].sort(ORDER);
