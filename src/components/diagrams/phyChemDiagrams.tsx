import React from 'react';

export const renderPhyChemDiagram = (id: string): React.ReactNode => {
  switch (id) {
    case 'atom-bohr':
      return (
        <svg viewBox="0 0 680 235" className="w-full h-auto" role="img" aria-label="Bohr Atomic Model Energy Shells K L M N">
          <text x="200" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">NCERT Bohr Atom: Energy Shells (2n² Rule)</text>
          <circle cx="195" cy="128" r="88" fill="none" stroke="#6366f1" strokeWidth="1.5" strokeDasharray="5 3" />
          <circle cx="195" cy="128" r="62" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="195" cy="128" r="36" fill="none" stroke="#34d399" strokeWidth="1.8" />
          <circle cx="195" cy="128" r="16" fill="#be123c" stroke="#fda4af" strokeWidth="2" />
          <text x="195" y="132" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">p⁺+n⁰</text>
          {/* electrons */}
          <circle cx="195" cy="92" r="4" fill="#6ee7b7" />
          <circle cx="195" cy="164" r="4" fill="#6ee7b7" />
          <circle cx="133" cy="128" r="4" fill="#7dd3fc" />
          <circle cx="257" cy="128" r="4" fill="#7dd3fc" />
          <text x="234" y="106" fill="#6ee7b7" fontSize="10" fontWeight="700">K (n=1): 2e⁻</text>
          <text x="262" y="128" fill="#7dd3fc" fontSize="10" fontWeight="700">L (n=2): 8e⁻</text>
          <text x="275" y="160" fill="#a5b4fc" fontSize="10" fontWeight="700">M (n=3): 18e⁻</text>

          <rect x="380" y="40" width="275" height="170" rx="14" fill="#0f172a" stroke="#6366f1" strokeWidth="1.5" />
          <text x="517" y="64" textAnchor="middle" fill="#c7d2fe" fontSize="12" fontWeight="700">Atomic Number vs Mass Number</text>
          <text x="400" y="95" fill="#7dd3fc" fontSize="11.5" fontWeight="700">Z = Number of Protons (p⁺)</text>
          <text x="400" y="120" fill="#fda4af" fontSize="11.5" fontWeight="700">A = Protons + Neutrons (p⁺ + n⁰)</text>
          <text x="400" y="150" fill="#6ee7b7" fontSize="11">• Isotopes: Same Z, Diff A (¹²C, ¹⁴C)</text>
          <text x="400" y="172" fill="#fde68a" fontSize="11">• Isobars: Diff Z, Same A (⁴⁰Ar, ⁴⁰Ca)</text>
          <text x="400" y="194" fill="#cbd5e1" fontSize="10.5">• Octet Rule: Outermost shell max = 8 e⁻</text>
        </svg>
      );

    case 'states-matter':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="States of Matter Particles and Phase Transitions">
          <text x="340" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">NCERT Particle Arrangement &amp; State Change (Latent Heat)</text>
          <rect x="25" y="42" width="175" height="135" rx="12" fill="#1e293b" stroke="#60a5fa" />
          <text x="112" y="62" textAnchor="middle" fill="#93c5fd" fontSize="12" fontWeight="700">SOLID</text>
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <circle key={`${r}-${c}`} cx={62 + c * 24} cy={84 + r * 20} r="7" fill="#3b82f6" stroke="#bfdbfe" />
            ))
          )}
          <text x="112" y="196" textAnchor="middle" fill="#bfdbfe" fontSize="10.5">Tightly packed · Fixed shape</text>

          <text x="220" y="114" textAnchor="middle" fill="#fde047" fontSize="16" fontWeight="700">⇄</text>

          <rect x="245" y="42" width="175" height="135" rx="12" fill="#082f49" stroke="#38bdf8" />
          <text x="332" y="62" textAnchor="middle" fill="#7dd3fc" fontSize="12" fontWeight="700">LIQUID</text>
          {[
            [276, 94], [312, 102], [350, 88], [386, 108],
            [284, 134], [326, 142], [362, 130], [392, 152],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="7.5" fill="#06b6d4" stroke="#cffafe" />
          ))}
          <text x="332" y="196" textAnchor="middle" fill="#bae6fd" fontSize="10.5">Slide past · Fixed volume only</text>

          <text x="440" y="114" textAnchor="middle" fill="#fde047" fontSize="16" fontWeight="700">⇄</text>

          <rect x="465" y="42" width="190" height="135" rx="12" fill="#3b0764" fillOpacity="0.55" stroke="#c084fc" />
          <text x="560" y="62" textAnchor="middle" fill="#e9d5ff" fontSize="12" fontWeight="700">GAS</text>
          {[
            [495, 86], [595, 92], [535, 132], [625, 148], [502, 154],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="7" fill="#a855f7" stroke="#f3e8ff" />
          ))}
          <text x="560" y="196" textAnchor="middle" fill="#e9d5ff" fontSize="10.5">Large gaps · Compressible</text>

          <text x="340" y="220" textAnchor="middle" fill="#fde68a" fontSize="10.5">Sublimation: Solid ⇄ Gas directly (Camphor, Dry Ice)  |  T(K) = t(°C) + 273</text>
        </svg>
      );

    case 'optics-lenses':
      return (
        <svg viewBox="0 0 680 235" className="w-full h-auto" role="img" aria-label="NCERT Convex Lens Ray Diagram and Prism Dispersion">
          <text x="205" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="12.5" fontWeight="700">Convex Lens Ray Diagram &amp; Sign Convention</text>
          <line x1="20" y1="125" x2="395" y2="125" stroke="#64748b" strokeWidth="1.5" />
          <ellipse cx="205" cy="125" rx="10" ry="74" fill="#38bdf8" fillOpacity="0.3" stroke="#7dd3fc" strokeWidth="2" />
          {/* Object beyond 2F1 */}
          <line x1="75" y1="125" x2="75" y2="75" stroke="#34d399" strokeWidth="3" />
          <polygon points="75,68 70,78 80,78" fill="#34d399" />
          {/* Ray 1 Parallel -> F2 */}
          <path d="M75,72 L205,72 L345,165" fill="none" stroke="#fde047" strokeWidth="1.8" />
          {/* Ray 2 through optical center O */}
          <line x1="75" y1="72" x2="345" y2="180" stroke="#f472b6" strokeWidth="1.8" />
          {/* Real Inverted Image between F2 and 2F2 */}
          <line x1="295" y1="125" x2="295" y2="160" stroke="#fb7185" strokeWidth="3" />
          <text x="75" y="142" textAnchor="middle" fill="#6ee7b7" fontSize="9.5">2F₁ Object</text>
          <text x="205" y="212" textAnchor="middle" fill="#7dd3fc" fontSize="10">O</text>
          <text x="270" y="118" textAnchor="middle" fill="#fde047" fontSize="9.5">F₂</text>
          <text x="342" y="118" textAnchor="middle" fill="#fde047" fontSize="9.5">2F₂</text>
          <text x="295" y="182" textAnchor="middle" fill="#fda4af" fontSize="9.5">Real &amp; Inverted Image</text>

          {/* Prism Right */}
          <line x1="415" y1="20" x2="415" y2="220" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="548" y="20" textAnchor="middle" fill="#e9d5ff" fontSize="12.5" fontWeight="700">Prism Dispersion (VIBGYOR)</text>
          <polygon points="535,55 470,175 600,175" fill="#38bdf8" fillOpacity="0.2" stroke="#7dd3fc" strokeWidth="2" />
          <line x1="430" y1="135" x2="495" y2="120" stroke="#ffffff" strokeWidth="2.5" />
          <line x1="572" y1="115" x2="645" y2="110" stroke="#ef4444" strokeWidth="2" />
          <line x1="574" y1="125" x2="645" y2="132" stroke="#eab308" strokeWidth="2" />
          <line x1="576" y1="135" x2="645" y2="155" stroke="#22c55e" strokeWidth="2" />
          <line x1="578" y1="145" x2="645" y2="178" stroke="#a855f7" strokeWidth="2" />
          <text x="652" y="113" fill="#fca5a5" fontSize="10">Red (Least bend)</text>
          <text x="652" y="180" fill="#d8b4fe" fontSize="10">Violet (Most)</text>
          <text x="548" y="208" textAnchor="middle" fill="#cbd5e1" fontSize="10">1/f = 1/v − 1/u (Lens) | Myopia: Concave | Hypermetropia: Convex</text>
        </svg>
      );

    case 'circuits-magnets':
      return (
        <svg viewBox="0 0 680 230" className="w-full h-auto" role="img" aria-label="Electric Circuits Series vs Parallel and Solenoid Magnetic Field">
          <text x="340" y="20" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="700">NCERT Electricity: Series vs Parallel &amp; Ohm’s Law (V = IR)</text>
          <rect x="25" y="42" width="195" height="150" rx="12" fill="#0f172a" stroke="#38bdf8" />
          <text x="122" y="64" textAnchor="middle" fill="#7dd3fc" fontSize="12" fontWeight="700">SERIES CIRCUIT</text>
          <rect x="52" y="88" width="44" height="22" rx="4" fill="#1e3a8a" stroke="#60a5fa" />
          <text x="74" y="103" textAnchor="middle" fill="#fff" fontSize="10">R₁</text>
          <line x1="96" y1="99" x2="145" y2="99" stroke="#fde047" strokeWidth="2" />
          <rect x="145" y="88" width="44" height="22" rx="4" fill="#1e3a8a" stroke="#60a5fa" />
          <text x="167" y="103" textAnchor="middle" fill="#fff" fontSize="10">R₂</text>
          <text x="122" y="142" textAnchor="middle" fill="#fde047" fontSize="11.5" fontWeight="700">Rs = R₁ + R₂ + R₃</text>
          <text x="122" y="164" textAnchor="middle" fill="#cbd5e1" fontSize="10">Same Current (I) · Voltages add</text>

          <rect x="242" y="42" width="195" height="150" rx="12" fill="#064e3b" fillOpacity="0.45" stroke="#34d399" />
          <text x="339" y="64" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="700">PARALLEL CIRCUIT</text>
          <rect x="298" y="82" width="82" height="20" rx="4" fill="#065f46" stroke="#34d399" />
          <text x="339" y="96" textAnchor="middle" fill="#fff" fontSize="10">R₁</text>
          <rect x="298" y="110" width="82" height="20" rx="4" fill="#065f46" stroke="#34d399" />
          <text x="339" y="124" textAnchor="middle" fill="#fff" fontSize="10">R₂</text>
          <text x="339" y="152" textAnchor="middle" fill="#6ee7b7" fontSize="11.5" fontWeight="700">1/Rp = 1/R₁ + 1/R₂</text>
          <text x="339" y="172" textAnchor="middle" fill="#cbd5e1" fontSize="10">Same Voltage (V) · Used in Homes</text>

          <rect x="460" y="42" width="195" height="150" rx="12" fill="#312e81" fillOpacity="0.45" stroke="#818cf8" />
          <text x="557" y="64" textAnchor="middle" fill="#c7d2fe" fontSize="12" fontWeight="700">BAR MAGNET &amp; SOLENOID</text>
          <rect x="492" y="96" width="65" height="32" fill="#dc2626" stroke="#fca5a5" />
          <text x="524" y="117" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">N</text>
          <rect x="557" y="96" width="65" height="32" fill="#2563eb" stroke="#93c5fd" />
          <text x="589" y="117" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">S</text>
          <text x="557" y="154" textAnchor="middle" fill="#e0e7ff" fontSize="10.5">Outside: N → S | Inside: S → N</text>
          <text x="557" y="172" textAnchor="middle" fill="#cbd5e1" fontSize="10">Solenoid core = Uniform field</text>
          <text x="340" y="214" textAnchor="middle" fill="#fde68a" fontSize="10.5">H = I²Rt (Joule Heating) | P = VI = I²R = V²/R</text>
        </svg>
      );

    case 'motion-graphs':
      return (
        <svg viewBox="0 0 680 225" className="w-full h-auto" role="img" aria-label="Velocity-Time and Distance-Time Physics Graphs">
          <text x="340" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">NCERT Kinematics: Velocity-Time (v-t) Graph &amp; Force Diagram</text>
          {/* v-t graph */}
          <line x1="65" y1="175" x2="295" y2="175" stroke="#94a3b8" strokeWidth="2" />
          <line x1="65" y1="175" x2="65" y2="42" stroke="#94a3b8" strokeWidth="2" />
          <polygon points="65,135 260,65 260,175 65,175" fill="#6366f1" fillOpacity="0.28" />
          <line x1="65" y1="135" x2="260" y2="65" stroke="#38bdf8" strokeWidth="3" />
          <text x="52" y="138" textAnchor="end" fill="#bae6fd" fontSize="11">u</text>
          <text x="52" y="68" textAnchor="end" fill="#bae6fd" fontSize="11">v</text>
          <text x="260" y="192" textAnchor="middle" fill="#cbd5e1" fontSize="11">Time (t)</text>
          <text x="165" y="136" textAnchor="middle" fill="#c7d2fe" fontSize="11" fontWeight="700">Shaded Area = Distance (s)</text>
          <text x="160" y="84" textAnchor="middle" fill="#fde047" fontSize="10.5" fontWeight="700">Slope = a = (v−u)/t</text>

          <rect x="335" y="42" width="320" height="150" rx="14" fill="#0f172a" stroke="#34d399" />
          <text x="495" y="66" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="700">Key Physics Formula Sheet</text>
          <text x="355" y="96" fill="#e2e8f0" fontSize="11">1. v = u + at  |  s = ut + ½at²  |  v² − u² = 2as</text>
          <text x="355" y="122" fill="#7dd3fc" fontSize="11">2. Newton’s 2nd Law: F = ma (1 N = 1 kg·m/s²)</text>
          <text x="355" y="148" fill="#fde68a" fontSize="11">3. Momentum: p = mv  |  Gravity: g = GM / R²</text>
          <text x="355" y="174" fill="#fda4af" fontSize="11">4. Work = F·s·cosθ  |  KE = ½mv²  |  PE = mgh</text>
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 680 220" className="w-full h-auto" role="img" aria-label="pH Scale Acids Bases and Carbon Bonding">
          <text x="340" y="20" textAnchor="middle" fill="#6ee7b7" fontSize="13" fontWeight="700">NCERT Chemistry: Universal pH Scale (0–14) &amp; Reaction Check</text>
          {/* pH rainbow bar */}
          <defs>
            <linearGradient id="phGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="35%" stopColor="#f59e0b" />
              <stop offset="50%" stopColor="#22c55e" />
              <stop offset="70%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <rect x="40" y="55" width="600" height="32" rx="10" fill="url(#phGrad)" stroke="#cbd5e1" />
          <text x="48" y="106" fill="#fca5a5" fontSize="11" fontWeight="700">0 (Strong Acid HCl)</text>
          <text x="340" y="106" textAnchor="middle" fill="#86efac" fontSize="11.5" fontWeight="700">7 (Neutral Pure H₂O)</text>
          <text x="632" y="106" textAnchor="end" fill="#a5b4fc" fontSize="11" fontWeight="700">14 (Strong Base NaOH)</text>

          <rect x="40" y="128" width="290" height="72" rx="12" fill="#450a0a" fillOpacity="0.45" stroke="#fb7185" />
          <text x="185" y="152" textAnchor="middle" fill="#fecdd3" fontSize="11.5" fontWeight="700">Acids (pH &lt; 7): H⁺ Ions in Water</text>
          <text x="185" y="174" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Turns Blue Litmus RED · Methyl Orange → Red</text>

          <rect x="350" y="128" width="290" height="72" rx="12" fill="#1e1b4b" fillOpacity="0.65" stroke="#818cf8" />
          <text x="495" y="152" textAnchor="middle" fill="#c7d2fe" fontSize="11.5" fontWeight="700">Bases (pH &gt; 7): OH⁻ Ions in Water</text>
          <text x="495" y="174" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Turns Red Litmus BLUE · Phenolphthalein → Pink</text>
        </svg>
      );
  }
};
