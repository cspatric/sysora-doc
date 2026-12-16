# Documentação do Sysora {#sysora-documentation}

> O Sysora é uma **proposta** com uma parte construída: o agente observador v0.1. Estes documentos descrevem o design e as restrições pretendidos, e marcam o que existe. Sempre que um documento disser "will" ou "should", leia como uma intenção de design a ser validada. Somente esse agente está publicado, como o pré-lançamento `0.1.0-alpha.1`.

## Ordem de leitura {#reading-order}

1. [Vision](vision.md) — para que serve o Sysora, o que ele não é e a pergunta de pesquisa que precisa responder.
2. [Architecture](architecture.md) — os componentes, o que existe hoje, a rodada do agente e como um incidente flui pelo design.
3. [Observability](observability.md) — o que é coletado, como e a que custo, com o catálogo de métricas do agente v0.1.
4. [Observers](observers.md) — como detectores e modelos se encaixam no agente, como adicionar um e o formato do pacote de modelos.
5. [Models](models.md) — micro-agentes, camadas de modelos, o orçamento do host, treinamento e publicação.
6. [Third-party models](third-party-models.md) — revisão de licenças de modelos candidatos e como podem ser usados.
7. [Security](security.md) — níveis de autonomia, segurança da remediação e o modelo de ameaças.
8. [Distribution](distribution.md) — canais de release, empacotamento e segurança da instalação.
9. [Roadmap](roadmap.md) — duas trilhas de marcos, o checklist da v0.1 e os critérios para considerar cada um concluído.
10. [Architecture Decision Records](adr/README.md) — as decisões por trás do design.

## As propostas de autonomia e de runtime de agentes {#the-autonomy-and-agent-runtime-proposals}

Propostas que aguardam aprovação. Elas levam o projeto de um observador a um sistema que investiga ambientes desconhecidos, raciocina com modelos de linguagem, propõe mudanças de código e, somente quando autorizado, age. Leia na ordem abaixo.

1. [Gap analysis](gap-analysis.md) — o que a v0.1 tem e o que falta frente à nova direção, com evidências, prioridades e uma auditoria de correção das métricas.
2. [Autonomy architecture](autonomy.md) — percepção, representação, cognição e agência no host, com as invariantes que as ligam.
3. [Budgets](budgets.md) — o envelope de recursos e como ele é dividido e imposto.
4. [Agent runtime](agent-runtime.md) — provedores de modelos, o harness, o motor de ferramentas, o Coder, o MCP e os dados de treinamento.
5. [Modules](modules.md) — o mapa de crates, as camadas e as regras que mantêm o agente do host pequeno.
6. [Threat model](threat-model.md) — ativos, adversários, ameaças, requisitos de segurança e os testes que os verificam.
7. [Research plan](research-plan.md) — o benchmark, os baselines e os experimentos que decidem o que entra.
8. [Related work](related-work.md) — o que projetos comparáveis fazem e o que o Sysora precisa provar.
9. [Naming](naming.md) — disponibilidade do nome e o que mais o usa.
10. [Plan: training the first host models](model-training-plan.md) — uma campanha do Lab a 10 segundos com novas falhas de memória e de I/O, e o critério que um modelo precisa cumprir antes de ser distribuído.

## Executando o agente v0.1 {#running-the-v01-agent}

Estes descrevem o que existe e são conferidos contra o código.

- [Configuration](configuration.md) — cada chave do `sysora.toml`, as regras padrão e como escrever as suas.
- [CLI](cli.md) — os comandos `sysora`, sua saída e seus códigos de saída.
- [Recording and replay](recording.md) — o gravador, o formato do trace e o `sysora replay`, com o que custam e o que não cobrem.
- [Evaluating a detector](evaluation.md) — como o `sysora-ml evaluate` pontua alertas contra uma linha do tempo de falhas, e o que ele nunca mostra como número.
- [Training a model](training.md) — como o `sysora-ml train` transforma execuções gravadas em um pacote de modelos e em um relatório, e o que o relatório não consegue mostrar.
- [Deployment](deployment.md) — systemd, Docker e Kubernetes, health probes, dimensionamento e os trade-offs de segurança dos mounts do host.
- [Releasing](releasing.md) — como uma versão vai do `main` para o GitHub, o `ghcr.io` e o npm, e o que não pode ser desfeito.

O [README](../README.md) traz o início rápido, e o [CONTRIBUTING](../CONTRIBUTING.md) explica como compilar, testar e estender o código.

## Convenções usadas nestes documentos {#conventions-used-in-these-documents}

- **Target** (meta) — um objetivo a validar por medição. Nunca uma garantia.
- **Illustrative** (ilustrativo) — um exemplo para explicar um conceito. Não é um design final.
- **Conceptual** (conceitual) — uma interface ou comando que ainda não existe.
- **Verify** (verificar) — um fato externo (licença, disponibilidade, revisão) que precisa ser checado antes de se confiar nele.

## Material de origem {#source-material}

Estes documentos derivam da especificação original em português, [Sysora.md](../Sysora.md). Se os dois divergirem, abra uma issue ou um ADR em vez de escolher um deles em silêncio.
