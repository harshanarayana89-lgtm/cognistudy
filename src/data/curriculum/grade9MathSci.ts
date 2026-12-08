import { buildCurriculumBundle } from './builder';
import { GRADE_9_MATH_PACKS } from './grade9Math';
import { GRADE_9_SCI_PACKS } from './grade9Sci';

export const GRADE_9_MATH_SCI_CURRICULUM = buildCurriculumBundle([
  ...GRADE_9_MATH_PACKS,
  ...GRADE_9_SCI_PACKS,
]);
