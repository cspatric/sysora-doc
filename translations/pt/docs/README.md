# Documentação do Sysora {#sysora-documentation}

> O Sysora é uma **proposta** com uma parte construída: o agente observador v0.1. Estes documentos descrevem o design e as restrições pretendidos, e marcam o que existe. Sempre que um documento disser "vai" ou "deve", leia como uma intenção de design a ser validada. Somente esse agente está publicado, como pré-lançamentos no GitHub, no `ghcr.io` e no npm.

## Ordem de leitura {#reading-order}

1. [Visão](vision.md) — para que serve o Sysora, o que ele não é e a pergunta de pesquisa que precisa responder.
2. [Arquitetura](architecture.md) — os componentes, o que existe hoje, a rodada do agente e como um incidente flui pelo design.
3. [Observabilidade](observability.md) — o que é coletado, como e a que custo, com o catálogo de métricas do agente v0.1.
4. [Observadores](observers.md) — como detectores e modelos se encaixam no agente, como adicionar um e o formato do pacote de modelos.
5. [Modelos](models.md) — microagentes, níveis de modelos, o orçamento do host, treinamento e publicação.
6. [Modelos de terceiros](third-party-models.md) — revisão de licenças de modelos candidatos e como podem ser usados.
7. [Segurança](security.md) — níveis de autonomia, segurança da remediação e o modelo de ameaças.
8. [Distribuição](distribution.md) — canais de release, empacotamento e segurança da instalação.
9. [Roadmap](roadmap.md) — duas trilhas de marcos, o checklist da v0.1 e os critérios para considerar cada um concluído.
10. [Registros de decisão de arquitetura](adr/README.md) — as decisões por trás do design.

## As propostas de autonomia e de runtime de agentes {#the-autonomy-and-agent-runtime-proposals}

Propostas que aguardam aprovação. Elas levam o projeto de um observador a um sistema que investiga ambientes desconhecidos, raciocina com modelos de linguagem, propõe mudanças de código e, somente quando autorizado, age. Leia na ordem abaixo.

1. [Análise de lacunas](gap-analysis.md) — o que a v0.1 tem e o que falta frente à nova direção, com evidências, prioridades e uma auditoria de correção das métricas.
2. [Arquitetura de autonomia](autonomy.md) — percepção, representação, cognição e agência no host, com as invariantes que as ligam.
3. [Orçamentos](budgets.md) — o envelope de recursos e como ele é dividido e imposto.
4. [Runtime de agentes](agent-runtime.md) — provedores de modelos, o harness, o mecanismo de ferramentas, o Coder, o MCP e os dados de treinamento.
5. [Módulos](modules.md) — o mapa de crates, as camadas e as regras que mantêm o agente do host pequeno.
6. [Modelo de ameaças](threat-model.md) — ativos, adversários, ameaças, requisitos de segurança e os testes que os verificam.
7. [Plano de pesquisa](research-plan.md) — o benchmark, os baselines e os experimentos que decidem o que é distribuído.
8. [Trabalhos relacionados](related-work.md) — o que projetos comparáveis fazem e o que o Sysora precisa provar.
9. [Nome do projeto](naming.md) — disponibilidade do nome e o que mais o usa.

## Executando o agente v0.1 {#running-the-v01-agent}

Estes descrevem o que existe e são conferidos contra o código.

- [Configuração](configuration.md) — cada chave do `sysora.toml`, as regras padrão e como escrever as suas.
- [CLI](cli.md) — os comandos `sysora`, sua saída e seus códigos de saída.
- [Gravação e replay](recording.md) — o gravador, o formato do trace e o `sysora replay`, com o que custam e o que não cobrem.
- [Avaliação de um detector](evaluation.md) — como o `sysora-ml evaluate` pontua alertas contra uma linha do tempo de falhas, e o que ele nunca mostra como número.
- [Treinamento de um modelo](training.md) — como o `sysora-ml train` transforma execuções gravadas em um pacote de modelos e em um relatório, e o que o relatório não consegue mostrar.
- [Plano: treinamento dos primeiros modelos do host](model-training-plan.md) — a campanha do Lab a 10 segundos e o critério que um modelo precisava cumprir, executada com os desvios que o plano lista.
- [A ficha do `sysora-trained`](../models/sysora-trained/README.md) — os dados, os resultados e os limites do pacote que é distribuído.
- [Implantação](deployment.md) — systemd, Docker e Kubernetes, health probes, dimensionamento e os trade-offs de segurança dos mounts do host.
- [Publicação de versões](releasing.md) — como uma versão vai do `main` para o GitHub, o `ghcr.io` e o npm, e o que não pode ser desfeito.

O [README](../README.md) traz o início rápido, e o [CONTRIBUTING](../CONTRIBUTING.md) explica como compilar, testar e estender o código.

## Convenções usadas nestes documentos {#conventions-used-in-these-documents}

- **Target** — um objetivo a validar por medição. Nunca uma garantia.
- **Illustrative** — um exemplo para explicar um conceito. Não é um design final.
- **Conceptual** — uma interface ou comando que ainda não existe.
- **Verify** — um fato externo (licença, disponibilidade, revisão) que precisa ser checado antes de se confiar nele.

## Material de origem {#source-material}

Estes documentos derivam da especificação original em português, [Sysora.md](../Sysora.md). Se os dois algum dia divergirem, abra uma issue ou um ADR em vez de escolher um deles em silêncio.
