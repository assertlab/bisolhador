-- obter_snapshot: lê um snapshot pelo id (link permanente /?id=).
-- Versionada em 2026-12-31 a partir da função em produção; depois ganhou provider e host.
DROP FUNCTION IF EXISTS public.obter_snapshot(bigint);

CREATE OR REPLACE FUNCTION public.obter_snapshot(p_id bigint)
 RETURNS json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select json_build_object(
    'id', id,
    'full_report', full_report, -- O Frontend v2.8 vai ler isso
    -- Campos legacy para v2.7
    'repo_name', repo_name,
    'provider', provider,
    'host', host,
    'created_at', created_at,
    'stars', stars,
    'health_score', health_score,
    'owner_type', owner_type,
    'last_push_at', last_push_at
  )
  from analytics_searches
  where id = p_id;
$function$;

GRANT EXECUTE ON FUNCTION public.obter_snapshot(bigint) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';

SELECT oid::regprocedure AS deployed_signature FROM pg_proc WHERE proname = 'obter_snapshot';
