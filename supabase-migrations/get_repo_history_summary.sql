-- get_repo_history_summary: histórico enxuto para a Timeline e o Benchmark.
-- Data: 2026-12-31
--
-- Por quê: get_repo_history devolve o full_report inteiro de todas as análises
-- (assertlab/bisolhador: 146 linhas, 25,9 MB) e passou a ser cancelada por
-- tempo ("canceling statement due to statement timeout"). As duas telas usam
-- poucos campos e um ponto por dia.
--
-- Devolve, para cada dia (fuso America/Recife, o mesmo do app), a análise mais
-- recente que tem relatório, do dia mais novo para o mais antigo. full_report
-- mantém a forma do original, só com os campos que o app lê: ao ler um campo
-- novo em src/utils/timelineData.js ou src/utils/benchmarkData.js (inclusive
-- via normalizeSnapshotProcessMetrics), acrescentar aqui também.
--
-- Até 2026-10 o relatório era gravado como STRING JSON dentro do jsonb; os dois
-- formatos são aceitos. Texto que o banco não converte é ignorado, como no app
-- (parseFullReport): uma linha ruim não derruba o histórico inteiro.
--
-- Substitui a versão que só recebia o nome; rodar DEPOIS de analytics_searches.sql
-- (usa provider e host). get_repo_history continua, para quem estiver com a
-- versão antiga do app aberta. ORDEM: rodar este SQL ANTES de publicar o app.
-- Rodar no SQL Editor do Supabase. Idempotente.
-- p_provider/p_host (fase 4 do GitLab): sem eles, o histórico é do GitHub, como sempre foi.
DROP FUNCTION IF EXISTS public.get_repo_history_summary(text, text, text);
DROP FUNCTION IF EXISTS public.get_repo_history_summary(text);

CREATE OR REPLACE FUNCTION public.get_repo_history_summary(
  p_repo_name text,
  p_provider text DEFAULT 'github',
  p_host text DEFAULT 'github.com'
)
RETURNS TABLE (
  id bigint,
  created_at timestamp with time zone,
  full_report jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row record;
  v_report jsonb;
  v_day date;
  v_done date; -- dia já devolvido
BEGIN
  -- Primeiro só id e data: o relatório (grande) só é lido nas linhas que podem sair.
  FOR v_row IN
    SELECT s.id, s.created_at
    FROM analytics_searches s
    WHERE s.provider = p_provider
      AND s.host = LOWER(p_host)
      AND LOWER(s.repo_name) = LOWER(p_repo_name)
    ORDER BY s.created_at DESC, s.id DESC
  LOOP
    v_day := (v_row.created_at AT TIME ZONE 'America/Recife')::date;
    CONTINUE WHEN v_day = v_done;

    SELECT s.full_report INTO v_report FROM analytics_searches s WHERE s.id = v_row.id;
    IF jsonb_typeof(v_report) = 'string' THEN
      BEGIN
        v_report := (v_report #>> '{}')::jsonb;
      EXCEPTION WHEN data_exception OR program_limit_exceeded THEN
        v_report := NULL;
      END;
    END IF;
    CONTINUE WHEN jsonb_typeof(v_report) IS DISTINCT FROM 'object';

    v_done := v_day;
    id := v_row.id;
    created_at := v_row.created_at;
    full_report := jsonb_build_object(
      'subscribers', v_report -> 'subscribers',
      'language', v_report -> 'language',
      'primaryLanguage', v_report -> 'primaryLanguage',
      'metrics', jsonb_build_object(
        'stars', v_report #> '{metrics,stars}',
        'forks', v_report #> '{metrics,forks}',
        'openIssues', v_report #> '{metrics,openIssues}',
        'closedIssues', v_report #> '{metrics,closedIssues}',
        'leadTime', jsonb_build_object(
          'method', v_report #> '{metrics,leadTime,method}',
          'medianHours', v_report #> '{metrics,leadTime,medianHours}'
        ),
        'divergence', jsonb_build_object('avg', v_report #> '{metrics,divergence,avg}')
      ),
      'health', jsonb_build_object('score', v_report #> '{health,score}'),
      'codeReview', jsonb_build_object('method', v_report #> '{codeReview,method}'),
      'codeChurn', jsonb_build_object(
        'categoryKey', v_report #> '{codeChurn,categoryKey}',
        'ratio', v_report #> '{codeChurn,ratio}'
      ),
      'busFactor', jsonb_build_object(
        'percentage', v_report #> '{busFactor,percentage}',
        'topContributor', v_report #> '{busFactor,topContributor}'
      ),
      'busFactorAnalysis', jsonb_build_object('window', v_report #> '{busFactorAnalysis,window}'),
      'charts', jsonb_build_object('techStack', jsonb_build_array(
        jsonb_build_object('language', v_report #> '{charts,techStack,0,language}')
      ))
    );
    RETURN NEXT;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_repo_history_summary(text, text, text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';

COMMENT ON FUNCTION public.get_repo_history_summary(text, text, text) IS
  'Histórico enxuto (Timeline e Benchmark): última análise com relatório de cada dia (America/Recife), só com os campos que o app lê.';

-- Esperado: exatamente UMA linha, get_repo_history_summary(text, text, text).
SELECT oid::regprocedure AS deployed_signature FROM pg_proc WHERE proname = 'get_repo_history_summary';
