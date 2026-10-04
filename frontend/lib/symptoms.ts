/**
 * Catálogo cerrado de síntomas, organizado según las clases del clasificador
 * (ver DEFAULT_CLASS_NAMES en models/app/config.py). Las etiquetas se envían
 * tal cual al backend, así que no deben contener comas.
 */
const SYMPTOMS_BY_CLASS = {
  Acne: [
    "Granos o espinillas",
    "Puntos negros o blancos",
    "Pústulas con pus",
    "Nódulos o quistes dolorosos",
    "Piel grasosa",
    "Cicatrices o marcas de granos",
  ],
  CarcinomasEpidermicos: [
    "Llaga que no cicatriza",
    "Bulto rojo o firme",
    "Lesión escamosa o con costra",
    "Superficie áspera o verrugosa",
    "Dolor o sensibilidad en la lesión",
  ],
  Lunar: [
    "Mancha o lunar pigmentado",
    "Lunar elevado o abultado",
    "Lunar de aparición reciente",
  ],
  Melanoma: [
    "Forma asimétrica",
    "Bordes irregulares",
    "Varios colores en la lesión",
    "Diámetro mayor a 6 mm",
    "Cambio de tamaño o color",
    "Sangrado o ulceración",
  ],
  Sarna: [
    "Picazón intensa",
    "Picazón que empeora de noche",
    "Erupción de pequeños granitos",
    "Líneas o surcos en la piel",
    "Lesiones entre dedos o muñecas",
    "Contacto con personas con síntomas similares",
  ],
} as const;

export const SYMPTOM_OPTIONS: readonly string[] = [
  ...new Set(Object.values(SYMPTOMS_BY_CLASS).flat()),
];

export const SYMPTOMS_SEPARATOR = ", ";
