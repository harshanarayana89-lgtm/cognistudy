import React, { useState } from 'react';
import { Image as ImageIcon, Maximize2, X } from 'lucide-react';
import { renderBioDiagram } from './diagrams/bioDiagrams';
import { renderPhyChemDiagram } from './diagrams/phyChemDiagrams';

interface DiagramMatch {
  family: 'bio' | 'phychem';
  id: string;
  caption: string;
}

export function resolveScienceDiagram(params: {
  subjectName?: string;
  chapterTitle: string;
  topicTitle: string;
}): DiagramMatch | null {
  const s = (params.subjectName || '').toLowerCase();
  const text = `${params.chapterTitle} ${params.topicTitle}`.toLowerCase();

  const isScience =
    s.includes('science') || s.includes('biology') || s.includes('physics') || s.includes('chemistry');
  if (!isScience && !text.match(/cell|tissue|heart|osmosis|flower|reproduc|atom|lens|circuit|matter|mendel/)) {
    return null;
  }

  // Biology topics inside Science (Classes 6-10)
  if (
    s.includes('biology') ||
    text.match(/cell|tissue|reproduc|heart|nephron|brain|mendel|food|crop|adolesc|ecosystem|meristem|parenchyma|xylem|phloem|flower|pollination|budding|fission|fertilis|hormone|respir|life processes|nutrition|digestion|microorganism|invisible living|animal|plant/)
  ) {
    if (text.includes('osmosis') || text.includes('tonicity') || text.includes('plasma membrane')) {
      return {
        family: 'bio',
        id: 'osmosis-tonicity',
        caption: 'NCERT Cell Transport: Hypotonic (Endosmosis), Isotonic & Hypertonic (Plasmolysis)',
      };
    }
    if (text.includes('flower') || text.includes('pollination') || text.includes('pollen tube') || text.includes('ovule') || text.includes('seed dispersal')) {
      return {
        family: 'bio',
        id: 'flower-pollination',
        caption: 'NCERT L.S. of Flower: Stamen (Anther), Pistil (Stigma/Ovary/Ovule) & Fertilisation',
      };
    }
    if (text.includes('dna copying') || text.includes('mitosis') || text.includes('meiosis') || text.includes('cell division')) {
      return {
        family: 'bio',
        id: 'cell-division',
        caption: 'NCERT Fig 5.7 & 5.8: Cell Division & DNA Copying — Mitosis vs Meiosis',
      };
    }
    if (text.includes('fundamental unit of life') || text.includes('organelle') || text.includes('prokaryote') || text.includes('microorganism') || text.includes('invisible living')) {
      return {
        family: 'bio',
        id: 'plant-animal-cell',
        caption: 'NCERT Fig 5.5 & 5.6: Plant Cell vs Animal Cell & Key Organelles',
      };
    }
    if (text.includes('meristem')) {
      return {
        family: 'bio',
        id: 'meristem-plant',
        caption: 'NCERT Fig 6.2: Location of Apical, Intercalary & Lateral Meristematic Tissue',
      };
    }
    if (text.includes('parenchyma') || text.includes('xylem') || text.includes('phloem') || text.includes('permanent') || text.includes('life processes in plants') || text.includes('photosynthesis')) {
      return {
        family: 'bio',
        id: 'plant-permanent',
        caption: 'NCERT Plant Tissues: Parenchyma, Collenchyma, Sclerenchyma & Xylem/Phloem',
      };
    }
    if (text.includes('budding') || text.includes('fission') || text.includes('vegetative') || text.includes('tissue culture') || text.includes('asexual') || text.includes('spore') || text.includes('fragmentation') || text.includes('regeneration')) {
      return {
        family: 'bio',
        id: 'asexual-reproduction',
        caption: 'NCERT Asexual Reproduction: Binary Fission in Amoeba & Budding in Hydra',
      };
    }
    if ((text.includes('tissue') && !text.includes('tissue culture')) || text.includes('epithelial') || text.includes('muscular') || text.includes('neuron')) {
      return {
        family: 'bio',
        id: 'animal-tissues',
        caption: 'NCERT Animal Tissues: Neuron (Nerve Cell) & Striated, Smooth, Cardiac Muscles',
      };
    }
    if (text.includes('reproduc') || text.includes('embryo') || text.includes('fertilis') || text.includes('metamorphosis')) {
      return {
        family: 'bio',
        id: 'human-reproduction',
        caption: 'NCERT Sexual Reproduction: Gametes → Fertilisation → Zygote → Embryo → Foetus',
      };
    }
    if (text.includes('adolescen') || text.includes('endocrine') || text.includes('hormone') || text.includes('puberty') || text.includes('sex determination')) {
      return {
        family: 'bio',
        id: 'endocrine-adolescence',
        caption: 'NCERT Endocrine Glands & XX / XY Chromosomal Sex Determination',
      };
    }
    if (text.includes('respir') || text.includes('nephron') || text.includes('excret')) {
      return {
        family: 'bio',
        id: 'respiration-nephron',
        caption: 'NCERT Life Processes: 3 Glucose Pathways & Human Kidney Nephron',
      };
    }
    if (text.includes('heart') || text.includes('circulation') || text.includes('life processes') || text.includes('nutrition') || text.includes('digestion')) {
      return {
        family: 'bio',
        id: 'human-heart',
        caption: 'NCERT Human Heart (4 Chambers) & Double Circulation Pathway',
      };
    }
    if (text.includes('brain') || text.includes('reflex') || text.includes('nervous') || text.includes('control and coordination')) {
      return {
        family: 'bio',
        id: 'brain-reflex',
        caption: 'NCERT Control & Coordination: Reflex Arc & Human Brain Divisions',
      };
    }
    if (text.includes('mendel') || text.includes('heredity') || text.includes('dihybrid') || text.includes('monohybrid')) {
      return {
        family: 'bio',
        id: 'mendel-heredity',
        caption: 'NCERT Genetics: Mendel’s Monohybrid Cross & F₂ Punnett Square (3 : 1)',
      };
    }
    if (text.includes('environment') || text.includes('trophic') || text.includes('ecosystem') || text.includes('harmony') || text.includes('ozone') || text.includes('food chain')) {
      return {
        family: 'bio',
        id: 'ecosystem-10pct',
        caption: 'NCERT Ecology: 10% Energy Transfer Pyramid & Biological Magnification',
      };
    }
    return {
      family: 'bio',
      id: 'food-crop-husbandry',
      caption: 'NCERT Agricultural Systems: Cropping Patterns, Kharif/Rabi & Composite Fish Culture',
    };
  }

  // Physics & Chemistry matches (Classes 6-10)
  if (text.includes('atom') || text.includes('molecule') || text.includes('bohr') || text.includes('isotope')) {
    return {
      family: 'phychem',
      id: 'atom-bohr',
      caption: 'NCERT Structure of Atom: Bohr Energy Shells (2n²) & Isotopes/Isobars',
    };
  }
  if (text.includes('matter') || text.includes('water') || text.includes('evaporation') || text.includes('temperature') || text.includes('solution') || text.includes('separation')) {
    return {
      family: 'phychem',
      id: 'states-matter',
      caption: 'NCERT Matter & States: Solid, Liquid & Gas Particle Arrangement & Latent Heat',
    };
  }
  if (text.includes('light') || text.includes('mirror') || text.includes('lens') || text.includes('eye') || text.includes('prism') || text.includes('refraction') || text.includes('reflection')) {
    return {
      family: 'phychem',
      id: 'optics-lenses',
      caption: 'NCERT Optics: Convex Lens Ray Diagram & Prism VIBGYOR Dispersion',
    };
  }
  if (text.includes('electric') || text.includes('circuit') || text.includes('magnet') || text.includes('ohm') || text.includes('current') || text.includes('solenoid')) {
    return {
      family: 'phychem',
      id: 'circuits-magnets',
      caption: 'NCERT Electricity & Magnetism: Series vs Parallel Circuits & Solenoid Poles',
    };
  }
  if (text.includes('motion') || text.includes('force') || text.includes('gravitation') || text.includes('work') || text.includes('sound') || text.includes('pressure') || text.includes('measurement')) {
    return {
      family: 'phychem',
      id: 'motion-graphs',
      caption: 'NCERT Mechanics: Velocity-Time (v-t) Graph & Core Physics Formula Sheet',
    };
  }

  return {
    family: 'phychem',
    id: 'acids-metals-carbon',
    caption: 'NCERT Chemistry: Universal pH Scale (0–14) & Acids vs Bases Indicators',
  };
}

interface ScienceDiagramProps {
  subjectName?: string;
  chapterTitle: string;
  topicTitle: string;
}

export const ScienceDiagram: React.FC<ScienceDiagramProps> = ({
  subjectName,
  chapterTitle,
  topicTitle,
}) => {
  const [zoomOpen, setZoomOpen] = useState(false);
  const match = resolveScienceDiagram({ subjectName, chapterTitle, topicTitle });
  if (!match) return null;

  const graphic =
    match.family === 'bio' ? renderBioDiagram(match.id) : renderPhyChemDiagram(match.id);

  return (
    <>
      <div className="rounded-xl border border-[#262934] bg-[#0F1117] p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8E9BFF]">
            <ImageIcon className="h-3.5 w-3.5" /> NCERT Diagram Plate
          </span>
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#262934] bg-[#161922] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-[#3A4052] hover:text-white"
          >
            <Maximize2 className="h-3 w-3" /> Enlarge
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#262934] bg-[#0B0C10] p-2.5">
          {graphic}
        </div>
        <p className="mt-2 text-center text-[11px] font-medium text-zinc-400">{match.caption}</p>
      </div>

      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="w-full max-w-4xl rounded-xl border border-[#262934] bg-[#13151B] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-zinc-100">{match.caption}</span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Close diagram zoom"
                className="rounded-lg border border-[#262934] bg-[#1A1D26] p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-lg border border-[#262934] bg-[#0B0C10] p-3">{graphic}</div>
          </div>
        </div>
      )}
    </>
  );
};
