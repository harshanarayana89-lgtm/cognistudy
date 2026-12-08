-- CogniStudy v2 — Starter Seed Data for Supabase
-- Run this AFTER schema.sql in Supabase SQL Editor.

insert into public.subjects (id, slug, name, description, accent_color, icon, sort_order) values
  ('11111111-1111-4111-8111-111111111101', 'mathematics', 'Mathematics', 'Number Systems, Polynomials, Geometry & NCERT problem mastery.', 'indigo', 'calculator', 1),
  ('11111111-1111-4111-8111-111111111105', 'biology', 'Biology', 'The Fundamental Unit of Life, Plant & Animal Tissues, and cell mastery.', 'emerald', 'microscope', 2),
  ('11111111-1111-4111-8111-111111111106', 'physics', 'Physics', 'Motion, graphs, equations of kinematics & Newtonian mechanics.', 'indigo', 'atom', 3),
  ('11111111-1111-4111-8111-111111111102', 'chemistry', 'Chemistry', 'Matter in Our Surroundings, latent heat, states & particle theory.', 'emerald', 'flask', 4),
  ('11111111-1111-4111-8111-111111111103', 'social-science', 'Social Science', 'History, Geography & Civics timelines, maps, and assertion drills.', 'amber', 'globe', 5),
  ('11111111-1111-4111-8111-111111111104', 'english', 'English', 'Beehive Literature, Grammar Editing, Modals & Tenses precision.', 'rose', 'book', 6)
on conflict (slug) do nothing;

insert into public.chapters (id, subject_id, slug, chapter_number, title, summary, boss_name, boss_title, concept_notes, is_published, sort_order) values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'number-systems', 1, 'Number Systems',
    'Rational & irrational numbers, decimal expansions, surds & rationalizing denominators.',
    'Root Sentinel', 'Guardian of Irrationals',
    '[{"title":"Rational vs Irrational Numbers","summary":"Rational numbers can be written as p/q (q ≠ 0); irrationals have non-terminating, non-repeating decimals.","key_points":["Terminating or recurring decimals are rational.","π, √2, √3 are irrational.","Infinitely many rationals & irrationals exist between any two reals."],"formula_or_rule":"q = 2^m × 5^n ⟹ Terminating decimal","exam_trap":"22/7 is rational while π is irrational."}]'::jsonb,
    true, 1
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111101',
    'polynomials', 2, 'Polynomials',
    'Degree, zeroes of a polynomial, Factor Theorem, and 8 core algebraic identities.',
    'Identity Warden', 'Keeper of Cubic Expansions',
    '[{"title":"Factor Theorem & Identities","summary":"(x − a) is a factor of p(x) iff p(a) = 0.","key_points":["Degree = highest non-zero exponent.","If x + y + z = 0, then x³ + y³ + z³ = 3xyz."],"formula_or_rule":"(x + y)³ = x³ + y³ + 3xy(x + y)","exam_trap":"To check (x + 2), evaluate p(−2), not p(2)."}]'::jsonb,
    true, 2
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111102',
    'matter-in-our-surroundings', 1, 'Matter in Our Surroundings',
    'Particle nature of matter, states, latent heat, sublimation & cooling by evaporation.',
    'Phase Shifter', 'Lord of Latent Heat',
    '[{"title":"States, Latent Heat & Evaporation","summary":"Particles of matter have space, move continuously, and attract each other.","key_points":["T(K) = t(°C) + 273","Higher humidity slows evaporation; higher wind/surface area speeds it up."],"formula_or_rule":"T(K) = t(°C) + 273","exam_trap":"Steam at 100°C has more energy than water at 100°C due to latent heat of vaporization."}]'::jsonb,
    true, 1
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    '11111111-1111-4111-8111-111111111103',
    'french-revolution', 1, 'The French Revolution',
    'Three Estates, Bastille 1789, Declaration of Rights, Jacobins & Reign of Terror.',
    'Bastille Keeper', 'Sentinel of the Old Regime',
    '[{"title":"Estates & 1789 Outbreak","summary":"Clergy (1st) and Nobility (2nd) enjoyed tax exemptions while the 3rd Estate paid Taille and Tithes.","key_points":["14 July 1789: Storming of the Bastille.","1791 Constitution made France a constitutional monarchy."],"exam_trap":"Women were passive citizens in 1791 and won voting rights in France in 1946."}]'::jsonb,
    true, 1
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    '11111111-1111-4111-8111-111111111104',
    'the-fun-they-had', 1, 'The Fun They Had',
    'Isaac Asimov’s futuristic story contrasting mechanical teachers with old human schools.',
    'Chrono-Tutor', '2157 Mechanical Proctor',
    '[{"title":"Themes & Year 2157","summary":"Margie (11) and Tommy (13) find an old printed book in 2157.","key_points":["County Inspector slowed Margie’s Geography sector.","Theme: value of shared human classrooms."],"exam_trap":"Diary date is 17 May 2157."}]'::jsonb,
    true, 1
  ),
  (
    '22222222-2222-4222-8222-222222222206',
    '11111111-1111-4111-8111-111111111105',
    'tissues', 6, 'Tissues',
    'Meristematic vs permanent plant tissues (xylem, phloem) & 4 animal tissue types.',
    'Xylem Warden', 'Master of Plant & Animal Tissues',
    '[{"title":"Plant & Animal Tissues","summary":"Meristematic cells divide actively; permanent plant & 4 animal tissues specialize.","key_points":["Apical/Lateral/Intercalary meristems","Tendon = Muscle to Bone; Ligament = Bone to Bone"],"formula_or_rule":"Xylem = Water | Phloem = Food","exam_trap":"Meristematic cells lack vacuoles."}]'::jsonb,
    true, 2
  )
on conflict (subject_id, slug) do nothing;

insert into public.flashcards (chapter_id, front, back, tag) values
  ('22222222-2222-4222-8222-222222222201', 'Rationalising factor of (√7 − √3)?', '(√7 + √3), giving 7 − 3 = 4.', 'Formula'),
  ('22222222-2222-4222-8222-222222222202', 'If x + y + z = 0, what is x³ + y³ + z³?', '3xyz', 'Identity'),
  ('22222222-2222-4222-8222-222222222203', 'Convert 300 K to Celsius.', '27°C (300 − 273)', 'Conversion'),
  ('22222222-2222-4222-8222-222222222204', 'Who wrote "Two Treatises of Government"?', 'John Locke', 'Thinker'),
  ('22222222-2222-4222-8222-222222222205', 'Who is the author of "The Fun They Had"?', 'Isaac Asimov', 'Author'),
  ('22222222-2222-4222-8222-222222222206', 'Tendon vs Ligament — which joins bone to bone?', 'Ligament joins bone to bone; Tendon joins muscle to bone.', 'Exam Trap');

insert into public.questions (chapter_id, prompt, options, correct_index, explanation, difficulty, question_type, is_boss_question) values
  ('22222222-2222-4222-8222-222222222201', 'Which of the following numbers is irrational?', '["√(4/9)", "√12 / √3", "√7", "0.3333..."]'::jsonb, 2, '√7 is non-terminating and non-repeating, hence irrational.', 'easy', 'mcq', true),
  ('22222222-2222-4222-8222-222222222201', 'If x = 3 + 2√2, what is x + 1/x?', '["4√2", "6", "3", "2√2"]'::jsonb, 1, '1/x = 3 − 2√2, so x + 1/x = 6.', 'medium', 'mcq', true),
  ('22222222-2222-4222-8222-222222222202', 'If (x + 1) is a factor of 2x² + kx, find k.', '["−2", "2", "1", "−1"]'::jsonb, 1, 'p(−1) = 2 − k = 0 ⟹ k = 2.', 'medium', 'mcq', true),
  ('22222222-2222-4222-8222-222222222203', 'Which factor DECREASES the rate of evaporation?', '["Surface area", "Wind speed", "Humidity", "Temperature"]'::jsonb, 2, 'High humidity reduces the air capacity to hold more water vapour.', 'easy', 'mcq', true),
  ('22222222-2222-4222-8222-222222222204', 'Who led the Jacobin club during the Reign of Terror?', '["Louis XVI", "Maximilien Robespierre", "Napoleon", "Mirabeau"]'::jsonb, 1, 'Maximilien Robespierre led the Jacobins during 1793–1794.', 'easy', 'mcq', true),
  ('22222222-2222-4222-8222-222222222205', 'How old was Margie on 17 May 2157?', '["9", "11", "13", "15"]'::jsonb, 1, 'Margie was 11 years old and Tommy was 13.', 'easy', 'mcq', true),
  ('22222222-2222-4222-8222-222222222206', 'Which connective tissue joins one bone to another bone?', '["Tendon", "Ligament", "Areolar tissue", "Cartilage"]'::jsonb, 1, 'Ligaments join bone to bone; tendons join muscle to bone.', 'easy', 'mcq', true);

insert into public.badges (code, title, description, icon) values
  ('first_victory', 'First Victory', 'Complete your first practice quiz.', 'sparkles'),
  ('boss_slayer', 'Boss Slayer', 'Defeat any Chapter Boss Battle.', 'sword'),
  ('streak_3', '3-Day Flame', 'Keep a 3-day study streak alive.', 'flame'),
  ('accuracy_ace', 'Accuracy Ace', 'Score 90%+ on any quiz or boss battle.', 'target'),
  ('duel_winner', 'Arena Challenger', 'Enter or win an Arena duel.', 'trophy')
on conflict (code) do nothing;

insert into public.announcements (title, body, is_active) values
  ('Weekly Class 9 Sprint: Beat 2 Chapter Bosses!', 'Focus on Number Systems & Matter in Our Surroundings this week. Top 3 students on the leaderboard unlock the Board Challenger badge.', true);
