-- La table course_sections a été créée après le grant global accordé à
-- service_role. PostgREST refuse donc au rôle serveur l'accès à cette table.
-- Les futures tables devront recevoir le même grant explicitement.
grant all on public.course_sections to service_role;
