// Business categories offered to the user, and what each means to the two registries:
// - nice:  Nice classes (INAPI trademarks) where a same-name mark would collide.
// - ciiu:  prefixes of the SII's 6-digit activity codes (CIIU4.CL 2012) for the same line of business.
//
// This table is the product's judgment, not data from a registry: edit it freely.
// A prefix matches every activity code that starts with it ("56" = all of division 56).
// Nice class list: https://www.wipo.int/classifications/nice/  SII codes: the SII's
// "Codigos de actividad economica" list.

export const CATEGORIES = [
  { id: 'restaurante', label: 'Restaurante, cafetería o bar', nice: [43, 30, 32, 33], ciiu: ['56'] },
  { id: 'alimentos', label: 'Alimentos y bebidas (producción o venta)', nice: [29, 30, 31, 32, 33, 35], ciiu: ['10', '11', '4630', '4711', '4721', '4722'] },
  { id: 'cafe', label: 'Café (tostaduría, venta de café)', nice: [30, 43, 35], ciiu: ['1079', '4630', '4721', '56'] },
  { id: 'cerveza-vino', label: 'Cerveza, vino o licores', nice: [32, 33, 35], ciiu: ['110', '4630', '4722'] },
  { id: 'ropa', label: 'Ropa, calzado y accesorios', nice: [25, 18, 14, 35], ciiu: ['14', '15', '4641', '4771'] },
  { id: 'belleza', label: 'Belleza, cosmética y peluquería', nice: [3, 44, 35], ciiu: ['2023', '4772', '9602'] },
  { id: 'salud', label: 'Salud, clínica o consulta médica', nice: [44, 5, 10], ciiu: ['86', '87', '4772'] },
  { id: 'farmacia', label: 'Farmacia y productos farmacéuticos', nice: [5, 35, 44], ciiu: ['21', '4649', '4772'] },
  { id: 'software', label: 'Software, apps y servicios digitales', nice: [9, 42, 35, 38], ciiu: ['58', '62', '63'] },
  { id: 'marketing', label: 'Publicidad, marketing y diseño', nice: [35, 41, 42], ciiu: ['73', '7410'] },
  { id: 'consultoria', label: 'Consultoría y servicios profesionales', nice: [35, 36, 41, 42, 45], ciiu: ['69', '70', '71', '74'] },
  { id: 'legal', label: 'Servicios legales', nice: [45, 35], ciiu: ['691'] },
  { id: 'finanzas', label: 'Finanzas, seguros o pagos', nice: [36, 9, 35], ciiu: ['64', '65', '66'] },
  { id: 'inmobiliaria', label: 'Inmobiliaria y arriendos', nice: [36, 37, 35], ciiu: ['68'] },
  { id: 'construccion', label: 'Construcción y remodelación', nice: [37, 19, 6, 42], ciiu: ['41', '42', '43'] },
  { id: 'educacion', label: 'Educación y capacitación', nice: [41, 16, 9], ciiu: ['85'] },
  { id: 'entretencion', label: 'Eventos, entretención y cultura', nice: [41, 43, 9], ciiu: ['59', '90', '91', '93'] },
  { id: 'deporte', label: 'Deporte y fitness', nice: [41, 28, 25, 44], ciiu: ['93', '4763', '8541'] },
  { id: 'turismo', label: 'Turismo, hoteles y viajes', nice: [39, 43, 41], ciiu: ['55', '79'] },
  { id: 'transporte', label: 'Transporte, logística y despacho', nice: [39, 12, 35], ciiu: ['49', '50', '51', '52', '53'] },
  { id: 'automotriz', label: 'Vehículos, repuestos y talleres', nice: [12, 37, 35, 4], ciiu: ['45', '2910', '2930'] },
  { id: 'hogar', label: 'Hogar, muebles y decoración', nice: [20, 21, 24, 27, 11, 35], ciiu: ['31', '4649', '4752', '4753', '4759'] },
  { id: 'tecnologia', label: 'Electrónica y hardware', nice: [9, 35, 37], ciiu: ['26', '4651', '4652', '4741', '9511'] },
  { id: 'mascotas', label: 'Mascotas y veterinaria', nice: [31, 5, 44, 18, 35], ciiu: ['75', '1080', '4773'] },
  { id: 'agricola', label: 'Agrícola, forestal y pesca', nice: [31, 1, 44], ciiu: ['01', '02', '03'] },
  { id: 'limpieza', label: 'Aseo, limpieza y mantención', nice: [3, 37, 21], ciiu: ['81', '2023'] },
  { id: 'juguetes', label: 'Juguetes y juegos', nice: [28, 9, 41], ciiu: ['3240', '4764'] },
  { id: 'joyeria', label: 'Joyería y relojería', nice: [14, 35], ciiu: ['321', '4773'] },
  { id: 'medios', label: 'Medios, editorial y contenido', nice: [16, 38, 41, 9], ciiu: ['58', '59', '60', '63'] },
  { id: 'retail', label: 'Tienda o comercio general (otro rubro)', nice: [35], ciiu: ['47'] },
];

export const NICE_CLASSES = Array.from({ length: 45 }, (_, i) => i + 1);

export function categoryById(id) {
  return CATEGORIES.find((c) => c.id === id) ?? null;
}

/** Does a 6-digit SII activity code belong to the category? */
export function activityInCategory(code, category) {
  const c = String(code ?? '').padStart(6, '0');
  return category.ciiu.some((prefix) => c.startsWith(prefix));
}
