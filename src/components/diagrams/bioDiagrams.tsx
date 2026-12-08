import React from 'react';

export const renderBioDiagram = (id: string): React.ReactNode => {
  switch (id) {
    case 'plant-animal-cell':
      return (
        <svg viewBox="0 0 680 280" className="w-full h-auto" role="img" aria-label="Plant Cell vs Animal Cell NCERT diagram">
          {/* Plant Cell Left */}
          <text x="165" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">PLANT CELL (With Cell Wall &amp; Plastids)</text>
          <polygon points="35,45 295,45 310,145 295,250 35,250 20,145" fill="#064e3b" stroke="#34d399" strokeWidth="4" rx="14" />
          <polygon points="44,54 286,54 299,145 286,241 44,241 31,145" fill="#022c22" stroke="#a7f3d0" strokeWidth="1.5" strokeDasharray="4 2" />
          {/* Large Central Vacuole */}
          <ellipse cx="145" cy="148" rx="72" ry="54" fill="#0ea5e9" fillOpacity="0.28" stroke="#38bdf8" strokeWidth="2" />
          <text x="145" y="152" textAnchor="middle" fill="#bae6fd" fontSize="11" fontWeight="600">Large Central Vacuole</text>
          {/* Nucleus pushed to side */}
          <circle cx="242" cy="100" r="24" fill="#6366f1" fillOpacity="0.4" stroke="#a5b4fc" strokeWidth="2" />
          <circle cx="242" cy="100" r="8" fill="#c7d2fe" />
          <text x="242" y="136" textAnchor="middle" fill="#c7d2fe" fontSize="10" fontWeight="600">Nucleus</text>
          {/* Chloroplasts */}
          <ellipse cx="78" cy="88" rx="18" ry="9" fill="#10b981" stroke="#6ee7b7" strokeWidth="1.5" />
          <ellipse cx="82" cy="212" rx="18" ry="9" fill="#10b981" stroke="#6ee7b7" strokeWidth="1.5" />
          <text x="78" y="74" textAnchor="middle" fill="#6ee7b7" fontSize="9.5">Chloroplast</text>
          {/* Mitochondria */}
          <ellipse cx="238" cy="200" rx="20" ry="10" fill="#f59e0b" fillOpacity="0.35" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M224,200 Q232,194 238,200 T252,200" fill="none" stroke="#fde68a" strokeWidth="1.2" />
          <text x="238" y="220" textAnchor="middle" fill="#fde68a" fontSize="9.5">Mitochondria</text>
          {/* Cell wall label */}
          <text x="165" y="268" textAnchor="middle" fill="#34d399" fontSize="10">Cellulose Cell Wall + Plasma Membrane</text>

          {/* Animal Cell Right */}
          <text x="515" y="20" textAnchor="middle" fill="#93c5fd" fontSize="13" fontWeight="700">ANIMAL CELL (No Cell Wall)</text>
          <ellipse cx="515" cy="148" rx="132" ry="96" fill="#172554" fillOpacity="0.7" stroke="#60a5fa" strokeWidth="3" />
          {/* Central Nucleus */}
          <circle cx="515" cy="142" r="30" fill="#6366f1" fillOpacity="0.45" stroke="#a5b4fc" strokeWidth="2.2" />
          <circle cx="515" cy="142" r="10" fill="#e0e7ff" />
          <text x="515" y="184" textAnchor="middle" fill="#e0e7ff" fontSize="10.5" fontWeight="600">Central Nucleus + DNA</text>
          {/* ER + Golgi */}
          <path d="M475,130 Q462,145 475,160 M466,126 Q452,145 466,164" fill="none" stroke="#c084fc" strokeWidth="2.5" />
          <text x="440" y="118" textAnchor="middle" fill="#d8b4fe" fontSize="9.5">Rough ER</text>
          <path d="M555,105 Q575,98 585,108 M558,113 Q575,107 586,116" fill="none" stroke="#f472b6" strokeWidth="2.5" />
          <text x="582" y="92" textAnchor="middle" fill="#f9a8d4" fontSize="9.5">Golgi Body</text>
          {/* Lysosome */}
          <circle cx="448" cy="192" r="11" fill="#fb7185" fillOpacity="0.45" stroke="#fda4af" strokeWidth="1.5" />
          <text x="448" y="214" textAnchor="middle" fill="#fecdd3" fontSize="9.5">Lysosome</text>
          {/* Mitochondria */}
          <ellipse cx="578" cy="190" rx="20" ry="10" fill="#f59e0b" fillOpacity="0.35" stroke="#fbbf24" strokeWidth="1.5" />
          <text x="578" y="212" textAnchor="middle" fill="#fde68a" fontSize="9.5">Mitochondria (ATP)</text>
          <text x="515" y="268" textAnchor="middle" fill="#93c5fd" fontSize="10">Flexible Plasma Membrane · Small Vacuoles</text>
        </svg>
      );

    case 'osmosis-tonicity':
      return (
        <svg viewBox="0 0 680 240" className="w-full h-auto" role="img" aria-label="Osmosis in Hypotonic Isotonic and Hypertonic solutions">
          {/* Hypotonic */}
          <rect x="20" y="34" width="190" height="165" rx="14" fill="#082f49" stroke="#38bdf8" strokeWidth="2" />
          <text x="115" y="22" textAnchor="middle" fill="#7dd3fc" fontSize="12" fontWeight="700">1. HYPOTONIC (More Water Outside)</text>
          <circle cx="115" cy="118" r="46" fill="#10b981" fillOpacity="0.35" stroke="#34d399" strokeWidth="2.5" />
          <path d="M46,118 L76,118 M184,118 L154,118 M115,52 L115,78" stroke="#bae6fd" strokeWidth="2.5" markerEnd="url(#arr)" />
          <text x="115" y="122" textAnchor="middle" fill="#ecfdf5" fontSize="11" fontWeight="700">Cell Swells</text>
          <text x="115" y="218" textAnchor="middle" fill="#6ee7b7" fontSize="11">Endosmosis (Net Water IN)</text>

          {/* Isotonic */}
          <rect x="245" y="34" width="190" height="165" rx="14" fill="#0f172a" stroke="#818cf8" strokeWidth="2" />
          <text x="340" y="22" textAnchor="middle" fill="#a5b4fc" fontSize="12" fontWeight="700">2. ISOTONIC (Equal Water Conc.)</text>
          <circle cx="340" cy="118" r="34" fill="#6366f1" fillOpacity="0.35" stroke="#818cf8" strokeWidth="2.5" />
          <text x="282" y="122" textAnchor="middle" fill="#c7d2fe" fontSize="12">⇄</text>
          <text x="398" y="122" textAnchor="middle" fill="#c7d2fe" fontSize="12">⇄</text>
          <text x="340" y="122" textAnchor="middle" fill="#eef2ff" fontSize="10.5" fontWeight="700">Same Size</text>
          <text x="340" y="218" textAnchor="middle" fill="#a5b4fc" fontSize="11">Zero Net Water Movement</text>

          {/* Hypertonic */}
          <rect x="470" y="34" width="190" height="165" rx="14" fill="#450a0a" fillOpacity="0.55" stroke="#fb7185" strokeWidth="2" />
          <text x="565" y="22" textAnchor="middle" fill="#fda4af" fontSize="12" fontWeight="700">3. HYPERTONIC (Salty / Sugary)</text>
          <rect x="525" y="76" width="80" height="84" rx="10" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 2" />
          <path d="M540,95 Q565,105 588,92 Q580,122 590,145 Q560,136 538,146 Q550,120 540,95 Z" fill="#f43f5e" fillOpacity="0.45" stroke="#fda4af" strokeWidth="2" />
          <text x="500" y="120" fill="#fecdd3" fontSize="13">←</text>
          <text x="618" y="120" fill="#fecdd3" fontSize="13">→</text>
          <text x="565" y="123" textAnchor="middle" fill="#fff1f2" fontSize="10" fontWeight="700">Shrinks</text>
          <text x="565" y="218" textAnchor="middle" fill="#fda4af" fontSize="11">Exosmosis / Plasmolysis (OUT)</text>
        </svg>
      );

    case 'cell-division':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="Mitosis vs Meiosis NCERT diagram">
          <text x="170" y="22" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">MITOSIS (Growth &amp; Repair · 1 Division)</text>
          <circle cx="80" cy="115" r="32" fill="#065f46" stroke="#34d399" strokeWidth="2.5" />
          <text x="80" y="119" textAnchor="middle" fill="#ecfdf5" fontSize="12" fontWeight="700">2n</text>
          <path d="M120,115 L175,80 M120,115 L175,150" stroke="#6ee7b7" strokeWidth="2" />
          <circle cx="210" cy="75" r="26" fill="#047857" stroke="#6ee7b7" strokeWidth="2" />
          <text x="210" y="79" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">2n</text>
          <circle cx="210" cy="155" r="26" fill="#047857" stroke="#6ee7b7" strokeWidth="2" />
          <text x="210" y="159" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">2n</text>
          <text x="170" y="208" textAnchor="middle" fill="#a7f3d0" fontSize="11">2 Identical Daughter Cells (Same Chromosomes)</text>

          <line x1="340" y1="25" x2="340" y2="215" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />

          <text x="510" y="22" textAnchor="middle" fill="#c4b5fd" fontSize="13" fontWeight="700">MEIOSIS (Gametes · 2 Consecutive Divisions)</text>
          <circle cx="400" cy="115" r="28" fill="#4c1d95" stroke="#a78bfa" strokeWidth="2.5" />
          <text x="400" y="119" textAnchor="middle" fill="#f5f3ff" fontSize="12" fontWeight="700">2n</text>
          <path d="M435,115 L485,80 M435,115 L485,150" stroke="#a78bfa" strokeWidth="2" />
          <circle cx="508" cy="78" r="19" fill="#5b21b6" stroke="#c4b5fd" strokeWidth="1.5" />
          <circle cx="508" cy="152" r="19" fill="#5b21b6" stroke="#c4b5fd" strokeWidth="1.5" />
          <path d="M530,78 L572,56 M530,78 L572,98 M530,152 L572,132 M530,152 L572,174" stroke="#c4b5fd" strokeWidth="1.5" />
          {[56, 98, 132, 174].map((cy) => (
            <g key={cy}>
              <circle cx="595" cy={cy} r="15" fill="#6d28d9" stroke="#ddd6fe" strokeWidth="1.5" />
              <text x="595" y={cy + 4} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">n</text>
            </g>
          ))}
          <text x="510" y="208" textAnchor="middle" fill="#ddd6fe" fontSize="11">4 Haploid Gametes (Half Chromosomes)</text>
        </svg>
      );

    case 'meristem-plant':
      return (
        <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label="NCERT Fig 6.2 Location of Meristematic Tissue in Plant Body">
          <text x="340" y="22" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">NCERT Fig 6.2: Location of Meristematic Tissues in Plant Stem</text>
          {/* Main Stem */}
          <path d="M270,50 L295,50 L312,230 L253,230 Z" fill="#065f46" stroke="#34d399" strokeWidth="2.5" />
          {/* Apical Zone */}
          <ellipse cx="282.5" cy="54" rx="14" ry="12" fill="#f59e0b" fillOpacity="0.8" stroke="#fde68a" strokeWidth="2" />
          {/* Intercalary Node Bands */}
          <rect x="262" y="114" width="41" height="10" rx="3" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.5" />
          <rect x="258" y="166" width="49" height="10" rx="3" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.5" />
          {/* Leaf Sprouts */}
          <path d="M303,116 Q345,95 360,115 Q340,128 303,122 Z" fill="#10b981" />
          <path d="M258,168 Q218,148 205,168 Q225,180 258,174 Z" fill="#10b981" />
          {/* Lateral Cambium Strips */}
          <rect x="257" y="185" width="7" height="42" fill="#f472b6" />
          <rect x="301" y="185" width="7" height="42" fill="#f472b6" />

          {/* Leader Callouts */}
          <line x1="296" y1="54" x2="405" y2="54" stroke="#fde68a" strokeWidth="1.5" />
          <text x="415" y="50" fill="#fde68a" fontSize="12" fontWeight="700">1. Apical Meristem</text>
          <text x="415" y="66" fill="#cbd5e1" fontSize="10.5">Shoot &amp; root tips → Increases LENGTH</text>

          <line x1="305" y1="119" x2="405" y2="119" stroke="#7dd3fc" strokeWidth="1.5" />
          <text x="415" y="115" fill="#7dd3fc" fontSize="12" fontWeight="700">2. Intercalary Meristem</text>
          <text x="415" y="131" fill="#cbd5e1" fontSize="10.5">Base of leaves / internodes → Quick node regrowth</text>

          <line x1="308" y1="205" x2="405" y2="205" stroke="#f9a8d4" strokeWidth="1.5" />
          <text x="415" y="201" fill="#f9a8d4" fontSize="12" fontWeight="700">3. Lateral Meristem (Cambium)</text>
          <text x="415" y="217" fill="#cbd5e1" fontSize="10.5">Stem &amp; root sides → Increases GIRTH / width</text>
        </svg>
      );

    case 'plant-permanent':
      return (
        <svg viewBox="0 0 680 240" className="w-full h-auto" role="img" aria-label="Simple and Complex Plant Tissues Xylem Phloem">
          <text x="340" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">Plant Permanent Tissues: Simple Strength &amp; Complex Transport</text>
          {/* Parenchyma */}
          <rect x="20" y="38" width="135" height="175" rx="12" fill="#064e3b" fillOpacity="0.6" stroke="#34d399" strokeWidth="1.5" />
          <text x="87" y="58" textAnchor="middle" fill="#6ee7b7" fontSize="11.5" fontWeight="700">Parenchyma</text>
          <circle cx="65" cy="100" r="18" fill="#10b981" fillOpacity="0.3" stroke="#6ee7b7" />
          <circle cx="108" cy="105" r="18" fill="#10b981" fillOpacity="0.3" stroke="#6ee7b7" />
          <circle cx="85" cy="142" r="18" fill="#10b981" fillOpacity="0.3" stroke="#6ee7b7" />
          <text x="87" y="182" textAnchor="middle" fill="#d1fae5" fontSize="10">Thin wall · Intercellular</text>
          <text x="87" y="196" textAnchor="middle" fill="#a7f3d0" fontSize="10">spaces · Food storage</text>

          {/* Collenchyma */}
          <rect x="170" y="38" width="135" height="175" rx="12" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          <text x="237" y="58" textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="700">Collenchyma</text>
          <polygon points="210,88 238,80 264,95 256,125 222,128" fill="#0284c7" fillOpacity="0.3" stroke="#7dd3fc" strokeWidth="3.5" />
          <text x="237" y="182" textAnchor="middle" fill="#e0f2fe" fontSize="10">Corner-thickened</text>
          <text x="237" y="196" textAnchor="middle" fill="#bae6fd" fontSize="10">Flexible bending (tendril)</text>

          {/* Sclerenchyma */}
          <rect x="320" y="38" width="135" height="175" rx="12" fill="#451a03" fillOpacity="0.6" stroke="#fbbf24" strokeWidth="1.5" />
          <text x="387" y="58" textAnchor="middle" fill="#fde68a" fontSize="11.5" fontWeight="700">Sclerenchyma</text>
          <polygon points="365,85 410,85 418,125 387,145 357,125" fill="#92400e" stroke="#fbbf24" strokeWidth="6" />
          <text x="387" y="182" textAnchor="middle" fill="#fef3c7" fontSize="10">Dead · Lignin thick wall</text>
          <text x="387" y="196" textAnchor="middle" fill="#fde68a" fontSize="10">Coconut husk hardness</text>

          {/* Xylem vs Phloem */}
          <rect x="470" y="38" width="190" height="175" rx="12" fill="#1e1b4b" stroke="#a5b4fc" strokeWidth="1.5" />
          <text x="565" y="58" textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="700">Vascular: Xylem vs Phloem</text>
          <rect x="498" y="75" width="38" height="92" rx="6" fill="#0284c7" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="2" />
          <text x="517" y="110" textAnchor="middle" fill="#7dd3fc" fontSize="18" fontWeight="700">↑</text>
          <text x="517" y="130" textAnchor="middle" fill="#bae6fd" fontSize="9.5">H₂O UP</text>
          <text x="517" y="185" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="700">Xylem</text>

          <rect x="594" y="75" width="38" height="92" rx="6" fill="#059669" fillOpacity="0.35" stroke="#34d399" strokeWidth="2" />
          <text x="613" y="110" textAnchor="middle" fill="#6ee7b7" fontSize="18" fontWeight="700">↕</text>
          <text x="613" y="130" textAnchor="middle" fill="#d1fae5" fontSize="9.5">Food 2-Way</text>
          <text x="613" y="185" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700">Phloem</text>
        </svg>
      );

    case 'animal-tissues':
      return (
        <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label="NCERT Neuron and Animal Muscle Tissues diagram">
          <text x="235" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">NCERT Fig 6.12: NEURON (Nerve Cell)</text>
          {/* Neuron */}
          <path d="M55,95 L88,118 M48,125 L88,125 M58,155 L88,132 M85,78 L100,110 M85,172 L100,140" stroke="#38bdf8" strokeWidth="2.5" />
          <circle cx="114" cy="125" r="24" fill="#0284c7" fillOpacity="0.4" stroke="#7dd3fc" strokeWidth="2" />
          <circle cx="114" cy="125" r="8" fill="#e0f2fe" />
          <line x1="138" y1="125" x2="355" y2="125" stroke="#38bdf8" strokeWidth="5" />
          {/* Myelin blocks */}
          {[160, 210, 260, 310].map((x) => (
            <rect key={x} x={x} y="116" width="36" height="18" rx="6" fill="#6366f1" fillOpacity="0.55" stroke="#a5b4fc" strokeWidth="1.5" />
          ))}
          <path d="M355,125 L395,102 M355,125 L402,125 M355,125 L395,148" stroke="#38bdf8" strokeWidth="2.5" />
          <text x="65" y="68" textAnchor="middle" fill="#bae6fd" fontSize="10">Dendrites</text>
          <text x="114" y="166" textAnchor="middle" fill="#e0f2fe" fontSize="10">Cell Body</text>
          <text x="245" y="106" textAnchor="middle" fill="#c7d2fe" fontSize="10">Axon (+ Myelin)</text>
          <text x="392" y="168" textAnchor="middle" fill="#bae6fd" fontSize="10">Nerve Ending</text>

          {/* 3 Muscle Types */}
          <line x1="435" y1="20" x2="435" y2="235" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="558" y="20" textAnchor="middle" fill="#fda4af" fontSize="12.5" fontWeight="700">3 MUSCLE TISSUES</text>
          <rect x="455" y="38" width="205" height="54" rx="10" fill="#4c0519" stroke="#fb7185" strokeWidth="1.5" />
          <text x="468" y="58" fill="#fecdd3" fontSize="11" fontWeight="700">Striated (Voluntary)</text>
          <text x="468" y="76" fill="#fda4af" fontSize="10">Cylindrical, unbranched, multinucleate</text>

          <rect x="455" y="104" width="205" height="54" rx="10" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.5" />
          <text x="468" y="124" fill="#fef3c7" fontSize="11" fontWeight="700">Smooth (Involuntary)</text>
          <text x="468" y="142" fill="#fde68a" fontSize="10">Spindle-shaped, uninucleate (gut/iris)</text>

          <rect x="455" y="170" width="205" height="58" rx="10" fill="#064e3b" stroke="#34d399" strokeWidth="1.5" />
          <text x="468" y="190" fill="#d1fae5" fontSize="11" fontWeight="700">Cardiac (Heart Only)</text>
          <text x="468" y="208" fill="#6ee7b7" fontSize="10">Branched, uninucleate, never fatigues</text>
        </svg>
      );

    case 'flower-pollination':
      return (
        <svg viewBox="0 0 680 255" className="w-full h-auto" role="img" aria-label="NCERT Longitudinal Section of Flower and Pollination">
          <text x="340" y="20" textAnchor="middle" fill="#f9a8d4" fontSize="13" fontWeight="700">NCERT L.S. of a Bisexual Flower &amp; Double Role in Fertilisation</text>
          {/* Petals */}
          <path d="M295,180 Q210,120 245,55 Q285,80 305,175 Z" fill="#db2777" fillOpacity="0.45" stroke="#f472b6" strokeWidth="2" />
          <path d="M355,180 Q440,120 405,55 Q365,80 345,175 Z" fill="#db2777" fillOpacity="0.45" stroke="#f472b6" strokeWidth="2" />
          {/* Sepals */}
          <path d="M295,195 Q255,210 250,190 Q280,185 305,190 Z" fill="#059669" stroke="#34d399" strokeWidth="1.5" />
          <path d="M355,195 Q395,210 400,190 Q370,185 345,190 Z" fill="#059669" stroke="#34d399" strokeWidth="1.5" />
          {/* Pistil (Carpel): Stigma + Style + Swollen Ovary + Ovule */}
          <ellipse cx="325" cy="170" rx="26" ry="30" fill="#10b981" fillOpacity="0.4" stroke="#34d399" strokeWidth="2.2" />
          <circle cx="325" cy="172" r="10" fill="#fde047" stroke="#facc15" strokeWidth="1.5" />
          <rect x="319" y="68" width="12" height="75" fill="#10b981" fillOpacity="0.5" stroke="#34d399" strokeWidth="1.8" />
          <ellipse cx="325" cy="64" rx="18" ry="8" fill="#34d399" stroke="#a7f3d0" strokeWidth="1.5" />
          {/* Pollen tube line */}
          <path d="M325,64 L325,165" stroke="#fef08a" strokeWidth="2" strokeDasharray="3 3" />
          {/* Stamens (Anther + Filament) */}
          <line x1="295" y1="168" x2="275" y2="92" stroke="#facc15" strokeWidth="2.5" />
          <ellipse cx="273" cy="86" rx="11" ry="6" fill="#eab308" stroke="#fef08a" strokeWidth="1.5" />
          <line x1="355" y1="168" x2="375" y2="92" stroke="#facc15" strokeWidth="2.5" />
          <ellipse cx="377" cy="86" rx="11" ry="6" fill="#eab308" stroke="#fef08a" strokeWidth="1.5" />

          {/* Labels Left = Male Stamen & Sepal */}
          <line x1="262" y1="86" x2="175" y2="86" stroke="#fde047" strokeWidth="1.3" />
          <text x="168" y="83" textAnchor="end" fill="#fde047" fontSize="11.5" fontWeight="700">Anther + Filament</text>
          <text x="168" y="98" textAnchor="end" fill="#cbd5e1" fontSize="10">= Male STAMEN (Pollen)</text>

          <line x1="250" y1="192" x2="175" y2="192" stroke="#6ee7b7" strokeWidth="1.3" />
          <text x="168" y="196" textAnchor="end" fill="#6ee7b7" fontSize="11" fontWeight="700">Sepal (Protects bud)</text>

          {/* Labels Right = Female Pistil */}
          <line x1="343" y1="64" x2="455" y2="64" stroke="#6ee7b7" strokeWidth="1.3" />
          <text x="462" y="68" fill="#6ee7b7" fontSize="11.5" fontWeight="700">Stigma (Receives Pollen)</text>
          <line x1="331" y1="110" x2="455" y2="110" stroke="#6ee7b7" strokeWidth="1.3" />
          <text x="462" y="114" fill="#6ee7b7" fontSize="11" fontWeight="700">Style (Pollen Tube path)</text>
          <line x1="351" y1="168" x2="455" y2="168" stroke="#6ee7b7" strokeWidth="1.3" />
          <text x="462" y="165" fill="#6ee7b7" fontSize="11.5" fontWeight="700">Ovary → Becomes FRUIT</text>
          <text x="462" y="182" fill="#fde047" fontSize="11.5" fontWeight="700">Ovule → Becomes SEED</text>
          <text x="340" y="240" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Carpel / Pistil = Stigma + Style + Ovary | Stamen = Anther + Filament</text>
        </svg>
      );

    case 'asexual-reproduction':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="Binary Fission in Amoeba and Budding in Hydra">
          <text x="170" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="12.5" fontWeight="700">1. Binary Fission in AMOEBA</text>
          <ellipse cx="62" cy="110" rx="34" ry="26" fill="#0284c7" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="62" cy="110" r="8" fill="#bae6fd" />
          <text x="110" y="114" fill="#7dd3fc" fontSize="14">→</text>
          <ellipse cx="165" cy="110" rx="44" ry="22" fill="#0284c7" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="148" cy="110" r="7" fill="#bae6fd" />
          <circle cx="182" cy="110" r="7" fill="#bae6fd" />
          <text x="220" y="114" fill="#7dd3fc" fontSize="14">→</text>
          <circle cx="275" cy="86" r="22" fill="#0284c7" fillOpacity="0.4" stroke="#7dd3fc" strokeWidth="2" />
          <circle cx="275" cy="136" r="22" fill="#0284c7" fillOpacity="0.4" stroke="#7dd3fc" strokeWidth="2" />
          <text x="170" y="198" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Nucleus divides first → Cytoplasm splits into 2 daughters</text>

          <line x1="340" y1="20" x2="340" y2="215" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />

          <text x="510" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="12.5" fontWeight="700">2. Budding in HYDRA &amp; Yeast</text>
          {/* Hydra body */}
          <rect x="410" y="86" width="24" height="90" rx="10" fill="#059669" fillOpacity="0.45" stroke="#34d399" strokeWidth="2" />
          <path d="M412,86 L396,65 M422,86 L422,60 M432,86 L448,65" stroke="#6ee7b7" strokeWidth="2.5" />
          {/* Bud */}
          <path d="M434,132 Q458,125 462,145 Q445,152 434,148" fill="#10b981" fillOpacity="0.6" stroke="#a7f3d0" strokeWidth="2" />
          <path d="M462,135 L474,122 M464,140 L478,138" stroke="#a7f3d0" strokeWidth="2" />
          <text x="530" y="128" fill="#6ee7b7" fontSize="11" fontWeight="700">Growing Bud</text>
          <text x="530" y="144" fill="#cbd5e1" fontSize="10">Detaches when mature</text>
          <text x="510" y="198" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Also Spore Formation (Rhizopus) &amp; Bryophyllum Leaf Buds</text>
        </svg>
      );

    case 'human-reproduction':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="Fertilisation Zygote Embryo and Viviparous vs Oviparous">
          <text x="340" y="22" textAnchor="middle" fill="#c4b5fd" fontSize="13" fontWeight="700">Sexual Reproduction: Fertilisation → Zygote → Embryo → Foetus</text>
          <circle cx="85" cy="110" r="24" fill="#ec4899" fillOpacity="0.35" stroke="#f472b6" strokeWidth="2" />
          <text x="85" y="114" textAnchor="middle" fill="#fbcfe8" fontSize="11" fontWeight="700">Ovum (n)</text>
          <text x="132" y="115" fill="#e2e8f0" fontSize="16" fontWeight="700">+</text>
          <circle cx="176" cy="110" r="10" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.5" />
          <path d="M186,110 Q200,103 214,112" fill="none" stroke="#7dd3fc" strokeWidth="2" />
          <text x="190" y="138" textAnchor="middle" fill="#bae6fd" fontSize="10.5" fontWeight="700">Sperm (n)</text>
          <text x="235" y="115" fill="#fde047" fontSize="16">→</text>
          <rect x="262" y="80" width="96" height="60" rx="14" fill="#4f46e5" fillOpacity="0.35" stroke="#818cf8" strokeWidth="2" />
          <text x="310" y="106" textAnchor="middle" fill="#eef2ff" fontSize="12" fontWeight="700">ZYGOTE (2n)</text>
          <text x="310" y="124" textAnchor="middle" fill="#c7d2fe" fontSize="10">Single fertilised cell</text>
          <text x="378" y="115" fill="#fde047" fontSize="16">→</text>
          <rect x="404" y="80" width="110" height="60" rx="14" fill="#059669" fillOpacity="0.35" stroke="#34d399" strokeWidth="2" />
          <text x="459" y="106" textAnchor="middle" fill="#ecfdf5" fontSize="12" fontWeight="700">EMBRYO</text>
          <text x="459" y="124" textAnchor="middle" fill="#a7f3d0" fontSize="10">Implants in Uterus</text>
          <text x="532" y="115" fill="#fde047" fontSize="16">→</text>
          <rect x="556" y="80" width="102" height="60" rx="14" fill="#d97706" fillOpacity="0.3" stroke="#fbbf24" strokeWidth="2" />
          <text x="607" y="106" textAnchor="middle" fill="#fef3c7" fontSize="12" fontWeight="700">FOETUS</text>
          <text x="607" y="124" textAnchor="middle" fill="#fde68a" fontSize="10">Body parts visible</text>
          <text x="340" y="184" textAnchor="middle" fill="#94a3b8" fontSize="11">Internal Fertilisation: Humans, Dogs, Hens | External Fertilisation: Frogs &amp; Fish</text>
          <text x="340" y="204" textAnchor="middle" fill="#a7f3d0" fontSize="11">Placenta nourishes human embryo · Tadpole → Adult Frog = Metamorphosis</text>
        </svg>
      );

    case 'endocrine-adolescence':
      return (
        <svg viewBox="0 0 680 235" className="w-full h-auto" role="img" aria-label="Endocrine Glands and Sex Determination XX XY">
          <text x="195" y="20" textAnchor="middle" fill="#fbbf24" fontSize="12.5" fontWeight="700">Key Human Endocrine Glands</text>
          {[
            ['Pituitary (Master)', 'Growth hormone + regulates others', '#818cf8', 38],
            ['Thyroid (Throat)', 'Thyroxine (needs Iodine; frog growth)', '#38bdf8', 76],
            ['Adrenal', 'Adrenaline ("Fight or Flight" stress)', '#fb7185', 114],
            ['Pancreas', 'Insulin (lowers blood sugar)', '#34d399', 152],
            ['Testes / Ovary', 'Testosterone / Estrogen (puberty)', '#f472b6', 190],
          ].map(([name, role, col, y]) => (
            <g key={String(name)}>
              <rect x="20" y={Number(y)} width="350" height="32" rx="8" fill="#0f172a" stroke={String(col)} strokeWidth="1.5" />
              <text x="32" y={Number(y) + 20} fill={String(col)} fontSize="11" fontWeight="700">{name}:</text>
              <text x="155" y={Number(y) + 20} fill="#e2e8f0" fontSize="10.5">{role}</text>
            </g>
          ))}
          <line x1="395" y1="20" x2="395" y2="225" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="538" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="12.5" fontWeight="700">Sex Determination (Father’s Sperm)</text>
          <rect x="420" y="42" width="105" height="36" rx="8" fill="#be185d" fillOpacity="0.35" stroke="#f472b6" />
          <text x="472" y="64" textAnchor="middle" fill="#fbcfe8" fontSize="11.5" fontWeight="700">Mother: XX</text>
          <rect x="550" y="42" width="105" height="36" rx="8" fill="#0369a1" fillOpacity="0.35" stroke="#38bdf8" />
          <text x="602" y="64" textAnchor="middle" fill="#bae6fd" fontSize="11.5" fontWeight="700">Father: XY</text>
          <rect x="420" y="112" width="105" height="58" rx="10" fill="#be185d" fillOpacity="0.25" stroke="#f472b6" strokeWidth="2" />
          <text x="472" y="138" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">X + X → XX</text>
          <text x="472" y="156" textAnchor="middle" fill="#fbcfe8" fontSize="10.5">50% Girl</text>
          <rect x="550" y="112" width="105" height="58" rx="10" fill="#0369a1" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="2" />
          <text x="602" y="138" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">X + Y → XY</text>
          <text x="602" y="156" textAnchor="middle" fill="#bae6fd" fontSize="10.5">50% Boy</text>
          <text x="538" y="205" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">23 Pairs = 46 Chromosomes in Humans</text>
        </svg>
      );

    case 'human-heart':
      return (
        <svg viewBox="0 0 680 250" className="w-full h-auto" role="img" aria-label="Human Heart Four Chambers and Double Circulation">
          <text x="340" y="20" textAnchor="middle" fill="#fda4af" fontSize="13" fontWeight="700">NCERT Double Circulation: Human Heart (Right = Deoxygenated · Left = Oxygenated)</text>
          {/* 4 Chambers Grid */}
          <rect x="215" y="55" width="120" height="72" rx="10" fill="#1e3a8a" fillOpacity="0.7" stroke="#60a5fa" strokeWidth="2" />
          <text x="275" y="88" textAnchor="middle" fill="#bfdbfe" fontSize="12" fontWeight="700">Right Atrium</text>
          <text x="275" y="106" textAnchor="middle" fill="#93c5fd" fontSize="10">From Body (CO₂)</text>

          <rect x="215" y="135" width="120" height="82" rx="10" fill="#1d4ed8" fillOpacity="0.7" stroke="#60a5fa" strokeWidth="2" />
          <text x="275" y="172" textAnchor="middle" fill="#dbeafe" fontSize="12" fontWeight="700">Right Ventricle</text>
          <text x="275" y="190" textAnchor="middle" fill="#93c5fd" fontSize="10">→ Pulmonary Artery</text>

          {/* Septum */}
          <line x1="340" y1="52" x2="340" y2="220" stroke="#fbbf24" strokeWidth="4" />

          <rect x="345" y="55" width="120" height="72" rx="10" fill="#9f1239" fillOpacity="0.7" stroke="#fb7185" strokeWidth="2" />
          <text x="405" y="88" textAnchor="middle" fill="#fecdd3" fontSize="12" fontWeight="700">Left Atrium</text>
          <text x="405" y="106" textAnchor="middle" fill="#fda4af" fontSize="10">From Lungs (O₂)</text>

          <rect x="345" y="135" width="120" height="82" rx="10" fill="#be123c" fillOpacity="0.8" stroke="#fb7185" strokeWidth="3" />
          <text x="405" y="170" textAnchor="middle" fill="#fff1f2" fontSize="12" fontWeight="700">Left Ventricle</text>
          <text x="405" y="188" textAnchor="middle" fill="#fecdd3" fontSize="10">Thickest Wall → AORTA</text>

          {/* Lungs & Body boxes */}
          <rect x="25" y="95" width="145" height="70" rx="12" fill="#0f172a" stroke="#94a3b8" />
          <text x="97" y="125" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="700">BODY ORGANS</text>
          <text x="97" y="144" textAnchor="middle" fill="#93c5fd" fontSize="10">Vena Cava → Right Atrium</text>

          <rect x="510" y="95" width="145" height="70" rx="12" fill="#064e3b" fillOpacity="0.6" stroke="#34d399" />
          <text x="582" y="125" textAnchor="middle" fill="#d1fae5" fontSize="12" fontWeight="700">LUNGS (O₂/CO₂)</text>
          <text x="582" y="144" textAnchor="middle" fill="#6ee7b7" fontSize="10">Pulm. Vein → Left Atrium</text>

          <text x="340" y="238" textAnchor="middle" fill="#fde68a" fontSize="10.5">Septum prevents mixing of O₂ &amp; CO₂ blood · Valves prevent backflow</text>
        </svg>
      );

    case 'respiration-nephron':
      return (
        <svg viewBox="0 0 680 245" className="w-full h-auto" role="img" aria-label="Respiration Glucose Pathways and Nephron Structure">
          <text x="175" y="20" textAnchor="middle" fill="#fde047" fontSize="12.5" fontWeight="700">3 Glucose Breakdown Pathways (NCERT Fig 5.8)</text>
          <rect x="20" y="42" width="105" height="44" rx="8" fill="#1e293b" stroke="#fde047" />
          <text x="72" y="61" textAnchor="middle" fill="#fef08a" fontSize="11" fontWeight="700">Glucose (6C)</text>
          <text x="72" y="76" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">Cytoplasm</text>
          <text x="135" y="68" fill="#fde047" fontSize="14">→</text>
          <rect x="150" y="42" width="105" height="44" rx="8" fill="#312e81" stroke="#818cf8" />
          <text x="202" y="61" textAnchor="middle" fill="#e0e7ff" fontSize="11" fontWeight="700">Pyruvate (3C)</text>
          <text x="202" y="76" textAnchor="middle" fill="#a5b4fc" fontSize="9.5">+ Little Energy</text>

          <rect x="20" y="108" width="315" height="36" rx="8" fill="#064e3b" fillOpacity="0.6" stroke="#34d399" />
          <text x="32" y="130" fill="#6ee7b7" fontSize="10.5" fontWeight="700">Presence of O₂ (Mitochondria):</text>
          <text x="205" y="130" fill="#ecfdf5" fontSize="10.5">CO₂ + H₂O + 38 ATP</text>

          <rect x="20" y="152" width="315" height="36" rx="8" fill="#7c2d12" fillOpacity="0.55" stroke="#fb923c" />
          <text x="32" y="174" fill="#fed7aa" fontSize="10.5" fontWeight="700">Lack of O₂ (Muscle Cells):</text>
          <text x="195" y="174" fill="#ffedd5" fontSize="10.5">Lactic Acid (3C) → Cramps</text>

          <rect x="20" y="196" width="315" height="36" rx="8" fill="#4c1d95" fillOpacity="0.55" stroke="#a78bfa" />
          <text x="32" y="218" fill="#ddd6fe" fontSize="10.5" fontWeight="700">Absence of O₂ (Yeast):</text>
          <text x="190" y="218" fill="#ede9fe" fontSize="10.5">Ethanol (2C) + CO₂ + 2 ATP</text>

          {/* Nephron Right */}
          <line x1="355" y1="20" x2="355" y2="232" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="518" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="12.5" fontWeight="700">NEPHRON (Kidney Filtration Unit)</text>
          <path d="M405,68 C382,68 382,112 405,112" fill="none" stroke="#38bdf8" strokeWidth="4" />
          <circle cx="408" cy="90" r="13" fill="#e11d48" fillOpacity="0.6" stroke="#fda4af" strokeWidth="1.8" />
          <path d="M405,112 L435,112 L435,190 L470,190 L470,112 L525,112 L525,212" fill="none" stroke="#38bdf8" strokeWidth="3.5" />
          <rect x="520" y="75" width="12" height="145" rx="4" fill="#0284c7" fillOpacity="0.5" stroke="#7dd3fc" />
          <text x="455" y="64" fill="#fda4af" fontSize="10.5" fontWeight="700">Glomerulus + Bowman’s Capsule</text>
          <text x="455" y="80" fill="#cbd5e1" fontSize="10">(Ultrafiltration)</text>
          <text x="545" y="138" fill="#7dd3fc" fontSize="10.5" fontWeight="700">Tubule Reabsorption</text>
          <text x="545" y="154" fill="#cbd5e1" fontSize="9.5">(Glucose, Amino acids, Water)</text>
          <text x="545" y="195" fill="#fde047" fontSize="10.5" fontWeight="700">Collecting Duct → Urine</text>
        </svg>
      );

    case 'brain-reflex':
      return (
        <svg viewBox="0 0 680 235" className="w-full h-auto" role="img" aria-label="Reflex Arc Pathway and Human Brain Divisions">
          <text x="340" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">NCERT Control &amp; Coordination: Reflex Arc &amp; 3 Brain Divisions</text>
          {/* Reflex Arc boxes */}
          {[
            ['1. Receptor', 'Skin / Heat', '#f59e0b', 22],
            ['2. Sensory Neuron', '→ Dorsal Root', '#38bdf8', 152],
            ['3. Spinal Cord', 'Relay / Instant', '#a78bfa', 282],
            ['4. Motor Neuron', '→ Command Out', '#34d399', 412],
            ['5. Effector', 'Muscle Pulls Hand', '#fb7185', 542],
          ].map(([title, sub, col, x], idx) => (
            <g key={String(title)}>
              <rect x={Number(x)} y="46" width="114" height="58" rx="10" fill="#0f172a" stroke={String(col)} strokeWidth="2" />
              <text x={Number(x) + 57} y="70" textAnchor="middle" fill={String(col)} fontSize="11" fontWeight="700">{title}</text>
              <text x={Number(x) + 57} y="88" textAnchor="middle" fill="#cbd5e1" fontSize="10">{sub}</text>
              {idx < 4 && <text x={Number(x) + 121} y="80" fill="#fde047" fontSize="14">→</text>}
            </g>
          ))}

          {/* Brain 3 parts */}
          <rect x="22" y="132" width="205" height="84" rx="12" fill="#312e81" fillOpacity="0.6" stroke="#818cf8" />
          <text x="124" y="156" textAnchor="middle" fill="#c7d2fe" fontSize="12" fontWeight="700">FOREBRAIN (Cerebrum)</text>
          <text x="124" y="176" textAnchor="middle" fill="#e2e8f0" fontSize="10.5">Thinking, memory, sight, hearing,</text>
          <text x="124" y="192" textAnchor="middle" fill="#e2e8f0" fontSize="10.5">voluntary actions &amp; hunger center</text>

          <rect x="242" y="132" width="195" height="84" rx="12" fill="#064e3b" fillOpacity="0.6" stroke="#34d399" />
          <text x="339" y="156" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="700">HINDBRAIN: Cerebellum</text>
          <text x="339" y="176" textAnchor="middle" fill="#ecfdf5" fontSize="10.5">Body posture, balance &amp; precision</text>
          <text x="339" y="192" textAnchor="middle" fill="#a7f3d0" fontSize="10.5">(Cycling, walking in straight line)</text>

          <rect x="452" y="132" width="205" height="84" rx="12" fill="#4c0519" fillOpacity="0.6" stroke="#fb7185" />
          <text x="554" y="156" textAnchor="middle" fill="#fecdd3" fontSize="12" fontWeight="700">HINDBRAIN: Medulla &amp; Pons</text>
          <text x="554" y="176" textAnchor="middle" fill="#ffe4e6" fontSize="10.5">Involuntary: Blood pressure,</text>
          <text x="554" y="192" textAnchor="middle" fill="#fda4af" fontSize="10.5">salivation, vomiting &amp; breathing</text>
        </svg>
      );

    case 'mendel-heredity':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="Mendel Monohybrid F1 and F2 Punnett Square">
          <text x="340" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">Mendel’s Monohybrid Cross: TT × tt → F₁ (100% Tall) → F₂ (3 : 1)</text>
          <rect x="35" y="45" width="90" height="42" rx="8" fill="#064e3b" stroke="#34d399" />
          <text x="80" y="70" textAnchor="middle" fill="#ecfdf5" fontSize="12" fontWeight="700">TT (Tall)</text>
          <text x="142" y="70" fill="#cbd5e1" fontSize="14">×</text>
          <rect x="165" y="45" width="90" height="42" rx="8" fill="#451a03" stroke="#fbbf24" />
          <text x="210" y="70" textAnchor="middle" fill="#fef3c7" fontSize="12" fontWeight="700">tt (Dwarf)</text>
          <text x="145" y="114" textAnchor="middle" fill="#fde047" fontSize="13">↓ F₁ Generation (Selfing)</text>
          <rect x="95" y="130" width="100" height="46" rx="10" fill="#312e81" stroke="#818cf8" strokeWidth="2" />
          <text x="145" y="158" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">Tt (All Tall)</text>

          {/* F2 Punnett Square */}
          <text x="485" y="48" textAnchor="middle" fill="#c7d2fe" fontSize="12" fontWeight="700">F₂ Punnett Square (Tt × Tt)</text>
          <text x="460" y="74" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="700">T</text>
          <text x="545" y="74" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="700">t</text>
          <text x="395" y="112" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="700">T</text>
          <text x="395" y="166" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="700">t</text>

          <rect x="420" y="84" width="80" height="48" fill="#065f46" stroke="#34d399" />
          <text x="460" y="112" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">TT (Tall)</text>
          <rect x="505" y="84" width="80" height="48" fill="#047857" stroke="#34d399" />
          <text x="545" y="112" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">Tt (Tall)</text>
          <rect x="420" y="136" width="80" height="48" fill="#047857" stroke="#34d399" />
          <text x="460" y="164" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="700">Tt (Tall)</text>
          <rect x="505" y="136" width="80" height="48" fill="#78350f" stroke="#fbbf24" />
          <text x="545" y="164" textAnchor="middle" fill="#fef3c7" fontSize="13" fontWeight="700">tt (Dwarf)</text>

          <text x="485" y="212" textAnchor="middle" fill="#fde68a" fontSize="11.5" fontWeight="700">Phenotype Ratio = 3 Tall : 1 Dwarf  |  Genotype = 1 TT : 2 Tt : 1 tt</text>
        </svg>
      );

    case 'ecosystem-10pct':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="NCERT 10 Percent Energy Law Pyramid and Biomagnification">
          <text x="340" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">Lindeman’s 10% Energy Law Pyramid &amp; Biomagnification</text>
          <polygon points="305,40 375,40 398,82 282,82" fill="#be123c" fillOpacity="0.7" stroke="#fb7185" strokeWidth="1.5" />
          <text x="340" y="65" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">T4 Tertiary (1 J)</text>
          <polygon points="278,86 402,86 430,128 250,128" fill="#b45309" fillOpacity="0.7" stroke="#fbbf24" strokeWidth="1.5" />
          <text x="340" y="112" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">T3 Secondary Consumers (10 J)</text>
          <polygon points="246,132 434,132 465,174 215,174" fill="#0369a1" fillOpacity="0.7" stroke="#38bdf8" strokeWidth="1.5" />
          <text x="340" y="158" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">T2 Primary / Herbivores (100 J)</text>
          <polygon points="211,178 469,178 505,218 175,218" fill="#047857" fillOpacity="0.75" stroke="#34d399" strokeWidth="1.5" />
          <text x="340" y="203" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="700">T1 Producers (1,000 J ← 1% of Sunlight)</text>

          <text x="102" y="110" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">Energy Flows</text>
          <text x="102" y="126" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">UNIDIRECTIONAL ↑</text>
          <text x="102" y="144" textAnchor="middle" fill="#cbd5e1" fontSize="10">(Only 10% moves up)</text>

          <text x="578" y="110" textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="700">Toxic Chemicals</text>
          <text x="578" y="126" textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="700">MAGNIFY UPWARD ↑</text>
          <text x="578" y="144" textAnchor="middle" fill="#cbd5e1" fontSize="10">(Highest in Humans)</text>
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 680 220" className="w-full h-auto" role="img" aria-label="Agricultural Cropping and Food Resources Diagram">
          <text x="340" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">NCERT Sustainable Food Resources: Cropping &amp; Composite Fish Culture</text>
          <rect x="25" y="42" width="195" height="145" rx="12" fill="#064e3b" fillOpacity="0.55" stroke="#34d399" />
          <text x="122" y="64" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="700">Inter-Cropping</text>
          <text x="122" y="92" textAnchor="middle" fill="#fde047" fontSize="11">Row A: Soyabean 🌿🌿🌿</text>
          <text x="122" y="114" textAnchor="middle" fill="#38bdf8" fontSize="11">Row B: Maize 🌽🌽🌽</text>
          <text x="122" y="136" textAnchor="middle" fill="#fde047" fontSize="11">Row A: Soyabean 🌿🌿🌿</text>
          <text x="122" y="168" textAnchor="middle" fill="#cbd5e1" fontSize="10">Fixed row pattern stops pests!</text>

          <rect x="242" y="42" width="195" height="145" rx="12" fill="#1e293b" stroke="#fbbf24" />
          <text x="339" y="64" textAnchor="middle" fill="#fde68a" fontSize="12" fontWeight="700">Crop Seasons</text>
          <text x="339" y="98" textAnchor="middle" fill="#7dd3fc" fontSize="11.5" fontWeight="700">KHARIF (June – Oct)</text>
          <text x="339" y="116" textAnchor="middle" fill="#cbd5e1" fontSize="10">Paddy, Soyabean, Maize, Cotton</text>
          <text x="339" y="148" textAnchor="middle" fill="#6ee7b7" fontSize="11.5" fontWeight="700">RABI (Nov – April)</text>
          <text x="339" y="166" textAnchor="middle" fill="#cbd5e1" fontSize="10">Wheat, Gram, Peas, Mustard</text>

          <rect x="460" y="42" width="195" height="145" rx="12" fill="#0c4a6e" fillOpacity="0.55" stroke="#38bdf8" />
          <text x="557" y="64" textAnchor="middle" fill="#bae6fd" fontSize="12" fontWeight="700">Composite Fish Culture</text>
          <text x="557" y="94" textAnchor="middle" fill="#fde047" fontSize="10.5">Surface Feeder: Catla</text>
          <text x="557" y="120" textAnchor="middle" fill="#6ee7b7" fontSize="10.5">Middle Zone Feeder: Rohu</text>
          <text x="557" y="146" textAnchor="middle" fill="#fda4af" fontSize="10.5">Bottom Feeder: Mrigal &amp; Carp</text>
          <text x="557" y="170" textAnchor="middle" fill="#cbd5e1" fontSize="10">5–6 species feed without competing!</text>
        </svg>
      );
  }
};
