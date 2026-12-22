# Observabilidade {#observability}

O Sysora deve observar hosts **sem depender do OpenTelemetry** e sem exigir mudanças nas aplicações. OpenTelemetry/OTLP é suportado como um enriquecimento opcional.

> Status. O agente v0.1 implementa a parte desta página sobre procfs, sysfs e cgroup v2: treze coletores, um armazenamento de séries limitado em memória e os detectores que o leem. [O que o agente v0.1 coleta](#what-the-v01-agent-collects) lista todas as métricas que ele produz. O restante é intenção de design, e as partes que nenhum código implementa estão marcadas como Conceptual.

## Fontes de dados {#data-sources}

| Fonte | Sinais | Na v0.1 |
|---|---|---|
| eBPF (Aya) | Eventos selecionados de processos, rede, disco, escalonamento e latências | Conceptual |
| `/proc`, `/sys`, cgroups v2, PSI | CPU, RSS, memória, pressão, I/O, limites e OOM | Implementado para o host e para os cgroups. O único RSS é o do próprio agente. Não há dados por processo. |
| journald, arquivos de log | Erros, reinícios e mensagens de aplicações | Conceptual |
| systemd | Estados e eventos de serviços | Conceptual |
| Docker/containerd, Kubernetes (opcional) | Metadados, ciclo de vida, recursos e eventos | Parcialmente. O runtime de contêineres, o orquestrador e os nomes do pod, do namespace e do nó são detectados offline. Ciclo de vida e eventos são Conceptual. |
| Git, metadados de implantação, Tree-sitter | Commits, diffs, estrutura de código, versões | Conceptual |
| Health checks HTTP, métricas nativas | Disponibilidade, latência, sinais específicos de cada serviço | Conceptual |
| OTLP/OpenTelemetry, SDKs opcionais | Traces, exceções, spans e contexto de negócio | Conceptual |

As fontes desta tabela são lidas, ou serão lidas, pelos coletores do próprio Sysora. **Não é preciso nenhum exporter, sidecar coletor, Prometheus nem Grafana**; veja [Autocontido por design](architecture.md#self-contained-by-design).

Conceptual: a verificação de capacidades abaixo ainda não existe. O agente v0.1 não tem eBPF nem journald, então sempre segue o ramo alternativo, com procfs, cgroups v2 e PSI.

```mermaid
flowchart LR
  INIT["Inicialização do agente"] --> CAP{"eBPF suportado<br/>e permitido?"}
  CAP -- sim --> EB["Ativar os probes eBPF selecionados"]
  CAP -- não --> FB["Alternativa: procfs, cgroups v2, PSI, journald"]
  EB --> CORE["Pipeline comum"]
  FB --> CORE
  OTLP["Entrada OTLP / SDK<br/>(opcional)"] -. enriquece .-> CORE
```

## O que o agente v0.1 coleta {#what-the-v01-agent-collects}

Uma vez a cada `agent.interval`, 10 segundos por padrão, o agente executa seus coletores em uma ordem fixa. Cada coletor lê seus arquivos em `paths.proc`, `paths.sys` e `paths.root` e devolve amostras: um nome de métrica, um valor, um timestamp e rótulos. As amostras vão para um armazenamento de séries limitado, e os observadores leem esse armazenamento. [A rodada do agente](architecture.md#the-agent-round) mostra a sequência completa. [Configuração](configuration.md#collectors) lista o arquivo que cada coletor lê e as chaves que o limitam.

- Um coletor que falha não interrompe os outros. Ele volta a ser executado depois de pular 1, depois 2, depois 4 rodadas, e assim por diante até 32, e `sysora status` mostra o seu estado.
- Um coletor cuja fonte de dados está ausente ou não pode ser lida, e que nunca funcionou, aparece como `unavailable` e não é contado como erro. Um que já funcionou e depois falha fica `degraded`.
- As taxas e porcentagens que precisam de duas leituras, como `cpu.usage_percent`, as métricas `*_stall_percent` e todas as métricas `*_per_second`, aparecem a partir da segunda rodada.
- As amostras ficam na memória. O gravador, que vem desligado por padrão, é a exceção: ele escreve as amostras de cada rodada em um arquivo de trace no host, veja [Gravação e replay](recording.md). Somente achados e incidentes são escritos como registros, nos sinks.

### Métricas dos coletores {#collector-metrics}

O tipo é `gauge` para um valor que pode subir e descer, e `counter` para um total que só cresce. As unidades são as de `sysora-telemetry`. A coluna de rótulos lista as chaves de rótulo da série.

| Coletor | Métrica | Tipo | Unidade | Rótulos |
| --- | --- | --- | --- | --- |
| memory | `mem.total_bytes` | gauge | `bytes` |  |
| memory | `mem.available_bytes` | gauge | `bytes` |  |
| memory | `mem.used_percent` | gauge | `percent` |  |
| memory | `swap.total_bytes` | gauge | `bytes` |  |
| memory | `swap.used_bytes` | gauge | `bytes` |  |
| memory | `swap.used_percent` | gauge | `percent` |  |
| vmstat | `vm.oom_kills_total` | counter | `count` |  |
| vmstat | `vm.major_faults_per_second` | gauge | `count_per_second` |  |
| vmstat | `vm.swap_in_pages_per_second` | gauge | `count_per_second` |  |
| vmstat | `vm.swap_out_pages_per_second` | gauge | `count_per_second` |  |
| vmstat | `vm.reclaim_stalls_per_second` | gauge | `count_per_second` |  |
| pressure | `pressure.some_avg10` | gauge | `percent` | `resource` |
| pressure | `pressure.some_avg60` | gauge | `percent` | `resource` |
| pressure | `pressure.some_avg300` | gauge | `percent` | `resource` |
| pressure | `pressure.full_avg10` | gauge | `percent` | `resource` |
| pressure | `pressure.full_avg60` | gauge | `percent` | `resource` |
| pressure | `pressure.full_avg300` | gauge | `percent` | `resource` |
| pressure | `pressure.some_stall_percent` | gauge | `percent` | `resource` |
| pressure | `pressure.full_stall_percent` | gauge | `percent` | `resource` |
| load | `load.1m` | gauge | `count` |  |
| load | `load.5m` | gauge | `count` |  |
| load | `load.15m` | gauge | `count` |  |
| load | `load.per_core_1m` | gauge | `count` |  |
| uptime | `host.uptime_seconds` | gauge | `seconds` |  |
| cpu | `cpu.cores` | gauge | `cores` |  |
| cpu | `cpu.usage_percent` | gauge | `percent` |  |
| cpu | `cpu.user_percent` | gauge | `percent` |  |
| cpu | `cpu.system_percent` | gauge | `percent` |  |
| cpu | `cpu.iowait_percent` | gauge | `percent` |  |
| cpu | `cpu.steal_percent` | gauge | `percent` |  |
| cpu | `cpu.context_switches_per_second` | gauge | `count_per_second` |  |
| cpu | `cpu.procs_running` | gauge | `count` |  |
| cpu | `cpu.procs_blocked` | gauge | `count` |  |
| filesystem | `fs.size_bytes` | gauge | `bytes` | `device`, `fstype`, `mount` |
| filesystem | `fs.avail_bytes` | gauge | `bytes` | `device`, `fstype`, `mount` |
| filesystem | `fs.used_percent` | gauge | `percent` | `device`, `fstype`, `mount` |
| filesystem | `fs.inodes_used_percent` | gauge | `percent` | `device`, `fstype`, `mount` |
| filesystem | `fs.read_only` | gauge | `count` | `device`, `fstype`, `mount` |
| disk | `disk.read_bytes_per_second` | gauge | `bytes_per_second` | `device` |
| disk | `disk.write_bytes_per_second` | gauge | `bytes_per_second` | `device` |
| disk | `disk.read_ops_per_second` | gauge | `count_per_second` | `device` |
| disk | `disk.write_ops_per_second` | gauge | `count_per_second` | `device` |
| disk | `disk.busy_percent` | gauge | `percent` | `device` |
| disk | `disk.queue_depth` | gauge | `count` | `device` |
| disk | `disk.read_latency_seconds` | gauge | `seconds` | `device` |
| disk | `disk.write_latency_seconds` | gauge | `seconds` | `device` |
| tcp | `net.tcp_established` | gauge | `count` |  |
| tcp | `net.tcp_retransmits_per_second` | gauge | `count_per_second` |  |
| tcp | `net.tcp_resets_per_second` | gauge | `count_per_second` |  |
| tcp | `net.tcp_errors_per_second` | gauge | `count_per_second` |  |
| tcp | `net.tcp_retransmit_percent` | gauge | `percent` |  |
| network | `net.rx_bytes_per_second` | gauge | `bytes_per_second` | `interface` |
| network | `net.tx_bytes_per_second` | gauge | `bytes_per_second` | `interface` |
| network | `net.rx_packets_per_second` | gauge | `count_per_second` | `interface` |
| network | `net.tx_packets_per_second` | gauge | `count_per_second` | `interface` |
| network | `net.rx_errors_per_second` | gauge | `count_per_second` | `interface` |
| network | `net.tx_errors_per_second` | gauge | `count_per_second` | `interface` |
| network | `net.rx_dropped_per_second` | gauge | `count_per_second` | `interface` |
| network | `net.tx_dropped_per_second` | gauge | `count_per_second` | `interface` |
| network | `net.link_up` | gauge | `count` | `interface` |
| limits | `kernel.file_handles_percent` | gauge | `percent` |  |
| limits | `kernel.conntrack_percent` | gauge | `percent` |  |
| limits | `kernel.tasks` | gauge | `count` |  |
| limits | `kernel.tasks_percent` | gauge | `percent` |  |
| cgroup | `cgroup.memory_current_bytes` | gauge | `bytes` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.memory_working_set_bytes` | gauge | `bytes` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.memory_limit_bytes` | gauge | `bytes` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.memory_used_percent` | gauge | `percent` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.memory_oom_kills_total` | counter | `count` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.memory_limit_hits_total` | counter | `count` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.cpu_usage_cores` | gauge | `cores` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.cpu_limit_cores` | gauge | `cores` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.cpu_throttled_percent` | gauge | `percent` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.pids_current` | gauge | `count` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.pids_limit` | gauge | `count` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.pids_used_percent` | gauge | `percent` | `cgroup`, `container` (opcional) |
| cgroup | `cgroup.pressure_some_avg10` | gauge | `percent` | `cgroup`, `resource`, `container` (opcional) |
| cgroup | `cgroup.pressure_full_avg10` | gauge | `percent` | `cgroup`, `resource`, `container` (opcional) |
| process | `agent.memory_rss_bytes` | gauge | `bytes` |  |
| process | `agent.cpu_percent` | gauge | `percent` |  |
| process | `agent.open_files` | gauge | `count` |  |
| process | `agent.threads` | gauge | `count` |  |

### O que os valores significam {#what-the-values-mean}

Um coletor nunca substitui uma leitura ausente ou impossível por um número. As regras abaixo dizem como isso aparece nas séries, e o registro de capacidades diz por quê.

- **As taxas** são o aumento de um contador do kernel dividido pelo intervalo entre duas leituras dele. O intervalo vem de um relógio monotônico que cada coletor lê na sua própria vez, então um salto do relógio de parede não altera uma taxa. O relógio de parede apenas carimba as amostras.
- **Um contador que retrocede**, por reset ou por estouro, não produz valor naquela rodada e nunca é substituído por zero. A série registra uma interrupção com o motivo `counter_reset`, e as janelas que os observadores leem começam depois dela. As quatro colunas de tempo de `/proc/diskstats` têm 32 bits na saída do kernel, então um estouro em uma delas é compensado por uma diferença modular. Qualquer outra diminuição é um reset.
- **`pressure.some_stall_percent` e `pressure.full_stall_percent`** são a fração do tempo entre duas leituras em que havia tarefas em stall, calculada a partir do `total` cumulativo que o kernel imprime em cada linha de pressão, em microssegundos. Os campos `avg10`, `avg60` e `avg300` são médias que o kernel suaviza ao longo de 10, 60 e 300 segundos, então demoram a refletir uma mudança. A fração de stall cobre apenas o intervalo do agente e acompanha uma mudança em uma rodada. O kernel documenta o `total` para "janelas de tempo personalizadas" em sua [documentação do PSI](https://docs.kernel.org/accounting/psi.html). Um valor acima de 100 causado pelo momento em que as duas leituras acontecem é limitado a 100, um total que retrocede é uma interrupção como qualquer outro contador, e uma linha de pressão que não imprime `total` não tem série de stall: o registro as lista como `unsupported`.
- **`pressure.full_*` com `resource="cpu"`** não é emitida no nível do sistema. O kernel documenta a pressão full de CPU como indefinida nesse nível e imprime zeros apenas por compatibilidade, então o registro lista as quatro séries como `unsupported`.
- **`net.tcp_retransmit_percent`** é a divisão dos segmentos retransmitidos pela soma dos retransmitidos com os segmentos de dados enviados pela primeira vez (`TCPOrigDataSent` em `/proc/net/netstat`) no intervalo. Só é emitida quando essa soma é de pelo menos 100, de modo que um host quase ocioso fica sem valor, e não com um valor enganoso.
- **`kernel.file_handles_percent`** não tem valor quando `fs.file-max` é ilimitado. Um nível de preenchimento acima de 100 é reportado como foi lido, o que é possível quando um limite é reduzido abaixo do uso atual.
- **`mem.available_bytes` e `mem.used_percent`** são omitidos em um kernel que não imprime `MemAvailable`. O total e o swap continuam sendo reportados.
- **`cgroup.memory_working_set_bytes`** e a sua porcentagem são omitidos quando `memory.stat` não tem `inactive_file`, porque sem ele o valor seria `memory.current`.
- **O rótulo `cgroup` `self`** nomeia o cgroup em que o agente roda. Quando o agente lê a árvore do host e esse cgroup é a raiz, o que o kernel marca pela ausência de `cgroup.events`, o rótulo é `root` e as séries cobrem o host inteiro.
- **O rótulo `container`** é adicionado a toda série `cgroup.*` de um scope quando `collectors.cgroup.names` está ativado e o runtime de contêineres lista o contêiner. Seu valor é o nome do contêiner, limitado a `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`. O rótulo `cgroup` continua sendo o caminho e é a identidade do scope. Um scope que não é um contêiner, um contêiner que o runtime não lista e um contêiner cujas consultas falharam todas até agora não têm rótulo `container`, e o agente nunca inventa um. Um nome que foi encontrado permanece em suas séries quando uma consulta posterior, feita para outro contêiner, falha. Quando uma consulta falha e uma posterior tem sucesso, as séries desse scope mudam de identidade uma vez, de `cgroup` apenas para `cgroup` e `container`, e a nova série começa sem histórico. Um contêiner renomeado mantém o seu primeiro nome até ser recriado. Veja [`collectors.cgroup.names`](configuration.md#collectorscgroupnames).
- **Os caminhos de cgroup ausentes ou cortados por `max_cgroups`** marcam a fonte `cgroup` como degradada, com o motivo `not_present` ou `limited` e uma nota que nomeia no máximo três caminhos. As séries dos outros cgroups continuam sendo reportadas. Um curinga que não corresponde a nada não é reportado. Veja [O que o coletor de cgroup reporta](configuration.md#what-the-cgroup-collector-reports).
- **Escopo.** Em um contêiner, a carga, as contagens de tarefas, o `vmstat`, o PSI e o `meminfo` descrevem o host, a menos que o runtime os virtualize, e o rastreamento de conexões é por namespace de rede. `cpu.cores` e `load.per_core_1m` contam as CPUs do host e não a cota do cgroup.
- **Limites de entrada.** Um arquivo maior que 8 MiB é recusado e marca o seu coletor como degradado com o motivo `limited`. Um número que não pode ser uma medição, como uma média de carga que não é finita ou é negativa, é um erro de parse. Uma contagem de disponíveis do `statvfs` com o bit mais alto ligado é lida como zero disponível, como o `df` faz.

### Capacidades {#capabilities}

Cada coletor, e cada sinal dentro de um deles, tem um estado de capacidade: `available`, `degraded`, `unsupported`, `denied`, `disabled` ou `stuck`. Cada estado tem um código de motivo, um detalhe e o tempo desde que ele se mantém. Um coletor que a configuração deixa de fora é declarado `disabled`. O agente registra uma mudança no log uma única vez, em um nível que corresponde à sua severidade, e `sysora status` lista tudo o que não está disponível. O arquivo de status carrega o registro completo. Um arquivo que condiciona uma série e que o kernel recusa é reportado como um sinal `denied` que nomeia a série e o caminho, e as outras séries do coletor continuam sendo reportadas; um arquivo ausente é silencioso, porque muitos kernels não o têm. O design está no [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md).

### Sinais vitais do agente {#agent-vitals}

O agente publica números sobre si mesmo como séries, de modo que as mesmas regras que vigiam o host podem vigiar o agente. Os valores descrevem o estado ao fim da rodada anterior e se juntam às amostras da próxima. `agent.tick_duration_seconds` e `agent.collector_errors` começam na segunda rodada.

| Métrica | Tipo | Unidade | Significado |
| --- | --- | --- | --- |
| `agent.tick_duration_seconds` | gauge | `seconds` | Quanto tempo a rodada anterior durou. |
| `agent.collector_errors` | gauge | `count` | Coletores que falharam na rodada anterior. Um coletor indisponível não é contado. |
| `agent.series` | gauge | `count` | Séries mantidas no armazenamento. |
| `agent.samples_rejected_total` | counter | `count` | Amostras que o armazenamento recusou: acima do limite de séries, não finitas ou fora de ordem. |
| `agent.sink_errors_total` | counter | `count` | Entregas com falha aos sinks. |
| `agent.observer_faults_total` | counter | `count` | Panics e falhas leves de observadores. |
| `agent.observers_disabled` | gauge | `count` | Observadores desativados após falhas repetidas. |
| `agent.open_incidents` | gauge | `count` | Incidentes abertos. |
| `agent.models_loaded` | gauge | `count` | Modelos carregados do pacote de modelos. |
| `agent.models_rejected` | gauge | `count` | Modelos que o loader rejeitou. |

O coletor de processo adiciona `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files` e `agent.threads`, que estão na tabela acima.

### Pontuações dos modelos {#model-scores}

Um modelo carregado publica uma série, `model.score`, com o rótulo `model=<id>`. É um gauge com a unidade `ratio`, entre 0 e 1. Ela não é produzida por um coletor: o observador de modelos a adiciona depois que os detectores rodam, então as regras a veem na rodada seguinte. Veja [A série `model.score`](observers.md#the-modelscore-series).

## Limites do que pode ser visto {#limits-of-what-can-be-seen}

- Não há **visibilidade total** das regras de negócio sem instrumentação ou integração.
- O eBPF não substitui traces semânticos, não deve capturar payloads de forma indiscriminada e tem requisitos de kernel e de permissão.
- O agente deve **detectar as capacidades na inicialização** e recorrer ao procfs/journald quando o eBPF não estiver disponível.
- Segredos, corpos de requisições e conteúdo sensível **não são coletados por padrão**.
- Todo evento identifica PID, cgroup, host, serviço, implantação e timestamp. O pipeline deve lidar com a **reutilização de PID** e com **relógios divergentes**.

Na v0.1, o agente vê apenas o que o kernel exporta por meio do procfs, do sysfs e do cgroup v2, e somente para os namespaces em que roda. [O que um contêiner não consegue ver](deployment.md#what-a-container-cannot-see) lista o que muda em um contêiner. Uma amostra carrega o nome de uma métrica, rótulos e um timestamp. Ela não carrega PID nem implantação, então a reutilização de PID ainda não se manifesta. O armazenamento rejeita uma amostra até um segundo mais antiga que o ponto mais recente da sua série e a conta em `agent.samples_rejected_total`. Um recuo maior é tomado como uma mudança do relógio: a amostra é aceita, a série registra uma interrupção com o motivo `clock_step`, e as janelas que os observadores leem começam nessa amostra. Um relógio que anda para trás não faz o agente deixar de ser saudável.

## Mecanismo de inteligência de eventos {#event-intelligence-engine}

Pipeline em Rust:

```mermaid
flowchart LR
  A["Coleta assíncrona"] --> B["Normalização"]
  B --> C["Mascaramento"]
  C --> D["Agregação por janela"]
  D --> E["Fingerprints de logs<br/>e deduplicação"]
  E --> F["Features"]
  F --> G["Detecção de anomalias"]
  G --> H["Correlação local"]
  H --> I["Pacote de evidências"]
```

- **Técnicas:** histogramas/quantis aproximados, taxas, derivadas, EWMA, MAD, detecção de pontos de mudança e modelos compactos.
- **Histórico:** um buffer circular limitado (por exemplo, 15 minutos) mais referências às evidências.
- **Prioridade:** eventos importantes recebem prioridade; a perda de dados é contabilizada.

O que existe na v0.1:

| Etapa | Na v0.1 |
|---|---|
| Coleta assíncrona | Implementada como rodadas síncronas. Os coletores rodam um após o outro. |
| Normalização | Implementada. Todo coletor devolve amostras com um nome de métrica, uma unidade, rótulos e um timestamp. |
| Mascaramento | Não implementado. O agente lê números do procfs, do sysfs e dos cgroups, não logs nem payloads. |
| Agregação por janela | Implementada em `sysora-event-engine`: uma série limitada por métrica e conjunto de rótulos, com média, desvio padrão, mediana, MAD, mínimo, máximo e uma tendência de mínimos quadrados sobre uma janela. |
| Fingerprints de logs e deduplicação | Não implementados. Não há fonte de logs. |
| Features | Implementadas apenas para modelos. Um modelo lê janelas de séries nomeadas como suas entradas. |
| Detecção de anomalias | Implementada em `sysora-observers`: detectores de limiar, previsão, anomalia e mudança, e modelos, todos como [observadores](observers.md). |
| Correlação local | Parcialmente. Achados do mesmo domínio se juntam em um incidente. Não há correlação entre domínios. |
| Pacote de evidências | Parcialmente. Um achado carrega evidências numéricas, como o valor e o limite que ele ultrapassou. Logs, traces e diffs não são anexados. |

| Técnica | Na v0.1 |
|---|---|
| Taxas e deltas por rodada | Implementado: as métricas `*_per_second` e o sinal `delta` das regras de limiar. |
| Mediana e MAD, detecção de pontos de mudança | Implementado: o detector de anomalia usa a mediana e o MAD, e o detector de mudança é um CUSUM. |
| Tendência | Implementado: o detector de previsão ajusta uma reta de mínimos quadrados e estima quando um limite é atingido. |
| Modelos compactos | Implementado como um loader e um observador. O pacote `sysora-trained` traz três modelos Nano, apenas com evidências do Lab. |
| Histogramas e quantis aproximados, EWMA | Conceptual. |

O histórico é um buffer circular por série, de 360 pontos por padrão. No intervalo padrão, isso é uma hora (`store.capacity_per_series`). As referências às evidências e a prioridade dos eventos são Conceptual. A perda é contada em `agent.samples_rejected_total` e `agent.sink_errors_total`.

## Observabilidade adaptativa {#adaptive-observability}

A intensidade da coleta segue o estado do host:

| Estado | Comportamento |
|---|---|
| `NORMAL` | Amostragem baixa; métricas a cada 10 s como ponto de partida |
| `SUSPECT` | Aumentar a coleta direcionada |
| `INVESTIGATE` | Traces/diagnósticos específicos sob um orçamento |
| `CRITICAL` | Acionar o Hub e o LLM |
| `RECOVERY` | Verificar e depois reduzir a coleta com histerese |

Conceptual, previsto para o [M1](roadmap.md#m1-governor-schedules-and-bounded-flow), em que os estados passam a ser os níveis do [governor](budgets.md#the-governor). O agente v0.1 não tem estados. Ele coleta a cada `agent.interval`, e o intervalo não muda enquanto o agente roda.

Os estados e o seu significado vêm da especificação. As transições abaixo são **illustrative** e precisam ser definidas e testadas durante o M1.

```mermaid
stateDiagram-v2
  [*] --> NORMAL
  NORMAL --> SUSPECT: sinal fraco de anomalia
  SUSPECT --> NORMAL: o sinal se dissipa
  SUSPECT --> INVESTIGATE: anomalia confirmada
  INVESTIGATE --> CRITICAL: incidente declarado
  INVESTIGATE --> RECOVERY: o sinal desaparece
  CRITICAL --> RECOVERY: ação verificada ou incidente encerrado
  RECOVERY --> NORMAL: estável durante o período de histerese
  RECOVERY --> SUSPECT: o sinal volta
```

Regras que sempre se aplicam:

- Existem tetos rígidos de custo em **todos** os estados.
- Nunca instrumentar mais se isso piorar a pressão do host.

## Exemplo resolvido de volume (hipotético) {#worked-volume-example-hypothetical}

- 20 hosts × 100 eventos/s = **172,8 milhões de eventos/dia**.
- A 200 bytes/evento ≈ **34,56 GB/dia** antes da agregação.
- Dois incidentes por host por dia ⇒ 40 investigações antes da deduplicação, cada uma possivelmente com várias chamadas.

Conclusão: um LLM nunca deve processar esse volume continuamente. Ele vê incidentes, não o fluxo.

## Desempenho e isolamento {#performance-and-isolation}

- Tokio, canais limitados, buffers circulares e processamento em lote.
- Backpressure interno que **nunca propaga bloqueio às aplicações**.
- Amostragem adaptativa, prioridades, TTLs, deduplicação, circuit breakers e jitter.
- Spool em disco limitado.
- cgroups / `CPUQuota` / `MemoryMax` do systemd e um limite de threads para o agente.
- Não rastrear toda chamada de sistema continuamente; manter as agregações no kernel quando apropriado.
- Limitar a cardinalidade dos rótulos.
- Watchdog, encerramento ordenado e um health check do próprio agente.

O que existe na v0.1:

| Intenção de design | Na v0.1 |
|---|---|
| Tokio, canais limitados, buffers circulares e processamento em lote | Os buffers circulares estão implementados, um por série, limitados por `store.capacity_per_series` e `store.max_series`. O agente é síncrono. Não tem runtime assíncrono nem canal entre as etapas. Além da thread principal, uma thread chamada `sysora-signals` espera por SIGINT e SIGTERM, e uma rodada inicia threads de vida curta para dois coletores, veja o parágrafo abaixo da tabela. Os registros vão para os sinks uma vez por rodada. Tokio, canais e processamento em lote são Conceptual. |
| Backpressure que nunca bloqueia as aplicações | Nenhuma aplicação fala com o agente, então nada pode bloquear uma. Os sinks são escritos dentro da rodada, então um sink que nunca retorna paralisa a rodada. Travamentos não são isolados. O arquivo de status deixa de ser atualizado, e `sysora health` falha. |
| Amostragem adaptativa, prioridades, TTLs, deduplicação, circuit breakers e jitter | Parcialmente. Um coletor com falha aplica backoff, o que funciona como um circuit breaker. Uma série que deixa de reportar expira após `store.stale_after`. A histerese e um incidente por domínio reduzem as repetições. O agendamento não tem jitter. A amostragem adaptativa e as prioridades são Conceptual. |
| Spool em disco limitado | Não implementado. O sink de arquivo é limitado a `keep` + 1 arquivos de no máximo `max_bytes` cada. É um log, não um spool para entrega adiada. |
| cgroups, `CPUQuota`, `MemoryMax` e um limite de threads | A unit do systemd define `MemoryMax=256M` e `TasksMax=64`, e nenhum `CPUQuota`. O DaemonSet define um request de CPU e um limite de memória. Veja [Dimensionamento de recursos](deployment.md#resource-sizing). |
| Nenhum rastreamento contínuo de chamadas de sistema | Não se aplica até que o eBPF exista. |
| Limitar a cardinalidade dos rótulos | Implementado. O armazenamento guarda no máximo `store.max_series` séries, e cada coletor limita os mounts, dispositivos, interfaces ou cgroups que mede. |
| Watchdog, encerramento ordenado e um health check | O encerramento ordenado e o health check estão implementados. SIGINT e SIGTERM fazem o flush dos sinks e escrevem um status final, e `sysora health` lê o arquivo de status. O arquivo de status também nomeia o processo do agente em `pid`, e `sysora stop` o usa para encontrar o agente, veja [`agent stop` e `stop`](cli.md#agent-stop-and-stop). Não há watchdog. |

**Threads.** O agente tem a thread principal e a `sysora-signals`. Dois coletores fazem leituras que podem bloquear, cada um em uma thread própria, para que uma leitura bloqueada não consiga parar uma rodada. O coletor de sistemas de arquivos mantém um pool de threads `sysora-statvfs` entre as rodadas. Ele pega uma thread ociosa para cada mount que sonda, só inicia uma nova thread quando nenhuma está ociosa, inicia todos os probes de um lote antes de ler qualquer resultado e mantém no máximo `collectors.filesystem.max_mounts` threads ociosas. Uma thread cujo `statvfs` não retornou até `probe_deadline` fica com o seu mount, que é reportado como travado e não é sondado de novo até a chamada retornar. Com os 8 mounts da máquina de desenvolvimento, o agente tem 10 threads desde a primeira rodada e não inicia nenhuma outra depois. Quando `collectors.cgroup.names` está ativado, o coletor de cgroup inicia a `sysora-container-names` para a requisição ao runtime de contêineres, no máximo uma vez por `retry` enquanto um contêiner não tem nome e nunca mais de uma por vez, veja [`collectors.cgroup.names`](configuration.md#collectorscgroupnames). Verify: a unit do systemd define `TasksMax=64`, que também é o padrão de `max_mounts`, então um host com muitos mounts pode não conseguir iniciar todas as threads de probe. O mount seria então ignorado e o coletor de sistemas de arquivos reportado como degradado. Isso vem da leitura do código e não foi testado em um host assim.

## Metas iniciais (a validar, não garantias) {#initial-targets-to-validate-not-guarantees}

- Agente sem os modelos opcionais do lado do host ≤ 100 MB de RSS.
- Modelos do lado do host: até mais 100 MB de memória residente combinados (um teto, não uma meta; veja o [ADR 0004](adr/0004-host-model-memory-budget.md)). O pior caso é, portanto, de cerca de 200 MB, aproximadamente 5% de um host de 4 GB.
- ≤ 1% de um núcleo em média sob carga normal.
- Aumento do p95 da aplicação < 1%.
- Métricas a cada 10 s; buffer circular de 15 minutos dentro de um orçamento de memória.
- 20 hosts compartilhando um Hub.

Plano de validação: benchmark em um host de 4 GB executando uma carga de trabalho PHP, com e sem o agente; testar saturação, desconexão, filas cheias, perda de eventos, concorrência e tempestades de incidentes. Os limites devem ser adaptados ao hardware.

Estas são metas. Elas continuam sendo metas até serem medidas e os resultados serem publicados aqui. Dois limites da v0.1 vêm do código e não de uma medição. O armazenamento de séries guarda no máximo 360 pontos de 16 bytes para cada uma de 4096 séries por padrão, o que dá 22,5 MiB, e os modelos são carregados dentro de `models.memory_budget_mb`. O buffer circular padrão é mais longo que a meta de 15 minutos: uma hora no intervalo padrão. As metas relacionadas ao Hub são Conceptual, porque não existe Hub.

### Primeira medição {#first-measurement}

Existe uma primeira medição. É um smoke test do consumo de recursos, não o plano de validação acima. Rodou na máquina de desenvolvimento (Linux, 19 GiB de RAM) com um build de release, os 13 coletores, sem pacote de modelos e sem carga de trabalho. Depois da primeira rodada, o agente coletou cerca de 130 séries por rodada. Cada execução iniciou o agente, esperou dois segundos e então leu o tempo de CPU e a memória residente do processo em `/proc` durante toda a execução.

| Intervalo | Execução | CPU, fração de um núcleo | Memória residente | Threads |
| --- | --- | --- | --- | --- |
| 1 s | 40 s | 0,25% | 5,2 MiB | 2 |
| 10 s, o padrão | 60 s | 0,02% | 4,9 MiB | 2 |

O agente terminou com código de saída 0 ao receber SIGTERM. As duas threads são a thread principal e a `sysora-signals`. As threads de vida curta que alguns coletores iniciam dentro de uma rodada, listadas em [Desempenho e isolamento](#performance-and-isolation), não estão nesse número. `scripts/footprint.sh`, ou `make footprint`, repete a medição com qualquer binário, intervalo e duração. Em uma execução curta no intervalo padrão, a fração de CPU fica abaixo da resolução dos ticks de relógio que o `/proc` reporta, então use uma execução de um minuto ou mais.

A medição não registrou o commit em que rodou, e encontrou um binário de release de 3,0 MB. O build de release do commit 8bc0352 tem 3,5 MB (3.520.128 bytes): um executável x86_64 ligado dinamicamente à glibc e com os símbolos removidos, compilado com o perfil de release do `Cargo.toml` do workspace (`lto = "thin"`, `codegen-units = 1`, `strip = "symbols"`). A [medição de overhead](#overhead-against-v01) repete os números de CPU e de memória em um build posterior. O workflow de release gera binários musl, e o tamanho deles não foi medido.

O que isto não mostra: uma execução longa em que os buffers circulares se enchem, um host com milhares de séries ou centenas de contêineres, um pacote de modelos carregado, incidentes em andamento, um host de 4 GB e o efeito sobre uma carga de trabalho. As metas para esses casos continuam sem medição.

### Overhead em relação à v0.1 {#overhead-against-v01}

A meta do M0 é no máximo 0,5 MiB a mais de memória residente e 0,05% de um núcleo a mais do que a v0.1. Para verificá-la, `scripts/footprint.sh` mediu um build de release do código da v0.1 (commit `dbd0b58`, 3.006.696 bytes) e um build de release do código do commit `f0e8d50` (3.533.744 bytes, com a string de versão ainda `0.1.0-dev`), na máquina de desenvolvimento e com os modelos e o arquivo de status desligados. Os dois agentes rodaram ao mesmo tempo, e o que começava primeiro se alternava de um par para o seguinte, de modo que o outro trabalho da máquina recai sobre os dois. A máquina estava em uso, com uma média de carga de cerca de 3.

| Intervalo | Execução | v0.1, CPU | Agora, CPU | v0.1, residente | Agora, residente |
| --- | --- | --- | --- | --- | --- |
| 1 s | 120 s | 0,33% | 0,53% | 5,3 MiB | 6,1 MiB |
| 1 s | 120 s | 0,25% | 0,40% | 5,3 MiB | 6,1 MiB |
| 1 s | 120 s | 0,21% | 0,29% | 5,3 MiB | 6,1 MiB |
| 10 s | 300 s | 0,01% | 0,02% | 5,1 MiB | 5,8 MiB |
| 10 s | 300 s | 0,01% | 0,02% | 5,0 MiB | 5,8 MiB |

**A meta de memória não é atingida.** A memória residente é de 0,7 MiB a 0,8 MiB maior nos dois intervalos. **A meta de CPU é atingida no padrão de 10 s, e não a um segundo.** A diferença é de 0,01 ponto percentual a 10 s, o que equivale a alguns ticks de relógio de 10 ms em 300 s e, portanto, é uma medida grosseira, e de 0,08 a 0,20 ponto percentual a um segundo.

O que os dois builds mostram sobre a causa é parcial:

- **Memória.** Uma amostra de cada agente, 15 s depois do início, com intervalo de um segundo, discriminada por `/proc/<pid>/status`: as páginas associadas a arquivo passaram de 4.644 kB para 5.212 kB e as páginas anônimas de 512 kB para 736 kB. Dos 792 kB a mais, 568 kB são associados a arquivo, o que é cerca do tamanho do crescimento do binário, 527 KB.
- **CPU.** Uma contagem de chamadas de sistema ao longo de 12 rodadas a um segundo, feita com `strace -c -f`, mostra 97 chamadas `clone3` no agente atual e nenhuma na v0.1. O coletor de sistemas de arquivos inicia uma thread para cada mount em toda rodada, 8 nesta máquina, para sondá-lo sob um prazo limite, e cada thread leva cerca de uma dúzia de chamadas de sistema para iniciar e para terminar (`mmap`, `mprotect`, `sigaltstack`, `rt_sigprocmask`, `set_robust_list`, `munmap`, `madvise` e outras). O tempo que o `strace` atribui a essas chamadas extras soma alguns milissegundos por segundo, que é a ordem de grandeza da diferença a um segundo. Essa era a causa provável. Um pool de threads de probe que vivem entre as rodadas foi construído depois, e [o pool de probes](#the-probe-pool) mostra que ele eliminou a diferença a um segundo.

O que isto não mostra: outras máquinas e kernels, um pacote de modelos carregado, um host com muitos mounts, em que o número de threads de probe iniciadas em cada rodada crescia até `collectors.filesystem.max_mounts`, e um host de 2 GB ou 4 GB. Cinco pares não dão um intervalo para a diferença.

### O pool de probes {#the-probe-pool}

O coletor de sistemas de arquivos agora mantém as suas threads `statvfs` entre as rodadas, veja [Desempenho e isolamento](#performance-and-isolation). Foram feitas duas comparações na máquina de desenvolvimento, com o método da seção acima: o agente antes da mudança contra o agente depois dela, e a v0.1 contra o agente depois dela. O agente antes da mudança é a `main` no commit `a34c0fc` (4.313.400 bytes), o agente depois dela é o commit `708af26` (4.479.288 bytes, que também contém o comando `completions`), e a v0.1 é o commit `dbd0b58` (3.006.696 bytes). Os modelos e o arquivo de status estavam desligados, a máquina tinha 8 mounts e estava em uso, e os dois agentes de um par rodaram ao mesmo tempo.

Antes e depois da mudança:

| Intervalo | Execução | Antes, CPU | Depois, CPU | Antes, residente | Depois, residente | Threads |
| --- | --- | --- | --- | --- | --- | --- |
| 1 s | 120 s | 0,53% | 0,38% | 6,4 MiB | 6,4 MiB | 2, depois 10 |
| 1 s | 120 s | 0,56% | 0,38% | 6,3 MiB | 6,4 MiB | 2, depois 10 |
| 1 s | 120 s | 0,57% | 0,35% | 6,4 MiB | 6,4 MiB | 2, depois 10 |
| 10 s | 300 s | 0,06% | 0,03% | 6,3 MiB | 6,1 MiB | 2, depois 10 |
| 10 s | 300 s | 0,05% | 0,04% | 6,1 MiB | 6,3 MiB | 2, depois 10 |

A v0.1 e depois da mudança:

| Intervalo | Execução | v0.1, CPU | Depois, CPU | v0.1, residente | Depois, residente |
| --- | --- | --- | --- | --- | --- |
| 1 s | 120 s | 0,32% | 0,35% | 5,1 MiB | 6,0 MiB |
| 1 s | 120 s | 0,30% | 0,35% | 5,1 MiB | 6,4 MiB |
| 1 s | 120 s | 0,31% | 0,35% | 5,1 MiB | 6,3 MiB |
| 10 s | 300 s | 0,03% | 0,03% | 4,9 MiB | 6,2 MiB |
| 10 s | 300 s | 0,03% | 0,04% | 4,9 MiB | 6,2 MiB |

- **CPU.** A um segundo, a mudança reduziu de 0,15 a 0,22 ponto percentual de um núcleo nos três pares, e o agente depois dela usa de 0,03 a 0,05 ponto percentual a mais que a v0.1. No padrão de 10 s, a diferença em relação à v0.1 é de 0,00 a 0,01 ponto percentual. A meta de 0,05 ponto percentual do M0 é atendida nos cinco pares, e em um deles no limite, porque os valores têm uma resolução de 0,01 ponto percentual. Isso apoia a leitura anterior de que iniciar uma thread para cada mount em toda rodada era a causa. O `strace -c -f` ao longo de cerca de 12 rodadas a um segundo contou 9 chamadas `clone3`, as 8 threads de probe e a `sysora-signals`, no lugar de 97.
- **Memória.** A mudança não a alterou: os dois agentes diferem em no máximo 0,2 MiB, nos dois sentidos. Em relação à v0.1, o agente usa de 0,9 MiB a 1,3 MiB a mais, então **a meta de memória continua não sendo atingida**. A diferença é maior que os 0,7 MiB a 0,8 MiB da medição anterior, e o binário é 0,9 MB maior do que era então, mas o crescimento não foi discriminado por tipo neste build, então a sua causa não é conhecida.
- **O coletor isolado.** Um teste de benchmark descartável, que não está no repositório, rodou o coletor sobre 8 mounts simulados por 20.000 rodadas em um build de release. Uma rodada levou de 207 a 212 microssegundos de tempo de relógio e de 510 a 526 microssegundos de CPU antes da mudança, e 47 microssegundos e cerca de 101 microssegundos depois dela.

O que isto não mostra: outras máquinas e kernels, um pacote de modelos carregado, um host com muitos mounts, em que o pool mantém até `collectors.filesystem.max_mounts` threads durante todo o tempo em que o agente roda, e um host de 2 GB ou 4 GB. Cinco pares não dão um intervalo para as diferenças.

### Verificação cruzada dos valores {#cross-checking-the-values}

`scripts/cross-check.sh BINARY`, ou `make cross-check`, tira um snapshot de três segundos e compara o que vê com outras ferramentas no mesmo host: `free` para memória e swap, `df` para cada sistema de arquivos que consegue ler, `/proc/loadavg` e `/proc/uptime`, `vmstat` para a CPU, `ss` para as conexões estabelecidas e `iostat` para os dispositivos de bloco. Para dar ao coletor de disco algo a medir, ele escreve com I/O direto no diretório temporário enquanto roda, no máximo 819 MB (200.000 blocos de 4 KiB) e por no máximo quatro segundos. Precisa de `free`, `df`, `vmstat`, `jq`, `awk` e `ss`, e sai com código 2 e uma mensagem que nomeia o primeiro que não encontra. O `iostat` é opcional: sem ele a verificação dos dispositivos de bloco é pulada, e a saída diz isso. Sai com código 1 se algum valor estiver fora da sua tolerância, e diz qual.

As tolerâncias não são zero, porque as ferramentas leem o kernel em instantes ligeiramente diferentes: nenhuma para os totais, um ponto percentual para a memória, meio ponto para o preenchimento dos sistemas de arquivos, 15 pontos para a CPU e para o tempo ocupado, e 30% para as taxas de disco. Na máquina de desenvolvimento (kernel 7.0, um dispositivo NVMe, um dispositivo SATA, um dispositivo de swap e zram), quatro execuções consecutivas deram 39 verificações e nenhuma diferença. Com uma escrita sustentada de cerca de 115 MB/s, o `iostat` e o agente deram 27.915 e 27.916 operações de escrita por segundo, e 44,80% ocupado contra 44,80%.

Isso mostra que as fórmulas concordam com as ferramentas padrão em um kernel e em um conjunto de dispositivos. Não mostra isso para outras distribuições e kernels, outros sistemas de arquivos ou estruturas de cgroups, e os golden files que o roadmap pede, de pelo menos seis combinações, ainda não existem.
