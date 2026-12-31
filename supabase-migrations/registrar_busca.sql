-- registrar_busca: única forma de gravar uma análise. p_provider/p_host têm valor padrão para
-- clientes antigos, que só gravam GitHub. O DROP da assinatura antiga evita duas versões
-- coexistindo (o PostgREST não saberia qual chamar).
-- rejeita payloads absurdamente grandes antes de inserir.
DROP FUNCTION IF EXISTS public.registrar_busca(text, text, text, bigint, bigint, bigint, bigint, numeric, timestamp with time zone, jsonb);
DROP FUNCTION IF EXISTS public.registrar_busca(text, text, text, bigint, bigint, bigint, bigint, numeric, timestamp with time zone, jsonb, text, text);

CREATE OR REPLACE FUNCTION public.registrar_busca(
  p_repo_name text, p_owner_type text, p_language text, p_stars bigint,
  p_forks bigint, p_issues bigint, p_subscribers bigint, p_health_score numeric,
  p_last_push_at timestamp with time zone, p_full_report jsonb DEFAULT NULL::jsonb,
  p_provider text DEFAULT 'github'::text, p_host text DEFAULT 'github.com'::text
)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  new_id bigint;
begin
  if p_full_report is not null and octet_length(p_full_report::text) > 500000 then
    raise exception 'full_report payload excede o limite de 500KB';
  end if;

  if p_repo_name is null or length(p_repo_name) > 300 then
    raise exception 'repo_name inválido ou excede o tamanho esperado';
  end if;

  -- O par (plataforma, host) é validado pela constraint da tabela.
  if p_provider is null or p_host is null then
    raise exception 'provider e host são obrigatórios';
  end if;

  insert into analytics_searches (
    repo_name, owner_type, language, stars, forks, issues, subscribers,
    health_score, last_push_at, full_report, provider, host
  )
  values (
    p_repo_name, p_owner_type, p_language, p_stars, p_forks, p_issues, p_subscribers,
    p_health_score, p_last_push_at, p_full_report, p_provider, lower(p_host)
  )
  returning id into new_id;

  return new_id;
end;
$function$;

GRANT EXECUTE ON FUNCTION public.registrar_busca(text, text, text, bigint, bigint, bigint, bigint, numeric, timestamp with time zone, jsonb, text, text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
