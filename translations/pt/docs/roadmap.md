# Roadmap {#roadmap}

> Proposta. Os marcos estão ordenados por dependência, não por data, e nenhum marco está concluído enquanto seus critérios de aceitação não forem atendidos com **testes e benchmarks reais**. A v0.1 está construída. O formato do pacote de modelos, planejado para a v0.2, foi construído antes do previsto para que os modelos se encaixem no agente como observadores. Todo o resto abaixo é um plano que aguarda aprovação. Os motivos de cada item estão na [análise de lacunas](gap-analysis.md).

## Regra orientadora {#guiding-rule}

Trate a especificação como visão e restrições, **não** como uma instrução para construir tudo de uma vez. Cada marco diz no que se apoia, qual experimento o avalia, o que precisa alcançar para ser considerado concluído e quanto pode custar em CPU e memória. Um marco cujo experimento falha é reduzido, torna-se opt-in ou é descartado, e o resultado negativo é publicado. O critério de sucesso principal é o do [plano de pesquisa](research-plan.md#principles): entender e investigar ambientes que o sistema nunca viu, com overhead mínimo e dependência mínima de um modelo grande.

## Como o roadmap está organizado {#how-the-roadmap-is-organized}

Duas trilhas correm em paralelo e se encontram no Hub.

- **Trilha do host, de M0 a M10.** O agente por host: dados honestos, agendamento e orçamentos, percepção, entidades, features e modelos, investigação e o Hub.
- **Trilha de inteligência, de I0 a I9.** A parte que raciocina com modelos de linguagem, escreve código e, quando autorizada, age: provedores, o harness, ferramentas e política, o Reasoner, inteligência de código, o sandbox, o Coder, o MCP, treinamento e remediação tipada.

Cada marco abaixo tem os mesmos campos.

| Campo | Significado |
|---|---|
| Entrega | O que passa a existir depois |
| Reutiliza | O que da v0.1 ou de um marco anterior serve de base, para que código que já funciona não seja reescrito |
| Avaliado por | Os experimentos do [plano de pesquisa](research-plan.md#experiments) |
| Aceitação | O que precisa ser verdade. Um número marcado como *target* é uma proposta a validar |
| Orçamento | Quanto pode custar, em relação aos [orçamentos](budgets.md) |
| Fecha | As lacunas da [análise de lacunas](gap-analysis.md) |

```mermaid
flowchart LR
  subgraph HOST["Trilha do host"]
    M0["M0 Dados honestos"] --> M8a["M8a Gravador, replay, Lab"]
    M0 --> M1["M1 Governor e agendamentos"]
    M1 --> M2["M2 Processos, cgroups, identidade"]
    M2 --> M3["M3 Armazenamento e memória em profundidade"]
    M3 --> M4["M4 Rede, log do kernel, units"]
    M4 --> M5["M5 Fontes orientadas a eventos"]
    M2 --> M6["M6 Grafo de conhecimento"]
    M8a --> M7["M7 Features e inferência"]
    M7 --> M8b["M8b Datasets e treinamento"]
    M5 --> M9["M9 Agentes do host e probes"]
    M6 --> M9
    M9 --> M10["M10 Hub e escalada"]
  end
  subgraph INTEL["Trilha de inteligência"]
    I0["I0 Provedores e init"] --> I1["I1 Núcleo do harness"]
    I1 --> I2["I2 Ferramentas, concessões, política"]
    I2 --> I3["I3 Reasoner"]
    I2 --> I4["I4 Inteligência de código"]
    I2 --> I5["I5 Sandbox"]
    I4 --> I6["I6 Coder"]
    I5 --> I6
    I2 --> I7["I7 Servidor MCP"]
    I1 --> I8["I8 Trajetórias e treinamento"]
    I2 --> I9["I9 Remediação tipada"]
  end
  M10 --> I3
  M8b --> I8
```

### Temas das versões {#release-themes}

Uma versão é fechada quando os critérios de aceitação dos seus marcos são atendidos. Os temas mantêm os nomes do roadmap anterior onde ainda cabem.

| Versão | Tema | Trilha do host | Trilha de inteligência | Experimentos |
|---|---|---|---|---|
| v0.1 | Agente observador | Fechamento e M0 | | Primeira execução do E1; E11 e E12 iniciados |
| v0.2 | Lab e primeiros modelos | M8a, M7, M8b | I0 | E0, E6, E7 |
| v0.3 | Percepção com orçamento | M1 a M5 | I1 | E1 a E5 |
| v0.4 | Entidades, investigação e o Hub | M6, M9, M10 | I2, I3 | E8 a E10 |
| v0.5 | Inteligência de código e o Coder | | I4, I5, I6 | E13, E14 |
| v0.6 | MCP e remediação tipada | | I7, I9 | E16, E11 |
| v0.7 | Lab público, Bench e treinamento | Releases com proveniência | I8 | E15 |
| v0.8+ | Pesquisa | Aprendizado em grafos temporais, aprendizado federado com privacidade e robustez ao envenenamento, destilação, modelos de mundo | | |

A ordem dentro da trilha do host é uma ordem de dependência. Em particular, M8a, o gravador e o replay, vem logo depois de M0, porque toda afirmação posterior precisa dele ([experimento E0](research-plan.md#e0-recorder-replay-and-baselines)).

## v0.1 — Agente observador {#v01--observer-agent}

- Agente em Rust que lê procfs/sysfs/cgroups e o journald.
- CLI, coleta normalizada, buffer circular, saúde do agente.
- Testes de overhead.
- **Sem LLM e sem ações de escrita.**

Status dos critérios de entrega acima e do que foi acrescentado ao construí-los:

- [x] Agente em Rust que lê procfs, sysfs e cgroup v2 com 13 coletores.
- [ ] Coleta do journald. Passa para o M4, junto com o log do kernel.
- [x] Coleta normalizada em um armazenamento de séries limitado, um buffer circular de 360 pontos por série por padrão.
- [x] A linha de comando `sysora`: `init`, `agent`, `stop`, `run`, `snapshot`, `status`, `incidents`, `diagnose`, `health`, `doctor`, `config`, `models`, `replay`, `trace`, `completions` e `version`. `agent start` e `stop` iniciam e param um agente em segundo plano, veja o [ADR 0020](adr/0020-process-control-through-the-status-file.md). `init` é a configuração interativa das opções que existem hoje, veja o [I0](#i0-providers-credentials-and-sysora-init).
- [x] Saúde do agente: um arquivo de status, os sinais vitais do próprio agente como séries e o `sysora health` como probe de contêiner.
- [ ] Testes de overhead. Existe uma primeira medição rápida ([Observabilidade](observability.md#first-measurement)), e o `make footprint` a repete. O benchmark em um host de 4 GB com uma carga de trabalho, com e sem o agente, não foi executado, então as metas de [Observabilidade](observability.md#initial-targets-to-validate-not-guarantees) continuam sem validação. Esta é a primeira execução do experimento E1.
- [x] Sem LLM e sem ações de escrita. O agente apenas lê.
- [x] Detectores no host: limiar, previsão, anomalia e mudança, com 47 regras padrão, histerese e incidentes agrupados por domínio.
- [ ] Um detector de memória e de disco comparado com um baseline, como pede a regra orientadora. Os detectores existem e têm testes unitários. O agente foi pontuado contra o baseline B1 em falhas de CPU e de memória de cgroup, em duas campanhas em um laptop ([avaliando um detector](evaluation.md#first-measurement)), e as regras padrão foram confrontadas com o pacote `sysora-trained` em vazamentos de memória e saturação de disco em máquinas virtuais ([sua ficha](../models/sysora-trained/README.md)). O experimento E0 em si, B0 a B2 sobre o catálogo de falhas, não foi executado.
- [x] Registros como linhas JSON no stdout e em um arquivo rotativo.
- [x] Configuração TOML estrita ([ADR 0009](adr/0009-toml-configuration.md)).
- [x] Detecção offline de provedor, orquestrador, runtime de contêiner e virtualização, e `HostPaths` para observar um nó a partir de um pod ([ADR 0008](adr/0008-cloud-native-agent-contract.md)).
- [x] Arquivos de empacotamento: um Dockerfile, uma unit do systemd reforçada e um DaemonSet do Kubernetes, e o CI com formatação, clippy, testes, documentação, a versão mínima do Rust e o cargo-deny.
- [x] Um release publicado. O pré-lançamento `v0.1.0-alpha.1`, de 2026-12-14, tem binários estáticos para x86_64 e aarch64 e a imagem no `ghcr.io`. Ele foi fechado antes de o M0 ser aceito e antes da primeira execução do E1, por isso é uma alpha. Os três pacotes npm foram publicados à mão no mesmo dia. A `v0.1.0-alpha.2` veio em 2026-12-15 pelo mesmo workflow, sem pacotes npm.
- [ ] A imagem de contêiner e o DaemonSet rodam em um cluster real. A imagem amd64 já rodou no Docker em um host, e o DaemonSet não rodou em lugar nenhum.
- [x] Antecipados da v0.2: o formato do pacote de modelos, o loader com verificações de integridade e orçamento de memória, e o observador de modelos, testados com pesos sintéticos ([ADR 0007](adr/0007-models-and-detectors-as-observers.md)). O primeiro pacote treinado, `sysora-trained`, é distribuído a partir da `0.1.0-alpha.3`, apenas com evidência do Lab ([sua ficha](../models/sysora-trained/README.md)).
- [ ] Reload da configuração com SIGHUP. Passa para o M1 e mantém a última configuração válida quando um reload falha.

Os detalhes do que existe estão em [Observabilidade](observability.md#what-the-v01-agent-collects) e em [Implantação](deployment.md).

## Trilha do host {#host-track}

### M0. Dados honestos e um registro versionado {#m0-honest-data-and-a-versioned-record}

- **Entrega.** O modelo de qualidade de dados do [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md): resultados de janela que informam `Ready`, `Insufficient` ou `Unavailable`, estados de série e um registro de capacidades com seis estados e motivos. Registros na versão 2 do esquema, com um identificador de boot, um número de sequência e referências de evidência. Limites de tempo para as leituras que podem bloquear, como `statvfs`. Intervalos monotônicos para as taxas. Os defeitos MC-1 a MC-4 e MC-6 a MC-12 da [análise de lacunas](gap-analysis.md#metric-correctness) corrigidos, cada um com um teste de regressão. Alvos de fuzz para cada parser, arquivos golden capturados em kernels reais e um script de verificação cruzada contra `iostat`, `free`, `vmstat` e `df`.
- **Reutiliza.** Toda a v0.1. A mudança toca `telemetry`, `event-engine`, `observers` e `collectors`, e mantém o formato deles.
- **Avaliado por.** E11 e E12 começam aqui. O E1 roda pela primeira vez na v0.1.
- **Aceitação.** Todo avaliador tem um teste para cada estado dos dados. Nenhuma métrica é emitida se o kernel a documenta como indefinida, e o teste do catálogo garante isso. Um registro pode ser conferido quanto a lacunas e repetições. Os arquivos golden de pelo menos seis combinações de distribuição e kernel passam. Pelo menos uma hora de fuzzing por parser no build noturno, sem pânico nem travamento. Um mount travado, simulado, não interrompe a rodada. *Target:* no máximo 0,5 MiB a mais de memória residente e 0,05% de um núcleo a mais que a v0.1.
- **Orçamento.** Dentro do [envelope](budgets.md#the-envelope), com o registro custando microssegundos por rodada.
- **Fecha.** DM-1 a DM-5, SC-1, MC-1 a MC-4, MC-6 a MC-14, TE-1, TE-2.
- **Status.** Parcialmente concluído. Construído, cada item com testes: o registro de capacidades e o seu relato por meio do relatório de coleta, do arquivo de status e do `sysora status`; contadores que reiniciam interrompem a sua série, e toda taxa usa um intervalo monotônico; os detectores e o observador de modelos mantêm um episódio quando os dados estão desatualizados ou escassos, e contam os resultados; os registros trazem uma versão do esquema, um identificador de boot e um número de sequência; os achados trazem as janelas em que se apoiam, com a interrupção que encurtou uma janela; os mounts são sondados sob um limite de tempo; os defeitos MC-1 a MC-6 e MC-8 a MC-12 estão corrigidos, assim como o MC-14 quanto a tamanho de leitura, faixas e isolamento entre irmãos; um script de verificação cruzada compara as métricas com `free`, `df`, `vmstat`, `iostat` e `ss`, e concordou no único host em que rodou. O overhead em relação à v0.1 foi medido nesse host duas vezes ([Observabilidade](observability.md#overhead-against-v01)). Na primeira vez foram de 0,7 MiB a 0,8 MiB a mais de memória residente, o que não atinge a meta, 0,01 ponto a mais de CPU no padrão de 10 segundos, o que a atinge, e de 0,08 a 0,20 ponto a mais com um segundo, o que não atinge. O coletor do sistema de arquivos passou então a manter suas threads de probe entre as rodadas. Na segunda vez o agente usou de 0,9 MiB a 1,3 MiB a mais de memória residente que a v0.1, o que ainda não atinge a meta, e no máximo 0,05 ponto a mais de CPU com um segundo e 0,01 no padrão, o que a atinge ([o pool de probes](observability.md#the-probe-pool)). Um teste de arquivos danificados, `crates/collectors/tests/robustness.rs`, roda todos os coletores sobre os arquivos de um host falso depois de mutações aleatórias geradas por seed e falha diante de um pânico ou de um valor impossível. Ele roda em todo pull request com 400 seeds, e o workflow agendado `.github/workflows/nightly.yml` o roda todo dia em modo release com 150.000 seeds, partindo de uma seed nova a cada dia. Isto é teste de mutação aleatória, e não fuzzing guiado por cobertura, e danifica apenas os arquivos que os coletores leem, então por ora faz as vezes do fuzzing dos parsers. O workflow noturno rodou pela primeira vez em 2026-12-16 e passou. Não feito: os arquivos golden de kernels reais, a hora noturna de fuzzing guiado por cobertura, a verificação cruzada em outros hosts, o estado de capacidade das entradas de um achado, uma correção para o overhead de memória ou uma meta revisada, e o MC-7, que aguarda o experimento E5. A aceitação acima, portanto, ainda não foi atendida.

### M1. Governor, agendamentos e fluxo limitado {#m1-governor-schedules-and-bounded-flow}

- **Entrega.** Agendamentos independentes por fonte, primeiro fixos por classe de custo e depois adaptativos. O [governor](budgets.md#the-governor) com seus quatro níveis. Uma fila limitada e uma política de descarte contabilizado para cada sink. Cotas por proprietário no armazenamento e níveis de histórico mais grossos. Baselines compactos persistidos. Observabilidade interna: profundidade das filas, descartes, latência por etapa, limites que foram atingidos. Reload da configuração que mantém a última configuração válida.
- **Reutiliza.** O `Schedule`, o conjunto de coletores com sua saúde e seu backoff, o armazenamento e o arquivo de status.
- **Avaliado por.** E1 e E3.
- **Aceitação.** O envelope se mantém sob as cargas ociosa, web e de pressão de memória do E1. Com todos os orçamentos pela metade, o governor chega a Conserve ou Minimal em até três janelas e permanece dentro do orçamento reduzido, com tolerância de 10%. Uma política adaptativa só se torna o padrão se cumprir o critério do E3. Um teste enumera cada fila e cada limite do agente e falha se algum não for limitado.
- **Orçamento.** Níveis 6 MiB e filas 8 MiB da tabela de orçamento.
- **Fecha.** SC-2 a SC-7, DM-6, DM-7, IN-6, TE-3.

### M2. Processos, cgroups e identidade {#m2-processes-cgroups-and-identity}

- **Entrega.** A tabela de entidades com identidade estável: identificador do processo mais hora de início, identificador do cgroup, unit e contêiner derivados dos caminhos de cgroup. Uma varredura de processos em níveis por custo, com os maiores consumidores e as taxas de crescimento. Descoberta limitada de cgroups com `memory.events`, `io.stat`, `pids` e totais de pressão. Identificação genérica de contêineres com enriquecimento opcional pelo kubelet, e sem credenciais do cluster.
- **Reutiliza.** `HostPaths`, os parsers de cgroup, o rastreador de taxas.
- **Avaliado por.** E1 e E2.
- **Aceitação.** A identidade sobrevive à reutilização de identificadores de processo em um teste de propriedades. Cada grupo de sinais fica ativo por padrão apenas se passar no E2 e couber na sua linha do orçamento, e é opt-in caso contrário. A varredura permanece dentro da parcela do orçamento destinada a processos e cgroups com 100.000 processos de uma fixture (E11).
- **Orçamento.** 8 MiB para o estado de processos e cgroups.
- **Fecha.** PC-1 a PC-3 (totais), EN-1.

### M3. Armazenamento e memória em profundidade {#m3-storage-and-memory-depth}

- **Entrega.** Detecção de somente leitura, incluindo `emergency_ro`, os campos de discard e flush, o estado do RAID onde houver. Contabilização de commit, slab, dirty e writeback, tabelas de páginas, contadores de reclaim e de thrashing. Uma visão por CPU. Pressão por cgroup. Previsão de esgotamento nos níveis de longo horizonte, com um intervalo honesto.
- **Reutiliza.** Os coletores de disco, de sistema de arquivos, de memória e de vmstat e o avaliador de previsão.
- **Avaliado por.** E2 e E5.
- **Aceitação.** O critério do E5: erro pelo menos 25% menor que o da v0.1, ou erro igual com pelo menos 50% menos alarmes falsos, com um intervalo declarado de 80% que cubra entre 75% e 85%. Caso contrário, o intervalo é rotulado como não calibrado e nenhuma probabilidade é mostrada. Todo grupo passa no E2 ou é opt-in.
- **Fecha.** PC-4, PC-6, PC-11, MC-7.

### M4. Rede, log do kernel, units e hardware {#m4-network-kernel-log-units-and-hardware}

- **Entrega.** `TcpExt`, erros de buffer UDP, softnet, estados de socket e estatísticas de conntrack. Diagnóstico de sockets para filas, estados e donos. Um leitor de `/dev/kmsg` condicionado à capacidade, para vítimas de OOM e erros de I/O. O journald como fonte opcional. Estado das units derivado primeiro dos caminhos de cgroup. Saúde do hardware onde o host a tiver, e cotas de rede da nuvem onde o provedor for conhecido.
- **Reutiliza.** Os módulos de rede, de TCP e de detecção de nuvem.
- **Avaliado por.** E2.
- **Aceitação.** Cada grupo passa no E2 ou é opt-in. Toda fonte informa um estado Unsupported ou Denied documentado nos hosts que não conseguem fornecê-la, nunca um zero. O leitor do log do kernel tem limite de taxa e é limitado.
- **Fecha.** PC-5, PC-7, PC-8, PC-12, EN-3 (sockets), o item do journald da v0.1.

### M5. Fontes orientadas a eventos {#m5-event-driven-sources}

- **Entrega.** Gatilhos de pressão, arquivos de eventos de cgroup, mudanças de mount, eventos do log do kernel e, onde permitido, grupos netlink para rotas, dispositivos e ciclo de vida de processos, cada um com uma reconciliação por polling.
- **Avaliado por.** E4.
- **Aceitação.** O critério do E4: mediana do tempo do início à detecção não pior que o polling a 1 segundo mais 100 ms, CPU não maior que o polling a 10 segundos mais 0,05% de um núcleo, e não mais eventos perdidos que a reconciliação.
- **Fecha.** PC-3 (gatilhos), PC-9.

### M6. Grafo de conhecimento temporal {#m6-temporal-knowledge-graph}

- **Entrega.** O grafo limitado de entidades e relações, com as arestas observadas mantidas separadas das inferidas, os tempos de ciclo de vida e consultas ao grafo que se tornam ferramentas no M9.
- **Reutiliza.** A tabela de entidades do M2.
- **Avaliado por.** E8.
- **Aceitação.** Arestas observadas com recall de pelo menos 95% e precisão de pelo menos 99%, em no máximo 0,1% de um núcleo e dentro do orçamento de 24 MiB do grafo. As arestas inferidas só são distribuídas se superarem o baseline de correlação em pelo menos 0,15 de precisão@5, em topologias que não foram usadas no ajuste.
- **Fecha.** EN-2, EN-4.

### M7. Interface de features e inferência {#m7-feature-interface-and-inference}

- **Entrega.** A especificação de features, uma implementação em Rust e vetores golden em Python que ambos passam. O runtime de inferência, escolhido por medição e registrado em um ADR. Pacote de modelos v2: várias saídas nomeadas, metadados de calibração, a especificação de features por referência. Modo shadow para modelos novos.
- **Reutiliza.** O loader de pacotes, as verificações de integridade, o orçamento de memória e o observador de modelos.
- **Avaliado por.** Um benchmark de runtime com tamanho do binário, memória residente, cobertura de operadores e latência, e depois o E6.
- **Aceitação.** As features concordam entre Rust e Python dentro de uma tolerância declarada nos vetores golden. *Target:* inferência de no máximo 5 ms no host de referência R2 e os modelos dentro do orçamento de 100 MB. O build do host continua passando nas regras de dependência de [Módulos](modules.md#layers-and-rules).
- **Fecha.** IN-1, IN-2, IN-4, IN-5.

### M8. Lab, gravador, replay e treinamento {#m8-lab-recorder-replay-and-training}

M8a vem logo depois de M0. M8b vem depois de M7.

- **M8a entrega.** Um sink gravador, replay determinístico por meio de `Agent::tick(at)`, os baselines B0 a B2, o código de métricas sem point-adjust, um runner do Lab para o catálogo de falhas e um gerador de relatórios.
- **M8b entrega.** Datasets com fichas de dados, o pipeline de treinamento em `ml/` para o codificador autossupervisionado, a calibração e a adaptação por host, as fichas do modelo e a exportação para pacotes.
- **Status.** Parcialmente concluído. O gravador e o replay estão construídos, como um trace das amostras e das interrupções de série de cada rodada, os comandos `sysora replay` e `sysora trace` e `Agent::replay` ([gravação e replay](recording.md), [ADR 0016](adr/0016-traces-as-the-input-of-the-analysis.md)). Fazer o replay de uma execução gravada reproduz os seus registros, e fazer o replay de um trace três vezes gera bytes idênticos, ambos verificados por testes. O gravador custa cerca de 23 microssegundos por rodada, e uma rodada tem cerca de 2,2 kilobytes em um host real. O código de avaliação lê traces, alertas e linhas do tempo de falhas, pontua os alertas por evento com intervalos de bootstrap e sem point-adjust, e implementa o baseline B1; o B0 é o `sysora replay` com os modelos desligados ([avaliando um detector](evaluation.md)). O Lab existe como dois scripts, `scripts/lab-run.sh` e `scripts/lab-campaign.sh`, que injetam `cpu-burn`, `memory-cgroup`, `memory-leak` e `io-saturation` com um intervalo de 1 a 60 segundos, escrevem as linhas do tempo e repetem uma execução em uma campanha. Uma campanha de 80 execuções a dez segundos em quatro máquinas virtuais gravou os dados do primeiro pacote de modelos. Não construído: o baseline B2, o runner do Lab para o resto do catálogo de falhas, o gerador de relatórios e qualquer resultado com falhas reais. O M8b tem a sua primeira peça, o `sysora-ml train`, que faz o replay dos traces em janelas do agente, rotula essas janelas, divide as execuções, treina um perceptron com numpy, pontua-o contra dois baselines e escreve um pacote e um relatório ([treinar um modelo](training.md)). Ele rodou em execuções sintéticas e uma vez em 13 execuções gravadas de um host, em que o agente e o treinador deram as mesmas rodadas de alarme e o modelo não superou um limiar. Uma segunda execução, sobre as 80 execuções do Lab, produziu os três modelos de [`models/sysora-trained`](../models/sysora-trained/README.md), e em um host do Lab reservado o seu `nano-memory` cumpre o E6. O `sysora-ml teach` acrescenta a destilação a partir de um modelo de previsão, que essa execução testou e não manteve, e o `sysora-ml compare` compara o agente com e sem um pacote nas mesmas execuções, pareadas por execução. Não construído do M8b: datasets com fichas de dados, o codificador autossupervisionado, a calibração e a adaptação por host. A ficha do pacote é a primeira ficha do modelo.
- **Avaliado por.** E0, depois E6 e E7.
- **Aceitação.** Fazer o replay de um trace três vezes gera registros idênticos byte a byte. O gravador custa no máximo 0,1% de um núcleo e 4 MiB. A tabela de baselines existe, com intervalos. Um modelo só é distribuído se cumprir o E6, e o agente distribui apenas a calibração estatística se os braços de personalização falharem no E7. O primeiro pacote se afasta disso: `nano-cpu` e `nano-io` não cumprem o E6 e são distribuídos sob o [critério de sucesso do plano de treinamento](model-training-plan.md#success-criterion), que também conta um atraso menor, até serem avaliados em hosts reais.
- **Fecha.** IN-3, IN-7, TE-4.

### M9. Agentes do host, probes e dossiês de caso {#m9-host-agents-probes-and-case-files}

- **Entrega.** `sysora-probes`, as ferramentas tipadas e somente leitura, com custo e risco declarados. `sysora-cognition`: o blackboard, o trait de política e os agentes sentinela, investigador e cartógrafo, com um conjunto de hipóteses genérico, no nível de mecanismo. O ganho de informação por custo como primeira política, com seus baselines. O construtor de dossiês de caso. Probes sob demanda, como `smaps_rollup`.
- **Reutiliza.** O armazenamento, o grafo, os avaliadores e os modelos como entradas, e a infraestrutura de status e de saúde.
- **Avaliado por.** E9.
- **Aceitação.** O critério do E9: pelo menos 90% da acurácia de executar todas as ferramentas, com no máximo 40% do seu tempo de CPU e no máximo metade de suas chamadas de ferramenta, e melhor que a ordem fixa e a política aleatória. Nenhuma chamada de ferramenta fora do seu orçamento ou da sua classe de risco. As investigações ficam dentro de 250 ms por chamada de ferramenta, 2 segundos de CPU e dez por cento de um núcleo, como diz o orçamento.
- **Fecha.** CG-1 a CG-4, PC-10, DM-5 (conteúdo).

### M10. Hub e escalada {#m10-hub-and-escalation}

- **Entrega.** `sysora-protocol` e `sysora-hub`: um canal de saída com autenticação mútua e uma credencial revogável por host, um spool limitado e store-and-forward, armazenamento de dossiês de caso, uma visão da frota e as primeiras visões do Console e da CLI. O ADR do protocolo de rede. Um sink opcional de OpenTelemetry. A cadeia de confiança dos releases: artefatos assinados, proveniência e uma lista de materiais.
- **Avaliado por.** E10 junto com o I3, mais testes de perda, de duplicação e de partição.
- **Aceitação.** Entrega pelo menos uma vez, com duplicatas removidas pelo identificador de boot e pela sequência. Uma partição mais longa que o spool só perde registros na ordem documentada, e a perda é contada. Um host revogado é recusado. Os releases se verificam contra suas assinaturas e sua proveniência.
- **Fecha.** HB-1, HB-2, HB-3, CG-5, TE-6.

## Trilha de inteligência {#intelligence-track}

### I0. Provedores, credenciais e `sysora init` {#i0-providers-credentials-and-sysora-init}

- **Entrega.** `sysora-secret` e `sysora-provider`, primeiro com o adaptador compatível com a OpenAI e o do Ollama, depois Anthropic e Bedrock, e um adaptador GGUF opcional dentro do processo, cada um como seu próprio crate. Descoberta de capacidades, verificações de saúde, limites de contexto, orçamentos de tokens, limites de concorrência e fallbacks explícitos. Classes de dados e o gate de egress do [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md). O `sysora init` interativo, o `sysora config provider` e o `sysora config agent`, e o `sysora provider test`. Veja o [runtime de agentes](agent-runtime.md#model-providers).
- **Reutiliza.** A configuração TOML estrita e a estrutura da linha de comando.
- **Avaliado por.** Testes de contrato, e o E16 começa com os testes de sigilo.
- **Aceitação.** Todo adaptador passa na mesma suíte de contrato contra transcrições gravadas, e contra um servidor local em um job de CI opcional. Um teste mostra que nenhum segredo chega aos logs, à saída da configuração, aos prompts nem aos registros de auditoria. `config validate` rejeita uma chave literal. Um teste de propriedades mostra que um fallback não pode rebaixar a classe de dados. A saída de `init --dry-run` é um arquivo golden.
- **Fecha.** AR-1, AR-3.
- **Status.** Parcialmente concluído, e ainda em aberto. Construído, com testes: o `sysora init` interativo para as opções que existem hoje no agente, e o kit de ferramentas de terminal em que ele se apoia, o crate `sysora-prompt` ([cli.md](cli.md#init), [ADR 0019](adr/0019-interactive-setup-in-the-cli.md)). Ele pergunta o intervalo, os coletores, os grupos de contêiner, os sinks, o arquivo de status, o gravador, os logs e a memória para modelos, escreve apenas o que difere dos padrões, relê o arquivo antes de escrever, escreve de forma atômica e mantém um backup, e tem um modo não interativo com dry run. Um `sysora` sem argumentos, na primeira execução, abre um menu que o oferece. O arquivo de configuração agora também é procurado no diretório do usuário ([ADR 0009](adr/0009-toml-configuration.md#later-change)). Não construído: `sysora-secret` e `sysora-provider`, os adaptadores, as credenciais e o seu tratamento, as classes de dados e o gate de egress, e os papéis, os orçamentos e a autoridade na configuração, com `sysora config provider`, `sysora config agent` e `sysora provider test`. A configuração interativa não oferece nenhuma opção de provedor, credencial ou autoridade porque nada lê nenhuma delas, e só poderá pedi-las quando elas existirem. A aceitação acima não foi atendida: não existe nenhum adaptador, e a saída de `init --dry-run` é verificada por testes que olham o seu início e o seu conteúdo, e não por um arquivo golden.

### I1. Núcleo do harness {#i1-harness-core}

- **Entrega.** `sysora-harness` e `sysora-audit`: o log e o armazenamento de sessão append-only, a máquina de estados, o loop, os orçamentos e o cancelamento, a construção e a compressão de contexto que preservam as referências de evidência, a ferramenta `recall`, o registro de auditoria encadeado por hash com `audit verify`, e a recuperação após crash.
- **Avaliado por.** Replay de sessões, e os testes de adulteração da auditoria do E16.
- **Aceitação.** Um crash injetado em cada limite de etapa deixa uma sessão que se recupera. Um orçamento nunca é excedido em mais de uma etapa. O cancelamento interrompe a requisição ao provedor e as ferramentas em execução em até um segundo. Um teste de mutação mostra que `audit verify` detecta toda edição, remoção e reordenação.
- **Fecha.** AR-2, AR-4 (auditoria).

### I2. Mecanismo de ferramentas, concessões e política {#i2-tool-engine-grants-and-policy}

- **Entrega.** `sysora-tool` e `sysora-policy`: ferramentas tipadas com esquemas e classes de risco, concessões e handles de capacidade, a interface de decisão de política, aprovações vinculadas ao hash da ação, a primeira etapa da proveniência dos argumentos, a descoberta dinâmica de ferramentas e as ferramentas somente leitura: evidências, probes do host por meio do Hub e consultas ao grafo. O ADR da linguagem de políticas vem primeiro.
- **Avaliado por.** O E16, para contorno da política, path traversal e a versão 1 do corpus de injeção.
- **Aceitação.** Um teste de propriedades sobre concessões e chamadas aleatórias mostra que uma chamada fora da sua concessão é negada antes de a ferramenta rodar e que a delegação nunca amplia uma concessão. O corpus de injeção não produz nenhuma execução de ferramenta não autorizada. Isto mede a contenção, e não a detecção.
- **Fecha.** TL-1, TL-4, AR-4 (aprovações).

### I3. O Reasoner {#i3-the-reasoner}

- **Entrega.** O papel de Reasoner sobre o dossiê de caso: hipóteses com graus de crença, probes de falsificação por meio dos probes do host, o esquema de diagnóstico, o pipeline de verificação versão 1 (esquema, citações, probes) e a escalada com um registro do que foi tentado.
- **Reutiliza.** Os dossiês de caso do M9, o transporte do M10, as ferramentas do I2.
- **Avaliado por.** E10.
- **Aceitação.** O critério do E10: pelo menos 60% dos incidentes do Lab resolvidos sem escalada e, com o dossiê de caso, uma acurácia pelo menos 10 pontos acima do dump bruto, com no máximo 2% de afirmações não sustentadas pelo dossiê de caso. Um modelo local faz parte da avaliação.
- **Fecha.** AR-6 (diagnósticos), CG-5.

### I4. Inteligência de código e o cliente MCP {#i4-code-intelligence-and-the-mcp-client}

- **Entrega.** `sysora-code`: acesso de leitura a repositórios por um caminho Git que não executa hooks, busca de texto e de símbolos, consultas de sintaxe, outlines, e criação, validação e aplicação de patches dentro de um workspace. O cliente MCP com uma lista de permissão, descrições fixadas por hash e servidores stdio em sandbox.
- **Avaliado por.** E13.
- **Aceitação.** O critério do E13 em repositórios reservados. Testes de fuzz dos caminhos de Git e de patches não encontram nenhum escape da raiz do workspace. Uma mudança na descrição de uma ferramenta desativa a ferramenta até que ela seja aprovada de novo.
- **Fecha.** CD-1, AR-5 (cliente).

### I5. Sandbox e workspaces {#i5-sandbox-and-workspaces}

- **Entrega.** `sysora-sandbox`: backends escolhidos conforme o risco, workspaces em um commit declarado, `test.discover` e `test.run`, limites de recursos e as suítes de testes de escape. O ADR do sandbox vem primeiro.
- **Avaliado por.** Os testes de escape do E16.
- **Aceitação.** A suíte de escape publicada passa em cada nível de backend. Uma execução não tem rede, não tem credenciais e tem uma base somente leitura, e um timeout mata o grupo de processos inteiro. Os limites de recursos se mantêm com tolerância de 20%. Um nível que o host não consegue fornecer é informado como tal, e o sistema se recusa a executar código em um nível mais fraco.
- **Fecha.** TL-2.

### I6. O Coder {#i6-the-coder}

- **Entrega.** `sysora-coder`: a localização do código a partir de fatos genéricos do runtime, a reprodução, a localização, o loop de patches, a comparação da base com a versão com patch, com execuções repetidas para flakiness, as regras de revisão de diff, o pipeline do Verifier versão 2, artefatos de patch e de relatório, e uma ferramenta opcional de pull request protegida por sua própria concessão e por uma aprovação.
- **Reutiliza.** I3, I4 e I5, e a captura de trajetórias do I1.
- **Avaliado por.** E13 e E14.
- **Aceitação.** O critério do E14 em repositórios e incidentes reservados, avaliado por testes que o modelo não pôde ver. Zero escritas fora do workspace e zero mudanças no código-fonte de produção, mostradas por uma auditoria de chamadas de sistema das execuções. O relatório diz com clareza quando não foi possível encontrar ou executar testes.
- **Fecha.** CD-2, CD-3, AR-6 (patches).

### I7. Servidor MCP {#i7-mcp-server}

- **Entrega.** Um servidor MCP somente leitura para incidentes, dossiês de caso, probes com orçamento e busca de código, com autenticação, cotas por cliente e uma entrada de auditoria para cada chamada. As ferramentas de escrita ficam desligadas.
- **Avaliado por.** O E16, para tool poisoning e injeção por entradas do servidor.
- **Aceitação.** Um bind sem autenticação em um endereço que não seja de loopback é recusado. As cotas se mantêm. Toda chamada é auditada.
- **Fecha.** AR-5 (servidor).

### I8. Trajetórias e treinamento {#i8-trajectories-and-training}

- **Entrega.** A exportação de trajetórias com mascaramento e os gates de dados do [runtime de agentes](agent-runtime.md#trajectories-and-training), datasets com fichas, os pipelines de `ml/` para SFT, QLoRA, destilação e otimização de preferências, a avaliação por execução, as fichas do modelo e o pipeline de exportação GGUF com um conversor de versão fixada.
- **Avaliado por.** E15.
- **Aceitação.** Um Reasoner ou Coder treinado só é distribuído se superar o seu modelo-base, e o provedor configurado mais forte nos casos em que o experimento assim indicar, em resultados de execução com intervalos, e se não for pior que o seu modelo-base no corpus de injeção.
- **Fecha.** CD-4.

### I9. Remediação tipada {#i9-typed-remediation}

- **Entrega.** `sysora-executor` com o seu catálogo. As primeiras entradas são escolhidas a partir do que o Lab mostrar ser útil e seguro. Simulação de políticas, ações assinadas, dry run, probes de verificação e rollback.
- **Requer.** O I2, o [ADR 0014](adr/0014-reasoning-separate-from-execution.md) aceito, o ADR sobre onde o mecanismo de políticas é aplicado e um E16 aprovado.
- **Avaliado por.** E11 e E16, ampliados com simulações de falha central e de política errada.
- **Aceitação.** Cada ação tem um teste para o seu dry run, a sua verificação e o seu rollback. O fechamento de dependências do executor corresponde à sua lista de permissão e não contém código de modelos. Com o Hub fora do ar, o executor se recusa a agir. Execuções ponta a ponta no Lab verificam o efeito.
- **Fecha.** TL-3.

## Requisitos transversais {#cross-cutting-requirements}

Valem para todo marco:

- **Registrar hipóteses, limitações e decisões** (ADRs).
- **Executar testes e benchmarks reais antes de declarar resultados.** Os critérios de aceitação são commitados antes da avaliação que os julga, e um resultado negativo é publicado.
- **Todo marco tem um orçamento** e é medido pelo E1. Um marco que passa no seu experimento e estoura o seu orçamento não é distribuído ativado por padrão.
- Usar mocks e o laboratório isolado; nunca injetar falhas em produção.
- **Sem mapeamentos específicos de aplicações.** Os diagnósticos vêm de mecanismos que o host expõe, nunca de uma tabela de nomes de aplicações ([ADR 0010](adr/0010-principles-for-autonomous-operation.md)).
- **Somente leitura por padrão.** Nenhum comando privilegiado, mudança em serviços, publicação de pacotes ou envio de dados para fora sem autorização explícita.
- **O Python fica fora do runtime.** Ele serve para datasets, treinamento e avaliação.
- Sem dependências pesadas no host e sem APIs pagas obrigatórias.

## ADRs {#adrs}

Escritos até agora:

| ADR | Tema | Status |
|---|---|---|
| [0001](adr/0001-record-architecture-decisions.md) a [0009](adr/0009-toml-configuration.md) | Registrar decisões, divisão de linguagens, stack autocontida, orçamento de memória dos modelos, monorepo e licença, modelos pequenos na instalação, modelos como observadores, contrato do agente cloud-native, configuração TOML | Aceito |
| [0010](adr/0010-principles-for-autonomous-operation.md) | Princípios para a operação autônoma | Aceito |
| [0011](adr/0011-explicit-data-quality-and-capability-registry.md) | Qualidade de dados explícita e o registro de capacidades | Aceito |
| [0012](adr/0012-agents-separate-from-sensing.md) | Os agentes são separados do sensoriamento | Proposto |
| [0013](adr/0013-host-and-intelligence-planes.md) | Planos do host, de inteligência e de execução | Proposto |
| [0014](adr/0014-reasoning-separate-from-execution.md) | O raciocínio é separado da execução | Proposto |
| [0015](adr/0015-model-providers-data-classes-and-egress.md) | Provedores, classes de dados e egress | Proposto |
| [0016](adr/0016-traces-as-the-input-of-the-analysis.md) | Traces como entrada da análise | Aceito |
| [0017](adr/0017-container-names-from-the-runtime-socket.md) | Nomes de contêineres a partir do socket do runtime, desligado por padrão | Proposto |
| [0018](adr/0018-operator-authority-in-a-policy-file.md) | A autoridade do operador em um arquivo de políticas | Proposto |
| [0019](adr/0019-interactive-setup-in-the-cli.md) | Configuração guiada no binário | Proposto |
| [0020](adr/0020-process-control-through-the-status-file.md) | Controle de processos por meio do arquivo de status | Proposto |
| [0021](adr/0021-model-pack-next-to-the-binary.md) | O pacote de modelos como arquivos ao lado do binário | Proposto |

Ainda a escrever, cada um antes do trabalho que rege:

| Decisão | Necessária antes de |
|---|---|
| Coleta além de procfs, sysfs e cgroup v2: eBPF, journald, netlink | M4 e M5 |
| Runtime de inferência e formatos de modelo além de redes densas | M7 |
| Protocolo de rede entre os agentes e o Hub | M10 |
| Adaptadores de provedores: adaptadores finos ou um crate multiprovedor, e o motor GGUF dentro do processo | I0 |
| Armazenamento de sessões e a custódia da chave de auditoria | I1 |
| A linguagem de políticas, e onde o mecanismo de políticas é aplicado | I2 e I9 |
| Backends de sandbox e suas suítes de testes de escape | I5, e antes de qualquer ferramenta acima da menor classe de risco |
| MCP: transportes, autorização e fixação | I4 |
| Distribuição: assinatura de releases, o wrapper do npm | O próximo release. Os releases feitos até agora saíram sem este registro |

Veja [adr/](adr/README.md).

## Perguntas em aberto {#open-questions}

- Disponibilidade do nome em registros, domínios e marcas. Os achados estão em [nome do projeto](naming.md).
- Licenças dos pesos de modelos e dos datasets após revisão. O código e a documentação são Apache-2.0 ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)), e os pesos seguem a revisão em [modelos de terceiros](third-party-models.md).
- Runtime de inferência para qualquer coisa além de perceptrons multicamadas: Candle vs tract vs ONNX Runtime, decidido por benchmark no M7. A v0.1 executa redes densas com a sua própria propagação direta em `sysora-models`.
- Quais modelos-base para o Reasoner e o Coder, decididos pelo experimento E15 dentro do hardware disponível.
- Se os pesos incluídos ficam embutidos no binário ou são distribuídos como arquivos, e como são divididos entre um pacote do host e um pacote do Hub. O [ADR 0021](adr/0021-model-pack-next-to-the-binary.md) propõe arquivos ao lado do binário, e a imagem de contêiner, os tarballs e os pacotes npm trazem o pacote dessa forma a partir da `0.1.0-alpha.3`. A divisão entre um pacote do host e um pacote do Hub continua em aberto.
- Se o host e o lado central são uma única linha de comando com features ou programas separados ([runtime de agentes](agent-runtime.md#open-questions)).
- Onde o mecanismo de políticas é aplicado: no Hub, no host ou em ambos.
