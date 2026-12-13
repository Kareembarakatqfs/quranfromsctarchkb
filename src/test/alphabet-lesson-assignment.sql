-- Regression test: the 15-question alphabet test belongs to Lesson 1,
-- and is the only published test students can open for that lesson.
SELECT 1 / CASE WHEN (
  SELECT count(*) = 1
  FROM public.tests t
  JOIN public.lessons l ON l.id = t.lesson_id
  WHERE l.id = '85f48448-dc07-4894-91ab-43f58ff6eac2'
    AND l.sort_order = 1
    AND t.published
    AND t.id = '4acfef02-1d32-4f52-8585-a2afe059b0ef'
    AND (SELECT count(*) FROM public.questions q WHERE q.test_id = t.id) = 15
) AND (
  SELECT count(*) = 1 FROM public.tests
  WHERE lesson_id = '85f48448-dc07-4894-91ab-43f58ff6eac2' AND published
) THEN 1 ELSE 0 END AS alphabet_test_is_lesson_one;