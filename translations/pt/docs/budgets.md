# Orçamentos de recursos {#resource-budgets}

> Metas. Todo número desta página é uma meta inicial a validar por medição, nunca uma garantia. Os que já existem como limites no código estão marcados como limites. Um orçamento é o contrato entre componentes: um componente que consome mais do que o seu orçamento deve ser degradado pelo governor, e uma mudança que aumenta um orçamento precisa de uma medição e de um ADR. Cada número é revisitado depois da primeira medição em hardware de referência ([experimento E1](research-plan.md#e1-overhead-and-budget-enforcement)).
>
> Status. O governor é Conceptual: a v0.1 não tem nenhum, e nada degrada um agente que consome mais do que um orçamento. O que existe são os limites no código, que esta página marca, e os tetos que o supervisor define: `MemoryMax=256M` e `TasksMax=64` na unit do systemd, e um limite de memória de 256Mi no DaemonSet. O CI não executa nenhum teste de consumo nem nenhum benchmark, e o workflow noturno executa apenas o teste de robustez dos coletores. O `scripts/footprint.sh`, iniciado à mão com `make footprint`, mede a CPU e a memória de um binário, e o teste de tempo `recorder_cost` é ignorado, a menos que seja solicitado. Toda parte desta página que não seja um limite no código nem uma medição é Conceptual.

## O envelope {#the-envelope}

Os limites externos vêm da [Observabilidade](observability.md#initial-targets-to-validate-not-guarantees) e do [ADR 0004](adr/0004-host-model-memory-budget.md). O plano de autonomia não os amplia. Ele os divide.

| Recurso | Envelope | Fonte |
|---|---|---|
| Memória residente do agente, sem modelos | No máximo 100 MiB | Metas de observabilidade |
| Modelos do host, residentes | No máximo 100 MB, configurável com `models.memory_budget_mb` | ADR 0004 |
| CPU | No máximo 1% de um núcleo em média | Metas de observabilidade |
| Latência da aplicação | Aumento do p95 abaixo de 1% | Metas de observabilidade |
| Hosts | Máquinas de 2 GB e de 4 GB | Direção de 2026-12-11 |

O agente hoje, segundo a [medição do pool de probes](observability.md#the-probe-pool): 6,1 MiB a 6,3 MiB residentes e 0,03% a 0,04% de um núcleo no intervalo padrão de 10 s, e 6,0 MiB a 6,4 MiB e 0,35% a 0,38% em 1 s, com 10 threads em um host com 8 mounts, que são as duas do agente e uma para cada mount sondado. A v0.1 mediu 4,9 MiB e 0,03% em 10 s, e 5,1 MiB e 0,30% a 0,32% em 1 s, nas mesmas execuções. Isso vale para uma máquina de desenvolvimento de 19 GiB sem carga de trabalho, então ainda não diz nada sobre um host de 2 GB. O binário de release tem 4,5 MB (4.479.288 bytes) no build de release com glibc, contra 3,0 MB da v0.1. As threads estão listadas em [Observabilidade](observability.md#performance-and-isolation).

## Alocação de memória {#memory-allocation}

Cada componente abaixo deve ter um teto que a sua própria estrutura de dados impõe. Na v0.1, apenas o nível bruto do armazenamento de séries tem um no código, e a linha do runtime se apoia em uma medição. As outras linhas são tetos Conceptual: nada os impõe, e alguns dos componentes ainda não existem. A soma fica abaixo do envelope, com folga.

| Componente | Teto | Base |
|---|---|---|
| Runtime, binário, parsers, configuração | 8 MiB | Medidos 5,8 MiB no padrão de 10 s no build atual e 4,9 MiB a 5,1 MiB na v0.1, com espaço para as novas fontes |
| Armazenamento de séries, nível bruto | 22,5 MiB | Limite no código: 4096 séries × 360 pontos × 16 bytes |
| Armazenamento de séries, níveis de longo horizonte | 6 MiB | Cerca de 64 séries × (1.440 pontos de um minuto + 4.032 pontos de cinco minutos) × 16 bytes = 5,3 MiB |
| Tabela de processos e árvore de cgroups, conjunto de trabalho | 8 MiB | Estimativa. Limitada pelo Top-K e pelos tetos de cgroups abaixo |
| Registro de entidades e grafo de conhecimento | 24 MiB | Estimativa. Até 20.000 nós e 100.000 arestas, a cerca de 150 bytes por nó e 100 bytes por aresta |
| Filas de eventos e spool, em memória | 8 MiB | Filas limitadas com uma política de descarte |
| Runtime de agentes: blackboard e investigações | 8 MiB | Estimativa |
| Buffers de features e área temporária da inferência | 8 MiB | Os pesos não são contados aqui, eles estão no orçamento do ADR 0004 |
| **Total** | **92,5 MiB** | Deixa 7,5 MiB abaixo do envelope |

As bases marcadas como estimativas são as primeiras a verificar. Se uma medição excede um teto, a estrutura de dados encolhe ou o marco que a adiciona não é aceito.

## Alocação de CPU {#cpu-allocation}

Conceptual. Estas parcelas são um plano: nada no código as mede nem as impõe por camada, e as investigações e as ferramentas não existem. Elas somam o envelope de 1%, em média ao longo de dez minutos.

| Camada | Parcela de um núcleo | Inclui |
|---|---|---|
| Percepção | 0,4% | Coletores por polling, fontes de eventos, varreduras de processos e de cgroups |
| Representação | 0,2% | Ingestão de séries, rollups, atualizações do grafo, extração de features |
| Cognição | 0,2% | Avaliadores e inferência de modelos |
| Agência | 0,1% em média, com rajadas | Investigações e ferramentas |
| Folga | 0,1% | |

As investigações são rajadas, então também têm um teto rígido. Uma chamada de ferramenta pode usar no máximo 250 ms de CPU. Uma investigação pode usar no máximo 2 s de CPU no total e rodar por no máximo 60 s. No máximo duas investigações rodam ao mesmo tempo. Uma investigação nunca leva o agente acima de 10% de um núcleo.

## Classes de custo de uma fonte {#cost-classes-of-a-source}

Conceptual, previsto para o [M1](roadmap.md#m1-governor-schedules-and-bounded-flow). Nenhuma fonte declara uma classe de custo na v0.1: todo coletor roda em um único agendamento, o de `agent.interval`, não importa quanto custe. No design, toda fonte declara uma classe de custo, e o governor planeja a cadência com ela. As classes são medidas, não presumidas. As duas medições abaixo foram feitas uma vez, na máquina de desenvolvimento, com Python lendo arquivos, então são um limite superior do custo das chamadas de sistema e apenas uma ilustração da dispersão.

| Classe | Custo de uma leitura | Exemplo |
|---|---|---|
| C0 | Menos de 50 µs | `/proc/meminfo`, `/proc/pressure/*`, `/proc/loadavg` |
| C1 | Menos de 1 ms | `/proc/<pid>/stat` de um processo: cerca de 10 µs aqui, 4,9 ms para todos os 461 processos |
| C2 | Menos de 10 ms | Um diretório de cgroup com seus `cpu.stat`, `memory.stat` e `io.stat` |
| C3 | 10 ms ou mais, ou adquire um lock do kernel | `/proc/<pid>/smaps_rollup`: cerca de 2,2 ms por processo aqui, 493 ms para 226 processos legíveis |

A dispersão é o argumento a favor de uma coleta que leva o custo em conta. Uma varredura completa de `stat` é barata o bastante para rodar a cada rodada em um laptop, e a 10 µs por processo custaria no máximo cerca de 0,5% de um núcleo a cada 10 s com 5.000 processos. O detalhe de memória por processo vindo de `smaps_rollup` é duzentas vezes mais caro por processo, então fica reservado aos poucos processos que uma investigação já está examinando. Os números reais vêm dos benchmarks em Rust do experimento E1.

## Cadência {#cadence}

Conceptual, exceto as linhas marcadas v0.1. O agente v0.1 executa todo coletor em um único agendamento, o de `agent.interval`, e nenhuma fonte tem cadência, piso nem teto próprios. Os valores abaixo são valores iniciais, a serem substituídos pelos resultados dos experimentos E3 e E4. No design, uma fonte também tem um piso e um teto que o governor não pode ultrapassar.

| Fonte | Cadência inicial | Notas |
|---|---|---|
| Memória, carga, CPU, pressão, vmstat | 10 s (v0.1) | Classe C0 |
| Disco, rede, TCP | 10 s (v0.1) | Classe C0 ou C1 |
| Capacidade do sistema de arquivos | 30 s | Precisa de um prazo por chamada, veja [S2](gap-analysis.md#scheduling-and-resource-control) |
| Varredura da tabela de processos | 30 s, adaptativa | Classe C1 por processo, limitada por um teto de processos lidos |
| Detalhe de processos, apenas os maiores consumidores | 30 s, adaptativa | No máximo 16 entidades |
| Percurso da árvore de cgroups | 60 s | Cgroups acompanhados a 10 s |
| Log do kernel, ciclo de vida, gatilhos de pressão | Orientada a eventos | Uma ativação só quando algo acontece |

## Disco, rede e registros {#disk-network-and-records}

| Item | Orçamento | Notas |
|---|---|---|
| Sink de arquivo de registros | 64 MiB por arquivo, 3 rotacionados | Limite no código: até cerca de 256 MiB, incluindo o arquivo ativo. Não há proteção contra falta de espaço livre, e uma escrita que falha é contada em `agent.sink_errors_total` |
| Gravador de séries para dados de treinamento | Desligado por padrão. 64 MiB por arquivo com 3 rotacionados, cerca de 256 MiB, quando ligado | Limite no código, os padrões de `recorder.max_bytes` e `recorder.keep`. Necessário para o experimento E0 e para o pipeline de treinamento |
| Rede | Nenhuma por padrão | O agente é local-first. Uma conexão com o Hub tem uma meta de 5 KiB/s em média e 64 KiB/s em rajadas |
| Exportação para OpenTelemetry | Desligada, a menos que configurada | Conceptual: a v0.1 não tem exportação. Integração opcional, nunca obrigatória |

## Cardinalidade limitada {#bounded-cardinality}

Um limite de séries que se enche por ordem de chegada protege a memória e mais nada. Cada métrica e cada fonte recebe o seu próprio teto, e um estouro tem um resultado definido.

A v0.1 só tem esse tipo de limite. `store.max_series` é um teto global, a partir do qual uma amostra de uma série nova é descartada e contada em `agent.samples_rejected_total`, e cada coletor limita os mounts, dispositivos, interfaces ou cgroups que mede. Os mecanismos da tabela são Conceptual.

| Mecanismo | Regra |
|---|---|
| Teto de séries por métrica | Uma métrica não pode ocupar mais do que o seu teto, então um único conjunto de rótulos ruidoso não consegue deixar as demais sem espaço |
| Teto por fonte | Uma fonte tem um teto total somando as suas métricas |
| Atribuição Top-K | Há séries por processo apenas para os K maiores consumidores de cada recurso, com histerese para que uma entidade não entre e saia a cada rodada. Todo o resto é agrupado em um único agregado `other` |
| Tetos de entidades | Nós, arestas e entidades por tipo têm teto. Processos de vida curta são agrupados em um nó de resumo por processo pai |
| Estouro | Um de três desfechos por métrica: descartar, agrupar em `other` ou manter os K maiores. Cada um é contado, nunca silencioso |

## O governor {#the-governor}

Conceptual, previsto para o [M1](roadmap.md#m1-governor-schedules-and-bounded-flow). Não existe governor na v0.1: nada no código vigia os orçamentos, move o agente entre níveis nem o faz sair quando a memória passa de um teto. Um agente que está acima de um orçamento continua rodando como está, e o que o protege são os limites no código e os tetos do seu supervisor. O que o agente faz hoje é reportar o seu próprio uso como séries, `agent.memory_rss_bytes`, `agent.cpu_percent` e `agent.tick_duration_seconds`, e as regras padrão `agent.memory`, `agent.cpu` e `agent.slow_rounds` geram um achado quando uma delas ultrapassa um limiar fixo. O resto desta seção é o design.

O governor vigia o uso que o próprio agente faz de cada orçamento e a profundidade das filas, e move o agente entre níveis. Cada movimento é um registro e um campo de status, então a degradação é observável.

| Nível | Quando | O que muda |
|---|---|---|
| Normal | Todos os orçamentos dentro de 80% | Cadências configuradas |
| Conserve | CPU ou memória acima de 80% do orçamento por três janelas, ou uma fila com mais da metade cheia | As fontes opcionais desaceleram para duas ou quatro vezes a sua cadência. As novas investigações esperam |
| Minimal | Acima do orçamento por mais três janelas | As fontes opcionais param. Os modelos param e os avaliadores estatísticos permanecem. As ferramentas param. Os níveis de longo horizonte são descartados |
| Safe | Um teto rígido atingido | Apenas os coletores essenciais e um heartbeat rodam. Se a memória continuar acima do teto, o agente sai de forma limpa, com o motivo no seu arquivo de status, para que o seu supervisor o reinicie |

Os níveis voltam um passo de cada vez, com histerese. Quando o próprio host está sob forte pressão, o governor dispensa primeiro as fontes que pesam para o host, e mantém os sinais essenciais baratos e os orientados a eventos, porque um host em apuros é o que mais precisa de dados.

## Como um orçamento é medido {#how-a-budget-is-measured}

| Orçamento | Medição | Na v0.1 |
|---|---|---|
| CPU por componente | Tempo de CPU da thread em torno de cada coleta, avaliação e chamada de ferramenta, mantido como uma média exponencial | Conceptual. O agente reporta o processo inteiro como `agent.cpu_percent` e a duração da última rodada como `agent.tick_duration_seconds`. O arquivo de status guarda a duração da última execução de cada coletor e de cada observador |
| Memória | Capacidades declaradas das estruturas limitadas, conferidas com o tamanho residente de `/proc/self/statm` | O tamanho residente é `agent.memory_rss_bytes`. Nada o compara com as capacidades declaradas. A regra padrão `agent.memory` usa limiares fixos de 150 e 250 MiB |
| Filas | Contadores de profundidade e de descarte, expostos como séries | Conceptual. Não há filas. As amostras que o armazenamento recusa e as entregas que falham para os sinks são contadas em `agent.samples_rejected_total` e `agent.sink_errors_total` |
| Inferência | Latência e contagem por modelo, expostas como séries | Conceptual. Um modelo publica `model.score`. O arquivo de status guarda as execuções e a última duração de cada observador de modelo, e nenhuma série faz isso |

O design é que o agente reporte tudo isso sobre si mesmo como séries, de modo que os orçamentos possam ser verificados em um host em execução sem ferramentas extras.

Conceptual. O plano é que o CI mantenha um teste de consumo com limiares fixos, e que um benchmark noturno nos hosts de referência reprove uma mudança que aumente um custo medido em mais de 10% sem uma atualização desta página. Nenhum dos dois existe. O CI não executa nenhum teste de consumo, e o workflow noturno executa apenas o teste de robustez dos coletores. O consumo é medido à mão com `scripts/footprint.sh`, ou `make footprint`, veja [Observabilidade](observability.md#first-measurement), e o teste ignorado `recorder_cost` mede o tempo do gravador, veja [Gravação e replay](recording.md#what-it-costs).

## Hosts de referência {#reference-hosts}

Conceptual. Este é o plano, e o repositório não guarda nenhum resultado para estes hosts. Os benchmarks usam o mesmo conjunto pequeno de hosts, para que os números possam ser comparados entre marcos.

| Nome | Perfil |
|---|---|
| R2 | x86_64, 2 vCPU, 2 GiB |
| R4 | x86_64, 4 vCPU, 4 GiB |
| A4 | aarch64, 2 vCPU, 4 GiB |

Na máquina de desenvolvimento, R2 e R4 são aproximados com máquinas virtuais ou com limites de cgroup, e os resultados dizem qual dos dois. Um número medido em uma aproximação não é reportado como um número de um host real desse tamanho.
