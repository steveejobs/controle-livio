# Banco, arquivos e continuidade

## 3 de dezembro de 2026 · Revalidação da release 1.0

A contagem no Supabase confirmou 26 migrations e os 73 objetos originais por metadados. As 73 cópias privadas locais também foram verificadas por SHA-256, totalizando 738.972 bytes. pg_restore --list leu 1.138 entradas do dump preservado. Restore operacional, RPO e RTO seguem sem medição.

O job de notificações continua no consumidor legado. Última conclusão observada em 2026-12-03T16:54:00.197Z. O reconciliador permanece sem agendamento. As duas intenções antigas continuam com leases vencidos e zero tentativas. DOCUMENT tem objeto e hash observado compatível. VERSION segue sem objeto observado na leitura. Para homologação, executar o diagnóstico no ref isolado com exclusão física desabilitada e medir deduplicação, falha e retomada antes de pedir autorização para o corte do Cron.

## 2 de dezembro de 2026 · Inspeção das duas intenções após otimização

O dry-run da candidata 41d44193119f371a2e1723548dba2b4a55617985 manteve os estados OBJECT_CREATED e UPLOADING, lease expirado e zero tentativas. O objeto DOCX coincidiu com os hashes esperado e observado. A outra observação foi ABSENT naquela consulta. O corpo do reconciliador, as transições persistidas e os gatilhos foram preservados. A mudança reúne as checagens de criação da intenção em um único INSERT no caminho comum. A prova de recuperação operacional e restore da tree ainda requer destino autorizado descartável.

## 2 de dezembro de 2026 · Reconciliador em dry-run na tree de 127 caminhos

Consulta em transação somente leitura e inspeção real de Storage pelo reconciliador existente em dry-run, limitada às duas intenções conhecidas do escritório sintético. As duas permanecem vencidas, com lease expirado, geração zero, zero tentativas e zero incidentes. DOCUMENT estava em OBJECT_CREATED, com metadado presente, SHA-256 esperado e observado conferindo e zero referências de versão. VERSION estava em UPLOADING, com zero referências, sem metadado e observação ABSENT naquele momento. O resultado de ausência precisa ser revalidado antes de qualquer operação posterior.

O despacho normal respondeu DISABLED na configuração local. A inspeção do Cron hospedado encontrou somente o job de notificações do Lívio entre os dois fluxos. A falta de agendamento de recuperação e o dispatcher desativado explicam as zero tentativas. O ensaio preservou as intenções e os objetos. Os 73 objetos originais conferiram por ID, bucket, chave, versão, tamanho e ETag. O PostgreSQL confirmou as 26 migrations existentes. Prova de restore descartável e REC-X18 da tree de 127 caminhos seguem pendentes. [Operações](OPERACOES.md)

## 2 de dezembro de 2026 · Reconfirmação das intenções

Leitura somente no PostgreSQL reconfirmou dois leases expirados com ausência de tentativas, verificações, vínculo de versão e incidentes abertos. O DOCX em `OBJECT_CREATED` mantém o hash esperado igual ao observado e o objeto possui metadados. A operação `UPLOADING` tem só hash esperado e ainda não tem metadados de objeto. A verificação no catálogo encontrou apenas o job de notificações, sem rotina de recuperação agendada. O painel da bancada mantém o dispatch e a exclusão desabilitados. Com a rotina desligada, nenhuma das duas tentativas foi iniciada.

A retomada pelo reconciliador existente requer autorização de dispatch no destino de homologação. Deve obter lease novo, verificar novamente objetos, referências, hash e retenção, e registrar o resultado. O DOCX exige autorização própria antes de eventual remoção. A ausência de metadados da operação `UPLOADING` autoriza apenas nova observação, seguida das barreiras de ausência do reconciliador. Os 73 objetos da cópia original conferiram por ID, bucket, chave, versão, tamanho e ETag. O restore completo permanece pendente.

## 2 de dezembro de 2026 · Intenções vencidas do escritório sintético

O diagnóstico usou leitura do PostgreSQL, download privado com hash e consulta autenticada ao painel. As duas intenções têm lease vencida desde 15:33 UTC, zero tentativas, geração zero e nenhuma referência, documento vinculado ou retenção jurídica observada.

| Finalidade | Estado e evidência                                                                                                        | Decisão possível pelo reconciliador                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| DOCUMENT   | `OBJECT_CREATED`; DOCX presente no bucket privado. O SHA-256 do download coincide com o esperado e observado              | Reavaliar elegibilidade de remoção após nova aquisição de lease e confirmação das referências |
| VERSION    | `UPLOADING`; o Storage respondeu objeto inexistente. Os metadados estão ausentes e apenas o hash esperado está registrado | Reavaliar ausência após o novo lease e as barreiras de integridade                            |

O painel retornou dois vencimentos, zero incidentes e worker e exclusão desabilitados. As duas sequências pararam durante uma emissão interrompida, e a avaliação automática ainda não ocorreu. A proposta exibe um aviso de vencimento independente do total de incidentes. Nenhum objeto ou intenção foi alterado. A leitura conferiu 26 migrations e 73 objetos originais. REC-X18 e a restauração ponta a ponta exigem a execução integrada descartável com destino vazio, preservando a adaptação separada.

## Adaptação isolada do restore para destino novo

A adaptação está fora da tree congelada. Ela reutiliza o primeiro `supabase start` para inicializar o destino com schema e seed somente de metadados, sem `db reset` no destino. O ensaio recusa dados de negócio preexistentes. As relações inicializadas pelo provedor entram em tabelas temporárias e são conciliadas por chave na mesma transação. Chave inesperada interrompe a transação. Continuam exigidos os mesmos comparativos de catálogo, dados, sequências, constraints, arquivos, autorização e retomada.

Passaram 68 verificações dirigidas, incluindo os cinco testes do bootstrap e do plano SQL. Em um PostgreSQL 17.12 novo, restrito a loopback, foram confirmados a conciliação de uma chave de inicialização e o rollback integral diante de chave inesperada. A prova SQL local representa os dados do `COPY` por inserções sintéticas. O replay do dump com `psql`, a segunda stack Supabase, o backup físico, a retomada e os 58 contratos ainda precisam de execução integrada. Os guards de executor permanecem ativos. A adaptação não foi incorporada ao pacote de 96 caminhos. [PostgreSQL 17](https://www.postgresql.org/docs/17/app-pgrestore.html)

## Inicialização da bancada Ubuntu da candidata congelada

Usar Ubuntu 24.04 `linux/amd64` descartável, Docker local, 4 vCPUs, 16 GB de RAM e SSD de pelo menos 80 GB como ponto de partida. Antes de iniciar, confirmar SSH, fingerprint, disco livre, daemon Docker, memória e ausência dos serviços do Lívio na VM. A rede deve bloquear conexões externas a PostgreSQL, Supabase, Mailpit, navegador, scanner, API e web. Conduzir os testes na VM e usar túnel SSH para acesso humano à web. Reservar projetos, volumes e portas distintos para origem e destino de REC-X18.

Conferir o SHA-256 do tar após a transferência autorizada e extrair apenas em diretório novo de execução. A cópia de origem fica congelada; instalação, builds, resultados e eventuais correções ficam separados. Um coordenador registra o SHA da prova, o lote e o destino. Antes de qualquer bootstrap, confirmar que o projeto `livio-legal-crm` usa volumes inéditos de desenvolvimento e dados sintéticos. Validar que o diretório de execução não contém `.env` ou vínculo Supabase, e que a sessão está livre de credenciais de projetos hospedados.

1. Instalar Node `24.22.3` e executar `npm ci` na cópia de execução. O lockfile fixa Supabase CLI `2.112.0` e Playwright `1.64.1`. Preparar qpdf `12.4.2` com o ZIP oficial e SHA-256 `db367d897829f22c4198ce1094143c9d467bd6ee7dfabc44ba6f02056b24f8b1` do prebuilt da CI. Conferir `qpdf --version`, bibliotecas resolvidas e `qpdf --check` em um PDF sintético. O build da web copia os assets Tesseract. O build da API inclui Tesseract, leitores PDF e geradores DOCX/PDF. `node tools/qa/verify-receipt-runtime-ci.mjs` verifica o OCR compilado sem banco, quando for preciso qualificar o novo host. [Prebuilt da CI](../../../tools/qa/prebuilt-ci-dependencies.mjs)
2. Iniciar ClamAV com a imagem da Quality, porta `127.0.0.1:13310`, antes de subir os demais serviços. Conferir a versão do engine, data das assinaturas, `ScanPDF` e limites efetivos de pelo menos 4 MiB para arquivo, fluxo e varredura. Registrar digest e aguardar `PONG`. Usar as imagens oficiais para a operação. O perfil dirigido anterior, com `MaxThreads 1`, `ConcurrentDatabaseReload no` e `StreamMaxLength 8M`, é referência de comparação se o perfil da CI voltar a perder prontidão. [Bootstrap do scanner](../../../tools/qa/start-clamav-ci.mjs)

   ```bash
   docker run --detach --name livio-qa-clamav --publish 127.0.0.1:13310:3310 \
     clamav/clamav:1.5.4-debian13-slim
   docker exec livio-qa-clamav clamd --version
   docker exec livio-qa-clamav clamconf
   node --input-type=module -e '
     import { connect } from "node:net";
     let reply = "";
     const socket = connect(13310, "127.0.0.1", () => socket.write("zPING\0"));
     socket.setTimeout(3000, () => socket.destroy(new Error("ClamAV timeout")));
     socket.on("data", bytes => {
       reply += bytes.toString();
       if (reply.includes("\0") || reply.length > 16) socket.destroy();
     });
     socket.once("error", () => { process.exitCode = 1; });
     socket.once("close", () => {
       if (reply === "PONG\0" && !process.exitCode) console.log("PONG");
       else process.exitCode = 1;
     });
   '
   ```

3. Após a confirmação do banco de desenvolvimento vazio, iniciar o Supabase CLI com as mesmas exclusões do job com SMTP. Esse primeiro start usa as migrations e o seed do checkout; conferir histórico, Aurora, Horizonte e Cedro, Auth, PostgREST, bucket privado e Mailpit antes de iniciar a aplicação. Se o catálogo ou seed divergirem, interromper a qualificação e preservar os volumes para diagnóstico. O inicializador automatizado atual tem guards de GitHub Actions e termina com `db reset`; a execução desta bancada usa apenas o primeiro start no destino inédito. [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-start)

   ```bash
   test ! -e .env && test ! -e supabase/.temp/project-ref || exit 1
   npx --no-install supabase start --exclude studio,imgproxy,realtime,edge-runtime,logflare,vector,postgres-meta
   ```

4. Obter as chaves sintéticas pelo `supabase status --output env` em arquivo privado fora da árvore, com `umask 077`. Validar protocolos e hosts de loopback antes de mapear as variáveis do [bootstrap](../../../tools/qa/prepare-local-supabase-ci.mjs). Usar `SUPABASE_LOCAL=true`, `SUPABASE_ENVIRONMENT=test`, `DATABASE_URL` com `schema=public`, `connection_limit=4` e `pool_timeout=10`, scanner em `13310`, Mailpit em `54324` e SMTP de captura em `54325`, remetente sintético, CORS e redirect Auth para a web em `3010`. Passar as variáveis ao build e à API. Entregar à web apenas as variáveis públicas. Iniciar o PostgREST/Storage via Supabase CLI, API em `3001` e web em `3010`. Conferir `/v1/health/ready` e login real antes das jornadas.

   ```bash
   npm run build
   node apps/api/dist/main.js
   ```

   Iniciar a web em outro processo da mesma execução, com a configuração pública carregada.

   ```bash
   npm run start -w @livio/web -- -p 3010 -H 127.0.0.1
   ```

5. O job `supabase-isolation` prepara o bridge para Chromium. Na VM sem GitHub, usar a mesma imagem e ligação de loopback, com o cliente na VM. Validar `http://127.0.0.1:3100/`, conferir o Chromium `156.0.8078.80` e testar formulário, download e login antes de selecionar casos locais em `playwright.integrated.config.ts`. Reservar os cenários com identidade obrigatória de GitHub Actions ao job oficial. [Bridge versionado](../../../tools/qa/prebuilt-ci-dependencies.mjs) · [Quality](../../../.github/workflows/quality.yml)

   ```bash
   livio_node=$(realpath "$(command -v node)")
   livio_playwright=$(node -p 'require("node:path").dirname(require.resolve("playwright-core/package.json"))')
   docker run --detach --init --name livio-qa-browser --platform linux/amd64 \
     --user pwuser --cap-drop ALL --security-opt no-new-privileges \
     --shm-size 1g --memory 4g --cpus 2 --pids-limit 512 \
     --publish 127.0.0.1:3100:3100 \
     --mount "type=bind,source=$livio_node,target=/livio-node24,readonly" \
     --mount "type=bind,source=$livio_playwright,target=/livio-playwright,readonly" \
     mcr.microsoft.com/playwright:v1.64.1-noble@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0 \
     /livio-node24 /livio-playwright/cli.js run-server --host=0.0.0.0 --port=3100
   export PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:3100/
   export PW_TEST_CONNECT_EXPOSE_NETWORK='<loopback>'
   npx --no-install playwright test -c playwright.integrated.config.ts --list
   ```

6. Rodar primeiro a prova de scanner com arquivo limpo e EICAR de teste. Conferir HTTP 201, versão, SHA-256 e auditoria, e HTTP 422 sem novo objeto nem registro. Exercitar indisponibilidade em ensaio dedicado, confirmar 503 sem persistência e comprovar retorno da mesma instância ao aceitar documento limpo. Registrar tempo até `PONG`, RSS, CPU, OOM, reinícios, duração do recarregamento da base e p95 de scans durante a carga concorrente. Executar os lotes pesados em sequência. Guardar métricas e resultados sanitizados fora da árvore. [Prontidão do scanner](../../../tools/qa/validate-clamav-ci.mjs) · [Medições](RELATORIO_DESEMPENHO.md)

O `--list` da cópia isolada descobriu **24 cenários em nove arquivos**. A sintaxe dos cinco blocos Bash passou e a sondagem aceitou `PONG` fragmentado e recusou EOF e resposta inválida. A sondagem usou um servidor sintético em loopback. A prontidão com o scanner real continua pendente.

Para o lote C, começar pelos cenários de Aurora, Horizonte e Cedro, conversão comercial, reativação, recorrência e jornadas 1, 5 e 6. Usar as jornadas 2 e 3 para o recorte de consumidores financeiros do lote D. Complementar os cenários existentes por capacidade onde a matriz ainda exige uma pós-condição. A suíte `financial-security`, os contratos de Recovery e os testes de identidade com guard mantêm as respectivas exigências de executor.

## Bancada da consolidação

A bancada usa a distribuição exclusiva `LivioQA20261201Final`, Docker 29.1.3 e os containers `supabase_*_livio-legal-crm`. PostgreSQL fica em loopback na porta 54322, o gateway Auth/PostgREST/Storage em 54321, a API em 3001 e a web em 3010. O ClamAV 1.5.4 usa `127.0.0.1:13310`, base main 63, daily 28185 de 16/11/2026 e bytecode 339. A configuração dirigida usa `MaxThreads 1`, `ConcurrentDatabaseReload no` e `StreamMaxLength 8M`. O protocolo PING e os casos limpo/EICAR aprovados pertencem à execução dirigida registrada.

O procedimento sequencial verifica imagem, labels e bindings, inicia o scanner e aguarda PONG antes de iniciar os seis serviços de persistência. O supervisor qualifica as migrations da candidata, exporta somente credenciais sintéticas de loopback e inicia a API com pool de quatro conexões. As variáveis necessárias são `DATABASE_URL`, URLs/chaves locais Supabase, `SUPABASE_LOCAL`, `SUPABASE_ENVIRONMENT`, `MAX_DOCUMENT_SIZE_MB=4`, `CLAMAV_HOST`, `CLAMAV_PORT`, `CLAMAV_TIMEOUT_MS`, bucket privado, CORS e SMTP de captura. Os valores sensíveis permanecem no arquivo temporário privado.

Na consolidação, o supervisor aguardou mais de nove minutos sem obter PONG e a WSL perdeu conexão com o daemon Docker. O término da distribuição foi confirmado, preservando seus volumes. O procedimento e logs estão nas evidências da consolidação. A disponibilidade contínua da bancada não foi homologada. DEF-007, REC-X18 e restore completo continuam pendentes para a tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5`.

## Revalidação na operação acelerada

A comparação com `7da4a69c137718ed5a8c9a1078f406ad37e24f79` confirmou os mesmos arquivos do núcleo de Recovery, dos workflows e dos bootstraps. A reexecução serial passou em 145 verificações dirigidas de Recovery, identidade e segurança documental. Os testes de Auth e administração passaram em 67 casos após a correção da recuperação administrativa. O filtro versionado do catálogo do restore SQL também passou em modo de verificação local. A execução serial evitou as falhas de alocação observadas na primeira tentativa com workers concorrentes no Windows.

Os hashes das provas originais foram conferidos novamente. DEF-007 e REC-X18 conservam 58/58 no run de origem do PR #4. O runner coordenado atual depende de um segundo destino com PostgreSQL, Auth e Storage e inclui operações destrutivas vedadas pelas regras do repositório. A reexecução com a candidata continua pendente, assim como DEF-018, a matriz real de negativas de Storage e as medições de RPO e RTO.

## Aceite da candidata congelada

O ensaio local de indisponibilidade recusou um PDF legítimo com 503, zero registros lógicos e a mesma contagem de 73 objetos antes e depois. Isso verifica o bloqueio quando o scanner fica indisponível. DEF-007, REC-X18, DEF-018 e o restore coordenado da tree `016dc0869c06ca0ce314636ac16e71398c858986` aguardam a CI descartável. O run 45092197219 comprovou 58/58 e 68 objetos na tree histórica. [Recovery do PR #4](https://github.com/steveejobs/controle-livio/actions/runs/45092197219)

A matriz de Storage tem 72 células planejadas para oito perfis. As 64 negativas cobrem as oito operações que foram qualificadas no histórico. As oito `copy-existing` são tratadas à parte quando o controle privilegiado comprova que o provedor recusa destino já existente. O controle compara origem e destino em bytes e catálogo antes e depois. Esse resultado classifica a operação como indisponível no provedor e fica fora da contagem das negativas de autorização. A candidata ainda precisa repetir o controle e as células aplicáveis.

## Operação de entrega

A comparação direta de `7da4a69c137718ed5a8c9a1078f406ad37e24f79` com a tree `a3a88a83ca783413dc15d90357d913ef39e1105a` confirmou igualdade em `tools/storage/recovery`, no workflow de Recovery e nos bootstraps de Supabase e ClamAV. As três migrations adicionais constam na instância local descartável. A combinação das migrations e dos escritores da candidata ainda exige a reexecução dos 58 contratos no runner Linux previsto pelo projeto.

A consulta de workflows do PR #4 confirmou que o último Recovery concluído continua sendo o de origem `7da4a69`. DEF-007, REC-X18, cleanup do destino e RPO/RTO da candidata permanecem pendentes. O ensaio histórico comprovou 68 objetos e retomada em processos independentes. [Recovery do PR #4](https://github.com/steveejobs/controle-livio/actions/runs/45092197219)

## Stack descartável desta fase

O Docker da distribuição WSL `LivioQA20261201Final` iniciou PostgreSQL, Auth, PostgREST, Storage, gateway e captura de e-mail. As três migrations da candidata foram aplicadas à instância local confirmada. O seed registrou Aurora com 2 clientes, Horizonte com 1 e Cedro com 77. Um ensaio transacional em PostgreSQL comprovou o avanço do cutoff de sessões durante arquivamento e reativação e foi encerrado com rollback. Esse resultado é de autorização.

A execução de Recovery integral exige o runner validado pelo projeto e um destino independente. RPO, RTO, retomada e cleanup coordenados continuam pendentes na candidata. A prova de 58 contratos da versão do PR #4 permanece registrada abaixo com SHA e hashes próprios.

Durante a geração de uma fixture, uma indisponibilidade real de Storage retornou 503. A consulta PostgreSQL encontrou zero documentos lógicos e registrou as intenções compensadas em `ABSENT`. A repetição posterior concluiu emissão e reemissão com 24 hashes verificados. Esse teste cobre o comportamento do gerador diante de falha física. O restore completo e a retomada pós-incidente dependem da suíte Recovery da candidata.

## Prova recuperada

O PR #3 publicou a Etapa 6.10 em `33e760c204ea2ced6c0ec42368b63dc8cd6dc26d`. O Quality aprovou quatro jobs e o Recovery reprovou em 57/58. O REC-X18 parou antes de restaurar dados por diferença de catálogo, associada ao bootstrap dos metadados de seed. A correção foi incorporada ao histórico da candidata seguinte. [Quality do PR #3](https://github.com/steveejobs/controle-livio/actions/runs/44161016548) · [Recovery do PR #3](https://github.com/steveejobs/controle-livio/actions/runs/44161016551)

O Recovery do PR #4 registrou 58/58 PASS em PostgreSQL, Auth, Storage, ClamAV e qpdf descartáveis. O SHA de origem do run é `7da4a69c137718ed5a8c9a1078f406ad37e24f79`. O checkout efetivo foi `ec4d77a159dc5f6b047558fafd4007cb52ba037e`, com a mesma tree Git da origem. A tabela inclui os três JSONs do Recovery e o restore SQL do Quality. [Recovery do PR #4](https://github.com/steveejobs/controle-livio/actions/runs/45092197219)

| Evidência                       | Resultado verificado                                                                 | SHA-256 do artefato                                                |
| ------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `storage-recovery-stage61.json` | 58/58, incluindo REC-X18                                                             | `0009422637a6f28d8c4c0b38f17fb32ec7995a86f268e67f6c6ebdd77035f2ac` |
| `coordinated-restore.json`      | PASS, fase COMPLETE, cluster e volume distintos                                      | `14f4bea772865f838286d209b5763838d8d5f71fc4f6e59453a796cbe2d89914` |
| `recovery-cleanup.json`         | ABSENT_VERIFIED para o destino do ensaio                                             | `f4ec7de8867e5d90d3c331aa7fff00c277ace408cacb50ea0251393776893bf6` |
| `restore-rehearsal.json`        | Restore SQL sintético concluído. Estado operacional INCOMPLETE no ensaio SQL isolado | `c862591993354028c0768c550d060cfe285e57893bad3eef75678fe24654dce`  |

O backup coordenado compara 13 grupos de catálogo, 85 grupos de linhas e 68 objetos físicos da execução. O destino passou pela comparação de catálogo, FKs, constraints, grants, owners, políticas e hashes. O ensaio verificou login recuperado, API própria 200 e acesso cruzado 404. Processos independentes retomaram três conjuntos de prova após restore. O arquivo coordenado tem hash `9a0830260a14c78cb93d1a3e5ab04d2f56cd050eb37c979c40ff18601438d4cb`. O artefato separado do Quality comprova restauração SQL com exclusões registradas de scheduler. [Quality do PR #4](https://github.com/steveejobs/controle-livio/actions/runs/45092197197)

## Continuidade operacional

| Componente                        | Prova disponível                                                                        | Pendência e responsável                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| PostgreSQL, migrations e catálogo | Restore coordenado e ensaio SQL sobre destino próprio                                   | Infra Lívio deve confirmar versão de extensões e fazer novo ensaio na candidata consolidada                   |
| Storage e hashes                  | Cópia física com inventário e hashes conferidos                                         | Infra Lívio deve provar método compatível com o Storage hospedado, incluindo manutenção da janela consistente |
| Auth e escopo                     | Login restaurado com API 200/404                                                        | Infra Lívio deve validar redirects, recuperação e SMTP no destino de homologação                              |
| Jobs, scheduler e configuração    | Cursor e operações de Storage no ensaio. Parte do scheduler foi excluída no restore SQL | Infra Lívio deve recompor segredos pelo gerenciador, instalar agendamentos e verificar retomada               |
| Auditoria e logs                  | Metadados e trilha persistida no cluster descartável                                    | Definir retenção e restauração de logs operacionais sob responsabilidade da infraestrutura                    |
| RPO e RTO                         | Fases e evidências de execução preservadas                                              | Não houve medição controlada de janela de perda e tempo até disponibilidade do negócio nesta rodada           |

Para medir RPO, registrar a última operação persistida em cada serviço antes da interrupção e a última recuperada com seus bytes. Para medir RTO, cronometrar do evento de falha ao primeiro login e às leituras e escritas autorizadas no destino. Verificar RLS, propostas de correção financeiras e operações de arquivo pendentes antes de promover qualquer destino. A recuperação hospedada depende de autorização específica.

## Proveniência verificada na fase final

O replay da proposta anterior de 45 arquivos produziu a tree `1494651726fab501a69132d2da537ad6bbdc2574`. A comparação com `7da4a69` confirmou os mesmos arquivos de implementação Recovery, os contratos, o workflow e as migrations que estavam no PR #4. A candidata anterior mudou o serviço de documentos, um dos escritores abrangidos. A fase final inclui outras migrations e nova correção de concorrência documental. O resultado 58/58 e o caso REC-X18 continuam registrados exclusivamente como prova histórica do merge `ec4d77a159dc5f6b047558fafd4007cb52ba037e`.
