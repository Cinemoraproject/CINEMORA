-- Remove the exact duplicate public-read policy.
DROP POLICY IF EXISTS "Public can view published contents" ON public.contents;

-- Use the active CINEMORA admin registry instead of a hard-coded user UUID.
DROP POLICY IF EXISTS "Admin can delete contents" ON public.contents;
CREATE POLICY "Admin can delete contents"
  ON public.contents FOR DELETE TO authenticated
  USING (public.is_cinemora_admin());

DROP POLICY IF EXISTS "Admin can insert contents" ON public.contents;
CREATE POLICY "Admin can insert contents"
  ON public.contents FOR INSERT TO authenticated
  WITH CHECK (public.is_cinemora_admin());

DROP POLICY IF EXISTS "Admin can view all contents" ON public.contents;
CREATE POLICY "Admin can view all contents"
  ON public.contents FOR SELECT TO authenticated
  USING (public.is_cinemora_admin());

DROP POLICY IF EXISTS "Admin can update contents" ON public.contents;
CREATE POLICY "Admin can update contents"
  ON public.contents FOR UPDATE TO authenticated
  USING (public.is_cinemora_admin())
  WITH CHECK (public.is_cinemora_admin());

DROP POLICY IF EXISTS "Admin can manage episodes" ON public.episodes;
CREATE POLICY "Admin can manage episodes"
  ON public.episodes FOR ALL TO authenticated
  USING (public.is_cinemora_admin())
  WITH CHECK (public.is_cinemora_admin());

DROP POLICY IF EXISTS "Admin can manage seasons" ON public.seasons;
CREATE POLICY "Admin can manage seasons"
  ON public.seasons FOR ALL TO authenticated
  USING (public.is_cinemora_admin())
  WITH CHECK (public.is_cinemora_admin());
