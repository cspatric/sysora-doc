# Sysora

**Inteligência autônoma de infraestrutura para servidores Linux.**

> **Status: uma proposta com uma parte construída.** O agente observador por host, versão `0.1.0-alpha.1`, existe e roda, e seu pré-lançamento está no GitHub, no `ghcr.io` e no npm. Nada além dele existe: não há Hub, nem LLM, nem remediação, nem modelo treinado, e nada foi publicado no crates.io. Todo número de desempenho neste repositório é uma *meta* experimental, não um resultado. Veja [O que funciona hoje](#what-works-today) e [docs/roadmap.md](docs/roadmap.md) para saber o que está construído, o que está planejado e em que ordem.

O Sysora é uma plataforma de código aberto planejada, local-first e independente de nuvem, que transforma servidores Linux em uma rede de inteligência distribuída. Ela pretende observar hosts continuamente, prever falhas, diagnosticar causas raiz, propor e (quando explicitamente autorizada) executar remediações, verificar o resultado e comunicar incidentes — conectando sinais de infraestrutura ao código-fonte sem nunca alterar a produção de forma arbitrária.

Também pretende ser uma vitrine de engenharia aplicada: programação de sistemas, ML aplicado, treinamento de modelos, pipelines de big data, inferência local, segurança e pesquisa reprodutível. Explicitamente, **não** é um wrapper de LLM.

## O que funciona hoje {#what-works-today}

O agente observador v0.1 é um único binário Rust, `sysora`. Ele apenas lê o host. Três comandos escrevem, e só quando você os executa: `sysora init` escreve um arquivo de configuração depois que você o confirma, `sysora agent start` escreve o log do agente que ele inicia e `sysora models install` copia um pacote de modelos.

- **Coleta.** 13 coletores leem procfs, sysfs e cgroup v2, a cada 10 segundos por padrão: memória, vmstat, pressão, carga, uptime, CPU, sistemas de arquivos, discos, interfaces de rede, TCP, limites do kernel, cgroups e o próprio processo do agente. Eles produzem 82 métricas, listadas em [docs/observability.md](docs/observability.md#what-the-v01-agent-collects).
- **Detecta.** Detectores de limiar, previsão, anomalia e mudança, com 47 regras padrão, histerese e incidentes agrupados por domínio. As regras estão em [docs/configuration.md](docs/configuration.md#default-rules) e podem ser alteradas no arquivo de configuração.
- **Roda modelos pequenos como observadores.** Existem, e são testados com pesos sintéticos, um formato de pacote de modelos, um carregador que verifica um digest SHA-256 e um orçamento de memória, uma inferência em Rust puro e o observador de modelos. **Ainda não existe nenhum modelo treinado.** Um modelo ausente ou adulterado é rejeitado e o agente continua rodando ([docs/observers.md](docs/observers.md)).
- **Reporta.** Achados e incidentes saem como linhas JSON no stdout e, opcionalmente, em um arquivo rotativo. Os logs vão para o stderr. Um arquivo de status e o `sysora health` servem como probe de contêiner.
- **Sabe onde está rodando.** Detecta o provedor de nuvem, o orquestrador, o runtime de contêiner e a virtualização offline, sem chamar nenhum serviço de metadados. Um contêiner pode observar o seu nó por meio de mounts do host.
- **É configurado por um único arquivo TOML estrito.** Chaves desconhecidas são erros, e toda chave tem um valor padrão, exceto as poucas que a referência marca como obrigatórias, como o `kind` de um sink e a identidade de uma regra customizada ([docs/configuration.md](docs/configuration.md)). O `sysora init` escreve esse arquivo com uma configuração guiada, para as opções que existem hoje ([docs/cli.md](docs/cli.md#init)).
- **Tem arquivos de empacotamento.** Um `Dockerfile`, uma unit do systemd reforçada e um DaemonSet do Kubernetes estão no repositório, com workflows de CI e de release. O pré-lançamento `v0.1.0-alpha.1` tem binários estáticos para x86_64 e aarch64 e a imagem `ghcr.io/cspatric/sysora:0.1.0-alpha.1`. Os manifestos não foram executados em um cluster ([docs/deployment.md](docs/deployment.md)).

O agente não passou por benchmark. Uma primeira medição rápida em uma máquina, sem pacote de modelos e sem carga de trabalho, mostra cerca de 6 MiB de memória residente e 0,03% de um núcleo no intervalo padrão. A memória é 0,9 MiB a 1,3 MiB maior que a da v0.1 e não atinge a meta de 0,5 MiB do M0 ([docs/observability.md](docs/observability.md#the-probe-pool)). As metas para um host de 4 GB sob uma carga real ainda não foram medidas.

## O que ainda não existe {#what-does-not-exist-yet}

Tudo isto é Conceptual: o Hub, o transporte gRPC e mTLS, o Reasoner e qualquer LLM, a remediação, o mecanismo de políticas e o executor, a coleta por eBPF e journald, o reload da configuração via SIGHUP, os pesos de modelos treinados, os releases assinados, o Console e o SDK, e o Lab. O agente não trata o SIGHUP: o sinal o encerra na hora, então reinicie o agente para aplicar uma mudança na configuração. O [docs/roadmap.md](docs/roadmap.md) traz o checklist da v0.1 e os marcos seguintes.

## Início rápido {#quick-start}

Com Node 20 ou superior no Linux, instale o pré-lançamento pelo npm e verifique o host:

```console
$ npm install -g sysora@next
$ sysora version
$ sysora doctor
```

Este é um pré-lançamento, e `@next` instala a `0.1.0-alpha.1`. O npm não executa nenhum script de instalação, então nada é configurado quando o pacote é instalado, e o `sysora doctor` não faz nenhuma chamada de rede. Essa versão tem `sysora doctor`, `snapshot`, `run`, `status`, `health`, `config`, `models list`, `models verify`, `replay`, `trace` e `version`. Ela não tem `sysora init`, o menu da primeira execução, `sysora agent start`, `sysora stop`, `sysora incidents`, `sysora diagnose`, `sysora models install` nem `sysora completions`: esses comandos estão no repositório, então exigem um build a partir do código-fonte ou um pré-lançamento mais novo que a `0.1.0-alpha.1`. Com a `0.1.0-alpha.1` o agente roda com seus padrões embutidos, ou com um arquivo que você escreve à mão ([docs/configuration.md](docs/configuration.md)).

Para usar todos os comandos que o repositório tem hoje, compile a partir do código-fonte. Você precisa de Linux e de uma toolchain Rust na versão 1.88 ou superior. O `sysora init` faz algumas perguntas sobre o host e escreve um arquivo de configuração, e oferece apenas as opções que o agente lê hoje. Rode `sysora` sozinho em um terminal antes de existir qualquer arquivo de configuração, e ele abre um menu com a mesma configuração, uma verificação do host e a lista de comandos.

```console
$ git clone https://github.com/cspatric/sysora
$ cd sysora
$ cargo build --release -p sysora-cli
$ target/release/sysora init
$ target/release/sysora snapshot --match mem
$ target/release/sysora doctor
$ target/release/sysora run
```

- `sysora init` escreve o arquivo de configuração: `~/.config/sysora/sysora.toml` para um usuário comum, `/etc/sysora/sysora.toml` para o root. Todo comando encontra esse arquivo sem `--config`.
- `sysora snapshot` coleta duas vezes, com um segundo de intervalo, e imprime o que os coletores enxergam. `--match` mantém as métricas cujo nome começa com um prefixo.
- `sysora doctor` verifica a configuração, detecta o ambiente, executa cada coletor uma vez e examina o pacote de modelos, o arquivo de status e os sinks. Não faz nenhuma chamada de rede.
- `sysora run` inicia o agente e roda até você pressionar Ctrl-C. Os registros vão para o stdout e os logs para o stderr. Um host saudável não imprime nenhum registro.
- `sysora agent start` inicia o agente em segundo plano e retorna quando ele reportou o seu status. Ele se recusa, e não inicia nada, quando o usuário não pode escrever o arquivo de status. O `sysora status` mostra o que o agente reporta, e o `sysora stop` o encerra. A saída do agente vai para um arquivo de log no diretório de estado.
- `sysora diagnose` roda uma verificação curta do host sem um agente em execução e imprime o que os observadores encontraram. Não escreve nada.

Sem um arquivo de configuração, o agente escreve o arquivo de status em `/run/sysora/status.json`. Um usuário comum não pode escrever ali, então `run` avisa que os health probes vão falhar e segue em frente, e `agent start` sai com código 1 e não inicia nada. O arquivo que o `sysora init` escreve para um usuário comum aponta o arquivo de status para um diretório que o usuário possui. Para fazer o mesmo à mão, indique em um arquivo de configuração um arquivo onde ele possa escrever:

```toml
[status]
path = "/tmp/sysora-status.json"
```

Depois rode `sysora run --config sysora.toml` em um terminal e `sysora status --config sysora.toml` em outro. O [docs/cli.md](docs/cli.md) é a referência dos comandos.

**Binário do pré-lançamento.** O [release](https://github.com/cspatric/sysora/releases/tag/v0.1.0-alpha.1) tem um binário estático para x86_64 e um para aarch64. Baixe o tarball e o arquivo `.sha256`, confira com `sha256sum --check`, descompacte e rode `./sysora doctor` nesse diretório. O [docs/deployment.md](docs/deployment.md#bare-metal-or-vm-with-systemd) cobre a instalação com systemd.

**npm.** `npm install -g sysora@next` instala um launcher em Node e o binário estático para a CPU do host, x86_64 ou aarch64, e exige Node 20 ou superior. Use `@next` enquanto toda versão for um pré-lançamento. Ele não executa nenhum script de instalação, então a instalação não configura nada. O launcher fica residente ao lado do binário, então rode o binário nativo como serviço ([docs/distribution.md](docs/distribution.md#binaries-and-npm)).

**Docker.** `docker pull ghcr.io/cspatric/sysora:0.1.0-alpha.1` baixa a imagem do pré-lançamento, e `make docker` constrói `ghcr.io/cspatric/sysora:dev`. O [docs/deployment.md](docs/deployment.md#containers-with-docker) mostra como executá-la somente leitura e como observar o host a partir de um contêiner.

**Kubernetes.** `deploy/kubernetes/` traz um DaemonSet que observa cada nó, com um kustomization que aponta para a imagem do pré-lançamento. Rode `kubectl apply -k deploy/kubernetes`. Leia antes [os trade-offs de segurança dos mounts do host](docs/deployment.md#security-trade-offs-of-host-mounts).

**systemd.** `deploy/systemd/sysora.service` executa `sysora run` com hardening. O [docs/deployment.md](docs/deployment.md#bare-metal-or-vm-with-systemd) lista os passos de instalação.

## Princípios centrais {#core-principles}

- **Rust no runtime.** Daemon, CLI, coleta, processamento, gateway, orquestração e segurança são Rust. Python é usado apenas para preparação de dados, treinamento, avaliação e exportação de modelos. O SDK npm pode conter uma camada mínima de JS/TS.
- **Autocontido.** Não é necessário Grafana, Prometheus, OpenTelemetry Collector, Loki, Kafka nem serviço de nuvem. O Sysora coleta, armazena, detecta e mostra incidentes por conta própria ([ADR 0003](docs/adr/0003-self-contained-observability-stack.md)).
- **OpenTelemetry é opcional.** Instalar o Sysora deve gerar valor sem instrumentar aplicações.
- **Nenhum LLM obrigatório por host.** Um único modelo central compartilhado (por exemplo, um modelo quantizado de ~4B), um endpoint próprio ou uma API externa opcional. O Sysora também funciona sem nenhum LLM.
- **Modelos pequenos incluídos.** A instalação traz todos os modelos pequenos e funciona offline desde a primeira execução. A única configuração relacionada a modelos é conectar o modelo grande opcional ([ADR 0006](docs/adr/0006-ship-small-models-with-the-install.md)). Ainda não existe nenhum modelo treinado, então a instalação carrega um diretório de modelos vazio.
- **Agente local leve**, inclusive em hosts Ubuntu com 4 GB de RAM. As aplicações nunca dependem do agente para funcionar. As metas de consumo foram validadas até agora apenas por uma primeira medição rápida ([docs/observability.md](docs/observability.md#first-measurement)).
- **Modelos são observadores.** Um modelo implementa a mesma trait `Observer` dos detectores estatísticos e roda no mesmo pipeline, então um modelo com falha não derruba o agente ([ADR 0007](docs/adr/0007-models-and-detectors-as-observers.md)).
- **Nenhum envio de dados para fora por padrão.** O agente v0.1 não faz nenhuma chamada de rede.
- **Autonomia progressiva.** Ações tipadas, privilégio mínimo, auditoria e aprovação humana para ações de alto risco. O nível padrão é somente observar, e a v0.1 não tem nenhuma ação a aprovar.

## Arquitetura em resumo {#architecture-at-a-glance}

```mermaid
flowchart TD
  A[Linux / applications / containers] --> B[Sysora Agent - Rust]
  B --> C[Normalization, aggregation, ring buffer]
  C --> D[Micro-agents: ML and statistics]
  D --> E[Structured incident]
  E --> F[Sysora Hub: gateway and correlation]
  F --> G[Investigation orchestrator]
  G --> H[Central local LLM or optional API]
  H --> I[Typed action plan]
  I --> J[Independent policy engine]
  J --> K[Restricted executor or code sandbox]
  K --> L[Verification, audit, notification]
  L --> M[Dataset of validated experiences]
```

O agente v0.1 implementa a parte que vai do host até o incidente estruturado e escreve o incidente como um registro. O Hub e tudo o que vem depois são Conceptual. Os detalhes estão em [docs/architecture.md](docs/architecture.md), e a rodada que o agente executa em [A rodada do agente](docs/architecture.md#the-agent-round).

## Linha de comando {#command-line}

Estes comandos existem. O [docs/cli.md](docs/cli.md) traz as opções, a saída e os códigos de saída.

| Comando | O que faz |
|---|---|
| `sysora init` | Cria um arquivo de configuração com uma configuração guiada |
| `sysora` | Sem argumento, em um terminal, antes de existir qualquer arquivo de configuração: um menu para configurar, verificar o host ou listar os comandos. Caso contrário, imprime a ajuda |
| `sysora agent start` | Inicia o agente em segundo plano e espera até ele reportar |
| `sysora agent stop`, `sysora stop` | Pede ao agente que pare e espera até ele parar |
| `sysora run` | Executa o agente até SIGINT ou SIGTERM |
| `sysora snapshot` | Coleta duas vezes e imprime o que os coletores enxergam |
| `sysora status` | Imprime o arquivo de status de um agente em execução |
| `sysora incidents` | Lista os incidentes que o agente abriu, ou mostra um em detalhe |
| `sysora diagnose` | Roda uma verificação curta deste host e imprime o que os observadores encontram |
| `sysora health` | Probe para contêineres e Kubernetes |
| `sysora doctor` | Verifica a configuração, o host e o pacote de modelos |
| `sysora config check`, `sysora config show` | Valida a configuração, ou imprime a configuração efetiva |
| `sysora models list`, `sysora models verify` | Lista os modelos do pacote, ou verifica seus digests |
| `sysora models install` | Verifica um pacote em um diretório e o copia para o diretório de modelos |
| `sysora replay` | Executa a análise de novo sobre um trace gravado |
| `sysora trace` | Resume um trace gravado |
| `sysora completions` | Imprime o script de completion do bash, elvish, fish, PowerShell ou zsh |
| `sysora version` | Imprime a versão e o alvo de build |

`sysora agent start`, `sysora stop`, `sysora status` e `sysora health` encontram o agente pelo arquivo de status, então precisam de `[status] enabled = true`, que é o padrão. `sysora init`, o menu, `sysora agent start`, `sysora stop`, `sysora incidents`, `sysora diagnose`, `sysora models install` e `sysora completions` não estão nos binários da `0.1.0-alpha.1`.

### CLI planejada (conceitual — ainda não existe) {#planned-cli-conceptual--does-not-exist-yet}

```bash
sysora models pull reasoner-4b
sysora hub start
sysora predict
```

- `sysora models pull reasoner-4b` não existe porque o projeto ainda não tem um registro de modelos nem uma pilha de download. O `sysora models install` copia um pacote que você já tem.
- `sysora hub start` não existe porque não há Hub.
- `sysora predict` não existe porque uma previsão precisa de um histórico do host, e um comando que inicia um processo novo não tem nenhum. O detector de previsão roda dentro do agente, que guarda esse histórico.

## Mapa de crates {#crate-map}

| Crate | Caminho | Papel |
|---|---|---|
| `sysora-telemetry` | [crates/telemetry](crates/telemetry/README.md) | Amostras, métricas, rótulos, chaves de série e timestamps |
| `sysora-event-engine` | [crates/event-engine](crates/event-engine/README.md) | O armazenamento limitado de séries, janelas e tendências |
| `sysora-host` | [crates/host](crates/host/README.md) | `HostPaths`, para que um contêiner possa observar o seu nó |
| `sysora-cloud` | [crates/cloud](crates/cloud/README.md) | Detecção offline de provedor, orquestrador, runtime de contêiner e virtualização |
| `sysora-collectors` | [crates/collectors](crates/collectors/README.md) | Os 13 coletores e o catálogo de métricas |
| `sysora-models` | [crates/models](crates/models/README.md) | O formato do pacote de modelos, verificações de integridade, orçamento de memória e inferência |
| `sysora-observers` | [crates/observers](crates/observers/README.md) | A trait `Observer`, o pipeline, os detectores, o observador de modelos, os incidentes e as regras padrão |
| `sysora-agent` | [crates/agent](crates/agent/README.md) | O loop, a configuração, os sinks e o arquivo de status |
| `sysora-prompt` | [crates/prompt](crates/prompt/README.md) | Prompts de terminal, um spinner e uma tela virtual para testes |
| `sysora-cli` | [crates/cli](crates/cli/README.md) | O binário `sysora` |
| `sysora-ml` | [ml](ml/README.md) | Ferramentas Python que constroem e verificam pacotes de modelos, avaliam detectores sobre execuções gravadas e treinam modelos pequenos. Nenhum modelo treinado é distribuído |

`deploy/` guarda a unit do systemd, as configurações de exemplo e os manifestos do Kubernetes. `packages/npm/` guarda o launcher npm e os scripts que preparam e publicam os pacotes npm ([packages/npm](packages/npm/README.md)).

## Documentação {#documentation}

| Documento | Conteúdo |
|---|---|
| [docs/vision.md](docs/vision.md) | Objetivos, não objetivos, princípios e a pergunta central de pesquisa |
| [docs/architecture.md](docs/architecture.md) | Componentes, o que existe hoje, a rodada do agente, Hub, escala e comportamento em falhas |
| [docs/observability.md](docs/observability.md) | Fontes de dados, o catálogo de métricas do agente v0.1, o pipeline de eventos e a observabilidade adaptativa |
| [docs/observers.md](docs/observers.md) | Como detectores e modelos se encaixam no agente, incidentes, registros e o formato do pacote de modelos |
| [docs/models.md](docs/models.md) | Micro-agentes, camadas de modelos, o orçamento de 100 MB por host, treinamento e publicação |
| [docs/third-party-models.md](docs/third-party-models.md) | Revisão de licenças de modelos candidatos de terceiros, revisões fixadas e padrões de uso |
| [docs/configuration.md](docs/configuration.md) | Cada chave do `sysora.toml`, as regras padrão e regras customizadas |
| [docs/recording.md](docs/recording.md) | O gravador, o formato do trace e o `sysora replay` |
| [docs/evaluation.md](docs/evaluation.md) | Como pontuar um detector sobre uma execução gravada, com o baseline B1 |
| [docs/cli.md](docs/cli.md) | Os comandos `sysora`, sua saída e códigos de saída |
| [docs/deployment.md](docs/deployment.md) | systemd, Docker e Kubernetes, probes, dimensionamento e trade-offs dos mounts do host |
| [docs/security.md](docs/security.md) | Níveis de autonomia, segurança da remediação, modelo de ameaças e privacidade |
| [docs/distribution.md](docs/distribution.md) | Canais de release, empacotamento, proposta de licença e segurança da instalação |
| [docs/roadmap.md](docs/roadmap.md) | Duas trilhas de marcos com experimentos, critérios de aceite e orçamentos, e o checklist da v0.1 |
| [docs/gap-analysis.md](docs/gap-analysis.md) | O que a v0.1 tem e o que falta frente à direção de autonomia e runtime de agentes, e uma auditoria de correção das métricas |
| [docs/autonomy.md](docs/autonomy.md) | Percepção, entidades e o grafo de conhecimento, agentes do host e percepção ativa |
| [docs/budgets.md](docs/budgets.md) | O envelope de recursos, as classes de custo das fontes e o governador |
| [docs/agent-runtime.md](docs/agent-runtime.md) | Provedores de modelos, o harness, as ferramentas, o Coder, o MCP e o treinamento por trajetórias |
| [docs/modules.md](docs/modules.md) | O mapa de crates, as camadas e as regras de dependência que mantêm o agente do host pequeno |
| [docs/threat-model.md](docs/threat-model.md) | Ativos, adversários, ameaças, requisitos de segurança e testes de segurança |
| [docs/research-plan.md](docs/research-plan.md) | O benchmark, os baselines e os experimentos, com datasets e modelos de referência |
| [docs/related-work.md](docs/related-work.md) | O que projetos comparáveis fazem e o que o Sysora precisa provar |
| [docs/naming.md](docs/naming.md) | Disponibilidade do nome Sysora em registries, no GitHub e em domínios |
| [docs/adr/](docs/adr/README.md) | Architecture Decision Records |
| [SECURITY.md](SECURITY.md) | Como reportar uma vulnerabilidade |
| [CHANGELOG.md](CHANGELOG.md) | O que mudou |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Convenções de desenvolvimento, commits e documentação |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Como esperamos que as pessoas se comportem no projeto, e como reportar um problema |

A especificação original (em português) da qual estes documentos derivam está em [Sysora.md](Sysora.md).

## Pontos em aberto {#open-items}

- O nome **Sysora** foi pesquisado em registries, no GitHub e em domínios em 2026-12-11 ([naming](docs/naming.md)). Os nomes nos registries estão livres, o nome de conta no GitHub e os domínios comuns estão ocupados, outros produtos usam o nome, e nenhuma busca de marca foi feita.
- O código e a documentação do próprio Sysora são licenciados sob Apache-2.0 ([LICENSE](LICENSE), [ADR 0005](docs/adr/0005-single-monorepo-under-apache-2-0.md)). As licenças de dependências, modelos e datasets **ainda não** foram revisadas e precisam ser antes de um release. O `deny.toml` verifica as licenças das dependências Rust no CI.
- Modelos candidatos e datasets externos precisam ter suas licenças e revisões atuais verificadas antes do uso. Uma primeira checagem de metadados está em [modelos de terceiros](docs/third-party-models.md#additions-of-2026-12-11) e no [plano de pesquisa](docs/research-plan.md#datasets-and-reference-models).
