// Business categories offered to the user, and what each means to the two registries:
// - nice:  Nice classes (INAPI trademarks) where a same-name mark would collide.
// - ciiu:  prefixes of the SII's 6-digit activity codes (CIIU4.CL 2012) for the same line of business.
//
// This table is the product's judgment, not data from a registry: edit it freely.
// A prefix matches every activity code that starts with it ("56" = all of division 56).
// Nice class list: https://www.wipo.int/classifications/nice/  SII codes: the SII's
// "Codigos de actividad economica" list.

export const CATEGORIES = [
  { id: 'restaurante', icon: '🍽️', short: 'Restaurante o bar', label: 'Restaurante, cafetería o bar', nice: [43, 30, 32, 33], ciiu: ['56'] },
  { id: 'alimentos', icon: '🥖', short: 'Alimentos y bebidas', label: 'Alimentos y bebidas (producción o venta)', nice: [29, 30, 31, 32, 33, 35], ciiu: ['10', '11', '4630', '4711', '4721', '4722'] },
  { id: 'cafe', icon: '☕', short: 'Café', label: 'Café (tostaduría, venta de café)', nice: [30, 43, 35], ciiu: ['1079', '4630', '4721', '56'] },
  { id: 'cerveza-vino', icon: '🍷', short: 'Cerveza, vino, licores', label: 'Cerveza, vino o licores', nice: [32, 33, 35], ciiu: ['110', '4630', '4722'] },
  { id: 'ropa', icon: '👕', short: 'Ropa y calzado', label: 'Ropa, calzado y accesorios', nice: [25, 18, 14, 35], ciiu: ['14', '15', '4641', '4771'] },
  { id: 'belleza', icon: '💇', short: 'Belleza y peluquería', label: 'Belleza, cosmética y peluquería', nice: [3, 44, 35], ciiu: ['2023', '4772', '9602'] },
  { id: 'salud', icon: '🩺', short: 'Salud', label: 'Salud, clínica o consulta médica', nice: [44, 5, 10], ciiu: ['86', '87', '4772'] },
  { id: 'farmacia', icon: '💊', short: 'Farmacia', label: 'Farmacia y productos farmacéuticos', nice: [5, 35, 44], ciiu: ['21', '4649', '4772'] },
  { id: 'software', icon: '💻', short: 'Software y apps', label: 'Software, apps y servicios digitales', nice: [9, 42, 35, 38], ciiu: ['58', '62', '63'] },
  { id: 'marketing', icon: '📣', short: 'Marketing y diseño', label: 'Publicidad, marketing y diseño', nice: [35, 41, 42], ciiu: ['73', '7410'] },
  { id: 'consultoria', icon: '💼', short: 'Consultoría', label: 'Consultoría y servicios profesionales', nice: [35, 36, 41, 42, 45], ciiu: ['69', '70', '71', '74'] },
  { id: 'legal', icon: '⚖️', short: 'Legal', label: 'Servicios legales', nice: [45, 35], ciiu: ['691'] },
  { id: 'finanzas', icon: '💳', short: 'Finanzas y pagos', label: 'Finanzas, seguros o pagos', nice: [36, 9, 35], ciiu: ['64', '65', '66'] },
  { id: 'inmobiliaria', icon: '🏠', short: 'Inmobiliaria', label: 'Inmobiliaria y arriendos', nice: [36, 37, 35], ciiu: ['68'] },
  { id: 'construccion', icon: '🏗️', short: 'Construcción', label: 'Construcción y remodelación', nice: [37, 19, 6, 42], ciiu: ['41', '42', '43'] },
  { id: 'educacion', icon: '🎓', short: 'Educación', label: 'Educación y capacitación', nice: [41, 16, 9], ciiu: ['85'] },
  { id: 'entretencion', icon: '🎭', short: 'Eventos y cultura', label: 'Eventos, entretención y cultura', nice: [41, 43, 9], ciiu: ['59', '90', '91', '93'] },
  { id: 'deporte', icon: '⚽', short: 'Deporte y fitness', label: 'Deporte y fitness', nice: [41, 28, 25, 44], ciiu: ['93', '4763', '8541'] },
  { id: 'turismo', icon: '🏔️', short: 'Turismo y hoteles', label: 'Turismo, hoteles y viajes', nice: [39, 43, 41], ciiu: ['55', '79'] },
  { id: 'transporte', icon: '🚚', short: 'Transporte y despacho', label: 'Transporte, logística y despacho', nice: [39, 12, 35], ciiu: ['49', '50', '51', '52', '53'] },
  { id: 'automotriz', icon: '🚗', short: 'Autos y talleres', label: 'Vehículos, repuestos y talleres', nice: [12, 37, 35, 4], ciiu: ['45', '2910', '2930'] },
  { id: 'hogar', icon: '🛋️', short: 'Hogar y deco', label: 'Hogar, muebles y decoración', nice: [20, 21, 24, 27, 11, 35], ciiu: ['31', '4649', '4752', '4753', '4759'] },
  { id: 'tecnologia', icon: '🔌', short: 'Electrónica', label: 'Electrónica y hardware', nice: [9, 35, 37], ciiu: ['26', '4651', '4652', '4741', '9511'] },
  { id: 'mascotas', icon: '🐾', short: 'Mascotas', label: 'Mascotas y veterinaria', nice: [31, 5, 44, 18, 35], ciiu: ['75', '1080', '4773'] },
  { id: 'agricola', icon: '🌾', short: 'Agro y pesca', label: 'Agrícola, forestal y pesca', nice: [31, 1, 44], ciiu: ['01', '02', '03'] },
  { id: 'limpieza', icon: '🧽', short: 'Aseo y mantención', label: 'Aseo, limpieza y mantención', nice: [3, 37, 21], ciiu: ['81', '2023'] },
  { id: 'juguetes', icon: '🧸', short: 'Juguetes', label: 'Juguetes y juegos', nice: [28, 9, 41], ciiu: ['3240', '4764'] },
  { id: 'joyeria', icon: '💍', short: 'Joyería', label: 'Joyería y relojería', nice: [14, 35], ciiu: ['321', '4773'] },
  { id: 'medios', icon: '📰', short: 'Medios y contenido', label: 'Medios, editorial y contenido', nice: [16, 38, 41, 9], ciiu: ['58', '59', '60', '63'] },
  { id: 'retail', icon: '🛍️', short: 'Tienda general', label: 'Tienda o comercio general (otro rubro)', nice: [35], ciiu: ['47'] },
];

export const NICE_CLASSES = Array.from({ length: 45 }, (_, i) => i + 1);

export function categoryById(id) {
  return CATEGORIES.find((c) => c.id === id) ?? null;
}

/**
 * Several categories checked at once act as one: a hit in any of their Nice classes
 * or activity codes counts as "your line of business". Ids that do not exist are
 * ignored; none left gives null.
 */
export function mergeCategories(ids) {
  const list = [...new Set(ids)].map(categoryById).filter(Boolean);
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  return {
    id: list.map((c) => c.id).join(','),
    icon: list.map((c) => c.icon).join(''),
    short: list.map((c) => c.short).join(', '),
    label: list.map((c) => c.short).join(', '),
    nice: [...new Set(list.flatMap((c) => c.nice))],
    ciiu: [...new Set(list.flatMap((c) => c.ciiu))],
    // The class each business would protect first: what a first filing usually covers.
    main: [...new Set(list.map((c) => c.nice[0]))],
  };
}

/** Nice classes worth filing first: one per business line. */
export const mainClasses = (category) => category?.main ?? (category ? [category.nice[0]] : []);

/** Does a 6-digit SII activity code belong to the category? */
export function activityInCategory(code, category) {
  const c = String(code ?? '').padStart(6, '0');
  return category.ciiu.some((prefix) => c.startsWith(prefix));
}
