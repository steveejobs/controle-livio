# Jornadas de homologação

## 3 de dezembro de 2026 · Revalidação da release 1.0

O contrato sintético emitido pela candidata foi recuperado pela API autenticada. As duas versões baixadas conferiram com os SHA-256 persistidos. O PDF de duas páginas foi renderizado e inspecionado com acentuação, valores, parcela, margens e área de assinatura visíveis. A cláusula sétima continua na segunda página sem texto fora da área. O XML do DOCX abriu sem marcadores de template pendentes. A renderização no Word e a revisão jurídica profissional permanecem pendentes. A inspeção completa dos 20 passos hospedados aguarda Preview.


## 2 de dezembro de 2026 · Quadros de processos e OCR dirigido

O aceite chegou a **93/110**. A consulta exibiu casos sintéticos em Processos, CRM jurídico e comercial e Cobrança, com exclusão das categorias fora de cada quadro. A busca por referência retornou o caso exato e a ficha reabriu depois da recarga. Outro escritório obteve busca vazia e 404 no recurso. OCR dirigido nesta árvore. CIN completo, CNH completo, CPF completo.

A leitura final confirmou 26 migrations e 73 objetos originais por metadados. As duas intenções continuam vencidas e sem tentativas. O Cron de notificações permanece ativo na API anterior, com última conclusão observada em 2026-12-03T02:24:00.153Z. O agendamento de recuperação continua ausente.


## 2 de dezembro de 2026 · Inspeção funcional e candidata de 141 caminhos

A tree ativa é 41d30bc522036261bb214f5551b42f289428b397 de 141 caminhos, validada em http://localhost:3000 via npm run dev. O aceite passou de 82 para **91/110**, com 13 parciais, 6 sem execução de aceite e 0 bloqueadas. A tree de 134 caminhos permanece recuperável.

O Chromium limpo confirmou título de 7/15 telas a 360 px, 14/15 a 768 e 15/15 a 1440, sem overflow da página nas amostras. Sete medições móveis retiveram título anterior, Recebíveis a 360 expirou e a 768 retinha título anterior. A versão ativa passou na prova dirigida da busca a 360 px, filtros de pagamentos, relatórios e Agenda.

A inspeção independente verificou 18 artefatos históricos e 22 páginas PDF. Na nova emissão do contrato PF, DOCX passou no CRC, a cláusula sétima ficou junto do texto na p. 2 e cinco cópias assinadas foram preservadas. O original recebeu duas novas versões e outro escritório obteve 404. A renderização DOCX no Word e a sequência independente completa de 20 passos ficaram pendentes. No reteste de upload simultâneo, um pedido recebeu 201 e o outro, 503 upstream_http do scanner. A recarga, os hashes, a numeração e o isolamento passaram.


## 2 de dezembro de 2026 · Cadastro guiado e consultas na candidata ativa

A candidata de 134 caminhos continua ativa via `npm run dev`. O aceite passou de 58 para **82/110**, com 22 parciais, 6 sem execução e 0 bloqueadas.

A jornada assistida comprovou o cadastro, a cobrança de R$ 132,47, o vínculo de honorários, os três lembretes internos e a reabertura após recarga. Foi possível concluir com a etapa documental pendente. A autorização de outro escritório retornou 404.

A lista de equipe exibiu dados da organização correta. O filtro de busca da própria equipe permanece pendente. O filtro de datas da agenda passou, assim como a negativa do período incompleto e o isolamento. O filtro por tipo permaneceu pendente. A API de contratos filtrou por cliente e estado com isolamento. Filtros pela interface seguem pendentes. A consulta de pagamentos e o filtro por estado e cliente da API passaram. Filtros por período e estado pela interface continuam pendentes.


Perfil reatribuído no navegador a usuário QA ativo, com PATCH 200, reabertura e vínculo preservado. Papel duplicado recebeu 400 e outro escritório recebeu 404. Auditoria confirmou a mudança e a restauração dos papéis originais.

## 2 de dezembro de 2026 · Busca global e troca da candidata local

A busca global já enviava a seleção, mas o módulo de Clientes copiava o valor apenas na montagem. O módulo passou a receber a seleção do componente pai, e cada ficha usa sua identidade para manter o próprio estado. A regressão automatizada abriu duas fichas sucessivas. O Chromium testou o caso no ambiente isolado e em localhost:3000 após a troca. A API confirmou a ficha, comprovante financeiro CONFIRMED e acervo, além de 404 para outro escritório.

Evidências fechamento-nova-jornada-busca-134-isolada.json e fechamento-nova-jornada-busca-134-ativa.json.


## 2 de dezembro de 2026 · Portal, comprovantes e fechamento das pendências

O aceite passou de 58 para **80/110**, com 22 parciais, 8 sem execução de aceite e 0 bloqueadas. A tree 1ef4b24029a68c0604bbab819e69616e97f966f1 (133 caminhos) foi homologada em localhost:3000 com npm run dev, API localhost:3001/v1 e Supabase ioebcdpyrszokdyaoaqv. O rollback de 129 caminhos foi preservado.

A jornada de comprovante do portal passou pelo scanner e OCR real. R$ 33,34, data e identificador E2E coincidiram com a imagem sintética. CPF ausente não foi preenchido. O valor não foi baixado até confirmar pela interface da equipe. O PostgreSQL registrou uma alocação de 33,3400 e saldo de 66,6600, com auditoria. O reenvio do arquivo retornou 409 e o replay da confirmação não alterou a alocação. Outra organização recebeu 404 e o portal recebeu 403 ao tentar confirmação. O comprovante reabriu confirmado e o download teve o mesmo SHA-256.

O convite de portal usou a entrega por link. Foram confirmados callback e login reais, suspensão e reativação, redefinição de senha, escopo de documentos, mensagens e saldo entre vínculos sintéticos. As evidências estão ligadas por ID na matriz.

## 2 de dezembro de 2026 · Correção e regressão de pipelines

A desativação persistia, mas o editor perdia a etapa na recarga porque consultava a mesma lista filtrada do quadro. A administração passou a solicitar as etapas inativas sob permissão de gerenciamento. O quadro continua usando apenas etapas ativas. A inclusão de etapa usa a maior posição existente para evitar conflito com uma posição inativa.

A jornada isolada criou pipeline e etapas, confirmou a ordenação, desativou e reativou uma etapa após recarga e inseriu outra na posição 2. Validou 404 para escrita fora do escritório, 401 anônimo e ausência do pipeline na consulta administrativa estrangeira.

Evidências sanitizadas nos arquivos fechamento-pipelines-original-confirmacao.json, fechamento-pipelines-corrigido.json.


## 2 de dezembro de 2026 · Fechamento funcional por lotes

Web em http://localhost:3000 via npm run dev, API NestJS em http://localhost:3001/v1. A instância local foi retomada na mesma tree 41d44193119f371a2e1723548dba2b4a55617985 após as portas ficarem indisponíveis. Web, liveness e readiness responderam 200. O supabase ioebcdpyrszokdyaoaqv mantém 26 migrations e 73 objetos originais conferidos por metadados. O tar da versão anterior de 127 caminhos está preservado.

Os seis casos documentais foram reaproveitados com comparação de árvores. A verificação original na tree 5c595fff1a9a7612f6c074e4ca44d75e438b38dd registrou 6/6 pares pela API e pelo Chromium, assinatura e integridade. A diferença na tree final é restrita a dois arquivos de navegação. Um caso completo foi reexecutado na tree final. Convites, hashes, vigência configurada, listagem, reabertura e revogação foram exercitados em 41d44193119f371a2e1723548dba2b4a55617985.

Os roteiros percorreram movimentação, edição de prioridade, vínculos e arquivamento lógico de processo, mensagens da equipe, lembrete individual, filtros e paginação da auditoria. Os resultados cruzaram reabertura com negativas entre os escritórios sintéticos A e B. A nota interna reabriu na equipe e aguarda negativa via portal autenticado. Os artefatos sanitizados usam os nomes registrados na matriz.

O HTTP 500 de recebível teve request ID 168b9df6-dc94-4a34-ae86-59f3af32186b. O reteste preservou o contrato já gravado e concluiu o recebível e o pagamento USD. A causa do primeiro 500, a do HTTP 500 inicial do OCR e a do Prisma P2028 permanecem inconclusivas. A correlação registra rota sanitizada, status e request ID; duração da transação e espera por conexão individual ficaram sem medição nesses erros.


## 2 de dezembro de 2026 · Modelos PF/PJ com geração, histórico e assinatura reais

Os seis pares foram emitidos pela API e 6/6 foram emitidos, abertos na tela de versões, baixados e assinados no Chromium. O original permaneceu íntegro nos casos aprovados. Foram inspecionadas as seis primeiras páginas originais e as seis páginas de assinatura. A verificação de coordenadas abrangeu as oito páginas originais e as 14 assinadas. A primeira tentativa do roteiro parou na navegação até a ficha. O reteste pela busca global exercitou a mesma emissão pelo formulário real. A comparação completa pertence à tree 5c595fff1a9a7612f6c074e4ca44d75e438b38dd. A tree final altera somente dois arquivos web de navegação frente a essa prova. Um caso PF completo foi repetido na tree final depois da correção.

Os downloads DOCX e PDF mantiveram hash, metadados persistidos e versão original. O link assinado foi aceito com 200 e recusado com 400 após o vencimento de 300 s. O segundo escritório recebeu 404 em histórico e download, e a sessão anônima recebeu 401 no download.

A primeira emissão em novo cliente sintético criou o rascunho e o par indivisível com versões 1 e 2. A reabertura e os dois hashes foram confirmados.

DOC-004 · Histórico aberto no Chromium para os seis modelos e tipos, com DOCX e PDF, assinatura, hashes e negativa 404 de outro escritório.
DOC-005 · Download das versões na tela e hash conferido. URL assinada por 300 s retornou 200 e depois 400. Outro escritório recebeu 404 e a sessão anônima 401.
CORE-001 · Busca global abre cliente e processo pelo teclado. O caso vazio e a exclusão do processo na busca do outro escritório foram confirmados.

## 2 de dezembro de 2026 · Candidata de 127 caminhos na porta 3000

Antes da troca, o Chromium confirmou login, dashboard, criação de cliente 201, persistência no PostgreSQL, recarga, reabertura, isolamento 401 e invalidação da sessão 401 em outro escritório sintético. Após a troca, um segundo escritório passou em localhost:3000 com as mesmas pós-condições. A primeira espera automatizada pela ficha após o cadastro expirou. O cadastro já estava persistido. A abertura em uma sessão nova e após recarga retornou 200. A causa da primeira espera permanece em verificação.

Na porta 3000, CLI-007 passou com criação de contato via navegador (201), edição de função e e-mail e limpeza do telefone (200). Após recarga e reabertura da ficha, a interface e o PostgreSQL confirmaram os valores novos. A tentativa do outro escritório autenticado de editar o mesmo contato recebeu 404. O token da própria sessão recebeu 401 após logout.

Os três modelos em PF e PJ passaram na API da tree 01a11ba49683d295c6aee6e9883586502328f8d5. Os seis pares foram reabertos, baixados e assinados. Os 18 hashes dos downloads conferiram e os originais permaneceram intactos. Os contratos incluíram parcelas. Foram inspecionadas as seis primeiras páginas originais e as seis páginas de assinatura. A verificação de coordenadas cobriu as oito páginas originais e as 14 assinadas. A emissão retornou 201 em seis casos e a assinatura retornou 201 em seis casos. A medição e a inspeção pertencem à bancada API. Repetir as seis emissões pela interface segue pendente. A revisão profissional do conteúdo jurídico segue separada do ensaio técnico. [Desempenho](RELATORIO_DESEMPENHO.md)

## 2 de dezembro de 2026 · Agenda real e documentos em bancadas isoladas

Na tree de 127 caminhos, Chromium em npm run dev criou compromisso e prazo com 201, aplicou conclusão e cancelamento com 200, abriu as duas entradas após recarga e conferiu fuso, horários e local no PostgreSQL. O teste do período comprovou inclusão no dia selecionado e exclusão do dia seguinte. Uma audiência futura gerou três alertas pendentes de 60, 30 e 10 minutos para o usuário autorizado. O cancelamento retirou os três alertas dessa audiência. Nenhum deles foi enviado. O outro escritório recebeu 404 ao editar o compromisso.

Na tree de 125 caminhos, o endpoint usado pela ficha emitiu DOCX e PDF para os três modelos em PF e PJ. Os seis casos foram reabertos e assinados, com verificação do SHA-256 de 18 downloads e preservação dos originais. A emissão ficou entre 20,789 e 27,493 s, e a assinatura entre 19,210 e 23,708 s. A inspeção visual cobriu as seis primeiras páginas originais. A leitura estrutural validou seis DOCX e os limites de texto das oito páginas originais e 14 assinadas em PDF. Esta rodada documental foi executada pela API isolada. Os fluxos de OCR até reabertura e emissão pela interface permanecem pendentes nesta rodada.

A retomada da bancada com quatro conexões no pool local aprovou a jornada de edição e comentário em tarefas. O Chromium confirmou login, gravação, recarga e reabertura. PostgreSQL confirmou quatro alterações de histórico, autoria do comentário, descrição e prioridade preservadas. O segundo escritório recebeu HTTP 404 na leitura de comentários, edição e tentativa de comentar a tarefa. WORK-003, WORK-004 e WORK-005 passaram a aceite local integral, totalizando 23/110. O agendamento de lembrete passou com destinatário, horário e estado pendente confirmados no PostgreSQL. O lembrete reapareceu após recarga. A mesma tela ficou sem overflow horizontal em 360 e 768 px. A tentativa de agendamento pelo outro escritório recebeu 404. O job não foi acionado. A criação que retornou HTTP 500 com uma conexão passou com 201 no reteste. A classe Prisma daquele HTTP 500 permaneceu sem captura.

## Painel administrativo no Preview local

Na tree `186a58a6806f31016126f54a28fb5f544f1c490f`, o Chromium com API simulada verificou Storage privado acessível, varredura indisponível e execução registrada da recuperação. A jornada preservou paginação, decisão, conflito e largura responsiva em 1440 e 360 px. A primeira tentativa móvel expirou na navegação inicial. A repetição isolada com prazo de teste de 60 s passou com as mesmas asserções. Auth real, resposta da proteção Vercel, Storage hospedado e jornadas dos três escritórios aguardam o ambiente autorizado. [Hospedagem](RELATORIO_HOMOLOGACAO_HOSPEDADA.md)

## Retomada da execução final — 19h19

A identidade da candidata e os 96 blobs foram reconfirmados. A autorização de publicação do pacote atual já está registrada, mas a condição Supabase não foi comprovada. Sem destino Linux operacional autorizado e com o host sem capacidade disponível para a stack completa, nenhum novo teste integrado foi executado nesta retomada. OCR até persistência e reabertura, os três modelos PF/PJ até assinatura e as jornadas completas das três organizações continuam NOT_EXECUTED para esta tree. Os resultados anteriores mantêm sua proveniência explícita.

## Candidata reconciliada

O código dos testes financeiros incorpora os seletores de formulário e o cliente sintético independente que corrigiram as provas complementares. A versão escolhida é `06eab3e83167fcc00088254b42f3a3d201ebc1d5`. Os 45 cenários locais aprovados pertencem a essa tree e usam API simulada. O motor óptico foi reexecutado em dados sintéticos e os 12 arquivos gerados foram inspecionados localmente. As jornadas reais da tree anterior conservam seus identificadores. A suíte real completa desta versão continua pendente após esgotar o tempo de inicialização da bancada.

## Fechamento dirigido de lacunas

Cinco cenários na API e no PostgreSQL reais passaram na tree congelada. Cadastro PF conferiu qualificação civil, leitura e duplicidade com CPF válido, além das negativas de campo ausente, CPF inválido e outro tenant. Arquivamento negou o perfil de cliente e outro escritório, preservou o registro após as recusas e confirmou exclusão da lista ativa após a ação autorizada. Timeline confirmou etapas e reabertura idêntica, com 404 externo. A tarefa negou responsável externo sem inserir registro. A cobrança recusou soma de 99,99 para total de 100 e aceitou duas parcelas de 50, com moeda e valores persistidos.

As provas complementam as jornadas Chromium já vinculadas na matriz e fecharam `CLI-002`, `CLI-006`, `MAT-007`, `WORK-001` e `FIN-006`. O aceite local totaliza 15 capacidades. As execuções iniciais e as repetições foram preservadas.

## Jornadas da operação acelerada

Os testes de contrato, recebíveis e despesas agora limitam os seletores aos formulários corretos. A jornada de recebíveis cria um cliente sintético para cada viewport, preservando a asserção de lista vazia após a quitação. As jornadas de PF, processo e tarefa incluem rejeição de dados obrigatórios ausentes, CPF duplicado e vínculo de responsável ou destinatário de outro escritório.

A suíte da interface com API simulada passou em 45/45 na candidata de 96 caminhos. Ela inclui navegação em 360 e 1440 px, administração, tarefas, portal, pagamentos, assinatura e uma prova óptica com Tesseract real no navegador. O resultado local preserva o estado de aceite integrado da matriz.

Foi preservado o aceite de `DOC-002` obtido no Linux descartável para upload, auditoria, hash e recuperação do scanner. Na tentativa seguinte, PostgreSQL, Auth, Storage e Mailpit reportaram saúde isoladamente. A pressão de recursos tornou a API intermitente, impediu a inicialização da web e interrompeu a comunicação da WSL. A execução integrada dos testes atualizados e das jornadas de emissão e OCR continua pendente. [Matriz](MATRIZ_FUNCIONAL_COMPLETA.csv)

## Prova dirigida do scanner

O ClamAV no Linux respondeu ao PING em 113,3 segundos. O teste TCP aceitou conteúdo limpo e identificou a assinatura EICAR. Pela API, um PDF sintético contendo EICAR recebeu 422. A auditoria registrou `content_rejected`, a consulta confirmou zero documentos lógicos e a lista de objetos e impressões de metadados do bucket ficou igual. Com o mesmo código que retornou 503 na indisponibilidade anterior, o PDF limpo recebeu 201 e o download protegido retornou 200 com os mesmos bytes.

A suíte oficial de OCR recusou a execução fora de seu runner Linux do GitHub. Esse bloqueio foi registrado antes de qualquer interação com a interface. O primeiro ensaio dos modelos com massa reaproveitada retornou 503 e o Storage registrou buscas de objetos ausentes. A prova local dirige a nova emissão a cadastros sintéticos independentes.

## Aceite da candidata congelada

No Chromium com API, Auth, PostgreSQL e PostgREST descartáveis, oito dos dez casos selecionados do repositório passaram na tree `016dc0869c06ca0ce314636ac16e71398c858986`. Os casos aprovados incluem recorrência, reativação e conversão, atendimento PF e abertura de processo, tarefa atribuída com reabertura e navegação nas três organizações. As jornadas financeiras concluíram etapas preparatórias e pararam quando um seletor global encontrou seis controles com o mesmo rótulo. O resultado bruto do conjunto permanece preservado.

As provas complementares das duas jornadas financeiras passaram. A prova de despesas delimitou os campos ao formulário de quitação e confirmou aprovação por pessoa distinta, pagamento, auditoria e fluxo de caixa. Em recebíveis, a seleção de cliente registrou HTTP 500 com P2028 no pool padrão local. Com as quatro conexões da CI, o teste registrou quitação e saldo zero. O cliente reutilizado ainda tinha três recebíveis abertos de outras execuções, o que impedia a asserção de lista vazia. O ensaio com cliente novo, sem recebíveis anteriores, passou a jornada completa em 360 e 1440 px, incluindo duplicidade, valor excedente, quitação, reabertura e lista vazia. Os seletores e fixtures dessas provas são locais. A suíte oficial preserva os resultados originais.

Três verificações adicionais no Chromium real fecharam `CLI-001`, `CLI-003` e `AUTH-002`. A tela de busca trouxe a empresa gravada e exibiu estado vazio para termo ausente. O cadastro PJ verificou CNPJ, razão social, representante e CPF independente persistidos em PostgreSQL, recusa de duplicidade 409, escopo externo 404 e reabertura. O logout retornou 204 no Auth, recarga negada com 401 e reutilização do refresh negada com 400. [Matriz](MATRIZ_FUNCIONAL_COMPLETA.csv)

Os testes dependentes de scanner continuam separados. O PDF legítimo com scanner indisponível retornou 503 e deixou zero documentos lógicos e a mesma contagem de 73 objetos. Upload limpo, EICAR e recuperação após retorno devem ser repetidos com a candidata no runner Linux.

## Fase final

O Chromium aprovou os 45 cenários locais do build consolidado final desta fase, com API simulada. Os 43 cenários da primeira rodada foram repetidos. Dois cenários novos cobriram a seleção de organização em 360 e 1440 px. A reativação do cliente foi incorporada aos cenários de cadastro e contato.

A massa descartável inclui Aurora, Horizonte e Cedro. Cedro tem 77 cadastros e opera pelo perfil de secretaria na prova preparada. O conjunto integrado acrescenta navegação e isolamento dos três escritórios, revogação de sessão antiga e renovada, recorrência com notificações e conversão de oportunidade com preservação do histórico. A matriz de integridade operacional também verifica a reativação de cliente, o contato preservado e a emissão de uma sessão nova para o portal. O resultado de cada prova depende da execução com todos os serviços exigidos.

| Prova dirigida com Chromium e serviços reais | Resultado | Pós-condições                                                                                                                                                |
| -------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Aurora, Horizonte e Cedro                    | 3 PASS    | Login real, consulta da própria organização, negativa cruzada 404 e próxima página com a secretaria de Cedro.                                                |
| Conversão comercial                          | PASS      | Mesmo cliente e processo no pipeline jurídico, histórico acessível após reabertura, negativa cruzada e repetição sem duplicar trilha.                        |
| Recorrência                                  | PASS      | Série diária, nove avisos pendentes, pausa concorrente, retomada, alteração por ocorrência e futura e reabertura.                                            |
| Revogação e troca de escritório              | PASS      | Sessões antigas e renovadas negadas no vínculo reativado. Segundo vínculo válido, login novo, PostgREST, Storage, mudança de papel e seleção pelo navegador. |
| Arquivamento e reativação de cliente         | PASS      | Arquivo e reativação na interface, reabertura do mesmo cadastro, vínculo externo negado e sessões antigas do portal inválidas.                               |

O PostgreSQL e a API rodaram na stack descartável identificada no relatório de recuperação. A API varreu o PDF sintético da revogação usando o ClamAV 1.5.4 local. A inicialização padrão do scanner esgotou a memória do host. A execução dirigida iniciou um único daemon limitado, que respondeu `PING` e processou o PDF com as assinaturas incluídas na imagem oficial. O ciclo de atualização e a operação hospedada não foram exercitados nessa configuração.

O conjunto de regressões da aplicação aprovou 12 cenários na primeira rodada. O portal aprovou na repetição após atualizar o texto esperado da negativa, mantendo 401, o código `unauthorized` e a verificação de motivo. As provas exercitaram cliente e processo, contrato e parcelas, despesas, três negativas de upload, assinatura, tarefas, portal e os cinco perfis. O conjunto corrente tem 19 cenários integrados distintos com evidência de aprovação. A primeira execução foi preservada como prova parcial, incluindo o seletor de recorrência incorreto, a fixture de papel inexistente em Horizonte e a asserção antiga da mensagem do portal. O status da suíte integral depende dos gates específicos da CI, OCR, geradores e Recovery.

A chamada assinada ao dispatcher local comprovou entrega de um aviso de ocorrência, negativa 401 para assinatura inválida e deduplicação de duas chamadas concorrentes. Seis combinações de emissão e reemissão foram verificadas na API e no Storage, com quatro versões por combinação, preservação dos originais e negativa de leitura cruzada. Essas provas complementam a cobertura do navegador. A emissão a partir da prévia e assinatura na mesma jornada permanecem pendentes.

## Referência da auditoria inicial

A execução histórica integrada do Quality 45092197197 teve 17 cenários esperados, zero falhas, zero skipped, zero flaky e 190,38 s de duração. O navegador usou API, PostgreSQL, Auth, Storage e scanner da stack descartável. O conjunto focused repete seis casos. Fonte do run `7da4a69c137718ed5a8c9a1078f406ad37e24f79`. O relatório bruto permanece no artefato do workflow. [Quality](https://github.com/steveejobs/controle-livio/actions/runs/45092197197)

| Jornada da missão   | Provas históricas pertinentes                                                                                                                 | Cobertura ainda aberta na candidata                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Novo atendimento    | OCR Tesseract real, revisão, cadastro, reabertura, processo, responsável, contrato, pagamento parcial, upload e assinatura em casos distintos | Executar como uma jornada contínua, com variantes PF/PJ, geração e evidências de hashes                       |
| Cliente existente   | Reabertura de identidade, edição de estado de processo, tarefa atribuída e concluída                                                          | Documento adicional, edição parcial e reabertura com comentários e aviso na mesma jornada                     |
| Operação financeira | Contrato, parcelas, pagamento, comprovante, despesa com aprovação, fluxo de caixa, concorrência, estorno e rollback                           | Reexecutar nos relatórios multimoeda alterados e recalcular totais por gabarito                               |
| Cliente externo     | Portal, download privado, mensagem persistida, escopo por cliente e negação cruzada                                                           | Expandir três organizações e repetir condições que não foram executadas no Storage                            |
| Administração       | Cinco perfis, regras de tenant, auditoria, SMTP de captura e scripts operacionais                                                             | Papel criado via web, suspensão, sessão antiga após reativação, recuperação e configurações de infraestrutura |
| Falha e recuperação | 58 contratos de Recovery, recuperação independente, restore SQL/Auth/Storage e cleanup                                                        | Repetir em candidata consolidada, medir RTO/RPO e integrar scheduler e dependências operacionais              |

O material integrado contém pelo menos duas organizações operadas em sessões distintas. A massa solicitada de três organizações, com terceira estrutura e distribuição de volume representativa, ainda não foi executada nesta rodada. A composição das seis jornadas acima representa o critério final. Os cenários em composição parcial permanecem pendentes. [Recovery](https://github.com/steveejobs/controle-livio/actions/runs/45092197219)

As evidências visuais históricas de 360 e 1440 px, os traces e os resultados individuais foram recuperados no diretório privado da execução. Na candidata local, o Chromium executou 43 casos com API simulada. A primeira rodada aprovou 41 casos e falhou em dois seletores do cenário administrativo. Após ajustar o seletor ao papel acessível, os dois cenários passaram em 360 e 1440 px sobre o mesmo build. Os logs preservam a primeira rodada e a repetição. O aceite integrado exige que navegador, backend, banco e arquivos descartáveis sejam exercitados juntos.

O build foi repetido após atualizar a dependência transitiva de ferramentas. A comparação preservou os hashes dos 138 arquivos compilados JS/CSS avaliados entre a API e os chunks da web. A execução de navegador corresponde a esses artefatos.

## Operação de entrega

Na stack local retomada e na build congelada, o Chromium aprovou quatro dos cinco cenários dirigidos: recorrência com pausa, retomada, avisos e reabertura, e login, escopo e fronteira de cada uma das três organizações. São quatro reexecuções de cenários já inventariados. A prova de revogação chegou à preparação do PDF e recebeu HTTP 503 no upload com o ClamAV indisponível. O Chromium autenticou o administrador e abriu a ficha de cliente para geração documental. A primeira emissão recebeu HTTP 503 na etapa de scanner, antes de obter versões para assinar.

A captura de OCR até a gravação, a geração dos três modelos até a assinatura e as jornadas combinadas aguardam scanner pronto e execução na build corrigida. A instância PostgreSQL, Auth e Storage foi preservada no ambiente descartável encerrado. O relatório integral da retomada está no diretório privado em `delivery-integrated-directed/integrated-playwright-report.json`. Esse recorte não altera a contagem de capacidades integralmente homologadas.

Na build corrigida, a regressão local executou 45/45 cenários Chromium com API simulada. A amostra cobre revisão do OCR em 360, 390, 768 e 1440 px e inclui um caso com Tesseract real. A cobertura desta regressão é da interface.
