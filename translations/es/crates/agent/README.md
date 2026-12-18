# sysora-agent {#sysora-agent}

El agente de Sysora como biblioteca. Conecta los recolectores, los observadores y los modelos pequeños en un único bucle, agrupa los hallazgos en incidentes y escribe registros en sinks. El binario `sysora` es una capa fina en torno a él, y el mismo `Agent` se puede incrustar en tu propio programa.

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

## Una ronda {#one-round}

`Agent::tick` es todo el pipeline para un instante, y `Agent::run` lo llama con una cadencia fija hasta que se solicita un `Shutdown`.

1. Los recolectores leen el host y el agente añade sus propios signos vitales (ver más abajo).
2. Las muestras van al `SeriesStore`, un conjunto acotado de buffers circulares.
3. Cada observador del `Pipeline` examina la ronda: umbrales, previsiones, detectores de anomalía y de cambio, y todos los modelos que se instalaron con el agente. Un modelo es un observador más, no un sistema aparte.
4. Los hallazgos se agrupan en incidentes por dominio.
5. Los hallazgos y los cambios de los incidentes se convierten en registros y se publican en todos los sinks, marcados con el recurso en el que se ejecuta el agente.
6. Se reescribe el archivo de estado y se eliminan las series obsoletas.

`run` mantiene un calendario de plazos, así que una ronda lenta no desplaza la cadencia. Una ronda que supera el intervalo se salta las rondas perdidas en lugar de lanzarlas en ráfaga.

Nada de lo que ocurre en una ronda puede detener al agente. Un recolector que falla queda aislado y espera antes de reintentar, un observador que entra en pánico se desactiva tras tres fallos seguidos, un sink que falla se cuenta y se omite, y un archivo de estado que no se puede escribir se registra en el log una sola vez. El agente informa de cada uno de estos casos sobre sí mismo.

## Grabación y replay {#recording-and-replay}

Con `recorder.enabled`, el agente escribe en un trace las muestras y las interrupciones de series de cada ronda antes de analizarlas. `sysora_agent::replay` ejecuta un agente nuevo sobre un trace, con cualquier configuración y sin ningún recolector, y entrega los registros a un sink. Los sinks configurados, el archivo de estado y el grabador quedan apagados. El agente sigue detectando su entorno, lo que no cambia los registros, y carga el paquete de modelos desde `models.dir`. El mismo trace, la misma configuración y el mismo paquete de modelos dan los mismos registros, byte a byte. Consulta [Grabación y replay](../../docs/recording.md).

## Registros {#records}

Los registros son un objeto JSON por línea. `record` dice qué es, y `resource` identifica de dónde viene, así que un pipeline de logs puede enrutar por proveedor de nube, nodo o pod sin interpretar nada más. `schema`, `boot_id` y `seq` forman una cabecera que permite a un consumidor detectar huecos y reinicios, consulta [Registros](../../docs/observers.md#records).

```json
{"record":"finding","schema":2,"boot_id":"19b2f0c8a40-3a7f-0","seq":41,"resource":{"cloud.provider":"aws","host.name":"ip-10-0-3-17","k8s.namespace":"sysora","k8s.pod":"sysora-agent-x7k2p","service.name":"sysora-agent","service.version":"0.1.0-dev"},"at":1760000000000,"observer":"threshold","rule":"memory.high_usage","domain":"memory","severity":"warning","phase":"raised","metric":"mem.used_percent","labels":{},"summary":"Memory usage is high: mem.used_percent is 93 (above 90)","evidence":{"threshold":90.0,"value":93.0},"windows":[{"metric":"mem.used_percent","labels":{},"from":1760000000000,"to":1760000000000,"points":1}]}
```

Un registro de incidente lleva el incidente completo, con todos los hallazgos que forman parte de él, y `change` es `opened`, `updated` o `resolved`.

Los sinks implementan `Sink`. Los integrados escriben líneas JSON en stdout o en un archivo rotado por tamaño, y `MemorySink` recolecta registros para las pruebas. La entrega es de mejor esfuerzo por sink: un sink que falla descarta los registros de esa ronda y se reintenta en la siguiente, y `agent.sink_errors_total` cuenta la pérdida.

## Signos vitales {#vitals}

En cada ronda el agente publica lo que sabe de sí mismo como series normales, para que los mismos observadores puedan vigilarlo.

| Métrica | Significado |
| --- | --- |
| `agent.tick_duration_seconds` | cuánto tardó la ronda anterior |
| `agent.collector_errors` | recolectores que fallaron con un error en la ronda anterior |
| `agent.series` | series que guarda el almacén |
| `agent.samples_rejected_total` | muestras que el almacén rechazó: no finitas, fuera de orden o por encima del límite de series |
| `agent.sink_errors_total` | entregas fallidas a los sinks |
| `agent.observer_faults_total` | pánicos de observadores y errores de modelos |
| `agent.observers_disabled` | observadores apagados tras fallos repetidos |
| `agent.open_incidents` | incidentes abiertos en este momento |
| `agent.models_loaded`, `agent.models_rejected` | modelos del paquete instalado que se ejecutan y que fueron rechazados |

Los recolectores añaden las cifras a nivel de proceso `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files` y `agent.threads`. Las reglas por defecto generan hallazgos en el dominio `agent` cuando estos valores se salen de sus presupuestos. `sysora_agent::metric::catalog()` lista los signos vitales anteriores.

## Modelos {#models}

El agente abre el paquete en `models.dir`, verifica cada digest, carga lo que cabe en `models.memory_budget_mb` y añade un observador por modelo. Nunca falla por culpa de los modelos: un ajuste desactivado, un directorio ausente, un manifiesto ilegible, un archivo manipulado o un modelo por encima del presupuesto, cualquiera de estos casos deja al agente funcionando con los observadores estadísticos, y el resultado se ve como `ModelsStatus` y en el archivo de estado.

## Extender el agente {#extending-the-agent}

`AgentBuilder::sink` y `AgentBuilder::observer` añaden tus propios sinks y observadores junto a los integrados. Un observador personalizado se programa, se aísla y se reporta como cualquier otro: aparece en el archivo de estado, sus hallazgos abren incidentes, y tres pánicos seguidos lo desactivan sin detener al agente.

`examples/custom_observer.rs` es un programa completo con un observador y un sink. Ejecuta tres rondas contra el host en el que se inicia:

```console
$ cargo run -p sysora-agent --example custom_observer -- 80
```

## Archivo de estado {#status-file}

Cuando `status.enabled` está activado, el agente reescribe `status.path` después de cada ronda, de forma atómica, con un `StatusReport` en JSON: versión, estado, el id del proceso (`pid`), la salud de los recolectores, estadísticas de los observadores, modelos, sinks, contadores del almacén y los incidentes abiertos. `StatusReport::liveness` considera obsoleto al agente cuando el archivo tiene más de tres intervalos de antigüedad, y un agente detenido escribe `running: false`. Esto es lo que lee `sysora health`, así que sirve como probe de contenedor o de Kubernetes sin abrir un puerto. `pid` es opcional, así que un archivo de una versión anterior todavía se carga, y `sysora agent start` y `sysora stop` lo usan para encontrar al agente.

## Configuración {#configuration}

`Config` es un conjunto de datos simples y se deserializa a partir de TOML. Toda sección y toda clave es opcional, las claves desconocidas se rechazan, y `Config::validate` se ejecuta antes de que arranque nada.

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

| Sección | Qué controla |
| --- | --- |
| `agent` | el intervalo entre rondas, de al menos un segundo |
| `paths` | dónde están montados `/proc` y `/sys`, para los contenedores que observan su nodo |
| `store` | el historial que se conserva por serie, el límite de series y cuándo se descartan las series inactivas |
| `collectors` | qué recolectores se ejecutan y sus filtros |
| `observers` | secciones de los detectores, reglas por defecto, reglas personalizadas y agrupación de incidentes |
| `models` | si se carga el paquete instalado, dónde está y el presupuesto de memoria |
| `sinks` | adónde van los registros: `stdout` o `file` con rotación |
| `status` | el archivo de estado y si se escribe |
| `logging` | el nivel y el formato (`text` o `json`) de los logs del propio agente en stderr |

## Nube y contenedores {#cloud-and-containers}

El agente está pensado para ejecutarse como un `DaemonSet` o como un servicio en una máquina virtual.

- `Environment::detect` encuentra el proveedor de nube, el orquestador, el runtime de contenedores y la identidad del pod solo a partir de archivos y variables de entorno. Nunca llama a un servicio de metadatos, así que nada sale del host.
- Los registros van a stdout y los logs van a stderr, que es lo que recoge toda plataforma de contenedores.
- Con `hostPID`, un mount del `/sys` y del `/` del nodo, y `paths.sys`, `paths.root` y `collectors.filesystem.mounts_file` apuntando a ellos, un solo pod observa todo su nodo. Mantén `paths.proc` como `/proc` con `hostPID: true`.
- La memoria está acotada por los límites del almacén y por el presupuesto de los modelos, y el agente no necesita más privilegios que el acceso de lectura a esos archivos.

## Incrustar el agente {#embedding}

```rust,ignore
let shutdown = Shutdown::listen()?;
let mut agent = Agent::builder(Config::load("/etc/sysora/sysora.toml")?)
    .sink(MyForwarder::new())
    .build()?;
agent.run(&shutdown);
```

`Shutdown::listen` convierte `SIGINT` y `SIGTERM` en una parada ordenada. `Shutdown::new` da un handle que puedes activar tú mismo. Recargar la configuración sin reiniciar todavía no está implementado, y el agente no trata `SIGHUP`, así que esa señal lo termina de inmediato.
