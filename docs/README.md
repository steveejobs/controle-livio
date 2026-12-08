# Documentação

## Produto e implementação

| Documento                            | Conteúdo                                  |
| ------------------------------------ | ----------------------------------------- |
| [Especificação](PRODUCT_SPEC.md)     | Escopo funcional e regras do produto      |
| [Arquitetura](ARCHITECTURE.md)       | Módulos, limites e fluxo de requisições   |
| [API](API.md)                        | Rotas e contratos                         |
| [Dados](DATA_MODEL.md)               | Entidades e integridade financeira        |
| [Supabase](SUPABASE_ARCHITECTURE.md) | Auth, Database, Storage, RLS e migrations |
| [Decisões](DECISIONS/)               | Decisões de arquitetura preservadas       |

## Desenvolvimento e operação

| Documento                                            | Conteúdo                                      |
| ---------------------------------------------------- | --------------------------------------------- |
| [Ambientes](ENVIRONMENTS.md)                         | Destinos permitidos, credenciais e isolamento |
| [Segurança](SECURITY.md)                             | Autenticação, permissões e proteção de dados  |
| [Publicação](DEPLOYMENT.md)                          | Build, configuração, verificação e promoção   |
| [Candidata de novembro](RELEASE_CANDIDATE.md)        | Registro da publicação anterior               |
| [Cobertura de QA](QA_COVERAGE.md)                    | Tipos de teste e execução                     |
| [Homologação de novembro](HOMOLOGACAO_2026_11_22.md) | Resultados da rodada anterior                 |
| [Performance](PERFORMANCE.md)                        | Métricas, bundle e interpretação              |
| [Infraestrutura](infra/)                             | Scanner, email, runtime e templates           |
| [Ferramentas](../tools/README.md)                    | Utilitários por domínio                       |

## Release 1.0

Os entregáveis operacionais ficam no diretório local de homologação `docs/homologacao/2026-12-01/`.

| Entregável                           | Conteúdo                                            |
| ------------------------------------ | --------------------------------------------------- |
| `RELATORIO_ACEITE_LIVIO_1_0.md`      | Aceites comprovados e pendências                    |
| `MATRIZ_FUNCIONAL_COMPLETA.csv`      | Critérios e evidências por capacidade               |
| `MANIFESTO_RELEASE_FINAL.json`       | Identidade, escopo e hashes das candidatas          |
| `RELATORIO_HOMOLOGACAO_HOSPEDADA.md` | Destinos, pré-requisitos e provas do ambiente       |
| `OPERACOES.md`                       | Operação, monitoramento e conservação de evidências |
| `RELATORIO_BACKUP_RESTORE.md`        | Backup, restauração e resultados de recuperação     |

Guarde evidências brutas em uma pasta privada autorizada. Registre no manual operacional a localização, a origem e os hashes das evidências preservadas.
