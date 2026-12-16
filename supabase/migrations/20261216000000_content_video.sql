-- Journal public : média vidéo d'un vlog (chemin Storage ou lien externe).
-- Migration additive. À appliquer dans le SQL Editor Supabase.
alter table public.contents add column if not exists video_url text;
notify pgrst, 'reload schema';
