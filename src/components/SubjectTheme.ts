import { Atom, BookOpen, Briefcase, Calculator, Cpu, FlaskConical, Globe2, Microscope } from 'lucide-react';
import type { Subject } from '../types/domain';

export const SUBJECT_STYLE_MAP: Record<
  Subject['accent_color'],
  {
    badge: string;
    border: string;
    gradient: string;
    text: string;
    bar: string;
  }
> = {
  indigo: {
    badge: 'bg-[#1D2136] text-[#8E9BFF] border-[#2E3556]',
    border: 'border-[#262934] hover:border-[#4B5580]',
    gradient: 'bg-[#13151B]',
    text: 'text-[#8E9BFF]',
    bar: 'bg-[#6D7BFF]',
  },
  emerald: {
    badge: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60',
    border: 'border-[#262934] hover:border-emerald-700/70',
    gradient: 'bg-[#13151B]',
    text: 'text-emerald-400',
    bar: 'bg-emerald-500',
  },
  amber: {
    badge: 'bg-amber-950/60 text-amber-300 border-amber-800/60',
    border: 'border-[#262934] hover:border-amber-700/70',
    gradient: 'bg-[#13151B]',
    text: 'text-amber-400',
    bar: 'bg-amber-500',
  },
  rose: {
    badge: 'bg-rose-950/60 text-rose-300 border-rose-800/60',
    border: 'border-[#262934] hover:border-rose-700/70',
    gradient: 'bg-[#13151B]',
    text: 'text-rose-400',
    bar: 'bg-rose-500',
  },
  cyan: {
    badge: 'bg-sky-950/60 text-sky-300 border-sky-800/60',
    border: 'border-[#262934] hover:border-sky-700/70',
    gradient: 'bg-[#13151B]',
    text: 'text-sky-400',
    bar: 'bg-sky-500',
  },
  violet: {
    badge: 'bg-violet-950/60 text-violet-300 border-violet-800/60',
    border: 'border-[#262934] hover:border-violet-700/70',
    gradient: 'bg-[#13151B]',
    text: 'text-violet-400',
    bar: 'bg-violet-500',
  },
};

export function getSubjectIcon(icon: Subject['icon']) {
  switch (icon) {
    case 'calculator':
      return Calculator;
    case 'atom':
      return Atom;
    case 'microscope':
      return Microscope;
    case 'flask':
      return FlaskConical;
    case 'globe':
      return Globe2;
    case 'cpu':
      return Cpu;
    case 'briefcase':
      return Briefcase;
    default:
      return BookOpen;
  }
}
