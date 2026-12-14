import { BookProduct, NewsPost, PromoSlide } from '../types/store';

export const PROMO_SLIDES: PromoSlide[] = [
  {
    id: 'promo-autumn-monographs',
    eyebrow: 'Autumn Press Release · First Printing',
    headline: 'Monographs Crafted for Permanence',
    subtitle:
      'Smyth-sewn linen bindings, archival cotton paper, and small-batch architectural editions from h1 Publishing.',
    ctaLabel: 'Explore Architecture & Design',
    targetCategory: 'Architecture & Design',
    image: '/src/assets/images/promo_autumn_press_1796549210498.jpg',
  },
  {
    id: 'promo-quietude-essays',
    eyebrow: 'Critical Essays · New Translation',
    headline: 'The Art of Stillness & Form',
    subtitle:
      'Collector hardcovers set in traditional serif typography on uncoated 120gsm stock.',
    ctaLabel: 'Explore the Edition',
    targetProductId: 'h1-history-of-quietude',
    image: '/src/assets/images/promo_literary_essays_1796549210244.jpg',
  },
  {
    id: 'promo-botanical-folio',
    eyebrow: 'Archive Series · Copper-Foil Edition',
    headline: 'Plantae: Flora of the Northern Isles',
    subtitle:
      'Two hundred and forty botanical plates pressed on heavyweight cream stock with forest buckram boards.',
    ctaLabel: 'Explore Plantae',
    targetProductId: 'h1-plantae-botanical-monograph',
    image: '/src/assets/images/book_botanical_atlas_1796549212646.jpg',
  },
];

export const STUDIO_IMAGE_PRESETS = [
  {
    label: 'Structure Linen Monograph',
    url: '/src/assets/images/book_architectural_silence_1796549211742.jpg',
  },
  {
    label: 'Plantae Botanical Hardcover',
    url: '/src/assets/images/book_botanical_atlas_1796549212646.jpg',
  },
  {
    label: 'Grid Structure Type Jacket',
    url: '/src/assets/images/book_typography_craft_1796549212591.jpg',
  },
  {
    label: 'The Distant Horizon Linen',
    url: '/src/assets/images/book_coastal_chronicles_1796549213475.jpg',
  },
  {
    label: 'Civic Light Colonnade',
    url: '/src/assets/images/cover_civic_brutalist_1797168674073.jpg',
  },
  {
    label: 'Alpine Herbarium Plate',
    url: '/src/assets/images/cover_alpine_herbarium_1797168676619.jpg',
  },
  {
    label: 'Tidal Estuaries Painting',
    url: '/src/assets/images/cover_tidal_marshes_1797168675065.jpg',
  },
  {
    label: 'Bookbinding & Cotton Paper',
    url: '/src/assets/images/cover_letters_craft_1797168678538.jpg',
  },
  {
    label: 'Winter Observatory Night',
    url: '/src/assets/images/cover_winter_observatory_1797168677311.jpg',
  },
  {
    label: 'Open Essay Spread Photo',
    url: '/src/assets/images/promo_literary_essays_1796549210244.jpg',
  },
];

export interface AuthorBioMeta {
  discipline: string;
  location: string;
  bio: string;
  quote: string;
}

export const AUTHOR_BIOS: Record<string, AuthorBioMeta> = {
  'Marcus Weber': {
    discipline: 'Architectural Historian & Draughtsman',
    location: 'Zurich & Basel',
    bio: 'Marcus Weber writes on civic timber construction, poured-concrete acoustics, and daylighting across post-war European public architecture. Trained in architectural history at ETH Zurich, his monographs pair measured section drawings with long-form essays on material permanence.',
    quote:
      'Architecture reveals its discipline not in spectacle, but in the quiet weight of stone meeting winter light.',
  },
  'Elias Hoffman': {
    discipline: 'Editorial Typographer & Book Designer',
    location: 'Frankfurt & Leipzig',
    bio: 'Elias Hoffman has spent two decades designing museum catalogues, literary quarterlies, and letterpress specimens. His work investigates modular Swiss grid proportions, optical letterspacing, and the physical dialogue between ink and uncoated cotton paper.',
    quote:
      'A page grid is never a cage; it is the silent acoustics that let prose speak clearly.',
  },
  'Nadia Lindqvist': {
    discipline: 'Architectural Photographer & Essayist',
    location: 'Stockholm',
    bio: 'Nadia Lindqvist documents Nordic and Central European civic structures at dawn using medium-format film. Her books examine how concrete, brick, and oak soften with decades of civic use.',
    quote:
      'Civic buildings age honestly when light is treated as their primary structural material.',
  },
  'Isobel Harper & Jonathon Reed': {
    discipline: 'Botanical Illustrators & Naturalists',
    location: 'Edinburgh',
    bio: 'Working together for nearly two decades across Scottish and Scandinavian woodlands, Isobel Harper and Jonathon Reed combine taxonomic precision with copper-plate and lithographic field observation.',
    quote:
      'To draw a single fern frond slowly is to read twenty seasons of rainfall and frost.',
  },
  'Dr. Clara Vance': {
    discipline: 'Alpine Botanist & Archivist',
    location: 'Innsbruck',
    bio: 'Dr. Clara Vance curates high-altitude herbarium collections and researches micro-climatic flora above the European tree line. Her visual plates restore nineteenth-century botanical fieldwork for contemporary readers.',
    quote:
      'Above two thousand meters, every leaf is an argument for endurance.',
  },
  'Owen Mercer': {
    discipline: 'Coastal Ecologist & Cartographer',
    location: 'Norfolk',
    bio: 'Owen Mercer writes natural history shaped by tide tables, estuary maps, and seasonal shorebird migrations along the North Atlantic coast.',
    quote:
      'A salt marsh refuses every boundary line except the daily rhythm of the moon.',
  },
  'Julian Thornton': {
    discipline: 'Essayist & Cultural Historian',
    location: 'Oxford & Kyoto',
    bio: 'Julian Thornton writes meditative cultural criticism exploring silence, monastic reading spaces, acoustic stillness, and slow studio craftsmanship across East and West.',
    quote:
      'Quietude is not the absence of thought, but the condition in which attention becomes whole.',
  },
  'Marguerite Delacroix': {
    discipline: 'Literary Archivist & Epistolary Editor',
    location: 'Lyon',
    bio: 'Marguerite Delacroix edits correspondence and studio notebooks from independent bookbinders, punchcutters, and ceramicists working outside industrial manufacture.',
    quote:
      'What a craftsman repairs rather than replaces forms the real autobiography of a workshop.',
  },
  'Eliza Harper': {
    discipline: 'Novelist & Maritime Chronicler',
    location: 'Northumberland',
    bio: 'Eliza Harper writes atmospheric coastal fiction rooted in cartography, maritime history, and North Sea weather. Her novels linger on human memory against vast tidal horizons.',
    quote:
      'Every coastline keeps two maps: the one surveyed in ink, and the one remembered in salt.',
  },
  'Soren Lindholm': {
    discipline: 'Novelist & Former Meteorologist',
    location: 'Tromsø',
    bio: 'After spending winters at Arctic weather observatories, Soren Lindholm turned to writing literary chronicles of isolation, astronomical patience, and northern landscapes.',
    quote:
      'In the polar night, time stops moving forward and begins to deepen.',
  },
};

export const STARTER_CATALOG: BookProduct[] = [
  {
    id: 'h1-structure-architectural-monograph',
    title: 'Structure: An Architectural Monograph',
    author: 'Marcus Weber',
    publicationYear: 2026,
    publisher: 'h1 Publishing',
    description:
      'A comprehensive inquiry into timber, poured concrete, and quiet light across thirty European civic buildings. Bound in charcoal Belgian linen with a blind-debossed structural grid on the front board and Smyth-sewn signatures that open completely flat on a drafting desk.',
    regularPrice: 78,
    offerPrice: 64,
    category: 'Architecture & Design',
    images: [
      '/src/assets/images/book_architectural_silence_1796549211742.jpg',
      'plate://spread/Structure%20Monograph/Marcus%20Weber/1F2421',
      'plate://colophon/Structure%20Monograph/978-1-914820-01-4/288',
    ],
    isActive: true,
    isbn: '978-1-914820-01-4',
    format: 'Linen Hardcover · 240 x 300 mm',
    pages: 288,
  },
  {
    id: 'h1-plantae-botanical-monograph',
    title: 'Plantae: A Botanical Monograph',
    author: 'Isobel Harper & Jonathon Reed',
    publicationYear: 2026,
    publisher: 'h1 Publishing',
    description:
      'A richly engraved compendium of woodland flora, ancient oaks, and temperate ferns drawn from eighteen years of field observation. Bound in deep forest green buckram stamped in genuine copper foil with ribbon marker.',
    regularPrice: 88,
    offerPrice: 74,
    category: 'Botanical & Natural History',
    images: [
      '/src/assets/images/book_botanical_atlas_1796549212646.jpg',
      'plate://spread/Plantae%20Monograph/Harper%20%26%20Reed/1B4332',
      'plate://colophon/Plantae%20Monograph/978-1-914820-04-5/340',
    ],
    isActive: true,
    isbn: '978-1-914820-04-5',
    format: 'Copper-Foil Buckram · 230 x 310 mm',
    pages: 340,
  },
  {
    id: 'h1-grid-structure-type',
    title: 'Grid, Structure & Type',
    author: 'Elias Hoffman',
    publicationYear: 2025,
    publisher: 'h1 Publishing',
    description:
      'An authoritative visual grammar of contemporary editorial typography and proportional page geometry. Examines modular Swiss grids, optical kerning ratios, and ink-on-paper production tolerances with 180 full-bleed specimen reproductions.',
    regularPrice: 65,
    offerPrice: 52,
    category: 'Architecture & Design',
    images: [
      '/src/assets/images/book_typography_craft_1796549212591.jpg',
      'plate://spread/Grid,%20Structure%20%26%20Type/Elias%20Hoffman/1E3A5F',
      'plate://colophon/Grid%20Structure%20Type/978-1-914820-02-1/312',
    ],
    isActive: true,
    isbn: '978-1-914820-02-1',
    format: 'French-Fold Jacket · 210 x 280 mm',
    pages: 312,
  },
  {
    id: 'h1-distant-horizon',
    title: 'The Distant Horizon',
    author: 'Eliza Harper',
    publicationYear: 2026,
    publisher: 'h1 Publishing',
    description:
      'A luminous coastal novel set along a wind-swept North Sea peninsula, following a cartographer and her estranged brother as they reconstruct a lost maritime survey. Bound in slate-blue cloth with a printed cream wraparound band.',
    regularPrice: 38,
    offerPrice: 29,
    category: 'Fiction & Chronicles',
    images: [
      '/src/assets/images/book_coastal_chronicles_1796549213475.jpg',
      'plate://spread/The%20Distant%20Horizon/Eliza%20Harper/3D5361',
      'plate://colophon/The%20Distant%20Horizon/978-1-914820-09-0/304',
    ],
    isActive: true,
    isbn: '978-1-914820-09-0',
    format: 'Clothbound Belly-Band Edition · 155 x 235 mm',
    pages: 304,
  },
  {
    id: 'h1-civic-light-concrete',
    title: 'Civic Light & Brutalist Form',
    author: 'Nadia Lindqvist',
    publicationYear: 2026,
    publisher: 'h1 Publishing',
    description:
      'Archival field photography and measured section drawings documenting post-war municipal libraries, chapels, and concert halls. Printed on matte Munken Lynx stock to preserve deep shadow detail.',
    regularPrice: 72,
    offerPrice: 58,
    category: 'Architecture & Design',
    images: [
      '/src/assets/images/cover_civic_brutalist_1797168674073.jpg',
      '/src/assets/images/promo_autumn_press_1796549210498.jpg',
      'plate://colophon/Civic%20Light%20Form/978-1-914820-03-8/256',
    ],
    isActive: true,
    isbn: '978-1-914820-03-8',
    format: 'Quarter-Cloth Hardcover · 225 x 290 mm',
    pages: 256,
  },
  {
    id: 'h1-alpine-herbarium-plates',
    title: 'The Alpine Herbarium Plates',
    author: 'Dr. Clara Vance',
    publicationYear: 2025,
    publisher: 'h1 Publishing',
    description:
      'One hundred and forty high-altitude botanical specimens catalogued with Latin taxonomy, seasonal elevation charts, and hand-tinted lithographic restorations.',
    regularPrice: 68,
    offerPrice: 54,
    category: 'Botanical & Natural History',
    images: [
      '/src/assets/images/cover_alpine_herbarium_1797168676619.jpg',
      'plate://spread/Alpine%20Herbarium/Clara%20Vance/2F4F3E',
      'plate://colophon/Alpine%20Herbarium/978-1-914820-05-2/224',
    ],
    isActive: true,
    isbn: '978-1-914820-05-2',
    format: 'Embossed Linen · 200 x 270 mm',
    pages: 224,
  },
  {
    id: 'h1-tidal-ecology-estuaries',
    title: 'Tidal Ecology & Salt Marshes',
    author: 'Owen Mercer',
    publicationYear: 2025,
    publisher: 'h1 Publishing',
    description:
      'An illustrated natural history of Atlantic salt marshes, migratory shorebirds, and coastal reed beds accompanied by archival cartography and seasonal tide tables.',
    regularPrice: 58,
    offerPrice: 46,
    category: 'Botanical & Natural History',
    images: [
      '/src/assets/images/cover_tidal_marshes_1797168675065.jpg',
      'plate://spread/Tidal%20Ecology/Owen%20Mercer/354F52',
      'plate://colophon/Tidal%20Ecology/978-1-914820-06-9/198',
    ],
    isActive: true,
    isbn: '978-1-914820-06-9',
    format: 'Hardcover · 195 x 260 mm',
    pages: 198,
  },
  {
    id: 'h1-history-of-quietude',
    title: 'A History of Quietude',
    author: 'Julian Thornton',
    publicationYear: 2025,
    publisher: 'h1 Publishing',
    description:
      'Twelve meditative essays tracing silence, monastic reading rooms, and acoustic architecture from fourth-century desert hermitages to modern Japanese woodcraft studios.',
    regularPrice: 44,
    offerPrice: 36,
    category: 'Literary Essays',
    images: [
      '/src/assets/images/promo_literary_essays_1796549210244.jpg',
      'plate://spread/A%20History%20of%20Quietude/Julian%20Thornton/4A4036',
      'plate://colophon/History%20of%20Quietude/978-1-914820-07-6/216',
    ],
    isActive: true,
    isbn: '978-1-914820-07-6',
    format: 'Raw Linen Hardcover · 150 x 225 mm',
    pages: 216,
  },
  {
    id: 'h1-letters-on-craft',
    title: 'Letters on Slow Craft',
    author: 'Marguerite Delacroix',
    publicationYear: 2024,
    publisher: 'h1 Publishing',
    description:
      'Collected correspondence between bookbinders, typefounders, and ceramicists reflecting on patience, tool longevity, and tactile discipline in an accelerated century.',
    regularPrice: 42,
    offerPrice: 34,
    category: 'Literary Essays',
    images: [
      '/src/assets/images/cover_letters_craft_1797168678538.jpg',
      'plate://spread/Letters%20on%20Slow%20Craft/M.%20Delacroix/7A3E2E',
      'plate://colophon/Letters%20on%20Slow%20Craft/978-1-914820-08-3/184',
    ],
    isActive: true,
    isbn: '978-1-914820-08-3',
    format: 'Sewn Paperback · 140 x 215 mm',
    pages: 184,
  },
  {
    id: 'h1-winter-observatory',
    title: 'The Winter Observatory',
    author: 'Soren Lindholm',
    publicationYear: 2026,
    publisher: 'h1 Publishing',
    description:
      'Shortlisted for the Northern Book Prize, this atmospheric chronicle follows three astronomers overwintering in a mountain weather station as a comet crosses the polar sky.',
    regularPrice: 36,
    offerPrice: 28,
    category: 'Fiction & Chronicles',
    images: [
      '/src/assets/images/cover_winter_observatory_1797168677311.jpg',
      'plate://spread/Winter%20Observatory/Soren%20Lindholm/1F2937',
      'plate://colophon/Winter%20Observatory/978-1-914820-10-6/268',
    ],
    isActive: true,
    isbn: '978-1-914820-10-6',
    format: 'Cloth Hardcover · 150 x 230 mm',
    pages: 268,
  },
];

export const STARTER_NEWS: NewsPost[] = [
  {
    id: 'news-autumn-monograph-series',
    title: 'Autumn Printing: Structure & Civic Light Editions Arrive',
    publishedDate: '2026-12-01',
    summary:
      'Our newest linen-bound architectural monographs have completed Smyth-sewn binding and enter the h1 Publishing permanent catalogue.',
    coverImage: '/src/assets/images/promo_autumn_press_1796549210498.jpg',
    isPublished: true,
    markdownContent: `## Two New Architectural Volumes Enter the Archive

We are pleased to announce the arrival of our winter architectural printings: **Structure: An Architectural Monograph** by *Marcus Weber* and **Civic Light & Brutalist Form** by *Nadia Lindqvist*.

Printed on archival **120gsm Munken Pure** stock and cased in Belgian linen boards, both editions are designed to lie completely flat for close inspection of architectural section drawings.

### Edition Highlights
- First-printing numbered colophon on acid-free cotton paper
- Blind-debossed cover geometry and Smyth-sewn signatures
- Full monograph dossier on [Structure: An Architectural Monograph](/books/structure-an-architectural-monograph)

> "A book should hold architectural light the same way a well-proportioned room does—quietly, without ornament, and built to outlast its season."

Explore every title in the [Complete Publications Archive](/books).`,
  },
  {
    id: 'news-plantae-botanical-folio',
    title: 'New Release: Plantae — A Botanical Monograph',
    publishedDate: '2026-11-18',
    summary:
      'Two hundred and forty botanical plates pressed in deep forest green buckram stamped with copper foil.',
    coverImage: '/src/assets/images/book_botanical_atlas_1796549212646.jpg',
    isPublished: true,
    markdownContent: `## Field Plates from Eighteen Years of Botanical Study

**Plantae: A Botanical Monograph** gathers the lifelong woodland field notes and lithographic restorations of *Isobel Harper* and *Jonathon Reed*.

### Production Specifications
1. **Format:** Copper-foil stamped buckram hardcover (230 × 310 mm)
2. **Extent:** 340 pages with 240 full-plate illustrations
3. **Binding:** Smyth-sewn thread binding with woven ribbon marker

Read the full edition notes on the [Plantae Edition Page](/books/plantae-a-botanical-monograph).`,
  },
];
