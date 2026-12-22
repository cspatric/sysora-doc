# sysora-agent {#sysora-agent}

O agente do Sysora como biblioteca. Ele liga os coletores, os observadores e os modelos pequenos em um só loop, agrupa os achados em incidentes e escreve registros em sinks. O binário `sysora` é uma camada fina em torno dele, e o mesmo `Agent` pode ser embutido no seu próprio programa.

```text
collectors ──▶ samples ──▶ SeriesStore ──▶ Pipeline ──▶ findings ──▶ IncidentTracker
(procfs, cgroup v2)            ▲           statistical detectors             │
                               │           and small models                  ▼
                  the agent's own vitals                          records ──▶ sinks
                                                                        └──▶ status file
```

```rust
use sysora_agent::{Agent, Config, MemorySink, ModelsConfig, StatusConfig};
use sysora_telemetry::Timestamp;

let config = Config {
    models: ModelsConfig { enabled: false, ..ModelsConfig::default() },
    status: StatusConfig { enabled: false, ..StatusConfig::default() },
    sinks: Vec::new(),
    ..Config::default()
};

let sink = MemorySink::new();
let mut agent = Agent::builder(config).sink(sink.clone()).build()?;

let report = agent.tick(Timestamp::now());
assert!(report.samples > 0);
assert_eq!(agent.ticks(), 1);
# Ok::<(), sysora_agent::AgentError>(())
```

## Uma rodada {#one-round}

`Agent::tick` é o pipeline inteiro para um instante, e `Agent::run` o chama em uma cadência fixa até que um `Shutdown` seja solicitado.

1. Os coletores leem o host e o agente acrescenta os seus próprios sinais vitais (veja abaixo).
2. As amostras vão para o `SeriesStore`, um conjunto limitado de buffers circulares.
3. Cada observador do `Pipeline` examina a rodada: limiares, previsões, detectores de anomalia e de mudança, e todo modelo que foi instalado com o agente. Um modelo é só mais um observador, não um sistema separado.
4. Os achados são agrupados em incidentes por domínio.
5. Os achados e as alterações dos incidentes viram registros e são publicados em todos os sinks, marcados com o recurso em que o agente roda.
6. O arquivo de status é reescrito e as séries desatualizadas são removidas.

O `run` mantém um cronograma de prazos, então uma rodada lenta não desloca a cadência. Uma rodada que estoura o intervalo pula as rodadas perdidas em vez de disparar várias em sequência.

Nada em uma rodada pode parar o agente. Um coletor que falha é isolado e passa a esperar antes de tentar de novo, um observador que entra em pânico é desativado depois de três falhas seguidas, um sink que falha é contado e ignorado, e um arquivo de status que não pode ser escrito é registrado no log uma vez. O agente reporta cada um desses casos sobre si mesmo.

## Gravação e replay {#recording-and-replay}

Com `recorder.enabled`, o agente escreve as amostras e as interrupções de série de cada rodada em um trace antes de analisá-las. `sysora_agent::replay` executa um agente novo sobre um trace, com qualquer configuração e sem nenhum coletor, e entrega os registros a um sink. Os sinks configurados, o arquivo de status e o gravador ficam desligados. O agente ainda detecta o seu ambiente, o que não altera os registros, e carrega o pacote de modelos de `models.dir`. O mesmo trace, a mesma configuração e o mesmo pacote de modelos produzem os mesmos registros, byte a byte. Veja [Gravação e replay](../../docs/recording.md).

## Registros {#records}

Os registros são um objeto JSON por linha. `record` diz o que ele é, e `resource` identifica de onde ele veio, então um pipeline de logs pode rotear por provedor de nuvem, nó ou pod sem interpretar mais nada. `schema`, `boot_id` e `seq` formam um cabeçalho que permite a um consumidor detectar lacunas e reinícios, veja [Registros](../../docs/observers.md#records).

```json
{"record":"finding","schema":2,"boot_id":"19b2f0c8a40-3a7f-0","seq":41,"resource":{"cloud.provider":"aws","host.name":"ip-10-0-3-17","k8s.namespace":"sysora","k8s.pod":"sysora-agent-x7k2p","service.name":"sysora-agent","service.version":"0.1.0-dev"},"at":1760000000000,"observer":"threshold","rule":"memory.high_usage","domain":"memory","severity":"warning","phase":"raised","metric":"mem.used_percent","labels":{},"summary":"Memory usage is high: mem.used_percent is 93 (above 90)","evidence":{"threshold":90.0,"value":93.0},"windows":[{"metric":"mem.used_percent","labels":{},"from":1760000000000,"to":1760000000000,"points":1}]}
```

Um registro de incidente carrega o incidente inteiro, com todos os achados que fazem parte dele, e `change` é `opened`, `updated` ou `resolved`.

Os sinks implementam `Sink`. Os embutidos escrevem linhas JSON no stdout ou em um arquivo rotativo por tamanho, e `MemorySink` coleta registros para testes. A entrega é de melhor esforço por sink: um sink que falha perde os registros daquela rodada e é tentado de novo na rodada seguinte, e `agent.sink_errors_total` conta a perda.

## Sinais vitais {#vitals}

A cada rodada o agente publica o que sabe sobre si mesmo como séries comuns, para que os mesmos observadores possam vigiá-lo.

| Métrica | Significado |
| --- | --- |
| `agent.tick_duration_seconds` | quanto tempo a rodada anterior levou |
| `agent.collector_errors` | coletores que falharam com um erro na rodada anterior |
| `agent.series` | séries mantidas no armazenamento |
| `agent.samples_rejected_total` | amostras que o armazenamento recusou: não finitas, fora de ordem ou acima do limite de séries |
| `agent.sink_errors_total` | entregas que falharam para os sinks |
| `agent.observer_faults_total` | pânicos de observadores e erros de modelos |
| `agent.observers_disabled` | observadores desligados depois de falhas repetidas |
| `agent.open_incidents` | incidentes abertos no momento |
| `agent.models_loaded`, `agent.models_rejected` | modelos do pacote instalado que rodam e que foram recusados |

Os coletores acrescentam os números em nível de processo `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files` e `agent.threads`. As regras padrão geram achados no domínio `agent` quando esses valores saem dos seus orçamentos. `sysora_agent::metric::catalog()` lista os sinais vitais acima.

## Modelos {#models}

O agente abre o pacote em `models.dir`, verifica cada digest, carrega o que cabe em `models.memory_budget_mb` e adiciona um observador por modelo. Ele nunca falha por causa dos modelos: uma opção desativada, um diretório ausente, um manifesto ilegível, um arquivo adulterado ou um modelo acima do orçamento, qualquer um desses casos deixa o agente rodando com os observadores estatísticos, e o resultado fica visível como `ModelsStatus` e no arquivo de status.

## Estender o agente {#extending-the-agent}

`AgentBuilder::sink` e `AgentBuilder::observer` adicionam os seus próprios sinks e observadores ao lado dos embutidos. Um observador personalizado é agendado, isolado e reportado como qualquer outro: ele aparece no arquivo de status, seus achados abrem incidentes, e três pânicos seguidos o desativam sem parar o agente.

`examples/custom_observer.rs` é um programa completo, com um observador e um sink. Ele executa três rodadas no host em que é iniciado:

```console
$ cargo run -p sysora-agent --example custom_observer -- 80
```

## Arquivo de status {#status-file}

Quando `status.enabled` está ativado, o agente reescreve `status.path` depois de cada rodada, de forma atômica, com um `StatusReport` em JSON: versão, estado, o id do processo (`pid`), a saúde dos coletores, estatísticas dos observadores, modelos, sinks, contadores do armazenamento e os incidentes abertos. `StatusReport::liveness` considera o agente desatualizado quando o arquivo é mais antigo que três intervalos, e um agente parado escreve `running: false`. É isso que o `sysora health` lê, então ele funciona como probe de contêiner ou de Kubernetes sem abrir uma porta. `pid` é opcional, então um arquivo de uma versão anterior ainda carrega, e `sysora agent start` e `sysora stop` o usam para encontrar o agente.

## Configuração {#configuration}

`Config` é um conjunto de dados simples e é desserializado a partir de TOML. Toda seção e toda chave são opcionais, chaves desconhecidas são rejeitadas, e `Config::validate` roda antes de qualquer coisa iniciar.

```rust
use sysora_agent::{Config, SinkConfig};

let config = Config::from_toml(
    r#"
[agent]
interval = "15s"

[paths]
root = "/host"
sys = "/host/sys"

[collectors.filesystem]
mounts_file = "1/mounts"

[observers.threshold]
disable = ["cpu.iowait"]

[observers.incidents]
cooldown = "5m"

[models]
memory_budget_mb = 64

[[sinks]]
kind = "stdout"

[[sinks]]
kind = "file"
path = "/var/log/sysora/records.jsonl"
max_bytes = 33554432
keep = 5

[logging]
level = "info"
format = "json"
"#,
)?;

assert_eq!(config.sinks.len(), 2);
assert!(matches!(config.sinks[0], SinkConfig::Stdout {}));
# Ok::<(), sysora_agent::ConfigError>(())
```

| Seção | O que controla |
| --- | --- |
| `agent` | o intervalo entre as rodadas, de pelo menos um segundo |
| `paths` | onde `/proc` e `/sys` estão montados, para contêineres que observam o seu nó |
| `store` | o histórico mantido por série, o limite de séries e quando as séries inativas são descartadas |
| `collectors` | quais coletores rodam e os seus filtros |
| `observers` | seções dos detectores, regras padrão, regras personalizadas e agrupamento de incidentes |
| `models` | se o pacote instalado é carregado, onde ele fica e o orçamento de memória |
| `sinks` | para onde vão os registros: `stdout` ou `file` com rotação |
| `status` | o arquivo de status e se ele é escrito |
| `logging` | o nível e o formato (`text` ou `json`) dos logs do próprio agente no stderr |

## Nuvem e contêineres {#cloud-and-containers}

O agente foi feito para rodar como um `DaemonSet` ou como um serviço em uma máquina virtual.

- `Environment::detect` encontra o provedor de nuvem, o orquestrador, o runtime de contêiner e a identidade do pod apenas a partir de arquivos e variáveis de ambiente. Ele nunca chama um serviço de metadados, então nada sai do host.
- Os registros vão para o stdout e os logs vão para o stderr, que é o que toda plataforma de contêineres coleta.
- Com `hostPID`, um mount do `/sys` e do `/` do nó, e `paths.sys`, `paths.root` e `collectors.filesystem.mounts_file` apontando para eles, um único pod observa o nó inteiro. Mantenha `paths.proc` como `/proc` com `hostPID: true`.
- A memória fica restrita aos limites do armazenamento e ao orçamento dos modelos, e o agente não precisa de nenhum privilégio além de acesso de leitura a esses arquivos.

## Embutir o agente {#embedding}

```rust,ignore
let shutdown = Shutdown::listen()?;
let mut agent = Agent::builder(Config::load("/etc/sysora/sysora.toml")?)
    .sink(MyForwarder::new())
    .build()?;
agent.run(&shutdown);
```

`Shutdown::listen` transforma `SIGINT` e `SIGTERM` em um encerramento ordenado. `Shutdown::new` dá um handle que você mesmo pode acionar. Recarregar a configuração sem reiniciar ainda não está implementado, e o agente não trata `SIGHUP`, então esse sinal o encerra na hora.
