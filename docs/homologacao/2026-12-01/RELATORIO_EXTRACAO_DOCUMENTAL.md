# Extração documental do Lívio

## 2 de dezembro de 2026 · OCR na porta 3000 após a troca

A tree ativa 41d44193119f371a2e1723548dba2b4a55617985 revalidou RG em Chromium com scanner 204. A revisão preservou o valor manual, o cliente foi criado com 201, o original retornou 201, o hash no Storage conferiu e CPF, RG e nascimento reabriram após recarga. A duplicidade retornou 409, o outro escritório recebeu 401 e a sessão revogada recebeu 401.

Os resultados de 23/23 e 35/36 dos corpora continuam registrados. A regra mantém vazio o CPF com dígitos insuficientes. O primeiro HTTP 500 histórico continua sem request ID e sem causa comprovada.

## 2 de dezembro de 2026 · Verificação na candidata promovida localmente

A tree 01a11ba49683d295c6aee6e9883586502328f8d5 conserva o OCR que já passou na jornada de RG com revisão, cadastro 201, reabertura, original persistido com SHA-256 e duplicidade 409. O lote ampliado permanece em 23/23. O lote independente permanece em 35/36, sem invenções observadas nas amostras.

Em nova imagem sintética local, a varredura retornou 204 e a espera automatizada pelo campo CPF expirou. Essa tentativa ocorreu antes de enviar o cadastro e testa uma imagem adicional, fora das duas pontuações acima. O primeiro HTTP 500 histórico no POST de cadastro segue sem causa confirmada. A captura original preservou o status, sem request ID ou código Prisma. Retestes dirigidos e os cadastros manuais desta rodada retornaram 201. A API local agora grava request ID e classe sanitizada de falhas 5xx quando disponíveis. A reprodução isolada do Tesseract na nova amostra confirmou dez dígitos na linha CPF em vez de onze, inclusive na leitura adaptativa. O parser omitiu o valor. A amostra não foi enviada para cadastro. [Jornadas](RELATORIO_JORNADAS_E2E.md)

## 2 de dezembro de 2026 · RG até reabertura na proposta de 127 caminhos

O Chromium recebeu HTTP 204 na varredura e abriu a revisão em 32,459 s a partir do clique, incluindo scanner, carregamento e OCR. O nome digitado foi mantido quando a substituição foi recusada. Cadastro e anexo responderam 201. A recarga reabriu CPF, RG e nascimento no cadastro. PostgreSQL e Storage confirmaram o arquivo original por SHA-256. A tentativa duplicada retornou 409 e o banco manteve um único cliente. O primeiro envio de cadastro retornou 500, sem código do Prisma capturado. A mesma gravação isolada retornou 201 em 1,601 s e a jornada seguinte passou com outro RG sintético. A causa da primeira falha ainda está aberta.

A inspeção da omissão do órgão emissor constatou que o marcador apareceu no texto do OCR. A variante original produziu um valor diferente do gabarito e as variantes após correção da inclinação omitiram o campo. A saída adotada preservou a omissão. A revisão foi aceita em OCR-002. OCR-001 permanece parcial e requer CPF, CIN e CNH em jornadas individuais de navegador com persistência.

## 2 de dezembro de 2026 · Omissões localizadas no lote independente

A reexecução na fonte de 125 caminhos manteve **35/36 campos legíveis**, com recuperação de 97,22% e precisão de 100% entre campos preenchidos nesta amostra. O p95 do motor foi 1.750 ms. Incluindo a imagem com reflexo, passaram 37/39. O campo omitido legível foi órgão emissor em RG com correção de inclinação. O segundo foi o CPF sob reflexo. As duas omissões permanecem vazias para revisão humana. Nenhuma regra foi ajustada para a fixture. O ensaio integra reconhecimento e parsing. A jornada completa de scanner, revisão e reabertura continua pendente na nova rodada.

## 2 de dezembro de 2026 · Lote independente reexecutado

O parser da candidata de 125 caminhos reprocessou as 12 imagens sintéticas do lote independente já versionado. Nos exemplos legíveis acertou **35/36 campos (97,22%)**, com uma omissão. No conjunto que inclui a imagem com reflexo acertou **37/39 (94,87%)**, com duas omissões. A precisão foi de 100% entre os valores preenchidos nas amostras, com zero valores trocados ou inventados. O p50 foi 494 ms e o p95 1.659 ms no pipeline, sem varredura, revisão ou gravação. O lote ampliado anterior mantém 23/23. As provas anteriores de gravação e reabertura continuam vinculadas às respectivas candidatas. O reteste documental completo aguarda estabilidade do scanner.

## Medição da candidata reconciliada

O checkout exclusivo da tree `06eab3e83167fcc00088254b42f3a3d201ebc1d5` reexecutou o benchmark e o lote ampliado. Foram 23/23 campos legíveis corretos em seis imagens e 7/7 nos dois controles degradados do lote ampliado. O lote independente mediu 35/36, com uma omissão e zero trocas ou invenções. A mediana do pipeline adotado foi 739 ms no lote independente, com mínimo de 216 ms e máximo de 3.697 ms. Os quatro comprovantes de imagem, PDF nativo e digitalizado coincidiram com o gabarito. A comparação entre variantes e os resultados anteriores foram preservados.

Essas provas medem o motor e os parsers. A cadeia de revisão, persistência, reabertura e duplicidade na bancada completa permanece pendente para esta tree.

## Correção do RG inclinado na operação acelerada

O OCR em bloco e o modo automático mantinham confiança alta no RG sintético inclinado, mas omitiam o CPF e alteravam a capitalização do nome. A correção usa o CPF ausente após a segmentação como sinal para tentar corrigir a inclinação. O código preserva a seleção do modo automático quando ele recupera os campos e omite o CPF se duas leituras válidas discordarem.

Os 20 arquivos foram conferidos pelo SHA-256 de cada entrada. O lote ampliado passou de 21/23 para 23/23 campos legíveis corretos, com 7/7 nos controles degradados. O lote independente manteve 35/36, com uma omissão de órgão expedidor. Os dois lotes tiveram zero campos trocados ou inventados. O RG inclinado passou de 3/5 para 5/5. Foram aprovados 64 testes dirigidos da web e 75 da API de documentos.

No Windows com Node 24.22.3 e Tesseract aquecido, a mediana do OCR foi 741,5 ms e o p95 foi 2.082 ms para seis imagens legíveis do lote ampliado. No lote independente, dez imagens tiveram mediana de 591 ms e p95 de 2.008 ms. A evidência privada tem SHA-256 `671bbee090270fd0accd2f73393dd4e2bcb518c711416747cd15c4527c3f5040`. Os ensaios de revisão, gravação, reabertura e duplicidade em stack completa continuam sendo critérios de aceite.

A prova local de geração no mesmo Node aprovou seis combinações dos três modelos em PF e PJ. A inspeção dos 12 arquivos comparou conteúdo, CRC e XML dos DOCX e renderização dos PDFs em A4. Amostras dos três modelos foram abertas para inspeção visual. A evidência tem SHA-256 `52f0dda607b47b65d161d3b5e0d9eb5ae3e23741e85d3b9c933ba260833fb5b8`. A tentativa integrada anterior de emissão registrou HTTP 503 com `PROVIDER_UNAVAILABLE` em Storage. Emissão e reemissão até assinatura e download do assinado seguem pendentes.

## Aceite da candidata congelada

O preflight vinculou à tree `016dc0869c06ca0ce314636ac16e71398c858986` os lotes de 21/23 e 35/36. O RG inclinado ainda teve uma diferença de capitalização e um CPF omitido por dígito não reconhecido. O benchmark e os gabaritos permaneceram iguais. O ClamAV sem readiness impediu repetir a cadeia completa de CPF e CNH até persistência, reabertura e duplicidade. O teste de indisponibilidade da API comprovou 503 e ausência de persistência lógica do arquivo. [Jornadas](RELATORIO_JORNADAS_E2E.md)

## Operação de entrega

O novo lote independente de oito imagens sintéticas cobriu RG, CIN, CNH e CPF em PNG e JPEG, com dois layouts, inclinação, redução e reflexo. O pipeline congelado recuperou 18 de 23 campos legíveis. Três regressões reproduziram dois defeitos de parser: o título de comprovante da Receita caía na rejeição genérica e o campo `DOC. IDENTIDADE` da CNH ficava sem valor. O parser corrigido reconhece os dois títulos do comprovante, valida o número de inscrição e lê a identidade da CNH separadamente do número de registro da habilitação. A Receita identifica o campo numérico em seu modelo. [Modelo da Receita Federal](https://normas.receita.fazenda.gov.br/sijut2consulta/anexoOutros.action?idArquivoBinario=72465)

| Medida no novo lote                            | Candidata congelada | Candidata corrigida |
| ---------------------------------------------- | ------------------: | ------------------: |
| Campos legíveis recuperados exatamente         |       18/23 (78,3%) |       21/23 (91,3%) |
| Documentos legíveis com todos os campos exatos |                 3/6 |                 5/6 |
| Campos legíveis divergentes                    |                   1 |                   1 |
| Campos legíveis omitidos                       |                   4 |                   1 |
| Campos inventados                              |                   0 |                   0 |
| Campos recuperados nas duas imagens degradadas |                 7/7 |                 7/7 |

O RG inclinado restante teve uma divergência de capitalização no nome e um CPF ilegível para o motor, que devolveu um símbolo no lugar do último dígito. O parser omitiu o número inválido. A marca de 95% segue pendente neste lote. O lote anterior foi reexecutado no parser corrigido e manteve 35/36 campos legíveis, com zero divergências e zero invenções. A repetição do novo lote verificou as duas correções. O resultado corrigido precisa de outro lote independente para generalização.

O ensaio de cadastro por OCR no Chromium dependeu da inicialização do scanner. As tentativas com a base completa e com a base diária do ClamAV expiraram nesta retomada. A cadeia até a persistência e a reabertura do documento ficou pendente. O benchmark óptico mede sugestões e não mede gravações.

## Segunda execução em 01/12/2026

O scanner de identificação continua obrigatório antes do uso do Tesseract no navegador. A leitura em bloco é a primeira tentativa. Quando o texto sai ilegível ou apresenta CPF rotulado sem número válido, o fluxo tenta segmentação automática. Uma projeção de pixels estima a inclinação quando a leitura inicial é fraca. O fluxo também tenta rotações de quarto de volta ou meia volta em imagens que não forneceram um campo de identidade. A pessoa usuária revisa toda sugestão antes de aplicá-la.

Os parsers usam cabeçalhos e rótulos identificáveis. CIN aceita o rótulo conjunto de registro e CPF sem duplicar o número como RG. CNH aceita rótulos numerados de nome e nascimento. O cartão CPF aceita número de inscrição quando o cabeçalho identifica o tipo. CPF exige onze dígitos reconhecidos e verificadores válidos. Normalizar pontuação não repõe números ausentes. CPF ambíguo e valores conflitantes entre leituras ficam para conferência. Contrato, procuração, comprovante residencial e documento empresarial com os cabeçalhos testados não sugerem dados cadastrais.

### Dez omissões da referência

| Entrada            | Tipo | Campo           | Valor do gabarito       | Origem da omissão                                         | Resultado C |
| ------------------ | ---- | --------------- | ----------------------- | --------------------------------------------------------- | ----------- |
| `rg-rotate12`      | RG   | Nome            | PESSOA SINTETICA ARAUJO | Segmentação fragmentou as linhas inclinadas               | Correto     |
| `rg-rotate12`      | RG   | CPF             | 52998224725             | Segmentação fragmentou as linhas inclinadas               | Correto     |
| `rg-rotate12`      | RG   | RG              | MG-1234567              | Segmentação fragmentou as linhas inclinadas               | Correto     |
| `rg-rotate12`      | RG   | Órgão expedidor | SSP/MG                  | Segmentação fragmentou as linhas inclinadas               | Correto     |
| `rg-rotate12`      | RG   | Nascimento      | 1990-05-24              | Segmentação fragmentou as linhas inclinadas               | Correto     |
| `cin-rotate90`     | CIN  | Nome            | PESSOA SINTETICA DELTA  | Leitura em bloco percorreu as linhas na direção incorreta | Correto     |
| `cin-rotate90`     | CIN  | CPF             | 52998224725             | Leitura em bloco percorreu as linhas na direção incorreta | Correto     |
| `cin-rotate90`     | CIN  | Nascimento      | 1990-05-24              | Leitura em bloco percorreu as linhas na direção incorreta | Correto     |
| `rg-reflection`    | RG   | CPF             | 52998224725             | Reflexo ocultou parte dos dígitos                         | Omitido     |
| `rg-cropped-right` | RG   | Nome            | PESSOA SINTETICA ARAUJO | Recorte suprimiu o final do nome                          | Omitido     |

O JSON registra o texto bruto reconhecido, o resultado inicial do parser e a reavaliação de cada campo em `baselineOmissions`. Os valores da tabela são sintéticos. [Benchmark](BENCHMARK_OCR_E_IA.json)

### Comparação óptica

A usa o OCR original e o parser genérico. B usa as tentativas seletivas de segmentação e orientação com o parser genérico. C usa essas tentativas com parsers por tipo e validação de campos. As três alternativas operam localmente. D e E ficaram sem execução por indisponibilidade de modelo local autorizado e de um provedor externo aprovado.

| Conjunto                                           | Entradas legíveis ou de referência |     A |     B |     C |
| -------------------------------------------------- | ---------------------------------: | ----: | ----: | ----: |
| Desenvolvimento anterior, incluindo degradações    |                                 14 | 37/47 | 45/47 | 45/47 |
| Refinamento, usado para examinar falhas restantes  |                                 12 | 15/40 | 30/40 | 37/40 |
| Avaliação independente, sem ajuste após a execução |                                 10 | 16/36 | 27/36 | 35/36 |

No conjunto independente legível, C obteve **97,2% de recuperação**, 100% de precisão, 9/10 documentos exatamente corretos, uma omissão e zero trocas ou invenções. Nome, CPF, RG e nascimento acertaram todos os campos presentes. Órgão expedidor acertou 2/3. O caso com reflexo ficou em 2/3 campos e o CPF incompleto foi omitido. O comprovante residencial foi corretamente excluído da identificação pessoal. Os três controles empresariais e jurídicos do conjunto de refinamento também ficaram sem sugestão indevida.

Na amostra legível independente, a mediana foi 634 ms em A, 1.378 ms em B e 674 ms em C. C variou de 241 a 6.546 ms. A rodada inteira durou 227,4 s e atingiu 281.752 KiB de RSS. Os números correspondem à máquina Windows com Node 24.22.3. A recuperação de 95% está demonstrada para esse conjunto sintético específico. PDFs de identidade e processamento de imagens separadas da frente e do verso seguem fora do fluxo. Uma imagem contendo ambos os lados foi exercitada como composição sintética. [Tesseract sobre qualidade da imagem e segmentação](https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html)

Os quatro casos de comprovantes foram repetidos sobre o serviço compilado. Passaram PNG, texto nativo em duas páginas, PDF digitalizado e rejeição de PDF com quatro páginas. O benchmark mediu sugestões e extração local, com persistência e jornadas na stack real a verificar separadamente. As regressões dirigidas de identificação aprovaram 58 testes.

Em Chromium real, os módulos de reconhecimento e transformação do produto reproduziram o resultado de Node em **5/5** entradas servidas em loopback. CIN a −90° e CNH a 180° acionaram a rotação do navegador. RG e o controle residencial também coincidiram com o gabarito. O caso de reflexo repetiu a omissão do CPF. O ensaio executou o motor e o Canvas no navegador, com scanner, Auth e persistência fora desta prova.

Para repetir, compile a API e execute `node --import tsx tools/qa/document-acceptance-benchmark.mjs <diretório-novo>`. O script grava gabaritos, hashes, métodos e resultados por campo sem sobrescrever a execução anterior.

## Referência preservada da primeira execução

Execução de 1º de dezembro de 2026 em Windows x64 e Node 24.22.3. A base é `6eedd0f291c7509e225e5305b1ad112c7c3f1cf8`, com correções locais no parser. O JSON contém o hash do parser, o gabarito sintético, os resultados por campo e os hashes das entradas. [Benchmark](BENCHMARK_OCR_E_IA.json)

## Escopo observado

| Entrada                                                                                | Fluxo efetivo                                                                                                                                                  | Prova nesta execução                                                                                                                                                     |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RG antigo, CIN e CNH em JPG/PNG                                                        | Tesseract em português no navegador e parser determinístico comum. Sugere nome, CPF, RG, órgão expedidor e nascimento quando rotulados e reconhecíveis.        | 14 imagens no conjunto óptico, incluindo controles CPF. O conjunto usa cartelas sintéticas e variações de qualidade.                                                     |
| Cartão CPF                                                                             | O parser reconhece CPF válido rotulado, incluindo após o cabeçalho. Um dígito ilegível ou a ambiguidade entre dois candidatos distintos suprime a sugestão.    | CPF inválido omitido corretamente na imagem e cenários textuais de CPF válido e ambíguo exercitados.                                                                     |
| PDF selecionável, digitalizado ou multipágina de identidade                            | A captura de cadastro aceita JPG e PNG.                                                                                                                        | Dois PDFs sintéticos de duas páginas inventariados como entradas fora do contrato da captura.                                                                            |
| Comprovante financeiro em PNG, JPEG ou PDF                                             | Serviço local compilado usa PDF.js para texto nativo e Tesseract para imagens. O parser do comprovante sugere valor, datas e outros campos quando disponíveis. | PNG, PDF textual de duas páginas e PDF digitalizado reproduziram valor e data. PDF de quatro páginas retornou 422. JPEG consta do contrato e ficou fora da bateria nova. |
| Comprovante residencial, documento empresarial, contrato, procuração e peça processual | Arquivamento privado conforme formato e permissão. A captura cadastral tem suporte a campos de pessoa física.                                                  | Extração específica desses tipos, CNPJ e representante estão fora do contrato implementado e aguardam decisão explícita de escopo.                                       |
| QR, MRZ, código de barras de imagem e autenticidade do documento                       | Revisão humana do documento e dos valores extraídos.                                                                                                           | A bateria mede texto e campos. Verificação de autenticidade é uma capacidade distinta e permanece fora da prova.                                                         |

## Resultado óptico da identidade

O Tesseract reconheceu arquivos gerados a partir de gabaritos escritos independentemente, sem serviços externos. Os casos incluem JPG/PNG, baixa resolução, rotação de 12° e 90°, reflexo, desfoque, tarja e recorte. A entrada PNG corrompida foi recusada pelo motor. O script inclui 24 casos textuais para distinguir o parser da etapa óptica.

| Alternativa | Campos certos | Campos omitidos | Valores trocados | Invenções | Precisão | Recall | Documento exato | Tempo mínimo, mediano e máximo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| A, Tesseract e parser atuais | 37/47 | 10 | 0 | 0 | 100% | 78,7% | 10/14 | 138 / 613 / 3.433 ms |
| B, rotação por orientação, ampliação e contraste antes do mesmo OCR | 35/47 | 11 | 1 | 0 | 97,2% | 74,5% | 10/14 | 308 / 530 / 954 ms |

Precisão divide acertos pelas sugestões. Recall divide acertos pelos 47 campos presentes no gabarito. Documento exato exige acertar os cinco campos ou a ausência de cada um. As medições por imagem usam worker aquecido. A execução completa, incluindo a criação de arquivos e as leituras dos comprovantes, durou 28,3 s, com RSS máximo de 262.836 KiB e 21,33 s de CPU acumulada.

Na alternativa A, a rotação de 12° perdeu cinco campos, o CIN a 90° perdeu três, e reflexo e recorte ocultaram um campo cada. A confiança reportada chegou a 91 no recorte que omitiu o nome e 90 no reflexo que omitiu o CPF. A alternativa B recuperou o CIN a 90° e piorou outros documentos, incluindo uma troca de nome no RG inclinado. A entrada A foi preservada para o produto. A amostra é restrita e a taxa de acerto descreve esta execução.

As alternativas A e B executam localmente, sem custo variável de provedor. O custo da máquina depende do ambiente. O parser especializado de comprovantes foi medido com outro gabarito por tratar campos financeiros. Um parser especializado por tipo de identidade, IA documental e arquitetura híbrida seguem sem medição comparável. O benchmark registra `NOT_EXECUTED` para C, D e E. A evidência atual localiza perdas no reconhecimento de imagem degradada e não justifica um serviço de IA externo.

## Revisão e persistência

- Na captura de identidade, o navegador confere MIME e limite do arquivo, executa OCR e apresenta sugestões editáveis. Divergências contra valores já preenchidos pedem confirmação individual. A criação do cliente exige ação explícita. CPF com dois candidatos válidos distintos e data localizada após rótulo de expedição deixaram de ser sugeridos nos casos reproduzidos.
- A candidata envia o JPG ou PNG ao scanner do Lívio antes do OCR, com sessão de equipe, permissão `clients:create` e limites de upload. O scanner recebe o arquivo temporariamente e uma recusa interrompe a leitura. Após confirmação, a API verifica novamente o conteúdo e anexa o original privadamente com recuperação persistente. O gabarito do corpus mede a extração. O caminho novo de ponta a ponta ainda requer prova com scanner e Storage reais.
- O cadastro e o anexo de identidade são requisições separadas. Quando o cliente é salvo e o anexo falha, a interface informa a falha e indica o reenvio do arquivo pela ficha. A confirmação financeira tem um fluxo distinto, com scanner antes da extração e revisão que antecede a gravação no ledger.
- O benchmark executou motores e parsers. PostgreSQL, Auth, Storage, scanner real, captura por câmera, Safari/iOS e a jornada autenticada hospedada ficaram fora desta execução. A CI do código anterior tem uma jornada de OCR no navegador com persistência, revisão, reabertura e duplicidade. [Quality da referência](https://github.com/steveejobs/controle-livio/actions/runs/45092197197)

Para repetir em um diretório novo, compile a API e execute `node tools/qa/document-acceptance-benchmark.mjs <diretório-novo>` com o Node e as dependências do repositório. A ferramenta grava apenas documentos sintéticos, resultados e hashes no destino solicitado.
