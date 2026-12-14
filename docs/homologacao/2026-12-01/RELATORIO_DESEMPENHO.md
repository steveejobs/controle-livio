# Desempenho da candidata

## 3 de dezembro de 2026 · Scanner e emissão na candidata Little Bird

No scanner hospedado existente, quatro varreduras HTTPS seriadas de arquivo sintético limpo retornaram 200. A primeira levou 20,85 s e as seguintes 332, 331 e 285 ms. O log da Vercel, na janela da primeira série, mostrou 19,34 s até a prontidão do contêiner.

Na API local da tree `b5c16fdab559cdff440b623e0a9d31842193315c`, duas emissões no contrato sintético retornaram 201 em 56,46 s e 14,92 s. A segunda reabriu o documento, baixou PDF e DOCX e conferiu os SHA-256 persistidos. Na janela das emissões houve dois eventos de prontidão do scanner, de 19,15 s e 20,90 s. Não houve correlação por requisição entre esses eventos e cada emissão. A amostra não estima p95. O HTTP 500 com P2028 continua histórico, sem nova ocorrência nas duas amostras e sem causa determinada. A série equivalente no Preview continua pendente.

## 3 de dezembro de 2026 · Revalidação da release 1.0

Na tree final em localhost, 80 leituras autenticadas foram executadas em série, com 20 por rota e zero falhas. p50/p95 de clientes 979 ms/1.003 ms, dashboard 497 ms/515 ms, tarefas 616 ms/641 ms e recebíveis 1.459 ms/1.467 ms. O p50 de emissão aquecida de 12,29 s ainda supera 10 s. Nos logs sanitizados da API local, a checagem não encontrou nova ocorrência de HTTP 500 ou Prisma P2028. Os erros históricos continuam inconclusivos.

O contrato sintético emitido pela candidata foi recuperado pela API autenticada. As duas versões baixadas conferiram com os SHA-256 persistidos. O PDF de duas páginas foi renderizado e inspecionado com acentuação, valores, parcela, margens e área de assinatura visíveis. A cláusula sétima continua na segunda página sem texto fora da área. O XML do DOCX abriu sem marcadores de template pendentes. A renderização no Word e a revisão jurídica profissional permanecem pendentes. A inspeção completa dos 20 passos hospedados aguarda Preview.

## 3 de dezembro de 2026 · Preflight e qualificação local da release

p95 das leituras locais autenticadas na tree dde532f7bbe791099350fd8c6859fdda7c4902e8. Clientes 1,06 s, dashboard 0,57 s, tarefas 1,42 s. São rotas de leitura, com 20 requisições seriadas por rota e sem erro observado.

Série de emissão no contrato sintético, API local da tree dde532f7bbe791099350fd8c6859fdda7c4902e8 e scanner hospedado existente. Primeira chamada 11,73 s com HTTP 201. Na sequência posterior houve 19 êxitos, p50 10,83 s e p95 sem amostra suficiente. O processo da API ativa não expôs a distribuição por etapa nesta série. Uma falha no total. Primeira chamada da série não comprova cold start do contêiner Vercel.

Na versão de 143 caminhos, a emissão 18 retornou 500 após 72,64 s com Prisma P2028 no log sanitizado. No intervalo da falha, duas intenções de versão ficaram ABSENT, cada uma com uma tentativa e sem objeto observado. As 20 emissões bem-sucedidas da série produziram 40 intenções COMPLETE. O p95 das 20 chamadas após a primeira, incluindo o erro, foi 22,54 s. A etapa e a causa de origem do P2028 permanecem em investigação.

Varredura HTTPS direta com conteúdo sintético pequeno. Primeira resposta limpa em 23,26 s. Nas 20 chamadas seguintes, p50 de 191 ms e p95 de 330 ms. EICAR detectado, com 0 falhas na série. O runtime não confirmou que a primeira chamada iniciou um contêiner novo.

Bancada da candidata de 145 caminhos. Login real, cliente e comprovante previamente persistidos, listagem de documentos e negativas de outra organização e da requisição sem login conferidos. Emissão sintética com 4 êxitos em 4 chamadas nesta bancada.

Primeira emissão instrumentada da candidata em 45,99 s. Duas varreduras somaram 28,86 s, verificações no Storage 5,75 s, upload 0,93 s e renderização 248 ms. Foram 72 eventos SQL no trecho instrumentado. As etapas podem se sobrepor. Nas chamadas seguintes, p50 de 12,29 s, com 3 sucessos. Amostra insuficiente para p95 na candidata.

O Container Runtime prepara as definições do ClamAV no diretório temporário, atualiza as assinaturas quando a idade exige, inicia clamd e libera a varredura após PING/PONG. A instância saudável reutiliza esse processo. A confirmação da partida na janela atual pelo log do provedor ficou pendente. Os HTTP 500 históricos, Prisma P2028 e timeout web permanecem inconclusivos. A captura sanitizada existente foi preservada.

Após a troca, uma sonda adicional da web expirou em 15 s. O reteste retornou HTTP 200 em 0,54 s pelo localhost e em 0,07 s pelo IPv4 local. A API estava pronta. A causa do timeout permanece inconclusiva.

## 3 de dezembro de 2026 · Armazenamento e preservação da release

Amostra diagnóstica autenticada da emissão em API local isolada. HTTP 201 em 34970 ms, dos quais a instrumentação do handler contou 34584 ms. Duas chamadas ao scanner somaram 26231 ms. Quatro conferências de Storage somaram 2844 ms e dois uploads 762 ms. Renderização DOCX/PDF 115 ms. A instrumentação observou 72 comandos PostgreSQL, incluindo controle de transação. As operações podem se sobrepor. As medições isolam o custo observado nesta amostra, com cold start do scanner ainda não controlado.

O ensaio anterior de 40,27 s permanece com a sua própria evidência. A prova nova é um único atendimento e não permite estimar p95 de emissão. Os p95 autenticados locais preservados são clientes 3,71 s, dashboard 0,69 s e tarefas 1,26 s. O perfil equivalente hospedado segue pendente.

## 3 de dezembro de 2026 · Seguimento da release 1.0

Medição autenticada em localhost com 15 chamadas seriadas por rota e zero falhas. p95 de clientes 3712 ms, dashboard 685 ms, tarefas 1262 ms e identidade 1829 ms. Cliente teve 3712 ms na primeira chamada e mediana de 998 ms. Health loopback p95 64 ms, round trip SELECT 1 no pooler p95 131 ms e login Auth Supabase 2283 ms em uma amostra. SELECT 1 inclui rede e pooler e não isola o tempo das consultas de negócio.

Na emissão autenticada de amostra sintética, o par DOCX/PDF retornou 201 em 40267 ms. A reabertura e os dois hashes conferiram. Uma amostra é insuficiente para recalcular p95 e atribuir a duração ao scanner ou ao Storage.

As ocorrências históricas de HTTP 500 no OCR, no recebível e na listagem documental, Prisma P2028 e timeout web seguem inconclusivas. Rotas e request IDs entram nos registros sanitizados existentes. Não houve alteração de limites ou timeouts.

## 2 de dezembro de 2026 · Inspeção funcional e candidata de 141 caminhos

A consulta autenticada do dashboard retornou em 749 ms na amostra ativa. A geração real PF levou 34619 ms de ponta a ponta. O ensaio registrou 21740 ms acumulados no scanner e 72 comandos SQL. Fases sobrepostas não são somáveis. O p95 histórico de 21,32 s segue acima da meta e a amostra única não é um novo p95.

## 2 de dezembro de 2026 · Emissão com preparação concorrente e scanner serial

Os mesmos seis casos PF/PJ foram reemitidos na bancada local. A primeira chamada de cada braço foi classificada separadamente. As cinco restantes oferecem uma amostra pequena e o p95 corresponde à maior observação. O braço candidato assinou os documentos após cada emissão. As tarefas de build e gates locais variaram entre os braços. Ambos usaram Supabase e scanner existentes. As medições por etapa totalizam trabalho e podem se sobrepor na candidata.

| Medida                                     |            Tree de 127 |            Tree de 129 |
| ------------------------------------------ | ---------------------: | ---------------------: |
| Primeira emissão                           |               40382 ms |               39429 ms |
| Emissão aquecida p50                       |               20704 ms |               15474 ms |
| Emissão aquecida p95                       |               21057 ms |               21317 ms |
| Scanner na primeira emissão, dois formatos |               21318 ms |               26487 ms |
| Scanner mediana aquecida, dois formatos    |                1602 ms |                1739 ms |
| Comandos SQL no handler por caso           | 74, 75, 79, 74, 75, 79 | 68, 68, 72, 68, 68, 72 |
| Inspeções Storage por emissão              |                      4 |                      4 |
| Uploads Storage por emissão                |                      2 |                      2 |
| Erros HTTP de emissão                      |                    0/6 |                    0/6 |

| Etapa                           | 127 mediana aquecida | 129 mediana aquecida |
| ------------------------------- | -------------------: | -------------------: |
| Carregamento dos dados          |               536 ms |               474 ms |
| Variáveis                       |                 2 ms |                19 ms |
| Renderização DOCX               |               162 ms |               523 ms |
| Renderização PDF                |                24 ms |               266 ms |
| Planejamento SQL                |              1420 ms |               372 ms |
| Transações de planejamento      |               712 ms |               748 ms |
| Bloqueios de intenções          |              3502 ms |              3734 ms |
| Mudanças de estado              |              1443 ms |              1522 ms |
| Varredura dos dois formatos     |              1602 ms |              1739 ms |
| Inspeção e SHA-256 no Storage   |              3127 ms |              2677 ms |
| Envio ao Storage                |               742 ms |               769 ms |
| Demais operações de recuperação |              2082 ms |              2794 ms |
| Gravação das versões            |              1773 ms |              1902 ms |
| Auditoria                       |               356 ms |               376 ms |
| Conferência de referências      |               352 ms |               363 ms |
| Leitura para a resposta         |               354 ms |               367 ms |

| Operação              | 127 p95 | 129 p95 |       Erros |
| --------------------- | ------: | ------: | ----------: |
| Clientes              | 1497 ms | 1420 ms | 0/10 → 0/10 |
| Dashboard             |  742 ms |  729 ms | 0/10 → 0/10 |
| Atualização de tarefa | 1742 ms | 1607 ms |   0/6 → 0/6 |

A configuração do escritório e o modelo são lidos do mesmo snapshot. A intenção nova é criada com um INSERT condicionado à inexistência dos metadados do objeto. Conflitos ainda resolvem e conferem a identidade persistida. As duas preparações se sobrepõem e a varredura de PDF ocorre após a varredura de DOCX. O hash após envio, dois uploads, quatro inspeções e a transação final permanecem exercitados.

O pooler local sinalizou us-east-2 e a API está configurada para cle1 no projeto Vercel. A equivalência regional precisa ser conferida para o ref separado. No Preview autorizado, repetir as mesmas rotas e fases com amostras separadas para partida fria, execução aquecida e tempo de banco. [Regiões Vercel](https://vercel.com/docs/regions) · [Regiões Supabase](https://supabase.com/docs/guides/platform/regions)

## 2 de dezembro de 2026 · Comparação com a versão que atendia localhost:3000

A/B autenticado entre a tree 345e8a608ffa19f15715f04cf4566de88bf14877 em uso e a tree 01a11ba49683d295c6aee6e9883586502328f8d5 na bancada. Mesmo escritório sintético, banco, limite de quatro conexões e sessão. Leituras intercaladas com dez observações por rota e por versão. Seis PATCH de prioridade da mesma tarefa por versão, com gravação, histórico e auditoria e retorno ao valor inicial. As 20 respostas de leitura foram equivalentes ao retirar o timestamp do dashboard. Cada versão retornou 401 ao selecionar o outro escritório. Amostras pequenas deixam o p95 próximo ao máximo.

| Operação        | p50 anterior | p50 atual | p95 anterior | p95 atual | Erros anterior / atual |
| --------------- | -----------: | --------: | -----------: | --------: | ---------------------: |
| Clientes        |     2.305 ms |  1.555 ms |     5.424 ms |  1.881 ms |            0/10 / 0/10 |
| Dashboard       |     2.675 ms |    771 ms |     3.241 ms |  1.503 ms |            0/10 / 0/10 |
| PATCH de tarefa |     2.443 ms |  1.635 ms |     2.925 ms |  1.855 ms |              0/6 / 0/6 |

O p95 caiu 65%, 54% e 37%, respectivamente, neste A/B. A amostra de 125 para 127 abaixo oferece a contagem de eventos Prisma e a espera do pool. O A/B com a versão de 118 caminhos observou latência HTTP e equivalência funcional. A proposta continua acima de 1 s em clientes e PATCH. A fila vazia observada anteriormente e o RTT do pooler de 168–171 ms orientam a redução de viagens ao banco. O pool permaneceu em quatro.

Seis emissões DOCX/PDF executadas sequencialmente na tree atual. A primeira levou 43.454 ms. Nas cinco aquecidas o p50 foi 19.645 ms e o p95 foi 20.391 ms. O p95 das seis inclui a partida fria. As seis assinaturas levaram de 18.700 a 22.930 ms. O tempo por etapa da primeira emissão e a mediana das cinco aquecidas vêm de instrumentação local. Etapas são cronometradas no handler e os totais HTTP incluem guardas, rota e serialização.

| Etapa                                      |  Primeira | Mediana aquecida |
| ------------------------------------------ | --------: | ---------------: |
| Carregamento dos dados                     |    431 ms |           565 ms |
| Resolução das variáveis                    |      4 ms |             1 ms |
| Renderização DOCX                          |    186 ms |            33 ms |
| Renderização PDF                           |    107 ms |            10 ms |
| Planejamento da recuperação                |  2.331 ms |         2.168 ms |
| Scanner do par DOCX/PDF                    | 22.871 ms |         1.735 ms |
| Verificações de presença e hash no Storage |  4.045 ms |         2.676 ms |
| Upload                                     |    886 ms |           759 ms |
| Transições e leases da recuperação         |  5.289 ms |         4.990 ms |
| Gravação e vinculação das versões          |  4.375 ms |         4.427 ms |
| Auditoria                                  |    365 ms |           369 ms |
| Leitura para resposta                      |    375 ms |           371 ms |

Planejamento, leases, verificações no Storage e vinculação somaram cerca de 14,3 s nas medianas por etapa. DOCX e PDF consumiram cerca de 43 ms. A meta de 5 s ainda requer reduzir viagens dessas operações preservando atomicidade, hashes e compensação, com DEF-007 e REC-X18 exercitados antes da adoção de uma nova implementação. Na porta ativa, a rejeição EICAR levou 44,55 s pelo fluxo HTTP completo e o PDF limpo seguinte levou 16,66 s. O tempo HTTP inclui autorização, auditoria, processamento do PDF e persistência quando aplicável. [Jornadas](RELATORIO_JORNADAS_E2E.md)

O adaptador foi exercitado separadamente com uma imagem sintética e prazo local reduzido. Retornou 503 sem desligar o gateway hospedado. Com 30 s e o gateway real, a chamada seguinte passou em 17.265 ms. Três requisições seguintes de inspeção passaram em 784, 238 e 241 ms. A partida isolada anterior de 21.928 ms e os 19.189 ms do log interno continuam como referência da prontidão fria.

## 2 de dezembro de 2026 · Navegador, geração e prontidão do scanner

A passagem pelo Chromium da tree de 127 caminhos mediu 1.674 ms da navegação até a tabela de clientes. Depois do corpo HTTP, renderizar a tabela levou 23 ms e renderizar o dashboard levou 80 ms. O login completo até o dashboard mediu 8.508 ms. São medições pontuais de navegador. Foi observada uma chamada GET por abertura da lista de clientes. A busca já usa debounce de 300 ms e a paginação busca no servidor. O tempo predominante permanece na chamada à API.

A API de 125 caminhos gerou seis pares DOCX/PDF com p95 de 27.493 ms, contando armazenamento e scans. A assinatura dos seis casos teve p95 de 23.708 ms. Esses ensaios documentais identificam a tree que os executou e não participaram do A/B da API.

O log do deployment do scanner registrou 19.189 ms de inicialização interna. A primeira requisição observada levou 21.928 ms com trânsito incluído. A margem maior usada no ensaio documental foi restrita ao processo isolado e motivada pela prontidão medida. Nenhuma configuração hospedada foi alterada.

## 2 de dezembro de 2026 · Comparação controlada

API em loopback no Windows, mesmo escritório sintético, mesmo ref Supabase e limite local de quatro conexões. As leituras aquecidas têm dez observações por rota e braço. As gravações têm seis alterações dirigidas da prioridade da mesma tarefa de QA por braço, retornando à prioridade original. Os percentis usam posição de ordem arredondada para cima e são sensíveis à amostra pequena. As 27 respostas de leitura conferiram entre as árvores. A comparação retirou apenas o timestamp variável do dashboard.

| Medida                                           |  Tree de 125 | Proposta de 127 |
| ------------------------------------------------ | -----------: | --------------: |
| Clientes p95                                     |     2.720 ms |        1.632 ms |
| Dashboard p95                                    |     3.675 ms |        1.002 ms |
| PATCH de tarefa p95                              |     4.316 ms |        2.201 ms |
| Eventos Prisma por clientes / dashboard / tarefa | 13 / 15 / 14 |       7 / 4 / 8 |
| Fila observada nas leituras                      |            0 |               0 |
| Máximo de conexões abertas nas leituras          |            3 |               2 |
| Erros de leitura e gravação                      |         0/33 |            0/33 |

A mediana de membership caiu de 1.036 para 175 ms. A mediana de JWT aquecido ficou entre 1 e 2 ms e a decisão local de permissões ficou abaixo da resolução de 0,1 ms. A autorização persistida e o limite de requisições consumiram perto de 170 ms cada. O handler do dashboard passou de 1.207 para 171 ms. O de clientes permaneceu em aproximadamente 843 ms, incluindo lista, contatos, total e controle transacional. A conexão PostgreSQL levou 1.190 ms e oito SELECT 1 aquecidos ficaram entre 168 e 171 ms. O EXPLAIN ANALYZE somente leitura mediu 0,108 ms na página de clientes, 2,157 ms no grafo de membership e 0,677 ms no dashboard. Os planos usaram índices do escritório. O recorte indica que o trânsito entre esta bancada e o banco domina o custo. O volume sintético limita conclusões de escala. O p95 do dashboard ficou abaixo de 2 s. Clientes e gravação ainda excedem as metas.

O projeto Scanner confirmou Container Runtime, Fluid e região observada iad1. A primeira chamada retornou em 21.928 ms. As cinco amostras consecutivas de 1 KiB a 4 MiB retornaram entre 285 e 2.747 ms. Um par simultâneo retornou 610 e 882 ms. A chamada posterior passou em 219 ms e EICAR foi identificado em 216 ms. Houve zero erros em dez chamadas desta janela. Os 503 anteriores, a partida acima da janela curta e a regra de uma varredura por instância mantêm a disponibilidade classificada como DEGRADED. A leitura administrativa não expôs CPU e memória dedicadas. O gateway verifica assinaturas no runtime e aguarda o daemon antes de enviar bytes para inspeção. [Container Runtime](https://vercel.com/kb/guide/does-vercel-support-docker-deployments)

Os 73 objetos preservados têm no máximo 17.205 bytes na amostra sintética, sem casos acima de 4 MiB. Isso não estabelece o tamanho dos documentos dos escritórios reais. Para Preview, o cálculo do orçamento de conexões deve considerar o limite por instância e a concorrência da Vercel. A medição local usou pooler de sessão. Modo transacional para execução serverless permanece a qualificar no ref isolado. [Pooling Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits)

## 2 de dezembro de 2026 · Leituras autenticadas no npm run dev

Verificação final de disponibilidade com web, health do banco, lista de clientes e dashboard respondendo HTTP 200. A leitura pontual registrou memória privada de 208,1 MiB na web e 245,1 MiB na API. O processo da web acumulou 18,77 s de CPU e o da API 10,11 s desde seus respectivos inícios. O pico de memória e a utilização de CPU sob carga ainda requerem ensaio controlado.

O build limpo da proposta usou dez scripts iniciais, total de 253.987 bytes gzip. O limite versionado é 260.000. Esse indicador mede o tamanho do JavaScript servido, por build.

API em loopback no Windows, candidata de 118 caminhos, Supabase hospedado e escritório B sintético. Cinco leituras sequenciais por rota após autenticação e quatro leituras mistas com concorrência máxima de dois. A API retornou 19 HTTP 200 e zero erros na amostra. O login direto no Supabase mediu 1.691 ms. Os percentis usam posição de ordem por arredondamento para cima.

| Operação                        |   n |      p50 |      p95 |      p99 |
| ------------------------------- | --: | -------: | -------: | -------: |
| GET /auth/me                    |   5 | 2.683 ms | 5.319 ms | 5.319 ms |
| GET /clients                    |   5 | 2.303 ms | 2.476 ms | 2.476 ms |
| GET /dashboard/summary          |   5 | 2.863 ms | 3.478 ms | 3.478 ms |
| Leituras mistas, concorrência 2 |   4 | 4.372 ms | 7.785 ms | 7.785 ms |

Clientes e resumo excederam as metas de 500 ms e 2 s, respectivamente. Uma leitura de `pg_stat_activity` contou sete sessões do banco, incluindo a própria consulta. Atribuição por consulta, saturação do pool, CPU, memória, cold start independente, escrita concorrente e latência de geração continuam sem prova. As primeiras tentativas de instrumentação usavam o limite de upload incompatível com o bootstrap. Os números abaixo vêm da repetição com configuração válida. Os resultados medem a versão ativa de 118 caminhos.

Uma chamada sintética ao scanner HTTPS excedeu 14.097 ms. Três ondas de duas chamadas tiveram seis HTTP 503 entre 551 e 932 ms, sem cabeçalho Retry-After. Uma chamada individual posterior ao mesmo destino retornou limpo em 1.205 ms. Os logs disponíveis contêm dois eventos de prontidão e nenhum diagnóstico determinante sobre a indisponibilidade. Conexão, fila e partida do mecanismo continuam sujeitos a medição específica.

### Medição com instrumentação Prisma na API isolada

O scanner estava indisponível no ensaio de 12 s. Em novo teste com uma única chamada e margem diagnóstica maior, aceitou a amostra limpa em 21.309 ms. A chamada seguinte bloqueou EICAR em 236 ms. No npm run dev, o PDF limpo recebeu HTTP 201 em 14.891 ms, persistiu com registro de auditoria e retornou SHA-256 idêntico no download privado. O PDF com EICAR recebeu 422 em 8.685 ms, sem documento nem objeto gravado. A partida acima de 12 s foi medida. A estabilidade sob concorrência e a disponibilidade contínua permanecem abertas.

Nos eventos individuais do Prisma, com quatro conexões, p50, p95 e p99 foram 172, 347 e 1.244 ms para 119 eventos. A amostra com uma conexão mediu 182, 525 e 1.855 ms para 37 eventos. As distribuições incluem as chamadas de controle da transação e a validação da sessão. O total de tempo das consultas em paralelo pode ultrapassar a duração da chamada HTTP.

Na revalidação com o cliente HTTPS da proposta, a amostra limpa atingiu o timeout de 12.070 ms e a amostra EICAR recebeu HTTP 503 do provedor em 500 ms. As duas foram bloqueadas. O novo diagnóstico distinguiu `timeout` de `upstream_http`. O reteste confirmou o bloqueio e a classificação da falha. A detecção do EICAR e a persistência da amostra limpa aguardam uma janela com scanner pronto.

A proposta de 125 caminhos respondeu a uma criação sintética com 201 em 3.429 ms com uma conexão e em 3.721 ms com quatro. O primeiro ensaio registrou até duas esperas com uma conexão aberta, e foi interrompido por erro do coletor após a primeira leitura. O segundo completou oito leituras e uma gravação com zero erros, até três conexões abertas e zero espera nas amostras. Clientes tiveram p95 de 2.343 ms e resumo p95 de 2.698 ms, com quatro amostras por rota. No trecho serial foram observados 13 eventos de consulta para clientes e 15 para o resumo, contando a validação da sessão e da organização. A amostra confirma fila com o limite anterior sob o fluxo observado. Os ganhos e a causa do HTTP 500 observado na interface permanecem sujeitos ao reteste. O limite de quatro conexões foi adotado somente na retomada local.

## Candidata reconciliada

A tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5` tem limite de bundle verificado em 253.515 bytes gzip para dez scripts. A reexecução local do benchmark OCR no lote independente mediu mediana de 739 ms, mínimo de 216 ms e máximo de 3.697 ms. O ensaio de partida da stack desta consolidação terminou sem scanner pronto. As medidas de p50, p95, p99, consultas e erros da operação integrada completa continuam pendentes e precisam de executor com capacidade para todos os serviços. A amostra isolada de OCR não foi usada para aprovar latência da API.

## Medições da operação acelerada

O OCR foi medido no Windows com Node 24.22.3 e Tesseract aquecido. Para as seis imagens legíveis do lote ampliado, a mediana foi 741,5 ms e o p95 foi 2.082 ms. Para as dez do lote independente, a mediana foi 591 ms e o p95 foi 2.008 ms. Os resultados de conteúdo e a identidade da evidência constam na prova de extração. [Extração](RELATORIO_EXTRACAO_DOCUMENTAL.md)

O build web da candidata serviu 60 requisições HTTP à raiz local, com concorrência de cinco. Todas retornaram 200, com p50 de 20 ms, p95 de 319 ms e pico de memória residente de 103,58 MiB no processo Next. A fixture de comprovante extraiu valor e data pelo OCR da API compilada em 2.364 ms, com pico residente de aproximadamente 148,6 MiB. O ensaio web cobre a resposta HTML em loopback. A medição autenticada de consultas e do pool continua pendente.

Na retomada, a WSL reportou 2.640 MiB de RAM e o ClamAV usou cerca de 973 MiB de RSS. Com a stack e a instalação em andamento, o serviço da WSL voltou a apresentar timeout `0x8007274c`. O processo da API teve readiness intermitente. No último ensaio, PostgreSQL ficou saudável e Auth e Mailpit chegaram a responder 200. O ClamAV encerrou a conexão sem `PONG` e o loader descartável recusou a configuração antes da carga autenticada. A instrumentação de consultas e pool fica preparada com quatro conexões. As 240 respostas e seus quantis abaixo continuam vinculados à execução anterior.

## Recursos do aceite congelado

O processo ClamAV tinha cerca de 956 MiB de RSS e 90,3% de CPU após cinco minutos. A WSL reportou 2.640 MiB de memória total. No ensaio com os demais serviços, o Node no Windows falhou em alocação nativa. Aumentar a quota de CPU do scanner de 1,4 para 2 sem reiniciar o processo manteve a indisponibilidade observada. O teste isolado de bloqueio da aplicação foi possível após desligar o container. [ClamAV em Docker](https://docs.clamav.net/manual/Installing/Docker.html)

O cenário de leitura no formulário de recebíveis registrou dois HTTP 500 com Prisma P2028 no executor local com uma conexão. Com as quatro conexões previstas no bootstrap Linux da CI e um cliente sintético independente, a prova complementar integrou contrato, parcelas, pagamento e quitação nos dois viewports. A política de pool, latência sob carga e capacidade do scanner hospedado ainda dependem do ensaio operacional.

## Operação de entrega

O build corrigido passou no limite de JavaScript inicial com dez scripts e 253.653 bytes gzip diante do limite de 260.000. O lote de OCR ampliado registra latência por imagem e por variante no benchmark. A ausência de scanner pronto impediu nova medição integrada de upload e de geração. [Benchmark de OCR](BENCHMARK_OCR_E_IA.json)

## Medições da fase final

O build consolidado passou no limite versionado do JavaScript inicial, com 253.652 bytes gzip em dez scripts diante do limite de 260.000. O build intermediário desta fase mediu 252.749 bytes gzip. O valor histórico abaixo pertence à primeira candidata.

No corpus independente de OCR legível, a mediana foi 634 ms no pipeline original, 1.378 ms com pré-processamento geral e 674 ms com o pipeline seletivo adotado. A duração por imagem no pipeline seletivo variou de 241 a 6.546 ms. O ensaio completo atingiu 281.752 KiB de RSS. [Benchmark com medições por documento](BENCHMARK_OCR_E_IA.json)

A prova local de geração emitiu 12 arquivos, comparou conteúdo e preservou hashes por amostra. O processamento isolado de OCR e geração tem amostras sintéticas. O aceite de capacidade da API exige volume, concorrência, pool PostgreSQL, CPU, memória e quantis de uma stack com Auth, Storage e scanner.

Em Chromium sobre Windows e Supabase na WSL, as navegações abaixo usaram autenticação e API reais. A amostra é por abertura de aba e chega a seis requisições simultâneas. As 12 requisições do ensaio de membership retornaram 200, divididas em seis por viewport.

| Módulo     | Viewport | Requisições |  p50 API |   p95 API | Carga percebida |
| ---------- | -------: | ----------: | -------: | --------: | --------------: |
| Dashboard  |      360 |           5 | 30,31 ms |  62,19 ms |     1.293,48 ms |
| Clientes   |      360 |           2 | 36,23 ms |  37,32 ms |       851,23 ms |
| Financeiro |      360 |           4 | 74,01 ms |  88,04 ms |       886,21 ms |
| Despesas   |      360 |           6 | 88,81 ms | 113,47 ms |       631,89 ms |
| Dashboard  |     1440 |           5 | 30,42 ms |  43,95 ms |       727,21 ms |
| Clientes   |     1440 |           2 | 31,94 ms |  34,26 ms |       610,80 ms |
| Financeiro |     1440 |           6 | 95,36 ms | 134,75 ms |       830,50 ms |
| Documentos |     1440 |           4 | 50,21 ms |  56,59 ms |       607,04 ms |

`integrated-final/browser-navigation-metrics.json` preserva os pontos medidos. O rótulo do executor nesse arquivo vinha de uma constante que indicava Linux GitHub. O código passou a registrar a plataforma e o executor efetivos. O tamanho desta amostra ainda é insuficiente para p99, capacidade sustentada, uploads concorrentes, RTO e validação do pool hospedado.

O ensaio dirigido da API usou o pool local com quatro conexões e 20 ondas de seis leituras simultâneas por rota. Uma leitura por escritório aqueceu a rota antes da amostra. O critério para o ensaio foi zero status inesperado. A lista incluiu o volume sintético de 77 clientes em Cedro. A API respondeu HTTP 200 nas 240 requisições medidas.

| Rota                          | Escritórios               | Requisições |      p50 |       p95 |       p99 |
| ----------------------------- | ------------------------- | ----------: | -------: | --------: | --------: |
| `/clients?page=1&pageSize=25` | Aurora, Horizonte e Cedro |         120 | 81,92 ms | 240,03 ms | 447,46 ms |
| `/dashboard/summary`          | Aurora e Horizonte        |         120 | 72,18 ms |  97,20 ms |  99,56 ms |

Os quantis acima são da amostra local em `final-api-burst.json`. Faltam medições sustentadas por módulo, filas do pool, OCR concorrente, upload, download, geração e scheduler sob carga representativa. O ensaio não incluiu carga em ambiente hospedado.

## Referência da auditoria inicial

## Metas e amostras

O limite versionado para JavaScript inicial é 260.000 bytes gzip. O registro de novembro mediu 252.746 bytes. A meta provisória para a próxima execução integrada é erro inesperado zero e medição de p50, p95 e p99 por rota, com volume, concorrência, recursos e tempo de aquecimento explícitos. A amostra histórica por aba contém de 1 a 6 requisições. A aceitação de p99 depende de amostra maior.

Para o smoke local do HTML de produção, a meta provisória é 100 respostas HTTP 200, com p95 de até 250 ms e p99 de até 500 ms em cinco requisições simultâneas após aquecimento. O limiar de p95 dá aproximadamente três vezes a medição anterior documentada de 77 ms para acomodar o ambiente Windows do ensaio. A amostra usa a raiz pública e mede o tempo até o corpo da resposta.

O build local respondeu 100 de 100 requisições com HTTP 200. O HTML tinha 7.751 bytes. A latência foi p50 de 27,44 ms, p95 de 45,38 ms e p99 de 63,28 ms. O smoke cumpriu a meta provisória. Foi executado no servidor local do Playwright enquanto a suíte de navegador coexistia, sem chamadas de negócio. Evidência `local-web-performance.json`. O bundle final mediu 252.748 bytes gzip em nove scripts iniciais e passou no limite de 260.000.

| Cenário histórico | Viewport | Requisições |  p50 API |  p95 API | Carga percebida |
| ----------------- | -------- | ----------: | -------: | -------: | --------------: |
| Dashboard         | 360      |           4 | 12,46 ms | 16,49 ms |     1.012,26 ms |
| Clientes          | 360      |           2 | 15,98 ms | 19,34 ms |       819,70 ms |
| Financeiro        | 360      |           4 | 28,89 ms | 31,42 ms |       788,18 ms |
| Despesas          | 360      |           6 | 40,46 ms | 46,66 ms |       521,59 ms |
| Dashboard         | 1440     |           4 | 12,16 ms | 18,81 ms |       651,93 ms |
| Clientes          | 1440     |           2 | 20,08 ms | 59,72 ms |       624,60 ms |
| Financeiro        | 1440     |           6 | 26,68 ms | 31,01 ms |       627,98 ms |
| Documentos        | 1440     |           4 | 19,88 ms | 51,62 ms |       589,12 ms |

Fonte `integrated-metrics.json`, Chromium e Supabase local ao runner GitHub, sem simulação de API. Nenhum erro HTTP nas abas listadas. A leitura inicial sem autenticação registrou o 401 esperado. Esses números refletem o código e a massa de novembro. [Quality](https://github.com/steveejobs/controle-livio/actions/runs/45092197197)

O scanner da versão de novembro teve pico de 1.220.866.048 bytes com limite de 2 GiB, uma CPU e scratch de 512 MiB. O ciclo FreshClam e reinicialização passou. [Scanner deployment package](https://github.com/steveejobs/controle-livio/actions/runs/45092197283)

O relatório de extração registra latência e recursos por fixture local. Falta uma execução representativa com quantis, CPU/memória por serviço, filas do pool, volumes maiores, uploads/downloads, geradores e jobs. Os checks públicos foram pontuais. A carga hospedada exige autorização específica.
