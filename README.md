# 🦈 Bisolhador Dashboard

Dashboard de análise de repositórios do **GitHub** e do **GitLab** (gitlab.com e as instâncias habilitadas no build; em bisolhador.assertlab.com, também gitlab.cin.ufpe.br) que transforma dados em insights poderosos para ensinamentos de Engenharia de Software. Ferramenta educacional desenvolvida pelo ASSERT Lab (UFPE) para apoiar professores e alunos na análise de práticas de desenvolvimento.

## ✨ Features

- **🔍 Busca Inteligente**: analise repositórios do GitHub (`owner/repo` ou a URL colada) e projetos públicos do GitLab (`gitlab.com/grupo/projeto`, `gitlab.cin.ufpe.br/grupo/subgrupo/projeto` ou a URL) — veja [Como informar repositórios](#-como-informar-repositórios)
- **📊 Métricas Completas**: Stars, forks, issues, PRs, releases e code churn
- **📈 Gráficos Avançados**: Fluxo de trabalho, padrões de commits e stack tecnológica
- **⚡ Health Score**: Avaliação rigorosa baseada em 7 critérios comunitários
- **👥 Bus Factor**: Análise de risco de dependência de contribuidores com cálculo Pareto 70% e visualização de barra empilhada
- **☢️ Análise de Risco de Equipe (Bus Factor)**: Card dedicado com número do Bus Factor, avatares dos key developers, classificação de risco (Crítico/Alto/Moderado/Saudável) e barra horizontal empilhada
- **🔄 Dinâmica de Revisão**: Lead time e métricas de colaboração
- **🏆 Leaderboard**: Ranking dos repositórios mais analisados com histórico de evolução _(só GitHub: projetos do GitLab não entram no Ranking, porque parte dos indicadores é medida de outro jeito no GitLab e a comparação não seria justa)_
- **📖 Como interpretar**: definição, limitações e referência às métricas CHAOSS de cada indicador
- **🎓 Modo Turma**: compare os repositórios das equipes de uma turma no período da disciplina, do GitHub e do GitLab na mesma tabela (privados e, no GitLab, internos também, com o token de quem usa, sem salvar nada); importa uma organização do GitHub ou um grupo do GitLab com subgrupos; exportação CSV e relatório PDF
- **🤖 IA no Processo**: rastros de IA que a plataforma guarda (configuração de agentes versionada, coautoria declarada em commits, PRs abertos por agentes, revisões de bots de IA), com cruzamento entre as fontes e o selo "Uso responsável de IA"; tudo é limite inferior (sem rastro não quer dizer sem IA). Reconhece também Google Antigravity (`.agent/`), Pi (`.pi/`) e GitLab Duo (`.gitlab/duo/` e a revisão nos MRs). No GitLab, a origem template não é verificada, e commits de agentes do GitLab Duo (contas de serviço) ainda não são reconhecidos.
- **📊 Benchmark Multi-Repo**: Compare a evolução de até 10 repositórios lado a lado com gráficos comparativos, filtros temporais (7d, 30d, 60d, 90d, todo histórico) e tabela de métricas detalhada _(GitHub e projetos públicos do GitLab)_
- **📈 Time Machine (Histórico de Evolução)**: Visualize a evolução temporal de qualquer repositório através de gráficos interativos com filtros de período (7d, 30d, 60d, 90d, todo histórico). Acompanhe o crescimento de Stars, Forks e Watchers ao longo do tempo com dados baseados em snapshots históricos _(GitHub e projetos públicos do GitLab)_
- **🔗 Compartilhamento e Histórico**: Gere links permanentes (Snapshots) para suas análises. Ideal para avaliações de disciplinas, provas ou code reviews. O link congela o estado do repositório no momento da busca, com data/hora da coleta sempre visível _(no GitLab, só projetos públicos, sem os nomes das pessoas)_
- **🌍 Suporte Global a Fusos Horários**: As buscas por data respeitam automaticamente o fuso horário do navegador do usuário
- **💾 Persistência Automática**: O histórico é salvo automaticamente ao carregar a análise, garantindo integridade dos dados _(no GitLab, só projetos públicos, sem os nomes das pessoas)_
- **🛡️ Sanitização de Dados**: Tratamento robusto de payloads JSON para evitar erros com repositórios massivos
- **🌐 Internacionalização Completa**: Suporte total PT/EN em todas as interfaces (Ranking, Modais, Navegação)
- **📄 Export PDF/JSON/CSV**: Relatórios completos em PDF, dados brutos em JSON e exportação em CSV para análise em planilhas
- ** Monitoramento de Uso**: Rastreamento de acessos e eventos (Buscas, Exports) com Google Analytics 4
- **🛡️ Security-First (RPC Validation)**: Implementação de RPC segura no Supabase com validação de dados
- **🔒 Repositórios privados nunca são gravados**: o Dashboard e o Modo Turma analisam repositórios privados (e, no GitLab, internos) no navegador, com o token de quem usa, sem gravar nada no Bisolhador; o Google Analytics fica desligado nessas buscas. Link permanente, Linha do Tempo, Benchmark e Ranking são só de repositórios públicos
- **🗂️ O que fica salvo**: o registro de cada análise pública é aberto a quem tiver o link, sem e-mails e, no GitLab, sem os nomes das pessoas (títulos de commits e MRs são salvos como foram escritos e podem citar alguém). Projetos do GitLab com mais de 1.000 commits em 12 meses, ou analisados com token e com partes restritas aos membros, não são salvos. Detalhes em *Como interpretar → O que fica salvo* (`/guia#saved`)
- **🛡️ Fail-Safe**: Tratamento robusto de erros e rate limits
- **♿ Acessibilidade (WCAG AA)**: Semântica de tabelas, aria-label/aria-hidden em ícones, suporte a leitores de tela
- **⚡ Performance Otimizada**: useMemo para gráficos, code splitting e skeleton screens

## 🔎 Como informar repositórios

| Plataforma | Busca (Dashboard) | Modo Turma (um por linha) |
|---|---|---|
| GitHub | `owner/repo` ou `https://github.com/owner/repo` | igual |
| gitlab.com | `gitlab.com/grupo/projeto` ou a URL do projeto (internos e privados com token) | igual |
| instância habilitada (ex.: gitlab.cin.ufpe.br) | `gitlab.cin.ufpe.br/grupo/subgrupo/projeto` ou a URL (internos e privados com token) | igual |

- **No GitLab, o host vem sempre antes do caminho.** Um caminho de três níveis sem host (`grupo/sub/projeto`) é recusado com um pedido para incluir o host; outros hosts não são aceitos. As instâncias aceitas são o gitlab.com e as da variável `VITE_GITLAB_HOSTS` do build (em bisolhador.assertlab.com, gitlab.cin.ufpe.br).
- **Importar uma turma:** no Modo Turma, o campo de importação aceita o nome de uma organização do GitHub (`ufpe-es-2026`) ou `host/grupo` do GitLab (`gitlab.cin.ufpe.br/disciplina`), com subgrupos.
- **Tokens (ícone ⚙️):** GitHub — sem token, 60 requisições por hora; com token, 5.000. GitLab — um token por instância, com escopo `read_api` (token pessoal comum, não o "fine-grained"), criado em `<instância>/-/user_settings/personal_access_tokens`; no Dashboard, projetos públicos funcionam sem token. **O Modo Turma exige um token de cada plataforma da lista**: o do GitHub, se houver repositórios do GitHub, e o de cada instância do GitLab, mesmo para projetos públicos (é ele que dá acesso aos internos e privados). Os tokens ficam só no navegador, e cada token do GitLab só é enviado para a própria instância.
- **O que muda no GitLab:** algumas métricas são calculadas a partir dos commits dos últimos 12 meses, a revisão usa notas e aprovações dos merge requests, e o CI usa os pipelines. Detalhes em *Como interpretar → Diferenças no GitLab* (`/guia#gitlab`).

## 🔄 Últimas Atualizações

### v3.34.1 - Singular nas contagens
- **🐛 "1 dia", não "1 dias"**, na Linha do Tempo e em outras contagens

### v3.34.0 - Timeline e Benchmark com o GitLab
- **✨ Linha do Tempo e Benchmark aceitam projetos públicos do GitLab**, inclusive em subgrupos. No Benchmark, um aviso aparece quando a comparação mistura GitHub e GitLab, porque parte dos indicadores é medida de outro jeito

### v3.33.1 - O que fica salvo
- **📝 Nova entrada no guia:** o que é gravado de cada análise, quando nada é gravado e os limites (`/guia#saved`)

### v3.33.0 - Link permanente para projetos do GitLab
- **✨ Análises de projetos públicos do GitLab ficam salvas**, com link permanente e busca por data. Os nomes das pessoas não são gravados: no link salvo, elas aparecem como "Pessoa 1", "Pessoa 2"
- **🔒 Registro salvo mais enxuto** nas duas plataformas: só o que a página mostra de commits e PRs, sem endereços de e-mail

### v3.32.0 - Tailwind CSS v4
- **🔧 Base visual atualizada**, com a mesma aparência. Navegadores mínimos: Safari 16.4, Chrome 111 e Firefox 128

### v3.31.9 - Timeline e Benchmark mais rápidos
- **⚡ Histórico leve:** Timeline e Benchmark baixam só o que mostram (o do Bisolhador caiu de 26 MB para 29 KB) e voltam a carregar os repositórios mais analisados, que falhavam por tempo

### v3.31.8 - Dashboard no celular
- **📱 O Dashboard cabe na tela do celular:** os botões do repositório (Compartilhar, Baixar Relatório e os demais) quebram de linha em vez de passar da borda

### v3.31.7 - Compartilhar explica por que não salvou
- **💬 Mensagem mais clara no Compartilhar** quando o GitHub ainda está calculando as estatísticas de contribuidores: diz o motivo e o que fazer, em vez de "Dados não salvos"

### v3.31.6 - Atualização de dependências
- **🔧 Bibliotecas atualizadas**, incluindo uma correção de segurança do i18next, sem mudança nas funcionalidades nem nos indicadores

### v3.31.5 - Todas as páginas mais leves
- **⚡ Cerca de 200 KB a menos de JavaScript em todas as páginas** (~50 KB gzip; a página inicial passou de ~886 para ~684 KB): o app usa só a parte do cliente do Supabase de que precisa

### v3.31.4 - Ranking e guias mais leves
- **⚡ Menos JavaScript ao abrir Ranking, guias, Timeline e Benchmark** (16 a 37 KB a menos): o código do GitLab deixou de vir em todas as páginas. O Dashboard e o Modo Turma, que o usam, não mudam

### v3.31.3 - Atualização de dependências
- **🔧 Bibliotecas atualizadas**, incluindo uma correção de segurança do i18next e correções no desenho dos gráficos, sem mudança nas funcionalidades nem nos indicadores

### v3.31.2 - Atualização de dependências
- **🔧 Bibliotecas atualizadas**, incluindo uma correção de segurança do i18next, sem mudança nas funcionalidades nem nos indicadores

### v3.31.1 - Relatórios PDF sem sobreposição e com nomes longos legíveis
- **🐛 O PDF do repositório não espreme mais uma seção sobre o rodapé**, "Contribuidores" deixa de mostrar `&lt;bold&gt;`, e as tabelas do PDF da turma dão uma linha própria a cada nome de repositório

### v3.31.0 - Repositórios privados no Dashboard
- **✨ O Dashboard analisa repositórios privados do GitHub e projetos internos e privados do GitLab**, com o token de quem usa, para estudar cada equipe individualmente; nada é gravado, não há link permanente nem Linha do Tempo, e o Google Analytics fica desligado nessas buscas

### v3.30.0 - CI da Turma no GitLab com a mesma regra do GitHub
- **✨ Pipelines de MRs de forks, do Dependabot ou do Renovate e com outro branch de destino deixam de contar** no CI da Turma em projetos do GitLab, como já era no GitHub

### v3.29.3 - Projetos grandes do GitLab carregam mais rápido
- **⚡ Páginas buscadas em paralelo:** árvore, commits do ano, branches, pipelines e projetos de um grupo do GitLab pedem até 3 páginas de cada vez, em vez de uma por vez

### v3.29.2 - GitLab fora do Ranking
- **📝 Decisão registrada:** projetos do GitLab não entram no Ranking, nem depois que o histórico do GitLab existir. Dito no README, no guia *Diferenças no GitLab* e no aviso do Dashboard para projetos do GitLab

### v3.29.1 - Limite de requisições com mensagem própria
- **🐛 Quando o GitHub ou o GitLab limita as chamadas**, a mensagem diz qual host e quando tentar de novo (no GitHub, o horário em que libera)

### v3.29.0 - Autoria da configuração de IA na Turma do GitLab
- **✨ A visão por estudante mostra quem mexeu na configuração de IA** também em projetos do GitLab

### v3.28.0 - Antigravity, Pi e GitLab Duo na IA no Processo
- **✨ Novas ferramentas reconhecidas** (Google Antigravity, Pi, GitLab Duo) e **contexto de IA lido no GitLab**, inclusive na Turma com projetos internos

### v3.27.2 - Token recusado e repositório não encontrado
- **🐛 Mensagens próprias** quando o GitHub ou o GitLab recusa o token salvo (com o host) e quando o repositório não é encontrado (no GitLab, lembra que internos e privados exigem login)

### v3.27.1 - Como usar com GitLab
- **📝 Ajuda, README e guias** explicam como informar repositórios do GitHub e do GitLab, a Turma com as duas plataformas e o token do GitLab

### v3.27.0 - GitLab no Modo Turma
- **✨ O Modo Turma analisa projetos do GitLab**, inclusive internos e privados, com o token da instância; importa um grupo inteiro com subgrupos e mistura GitHub e GitLab na mesma turma

### v3.26.0 - Projetos públicos do GitLab no Dashboard
- **✨ O Dashboard analisa projetos públicos do GitLab** (gitlab.com e gitlab.cin.ufpe.br), com subgrupos; projetos internos e privados ficam de fora, e nada do GitLab é gravado ainda
- **✨ Textos e guia na linguagem do GitLab** (merge requests, pipelines, estatísticas a partir dos commits) e tokens do GitLab por instância

### v3.25.0 - Base para o GitLab
- **✨ A busca aceita a URL do GitHub colada**, e endereços do GitLab ou de outros hosts ganham mensagens próprias
- **🔧 Fundação para analisar GitLab** (gitlab.com e instâncias institucionais): referência de repositório com plataforma e host, token por host

### v3.24.0 - Cadência por tags e outra convenção de commits
- **✨ Projetos sem releases são medidos pelas tags** (sem pré-versões; datas com token) e "Total de Releases" mostra as tags ao lado
- **✨ Conventional Commits mostra quando a maioria segue outra convenção** ("prefixo: resumo", como o kernel Linux)

### v3.23.0 - Repositórios espelho e históricos gigantes
- **🐛 torvalds/linux e afins voltam a ter histórico**: quando a GitHub se recusa a listar os contribuidores (histórico grande demais), o card explica o limite e o snapshot é gravado; nova tentativa também em `5xx`
- **✨ PRs e issues desativados no GitHub** aparecem como "desativados", não como zero ou "Sem PRs mergeados"

### v3.22.1 - Estatísticas de contribuidores com nova tentativa
- **🐛 Primeira busca de um repositório sem cache da GitHub**: `/stats/contributors` (`202`) ganha uma nova tentativa após 3 s antes do fallback parcial que impede salvar o snapshot (valor não medido)

### v3.22.0 - CSP sem estilo inline
- **🔒 `style-src 'self'` e `img-src` sem `data:`**: as exceções vinham do `html2canvas`, já removido; provado pelo `smoke:csp` em todas as rotas e nos dois PDFs

### v3.21.0 - Relatório PDF do Dashboard
- **📄 "Baixar Relatório" agora gera um PDF vetorial** com a identidade do relatório da turma (resumo, saúde e maturidade, revisão e práticas, pessoas, atividade, IA no Processo, metodologia), no lugar da foto da tela
- **🗑️ `html2pdf.js` removido** (e `jspdf`, `html2canvas`, `dompurify`)

### v3.20.1 - Cursor como agente
- **🤖 PRs e commits do agente do Cursor** (`cursor[bot]`, conta `cursoragent`) passam a contar em "PRs de agentes" e nos commits com rastro de IA

### v3.20.0 - Pontos de atenção no relatório PDF
- **📌 "Pontos de atenção"** na página de resumo do relatório da turma, escolhidos por regras (sem nota nem ranking)

### v3.19.2 - Sem tela em branco quando uma página não carrega
- **🛟 Erro tratado em vez de tela branca**: uma aba aberta antes de um deploy recarrega sozinha uma vez; se não resolver, mostra o erro com botão de recarregar

### v3.19.1 - Selo de IA diz o que não foi avaliado
- **🏅 "3 de 3 (2 não avaliados)"** na tabela do Modo Turma, no CSV e no card de IA, em vez de "3 de 3" que parecia nota máxima

### v3.19.0 - CI de projetos que rodam só em PR
- **🧪 Modo Turma**: a coluna "CI ok" passa a medir também workflows que rodam só em pull request (antes aparecia como n/d)

### v3.18.2 - Nota sobre commits à mão no relatório
- **📝 Relatório PDF**: a seção de IA explica por que commits feitos à mão a partir de código de agente não aparecem na contagem

### v3.18.1 - Logo no relatório PDF
- **🖼️ Logo do Bisolhador no cabeçalho do relatório PDF da turma**, no lugar da lupa

### v3.18.0 - Relatório em PDF do Modo Turma
- **📄 Relatório PDF da turma**: gráficos comparativos por indicador (com a mediana da turma), explicação de cada indicador tirada do guia, leitura por regras, seção de IA no Processo e metodologia, em PDF vetorial com a identidade visual do Compasso
- **🕶️ Anonimização opcional** dos repositórios no PDF; nada por estudante vai para o arquivo
- **🔒 CSP**: `'wasm-unsafe-eval'` e `data:` para o layout do gerador de PDF (WebAssembly embutido)

### v3.17.2 - Guias fora do bundle inicial
- **⚡ Primeiro acesso mais leve** (chunk de entrada ~443 KB → ~355 KB, ~141 → ~115 KB gzip): os textos de Como interpretar e do Guia de IA no Processo só são baixados ao abrir essas páginas, e só no idioma ativo

### v3.17.1 - Links e celular no Modo Turma
- **🔗 Links em nova aba no Modo Turma**: os links dos resultados (Como interpretar, card IA no Processo, visão Por estudante, repositórios) abrem em outra aba, para não perder a análise da turma, que fica só na memória
- **📱 Linha expandida no celular**: o detalhe de IA no Processo cabe na tela, sem corte à direita e sem rolagem horizontal da página

### v3.17.0 - Guia de IA no Processo
- **🧭 Guia de IA no Processo** (`/guia/ia`): princípios (limite inferior, o que a seção não é, ética dos dados), como declarar a coautoria de IA nos commits (trailer manual e, por ferramenta, o que a documentação oficial confirma), a tabela do que o Bisolhador detecta gerada do próprio registro de ferramentas, orientações para professores no Modo Turma, perguntas frequentes e os limites consolidados. Links a partir de Como interpretar, do card IA no Processo e da visão Por estudante

### v3.16.0 - Testes e CI no Modo Turma
- **🧪 Testes e CI no selo do Modo Turma**: o critério passa a ser medido pelas listagens da raiz e de `.github/workflows` e pelas execuções do GitHub Actions no período, sem requisições novas. Testes só aparecem como encontrados ou não verificados, nunca como ausentes
- **📊 n no CSV da turma**: cada porcentagem vem com o número de commits, PRs ou execuções sobre o qual foi calculada

### v3.15.0 - IA no Processo
- **🤖 IA no Processo** (Dashboard): ferramentas de IA detectadas, profundidade da configuração versionada, % de commits com coautoria de IA, PRs abertos por agentes e, com token, revisões por bots de IA e salvaguardas (PRs de agentes mergeados sem aprovação, tamanho dos PRs de agentes vs. pessoas). Tudo é limite inferior: sem rastro aparece "Nenhum rastro de IA encontrado", nunca "0% IA"
- **🔀 Fontes em desacordo**: quando a configuração versionada fora do template (ou o `.gitignore`) mostra IA e nenhum commit nem PR de agente declara uso, o repositório recebe um aviso neutro, sempre com as causas legítimas
- **🏅 Selo "Uso responsável de IA"**: práticas observáveis (configuração versionada, uso declarado, coerência entre fontes, PRs de agentes aprovados por outra pessoa, testes e CI), só por repositório e fora do Ranking
- **🎓 IA no Modo Turma**: colunas de IA por repositório e, ao expandir a linha, uma visão por estudante que fica só no navegador (fora do CSV, do Supabase e do GA)
- **📖 Como interpretar**: uma entrada para cada indicador de IA

### v3.14.0 - Turmas do GitHub Classroom
- **🔒 Repositórios privados no Modo Turma**: turmas do GitHub Classroom (privadas por padrão) podem ser analisadas com o token de quem usa — nada é salvo, e o Google Analytics fica desligado no Modo Turma. O resto do app continua recusando privados
- **🏫 Importar de uma organização**: informe a organização e um prefixo para preencher a lista da turma
- **📱 Cabeçalho no celular**: menu compacto, sem a página rolar para o lado
- **🔒 Privacidade no Google Analytics**: os envios do app passam a conter só o caminho da página, sem os parâmetros da URL

### v3.13.0 - Modo Turma e Como Interpretar
- **🎓 Modo Turma** (`/turma`): compare os repositórios públicos das equipes de uma turma no período da disciplina — commits, autores, concentração (sem identificar pessoas), revisão de PRs, CI, Conventional Commits e releases — com exportação CSV; nada é salvo
- **📖 Como interpretar** (`/guia`): para cada indicador, o que mede, como ler, limitações e a métrica CHAOSS correspondente, com as diferenças declaradas

### v3.12.0 - Revisão e Práticas do Projeto
- **🔍 Revisão de código** (com token): cobertura de revisão, tempo até a 1ª revisão (a partir de quando o PR fica pronto, não do rascunho) e tamanho dos PRs
- **⚙️ Práticas do Projeto** (sem token): saúde do CI (builds de push no branch principal), adesão a Conventional Commits e cadência de releases nos últimos 12 meses

### v3.11.0 - Gráficos que Dizem o que Medem
- **📅 Dias da semana**: todo o histórico de commits (estatística do GitHub, até 20 mil commits), no horário de quem fez cada commit — antes eram só os 10 mais recentes
- **📈 Commits por semana**: título com as semanas exibidas e "calculando" quando o GitHub ainda não tem o dado, em vez de uma linha zerada
- **➕➖ Adições/Remoções** (antes "Code Churn"): rótulos descritivos, sem prometer qualidade, com atividade mínima
- **✅ "% fechadas"** traduzida e com o que ela inclui explicado

### v3.10.0 - Histórico e Comparação Confiáveis
- **📊 Benchmark**: compara só o que é comparável — data dos dados em cada repositório (com aviso quando são de datas muito diferentes), N/A em vez de 0, valores de métodos antigos como "não registrado", um ponto por dia, cores válidas
- **📈 Timeline**: eixo de tempo real, um ponto por dia, sem zeros falsos, crescimento com sinal e histórico de repositórios renomeados (facebook/react + react/react)
- **🏅 Ranking "Mais Analisados"**: conta dias distintos com análise, não recarregamentos; sem medalhas nem "Hall of Fame"

### v3.9.1 - Datas e Números no Formato Brasileiro
- **🐛 Formato local**: com o navegador em português do Brasil, datas e números apareciam no formato americano (12/18/2025, 241,721); agora seguem o idioma escolhido (18/12/2025, 241.721)

### v3.9.0 - Indicadores de Processo Confiáveis
- **⏱️ Lead time real**: mediana (com p90 e tamanho da amostra) dos últimos PRs **mergeados**, sem bots — antes era a média dos 20 PRs mais recentes *criados*, quase todos ainda abertos (react e express: N/A)
- **🛡️ Code Review = "mergeado sem aprovação"**: o badge mede PRs mergeados sem aprovação de outra pessoa, não mais a taxa de self-merge (no react: 54% self-merge, 0% sem aprovação); Divergência sem comentários de bots
- **🧪 Maturidade de Engenharia**: testes, CI, Docker e linter detectados em configurações comuns (express, GitLab CI, Dockerfiles em subpastas, monorepos), com **✓ encontrado · ✗ não encontrado · ? não verificado**
- **❤️ Health Score**: reconhece os formulários de issue (`.github/ISSUE_TEMPLATE/`) — react 86% → 100%, igual ao GitHub; forks calculados a partir dos arquivos
- **🌿 Branches**: total exato e zumbis sobre todas as branches, sem contar a principal, as protegidas e as de release
- **🔗 Permalink por data** (`?repo=&date=`) voltou a funcionar: mostra o registro mais recente até aquele dia

### v3.8.0 - Contribuidores Confiáveis & Carregamento Mais Rápido
- **👥 Contribuidores e Bus Factor corrigidos**: todos os principais contribuidores (antes só os 30 primeiros), **sem bots**, nos **últimos 12 meses** quando há atividade — no express, o "risco crítico" deixou de apontar um mantenedor inativo desde 2014; card e tabela usam a mesma base e os mesmos limites do Benchmark
- **🧭 Termos claros**: a tabela mostra a concentração no principal contribuidor (não mais "Bus Factor Baixo" como estado saudável), com a janela de tempo e os bots excluídos explícitos
- **⚡ Primeiro acesso ~2,6× mais leve** (~1,56 MB → ~592 KB de JavaScript): o gerador de PDF só é baixado ao exportar
- **🔧 Vite 8**

### v3.7.1 - Indicadores Indisponíveis ≠ Zero
- **🐛 N/A em vez de 0**: quando o GitHub não responde (limite de requisições, erro), issues, PRs, merges, branches e Health Score aparecem como N/A, com aviso de dados parciais, em vez de um 0 falso — e esse resultado parcial não é gravado no histórico
- **🐛 Repositórios renomeados**: `facebook/react` (hoje `react/react`) mostrava 0 issues; agora usa o nome atual
- **🐛 Forks**: Health Score aparece como N/A com explicação, em vez de ~14%

### v3.7.0 - Novo Endereço
- **🌐 https://bisolhador.assertlab.com**: o endereço antigo (`assertlab.com/bisolhador/`) redireciona automaticamente, inclusive permalinks
- **⚠️ Reconfigure o token do GitHub** no novo endereço (o navegador guarda configurações por domínio)
- **🐛 Links diretos**: abrir ou recarregar `/ranking`, `/benchmark` e `/timeline/...` direto no navegador não dá mais 404

### v3.6.4 - Metrics Accuracy Fixes
- **🐛 Code Churn**: deixou de mostrar `Infinity` / "Acúmulo Intenso" para quase todo repositório ativo (a API do GitHub devolve as deleções com sinal negativo)
- **🐛 Code Review e Divergência reais**: a taxa de self-merge e a média de comentários por PR agora são medidas de verdade (GraphQL, com token do GitHub); sem token aparecem como "n/d" com a explicação, em vez de um 0% falso
- **🧪 Testes Unitários**: primeira suíte (Vitest) rodando no CI — foi ela que revelou os três bugs acima

### v3.6.3 - Dashboard & Snapshot Fixes
- **🐛 Snapshot vs. Busca ao Vivo**: voltar (Back) de uma busca para um permalink de snapshot não mostra mais os dados da busca por baixo do banner de snapshot — a URL decide o que é exibido
- **🐛 Erro em Snapshot Inexistente**: link de snapshot inválido ou sem registro agora mostra uma mensagem de erro, em vez de uma página vazia
- **🔧 Dependências**: Supabase, React 19.3, TanStack Query, react-router e react-ga4 3 atualizados; ESLint 10

### v3.6.2 - CSP Fix
- **🐛 Pixel do GA4 Liberado na CSP**: `img-src` passou a liberar os hosts de coleta do GA4 (`*.google-analytics.com`, `www.googletagmanager.com`), evitando a violação de CSP que bloqueava os hits via `<img>` do gtag.js

### v3.6.1 - Supabase RPC Hardening
- **🔒 Correção de RPCs (Supabase Security Advisor)**: `get_leaderboard` ganhou teto de 100 no `limit_count`, protegido contra `NULL` explícito (`COALESCE` + `LEAST`/`GREATEST`); `registrar_busca` passou a validar o tamanho de `full_report` pelo tamanho lógico do JSON (`octet_length`) em vez do tamanho comprimido em disco (`pg_column_size`, contornável por payloads muito compressíveis), além de validar `repo_name`

### v3.6.0 - Toast Notifications Edition
- **🔔 Notificações Não-Bloqueantes**: Todas as chamadas de `alert()` bloqueante (compartilhamento, exportação de PDF, validações do Benchmark, rejeição de repositório privado) foram substituídas por um sistema de toast — erros permanecem visíveis até fechamento manual, sucesso/aviso somem sozinhos

### v3.5.2 - Chart Prefetch Edition
- **🐛 Fix de Crash no Timeline**: Corrige crash real ao abrir um permalink de Timeline como primeira página da sessão, causado por `chart.js` não estar garantidamente registrado antes do gráfico montar
- **⚡ Prefetch de Chart.js**: `chart.js` agora é carregado em paralelo com o início de cada busca e cada adição de repo no Benchmark, reduzindo o lag da primeira renderização de gráfico

### v3.5.0 - v3.5.1 - Security Hardening Edition
- **🔒 Auditoria de Segurança Completa**: RLS do Supabase corrigida (bloqueava só na documentação, não na prática), bloqueio de processamento/persistência de repositórios privados e primeira Content-Security-Policy do projeto
- **🔄 react-router-dom Atualizado**: Corrige open redirect via backslash, com validação defensiva de rota adicional em `RepoInfoCard`
- **🐛 Fix de Sincronização de URL**: `useSearchParams` substitui `window.history.pushState` bruto no Dashboard, corrigindo resíduo de busca anterior ao navegar para Home/Buscar depois de uma pesquisa

### v3.4.0 - Governance & Risk Edition
- **☢️ Bus Factor Avançado (Pareto 70%)**: Motor matemático que calcula o número mínimo de devs responsáveis por 70% dos commits, com classificação em 4 níveis de risco
- **☢️ BusFactorCard**: Novo componente visual com número central, avatares dos key developers, barra horizontal empilhada em Tailwind e legenda colorida
- **🌐 i18n**: Chaves de tradução completas para Bus Factor (PT-BR/EN-US)

### v3.3.0 - Data Science Edition
- **📊 Exportação Avançada (CSV)**: Motor nativo de exportação CSV (sem libs externas) com UTF-8 BOM para compatibilidade com Excel
- **📊 CSV no Dashboard**: Exporta 13 métricas do repositório (Stars, Forks, Issues, Health Score, Lead Time, Code Churn, Divergência, etc.)
- **📊 CSV no Benchmark**: Botão "Exportar CSV" na Tabela Comparativa com colunas idênticas à tabela visual

### v3.2.0 - Resilience & Stability
- **🛡️ Exponential Backoff**: Retentativas automáticas com backoff exponencial para envios de analytics ao Supabase, garantindo resiliência a oscilações de rede
- **🛡️ PartialDataAlert**: Tratamento de falhas parciais da API do GitHub — o painel renderiza os dados disponíveis e exibe um banner amigável detalhando os dados ausentes

### v3.1.2 - Patch Fix
- **🐛 Dynamic Version**: Header agora exibe a versão dinamicamente do `package.json` (sem strings hardcoded)

### v3.1.1 - Refactoring Edition
- **⚡ Performance**: `useMemo` em todos os charts (evita re-criação do canvas Chart.js a cada render)
- **🏗️ Clean Architecture**: Dashboard e Benchmark componentizados, lógica temporal unificada em `useTimeFilter`
- **🛡️ Segurança**: Proteção XSS (`dangerouslySetInnerHTML` substituído por `Trans`), localStorage com wrapper seguro
- **🌐 i18n Total**: Todas as strings hardcoded migradas para react-i18next
- **🧹 Código Limpo**: Constantes extraídas para `src/constants.js`, dead code removido

### v3.1.0 - Benchmark Edition
- **📊 Benchmark Multi-Repo**: Nova página `/benchmark` para comparação simultânea de até 10 repositórios com gráficos de evolução temporal e tabela comparativa
- **⏱️ Filtros Temporais Unificados**: Sistema de filtros (7d, 30d, 60d, 90d, todo histórico) no Benchmark e na Timeline, normalizando visualizações para repositórios com datas de início diferentes
- **📈 Gráficos de Comparação**: Evolution charts (Chart.js time-series) e comparison bar charts por categoria (Popularidade, Velocidade, Qualidade)

### v3.0.1 - Security Hotfix & Time Filters
- **🔒 Security**: Atualização crítica de dependências (html2pdf.js, jspdf) para mitigar vulnerabilidades CVE
- **⏱️ Filtros Temporais**: Controles de período (7d, 30d, 90d, todo histórico) na Timeline para análise focada

### v3.0.0 - Time Machine (Histórico de Evolução)
- **📈 Visualização Temporal**: Nova página Timeline para visualizar evolução histórica de repositórios através de gráficos interativos
- **📊 Gráficos de Evolução**: Line charts mostrando crescimento de Stars, Forks e Watchers ao longo do tempo
- **🔧 Backend RPC**: Nova função Supabase `get_repo_history` para buscar snapshots históricos
- **🎨 UI/UX**: Botão "Ver Evolução" no card do repositório com cards de resumo (primeira análise, última análise, crescimento total)
- **🌐 i18n Completa**: Todas as strings traduzidas em PT-BR e EN-US

### v2.8.3 - Correções de UI/UX e Internacionalização Completa
- **🎨 UI/UX Polished**: Correções de navegação global, modal states unificado entre todas as telas
- **🌐 Internacionalização Completa**: Suporte total PT/EN em Ranking, Modais (Ajuda/Configurações) e navegação
- **🔧 Header State Management**: Botões de configurações e idioma funcionam consistentemente em Dashboard e Ranking
- **♿ Acessibilidade Aprimorada**: Labels e aria-atributos completos para leitores de tela

### v2.8.2 - Timezone Global & Persistência Automática
- **🌍 Suporte Global a Fusos Horários**: Detecção automática do timezone do navegador para snapshots diários
- **💾 Persistência Inteligente (Save-on-Load)**: Histórico salvo automaticamente ao carregar análise
- **🛡️ Sanitização de Dados**: Tratamento robusto de JSON payloads para repositórios massivos
- **📊 Analytics Aprimorado**: RPC segura com validação de dados no Supabase

## 🚀 Como Rodar

### Pré-requisitos
- Node.js 24 (ver `.nvmrc`; mínimo suportado em `engines` no `package.json`: 22.12+)
- npm ou yarn

### Instalação e Execução

```bash
# Clone o repositório
git clone https://github.com/assertlab/bisolhador.git
cd bisolhador

# Instale as dependências
npm install

# Execute em modo desenvolvimento
npm run dev

# Ou faça o build para produção
npm run build
```

**Nota**: Crie um arquivo `.env` na raiz com as seguintes variáveis para habilitar o Analytics:

```bash
VITE_GA_ID=G-SEU-ID
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima
```

A aplicação estará disponível em `http://localhost:5173`

## 📖 Como Usar

### Exemplos de Uso

**Busca Direta por URL:**
```
https://bisolhador.assertlab.com/?q=facebook/react
```

**Acesso a Snapshot Histórico (Permalink):**
```
https://bisolhador.assertlab.com/?id=123
```

**Busca Semântica Histórica (por Data):**
```
https://bisolhador.assertlab.com/?repo=facebook/react&date=2025-12-18
```
Mostra o registro mais recente até o fim desse dia (fuso de Recife); o aviso no topo informa quando ele foi registrado.

### Funcionalidades Principais

1. **Busque um repositório** usando o formato `owner/repo` (ex: `facebook/react`)
2. **Analise as métricas** de saúde, maturidade e padrões de trabalho
3. **Compartilhe resultados** clicando no botão "Compartilhar" para gerar links permanentes (O Bisolhador salva automaticamente o histórico da sua análise)
4. **Acesse dados históricos** usando URLs semânticas com datas específicas
5. **Exporte relatórios** em PDF, dados brutos em JSON ou métricas em CSV

## 🛠️ Tech Stack

- **Frontend**: React 18 + Vite
- **Styling**: Tailwind CSS v4 (navegadores: Safari 16.4+, Chrome 111+, Firefox 128+)
- **Charts**: Chart.js + react-chartjs-2
- **Database**: Supabase (@supabase/postgrest-js)
- **API**: GitHub REST API v3
- **Analytics**: Google Analytics 4 (react-ga4)
- **Build**: Vite
- **Deploy**: GitHub Pages

> **Nota técnica (v3.4.0):** A codebase passou por uma refatoração completa em 5 sprints focando em performance otimizada (`useMemo` em charts), Clean Architecture (componentização de Dashboard e Benchmark), segurança (proteção XSS, safe localStorage) e eliminação de código duplicado (hooks unificados, constantes extraídas).

## 📚 Documentação & Arquitetura

Para detalhes técnicos, arquitetura e desenvolvimento:

- **[AGENTS.md](AGENTS.md)** - Contexto técnico do projeto (arquitetura, segurança, decisões)
- **[Design System](docs/DESIGN_SYSTEM.md)** - Sistema de design e padrões visuais
- **[Histórico de Mudanças (Changelog)](CHANGELOG.md)** - Todas as versões e alterações
- **[Roadmap](docs/ROADMAP.md)** - Planejamento futuro e histórico de releases

## 📋 Scripts Disponíveis

- `npm run dev` - Inicia servidor de desenvolvimento
- `npm run build` - Gera build de produção
- `npm run preview` - Visualiza build local
- `npm run lint` - Executa ESLint

## 🎯 Uso Educacional

O Bisolhador foi desenvolvido especificamente para:

- **Análise de Projetos Open Source**: Avaliar saúde e maturidade de repositórios
- **Ensino de Engenharia de Software**: Demonstrar boas práticas e identificar problemas
- **Pesquisa**: Coletar métricas quantitativas sobre desenvolvimento colaborativo
- **Mentoria Técnica**: Apoiar decisões sobre processos e governança

## 🤝 Contribuição

Contribuições são bem-vindas! Siga estes passos:

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.

## 🙏 Agradecimentos

- **ASSERT Lab** - [Advanced System and Software Engineering Research Technologies Lab](https://assertlab.com/) do [CIN/UFPE](http://www.cin.ufpe.br/)
- **Comunidade Open Source** - Por inspirar e possibilitar esta ferramenta
- **Educadores e Desenvolvedores** - Por usar e contribuir com feedback

---

**Powered by ASSERT Lab 🦈 | Orgulhosamente feito em Recife**
