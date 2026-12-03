// Model families and variants of a make page (/rc/makes/<make>/), without data: lib/data.ts re-exports them.
// A make page has one section per model family: the model's first word ("911 GT3 RS" and "911 Carrera RSR" are both
// 911s, Land Rover "Series II" and "Series III" both Series, as Wikipedia's one "Land Rover series" article) or its
// first two for a two-word name ("Land Cruiser 40", "Range Rover").
const TWO_WORDS = new Set(['land cruiser', 'fj cruiser', 'range rover', 'lancer evolution', 'el camino', 'bel air', 'karmann ghia', 'sprinter trueno',
  'monte carlo', 'caprice classic', 'corolla levin', 'mark ii', 'mark x', 'type 2', 'sport quattro', 'giulia sprint',
  'gr supra', 'gr yaris', 'gr corolla', 'power wagon', 'round hood', 'round-hood', 'round-nose', 'round-nosed', 'round-bonnet']);
export const modelFamily = (model: string) => { const w = model.split(' '); return w.length > 1 && TWO_WORDS.has(`${w[0]} ${w[1]}`.toLowerCase()) ? `${w[0]} ${w[1]}` : w[0]; };
/** The id of a model family's section on its make page ("model-land-cruiser"). */
export const familyAnchor = (family: string) => 'model-' + family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// A model's variant inside its family: the first designation after the family's words, a number right after them
// ("Defender 90", "Land Cruiser 80", "Silverado 1500"), a chassis code of letters and digits anywhere after them
// ("Skyline GT-R R34", "Silvia S13 Pandem V3", "Sprinter Trueno AE86") or a Roman numeral ("Series IIA"); a racing
// class is none ("GT-R GT500", "911 GT3"). Trims and editions after it group under it ("Defender 90 Adventure").
const VARIANT_NUMBER = /^\d{2,4}[A-Za-z]?$/, VARIANT_CODE = /^[A-Za-z]{1,3}\d{2,3}[A-Za-z]{0,2}$/, VARIANT_ROMAN = /^(?:I{1,3}A?|IV)$/;
const RACING_CLASS = /^(?:GT|GTE|GTS|LMP?|Gr|WRC|JGTC|DTM|TCR)\d/i;
/** The variant of a model in its family ("Defender 90 Adventure" -> "90"), or '' when it names none ("Defender"). */
export const modelVariant = (model: string) => {
  const rest = model.split(' ').slice(modelFamily(model).split(' ').length);
  return rest.find((w, i) => (i === 0 && (VARIANT_NUMBER.test(w) || VARIANT_ROMAN.test(w))) || (VARIANT_CODE.test(w) && !RACING_CLASS.test(w))) ?? '';
};
