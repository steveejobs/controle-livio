# Contexto do projeto Lívio

## Correções finais de jornadas financeiras e elegibilidade push (14/12/2026)

A execução integrada 49225626067 da base f9b95dc aprovou 22/24 jornadas completas (sem skips e sem flaky), 4/6 jornadas focais, 45/45 casos de identidade, 10/10 casos de escopo do cliente, 8/8 provas de confidencialidade e 8/8 provas de destinatários push. Storage: 64/64 operações suportadas aprovadas; oito cópias para destino existente não foram executadas por limitação do provedor. Os outros cinco jobs ficaram verdes. Persistência da cobrança, quitação das parcelas e aprovação de despesa já foram demonstradas; os dois timeouts ocorreram em 360 px. O relatório completo está preservado fora do Git.

A jornada de recebíveis tentava rolar para uma região que só é montada após a interseção da seção. O teste agora rola até o título permanente e aguarda a lista, sem ampliar o timeout de operação. A quitação de despesas agora usa painel de largura responsiva fora da tabela horizontal, com identificação da despesa, foco, rolagem, permissões, formulário e captura de recibo preservados. A bancada Chromium com componentes e CSS reais e API sintética mediu o formulário anterior em 891,9 px numa tela de 360 px (a falha exata de clique da CI não foi reproduzida na bancada) e o novo em 281,7 px. Em 320, 360, 768 e 1440 px, a leitura após rolagem e o clique normal de quitação de R$ 42,25 resultaram em uma única requisição sintética correta e status Paga, sem erros de página. A cobertura permanente de despesas exige painel fora da tabela e payload de quitação; a próxima CI deve executá-la e repetir as duas jornadas reais.

A consulta de destinatários push foi alinhada à regra canônica de escopo de cliente: todas as atribuições e papéis devem pertencer à organização e os vínculos de cliente precisam estar ativos e corretos. A regra de papel profissional é compartilhada com o guard de autenticação. O ensaio Prisma em PostgreSQL 17.12 descartável, usando relações sintéticas mínimas, reproduziu sete casos indevidamente aceitos entre 19 casos antes da alteração e passou 19/19 após a alteração; não enviou notificações reais nem acessou dados hospedados. A asserção permanente de seleção da API foi atualizada.

Validação local desta revisão: 471/471 testes da API (57 arquivos), 111/111 testes web (17 arquivos), typecheck integral da API e da interface, lint dirigido e formatação dos arquivos modificados sem erros; quatro provas Chromium com API simulada. O build e a CI integrada da revisão corrigida ainda não foram executados. Não houve merge, push, publicação, migration ou alteração de dados hospedados. Permanecem POR-001 no ambiente persistente, AUTH-003 entrega externa de e-mail, NTF-004 entrega real de notificações e aceite comercial. O responsável controla o commit, o push e a publicação.

## Correção das causas de reprovação da CI integrada (14/12/2026)

A execução 49218081874 do commit f194790 encerrou com 5/6 jobs aprovados. O diagnóstico preservou a evidência após a etapa de jornadas atingir o orçamento de 44 minutos. O build integrado, Auth/RLS/Storage inicial, captura SMTP local, modos de falha do scanner e verificação dos recibos passaram. A matriz de identidade aprovou 39/45 casos, incluindo permissões individuais da equipe. POR-001 passou nas oito provas da política aplicada no ambiente descartável, não no banco hospedado. A matriz de Storage registrou 60 provas aprovadas, quatro inconclusivas e oito operações de cópia para destino existente não suportadas pelo controle do provedor; não converter essas oito em aprovações.

As capturas dos testes com timeout mostraram o painel autenticado em 360 px, mas o auxiliar de login esperava a barra lateral visível, que o CSS oculta intencionalmente no celular. O novo auxiliar distingue a barra lateral visível no desktop do menu fechado e acessível no celular. Foi também incorporado ao teste de todos os módulos. Os quatro testes de relatórios esperavam uma organização vazia após a criação de um recebível no teste de permissões: agora o controle de relatório vazio utiliza a organização independente, enquanto a negativa de autorização do portal é preservada. O teste de alteração de vínculo de cliente passa a exigir a negativa do JWT antigo, obter uma sessão nova e então testar a presença e remoção do papel estrangeiro. A prova SQL de Storage e documentos preserva o session_id da sessão Auth validada, antes omitido, sem alterar a classificação das negativas, políticas, grants ou dados de negócio.

Validação dirigida: 99/99 testes de ferramentas aplicáveis aprovados (um teste Linux exclusivo não executado no Windows); quatro provas Chromium do auxiliar com CSS real e interface sintética em 360, 768, 901 e 1440 px. Lint e formatação dos arquivos alterados aprovados. A regressão de 471 testes da API e as oito provas locais de destinatários pertencem à revisão anterior com os mesmos arquivos de runtime. A tentativa adicional de emissão integral da API com heap Node limitado a 512 MB atingiu esse limite no laptop; não se registrou build local aprovado nessa tentativa. A CI integral do novo conjunto ainda é obrigatória. Sem alteração em produção, merge ou migration remota.

## Prova permanente da autorização de notificações (14/12/2026)

A regressão integral da API na revisão local de autorização de notificações aprovou 471/471 testes em 57 arquivos. A revisão mantém a consulta de destinatários restrita a usuários, organizações, vínculos e permissões ativos.

O teste de isolamento Supabase passou a invocar a consulta compilada de destinatários em uma transação sintética com rollback obrigatório, sem chamar o provedor de push. O helper verifica dois controles positivos em organizações distintas, suspensão e reativação de vínculo, revogação e restauração de permissão, organização arquivada e reversão das inscrições de teste. O relatório incremental será preservado em workflow-stages/push-recipient-authorization.json.

O helper efetivamente incluído foi exercitado em PostgreSQL nativo 17 descartável, com relações sintéticas mínimas: 8/8 provas aprovadas, rollback confirmado e cluster encerrado. Syntax check, lint e formatação dos arquivos alterados passaram. A execução completa da integração no Supabase migrado ainda depende da CI da nova revisão. Esta prova não comprova entrega externa, nem autoriza publicar, alterar banco hospedado ou realizar merge. A revisão em curso no GitHub é independente destes arquivos locais.

## Revisão isolada de autorização de notificações push (14/12/2026)

Base `f194790`. A consulta anterior selecionava inscrições por organização e usuário, sem verificar a elegibilidade atual do vínculo e suas permissões. A correção revalida o estado da organização, do usuário, do vínculo e a autorização canônica de notificações no momento da seleção dos destinatários. Não altera os horários do agendador nem confirma entrega por provedor externo.

Validação: reprodução dirigida da falha antes da correção; 29/29 testes de notificações; 8/8 provas com Prisma e PostgreSQL 17 descartável, incluindo suspensão, revogação e isolamento; 162/162 testes em 16 arquivos de regressão relacionada (inclui os testes de notificações); typecheck da API, lint e formatação dirigidos aprovados. O PostgreSQL usa relações sintéticas mínimas e não comprova Auth hospedado ou entrega externa. Os resultados pertencem à revisão local, não ao commit em execução na CI.

A revisão permanece isolada enquanto o job supabase-isolation de f194790 está em execução. Nenhum push, merge, publicação, migration remota ou alteração de dados hospedados foi realizado. Permanecem os gates POR-001, AUTH-003, NTF-004, jornada comercial e CI da revisão corrigida. A integração e publicação são controladas pelo proprietário.

## Fechamento do diagnóstico de homologação integrada (14/12/2026, revisão isolada)

O job supabase-isolation 151389741426 da execução 49210779048, candidata 0abb12c, terminou cancelled após 55m01s. Auth/RLS/Storage e captura SMTP local constam como etapas concluídas com sucesso; o job não publicou os relatórios das jornadas, e a API de logs não disponibilizou saída final. Não atribuir o cancelamento a um módulo específico. A execução verde 45092197197 de novembro completou a etapa integrada em 5m50s; os dois runs recentes 47958963011 e 47910925732 também foram cancelados, sem conclusão da etapa. Seis arquivos de jornadas foram adicionados/modificados desde a base verde.

A revisão adiciona um executor de subprocessos com prazo por etapa e orçamento global de 44 minutos, sinais somente para processos/grupos pertencentes ao ensaio, diário incremental com heartbeat e localização/resultado dos testes, descarte seguro de captura excessiva e erro quando não há relatório após execução bem-sucedida. A limpeza dos dois serviços tem prazo e falha fechada. O timeout externo da etapa é 50 minutos e o do job 65 minutos para reservar a janela de diagnóstico e teardown; nenhum timeout ou asserção individual dos testes foi relaxado. O artefato integrated-progress.jsonl passa a integrar a evidência. O reporter não transmite títulos, dados de negócio, tokens ou mensagens de erro ao diário.

Validação focal: 6/6 testes aplicáveis no Windows; sete casos com os mesmos três arquivos, hashes SHA-256 conferidos, aprovados em Linux/Node 22.16.0, inclusive término de um processo descendente. Uma prova adicional utilizou o Playwright instalado no laptop com um teste inerte sem navegador e comprovou os eventos de início/fim e o relatório JSON. O runner completo continua não homologado; isso não é aprovação das jornadas do sistema. As alterações são exclusivas de ferramentas, testes, configuração de CI e documentação. Preservadas a main, candidata original, publicação e banco persistente. Integração/push e CI nova ainda dependem do fluxo controlado pelo proprietário.

## Proposta isolada de reforço das ferramentas Supabase (14/12/2026)

Base 0abb12c. A proteção anterior autorizava remote-migrate contra a ref que atende produção quando SUPABASE_ENVIRONMENT=development e ALLOW_PRODUCTION_MIGRATION=false; reproduzido com URL sintética sem rede, sem rodar a CLI. A proposta protege a referência independentemente do rótulo, confere os destinos reais de Auth, DATABASE_URL e DIRECT_URL, exige conexão de sessão, recusa parâmetros que redirecionam os comandos e retira o uso de db push --linked do script de aplicação. Os comandos administrativos protegidos exigem procedimento separado para produção. A proposta preserva a aplicação, o banco e a candidata em homologação; não houve merge, push, deploy, migration, reset ou uso de dados reais. Validação focal: 45/45 testes Node, lint dirigido sem avisos, formatação dos oito arquivos e diff sem erros. Regressão ampliada: 88/88 testes Node em oito arquivos, incluindo os 45 novos; release check aprovou 539 fontes versionadas. A execução excluiu o ensaio RLS real, reservado à CI, e não executou operações de banco. Os quatro controles positivos usam executáveis inertes em diretórios temporários; nenhum CLI real de banco foi executado. A CI da base não se transfere automaticamente a esta proposta, que necessita revisão e nova CI após integração autorizada.

## Fechamento de segurança SQL e restauração em 14/12/2026

Bancada PostgreSQL nativo 17.12, recém-inicializada e vinculada apenas a loopback, com schema Prisma sintético, funções/políticas selecionadas das migrations reais de identidade, fronteira financeira e confidencialidade e identidades/sessões Auth simuladas. O ensaio comprovou a negativa anterior (processos sigilosos e arquivados visíveis pela política antiga), a correção após aplicar 20261203100000, isolamento, restrição financeira da secretária, revogação de uma permissão sem afetar a colega e negativa de alteração direta dos papéis. O backup pg_dump foi restaurado em novo banco da mesma bancada com pg_restore: 49 tabelas com contagens idênticas, quatro ACLs de rotinas de sessão conferidas no arquivo e catálogo após restauração, saldo sintético de R$ 66,66 sobre R$ 100,00 com R$ 33,34 alocados. Sessão suspensa permaneceu revogada após reativação; nova sessão sintética foi aceita. 8/8 verificações. Dump de 330.862 bytes, 854 ms de criação e 1.008 ms de restauração; estes tempos não são RPO/RTO de produção. Cluster encerrado, arquivos preservados em LivioBackups/release-rls-restore-native-V57xOH (benchmark.mjs, summary.json e synthetic-restore.dump). Não constitui ensaio completo de migrations, Auth, Storage ou Data API do Supabase.

A leitura TLS do projeto persistente confirmou 27 migrations no repositório, 26 aplicadas, sem versões extras: falta somente 20261203100000_client_portal_confidentiality.sql. As quatro rotinas de sessão já existem com EXECUTE de authenticated correspondente ao esperado. Job livio-notifications ativo a cada minuto, usando referência de URL/segredo do Vault e despacho HMAC. A consulta da execução mais recente atingiu o timeout; entrega na candidata segue sem prova. Não houve alterações hospedadas. Typecheck integral e 222/222 testes locais das ferramentas passaram; o ensaio Supabase reservado a Linux CI não foi executado no Windows. A regressão Chromium integral com API simulada aprovou 51/53. Duas falhas revelaram que a nova ordem visual do menu escolhia Cobrança como abertura de perfis restritos a processos. Corrigido o resolvedor de navegação, compartilhado também pelo registro de atividade: mantém as escolhas explícitas, a prioridade financeira e abre Processos quando Cobrança seria o fallback. Build web e lint aprovados, bundle inicial 259.434 bytes gzip (limite 260.000) e 10/10 retestes de módulos, perfis restritos, despesas, processos, paginação e busca aprovados. Os 53 cenários têm aprovação cumulativa, não uma execução integral verde após a última correção. A validação real de Auth/RLS/Storage, SMTP e recuperação integrada continua no gate da CI. Aceite formal histórico 107/110, sem aprovação comercial nesta etapa.

## Permissões individuais e resumo de acessos

O administrador pode personalizar 41 autorizações operacionais em 15 grupos no convite e na edição da equipe. A seleção substitui os perfis compartilhados do vínculo, com dependências explícitas e validação na API. O papel individual tem chave reservada por funcionário, não pode ser reutilizado por terceiros e fica fora da lista de perfis compartilhados. Atribuições canônica e compatível, autorizações e auditoria são persistidas na mesma transação, sem nova migration. Operações exclusivas de administração continuam reservadas. Agenda e contratos respeitam a autorização de criar compromissos, inclusive no agendamento de audiências pelo contrato. Consulta de despesas/pagamentos pode ser concedida sem consultar recebíveis.

O último acesso é exibido no fuso da organização e registrado uma vez por sessão, sem modificar o instante original em reenvios. O resumo aceita até cinco horários diários por organização, dirigido aos administradores ativos; editar horários preserva eventos pendentes. Não se trata de ponto eletrônico nem registro confiável de fechamento do navegador.

Provas desta revisão: 647/647 testes dos workspaces (470 API, 111 web, 44 banco, 22 shared); 12/12 cenários Chromium com API simulada, cobrindo convite, edição, agenda, financeiro, clientes e navegação em 320/360/768/1440 px; 7/7 verificações em PostgreSQL nativo 17.12 com serviços e guard reais, mas provedor de convite e transporte push simulados (evidência privada LivioBackups/access-individual-native-00ptb0). A CI descartável ganhou o cenário OPS-ADMIN-INDIVIDUAL-EMPLOYEE-PERMISSIONS, com convite, login Auth, API, revogação e Data API reais; esse cenário ainda não foi executado. Sem alteração hospedada, deploy, commit, push ou merge. Mantêm-se as pendências operacionais NTF-004, POR-001 e AUTH-003 e o aceite histórico 107/110; não confundir testes locais com liberação comercial. Incluir os arquivos novos do seletor individual e do helper de acesso financeiro na integração manual. A importação inicial foi isolada em helper leve após o gate de bundle detectar 373.141 bytes gzip; o build otimizado voltou a 259.396 bytes gzip (limite 260.000).

## Fechamento financeiro e capacidade de volume

Revisão local no LAPTOP, sobre a base 2c04612, sem publicação ou alteração do Supabase compartilhado. O produto prioriza controle de contas, cobranças, negociações e clientes, preservando os módulos jurídicos. Recebíveis, Cobrança, Contratos e Relatórios estão agrupados em Contas e cobranças; atalhos financeiros e títulos vencidos ganharam prioridade no painel.

Quatro bancadas PostgreSQL nativo 17.12 foram criadas independentemente, com schema Prisma e serviços compilados, cinco operadores sintéticos em lotes simultâneos e pool de quatro conexões. Cada uma recebeu 2.000 clientes, 10.000 recebíveis, 30.000 parcelas, 20.000 pagamentos e 1.000 despesas. As bancadas pertencentes ao ensaio foram encerradas e os arquivos preservados. Não houve HTTP/Auth/RLS/Storage real no ensaio de volume.

Os ensaios iniciais aprovaram 43/50 e 42/50 pagamentos. O erro de commit escapava como DriverAdapterError, TransactionWriteConflict, SQLSTATE 40001. Corrigida a classificação de conflitos confirmados de rollback e a repetição limitada com jitter, mantendo a chave idempotente e sem repetir falhas ambíguas de conexão. O filtro HTTP reconhece esses conflitos como 409. Duas bancadas posteriores aprovaram 50/50 pagamentos e 50/50 cobranças cada. Conferiram totais por moeda, contagem de pagamentos, alocações e auditoria, cinco replays da mesma chave, colisão de payload e isolamento por organização/cliente no serviço.

O primeiro ensaio corrigido mediu 335 operações sem falha: p95 de recebíveis 65,2 ms, pagamentos 74,5 ms, dashboard 271,2 ms, cadastro de cobrança 45,8 ms e pagamento 235,2 ms. A segunda bancada corrigida, simultânea a Chromium, mediu 360 operações sem falha: p95 993,4 ms em gravação de pagamento; conciliação integral p95 6.599,5 ms, 3.957.843 bytes JSON, versus página de 50 registros p95 155,6 ms e máximo 10.016 bytes. Comparação exata da primeira e última de 400 páginas com o relatório integral aprovada; organização estrangeira sem pagamentos recebeu total zero. A conciliação integral excedeu a meta de 1,5 s nesse ensaio concorrente; não é a rota utilizada pela interface nova.

A interface usa GET /reports/:report/page com 50 linhas, metadados de paginação e colunas traduzidas. Conciliação seleciona a página no PostgreSQL antes da junção; demais relatórios preservam os cálculos integrais e recortam o resultado na API. Rotas originais e CSV integral permanecem disponíveis. A API deve ser atualizada antes da nova web. Build API/web, 44 testes de DB, 47 testes dirigidos de API, 10 testes de relatórios e seis cenários Chromium de administração e módulos em 320/360/768/1440 px passaram. Bundle inicial: 259.285 bytes gzip, limite 260.000.

Evidências locais privadas: LivioBackups/volume-financeiro-WQLgIq, volume-diagnostico-I1r4Q6, volume-corrigido-p47yNK e volume-paginado-AFAh7Q (benchmark.mjs e summary.json). O relatório mede serviços locais e serialização JSON, não latência hospedada ou browser com 20 mil registros. O aviso de depreciação pg em consultas concorrentes permanece registrado; não representa falha do reteste. O aceite funcional histórico permanece 107/110. CI integrada da revisão, política do portal no banco autorizado, entrega real de recuperação por e-mail e agendamento real ainda exigem provas. Nenhum commit, push, merge, deploy, alteração de Cron ou migration remota foi autorizado nesta etapa.

## Revisão de fechamento local: 13/12/2026

A revisão mantém a base 2c04612f03d3f734770e86cc4adc4a9cad25848d e a branch fix/runtime-security-20261122, sem commit, push, merge ou alteração hospedada. O proprietário controla a integração e a publicação.

- Regressão dos workspaces em Node 24.22.3: 613/613 testes (API 444, web 111, db 36, shared 22). API compilada e schema Prisma válido. Dos testes de ferramentas executados, 222 passaram e a entrada de integração tools/supabase/rls.test.mjs recusou Windows por exigir Linux CI descartável; não foi contornado o guard.
- A paginação passou a consultar novamente o servidor em retry/reload, inclusive após resposta JSON com estrutura inválida, sem avançar página quando existe erro. O teste de escritório vazio simula essa falha em Documentos e comprova a recuperação.
- A regressão Chromium inicial aprovou 46/51. Os retestes corrigiram seletores ambíguos de feedback, rolagem para a animação do painel e prazo total do tour (sem alterar prazos individuais de asserção). A edição de perfis revelou perda real de foco; a tabela agora permanece montada durante refresh, informa a atualização e impede novas ações enquanto os dados chegam. A última bateria aprovou os seis casos de administração e módulos em 320/360/768/1440 px; os demais casos foram aprovados na bateria anterior ou em reteste dirigido. Cobertura cumulativa 51/51, não uma única rodada integral verde da última alteração.
- Build web final aprovado, 111/111 Vitest web reexecutados, bundle inicial 259.282 bytes gzip (limite 260.000), seis retestes Chromium aprovados e 47/47 testes dirigidos de ferramentas de segurança reexecutados. As APIs de navegador são simuladas, sem prova de persistência ou RLS hospedada.
- A prova POR-001 foi incorporada ao runner descartável existente: consulta Data API com Auth real deve comparar IDs exatos de processos e compromissos próprios, sigilosos, arquivados, de outro cliente e de outra organização, com controle positivo de equipe e negativa de vínculo suspenso. Os dez contratos anteriores DEF-018 são preservados. O novo ensaio integrado ainda não foi executado.

Integração manual: revisar o diff, registrar o commit na branch de trabalho, executar a CI integrada existente antes de merge para main. A migration de confidencialidade do portal deve ser validada no destino autorizado e aplicada em procedimento separado antes da liberação comercial. NTF-004, POR-001 e AUTH-003 continuam pendentes de prova operacional, aceite histórico 107/110. Não considerar build local como homologação integral ou autorização para alterar produção.

## 13 de dezembro de 2026: revisão local de entrega e usabilidade

A base revisada é o commit 2c04612f03d3f734770e86cc4adc4a9cad25848d, na branch fix/runtime-security-20261122. As correções permanecem no checkout de trabalho para revisão e integração manual pelo proprietário. Não houve commit, push, merge, deploy, migration remota, alteração de Cron ou exclusão de backups.

- Recuperação: a CI de 08/12 confirmou 57/58 contratos, com REC-X18 aprovado e REC-X10 reprovado ao reutilizar uma sessão revogada. O cenário corrigido exige 401 para a sessão antiga após reativação, autentica novamente a identidade sintética e verifica a negativa 403 quando a permissão é retirada. O inventário de restore passou a conferir os quatro novos objetos ACL por identidade, proprietário, assinatura e privilégios, preservando as verificações anteriores.
- Interface: respostas JSON inválidas passam a falhar explicitamente; tentativas de recuperação podem ignorar cache; carregamento, vazio e erro são distintos. Equipe, portal, recuperação de senha e listas financeiras receberam orientação e controles adequados aos estados. A carga financeira sob demanda foi preservada.
- Provas locais: 81 testes dirigidos de recuperação; 111/111 Vitest web; Prisma validate; build de produção web com TypeScript; JavaScript inicial de 259.279 bytes gzip frente ao limite de 260.000. Os cinco cenários aprovados no primeiro ensaio Chromium (incluindo todos os módulos administrativos em 360 e 1440 px) foram complementados pelo reteste de três cenários após o ajuste financeiro e dos seletores: escritório vazio em 320 e 768 px e redefinição sem sessão válida, todos aprovados. O ensaio web utiliza APIs simuladas e não constitui prova de autorização hospedada.
- Os dez arquivos de evidência que falharam na formatação da CI foram formatados. Os JSON do benchmark e manifesto mantiveram igualdade semântica com o commit-base; seus hashes históricos em bytes devem ser consultados no commit original, não interpretados como um manifesto da nova revisão.

O aceite histórico permanece 107/110. Pendem nova CI integrada da revisão, aplicação autorizada e prova Data API da migration de confidencialidade do portal (POR-001), entrega real de e-mail de recuperação (AUTH-003), prova do agendamento/entrega na candidata (NTF-004), além da revisão jurídica e do acompanhamento da recuperação operacional. A aprovação para main e produção depende dessas evidências; a versão publicada não foi modificada nesta revisão.

## 7 de dezembro de 2026 · Publicação Vercel, ícones SVG, Mini Tour guiado e guias em todas as abas vazias

API (`controle-livio`, `dpl_7uKJRcd39txZzwjKzp6MRPzjz2rN`) e Web (`controle-livio-web`) foram publicadas e promovidas em produção na Vercel após alinhar `SUPABASE_ENVIRONMENT=production` no escopo Production da API. Probes públicos confirmaram `/v1/health/live` 200, `/v1/health/ready` 200, `/v1/clients` 401 sem token, CORS 204 e Web 200. O Cron `livio-notifications` no Supabase executa a cada minuto contra a nova API com HTTP 200, e o login real de Secretaria em produção confirmou acessos liberados (200) e bloqueios financeiros/administrativos (403).

As siglas de duas letras da barra lateral foram substituídas por ícones vetoriais SVG próprios (`apps/web/features/app/nav-icons.tsx`), e foi adicionado um Mini Tour guiado automático no primeiro acesso (`apps/web/features/app/product-tour.tsx`, carregado via `next/dynamic`) com destaque visual real na tela (`spotlight`), botão recolher/expandir, link discreto `Rever tour`, passo dedicado de monitoramento de acessos e acessibilidade WCAG 2.1 AA em `360px` e `1440px`. O login foi otimizado eliminando a 3ª consulta SQL redundante em `/auth/me` e desbloqueando a UI de `POST /auth/access`.

Todas as abas do Administrador passaram a exibir guia estruturado (**Para que serve**, **Como usar**, **O que conecta/acompanha**) + prévia visual ilustrativa (`apps/web/features/shared/empty-preview.tsx`) sempre que estiverem sem registros, eliminando telas e tabelas em branco: Visão geral, Clientes, Processos, CRM jurídico e comercial, Cobrança, Documentos, Tarefas, Agenda, Notificações, Contratos, Recebíveis (parcelas, pagamentos, correções pendentes e despesas), Relatórios, Pipelines e Atividades — mantendo a criação de fluxos padrão em 1 clique e zero dados fictícios gravados no banco. `OrganizationPicker` e `GlobalSearch` passaram a carregamento dinâmico, mantendo o JavaScript inicial em `259.404 bytes gzip` (limite `260.000`). Passaram Prettier dirigido, `lint`, `typecheck`, `109/109` Vitest web, `db:validate`, `build:web`, `perf:bundle` e Playwright E2E com 0 violações Axe.

## 7 de dezembro de 2026 · Consolidação do checkout principal, build integral e suíte E2E

O checkout principal `controle-livio` estava defasado em 72 arquivos em relação à candidata congelada `b88b025dab20f14a00f2750b8b831e70a05c1cea` (3 arquivos ausentes e 69 desatualizados, incluindo correções de push multi-tenant 409, RLS do portal, dashboard multimoeda, filtros de tarefas, estados de erro/vazio e acessibilidade do menu móvel). O checkout foi sincronizado com os 72 arquivos da tree `b88b025d`, preservando documentação/empacotamento (`.gitignore`, `.vercelignore`, `PROJECT_CONTEXT.md`, `README.md`, `docs/README.md`, `docs/RELEASE_CANDIDATE.md`) e a remoção de dependências/argumentos ociosos (`receipt.service.ts`, `receipt.service.test.ts`, `real-browser.integrated.e2e.ts`).

Quatro specs Playwright E2E simulados foram alinhados às melhorias da candidata: abertura/fechamento do menu móvel oculto da tabulação em 360 px (`client-portal.e2e.ts`), escopo do link de cobrança na região `Cobrar pelo WhatsApp` (`client-workspace.e2e.ts`), resposta da rota `/v1/matters/matter-special/timeline` acionada pela busca global (`paginated-lists.e2e.ts`) e filtro do status de decisão separado do aviso persistente de operações vencidas (`storage-recovery.e2e.ts`).

Com ~13,7 GiB livres em C:, o build integral e todos os gates locais foram executados e aprovados: `format:check`, `lint` (`--max-warnings=0`), `db:validate`, `release:check` (491 fontes), `typecheck`, Vitest completo (80 arquivos, 607/607), testes Node de ferramentas em `tools/` (221/221), `build` integral (`@livio/shared`, `@livio/db`, `@livio/api`, `@livio/ui`, `@livio/web` com Turbopack), `perf:bundle` (259.159 bytes gzip / limite 260.000), `npm audit --omit=dev` (0 vulnerabilidades em produção) e suíte Playwright E2E completa (46/46). O smoke test de runtime compilado confirmou API (`/v1/health/live` 200, `/v1/health/ready` 200, `/v1/clients` e `/v1/auth/me` 401 sem token, `/v1/docs/openapi.json` 200, CORS `OPTIONS` 204) e Web produção (`/`, `/reset-password`, `/manifest.webmanifest`, `/sw.js`, `/favicon.ico` 200).

Permanecem pendentes de infraestrutura/autorização externa: agendamento Cron real na candidata (`NTF-004`), prova via Data API com Auth em ref Supabase isolado (`POR-001`), entrega real de recuperação por SMTP em caixa de teste (`AUTH-003`), CI integrada em executor descartável e revisão jurídica dos modelos. Nenhuma migration, reset ou publicação remota foi executada nesta etapa.

## Little Bird 1.0 · Conferência da entrega

A versão local continua na tree `b88b025dab20f14a00f2750b8b831e70a05c1cea`. Dos 574 blobs, 15 coincidiram em bytes e 558 após normalizar CRLF. A única divergência restante foi `apps/web/next-env.d.ts`, que o Next.js regenerou com os tipos de `npm run dev`. A web na porta 3000 e a API na porta 3001 responderam HTTP 200. O pacote congelado de 574 arquivos e a lista de 166 caminhos em relação à base foram conferidos. O pacote de 4.956.160 bytes tem SHA-256 `7fb72a39f1b1dc670d6dbfc6068e71a8a2329015f10fc333c098c096f72837` e passou no Gitleaks.

As cinco contas sintéticas fizeram login no Chromium e cada acesso retornou 201 no registro de auditoria. Proprietário e portal mantiveram a sessão após recarga. O administrador leu três modelos e a API negou essa consulta ao portal com 403. Nessas duas sessões, as telas verificadas não apresentaram overflow em 360, 768 e 1440 px. Passaram 42 testes dirigidos de autenticação, escopo, agendamento e equipe. A matriz segue em 107/110. Faltam o agendamento real na candidata (NTF-004), a leitura pela Data API com Auth no ref isolado (POR-001) e a entrega de e-mail de recuperação (AUTH-003).

O GitHub é público e os três workflows estão registrados. A branch remota de segurança ainda aponta para a base `6eedd0f291c7509e225e5305b1ad112c7c3f1cf8`. A credencial de leitura disponível lista três projetos Supabase sem vínculo identificável com o Lívio. O Preview exige novo ref autorizado e a CI integrada exige ref elegível e confirmação das automações. Com cerca de 0,51 GiB livres no C:, o build integral aguarda espaço ou runner autorizado. O lote de versões antigas do Codex está listado em OPERACOES.md para autorização. A candidata congelada, os serviços hospedados e o rollback foram preservados.

## Marca Little Bird

A candidata local de custo zero é a tree `b88b025dab20f14a00f2750b8b831e70a05c1cea`. Notificações, Tarefas, Agenda e Documentos distinguem carregamento, falha e lista vazia. A leitura voltou após usar Tentar novamente no Chromium, e as quatro áreas passaram sem overflow horizontal em 360, 768 e 1440 px. A navegação autenticada usa o nome da área no título da aba. Passaram formatação e ESLint dos cinco arquivos, TypeScript web, 106 Vitest e Gitleaks do delta. A tree anterior está preservada para rollback. A API e os serviços hospedados permaneceram no estado anterior.

O orçamento adicional do projeto é R$ 0. Os projetos Web e API têm proteção padrão Vercel Authentication. O Hobby fica reservado a desenvolvimento e homologação enquadrados nos termos da Vercel. O ref atual do Supabase continua compartilhado com consumidores antigos. Um ref dedicado no Free depende de vaga e de autorização. O GitHub público tem runners padrão gratuitos, mas o `main` remoto não permite despacho manual de Quality e não contém o workflow de recuperação. O fluxo integrado requer uma ref elegível da candidata e aprovação das automações do Supabase. O aceite permanece em 107/110.

Na fase de publicação privada, a tree `b5c16fdab559cdff440b623e0a9d31842193315c` permaneceu ativa. A API local foi reiniciada pelo supervisor existente após prova em porta auxiliar. A web continuou no processo original. A nova API respondeu ao readiness e ao login, apresentou a mesma chave VAPID pública e entregou uma notificação real no Chromium. O cancelamento retirou a inscrição. A chave privada permaneceu nos arquivos DPAPI locais.

A leitura do Supabase em transação somente leitura confirmou `livio-notifications` a cada minuto na API anterior, com conclusão observada em 21h33 UTC. Os dois escritórios de prova ainda têm duas intenções vencidas com zero tentativas, `DOCUMENT/OBJECT_CREATED` e `VERSION/UPLOADING`. O P2028 histórico foi localizado no log sanitizado e sua causa permanece inconclusiva. Nenhuma rotina hospedada foi alterada.

A correção do formulário de horários foi integrada à tree local `b5c16fdab559cdff440b623e0a9d31842193315c`. Em Chromium, uma resposta de configuração atrasada deixou o formulário sem horários provisórios e com edição e salvamento bloqueados. Após a resposta, reapareceram 09h00, desativado, no fuso America/Sao_Paulo. O patch de dois arquivos reproduziu a tree e a versão anterior permanece disponível para rollback. Passaram 106 Vitest da web, 26 testes dirigidos da API, formatação e lint dirigidos, TypeScript web, Prisma validate e Gitleaks do delta. O build integral aguarda espaço no C:.

No reteste do escritório sintético, a criação do perfil de consulta passou pela interface e a alteração temporária do vínculo do advogado refletiu na sessão corrente. Com o perfil restrito, clientes retornou 200, documentos e pagamentos retornaram 403. O vínculo original foi restaurado. A sincronização dos cinco perfis oficiais preservou o perfil personalizado, a sessão do advogado e o outro escritório, e ficou registrada na auditoria. O contrato de perfil personalizado expõe criação e listagem. Edição e exclusão do próprio perfil não têm rota. A tela usa o fuso da organização.

A sessão e a inscrição push sobreviveram ao fechamento e à reabertura do Chromium com o mesmo perfil. A chave pública permaneceu igual, a API ativa entregou uma notificação e o cancelamento removeu a inscrição. O ensaio não reiniciou a API. O aceite continua em 107/110 até a homologação do Cron na própria candidata, da Data API do portal e da entrega real de recuperação de senha.

Na demonstração de equipe, cinco identidades sintéticas distintas autenticaram no Chromium. Advogado, secretaria e financeiro ingressaram por convites de link emitidos pela aplicação e definiram senha em formulário. Secretaria criou uma tarefa e advogado a concluiu. A conclusão permaneceu após recarga e outro escritório recebeu 404. A API negou pagamentos ao advogado e à secretaria, negou administração ao financeiro e ocultou o processo sigiloso do portal. A auditoria identificou as cinco contas. Suspensão e reativação da secretaria persistiram, a sessão antiga retornou 401 nas duas situações e um novo login funcionou.

O escritório sintético recebeu um resumo de acesso às 17h, no fuso America/Sao_Paulo. O Chromium exibiu a notificação do administrador com a identidade e o horário do login da secretaria. Secretaria e financeiro ficaram fora da entrega. O horário de 17h05 foi desativado antes da execução, com uma entrega às 17h e zero às 17h05. A configuração do escritório voltou a desativado, com 09h. O agendamento existente executou na API hospedada anterior. A prova da rotina agendada na candidata continua pendente.

O push foi habilitado na API ativa de localhost com VAPID exclusivo de homologação. A API iniciou em porta auxiliar e passou em banco, login e configuração antes da troca na porta 3001. A web em npm run dev continuou na porta 3000. Chromium confirmou inscrição pela interface, envio real, uma notificação exibida pelo service worker, isolamento entre escritórios e cancelamento, com a inscrição removida do navegador e do servidor. A chave privada fica em DPAPI fora do repositório.

O administrador salvou 09h05 pelo formulário, reabriu o horário depois do carregamento e restaurou 09h00 com a rotina desativada. Com a resposta de configuração atrasada no Chromium, a candidata expôs 09h00 e permitiu clicar em salvar antes de buscar o estado persistido. O checkout de trabalho agora bloqueia edição e envio durante essa janela. Passaram formatação, ESLint, TypeScript e 103 Vitest da web nesse checkout. A correção ficou fora da candidata ativa. O portal leu e obteve autorização de download de documento próprio e recebeu 404 para documento interno e documento de outro cliente.

No reteste anterior em localhost, duas sessões independentes da mesma identidade sintética permaneceram válidas no mesmo escritório. Cada login retornou 201 no registro de acesso, e a auditoria devolveu dois eventos com horários distintos. Pelo navegador, o cliente sintético viu o processo publicado e o sigiloso ficou oculto. A API respondeu 404 para o processo sigiloso e 403 para a configuração administrativa. A política da Data API segue pendente.

A interface passou a usar Little Bird como nome e Controle Lívio como subtítulo. O favicon tem versões de 16, 32 e 48 px. O manifesto e os ícones instaláveis usam a nova identidade com o mesmo ID de instalação.

A entrada, a recuperação e a escolha de organização compartilham uma tela mais simples. O menu autenticado mostra a mesma marca e os cabeçalhos dispensam a identificação repetida. O Chromium confirmou login real, painel e logout, alternância da visibilidade da senha, navegação da recuperação e layout sem overflow em 360 e 1440 px.

A web em localhost:3000 usava a tree `30ddf07faa6e4e3f77d85d8f2e7ee12a8ec46fbd` antes da correção de horários, sobre a release local `253ec6290384cf267bf6a9b4cf692d25fbcc2981`. A cópia anterior aos ajustes visuais está preservada na pasta privada `little-bird-local-fa056da9`. O aceite registrado e a identidade da candidata de publicação anterior continuam vinculados às árvores que foram homologadas.

Passaram a formatação dos arquivos alterados, o ESLint dirigido, o TypeScript da web, os 105 testes Vitest da web e a validação Prisma. O build integral ficou pendente de espaço. A visualização foi confirmada na instância local de desenvolvimento.

O Git local registra a versão em `release/little-bird-1.0`, commit `19820897c4d648c104881aac12a4c0f119264c94`. A tree `6a9bd81b0d243289ec0245ea820d42dcf2b49674` leva as fontes da versão ativa e o novo título do README. O Gitleaks passou nas fontes completas e as alterações paralelas do checkout principal foram preservadas. O GitHub registra esse commit na tag `little-bird-1.0-rc.1`. A conferência confirmou os mesmos branches remotos e os mesmos deployments dos projetos API, web e scanner na Vercel. A consulta administrativa do Supabase retornou HTTP 403. A publicação da tag não aplicou migrations.

## 3 de dezembro de 2026 · Limpeza local e organização da release

Foram arquivados 10 arquivos históricos (106.046 bytes), entre captura, traces, log, relatórios e scripts auxiliares. O índice privado repo-cleanup-archived-evidence/indice.json registra caminho original, tamanho e SHA-256. A movimentação ficou no C: e não liberou espaço no volume.

A revisão automática rejeitou a exclusão de 290 caches e artefatos regeneráveis (112,41 MiB) no checkout principal, com motivo blocked by policy. Nenhuma exclusão ocorreu. Os três node_modules bloqueados anteriormente permanecem presentes, somando 1,67 GiB estimados.

A nova candidata 7698a2d28ae1fe8f2f7e1a1c4225a0a7f4a6ac77 tem 152 caminhos na whitelist, com oito arquivos alterados em relação à tree ativa. Inclui o índice dos documentos canônicos, regras de empacotamento, a retirada da injeção de Storage ociosa no serviço de comprovantes e a retirada de um argumento sem uso nos traces do Playwright. Migrations, fixtures, ícones PWA, configurações, lockfiles e dependências em uso foram preservados.

A tree ativa 253ec6290384cf267bf6a9b4cf692d25fbcc2981 passou no Prisma, ESLint, TypeScript e 173 testes de ferramentas. Na suíte Vitest completa, 604 casos passaram e dois atingiram timeout no scanner PDF. O reteste isolado do arquivo passou 21/21 com o timeout original. Chromium abriu dashboard, clientes, processos, documentos, recebíveis, agenda, tarefas e administração. Login, recarga, reabertura e logout passaram. A API retornou 404 a outro escritório. A tela de agenda abriu no navegador e sua leitura autenticada foi confirmada separadamente pela API após um timeout de abertura no reteste de Chromium.

A nova candidata passou no TypeScript com verificação de parâmetros e propriedades sem uso, ESLint dirigido e 14 testes de comprovantes. O espaço ficou abaixo da margem de 2 GiB usada para começar a reinstalação e o build integral. A candidata segue inativa e aguarda a revalidação completa. Permanecem 107/110 aceites na versão ativa.

## 3 de dezembro de 2026 · Revalidação da release 1.0

A CLI da Vercel confirmou Hobby na equipe bandeirargabriel-6963s-projects. A leitura efetiva do escopo Preview encontrou o ref compartilhado ioebcdpyrszokdyaoaqv em SUPABASE_PROJECT_REF, CONFIRM_SUPABASE_PROJECT_REF e SUPABASE_URL da API e em NEXT_PUBLIC_SUPABASE_URL da web. A API declara staging. O validador compilado da candidata reprovou esse ref no modo Preview. A publicação requer ref isolado autorizado, plano e orçamento compatíveis e configuração de segredos no gerenciador. A substituição solicitada depende de a versão final atender aos critérios. Preview e Production seguem NO-GO. [Termos da Vercel](https://vercel.com/legal/terms)

O aceite permanece em 107/110. NTF-004 depende de Cron real de homologação, POR-001 da Data API com Auth no ref autorizado e AUTH-003 da entrega na caixa de teste. Playwright integrado, financeiro 312/216, DEF-018, Storage 64 negativas, oito copy-existing, DEF-007 e REC-X18 aguardam o executor descartável autorizado.

Na tree final em localhost, 80 leituras autenticadas foram executadas em série, com 20 por rota e zero falhas. p50/p95 de clientes 979 ms/1.003 ms, dashboard 497 ms/515 ms, tarefas 616 ms/641 ms e recebíveis 1.459 ms/1.467 ms. O p50 de emissão aquecida de 12,29 s ainda supera 10 s. Nos logs sanitizados da API local, a checagem não encontrou nova ocorrência de HTTP 500 ou Prisma P2028. Os erros históricos continuam inconclusivos.

A contagem no Supabase confirmou 26 migrations e os 73 objetos originais por metadados. As 73 cópias privadas locais também foram verificadas por SHA-256, totalizando 738.972 bytes. pg_restore --list leu 1.138 entradas do dump preservado. Restore operacional, RPO e RTO seguem sem medição.

O job de notificações continua no consumidor legado. Última conclusão observada em 2026-12-03T16:54:00.197Z. O reconciliador permanece sem agendamento. As duas intenções antigas continuam com leases vencidos e zero tentativas. DOCUMENT tem objeto e hash observado compatível. VERSION segue sem objeto observado na leitura. Para homologação, executar o diagnóstico no ref isolado com exclusão física desabilitada e medir deduplicação, falha e retomada antes de pedir autorização para o corte do Cron.

O proprietário autorizou somente os três node_modules da tabela existente. A revalidação confirmou bancadas encerradas, lockfiles e fontes presentes, cinco junctions por pacote e ausência de arquivos com hardlinks detectados na medição. O comando exato foi rejeitado pela revisão automática antes de iniciar, com motivo informado blocked by policy. Os três diretórios continuam presentes, com 1,67 GiB estimados de alocação recuperável. A contagem de itens removidos ou arquivados é zero. O repositório mediu 1,33 GiB lógicos e 0,86 GiB alocados, sem seguir junctions. O pós-limpeza e os testes correspondentes seguem sem execução. Espaço livre no momento da medição de 1,60 GiB. O tar congelado de 4,72 MiB, os lockfiles, as regras de ignore e o rollback foram preservados.

## 3 de dezembro de 2026 · Preflight e qualificação local da release

Preflight da árvore `253ec6290384cf267bf6a9b4cf692d25fbcc2981`. Formatação PASS, contrato de upload Vercel PASS, Prisma validate PASS, Prisma generate PASS, lint PASS, TypeScript PASS, Vitest PASS com 606 casos observados, builds PASS e ferramentas PASS com 173 casos observados. A bancada conferiu 570 blobs, usou dependências instaladas pelo mesmo lockfile com hardlinks NTFS e mapeou os workspaces para fontes isoladas. A prova não cobre uma reinstalação nova nem a CI integrada.

A versão em uso no localhost:3000 e API localhost:3001/v1 é `253ec6290384cf267bf6a9b4cf692d25fbcc2981`. Após troca autorizada e controlada, login, logout, ficha reaberta após recarga, cliente e comprovante persistidos, documentos e negativas entre escritórios passaram. A árvore `dde532f7bbe791099350fd8c6859fdda7c4902e8` e sua bancada foram preservadas para rollback. A SQL de leitura direta do portal não foi aplicada ao Supabase atual. Os 570 blobs correspondem à candidata depois de normalizar as quebras de linha e a adaptação de tipos next-env.d.ts feita automaticamente pelo modo dev.

Na versão de 143 caminhos, o Chromium limpo confirmou login real, reabertura após recarga e logout. O smoke autenticado confirmou cliente, comprovante persistido, documentos e negativa de outro escritório.

Aceite funcional 107/110. NTF-004 aguarda execução real pelo Supabase Cron de homologação com entrega interna, cursor e retomada. POR-001 aguarda Data API com Auth no ref e na política SQL autorizados. AUTH-003 aguarda a caixa real de teste. Estão preservadas as provas NTF-005 e NTF-007, sem expor VAPID privado.

Série de emissão no contrato sintético, API local da tree dde532f7bbe791099350fd8c6859fdda7c4902e8 e scanner hospedado existente. Primeira chamada 11,73 s com HTTP 201. Na sequência posterior houve 19 êxitos, p50 10,83 s e p95 sem amostra suficiente. O processo da API ativa não expôs a distribuição por etapa nesta série. Uma falha no total. Primeira chamada da série não comprova cold start do contêiner Vercel.

Na versão de 143 caminhos, a emissão 18 retornou 500 após 72,64 s com Prisma P2028 no log sanitizado. No intervalo da falha, duas intenções de versão ficaram ABSENT, cada uma com uma tentativa e sem objeto observado. As 20 emissões bem-sucedidas da série produziram 40 intenções COMPLETE. O p95 das 20 chamadas após a primeira, incluindo o erro, foi 22,54 s. A etapa e a causa de origem do P2028 permanecem em investigação.

Varredura HTTPS direta com conteúdo sintético pequeno. Primeira resposta limpa em 23,26 s. Nas 20 chamadas seguintes, p50 de 191 ms e p95 de 330 ms. EICAR detectado, com 0 falhas na série. O runtime não confirmou que a primeira chamada iniciou um contêiner novo.

Leitura no Supabase confirmou 26 migrations e 73 dos 73 objetos originais por identidade e metadados. O Cron livio-notifications continua a cada minuto no consumidor legado, com conclusão em 2026-12-03T15:16:00.270Z. O reconciliador segue sem job homologado. As duas intenções vencidas continuam com zero tentativas e uma divergência de presença de objeto. Sem exclusão física. Restore operacional e RPO/RTO pendentes.

A compactação reversível de 933 arquivos de dependências regeneráveis, em quatro bancadas inativas verificadas, reduziu a alocação em 350,14 MiB. O SHA-256 de cada arquivo permaneceu idêntico.

O Preview privado continua condicionado ao plano/orçamento Vercel da equipe existente, ref Supabase dedicado autorizado, caixa de e-mail de teste, executor descartável e autorização da whitelist exata de 145 caminhos. A troca do Cron e a ativação do reconciliador ficam para autorização específica, depois de validar a API de homologação. Production permanece NO-GO.

## 3 de dezembro de 2026 · Armazenamento e preservação da release

O volume fixo disponível é C:. Espaço inicial 0,33 GiB e final 2,41 GiB. A compactação NTFS reversível recuperou 2138,70 MiB de alocação medida em seis pastas de cache e 429 arquivos de dependências regeneráveis de bancadas encerradas. Os arquivos das dependências tiveram SHA-256 idêntico antes e depois. As fontes, worktrees registrados e rollbacks foram preservados. O mínimo de 2 GiB para novos builds foi recuperado nesta leitura.

Diretório completo controle-livio medido em 1,33 GiB lógicos e 0,86 GiB alocados na leitura inicial. Dependências locais 1,15 GiB lógicos. A árvore proposta possui 570 arquivos versionados e 4,14 MiB de blobs. Cada tar de fontes tem 4,72 MiB. A medição de upload efetivo da Vercel segue pendente. Sem limpeza definitiva ou movimentação no diretório de trabalho, os tamanhos pós-limpeza e os testes posteriores seguem sem execução.

O aceite local passou de 105 para **107/110**.

Aceite local de NTF-005 e NTF-007. Em Chromium e API NestJS isolada com a implementação proposta, a instituição sintética autenticada obteve configuração pública, inscrição persistida e deduplicada, envio real, notificação visível, cancelamento e nova inscrição. A tentativa do outro escritório recebeu 409 e a inscrição original permaneceu com o titular. O cancelamento pelo outro escritório ficou sem efeito. As próprias inscrições da prova foram canceladas. O teste usou VAPID exclusivo em memória e sobreposição apenas do método alterado ao iniciar a API de ensaio. A versão ativa não foi substituída.

A inscrição existente podia ter o usuário e a organização substituídos no upsert por endpoint. A correção cria sob restrição de unicidade e renova somente dentro do escopo simultâneo de endpoint, organização e usuário. O conflito retorna HTTP 409. Seis regressões Vitest passaram.

Nova candidata `253ec6290384cf267bf6a9b4cf692d25fbcc2981`, 145 caminhos. Tar SHA-256 `8155aaadb7000b4ef34f278e6b67bae34df132c13404588dfa0a2162780565b9`. Patch SHA-256 `783a9034a2eb59648f79e2fc0d6b00d30a655aef03a8f60417491a61c91f6b3d`. Replay exato, 570 blobs conferidos com normalização Git de fim de linha e Gitleaks integral PASS. Preservadas a árvore ativa e a candidata anterior de 143 caminhos com a política do portal.

Validações na fonte da nova candidata. Formatação dirigida PASS. ESLint dirigido PASS. TypeScript da API PASS. A formatação final preservou a árvore sintática do JavaScript compilado usado no ensaio real. O preflight anterior, com 604 Vitest e 173 testes de ferramentas, fica vinculado à árvore ativa. Build limpo e suíte integrada da candidata de 145 caminhos aguardam executor autorizado.

Amostra diagnóstica autenticada da emissão em API local isolada. HTTP 201 em 34970 ms, dos quais a instrumentação do handler contou 34584 ms. Duas chamadas ao scanner somaram 26231 ms. Quatro conferências de Storage somaram 2844 ms e dois uploads 762 ms. Renderização DOCX/PDF 115 ms. A instrumentação observou 72 comandos PostgreSQL, incluindo controle de transação. As operações podem se sobrepor. As medições isolam o custo observado nesta amostra, com cold start do scanner ainda não controlado.

A reclassificação do ref ioebcdpyrszokdyaoaqv não está qualificada. Os deployments públicos anteriores de API e web e o Cron de notificações são consumidores identificados. A evidência das 26 migrations e dos 73 objetos preservados comprova a referência atual, sem demonstrar exclusividade ou restore. O caminho preferencial continua Preview privado nos projetos Vercel existentes com ref Supabase dedicado. Reclassificação exige autorização específica e prova dos consumidores, backup recuperável, compatibilidade e troca coordenada. Nenhuma nova consulta administrativa foi feita.

## 3 de dezembro de 2026 · Seguimento da release 1.0

A prova descartável encontrou uma diferença no tratamento de arquivados entre API e política direta. A proposta `02d4b7d75312bd7568762a5b09560f0f4f807265` altera somente `supabase/migrations/20261203100000_client_portal_confidentiality.sql` e mantém a whitelist de 143 caminhos. Com as funções reais de autorização da aplicação e claims de teste, o PostgreSQL confirmou publicação própria, evento independente permitido, negativas para sigilo, arquivamento, falta de vínculo, sessão expirada e segregação entre clientes e escritórios. A permissão da equipe foi preservada. A prova via Data API e Auth de um Supabase de homologação segue pendente.

O runtime local segue sem VAPID configurado. Foi gerado um par exclusivo em memória e a tentativa de perfil persistente foi interrompida com disco abaixo de 1 GiB, sem confirmação de inscrição ou entrega. NTF-004 e NTF-005 permanecem parciais. NTF-007 e AUTH-003 aguardam respectivamente entrega Web Push real e caixa real de teste aprovada. POR-001 permanece parcial.

Medição autenticada em localhost com 15 chamadas seriadas por rota e zero falhas. p95 de clientes 3712 ms, dashboard 685 ms, tarefas 1262 ms e identidade 1829 ms. Cliente teve 3712 ms na primeira chamada e mediana de 998 ms. Health loopback p95 64 ms, round trip SELECT 1 no pooler p95 131 ms e login Auth Supabase 2283 ms em uma amostra. SELECT 1 inclui rede e pooler e não isola o tempo das consultas de negócio.

Na emissão autenticada de amostra sintética, o par DOCX/PDF retornou 201 em 40267 ms. A reabertura e os dois hashes conferiram. Uma amostra é insuficiente para recalcular p95 e atribuir a duração ao scanner ou ao Storage.

A candidata ativa mantém o preflight anterior com 604 Vitest, formato, lint, TypeScript, Prisma e builds. Nesta etapa, 173 testes Node de ferramentas passaram na fonte executada. A proposta SQL nova passou por teste PostgreSQL 17.12, replay integral e Gitleaks do delta. Não houve build ou instalação desta proposta por espaço abaixo do mínimo de 2 GiB.

O ambiente ativo respondeu 200 em web e readiness. Disco C com 0,50 GiB livres. Rollback, fontes, evidências e dados preservados.

SOFTWARE_ACCEPTANCE_GO_NO_GO, STAGING_READINESS_GO_NO_GO e PRODUCTION_GO_NO_GO seguem NO-GO. REPOSITORY_CLEANUP_ACCEPTANCE segue NOT_EXECUTED. A fase de limpeza começa após preservar a release homologada e obter aprovação da lista exata de remoção.

## 3 de dezembro de 2026 · Encerramento das capacidades restantes

O aceite passou de 96 para **105/110**. A candidata de 143 caminhos é `dde532f7bbe791099350fd8c6859fdda7c4902e8`. A versão ativa em localhost:3000 é `dde532f7bbe791099350fd8c6859fdda7c4902e8`. Rollbacks de 141 e 134 caminhos preservados.

Aceites novos nesta etapa: CLI-004, FIN-016, DOC-003, FIN-018, CLI-010, FIN-013, WORK-002, CORE-002, REP-006. Permanecem AUTH-003, NTF-004, NTF-005, NTF-007, POR-001. Preflight passou em formato, lint, TypeScript, Prisma, 604 Vitest e builds Web/API/Ui. Replay e Gitleaks aprovados. Disco C: 2.06 GiB livres após compactação reversível de artefatos gerados inativos.

O menu móvel ficou fora da ordem de tabulação quando fechado. Abertura por teclado e retorno do foco com Escape foram verificados em 360 e 768 px. A navegação e o overflow foram verificados também em 1440 px.

DOC-003. Os dois uploads passaram pelo scanner e entraram na transação real de versionamento. Respostas 201 e 409, sequência contígua, original, hashes em download, auditoria, compensação e 404 no outro escritório. A diferença posterior da árvore está restrita ao contrato de entrada da renegociação.

FIN-018. A política do escritório sintético foi desligada, exercitada e restaurada para true. A aprovação deixou de ser exigida no período testado. O valor efetivo anterior foi preservado. A chave antes implícita ficou explícita em true. Outras configurações e outro escritório ficaram intactos.

POR-001. Portal real ocultou processos sigilosos e compromissos associados. Detalhe e timeline devolveram 404. Acesso da equipe preservado. Validar e aplicar a política direta no Supabase autorizado e repetir a prova com Auth/RLS reais.

O relatório REP-006 foi homologado na interface. Contratos vigentes de R$ 123,45 e US$ 103,19 foram conferidos separadamente pelo gabarito PostgreSQL/Decimal após recarga. Contratos futuros, encerrados e em rascunho ficaram fora, assim como o outro escritório. Os registros foram criados pela API e o estado das fixtures novas foi preparado no escritório sintético conforme o padrão de seed. Nenhum recebível foi vinculado.

NTF-004. Prova local em PostgreSQL descartável do resumo interno com 22 acessos, 20 detalhes em ordem, cursor persistido, deduplicação, leitura e isolamento. Executar pelo agendamento real de teste e verificar o histórico pela interface.

CORE-002. Manifesto e ícones conferidos. Instalação e abertura nativas do Lívio no Chrome em localhost. Em uma origem loopback isolada, o mesmo service worker atualizado com uma mudança de bytes controlada assumiu a aba. Cache vazio após a atualização e após logout no sistema ativo.

Correções qualificadas nesta candidata. A ficha passou a oferecer abertura manual do WhatsApp e o módulo Tarefas ganhou os filtros previstos. O portal passou a filtrar sigilo na API e na interface. O formulário de renegociação e a validação do último vencimento evitam o 500 por data inválida. A política de despesas recebeu tipagem booleana no PostgreSQL para corrigir SQLSTATE 42P18. O relatório passou a aplicar o período vigente. A política direta do portal foi preparada e provada com PostgreSQL e funções de autorização de fixture. A migration hospedada permanece pendente.

O smoke após a troca verificou login, cliente reaberto, comprovante persistido, logout, novo login e negativas em outro escritório. A primeira coleta do navegador isolado foi reconstituída da saída registrada após a reutilização inadvertida do nome do arquivo no smoke. As duas evidências estão preservadas separadamente.

O npm run dev reescreveu somente a declaração gerada next-env.d.ts para apontar para os tipos da pasta .next/dev. A árvore preservada mantém o caminho de build.

As primeiras ocorrências dos 500 de OCR, recebíveis e documentos, do Prisma P2028 e do timeout web seguem inconclusivas. A leitura das operações confirmou 26 migrations, 73 objetos originais, Cron livio-notifications ativo a cada minuto na API anterior e duas intenções com lease vencido e zero tentativas. A primeira tem objeto e hash correspondente. Na segunda, nenhum objeto foi observado. Nenhuma rotina ou migration hospedada foi alterada.

A inspeção independente de 20 passos permanece parcial. O navegador limpo confirmou login, clientePF, processo, pipeline, tarefa, relatorio, administracao, notificacoesCentro, logout, cadastro PJ e reabertura PF/PJ, além da conferência do compromisso gravado. Foram inspecionadas as duas páginas do contrato PF mais recente e as amostras anteriores dos três modelos em PF e PJ. No contrato recente a sétima cláusula ficou junto ao texto na página 2. A nova automação do Word ficou sem exportar o primeiro PDF. Suas evidências históricas foram preservadas e a revisão jurídica profissional permanece pendente. SOFTWARE_ACCEPTANCE_GO_NO_GO, STAGING_READINESS_GO_NO_GO e PRODUCTION_GO_NO_GO permanecem NO-GO.

## 3 de dezembro de 2026 · Perfis restritos e revisão de despesas

O aceite passou de 96 para **98/110** na versão ativa de 141 caminhos. A ficha parcial com perfil Secretaria passou na interface e na API, com negativas de acesso financeiro e entre escritórios. Aprovação e rejeição de despesas passaram com dois operadores, reabertura e autoria auditada.

## 2 de dezembro de 2026 · Revisão de pagamentos

Aceite de **96/110**.

Operador Financeiro enviou duas solicitações pela interface, com justificativa e reabertura. Lançamentos originais confirmados e suas alocações permaneceram intactos enquanto aguardaram decisão.

A fila administrativa exibiu os pedidos pendentes. O Financeiro viu apenas solicitações próprias, que permaneceram após recarga. Outro escritório não recebeu os registros.

Administrador aprovou uma solicitação e recusou a outra no navegador. A aprovação estornou o original e gravou substituto de R$ 27,75 com alocação única. A recusa preservou o original. Nova consulta confirmou estados, auditoria, dois avisos internos e negativas 403 e 404.

O ensaio inicial de ativação do perfil de teste pela interface expirou. O Supabase Auth verificou posteriormente o convite por link e a definição de senha via SDK. As verificações funcionais foram executadas pela interface após login real.

## 2 de dezembro de 2026 · Quadros de processos e OCR dirigido

O aceite chegou a **93/110**. A consulta exibiu casos sintéticos em Processos, CRM jurídico e comercial e Cobrança, com exclusão das categorias fora de cada quadro. A busca por referência retornou o caso exato e a ficha reabriu depois da recarga. Outro escritório obteve busca vazia e 404 no recurso. OCR dirigido nesta árvore. CIN completo, CNH completo, CPF completo.

A leitura final confirmou 26 migrations e 73 objetos originais por metadados. As duas intenções continuam vencidas e sem tentativas. O Cron de notificações permanece ativo na API anterior, com última conclusão observada em 2026-12-03T02:24:00.153Z. O agendamento de recuperação continua ausente.

## 2 de dezembro de 2026 · Inspeção funcional e candidata de 141 caminhos

A tree ativa é 41d30bc522036261bb214f5551b42f289428b397 de 141 caminhos, validada em http://localhost:3000 via npm run dev. O aceite passou de 82 para **91/110**, com 13 parciais, 6 sem execução de aceite e 0 bloqueadas. A tree de 134 caminhos permanece recuperável.

O painel passou a separar BRL e USD com quatro casas decimais na API. Pagamentos receberam filtro por data e estado, com validação do intervalo. Reemitir não altera cópias assinadas. A quebra do PDF mantém o título da cláusula e o primeiro texto juntos. A busca móvel tem 199 px úteis medidos para um placeholder que exigia aproximadamente 192 px.

O Chromium limpo confirmou título de 7/15 telas a 360 px, 14/15 a 768 e 15/15 a 1440, sem overflow da página nas amostras. Sete medições móveis retiveram título anterior, Recebíveis a 360 expirou e a 768 retinha título anterior. A versão ativa passou na prova dirigida da busca a 360 px, filtros de pagamentos, relatórios e Agenda.

A consulta autenticada do dashboard retornou em 749 ms na amostra ativa. A geração real PF levou 34619 ms de ponta a ponta. O ensaio registrou 21740 ms acumulados no scanner e 72 comandos SQL. Fases sobrepostas não são somáveis. O p95 histórico de 21,32 s segue acima da meta e a amostra única não é um novo p95.

Formatação, lint, TypeScript, Prisma, builds, replay exato, Gitleaks e 601 Vitest passaram. O primeiro bootstrap isolado herdou configuração Vercel e falhou na validação. O start local com ambiente filtrado validou a configuração e subiu os serviços. O preflight integrado e o restore exigem executor descartável autorizado. Preview depende de plano compatível, ref Supabase isolado autorizado e autorização da whitelist final. Software, staging e Production seguem NO-GO.

## 2 de dezembro de 2026 · Revisão dos critérios e inspeção de qualidade

O aceite local passou de 82 para **85/110** após reconciliar FIN-001, ADM-001 e ADM-002 com o inventário canônico. O primeiro é listagem e consulta de valores. ADM-001 é listagem da equipe da organização. ADM-002 comprovou o convite por link, o vínculo, a definição de senha e a autorização. A entrega SMTP atual permanece sem prova.

## 2 de dezembro de 2026 · Cadastro guiado e consultas na candidata ativa

A candidata de 134 caminhos continua ativa via `npm run dev`. O aceite passou de 58 para **82/110**, com 22 parciais, 6 sem execução e 0 bloqueadas.

A jornada assistida comprovou o cadastro, a cobrança de R$ 132,47, o vínculo de honorários, os três lembretes internos e a reabertura após recarga. Foi possível concluir com a etapa documental pendente. A autorização de outro escritório retornou 404.

A lista de equipe exibiu dados da organização correta. O filtro de busca da própria equipe permanece pendente. O filtro de datas da agenda passou, assim como a negativa do período incompleto e o isolamento. O filtro por tipo permaneceu pendente. A API de contratos filtrou por cliente e estado com isolamento. Filtros pela interface seguem pendentes. A consulta de pagamentos e o filtro por estado e cliente da API passaram. Filtros por período e estado pela interface continuam pendentes.

Perfil reatribuído no navegador a usuário QA ativo, com PATCH 200, reabertura e vínculo preservado. Papel duplicado recebeu 400 e outro escritório recebeu 404. Auditoria confirmou a mudança e a restauração dos papéis originais.

## 2 de dezembro de 2026 · Busca global e troca da candidata local

A candidata ativa em http://localhost:3000 via npm run dev, com API em http://localhost:3001/v1, é a tree 5c4b95a21d86cb7ef6a156a8cd101c00045b11d9 de 134 caminhos. O aceite passou de 58 para **80/110**, com 23 parciais, 7 sem execução de aceite e 0 bloqueadas. A tree anterior de 133 caminhos permanece selada para rollback.

A busca global já enviava a seleção, mas o módulo de Clientes copiava o valor apenas na montagem. O módulo passou a receber a seleção do componente pai, e cada ficha usa sua identidade para manter o próprio estado. A regressão automatizada abriu duas fichas sucessivas. O Chromium testou o caso no ambiente isolado e em localhost:3000 após a troca. A API confirmou a ficha, comprovante financeiro CONFIRMED e acervo, além de 404 para outro escritório.

Formato, lint, TypeScript, Prisma, Gitleaks e os builds foram conferidos. Os 105 Vitest web foram reexecutados, e os 495 testes de API e bibliotecas foram reaproveitados da árvore intermediária porque o delta final foi apenas web. A regressão Playwright passou. A suite integrada com ambientes descartáveis continua pendente.

Publicação aguarda plano Vercel compatível, ref Supabase isolado autorizado, autorização dos 134 caminhos e executor autorizado para CI integrada. Production permanece NO-GO.

## 2 de dezembro de 2026 · Portal, comprovantes e fechamento das pendências

O aceite passou de 58 para **80/110**, com 22 parciais, 8 sem execução de aceite e 0 bloqueadas. A tree 1ef4b24029a68c0604bbab819e69616e97f966f1 (133 caminhos) foi homologada em localhost:3000 com npm run dev, API localhost:3001/v1 e Supabase ioebcdpyrszokdyaoaqv. O rollback de 129 caminhos foi preservado.

A jornada de comprovante do portal passou pelo scanner e OCR real. R$ 33,34, data e identificador E2E coincidiram com a imagem sintética. CPF ausente não foi preenchido. O valor não foi baixado até confirmar pela interface da equipe. O PostgreSQL registrou uma alocação de 33,3400 e saldo de 66,6600, com auditoria. O reenvio do arquivo retornou 409 e o replay da confirmação não alterou a alocação. Outra organização recebeu 404 e o portal recebeu 403 ao tentar confirmação. O comprovante reabriu confirmado e o download teve o mesmo SHA-256.

As 26 migrations e os 73 objetos originais foram conferidos por metadados. Duas intenções vencidas seguem com lease vencida e zero tentativas. A DOCUMENT tem objeto com hash coincidente. A VERSION segue UPLOADING, sem objeto observado. Diagnóstico somente leitura, sem remoção física. O Cron de notificações segue a cada minuto na API antiga, com conclusão registrada em 2026-12-03T00:52:00.111Z. O Cron da recuperação segue ausente.

A listagem de documentos registrou um 500 com request ID 56ce0850-aad9-42df-af9f-f9121f142284 e sem código Prisma. A listagem geral, paginada e por cliente respondeu 200 no reteste. A causa segue inconclusiva. O 500 inicial do OCR, o P2028 e o 500 da criação do recebível continuam inconclusivos. A criação do recebível anterior passou no reteste. As provas existentes capturam request ID e código Prisma quando disponível. Duração da transação e espera individual ficaram sem registro nas falhas. A primeira suíte web da própria tree teve um timeout; os 105 testes web passaram no reteste serial com os mesmos parâmetros. O teste permanece como indício de intermitência de execução.

Preview depende de plano Vercel compatível, ref Supabase isolado autorizado e aprovação para a candidata exata. CI integrada (DEF-007, REC-X18, DEF-018, financeiro, Storage e restore) depende de executor descartável autorizado. Production permanece NO-GO.

[Matriz funcional](docs/homologacao/2026-12-01/MATRIZ_FUNCIONAL_COMPLETA.csv)

## 2 de dezembro de 2026 · Correção e regressão de pipelines

A versão em uso em http://localhost:3000 via npm run dev, com API em http://localhost:3001/v1, usa a tree 1ef4b24029a68c0604bbab819e69616e97f966f1 (133 caminhos), com **58/110 aceites**. Após a troca, a versão respondeu 200 no health check, validou a sessão sintética e conferiu o escopo e a consulta administrativa de etapas. A tree 41d44193119f371a2e1723548dba2b4a55617985 (129 caminhos), com 57/110 aceites, continua disponível para rollback. A matriz da candidata final tem 34 parciais, 16 sem execução de aceite e 2 bloqueadas.

A desativação persistia, mas o editor perdia a etapa na recarga porque consultava a mesma lista filtrada do quadro. A administração passou a solicitar as etapas inativas sob permissão de gerenciamento. O quadro continua usando apenas etapas ativas. A inclusão de etapa usa a maior posição existente para evitar conflito com uma posição inativa.

A jornada isolada criou pipeline e etapas, confirmou a ordenação, desativou e reativou uma etapa após recarga e inseriu outra na posição 2. Validou 404 para escrita fora do escritório, 401 anônimo e ausência do pipeline na consulta administrativa estrangeira.

Build NestJS e Turbopack, formato, lint, TypeScript, 600 Vitest, validação Prisma e Gitleaks passaram na tree corrigida. O primeiro lote web teve timeout de um teste com a máquina sob pressão de memória. Os 105 testes web passaram no reteste serial, com as mesmas asserções e timeout. A whitelist e os hashes do tar e do patch estão no manifesto.

Preview pendente por plano Vercel compatível, ref Supabase isolado e autorização desta whitelist de 133 caminhos. CI integrada e restore aguardam ambiente descartável autorizado. Production permanece NO-GO.

## 2 de dezembro de 2026 · Fechamento funcional por lotes

A matriz registra **57/110 aceitas**, 35 parciais, 16 sem execução de aceite e 2 bloqueadas. O ponto de partida era 30 aceitas em 110.

Web em http://localhost:3000 via npm run dev, API NestJS em http://localhost:3001/v1. A instância local foi retomada na mesma tree 41d44193119f371a2e1723548dba2b4a55617985 após as portas ficarem indisponíveis. Web, liveness e readiness responderam 200. O supabase ioebcdpyrszokdyaoaqv mantém 26 migrations e 73 objetos originais conferidos por metadados. O tar da versão anterior de 127 caminhos está preservado.

Foram encerrados casos de processos, assinaturas, relatórios, estorno, despesas, comunicação, alertas e auditoria. Os requisitos complementares e seus limites estão na matriz. A execução atual atualizou evidências e documentação. Os arquivos da candidata selada foram preservados.

O HTTP 500 de recebível teve request ID 168b9df6-dc94-4a34-ae86-59f3af32186b. O reteste preservou o contrato já gravado e concluiu o recebível e o pagamento USD. A causa do primeiro 500, a do HTTP 500 inicial do OCR e a do Prisma P2028 permanecem inconclusivas. A correlação registra rota sanitizada, status e request ID; duração da transação e espera por conexão individual ficaram sem medição nesses erros.

Duas intenções vencidas seguem com lease expirada e zero tentativas. A intenção DOCUMENT tem objeto e hashes registrados coincidentes. A intenção VERSION segue UPLOADING, com hash esperado, sem objeto observado. O Cron de notificações está ativo a cada minuto e chama a API pública antiga. A última conclusão observada foi 2026-12-02T23:00:00.343Z. O agendamento de recuperação está ausente. As flags de exclusão e dispatch seguem desligadas no ambiente local.

Formato, lint, TypeScript, 598 Vitest, Prisma, build NestJS, Turbopack em instalação limpa e Gitleaks foram conferidos na tree de produto preservada. O preflight dos lotes comparou a tree, os SHA-256 do patch e do tar selados, as rotas locais, os 14 hashes do manifesto e as contagens da matriz. A CI integrada segue pendente.

Custo adicional contratado de US$ 0. Preview pendente por plano Vercel compatível, ref Supabase isolado autorizado e autorização da whitelist de 129 caminhos. Os ensaios DEF-007 (58), REC-X18, DEF-018, financeiro (312 e 216 negativas), Storage (64 negativas) e restore operacional aguardam executor descartável autorizado. Production segue NO-GO.

[Matriz funcional](docs/homologacao/2026-12-01/MATRIZ_FUNCIONAL_COMPLETA.csv)

## 2 de dezembro de 2026 · Otimização da emissão e aceite operacional

A candidata de 129 caminhos está ativa em http://localhost:3000 com API em http://localhost:3001/v1. O checkout de 127 caminhos e o tar correspondente estão preservados para reversão. Após a troca, o Chromium confirmou login, criação 201, persistência, reabertura e 401 para outra organização e para sessão revogada. Tree da candidata 41d44193119f371a2e1723548dba2b4a55617985. A emissão passou a preparar os dois arquivos em paralelo, mantendo a ordem das chamadas ao scanner, a transação final, o hash e a compensação de ambas as versões.

A mediana aquecida caiu de 20704 para 15474 ms. O p95 foi de 21057 para 21317 ms e segue acima da meta de 10 s. A contagem do handler passou de 74–79 para 68–72 comandos PostgreSQL. As seis chamadas Storage por emissão foram preservadas.

Os seis pares foram emitidos pela API e 6/6 foram emitidos, abertos na tela de versões, baixados e assinados no Chromium. O original permaneceu íntegro nos casos aprovados. Foram inspecionadas as seis primeiras páginas originais e as seis páginas de assinatura. A verificação de coordenadas abrangeu as oito páginas originais e as 14 assinadas. A primeira tentativa do roteiro parou na navegação até a ficha. O reteste pela busca global exercitou a mesma emissão pelo formulário real. A comparação completa pertence à tree 5c595fff1a9a7612f6c074e4ca44d75e438b38dd. A tree final altera somente dois arquivos web de navegação frente a essa prova. Um caso PF completo foi repetido na tree final depois da correção.

O build padrão Next.js com Turbopack passou no checkout extraído e instalado com npm ci, com dependências locais. Formato, lint, TypeScript, Prisma, build NestJS, 598 Vitest e Gitleaks passaram. Foram reconferidos os 73 objetos originais e as 26 migrations.

Aceite de 30/110. O Preview aguarda plano Vercel compatível, ref Supabase de homologação isolado e autorização da whitelist de 129 caminhos. O HTTP 500 inicial do cadastro OCR continua inconclusivo. Foi corrigido o descarte do identificador do processo na busca global. Production permanece NO-GO. [Manifesto](docs/homologacao/2026-12-01/MANIFESTO_RELEASE_FINAL.json)

## 2 de dezembro de 2026 · Candidata de 127 caminhos na porta 3000

A tree 01a11ba49683d295c6aee6e9883586502328f8d5 assumiu [localhost:3000](http://localhost:3000) às 17h10 BRT. A web usa npm run dev e a API NestJS compilada da mesma árvore atende em loopback na porta 3001. O checkout anterior de 118 caminhos, 345e8a608ffa19f15715f04cf4566de88bf14877, e seu tar seguem disponíveis para reversão. A troca foi precedida por prova isolada com Chromium, PostgreSQL e Auth. Na porta ativa, foram confirmados login, criação 201, reabertura após recarga, persistência no PostgreSQL e 401 para a outra organização e para a sessão revogada.

A comparação com a versão anterior obteve p95 de 1.881 ms para clientes, 1.503 ms para dashboard e 1.855 ms para a atualização de tarefa. A emissão gerou os seis pares DOCX/PDF, com reabertura, assinatura e hashes. A primeira emissão levou 43,45 s. As cinco seguintes levaram de 19,00 a 20,39 s. Para a inicialização fria observada, o timeout local do scanner passou de 12 para 30 s. O scanner rejeitou EICAR com 422 e aceitou PDF limpo com 201, com auditoria da rejeição, ausência de arquivo rejeitado e hash do arquivo limpo conferido.

O Supabase confirmou 26 migrations e metadados idênticos dos 73 objetos originais. O reconciliador em dry-run confirmou duas intenções vencidas com zero tentativas. O dispatcher está desativado localmente e inexiste agendamento hospedado para a recuperação. O Cron de notificações continua na API anterior. A causa do HTTP 500 inicial no cadastro OCR permanece aberta. O aceite avançou a 27/110 com criação e edição de contato na ficha, persistência e negativa de outro escritório. Production segue em NO-GO. [Desempenho](docs/homologacao/2026-12-01/RELATORIO_DESEMPENHO.md) · [Manifesto](docs/homologacao/2026-12-01/MANIFESTO_RELEASE_FINAL.json)

Preflight local passou em formato, ESLint, TypeScript, Prisma, build NestJS, build Next.js com webpack e 597 Vitest distribuídos entre API, web, banco e compartilhados. O build padrão com Turbopack encontrou o limite de resolução da junção externa de dependências no checkout de ensaio. O navegador segue atendido pelo Next em modo dev no checkout ativo. A rota administrativa retornou duas intenções vencidas, zero incidentes e 401 sem sessão. O ensaio controlado do adaptador retornou 503 sob orçamento reduzido e voltou a aprovar o arquivo na configuração de 30 s.

## 2 de dezembro de 2026 · Candidata final de eficiência

A proposta `01a11ba49683d295c6aee6e9883586502328f8d5`, 127 caminhos, passou em formato, lint dos arquivos alterados, Prisma, build NestJS e 434 Vitest da API. O Chromium confirmou a cadeia de revisão do RG até persistência, SHA-256 do anexo e duplicidade 409. O aceite avançou a 26/110, com 58 parciais, três bloqueadas e 23 sem aceite executado. A causa do primeiro HTTP 500 no cadastro ainda está aberta. Web e API do npm run dev em uso responderam HTTP 200. A proposta isolada permanece sem Preview. [Aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md) · [Manifesto](docs/homologacao/2026-12-01/MANIFESTO_RELEASE_FINAL.json)

## 2 de dezembro de 2026 · Aceite de agenda e documentos

A proposta de 127 caminhos foi exercitada em Chromium com a web em npm run dev e a API isolada. Compromisso e prazo foram criados, concluído e cancelado, respectivamente. O PostgreSQL confirmou a reabertura, fuso e local. A audiência criou três avisos e seu cancelamento removeu os três ainda pendentes. Outro escritório recebeu 404. WORK-009 e WORK-010 passaram, totalizando 25/110 capacidades aceitas. A agenda não apresentou overflow horizontal em 360, 768 e 1440 px.

A API isolada de 125 caminhos gerou e assinou os três modelos em PF e PJ. Foram conferidos os 18 downloads, a preservação dos originais e as versões. Os seis DOCX passaram na leitura estrutural. Os PDFs foram inspecionados em oito páginas originais e 14 assinadas. O scanner permaneceu disponível durante os seis casos, com geração entre 20,8 e 27,5 s. Nenhum Preview foi publicado. [Aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## 2 de dezembro de 2026 · Eficiência da API

Comparação local isolada entre a tree de 125 caminhos `d08e55eca33e0627e974df6ac8ac7533cb79c911` e a proposta de 127 caminhos `01a11ba49683d295c6aee6e9883586502328f8d5`. A consulta de papéis e permissões usa uma única ida ao banco. A autorização da sessão permanece consultada a cada requisição. O dashboard calcula os indicadores e a série financeira em um único snapshot SQL. O p95 de clientes passou de 2.720 para 1.632 ms. O dashboard passou de 3.675 para 1.002 ms. Atualizar uma tarefa passou de 4.316 para 2.201 ms. As 27 respostas de leitura conferiram entre os pacotes, com exclusão apenas do timestamp do dashboard. Foram revalidados 401 ao selecionar outro escritório e 401 após revogar a sessão efêmera de QA.

As 26 migrations e os 73 objetos originais foram reconferidos. Os dois vencimentos permanecem sem tentativa e nenhuma rotina hospedada foi alterada. A bancada em uso continua na tree de 118 caminhos. [Desempenho](docs/homologacao/2026-12-01/RELATORIO_DESEMPENHO.md) · [Manifesto](docs/homologacao/2026-12-01/MANIFESTO_RELEASE_FINAL.json)

## 2 de dezembro de 2026 · Estabilização e aceite

Formato, lint, geração e validação Prisma, TypeScript, 597 Vitest e verificação de pacote passaram. O build de API e web passou em extração nova, com npm ci pelo lockfile e valores públicos sintéticos da CI. O JavaScript inicial somou 253.987 bytes gzip em dez scripts, diante do limite de 260.000. O ensaio inicial do build usava dependências vinculadas a outro checkout e foi substituído pelo build limpo.

A retomada da bancada com quatro conexões no pool local aprovou a jornada de edição e comentário em tarefas. O Chromium confirmou login, gravação, recarga e reabertura. PostgreSQL confirmou quatro alterações de histórico, autoria do comentário, descrição e prioridade preservadas. O segundo escritório recebeu HTTP 404 na leitura de comentários, edição e tentativa de comentar a tarefa. WORK-003, WORK-004 e WORK-005 passaram a aceite local integral, totalizando 23/110. O agendamento de lembrete passou com destinatário, horário e estado pendente confirmados no PostgreSQL. O lembrete reapareceu após recarga. A mesma tela ficou sem overflow horizontal em 360 e 768 px. A tentativa de agendamento pelo outro escritório recebeu 404. O job não foi acionado. A criação que retornou HTTP 500 com uma conexão passou com 201 no reteste. A classe Prisma daquele HTTP 500 permaneceu sem captura.

O `npm run dev` verificado em `http://localhost:3000` atende pela tree de 118 caminhos `345e8a608ffa19f15715f04cf4566de88bf14877`. Na retomada, o limite local de 20 MB impedia o bootstrap da API. O processo local voltou a responder com o limite suportado de 4 MB, corrigido também no arquivo local ignorado, e o health do banco retornou HTTP 200. As árvores de 118 e 121 caminhos foram preservadas.

A proposta de estabilização é a tree `d08e55eca33e0627e974df6ac8ac7533cb79c911`, com 125 caminhos sobre a base. O delta de cinco arquivos classifica as falhas do scanner HTTPS com dados sanitizados e destaca intenções vencidas no painel de recuperação. Compilação isolada, 46 Vitest dirigidos, replay do patch e Gitleaks no delta e no tar passaram. A gravidade do scanner intermitente e a latência autenticada acima da meta continuam abertas.

A leitura de recuperação confirmou um DOCX órfão com hash correspondente e uma versão sem objeto. As duas leases estão vencidas, com zero tentativas, e o worker continua desabilitado. A leitura conferiu 26 migrations e os 73 objetos originais. O Cron continua ativo no endpoint assinado da API pública anterior. Preview aguarda destino Supabase isolado, confirmação de plano Vercel e autorização da nova tree. Production permanece NO-GO. [Hospedagem](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md) · [Desempenho](docs/homologacao/2026-12-01/RELATORIO_DESEMPENHO.md)

## 2 de dezembro de 2026 · Preparação da publicação privada

A candidata de 118 caminhos conferiu com o checkout em uso, o replay e os hashes existentes. PostgreSQL confirmou 26 migrations e nenhuma pendente. Os 73 objetos privados anteriores conferiram por versão e metadados. As URLs públicas antigas de API e web ainda usam o mesmo ref. O Supabase Cron `livio-notifications` chama a API pública a cada minuto. Nesta leitura, as 19 sessões recentes pertenciam às duas contas sintéticas. O plano da equipe Vercel é Hobby, e a elegibilidade para trial na equipe existente aguarda confirmação em Billing.

A correção do teste de ACL cobre a revogação exata que já estava aplicada ao banco. Foram aprovados 198 testes dirigidos das ferramentas. A emissão pela ficha reproduziu scanner indisponível e Prisma P2028. A proposta de 121 caminhos ajusta os tempos das transações de emissão e de conclusão de assinatura. Passaram 17 Vitest de documentos e assinatura, compilação da API e geração dos três modelos pela ficha em API isolada, com os seis hashes e duas parcelas do contrato verificados. A proposta é a tree `a40fd7ef28f169ffa37b159d0daa554c2d546260`. A assinatura parcelada retornou 201 na API isolada corrigida, persistiu SIGNED e o download do PDF conferiu por hash. A matriz avançou a 20/110 aceites, com 60 parciais, cinco bloqueadas e 25 sem aceite executado. O `npm run dev` continua na versão funcional de 118 caminhos. Preview aguarda o ref isolado, plano compatível e autorização da proposta. Production permanece NO-GO. [Autorização consolidada](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## 2 de dezembro de 2026 · Supabase conectado ao npm run dev

O proprietário confirmou que os dados existentes no ref `ioebcdpyrszokdyaoaqv` são fictícios. Os deployments Vercel atuais de API e web usam esse ref. Antes da aplicação houve dry-run, revisão dos nove arquivos SQL, cópia verificável do PostgreSQL e cópia por SHA-256 de 73 objetos privados. O arquivo PostgreSQL passou leitura integral pelo `pg_restore`. O manifesto de objetos preservou nome, versão, tamanho e digest. A verificação pós-migration manteve 143 contas, 140 vínculos, 16 eventos de agenda e os 73 objetos anteriores.

A aplicação das nove migrations terminou com 26 entradas no histórico e zero pendências no checkout testado. Duas correções foram feitas em cópia isolada. A migration de comprovantes passou a fornecer explicitamente o UUID de cada permissão. A migration DEF-018 revoga o EXECUTE direto de anon em três funções e mantém o guard que verifica o ACL. Os ensaios locais reproduziram a falha 23502 e o desvio de ACL e verificaram os resultados corrigidos. A API de desenvolvimento passou a usar as credenciais existentes do mesmo ref para Auth, Storage e PostgreSQL. Os dispatchers e a exclusão automática continuaram desabilitados.

Login real no Chromium passou com duas organizações sintéticas, recarga de sessão, refresh no Supabase, logout HTTP 204, sessão revogada recusada pela API e novo login. O indicador de desenvolvimento do Next.js interceptava o clique em Sair e foi removido da bancada. A gravação de clientes PF e PJ, processo, tarefa e compromisso foi confirmada em consulta vinculada à organização no PostgreSQL. Processo, tarefa e compromisso foram reabertos em navegador. A segunda organização recebeu 404 ao consultar o cliente da primeira. Cliente PF editado, fichas PF e PJ reabertas e pesquisa e filtro de situação verificados. A despesa sintética de R$ 31,29 foi confirmada no PostgreSQL e reaberta pelo navegador. O ambiente local usa o pool de sessão com até três conexões do mesmo ref. Os ensaios com o pool anterior registraram timeouts Prisma P2028.

Upload PDF limpo HTTP 201, download privado com SHA-256 correspondente, EICAR HTTP 422 sem objeto ou documento adicional, auditoria e nova versão confirmados. Um primeiro HTTP 503 bloqueou o envio antes da gravação. A interface deixou de oferecer assinatura para PDF sem cliente vinculado, em conformidade com a regra da API. O OCR validou nome, CPF, RG e nascimento na ficha reaberta, com a imagem comprovada por SHA-256. Os três modelos existentes geraram arquivos DOCX e PDF para PF e PJ. Os seis pares foram baixados e verificados por SHA-256 e os seis PDFs foram assinados, com status SIGNED no banco. Quatro casos passaram na primeira execução e dois foram revalidados separadamente.

A verificação final encontrou os 73 objetos originais com as mesmas versões e metadados, um bloqueio de antivírus auditado e zero incidentes abertos na organização sintética. O painel administrativo e health/ready retornaram 200, com bucket privado disponível. Dez requisições autenticadas sequenciais a sessão e clientes retornaram 200, com p50 de 1,562 s e p95 de 3,097 s. A matriz passou a 17/110 aceites integrais, 63 parciais, cinco bloqueadas e 25 sem aceite executado. O Chromium ficou aberto no dashboard, com renovação automática da sessão após recarga e reabertura da ficha PF editada verificadas. Format check, lint, TypeScript, validação Prisma, 595 Vitest e builds passaram no checkout isolado.

O pacote incremental em relação à tree congelada `186a58a6806f31016126f54a28fb5f544f1c490f` reconstrói a tree `345e8a608ffa19f15715f04cf4566de88bf14877` (118 caminhos sobre a base). SHA-256 do patch incremental `c532e61b9be562cffd8f3e61e849d28f5a36c9f0231d28e3c0e0c98e2a50e31e`. O Preview segue pendente. O ambiente Vercel rejeita esse ref de produção no escopo de staging e a autorização de pacote cobre a candidata anterior. Production permanece NO-GO.

## 2 de dezembro de 2026 · Testes pelo npm run dev

A web e a API foram iniciadas com `npm run dev` em checkout isolado, com PostgreSQL 17.12 descartável em loopback. A web respondeu HTTP 200, a API passou `health/live` e `health/ready`, e `auth/me` sem sessão retornou 401. No Chromium a 360 px, o envio de login encontrou o Auth local indisponível e exibia mensagem de credenciais inválidas. A correção usa a classificação de falha transitória do cliente Supabase. A repetição serial no mesmo servidor mostrou a mensagem de indisponibilidade e ausência de overflow. Uma resposta 400 de credenciais inválidas simulada em execução separada preservou a mensagem anterior. O patch incremental é `14e341a03ed3fc5562f6326f70ff42f06b19bf7e` sobre `293acc8805048135294240ec7af207333c8325c9`. Auth e Storage reais ainda estão ausentes da bancada, e as jornadas autenticadas de persistência aguardam um ambiente Supabase sintético autorizado. Nenhum recurso hospedado foi alterado.

## 2 de dezembro de 2026 · Acesso de leitura e scanner verificado

O ref Supabase `ioebcdpyrszokdyaoaqv` respondeu em transação somente leitura. O catálogo mostrou 17 migrations aplicadas e nove pendentes. Os 52 clientes e 73 objetos Storage ainda precisam de comprovação de origem sintética e os consumidores precisam de confirmação. O scanner hospedado retornou limpo e detectou EICAR. O callback revisado em checkout isolado usa a origem exata do Preview e preserva a autenticação Supabase. A proposta de tree `293acc8805048135294240ec7af207333c8325c9` passou quatro testes dirigidos, lint e build local. A candidata congelada permanece preservada. Zero deploys, migrations ou custos e aceite em 15/110. [Hospedagem](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## Reutilização dos projetos atuais no Preview

A autorização identifica os projetos Vercel de API e web existentes e permite uso exclusivo em Preview com isolamento comprovado. A leitura das variáveis confirmou que o Preview atual de ambos aponta para o Supabase produtivo, e o da web também aponta para a API produtiva. As duas organizações Free Supabase visíveis têm o mesmo titular único, com dois projetos ativos e nenhum ref de homologação Lívio. A credencial de automação encontrada tem escopo do projeto. A tree de 113 caminhos foi reconferida, com Gitleaks sem achados. Zero deploys, migrations, cobranças ou mudanças hospedadas. Aceite de 15/110 e Production NO-GO. [Hospedagem](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## 1 de dezembro de 2026 · Conferência para publicação direta

A autorização condicional cobre o Preview direto da tree `186a58a6806f31016126f54a28fb5f544f1c490f` e migrations necessárias no ref dedicado. O pré-flight reconferiu os 113 caminhos, 567 blobs, hashes, replay, inclusão das fontes e Gitleaks. A sessão Vercel Hobby mostrou apenas projetos Lívio com produção no escopo visível. A sessão Supabase listou um projeto de outro sistema. Faltam os IDs e o ref aprovados com acesso. Zero deployments, migrations ou cobranças. Aceite em 15/110 e produção NO-GO. [Hospedagem](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## 1 de dezembro de 2026 · Homologação privada Vercel e Supabase

O proprietário restringiu a hospedagem a Vercel e Supabase. GitHub é código e CI descartável. A candidata de 96 caminhos, tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5`, e a adaptação independente de restore foram preservadas. A proposta isolada de Preview contém 113 caminhos, tree `186a58a6806f31016126f54a28fb5f544f1c490f`. O patch reproduz a tree a partir de `6eedd0f291c7509e225e5305b1ad112c7c3f1cf8`. As novas fronteiras limitam a recuperação, validam o destino de Preview, registram a saúde operacional e permitem iniciar staging remoto com bloqueio efetivo das operações que exigem scanner. A infraestrutura externa permaneceu sem alterações e o custo novo foi US$ 0. Passaram 592 Vitest, nove testes de release, formatação, lint, TypeScript, Prisma, builds locais e as duas larguras do teste de interface com API simulada. O tar reconciliou 567 blobs e o Gitleaks 8.30.1 não encontrou credenciais.

Leitura autenticada na Vercel confirmou Hobby, Fluid e o projeto existente. A decisão de publicação exige destinos de Preview identificados, autorização do pacote e verificação das automações Supabase antes de eventual push. Plano Supabase de teste, Linux na Vercel, cold start e p95 autenticado estão pendentes. O scanner histórico usa imagem OCI e o ensaio sem daemon ainda precisa de medição. Notificações agendadas continuam dependentes de qualificação dos lotes e do disparo privado. A homologação continua em 15/110 e os três pareceres de entrega permanecem NO-GO. [Hospedagem](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## Registro anterior da bancada independente

O proprietário autorizou a bancada DigitalOcean por até 72 horas e US$ 15 antes de tributos.
A busca de conexão e o preflight autenticado ainda não encontraram acesso à conta. A referência
pública para 8 vCPUs compartilhadas, 16 GiB e 320 GiB é US$ 10,29 em 72 horas. O preço efetivo
segue pendente. Custo realizado US$ 0, sem VM e sem transferência. Aprovados cinco testes locais
dos controles de preço, exportação e encerramento. O monitor de prazo ainda precisa ser armado
quando a conta e o destino estiverem disponíveis.

O tar congelado da tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5` conferiu com os 567 blobs.
A adaptação isolada do restore usa primeiro start em destino novo e carga transacional sem reset
ou esvaziamento de tabelas. Passaram 68 verificações dirigidas e duas provas SQL em PostgreSQL 17.12
de loopback. O dump completo, REC-X18, os quatro lotes e gates integrados continuam pendentes.
Os 15/110 aceites e a whitelist de 96 caminhos foram preservados. Staging, produção e publicação
conservam as respectivas condições. [Aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## Estado de execução final — 19h19

A autorização específica do proprietário já cobre um commit e um push da tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5`, com 96 caminhos e patch `be1205896e93331ab2cad1aa1377953259796f099172e53aa788bb40971eb7a1`, sujeita à comprovação das automações hospedadas. HEAD e remoto continuam na base; tree, whitelist e 96 blobs conferem. Não houve publicação. O Supabase do Lívio continua retornando 403 para projeto e branches. Não há destino Ubuntu autorizado identificado; os dispositivos remotos estão offline e o inventário Dokploy falhou. A WSL não foi reiniciada.

A contagem atual derivada da matriz existente é 15 aceitas, 62 parciais, oito bloqueadas e 25 sem execução. As seções seguintes preservam cronologia, contagens e autorizações anteriores. A homologação integrada desta tree, as jornadas documentais completas e o restore permanecem pendentes; as três decisões continuam NO-GO. Nenhum código da candidata foi modificado.

Atualizado em 01/12/2026 (São Paulo). Evidências brutas permanecem em diretório privado.

## Preparação da bancada Ubuntu

Congelados os 96 caminhos da tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5`. O tar foi
verificado arquivo a arquivo contra 567 blobs e teve zero achados no Gitleaks 8.30.1. O patch
reaplicou à base em índice privado. Nenhum pacote foi transferido. Os 15/110 aceites, os cortes de
OCR de 23/23 e 35/36 e os gates locais da mesma tree ficam reaproveitados nos limites registrados.

O Windows medido tem 3,70 GiB de RAM e cerca de 16 GiB livres. A WSL permaneceu parada nesta
etapa. Não foi identificada uma bancada independente autorizada. O procedimento único de
inicialização conserva o stack e é destinado a Ubuntu 24.04 com Docker, no perfil preferencial de
4 vCPUs, 16 GB de RAM e 80 GB SSD. Os contratos oficiais de Recovery usam reset na preparação e
`TRUNCATE` no destino. Uma VM nova viabiliza os ensaios independentes e a medição de capacidade,
enquanto o restore integral depende de uma execução sobre destino novo compatível com as regras.

O pedido ao proprietário reúne acesso à bancada, staging antecipado com até US$ 65 no primeiro
mês e autorização condicional de publicação. A opção de bancada paga tem teto proposto de US$ 15,
limitado a 72 horas. Staging pode abrir para testes privados após qualificação operacional do
destino. Aceite comercial depende dos lotes integrados e das provas de recuperação. A automação
Supabase permanece inconclusiva pelo 403 anterior. [Inicialização](docs/homologacao/2026-12-01/RELATORIO_BACKUP_RESTORE.md#inicialização-da-bancada-ubuntu-da-candidata-congelada)
· [Pedido único](docs/homologacao/2026-12-01/RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## Reconciliação central

Os seis caminhos divergentes foram revisados e a versão selecionada é
`06eab3e83167fcc00088254b42f3a3d201ebc1d5`, com 96 caminhos e patch
`be1205896e93331ab2cad1aa1377953259796f099172e53aa788bb40971eb7a1`.
O checkout exclusivo pertence à sessão de consolidação. A mensagem de coordenação à outra
tarefa foi recusada por escritor ativo, e o código isolado evita contaminação por novas edições.
Os 567 arquivos do pacote de fontes foram comparados com a tree. Os gates vinculados registram
590 Vitest, 219 ferramentas e 45 cenários locais. Passaram 50 regressões dirigidas neste checkout.
O inventário mantém 15 aceites com proveniência e os gates integrados continuam pendentes.

Na cópia isolada, o build da API concluiu com heap de 1.152 MiB após preparar Prisma.
O benchmark da versão selecionada confirmou 23/23 campos no lote ampliado e 35/36 no
independente, com zero trocas ou invenções. Os quatro comprovantes coincidiram com o gabarito
e os três geradores emitiram 12 arquivos PF/PJ com integridade e conteúdo conferidos.
A retomada da bancada não chegou ao readiness do scanner no tempo observado. A execução
completa do OCR até gravação, geração até assinatura e recuperação coordenada está pendente.

## Divergência concorrente observada às 18h22

O patch em disco mudou às 18h16 para SHA-256 `be1205896e93331ab2cad1aa1377953259796f099172e53aa788bb40971eb7a1`.
Sua aplicação produz a tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5`, com seis caminhos diferentes
da candidata autorizada. A versão congelada foi preservada e o trabalho concorrente permaneceu
intacto. Publicação bloqueada por divergência e confirmação Supabase pendente. Os 15 aceites
documentados pertencem à tree congelada identificada na matriz. A stack própria foi encerrada
com portas verificadas e volumes descartáveis preservados.

## Operação acelerada de 01/12/2026

A candidata local tem base `6eedd0f291c7509e225e5305b1ad112c7c3f1cf8`, tree
`06eab3e83167fcc00088254b42f3a3d201ebc1d5` e 96 caminhos. O replay em índice privado
produziu a mesma tree. A autorização condicional segue vinculada à tree anterior `016dc086`.
A whitelist da candidata atual inclui `apps/api/src/auth/supabase-admin.service.ts`.

A matriz consolidada contém 15/110 aceites integrais, 62 parciais, oito bloqueados e 25 sem execução
de aceite. A prova de upload privado e os cinco aceites dirigidos da tree anterior permanecem
aplicáveis após comparação das fontes exercitadas. O RG inclinado
passou de 3/5 a 5/5 e os lotes mediram 23/23 e 35/36. A emissão local dos três modelos em PF e PJ
produziu 12 arquivos inspecionados. A recuperação administrativa restringe a emissão de link à
identidade ativa de um único escritório e confere o ID canônico no Auth. Passaram 67 testes
dirigidos de Auth e administração e 145 provas locais de ferramentas de segurança e recuperação.

Na tree de 96 caminhos passaram formato, lint, TypeScript, Prisma, verificação de publicação,
builds, 590 Vitest, 219 testes Node, 45 cenários Chromium com API simulada e o OCR do runtime
compilado da API. O bundle inicial mediu 253.515 bytes gzip.

As jornadas financeiras do repositório agora usam formulários delimitados e cliente independente
por viewport. O ensaio integrado da candidata, incluindo os três escritórios, o financeiro,
Storage, OCR até persistência e emissão até assinatura, permanece pendente. A execução WSL
recuperou temporariamente scanner, banco, Auth, Storage e Mailpit. Com 2.640 MiB de RAM, voltou
a apresentar perda de prontidão e `0x8007274c`. Recovery 58/58 e REC-X18 foram confirmados como
evidência histórica do PR #4. O restore operacional desta tree depende de ambiente isolado e
de execução compatível com as restrições do repositório.

O PR #4 permanece rascunho na base. As regras de deploy automático na Vercel foram conferidas.
O Supabase retornou 403 para metadados do projeto e das branches. Publicação e staging aguardam
as autorizações e a confirmação documentadas. [Aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## Desbloqueio local do scanner em 01/12/2026

O ClamAV 1.5.4 iniciou na WSL do Lívio em 113,3 segundos usando as três bases da imagem. Em API
real, EICAR retornou 422 com auditoria e Storage inalterado. PDF limpo retornou 201 e download
200 com hash igual. Combinando a prova anterior de 503 da mesma tree, o inventário formalizou
o aceite local de `DOC-002`. Cinco provas dirigidas adicionais fecharam cadastro PF, arquivamento,
timeline, atribuição de tarefa e cobrança parcelada, chegando a 15/110 capacidades aceitas.
A matriz registra 61 parciais, oito bloqueadas e 26 sem execução de aceite. A suíte oficial de identidade continua
restrita ao runner GitHub Linux. A confirmação Supabase permanece pendente com leitura 403,
e a candidata de 95 caminhos segue congelada.

## Aceite da candidata congelada em 01/12/2026

O preflight reconfirmou a tree `016dc0869c06ca0ce314636ac16e71398c858986`, os 95 caminhos e hashes,
sem repetir os gates que já tinham prova. O inventário e a matriz registram 9/110 capacidades
aceitas na stack descartável, 67 parciais, oito bloqueadas e 26 sem execução integral. ClamAV
ficou em inicialização com CPU ativa, banco de assinaturas de novembro e nenhum OOM no container.
Com os demais serviços, o Node teve falha de alocação nativa. Após parar o daemon, a API iniciou
e retornou 503 ao PDF sintético, com zero documentos lógicos e contagem física de Storage igual.

No conjunto integrado de dez casos, oito passaram e dois pararam em seletores financeiros.
Despesas e recebíveis passaram nas provas complementares, preservando as asserções de estados
e valores. Recebíveis usou cliente novo e o pool de quatro conexões da CI após registrar P2028
com o pool padrão. Os três aceites novos desta rodada são busca, cadastro PJ e logout.

A autorização de publicação continua condicionada à configuração GitHub do Supabase do Lívio.
A confirmação anterior encontrada se refere a Preview Vercel. O acesso de leitura ao projeto
Supabase retornou 403. O PR #4 permanece rascunho na branch autorizada. O aceite em staging e o
restore coordenado continuam pendentes. [Aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## Operação de entrega de 01/12/2026

A proposta corrigida mantém a base `6eedd0f291c7509e225e5305b1ad112c7c3f1cf8` e os 95 caminhos.
A tree é `016dc0869c06ca0ce314636ac16e71398c858986`. Apenas o parser de identificação e seu teste
mudaram em relação à proposta congelada. O comprovante de inscrição no CPF e o rótulo de identidade
da CNH passaram a ser interpretados. O novo lote foi de 18/23 para 21/23 campos legíveis exatos,
com zero invenções e dois campos pendentes no RG inclinado. O risco restante é a recuperação de
campos do OCR, que continuam sujeitos à revisão.

Recorrência e isolamento dos três escritórios passaram novamente no Chromium na build congelada.
A revogação e a emissão pararam no scanner indisponível. A stack descartável foi encerrada com
portas verificadas. O simulado histórico DEF-007 conserva 58/58 e prova de REC-X18, sem mudança
nos arquivos do núcleo de Recovery. A aceitação da candidata exige os resultados próprios
do runner Linux. Os três projetos Vercel foram identificados. A leitura de metadados Supabase
retornou 403. A publicação depende de nova autorização para os blobs corrigidos e da confirmação
do proprietário sobre as automações Supabase. Staging depende de projetos separados e restore
autorizado. [Aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## Fechamento funcional de 01/12/2026

A candidata continua baseada em `6eedd0f291c7509e225e5305b1ad112c7c3f1cf8`, em
`fix/runtime-security-20261122`. O inventário preservou 127 entradas e identificou 110 funções
obrigatórias únicas. O patch cumulativo, a tree, a whitelist, os hashes e o resultado por critério
constam no manifesto da fase. A execução anterior foi arquivada separadamente com seus hashes.

A API avançou o cutoff de sessões por vínculo ao suspender ou reativar usuários. Auth real,
PostgREST, Storage e Chromium confirmaram que uma sessão antiga, mesmo após renovação, permanece
bloqueada no vínculo reativado. Os vínculos de outra organização permanecem sujeitos à própria
autorização. Um novo login recupera acesso legítimo. URLs assinadas têm prazo próprio de até 300
segundos. O seletor de escritório lista vínculos elegíveis e recarrega o contexto da aba ao trocar.

A série da agenda ganhou criação, repetição diária, semanal e mensal, pausa, retomada e modificações
por ocorrência ou a partir de uma data. O ensaio real verificou persistência, notificações pendentes,
isolamento e reabertura. O dispatcher assinado real entregou um aviso e deduplicou chamadas
concorrentes. A conversão comercial conserva cliente, processo e histórico. A reativação de cliente
permanece no mesmo cadastro, preserva vínculos e exige nova sessão no portal.

O holdout de OCR mediu 35 de 36 campos legíveis corretos, 100% de precisão e zero trocas ou
invenções. O pipeline usa segmentação seletiva e validação, com scanner antes da leitura e confirmação
humana. Os três modelos geraram 12 arquivos em PF e PJ, com inspeção e hashes. Emissão concorrente do
primeiro rascunho tem revalidação transacional e compensação dos arquivos no conflito. A API real
aprovou emissão, reemissão e leitura dos 24 arquivos com Storage, hashes e isolamento.

A stack local descartável aplicou as três migrations e confirmou três organizações, com 77 clientes
em Cedro. O Chromium aprovou 19 cenários integrados distintos, incluindo as três organizações e as
negativas cruzadas. O Financeiro aprovou 312 casos com 216 negativas de escrita no pool de quatro
conexões. Também passaram 578 testes Vitest, 219 testes unitários de ferramentas e 45 cenários
Chromium com API simulada. O ensaio dirigido de latência teve 240 respostas 200 em duas rotas.

A operação segue em NO-GO até completar a homologação integrada por capacidade, repetir DEF-018 e
DEF-007, demonstrar restore coordenado na candidata e obter aceite da infraestrutura de staging. O
ensaio de 58 contratos de Recovery pertence ao PR #4. [Aceite e evidências](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## Homologação local de 01/12/2026

A branch padrão remota é `main` em `919a5ac`. O PR #3 permanece rascunho em `33e760c` e foi incorporado ao histórico da candidata do PR #4. O checkout principal estava limpo no início e usa `fix/runtime-security-20261122` em `6eedd0f`. O worktree de referência foi arquivado e o outro worktree registrado permaneceu preservado.

A Etapa 6.10 aprovou Quality e chegou a 57/58 no Recovery. O artefato posterior 45092197219 comprovou REC-X18 e 58/58 sobre o merge sintético `ec4d77a`, com a mesma tree Git de `7da4a69`. O restore completo do ensaio recuperou SQL, Auth e 68 objetos, validou catálogo e hashes, retomou operações em processos independentes e comprovou cleanup do destino. [Recuperação](docs/homologacao/2026-12-01/RELATORIO_BACKUP_RESTORE.md)

A candidata local inclui preservação de campos em PATCH, troca atômica de pipeline, ações na ficha de processos, comentários de tarefa, agenda, relatórios multimoeda, papel personalizado na interface, revisão de OCR, scanner pré-OCR, emissão atômica DOCX/PDF e download de versões. O cabeçalho dos geradores passou a usar a marca neutra Lívio e as configurações do escritório emissor.

A prova local PostgreSQL 17.12 aprovou 15 testes do adaptador e dos serviços. Dez consultas de relatórios foram verificadas com BRL, USD e um tenant externo EUR. O corpus de identidade mediu 37/47 campos no OCR atual, com zero trocas e zero campos inventados nas 14 imagens. O pré-processamento experimental reduziu o desempenho. Os comprovantes passaram em 4/4 casos e 12 arquivos gerados foram inspecionados, incluindo abertura de seis DOCX no Word.

O Chromium cobriu 43 casos com API simulada. Os dois casos administrativos passaram após corrigir o seletor pelo papel acessível. O smoke local de HTML teve 100/100 respostas 200, p50 de 27,44 ms, p95 de 45,38 ms e p99 de 63,28 ms. A versão física de `cross-spawn` foi verificada em 7.1.2 após a atualização isolada do lockfile. A auditoria completa retornou zero alertas conhecidos.

No lockfile atualizado passaram formato, lint, TypeScript, 511 Vitest, 219 testes Node, Prisma, builds, release check, bundle e a repetição da prova PostgreSQL descartável. A comparação de 138 arquivos JS/CSS compilados preservou todos os hashes. A proposta de 45 arquivos reaplica sobre `6eedd0f` na tree `1494651726fab501a69132d2da537ad6bbdc2574`.

O aceite permanece NO_GO. A candidata não passou por uma stack completa nesta rodada. O host tem PostgreSQL portátil e Chromium, mas a stack Supabase local ainda depende de um runtime Docker compatível e dos procedimentos autorizados para o destino descartável. Recorrência, revogação de sessão após reativação, três organizações integradas, SMTP e scheduler, RTO/RPO e staging ainda bloqueiam a entrega. A execução não publicou código nem alterou infra. [Relatório de aceite](docs/homologacao/2026-12-01/RELATORIO_ACEITE_LIVIO_1_0.md)

## Publicação de 22/11/2026 na Vercel

O proprietário autorizou organização, testes e publicação. A infraestrutura confirmada é somente Vercel e Supabase. O bloqueio ClamAV foi resolvido sem outro provedor, upgrade de plano, bypass de segurança ou migration no banco compartilhado.

API, web e scanner chegaram a READY, foram verificados isoladamente e promovidos. A API Vercel confirmou que os três aliases apontam para os deployments esperados:

| Serviço        | Endereço público                          | Deployment                       |
| -------------- | ----------------------------------------- | -------------------------------- |
| API NestJS     | https://controle-livio.vercel.app         | dpl_86K8FWST1RfT1PYeKWderX6JwTbH |
| Web Next.js    | https://controle-livio-web.vercel.app     | dpl_3HyoJ3c1nLV5dnmPYpaEmUgpDZ3o |
| Scanner ClamAV | https://controle-livio-scanner.vercel.app | dpl_2xXJ61LHo3NrJa6yh4Wxrr97erhM |

Após promoção: API live/ready 200, clients sem login 401; web, reset-password e sw.js 200; preflight API 204 com origem pública da web correta. Chrome real em 360/1280 px: formulário carregado, foco por teclado, zero overflow e zero erros JavaScript. Esses probes não executam operações de negócio com dados reais.

As fontes publicadas de API/web são as de dcdcbdf; o scanner é fc4bbac. Comparação Git confirmou igualdade das respectivas fontes executáveis com 7da4a69, que alterou somente a ferramenta CI depois de fc4bbac. Branch ativa fix/runtime-security-20261122; PR #4 permanece aberto; main não foi alterada nesta etapa.

## Scanner no plano atual

Criado o projeto controle-livio-scanner na mesma conta Vercel Hobby, usando Container Runtime beta. Dockerfile.vercel combina imagens oficiais fixadas de Node 24 e ClamAV 1.5.4. O gateway exige Bearer próprio; TLS é terminado pela Vercel e clamd escuta apenas no loopback do container. A proteção de login Vercel foi removida somente desse novo projeto para permitir chamadas autenticadas da API; as proteções dos projetos existentes foram preservadas.

Configuradas no secret manager API Production as chaves CLAMAV_GATEWAY_URL, CLAMAV_GATEWAY_TOKEN e CLAMAV_TIMEOUT_MS. Nenhum valor ou segredo é registrado aqui. O build mantém release:environment obrigatório.

A raiz pode ser somente leitura; assinaturas são copiadas para scratch. Cabeçalhos CVD inválidos, excessivamente futuros ou mais antigos que 48 horas são recusados. FreshClam verifica atualizações sob demanda com intervalo de seis horas; o engine anterior é parado antes do load-test da base e reiniciado em seguida. Um sinal operacional local permite verificar o mesmo ciclo na CI, sem expor endpoint de manutenção. Rede/TLS/timeout/base inválida/veredito inválido continuam bloqueando arquivos. Não há serviço externo recebendo documentos.

HTTPS hospedado aceitou limpo, identificou EICAR, negou token incorreto (401), método incorreto (404) e tamanho excedido (413). O cliente compilado da API aceitou limpo e lançou 422 para EICAR. A versão ajustada respondeu em aproximadamente 0,4–0,7 s nas chamadas verificadas; inicialização fria isolada levou aproximadamente 12 s. Essas medições não garantem latência universal.

Scanner deployment package [45092197283](https://github.com/steveejobs/controle-livio/actions/runs/45092197283): PASS. Compose HTTPS original aprovado e container Vercel aprovado com 2 GiB, uma CPU, sem swap adicional, raiz somente leitura e scratch limitado a 512 MiB. Testou EICAR real, autenticação, tamanho e ciclo FreshClam/reinicialização, sem alterar as bases do fornecedor. Pico medido: 1.220.866.048 bytes; recursos próprios CI parados ao concluir. Quatro regressões de cabeçalho passaram.

O Compose anterior é uma opção separada de host Docker; não é a implantação usada. O projeto scanner não tem deploy automático Git conectado: alterações nele exigem deploy específico. Supabase permanece responsável por Database, Auth e Storage.

## Arquitetura e regras

Monorepo TypeScript estrito: apps/web (Next.js/SSR/tema), apps/api (NestJS/autorização/auditoria), packages/shared (contratos/regras), packages/db (Prisma 7.10.1/adapter-pg), packages/ui e tools por domínio. Node validado 24.22.3, requisito >=24.15 <25. Dinheiro usa Decimal/string. Toda operação de negócio exige organização autenticada e permissão. Não executar migrations, reset ou testes de escrita genéricos no banco compartilhado sob autorização de deploy.

Preservadas correções anteriores de precisão Decimal, SQLSTATE/unique, retry serializável limitado, descarte de conexão após rollback e confiança TLS Supabase. A guarda release:check impede que .vercelignore exclua módulos versionados, incluindo relatórios. Nenhuma regra financeira ou asserção de isolamento foi relaxada para aprovar testes.

## Validação

Gates locais completos PASS: formato, lint, release check, TypeScript, 491 Vitest, Prisma, builds API/web e 219 testes Node. Formato/lint foram repetidos após o último ajuste da ferramenta de ensaio.

Versão validada 7da4a69c137718ed5a8c9a1078f406ad37e24f79: Quality [45092197197](https://github.com/steveejobs/controle-livio/actions/runs/45092197197) 4/4 PASS, recuperação [45092197219](https://github.com/steveejobs/controle-livio/actions/runs/45092197219) PASS e scanner [45092197283](https://github.com/steveejobs/controle-livio/actions/runs/45092197283) PASS. Os seis jobs passaram na mesma versão. A execução anterior fc4bbac também aprovou Quality 4/4 e recuperação; as duas falhas anteriores no ensaio auxiliar scanner foram corrigidas sem relaxar suas verificações. Todos esses jobs usam ambientes próprios e dados sintéticos.

A homologação funcional anterior comprovou 42 testes de interface simulada, 17 jornadas reais, financeiro 312, identidade/operação 43, escopo de cliente 10 e recuperação 58. Storage teve 64 requisições aprovadas e oito células não executadas. Contagens se sobrepõem e não são percentual de cobertura. Ver docs/HOMOLOGACAO_2026_11_22.md para evidências e limites.

## Organização e evidências

Principal: controle-livio, origin steveejobs/controle-livio. Duas worktrees antigas foram arquivadas fora de Documents/GitHub. Históricos, prints e resultados gerados foram retirados da árvore ativa; fontes, fixtures, assets necessários e migrations foram preservados. Arquivo privado: %LOCALAPPDATA%/LivioBackups/release-cleanup-20261122T211617. Novas evidências e referência de rollback ficam em pasta temporária privada fora do repositório; nenhum segredo foi publicado em artefatos.

## Limites remanescentes

Os probes hospedados não substituem jornada autenticada completa com dados reais nem ensaio de carga contínua. SMTP externo, push físico, câmera, Safari/iOS e recorrência automática da agenda não foram homologados. O ensaio de recuperação sintético não restaura backup histórico protegido, segredos ou configuração hospedada. Container Runtime ainda é beta e o consumo deve ser monitorado conforme as bases crescem. Não prometer ausência universal de defeitos.

Ver [documentação](docs/README.md), [homologação](docs/HOMOLOGACAO_2026_11_22.md) e [publicação](docs/DEPLOYMENT.md).
