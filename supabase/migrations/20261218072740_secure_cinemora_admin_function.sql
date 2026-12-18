REVOKE EXECUTE ON FUNCTION public.is_cinemora_admin() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_cinemora_admin()
  TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;
