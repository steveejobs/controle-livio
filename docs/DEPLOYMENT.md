# Publicação

A web, a API e o scanner são projetos Vercel do mesmo monorepo. Supabase é o destino persistente e não é recriado durante o deploy.

## Projetos

| Serviço     | Projeto                | Root Directory | Runtime             |
| ----------- | ---------------------- | -------------- | ------------------- |
| API NestJS  | controle-livio         | apps/api       | Node 24.x           |
| Web Next.js | controle-livio-web     | apps/web       | Node 24.x           |
| ClamAV HTTP | controle-livio-scanner | tools/scanner  | Container / Node 24 |

Requisitos do código: Node >=24.15 <25; homologação em 24.22.3. Habilite fontes externas à Root Directory. Build/install vêm dos respectivos `vercel.json`. A API usa preset NestJS, Fluid compute e região `cle1`; a web usa o adaptador Next.js nativo.

## Configuração

Cadastre valores no secret manager da Vercel. Não copie o `.env` local para o upload.

A API exige configuração coerente de Database/Supabase, ref e confirmação, ambiente staging/production, origens HTTPS, redirect Auth, bucket e scanner. A lista completa e os limites estão em `packages/shared/src/environment.ts`; `.env.example` documenta os nomes.

Para scanner, configure um dos transportes:

- `CLAMAV_HOST` em uma rede realmente privada e acessível à API.
- `CLAMAV_GATEWAY_URL` HTTPS e `CLAMAV_GATEWAY_TOKEN`, com certificado válido e autenticação.

Não exponha o TCP clamd publicamente. Veja [o gateway](../tools/scanner/README.md). Timeout, indisponibilidade ou veredito inválido devem bloquear o arquivo.

O proprietário confirmou infraestrutura somente Vercel e Supabase. O pacote
`tools/scanner/compose.yaml` inclui ClamAV/FreshClam, gateway e proxy HTTPS, mas
requer um host Docker próprio e não é uma implantação validada nessa infraestrutura.
A versão para [Container Runtime Vercel](https://vercel.com/docs/functions/runtimes/container)
usa `tools/scanner/Dockerfile.vercel` no projeto separado `controle-livio-scanner`,
na mesma conta. O serviço hospedado aceitou limpo, identificou EICAR e negou token
incorreto. A CI também aprovou FreshClam/reinicialização com limite de 2 GiB.
API, web e scanner foram promovidos e os aliases públicos conferidos.
Veja o [procedimento do scanner](../tools/scanner/README.md).
Não presumir outro servidor nem contratar hospedagem como consequência do deploy. O build Vercel
executa `release:environment` e falha se faltar configuração obrigatória, antes de
substituir a versão pública. Valores das credenciais não são impressos.

A web recebe somente `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Use a URL pública estável da API com `/v1`.

Segredos protegidos não são necessariamente exportáveis pelo CLI. Uma linha vazia no arquivo de `vercel env pull` não comprova segredo ausente no runtime; confira os metadados e valide o deployment.

## Gate local

```text
npm ci
npm run format:check
npm run lint
npm run release:check
npm run typecheck
npm test
npm run db:validate
npm run build
```

A CI deve validar também Auth/RLS/Storage, financeiro concorrente, navegador integrado, scanner, email de captura e recuperação descartável. Consulte [a homologação](HOMOLOGACAO_2026_11_22.md). Não executar testes de escrita com credenciais do banco compartilhado.

## Compatibilidade da interface de relatórios

A revisão financeira utiliza GET /v1/reports/:report/page, com paginação validada e exportação CSV integral na rota existente. Atualize e confira a API da mesma revisão antes de promover a web. O frontend novo depende dessa rota; a API preserva as rotas anteriores. Não aplicar migrations automaticamente durante o deploy.

## Sequência de fechamento desta revisão

O checkout local de trabalho deriva do commit `2c04612f03d3f734770e86cc4adc4a9cad25848d`. A integração Git e a publicação são manuais pelo proprietário; não executar deploy automático ou aplicar migrations a partir da instalação. A prova PostgreSQL nativa sintética passou para as políticas e a restauração, mas não substitui o gate integrado.

1. Conferir o patch/manifesto privado, incluindo o seletor de permissões individuais e o helper de acesso financeiro (arquivos novos). Registrar o commit da candidata na branch de trabalho e executar os workflows existentes no PR, sem promover a produção. Verificar previamente as configurações de deploy automático da Vercel.
2. Exigir Quality (aplicação, Supabase, financeiro e restore), Storage recovery e Scanner package aprovados no mesmo commit. Incluir o caso de permissões individuais com Auth/Data API reais e a prova de confidencialidade POR-001.
3. Conferir backup restaurável e destino antes da operação separada de banco. A leitura de 14/12/2026 encontrou 26 das 27 migrations aplicadas no ref persistente; falta `20261203100000_client_portal_confidentiality.sql`. Aplicação exige autorização específica e validação das políticas; não contornar guard de ambiente ou destino. Nunca restaurar sobre o banco do cliente para testar.
4. Após aprovação da candidata, integrar à main e publicar manualmente a API antes da web por causa da rota de relatórios paginados. Manter os deployments de rollback. Não trocar o scanner sem necessidade.
5. Validar o proprietário e a secretária de uma organização autorizada: convite, login, permissões individuais, agenda, cobrança, pagamento, documentos e assinatura. Confirmar recuperação por e-mail e entrega dos resumos de acesso nos horários escolhidos. O Cron existente usa despacho HMAC por minuto; não basta um status de execução SQL para afirmar que a notificação chegou. Não reconfigurar o Cron sem autorização específica.

A hospedagem gratuita continua sujeita aos limites e às condições de uso dos provedores; a prova técnica não concede licença de uso comercial. Sem contratação de infraestrutura adicional.

## Preparação e promoção

1. Registre a versão Git e os deployments atuais para rollback.
2. Selecione explicitamente o projeto API ou web ao trabalhar na raiz do monorepo; confira o project ID e a Root Directory.
3. Crie um deployment com ambiente Production sem trocar os domínios:

```text
vercel deploy --prod --skip-domain --yes
```

4. Aguarde build e verifique inicialização, `/v1/health/live`, `/v1/health/ready`, acesso sem login negado, web e compatibilidade de origens.
5. Valide upload limpo/infectado/indisponibilidade em uma organização de homologação autorizada, além de login, recuperação, navegação e isolamento.
6. Promova somente o deployment aprovado:

```text
vercel promote <deployment-url> --yes
```

O uso de `--skip-domain` e promoção posterior segue [a documentação Vercel](https://vercel.com/docs/cli/deploy). READY de build não comprova que a API iniciou nem que o scanner está acessível.

## Banco, email e agendamentos

Não aplicar migrations, reset ou seed como efeito do deploy. Mudanças de banco exigem procedimento próprio e confirmação de destino DEV; nunca restaurar sobre o projeto persistente.

Convite e recuperação dependem do SMTP/Supabase Auth e de redirects corretos. Entrega externa precisa de prova específica. Cron diário usa Bearer CRON_SECRET; dispatch de lembretes usa autenticação HMAC. Ativar scheduler ou limpeza Storage exige configuração e autorização próprias. Push depende de VAPID e dispositivo inscrito.

## Artefatos e rollback

`.vercelignore` exclui segredos locais, relatórios, documentação, caches e builds locais. Instalação limpa gera Prisma/metadados e os builds na Vercel. Preserve os assets documentais e OCR necessários.

Em falha de inicialização ou de fluxos críticos, mantenha o alias anterior. Se a promoção já ocorreu, reverta ao deployment anterior compatível; mudanças de banco não são revertidas automaticamente com o código.

## Estado atual

Publicação autorizada e efetivada em 22/11/2026. API, web e scanner chegaram a READY e foram promovidos aos domínios públicos. API live/ready 200, clients sem login 401, web/reset/worker 200 e CORS 204; o navegador real verificou o formulário em 360/1280 px sem overflow ou erros JavaScript. Identidades dos deployments e limites da homologação estão em [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md). A jornada autenticada com dados reais não foi executada nesta publicação; as jornadas completas de negócio usam CI isolada. Não desativar o scanner para contornar um gate futuro.

### Operações administrativas do Supabase

A identificação do destino usa o projeto confirmado e os hosts/usuários reais das URLs, não uma ocorrência textual da referência. O projeto que atende produção continua protegido mesmo quando um arquivo local o classifica como development. As ferramentas de conveniência não autorizam operações no projeto protegido, inclusive com ALLOW_PRODUCTION_MIGRATION. A aplicação nele exige procedimento separado, autorização explícita, backup verificado, conferência do delta e evidência de homologação.

Para um projeto isolado e autorizado, configure SUPABASE_LOCAL=false, SUPABASE_ENVIRONMENT, SUPABASE_PROJECT_REF, CONFIRM_SUPABASE_PROJECT_REF, SUPABASE_URL, DATABASE_URL e DIRECT_URL coerentes. DIRECT_URL deve usar a conexão de sessão (porta 5432), nunca a porta de transação. A preparação é `node tools/supabase/migrate.mjs` (dry-run); a aplicação, somente depois de autorizada, é `npm run db:migrate:deploy -- --confirm-project=<ref>`. Não há dependência de um vínculo CLI possivelmente desatualizado. Argumentos que substituem o destino são rejeitados. Os comandos locais legados ficam restritos ao loopback e não aceitam argumentos extras; não são parte da entrega e não devem ser executados sobre dados persistentes.
