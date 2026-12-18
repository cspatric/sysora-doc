# 0001. Registrar as decisões de arquitetura {#0001-record-architecture-decisions}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Mantenedores do projeto

## Contexto {#context}

O Sysora é uma proposta grande, com forte componente de pesquisa e muitas questões em aberto: runtime de inferência, modelo base, estratégia de coleta, protocolo, licenciamento. A especificação pede expressamente que se registrem hipóteses, limitações e decisões, e que se evite declarar resultados sem testes e benchmarks reais. Sem um registro durável, a justificativa das decisões se perde e os mesmos debates se repetem.

## Decisão {#decision}

Vamos registrar cada decisão arquitetural significativa como um registro de decisão de arquitetura em `docs/adr/`, usando o formato de [template.md](template.md). Os ADRs são imutáveis depois de aceitos; as mudanças são feitas substituindo-os.

## Alternativas consideradas {#alternatives-considered}

- **Decisões apenas nas discussões de pull requests** — difíceis de achar depois e sem versionamento junto com a documentação.
- **Um único documento de design longo** — as decisões são editadas no próprio texto e o histórico se perde.

## Consequências {#consequences}

- **Positivo:** a justificativa pode ser encontrada e revisada; as questões em aberto ficam explícitas.
- **Negativo:** um pequeno overhead por decisão.
- **Desdobramentos:** escrever os ADRs iniciais listados no [roadmap](../roadmap.md).
