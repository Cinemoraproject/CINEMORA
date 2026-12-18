-- Public catalog reads use the anonymous API role.
-- Authenticated users are admins and receive access through admin policies.
DROP POLICY IF EXISTS "Public can view published content" ON public.contents;
CREATE POLICY "Public can view published content"
  ON public.contents FOR SELECT TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public can view published episodes" ON public.episodes;
CREATE POLICY "Public can view published episodes"
  ON public.episodes FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.seasons
      JOIN public.contents ON public.contents.id = public.seasons.content_id
      WHERE public.seasons.id = public.episodes.season_id
        AND public.contents.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Public view published movies" ON public.movies;
CREATE POLICY "Public view published movies"
  ON public.movies FOR SELECT TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public can view published seasons" ON public.seasons;
CREATE POLICY "Public can view published seasons"
  ON public.seasons FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.contents
      WHERE public.contents.id = public.seasons.content_id
        AND public.contents.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Public view published series" ON public.series;
CREATE POLICY "Public view published series"
  ON public.series FOR SELECT TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Public view published series episodes" ON public.series_episodes;
CREATE POLICY "Public view published series episodes"
  ON public.series_episodes FOR SELECT TO anon
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1
      FROM public.series_seasons AS s
      JOIN public.contents AS c ON c.id = s.content_id
      WHERE s.id = public.series_episodes.season_id
        AND s.status = 'published'
        AND c.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Public view published series seasons" ON public.series_seasons;
CREATE POLICY "Public view published series seasons"
  ON public.series_seasons FOR SELECT TO anon
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1
      FROM public.contents AS c
      WHERE c.id = public.series_seasons.content_id
        AND c.status = 'published'
    )
  );
