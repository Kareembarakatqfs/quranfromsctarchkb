CREATE TABLE public.slide_downloads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  downloaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX slide_downloads_lesson_idx ON public.slide_downloads (lesson_id, downloaded_at DESC);
GRANT SELECT, INSERT ON public.slide_downloads TO authenticated;
GRANT ALL ON public.slide_downloads TO service_role;
ALTER TABLE public.slide_downloads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own download insert" ON public.slide_downloads FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.lessons l WHERE l.id = lesson_id AND (l.published OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "admins read downloads" ON public.slide_downloads FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));