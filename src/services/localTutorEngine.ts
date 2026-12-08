import type { Chapter, Flashcard, GradeLevel, Subject } from '../types/domain';

export interface SocraticTopic {
  id: string;
  subjectSlug: string;
  subjectName: string;
  chapterSlug: string;
  chapterTitle: string;
  topicTitle: string;
  keywords: string[];
  conceptExplanation: string;
  howToSolveHint: string;
  examTrap: string;
  guidingQuestion: string;
}

const STOP_WORDS = new Set([
  'what', 'is', 'are', 'the', 'a', 'an', 'of', 'in', 'on', 'to', 'for', 'with',
  'how', 'why', 'when', 'where', 'which', 'who', 'explain', 'tell', 'me', 'about',
  'solve', 'find', 'give', 'answer', 'please', 'can', 'you', 'help', 'this', 'that',
  'does', 'do', 'if', 'and', 'or', 'be', 'value', 'difference', 'between',
]);

export const SOCRATIC_TOPICS: SocraticTopic[] = [
  // MATHEMATICS
  {
    id: 'st-irrational',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g9-the-world-of-numbers',
    chapterTitle: 'The World of Numbers',
    topicTitle: 'Rational vs Irrational Numbers & Decimal Expansions',
    keywords: ['rational', 'irrational', 'decimal', 'terminating', 'repeating', 'non-terminating', 'pi', '√2', '√3', '√7', 'p/q', '0.6'],
    conceptExplanation:
      'A number is rational if it can be written as p/q (q ≠ 0), meaning its decimal either terminates or repeats in a block. Irrational numbers go on forever with no repeating pattern (like √2, √7, or π).',
    howToSolveHint:
      'Step 1: Simplify any square roots or fractions first (e.g. √12 / √3 simplifies to √4!). Step 2: Check if the simplified decimal stops or repeats. For p/q in lowest form, if q only has factors of 2 and 5, it terminates.',
    examTrap: '22/7 is rational (p/q form), while π is irrational! Always simplify roots before classifying.',
    guidingQuestion: 'Try simplifying your expression first — can it be written as a clean integer or fraction p/q, or does a non-perfect root remain?',
  },
  {
    id: 'st-rationalise',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g9-the-world-of-numbers',
    chapterTitle: 'The World of Numbers',
    topicTitle: 'Rationalising Denominators & Surds (x + 1/x)',
    keywords: ['rationalise', 'rationalising', 'denominator', 'conjugate', 'surd', 'x + 1/x', '1/x', '2√2', 'exponent', 'power'],
    conceptExplanation:
      'When a fraction has a square-root sum/difference in the denominator like (a + √b), we eliminate the root from the bottom by multiplying top and bottom by its conjugate (a − √b).',
    howToSolveHint:
      'Use the identity (A + B)(A − B) = A² − B². If you are finding x + 1/x, first compute 1/x using the conjugate, simplify the denominator to a plain integer, and then watch how the √ terms cancel when you add x and 1/x!',
    examTrap: 'Never split √(a + b) into √a + √b, and always flip ONLY the sign between the two terms for the conjugate.',
    guidingQuestion: 'What is the conjugate of your denominator, and what integer do you get from A² − B²?',
  },
  {
    id: 'st-polynomials',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g9-introduction-to-linear-polynomials',
    chapterTitle: 'Introduction to Linear Polynomials',
    topicTitle: 'Degree, Zeroes & Factor Theorem',
    keywords: ['polynomial', 'degree', 'zero', 'zeroes', 'factor theorem', 'remainder', 'p(x)', 'x + 1', 'x - a', 'k'],
    conceptExplanation:
      'A polynomial only has whole-number exponents (0, 1, 2, ...). By the Factor Theorem, (x − a) is a factor of p(x) if and only if plugging x = a makes p(a) = 0.',
    howToSolveHint:
      'Step 1: Set your divisor equal to zero to find the test value (for x + a = 0, test x = −a!). Step 2: Substitute that value into p(x) and set the result equal to 0 to solve for any unknown constant like k.',
    examTrap: 'Testing (x + 1) means substituting x = −1, NOT +1! Also remember x + 1/x is NOT a polynomial.',
    guidingQuestion: 'What value of x makes your divisor equal to 0? Plug that into p(x) — what equation do you get?',
  },
  {
    id: 'st-identities',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g9-exploring-algebraic-identities',
    chapterTitle: 'Exploring Algebraic Identities',
    topicTitle: 'Algebraic Identities & x³ + y³ + z³ = 3xyz',
    keywords: ['identity', 'identities', 'cube', 'x³', 'y³', 'z³', '3xyz', 'x² + 1/x²', 'expand', 'factorise'],
    conceptExplanation:
      'Algebraic identities let you evaluate big squares or cubes without brute-force arithmetic. Specifically, x³ + y³ + z³ − 3xyz = (x + y + z)(x² + y² + z² − xy − yz − zx).',
    howToSolveHint:
      'Before cubing numbers like (−12)³ + 7³ + 5³, add the three bases first: x + y + z! Whenever x + y + z = 0, the entire cube sum collapses to 3xyz. For x² + 1/x², square (x + 1/x)² and subtract 2.',
    examTrap: 'Keep negative signs attached to each base when multiplying 3 × x × y × z!',
    guidingQuestion: 'Add your three base terms together first — do they sum to 0?',
  },
  {
    id: 'st-lines',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g7-parallel-and-intersecting-lines',
    chapterTitle: 'Parallel and Intersecting Lines',
    topicTitle: 'Linear Pair, Parallel Lines, Transversals & Angle Sum',
    keywords: ['angle', 'angles', 'linear pair', 'transversal', 'parallel', 'co-interior', 'alternate', 'corresponding', 'complement', 'supplement', 'triangle', 'ratio'],
    conceptExplanation:
      'Adjacent angles on a straight line (linear pair) sum to 180°. When a transversal cuts parallel lines, corresponding and alternate interior angles are equal, while co-interior angles are supplementary (180°).',
    howToSolveHint:
      'If angles are in a ratio (like 2:3:4), label them 2k, 3k, 4k and set their sum equal to 180° (triangle) or 90° (complementary). For co-interior angles, subtract the known angle from 180°.',
    examTrap: 'Corresponding angles are equal ONLY if the lines are parallel — never assume parallelism unless stated!',
    guidingQuestion: 'Are the angles in your problem supplementary (sum = 180°), complementary (sum = 90°), or equal?',
  },

  // BIOLOGY
  {
    id: 'st-meristem',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-tissues-in-action',
    chapterTitle: 'Tissues in Action',
    topicTitle: 'Plant Meristematic Tissues (Apical, Lateral, Intercalary)',
    keywords: ['meristem', 'meristematic', 'apical', 'lateral', 'cambium', 'intercalary', 'vacuole', 'vacuoles', 'girth', 'tip', 'plant growth'],
    conceptExplanation:
      'Meristematic tissues are actively dividing plant cells located at growth zones: Apical (root/shoot tips → length), Lateral/Cambium (stem sides → girth/thickness), and Intercalary (node/leaf bases).',
    howToSolveHint:
      'Ask: WHERE is the growth happening? Tip = Apical, Thickness/Girth = Lateral, Node/Internode = Intercalary. And why no vacuoles? Think about what vacuoles store vs what a rapidly dividing cell needs.',
    examTrap: 'Meristematic cells lack vacuoles because vacuoles store reserve fluids and get in the way of rapid mitosis!',
    guidingQuestion: 'Is your question asking about plant length, thickness (girth), or why dividing cells skip storage vacuoles?',
  },
  {
    id: 'st-permanent-plant',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-tissues-in-action',
    chapterTitle: 'Tissues in Action',
    topicTitle: 'Simple & Complex Plant Tissues (Parenchyma, Collenchyma, Sclerenchyma, Xylem, Phloem)',
    keywords: ['parenchyma', 'collenchyma', 'sclerenchyma', 'xylem', 'phloem', 'coconut', 'husk', 'tendril', 'flexible', 'lignin', 'aerenchyma', 'chlorenchyma', 'vascular'],
    conceptExplanation:
      'Simple permanent tissues do specialized jobs: Parenchyma (living, thin-walled storage), Collenchyma (living, flexible corner-thickened support for bending), and Sclerenchyma (dead, thick lignified walls for hardness). Complex tissues Xylem (water up) and Phloem (food both ways) handle transport.',
    howToSolveHint:
      'Match the clue to the wall type: Soft storage = Parenchyma; Flexible bending without snapping = Collenchyma; Hard/stiff dead fibres like coconut husk = Sclerenchyma.',
    examTrap: 'Students mix up Collenchyma (living & flexible) with Sclerenchyma (dead & rigid/lignified).',
    guidingQuestion: 'Check whether the plant part in your question needs to bend flexibly or stay rock-hard — which tissue matches that job?',
  },
  {
    id: 'st-animal-tissues',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-tissues-in-action',
    chapterTitle: 'Tissues in Action',
    topicTitle: 'Animal Tissues: Epithelial, Connective (Tendon/Ligament) & Muscular',
    keywords: ['tissue', 'tissues', 'tendon', 'ligament', 'cartilage', 'bone', 'blood', 'cardiac', 'striated', 'smooth', 'muscle', 'epithelium', 'squamous', 'neuron', 'connective'],
    conceptExplanation:
      'Animal tissues fall into 4 families: Epithelial (lining/protection), Connective (linking/support like Blood, Bone, Cartilage, Tendon, Ligament), Muscular (movement: Striated voluntary, Smooth involuntary, Cardiac heart), and Nervous (neurons).',
    howToSolveHint:
      'Use two memory anchors: (1) "L-B-B" = Ligament binds Bone to Bone, while Tendon ties Muscle to Bone. (2) Cardiac muscle = cylindrical + branched + uninucleate + involuntary + never tires.',
    examTrap: 'Tendon vs Ligament is one of the most tested Class 9 traps, and Cardiac is the ONLY branched involuntary striated muscle!',
    guidingQuestion: 'Identify what is being connected or moved in your question — is it bone-to-bone, muscle-to-bone, or the heart?',
  },
  {
    id: 'st-osmosis',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-cell-building-block-of-life',
    chapterTitle: 'Cell: The Building Block of Life',
    topicTitle: 'Osmosis, Hypotonic / Isotonic / Hypertonic Solutions',
    keywords: ['osmosis', 'hypotonic', 'isotonic', 'hypertonic', 'raisin', 'endosmosis', 'exosmosis', 'plasmolysis', 'membrane', 'swell', 'shrink'],
    conceptExplanation:
      'Osmosis is water moving across a selectively permeable membrane from higher water concentration (dilute) to lower water concentration (concentrated).',
    howToSolveHint:
      'Ask: Where is MORE pure water — inside the cell or outside in the solution? Water always flows from high water → low water. Outside dilute (hypotonic) = water enters → swells. Outside concentrated (hypertonic) = water leaves → shrinks.',
    examTrap: 'Plant cells do NOT burst in hypotonic water because their rigid cellulose cell wall pushes back!',
    guidingQuestion: 'Compare the outside solution to the cell interior: does the outside have more water or more dissolved sugar/salt?',
  },
  {
    id: 'st-organelles',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-cell-building-block-of-life',
    chapterTitle: 'Cell: The Building Block of Life',
    topicTitle: 'Cell Organelles (Mitochondria, Lysosomes, Plastids, Golgi, Prokaryotes)',
    keywords: ['cell', 'organelle', 'mitochondria', 'lysosome', 'suicide bag', 'plastid', 'chloroplast', 'golgi', 'atp', 'dna', 'ribosome', 'prokaryote', 'eukaryote', 'nucleoid'],
    conceptExplanation:
      'Eukaryotic cells divide labour across organelles: Mitochondria (ATP powerhouse), Lysosomes (digestive "suicide bags"), Golgi (packaging & lysosome synthesis), and Plastids (photosynthesis/storage in plants).',
    howToSolveHint:
      'Look for the signature clue: Power/ATP = Mitochondria; Cleaning/digestion = Lysosome; Packaging = Golgi; Own DNA & ribosomes = BOTH Mitochondria AND Plastids!',
    examTrap: 'Don’t forget BOTH mitochondria and plastids carry their own circular DNA and 70S-type ribosomes.',
    guidingQuestion: 'Which specific cell job (energy, digestion, packaging, or DNA) is your question pointing to?',
  },
  {
    id: 'st-food-resources',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-earth-as-a-system-energy-matter-life',
    chapterTitle: 'Earth as a System: Energy, Matter, and Life',
    topicTitle: 'Crop Improvement, Manure vs Fertilisers & Animal Husbandry',
    keywords: ['crop', 'kharif', 'rabi', 'manure', 'fertiliser', 'fertilizer', 'irrigation', 'poultry', 'broiler', 'layer', 'apiculture', 'beekeeping', 'fish', 'composite', 'food resources'],
    conceptExplanation:
      'Higher food yield comes from Crop Variety Improvement (hybridisation), Crop Production Management (organic manure improves soil texture; NPK fertilisers supply quick nutrients; Kharif = June–Oct, Rabi = Nov–April), and Animal Husbandry (cattle, layers vs broilers, composite fish culture, Apis beekeeping).',
    howToSolveHint:
      'Group the question: Season (Kharif/Rabi), Nutrients (16 essential elements: 6 macro + 7 micro from soil), Cropping pattern (mixed vs inter-cropping vs rotation), or Livestock breed goal (Jersey/Brown Swiss milk vs Leghorn egg layers).',
    examTrap: 'Inter-cropping grows two crops in definite row patterns, whereas mixed cropping mixes seeds without rows!',
    guidingQuestion: 'Which agricultural lever is your doubt about — crop season, manure vs fertiliser, cropping pattern, or livestock?',
  },
  {
    id: 'st-reproduction',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g10-how-do-organisms-reproduce',
    chapterTitle: 'How do Organisms Reproduce?',
    topicTitle: 'Asexual & Sexual Reproduction, Pollination, Fertilisation & Reproductive Health',
    keywords: ['reproduction', 'reproduce', 'asexual', 'sexual', 'fission', 'budding', 'hydra', 'amoeba', 'fragmentation', 'spore', 'vegetative', 'pollination', 'fertilisation', 'fertilization', 'ovary', 'ovule', 'sperm', 'ovum', 'zygote', 'placenta', 'menstruation', 'metamorphosis', 'adolescence', 'puberty'],
    conceptExplanation:
      'Asexual reproduction creates near-identical offspring from one parent (binary fission in Amoeba, budding in Hydra/yeast, vegetative propagation in plants). Sexual reproduction fuses male and female gametes (fertilisation) into a zygote, introducing helpful variation.',
    howToSolveHint:
      'Break it down by organism: Single-cell/Yeast/Hydra = Asexual mode; Plants = Pollination (anther → stigma) then ovule → seed & ovary → fruit; Humans/Animals = Internal vs External fertilisation, embryo/placenta nourishment, and endocrine hormones at puberty.',
    examTrap: 'After fertilisation in flowers, the OVULE forms the seed and the OVARY forms the fruit (students often swap them!).',
    guidingQuestion: 'Is your question focused on asexual modes (fission/budding/vegetative), flower pollination, or human/animal fertilisation?',
  },

  // PHYSICS
  {
    id: 'st-motion',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g9-describing-motion-around-us',
    chapterTitle: 'Describing Motion Around Us',
    topicTitle: 'Distance vs Displacement, Speed/Velocity & Equations of Motion',
    keywords: ['motion', 'distance', 'displacement', 'speed', 'velocity', 'acceleration', 'v-t', 'graph', 'km/h', 'm/s', 'circular', 'u', 'v = u + at', 'equations'],
    conceptExplanation:
      'Distance is total path length (always > 0 if moving); Displacement is shortest straight-line change from start to finish (0 if you return to start!). Acceleration is rate of change of velocity: a = (v − u)/t.',
    howToSolveHint:
      'Step 1: Convert any km/h speeds to m/s by multiplying by 5/18! Step 2: List Given values (u, v, a, t, s). Step 3: Pick from v = u + at, s = ut + ½at², or v² − u² = 2as. On a v-t graph, slope = acceleration and area = displacement.',
    examTrap: 'Forgetting to convert km/h into m/s (× 5/18) is the #1 numerical mistake in Motion!',
    guidingQuestion: 'List your u, v, and t in m/s and seconds first — which of the 3 equations fits your unknowns?',
  },

  // CHEMISTRY
  {
    id: 'st-matter',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g8-particulate-nature-of-matter',
    chapterTitle: 'Particulate Nature of Matter',
    topicTitle: 'States of Matter, Kelvin Scale, Latent Heat & Evaporation',
    keywords: ['matter', 'kelvin', 'celsius', 'latent heat', 'evaporation', 'boiling', 'humidity', 'acetone', 'cooling', 'sublimation', 'melting', 'steam', 'ice'],
    conceptExplanation:
      'Matter particles attract each other and are always moving. During phase changes (ice melting at 0°C, water boiling at 100°C), temperature pauses because heat goes into breaking particle attractions (Latent Heat). Evaporation is a surface cooling effect.',
    howToSolveHint:
      'For temperature conversions: T(K) = t(°C) + 273. For evaporation rate: higher surface area, temperature, and wind speed INCREASE it, while higher humidity DECREASES it.',
    examTrap: 'Steam at 100°C has MORE energy than boiling water at 100°C due to latent heat of vaporization!',
    guidingQuestion: 'Is your question about converting °C ↔ K, latent heat during a state change, or what speeds up/slows evaporation?',
  },

  // SOCIAL SCIENCE
  {
    id: 'st-french-rev',
    subjectSlug: 'social-science',
    subjectName: 'Social Science',
    chapterSlug: 'g10-rise-of-nationalism-europe',
    chapterTitle: 'History: The Rise of Nationalism in Europe',
    topicTitle: 'Three Estates, Bastille 1789 & Reign of Terror',
    keywords: ['french', 'revolution', 'estate', 'estates', 'bastille', 'tithe', 'taille', 'jacobin', 'robespierre', 'reign of terror', 'guillotine', 'locke', '1789'],
    conceptExplanation:
      'Pre-1789 France had 3 Estates: Clergy (1st) and Nobility (2nd) paid no direct taxes, while the 3rd Estate paid Taille (state tax) and Tithe (church tax). After storming the Bastille (14 July 1789), Jacobins led by Robespierre later ran the Reign of Terror (1793–94).',
    howToSolveHint:
      'Match the keyword: Tax burden = 3rd Estate; Guillotine / Reign of Terror = Robespierre & Jacobins; Two Treatises of Government = John Locke.',
    examTrap: 'Women were classed as "passive citizens" in the 1791 Constitution and won voting rights in France only in 1946.',
    guidingQuestion: 'Which phase of the revolution is your question about — the Old Regime Estates, 1789 Bastille, or 1793–94 Jacobins?',
  },
  {
    id: 'st-india-geo',
    subjectSlug: 'social-science',
    subjectName: 'Social Science',
    chapterSlug: 'g6-locating-places-on-the-earth',
    chapterTitle: 'Locating Places on the Earth',
    topicTitle: 'Latitudes, Longitudes, Tropic of Cancer & 82°30′E Meridian',
    keywords: ['india', 'meridian', '82°30', 'ist', 'mirzapur', 'tropic of cancer', '23°30', 'latitude', 'longitude', 'gujarat', 'arunachal', 'time lag'],
    conceptExplanation:
      'India lies in the Northern & Eastern Hemispheres (8°4′N–37°6′N, 68°7′E–97°25′E). The Tropic of Cancer (23°30′N) splits India roughly in half, while 82°30′E (Mirzapur, UP) sets Indian Standard Time (GMT + 5:30).',
    howToSolveHint:
      'Because Gujarat to Arunachal spans ~30° of longitude (and 15° = 1 hour), there is a 2-hour solar lag — so 82°30′E (divisible by 7°30′) sits centrally to keep one clock across India.',
    examTrap: 'India is the 7th largest country in area (~2.4% of world land area).',
    guidingQuestion: 'Check whether your question asks about the North-South divider (latitude) or the clock-time line (longitude)!',
  },

  // ENGLISH
  {
    id: 'st-kaveri-u1',
    subjectSlug: 'english',
    subjectName: 'English',
    chapterSlug: 'g9-kaveri-unit-1-literacy-heritage',
    chapterTitle: 'Unit 1: Literacy, Identity & Heritage (Kaveri)',
    topicTitle: 'Kaveri — How I Taught My Grandmother to Read & Nine Gold Medals',
    keywords: ['kaveri', 'krishtakka', 'avva', 'sudha murty', 'kashi yatre', 'bharat our land', 'pot maker', 'vitamin-m', 'shiuli', 'tagore', 'nine gold medals'],
    conceptExplanation:
      'In Class 9 Kaveri, "How I Taught My Grandmother to Read" (Sudha Murty) celebrates lifelong literacy as 62-year-old Avva learns Kannada to read Kashi Yatre independently and honours her granddaughter as Guru. "Nine Gold Medals" shows empathy triumphing over solo victory.',
    howToSolveHint:
      'Focus on character transformation and sensory imagery (Tagore’s shiuli flower scent, lullaby tune, and blue sky; Avva’s determination before Saraswati Pooja).',
    examTrap: 'Avva touched her young granddaughter’s feet out of reverence for her TEACHER (Guru), reversing traditional age custom!',
    guidingQuestion: 'What emotional moment sparked Avva’s determination — or which sensory image anchors the poem?',
  },
  {
    id: 'st-grammar',
    subjectSlug: 'english',
    subjectName: 'English',
    chapterSlug: 'g9-grammar-tenses',
    chapterTitle: 'Grammar: Tenses & Sequence of Time',
    topicTitle: 'Subject-Verb Concord, Tenses & Modals',
    keywords: ['tense', 'tenses', 'modal', 'modals', 'concord', 'verb', 'each', 'neither', 'either', 'will have', 'by next', 'must', 'grammar'],
    conceptExplanation:
      'Subject-Verb Concord ensures singular subjects take singular verbs ("Each/Everyone/Neither of..." → singular verb!). Future Perfect ("will have + V3") describes an action completed BEFORE a future deadline ("by next week").',
    howToSolveHint:
      'Ignore the plural noun inside "of the ___" after "Each of" or "Neither of" — match the verb to "Each/Neither" (singular!). For time phrases like "By next week", ask: will it already be finished by that point?',
    examTrap: 'Students mistakenly pick "were/are" because of the plural noun right before the blank in "Each of the students ___".',
    guidingQuestion: 'In your sentence, what is the TRUE subject word (e.g. Each/Neither), or what time clue tells you when the action finishes?',
  },
  // GRADES 6, 7, 8 & 10 NEW NCERT TOPICS
  {
    id: 'st-patterns-g6',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g6-patterns-in-mathematics',
    chapterTitle: 'Patterns in Mathematics (Ganita Prakash)',
    topicTitle: 'Triangular & Square Number Sequences',
    keywords: ['triangular', 'square number', 'odd sum', 'ganita prakash', 'virahanka', 'pattern', 'sequence'],
    conceptExplanation:
      'Adding consecutive odd numbers from 1 builds square numbers (1 + 3 + 5 = 3^2 = 9). Triangular numbers (1, 3, 6, 10, 15) grow by adding +2, +3, +4, +5 each step.',
    howToSolveHint:
      'Count how many consecutive odd numbers are being added starting at 1 — n odd numbers always sum to n^2. Adding two adjacent triangular numbers also gives a square!',
    examTrap: 'Check whether the odd sum starts from 1; if 1 is missing, subtract 1 from n^2.',
    guidingQuestion: 'How many consecutive odd numbers from 1 are in your sum — what is n^2?',
  },
  {
    id: 'st-magnets-curiosity',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g6-exploring-magnets',
    chapterTitle: 'Exploring Magnets',
    topicTitle: 'Magnetic Poles, Repulsion & Parallax',
    keywords: ['magnet', 'magnetic', 'compass', 'repulsion', 'north pole', 'south pole', 'parallax', 'periodic'],
    conceptExplanation:
      'Magnets attract iron, nickel, and cobalt, align North-South when freely suspended, and always keep N and S poles in pairs. Like poles repel while opposite poles attract.',
    howToSolveHint:
      'Remember attraction can occur with an unmagnetised iron bar too, so only REPULSION proves two objects are both magnets.',
    examTrap: 'Cutting a magnet in half does not isolate a single pole — each half becomes a complete magnet with N and S.',
    guidingQuestion: 'If object A pulls object B at both ends, is B necessarily a magnet or plain magnetic iron?',
  },
  {
    id: 'st-baudhayana-g8',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g8-baudhayana-pythagoras-theorem',
    chapterTitle: 'The Baudhayana-Pythagoras Theorem',
    topicTitle: 'Baudhayana Theorem & Power Play Exponents',
    keywords: ['baudhayana', 'pythagoras', 'triplet', '1729', 'hardy', 'cube', 'exponent', 'pressure', 'pascal'],
    conceptExplanation:
      'In a right triangle, the square on the hypotenuse equals the sum of squares on the other two sides (c^2 = a^2 + b^2). Negative exponents mean reciprocals: a^(-n) = 1/a^n.',
    howToSolveHint:
      'Identify the longest side (opposite the 90-degree angle) as c, square the known sides, and add or subtract carefully before taking the square root.',
    examTrap: 'Never forget that a^0 = 1 (not 0), and (a + b)^2 includes +2ab!',
    guidingQuestion: 'Which side in your right triangle sits opposite the 90-degree angle?',
  },
  {
    id: 'st-quadratics-ap-g10',
    subjectSlug: 'mathematics',
    subjectName: 'Mathematics',
    chapterSlug: 'g10-quadratic-equations',
    chapterTitle: 'Quadratic Equations',
    topicTitle: 'Quadratic Discriminant, AP & Trigonometry',
    keywords: ['discriminant', 'quadratic', 'roots', 'arithmetic progression', 'ap', 'trigonometry', 'sin', 'cos', 'tan', 'sec', 'hcf', 'lcm'],
    conceptExplanation:
      'For ax^2 + bx + c = 0, discriminant D = b^2 - 4ac tells root nature (D > 0 two real, D = 0 equal, D < 0 none). In an AP, a_n = a + (n - 1)d. Fundamental trig identity: sin^2 A + cos^2 A = 1.',
    howToSolveHint:
      'Write a, b, c (or first term a and common difference d = a2 - a1) with their exact signs first, then plug into D = b^2 - 4ac or a_n = a + (n - 1)d.',
    examTrap: 'For HCF x LCM = product of numbers, that identity ONLY holds for TWO numbers, not three!',
    guidingQuestion: 'Write down the exact values of a, b, and c (with +/- signs) — what is b^2 - 4ac?',
  },
  {
    id: 'st-life-optics-ohm-g10',
    subjectSlug: 'science',
    subjectName: 'Science',
    chapterSlug: 'g10-electricity',
    chapterTitle: 'Electricity',
    topicTitle: 'Mirror/Lens Formula, Power (Dioptre) & Ohm’s Law',
    keywords: ['ohm', 'resistance', 'parallel', 'series', 'lens', 'mirror', 'dioptre', 'focal', 'myopia', 'fleming', 'nephron', 'double circulation', 'ph', 'carbon', 'redox'],
    conceptExplanation:
      'Mirror formula: 1/f = 1/v + 1/u; Lens formula: 1/f = 1/v - 1/u; Lens Power P = 1/f (f in metres). In circuits, V = IR, series adds resistances (R1 + R2), parallel adds reciprocals (1/R1 + 1/R2).',
    howToSolveHint:
      'Convert focal length to METRES before finding Dioptres, apply the Cartesian sign (u negative, concave f negative, convex f positive), or identify series vs parallel loops first.',
    examTrap: 'Never mix up + in the mirror formula vs - in the lens formula, or forget cm-to-m conversion for Dioptre!',
    guidingQuestion: 'Is your optical element a mirror or a lens, and what sign does its focal length carry?',
  },
  {
    id: 'st-ai-it-g9',
    subjectSlug: 'ai-it',
    subjectName: 'AI & IT',
    chapterSlug: 'g9-ai-project-cycle-ethics',
    chapterTitle: 'AI Project Cycle, Python, Writer, Calc & Impress',
    topicTitle: '4Ws Canvas, Neural Nets, Python, Mail Merge & $A$1 Referencing',
    keywords: ['ai', '4ws', 'project cycle', 'nlp', 'computer vision', 'neural', 'python', 'range', 'mail merge', 'calc', 'impress', 'slide master', 'transition', '$a$1', 'count'],
    conceptExplanation:
      'AI spans 3 domains (Data Science, Computer Vision, NLP) and follows Problem Scoping (4Ws: Who/What/Where/Why) → Acquisition → Exploration → Modelling → Evaluation. In IT (402), Mail Merge needs Main Document + Data Source, Calc formulas start with `=` and `$A$1` locks both row and column, and Impress separates Transitions (between slides) from Animations (objects).',
    howToSolveHint:
      'Check if the question asks about AI input domains, Python indexing (`range(a, b)` stops at b - 1, `input()` returns `str`), or LibreOffice Writer/Calc/Impress rules (`$`, `Ctrl+H`, `F5`).',
    examTrap: 'In Python `range(1, 5)` stops at 4 (NEVER 5); in Calc `=COUNT()` counts ONLY numeric cells!',
    guidingQuestion: 'Which exact tool or stage (4Ws, Python range, Mail Merge, Calc `$A$1`, or Impress) does your question focus on?',
  },
  {
    id: 'st-employability-g9',
    subjectSlug: 'employability-skills',
    subjectName: 'Employability Skills',
    chapterSlug: 'g9-emp-communication-skills',
    chapterTitle: 'Employability Skills – I (Units 1–5)',
    topicTitle: '7 Cs Communication, Self-Management, ICT RAM/ROM, Entrepreneurship & Green Skills',
    keywords: ['employability', '7 cs', 'feedback', 'communication', 'hygiene', 'confidence', 'ict', 'ram', 'rom', 'bcc', 'cc', 'phishing', 'entrepreneur', 'hybrid', 'green skills', 'reduce'],
    conceptExplanation:
      'Employability Skills covers 5 NCERT units: (1) Communication Cycle completed by Feedback + 7 Cs + 55/38/7 non-verbal split; (2) Self-Management (Care-Wash-Avoid hygiene, Interests vs Abilities); (3) ICT (ALU/CU, volatile RAM vs non-volatile ROM, CC vs hidden BCC); (4) Entrepreneurship (Service/Manufacturing/Hybrid businesses & myths); (5) Green Skills (Reduce > Reuse > Recycle & Green Jobs).',
    howToSolveHint:
      'Identify the unit first: Feedback completes communication, BCC hides recipients, Hybrid mixes goods + service (like a restaurant), and Reduce always beats Recycle!',
    examTrap: 'Chrome is a Web Browser whereas Google is a Search Engine; and Feedback (not Encoding) completes the Communication Cycle!',
    guidingQuestion: 'Which of the 5 Employability Units (Communication, Self-Management, ICT, Entrepreneurship, or Green Skills) matches this question?',
  },
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s√²³°′/+-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatchScore(qLower: string, tokenSet: Set<string>, kw: string): number {
  const cleanKw = kw.toLowerCase().trim();
  if (!cleanKw) return 0;
  if (cleanKw.includes(' ')) {
    return qLower.includes(cleanKw) ? 10 : 0;
  }
  if (tokenSet.has(cleanKw)) {
    return cleanKw.length >= 4 ? 7 : 6;
  }
  // Word-boundary check only (never bare substring like 'ph' inside 'phloem' or 'at' inside 'rate')
  const boundaryRe = new RegExp(`(^|[^a-z0-9])${escapeRegExp(cleanKw)}([^a-z0-9]|$)`, 'i');
  if (boundaryRe.test(qLower)) {
    return cleanKw.length >= 4 ? 7 : 6;
  }
  return 0;
}

export interface SocraticTutorResponse {
  answer: string;
  matchedTopic?: string;
  chapterLink?: string;
}

export function runLocalSocraticTutor(params: {
  question: string;
  selectedSubjectName: string;
  mode: 'explain' | 'solve' | 'quiz';
  userGrade?: GradeLevel;
  chapterId?: string;
  chapterTitle?: string;
  subjects: Subject[];
  chapters: Chapter[];
  flashcards: Flashcard[];
}): SocraticTutorResponse {
  const qLower = params.question.toLowerCase().trim();
  const tokens = tokenize(params.question);
  const tokenSet = new Set(tokens);
  const subById = new Map(params.subjects.map((s) => [s.id, s]));

  // Check if a specific chapter is anchored (e.g. Quiz Hint or ?chapter=...)
  const explicitChapter =
    (params.chapterId ? params.chapters.find((c) => c.id === params.chapterId) : undefined) ||
    (params.chapterTitle
      ? params.chapters.find(
          (c) =>
            c.title.toLowerCase() === params.chapterTitle!.toLowerCase() &&
            (!params.userGrade || c.grade === params.userGrade)
        )
      : undefined);

  // 1. Score curated Socratic Topics with word-boundary / token precision
  const selectedSubLower = params.selectedSubjectName.toLowerCase();
  const scoredTopics = SOCRATIC_TOPICS.map((topic) => {
    let keywordScore = 0;
    for (const kw of topic.keywords) {
      keywordScore += keywordMatchScore(qLower, tokenSet, kw);
    }
    if (keywordScore === 0) return { topic, keywordScore: 0, totalScore: 0 };

    const sameSubject =
      selectedSubLower === 'cbse ncert' ||
      topic.subjectName.toLowerCase() === selectedSubLower ||
      (explicitChapter && subById.get(explicitChapter.subject_id)?.name.toLowerCase() === topic.subjectName.toLowerCase());
    const chapterMatchBonus =
      explicitChapter && explicitChapter.slug === topic.chapterSlug ? 12 : 0;
    const totalScore = keywordScore + (sameSubject ? 4 : -6) + chapterMatchBonus;
    return { topic, keywordScore, totalScore, sameSubject };
  })
    .filter((item) => item.keywordScore > 0 && item.totalScore >= 6)
    .sort((a, b) => b.totalScore - a.totalScore);

  const topCandidate = scoredTopics[0] ?? null;

  // When anchored to an explicit chapter (like Practice Quiz "Need a Hint?"), only use a curated topic
  // if it belongs to that exact chapter; otherwise fall directly to that chapter's own concept notes.
  const allowCuratedTopic =
    topCandidate &&
    (!explicitChapter || topCandidate.topic.chapterSlug === explicitChapter.slug);

  const bestTopic = allowCuratedTopic ? topCandidate.topic : null;
  const secondTopic =
    allowCuratedTopic &&
    scoredTopics[1] &&
    scoredTopics[1].keywordScore >= 10 &&
    scoredTopics[1].topic.id !== bestTopic?.id &&
    scoredTopics[1].topic.subjectName === bestTopic?.subjectName
      ? scoredTopics[1].topic
      : null;

  if (bestTopic) {
    // Resolve the chapter slug dynamically for the student's active grade when available
    const topicSub = params.subjects.find(
      (s) => s.slug === bestTopic.subjectSlug || s.name.toLowerCase() === bestTopic.subjectName.toLowerCase()
    );
    const activeGradeChapters = params.userGrade
      ? params.chapters.filter((c) => c.grade === params.userGrade)
      : params.chapters;
    const topicKeywordsForGrade = tokenize(`${bestTopic.chapterTitle} ${bestTopic.topicTitle}`);
    const bestGradeTitleMatch =
      topicSub && params.userGrade
        ? activeGradeChapters
            .filter((c) => c.subject_id === topicSub.id)
            .map((c) => {
              const hay = `${c.title} ${c.summary}`.toLowerCase();
              let hits = 0;
              for (const tok of topicKeywordsForGrade) {
                if (tok.length >= 4 && hay.includes(tok)) hits++;
              }
              return { c, hits };
            })
            .sort((a, b) => b.hits - a.hits)[0]
        : undefined;

    const gradeAdjustedChapter =
      (explicitChapter && explicitChapter.slug === bestTopic.chapterSlug ? explicitChapter : undefined) ||
      activeGradeChapters.find((c) => c.slug === bestTopic.chapterSlug) ||
      (bestGradeTitleMatch && bestGradeTitleMatch.hits > 0 ? bestGradeTitleMatch.c : undefined) ||
      params.chapters.find((c) => c.slug === bestTopic.chapterSlug);
    const chapterLink = gradeAdjustedChapter
      ? `/subjects/${topicSub?.slug || bestTopic.subjectSlug}/${gradeAdjustedChapter.slug}`
      : `/subjects/${bestTopic.subjectSlug}/${bestTopic.chapterSlug}`;

    if (secondTopic) {
      return {
        matchedTopic: `${bestTopic.topicTitle} + ${secondTopic.topicTitle}`,
        chapterLink,
        answer: [
          `Part 1 (${bestTopic.topicTitle}):`,
          `• What It Means: ${bestTopic.conceptExplanation}`,
          `• Exam Trap: ${bestTopic.examTrap}`,
          '',
          `Part 2 (${secondTopic.topicTitle}):`,
          `• What It Means: ${secondTopic.conceptExplanation}`,
          `• Exam Trap: ${secondTopic.examTrap}`,
          '',
          `Check Yourself: ${bestTopic.guidingQuestion} Also: ${secondTopic.guidingQuestion}`,
        ].join('\n'),
      };
    }

    if (params.mode === 'quiz') {
      return {
        matchedTopic: bestTopic.topicTitle,
        chapterLink,
        answer: [
          `Topic: ${bestTopic.subjectName} · ${bestTopic.chapterTitle} — ${bestTopic.topicTitle}`,
          '',
          `Before I give anything away, test yourself with this concept check:`,
          `• Core Rule: ${bestTopic.conceptExplanation}`,
          `• Watch Out (Exam Trap): ${bestTopic.examTrap}`,
          '',
          `Your Challenge: ${bestTopic.guidingQuestion}`,
        ].join('\n'),
      };
    }

    if (params.mode === 'solve') {
      return {
        matchedTopic: bestTopic.topicTitle,
        chapterLink,
        answer: [
          `1-on-1 Coaching (${bestTopic.subjectName} · ${bestTopic.chapterTitle})`,
          `I won’t spoil the final answer — here is how to solve it yourself:`,
          '',
          `• Concept Behind It: ${bestTopic.conceptExplanation}`,
          `• Step-by-Step Method: ${bestTopic.howToSolveHint}`,
          `• Exam Trap to Avoid: ${bestTopic.examTrap}`,
          '',
          `Your Turn: ${bestTopic.guidingQuestion}`,
        ].join('\n'),
      };
    }

    return {
      matchedTopic: bestTopic.topicTitle,
      chapterLink,
      answer: [
        `Topic: ${bestTopic.subjectName} · ${bestTopic.chapterTitle} — ${bestTopic.topicTitle}`,
        '',
        `• What It Means: ${bestTopic.conceptExplanation}`,
        `• How to Apply It: ${bestTopic.howToSolveHint}`,
        `• CBSE Exam Trap: ${bestTopic.examTrap}`,
        '',
        `Check Yourself: ${bestTopic.guidingQuestion}`,
      ].join('\n'),
    };
  }

  // 2. Chapter-grounded / Fallback search across Chapters & Concept Notes
  let chosenChapter: Chapter | null = explicitChapter ?? null;
  let bestChapterScore = chosenChapter ? 10 : 0;

  if (!chosenChapter) {
    for (const ch of params.chapters) {
      const chSub = subById.get(ch.subject_id);
      const sameSub = chSub?.name.toLowerCase() === selectedSubLower;
      const haystack = `${ch.title} ${ch.summary} ${ch.concept_notes
        .map((n) => `${n.title} ${n.summary} ${n.key_points.join(' ')} ${n.exam_trap}`)
        .join(' ')}`.toLowerCase();
      let score =
        (params.userGrade && ch.grade === params.userGrade ? 2 : 0) + (sameSub ? 3 : 0);
      for (const tok of tokens) {
        if (tok.length >= 3 && haystack.includes(tok)) score += 3;
      }
      if (score > bestChapterScore) {
        bestChapterScore = score;
        chosenChapter = ch;
      }
    }
  }

  if (chosenChapter && bestChapterScore >= 4) {
    const ch = chosenChapter;
    const sub = subById.get(ch.subject_id);
    // Pick the best-matching concept note within this chapter
    let note = ch.concept_notes[0];
    let bestNoteScore = -1;
    for (const candidateNote of ch.concept_notes) {
      const noteText = `${candidateNote.title} ${candidateNote.summary} ${candidateNote.key_points.join(' ')} ${candidateNote.formula_or_rule ?? ''} ${candidateNote.exam_trap}`.toLowerCase();
      let nScore = 0;
      for (const tok of tokens) {
        if (tok.length >= 3 && noteText.includes(tok)) nScore += 1;
      }
      if (nScore > bestNoteScore) {
        bestNoteScore = nScore;
        note = candidateNote;
      }
    }
    const matchingCards = params.flashcards
      .filter((f) => f.chapter_id === ch.id)
      .slice(0, 2);

    return {
      matchedTopic: ch.title,
      chapterLink: sub ? `/subjects/${sub.slug}/${ch.slug}` : undefined,
      answer: [
        `Topic: ${sub?.name || `Class ${ch.grade}`} (Class ${ch.grade}) · Ch ${ch.chapter_number}: ${ch.title}`,
        '',
        note
          ? `• Core Idea: ${note.summary}`
          : `• Overview: ${ch.summary}`,
        note?.formula_or_rule ? `• Key Rule / Formula: ${note.formula_or_rule}` : '',
        note ? `• Exam Trap: ${note.exam_trap}` : '',
        !explicitChapter && matchingCards.length > 0
          ? `• Think About This Question (without looking at the answer yet): "${matchingCards[0].front}"`
          : '',
        '',
        'Work through the clue above — tell me what step you get or open the chapter 5-Scene Explainer!',
      ]
        .filter(Boolean)
        .join('\n'),
    };
  }

  // 3. Honest guidance with clickable keyword hints for the selected subject
  const subjectTopics = SOCRATIC_TOPICS.filter(
    (t) => t.subjectName.toLowerCase() === params.selectedSubjectName.toLowerCase()
  );
  const sampleKeywords = (subjectTopics.length > 0 ? subjectTopics : SOCRATIC_TOPICS)
    .slice(0, 4)
    .map((t) => t.keywords[0])
    .join(', ');

  return {
    answer: [
      `I couldn't match "${params.question}" to a specific Class ${params.userGrade ?? '6–10'} topic keyword yet.`,
      '',
      `Try typing a clear keyword from ${params.selectedSubjectName} (for example: ${sampleKeywords}), and I'll explain the concept and guide you step-by-step without spoiling the exact answer!`,
    ].join('\n'),
  };
}
