import { useQuery } from '@tanstack/react-query';
import analytics from '../services/analytics.js';
import { createMockRepoData, parseFullReport } from '../utils/snapshotAdapter.js';
import { normalizeSnapshotProcessMetrics } from '../utils/prReviewStats.js';
import { normalizeSnapshotContributors } from '../utils/contributors.js';
import { normalizeSnapshotActivity } from '../utils/activityStats.js';
import { normalizeSnapshotPractices } from '../utils/projectPractices.js';
import { normalizeSnapshotAiProcess } from '../utils/aiProcess.js';
import { withCheckedLinks } from '../utils/savedReport.js';
import { parseRepoRef, savedRowRef, repoWebUrl } from '../utils/repoRef.js';
import { CACHE_STALE_TIME_MS } from '../constants.js';

// Converte o registro do Supabase no formato que o Dashboard renderiza:
// full_report (JSON completo) quando existe, senão um mock a partir das colunas.
// Exportada para os testes.
export function toRepoData(snapshotResult) {
  const report = parseFullReport(snapshotResult.full_report, 'useSnapshot');
  let data = report ? normalizeSnapshotAiProcess(normalizeSnapshotPractices(normalizeSnapshotActivity(normalizeSnapshotContributors(normalizeSnapshotProcessMetrics(report))))) : createMockRepoData(snapshotResult);

  // As colunas dizem de onde é o projeto, não o relatório. GitLab: só instâncias aceitas por este
  // build, e o link vem do par conferido (a página não aponta para um host qualquer gravado no banco).
  if (snapshotResult.provider === 'gitlab') {
    const ref = savedRowRef(snapshotResult);
    if (!ref) throw new Error(`Snapshot de um projeto fora das instâncias aceitas: ${snapshotResult.host}`);
    Object.assign(data, { provider: ref.provider, host: ref.host, fullName: ref.path, url: repoWebUrl(ref) });
  } else {
    const github = { provider: 'github', host: 'github.com' };
    const ref = savedRowRef({ ...snapshotResult, ...github });
    // Sem nome válido não há link
    Object.assign(data, github, { fullName: ref?.path ?? data.fullName, url: ref ? repoWebUrl(ref) : null });
  }

  data = withCheckedLinks(data, data.host);

  if (typeof data === 'object') {
    data.analysisDate = snapshotResult.created_at || new Date().toISOString();
  }

  return data;
}

async function fetchSnapshot({ id, repo, date }) {
  // ?repo= aceita as mesmas formas da busca: owner/repo (GitHub) ou host/grupo/projeto (GitLab)
  const { ref } = id ? {} : parseRepoRef(repo);
  if (!id && !ref) throw new Error(`Repositório inválido: ${repo}`);
  const snapshotResult = id
    ? await analytics.getSnapshot(Number(id))
    : await analytics.getSnapshotByDate(ref, date);

  // Lança em vez de retornar null: o TanStack cachearia null como sucesso
  // (com staleTime Infinity para ?id=), e uma falha momentânea do Supabase
  // ficaria presa até o garbage collection. Erro é refeito ao revisitar a URL.
  // getSnapshot/getSnapshotByDate retornam null tanto para "não existe" quanto para falha de rede.
  if (!snapshotResult) {
    const message = id
      ? `Snapshot ${id} não encontrado`
      : `Nenhum registro encontrado para ${repo} em ${date}`;
    console.error('[useSnapshot] Erro ao carregar snapshot:', message);
    throw new Error(message);
  }

  return toRepoData(snapshotResult);
}

// Lê da URL qual snapshot exibir. `?id=` (permalink imutável) tem prioridade
// sobre `?repo=&date=` (busca semântica); null quando a URL não é de snapshot.
export function getSnapshotParams(searchParams) {
  const id = searchParams.get('id');
  if (id) return { id };
  const repo = searchParams.get('repo');
  const date = searchParams.get('date');
  return repo && date ? { repo, date } : null;
}

const VALID_SNAPSHOT_ID = /^\d+$/;

export function useSnapshot(params) {
  const invalidId = Boolean(params?.id) && !VALID_SNAPSHOT_ID.test(params.id);

  const { data, isLoading, error } = useQuery({
    queryKey: ['snapshot', params],
    queryFn: () => fetchSnapshot(params),
    enabled: Boolean(params) && !invalidId,
    // Snapshot por id nunca muda; por data pode ganhar registro novo no mesmo dia.
    staleTime: params?.id ? Infinity : CACHE_STALE_TIME_MS,
    retry: false,
  });

  return {
    data: data ?? null,
    loading: isLoading, // v5: false when the query is disabled
    failed: invalidId || Boolean(error),
  };
}
