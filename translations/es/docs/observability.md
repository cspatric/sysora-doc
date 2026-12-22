# Observabilidad {#observability}

Sysora debe observar hosts **sin depender de OpenTelemetry** y sin exigir cambios en las aplicaciones. OpenTelemetry/OTLP se admite como un enriquecimiento opcional.

> Estado. El agente v0.1 implementa la parte de esta página sobre procfs, sysfs y cgroup v2: trece recolectores, un almacén de series acotado en memoria y los detectores que lo leen. [Qué recolecta el agente v0.1](#what-the-v01-agent-collects) lista todas las métricas que produce. El resto es intención de diseño, y las partes que ningún código implementa están marcadas como Conceptual.

## Fuentes de datos {#data-sources}

| Fuente | Señales | En la v0.1 |
|---|---|---|
| eBPF (Aya) | Eventos seleccionados de procesos, red, disco, planificación y latencias | Conceptual |
| `/proc`, `/sys`, cgroups v2, PSI | CPU, RSS, memoria, presión, I/O, límites y OOM | Implementado para el host y para los cgroups. El único RSS es el del propio agente. No hay datos por proceso. |
| journald, archivos de log | Errores, reinicios y mensajes de las aplicaciones | Conceptual |
| systemd | Estados y eventos de los servicios | Conceptual |
| Docker/containerd, Kubernetes (opcional) | Metadatos, ciclo de vida, recursos y eventos | Parcialmente. El runtime de contenedores, el orquestador y los nombres del pod, del namespace y del nodo se detectan sin conexión. El ciclo de vida y los eventos son Conceptual. |
| Git, metadatos de despliegue, Tree-sitter | Commits, diffs, estructura del código, versiones | Conceptual |
| Health checks HTTP, métricas nativas | Disponibilidad, latencia, señales específicas de cada servicio | Conceptual |
| OTLP/OpenTelemetry, SDKs opcionales | Traces, excepciones, spans y contexto de negocio | Conceptual |

Las fuentes de esta tabla las leen, o las leerán, los recolectores propios de Sysora. **No hace falta ningún exporter, sidecar recolector, Prometheus ni Grafana**; consulta [Autocontenido por diseño](architecture.md#self-contained-by-design).

Conceptual: la comprobación de capacidades de abajo todavía no existe. El agente v0.1 no tiene eBPF ni journald, así que siempre toma la rama alternativa, con procfs, cgroups v2 y PSI.

```mermaid
flowchart LR
  INIT["Inicialización del agente"] --> CAP{"¿eBPF compatible<br/>y permitido?"}
  CAP -- sí --> EB["Activar los probes eBPF seleccionados"]
  CAP -- no --> FB["Alternativa: procfs, cgroups v2, PSI, journald"]
  EB --> CORE["Pipeline común"]
  FB --> CORE
  OTLP["Entrada OTLP / SDK<br/>(opcional)"] -. enriquece .-> CORE
```

## Qué recolecta el agente v0.1 {#what-the-v01-agent-collects}

Una vez por cada `agent.interval`, 10 segundos por defecto, el agente ejecuta sus recolectores en un orden fijo. Cada recolector lee sus archivos bajo `paths.proc`, `paths.sys` y `paths.root` y devuelve muestras: un nombre de métrica, un valor, un timestamp y etiquetas. Las muestras pasan a un almacén de series acotado, y los observadores leen ese almacén. [La ronda del agente](architecture.md#the-agent-round) muestra la secuencia completa. [Configuración](configuration.md#collectors) lista el archivo que lee cada recolector y las claves que lo limitan.

- Un recolector que falla no detiene a los demás. Se reintenta tras saltarse 1, luego 2, luego 4 rondas, y así hasta 32, y `sysora status` muestra su estado.
- Un recolector cuya fuente de datos falta o no se puede leer, y que nunca ha funcionado, se muestra como `unavailable` y no se cuenta como error. Uno que funcionaba antes y luego falla queda `degraded`.
- Las tasas y los porcentajes que necesitan dos lecturas, como `cpu.usage_percent`, las métricas `*_stall_percent` y todas las métricas `*_per_second`, aparecen a partir de la segunda ronda.
- Las muestras se quedan en memoria. El grabador, que viene desactivado por defecto, es la excepción: escribe las muestras de cada ronda en un archivo de trace en el host, consulta [Grabación y replay](recording.md). Solo los hallazgos y los incidentes se escriben como registros, en los sinks.

### Métricas de los recolectores {#collector-metrics}

El tipo es `gauge` para un valor que puede subir y bajar, y `counter` para un total que solo crece. Las unidades son las de `sysora-telemetry`. La columna de etiquetas lista las claves de etiqueta de la serie.

| Recolector | Métrica | Tipo | Unidad | Etiquetas |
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

### Qué significan los valores {#what-the-values-mean}

Un recolector nunca reemplaza una lectura ausente o imposible por un número. Las reglas de abajo dicen cómo se ve eso en las series, y el registro de capacidades dice por qué.

- **Las tasas** son el aumento de un contador del kernel dividido por el intervalo entre dos lecturas de ese contador. El intervalo sale de un reloj monotónico que cada recolector lee en su propio turno, así que un salto del reloj de pared no altera una tasa. El reloj de pared solo sirve para fechar las muestras.
- **Un contador que retrocede**, por un reset o por un desbordamiento, no produce valor en esa ronda y nunca se reemplaza por un cero. La serie registra una interrupción con el motivo `counter_reset`, y las ventanas que leen los observadores empiezan después de ella. Las cuatro columnas de tiempo de `/proc/diskstats` son de 32 bits en la salida del kernel, así que un desbordamiento en una de ellas se compensa con una diferencia modular. Cualquier otra disminución es un reset.
- **`pressure.some_stall_percent` y `pressure.full_stall_percent`** son la fracción del tiempo entre dos lecturas en que había tareas en stall, calculada a partir del `total` acumulado que el kernel imprime en cada línea de presión, en microsegundos. Los campos `avg10`, `avg60` y `avg300` son promedios que el kernel suaviza a lo largo de 10, 60 y 300 segundos, así que van por detrás de un cambio. La fracción de stall cubre solo el intervalo del agente y sigue un cambio en una ronda. El kernel documenta el `total` para "ventanas de tiempo personalizadas" en su [documentación de PSI](https://docs.kernel.org/accounting/psi.html). Un valor superior a 100 causado por el momento en que ocurren las dos lecturas se limita a 100, un total que retrocede es una interrupción como la de cualquier otro contador, y una línea de presión que no imprime `total` no tiene serie de stall: el registro las lista como `unsupported`.
- **`pressure.full_*` con `resource="cpu"`** no se emite para el sistema en su conjunto. El kernel documenta la presión full de CPU como indefinida en ese caso e imprime ceros solo por compatibilidad, así que el registro lista las cuatro series como `unsupported`.
- **`net.tcp_retransmit_percent`** es la división de los segmentos retransmitidos entre la suma de los retransmitidos y los segmentos de datos enviados por primera vez (`TCPOrigDataSent` en `/proc/net/netstat`) en el intervalo. Solo se emite cuando esa suma es de al menos 100, de modo que un host casi inactivo no tiene valor, en lugar de tener un valor engañoso.
- **`kernel.file_handles_percent`** no tiene valor cuando `fs.file-max` es ilimitado. Un nivel de llenado superior a 100 se reporta tal como se leyó, lo cual es posible cuando se reduce un límite por debajo del uso actual.
- **`mem.available_bytes` y `mem.used_percent`** se omiten en un kernel que no imprime `MemAvailable`. El total y el swap se siguen reportando.
- **`cgroup.memory_working_set_bytes`** y su porcentaje se omiten cuando `memory.stat` no tiene `inactive_file`, porque sin él el valor sería `memory.current`.
- **La etiqueta `cgroup` `self`** nombra el cgroup en el que se ejecuta el agente. Cuando el agente lee el árbol del host y ese cgroup es la raíz, lo que el kernel marca con la ausencia de `cgroup.events`, la etiqueta es `root` y las series cubren todo el host.
- **La etiqueta `container`** se agrega a toda serie `cgroup.*` de un scope cuando `collectors.cgroup.names` está activado y el runtime de contenedores lista el contenedor. Su valor es el nombre del contenedor, limitado a `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`. La etiqueta `cgroup` sigue siendo la ruta y es la identidad del scope. Un scope que no es un contenedor, un contenedor que el runtime no lista y un contenedor cuyas consultas han fallado todas hasta ahora no tienen etiqueta `container`, y el agente nunca inventa una. Un nombre que se encontró permanece en sus series cuando falla una consulta posterior, hecha para otro contenedor. Cuando una consulta falla y una posterior tiene éxito, las series de ese scope cambian de identidad una vez, de `cgroup` solo a `cgroup` y `container`, y la serie nueva empieza sin historial. Un contenedor renombrado conserva su primer nombre hasta que se vuelve a crear. Consulta [`collectors.cgroup.names`](configuration.md#collectorscgroupnames).
- **Las rutas de cgroup que faltan o que `max_cgroups` recorta** marcan la fuente `cgroup` como degradada, con el motivo `not_present` o `limited` y una nota que nombra como máximo tres rutas. Las series de los demás cgroups se siguen reportando. Un comodín que no coincide con nada no se reporta. Consulta [Qué reporta el recolector de cgroup](configuration.md#what-the-cgroup-collector-reports).
- **Alcance.** En un contenedor, la carga, los recuentos de tareas, `vmstat`, PSI y `meminfo` describen el host, salvo que el runtime los virtualice, y el seguimiento de conexiones es por namespace de red. `cpu.cores` y `load.per_core_1m` cuentan las CPUs del host y no la cuota del cgroup.
- **Límites de entrada.** Un archivo de más de 8 MiB se rechaza y marca su recolector como degradado con el motivo `limited`. Un número que no puede ser una medición, como un promedio de carga que no es finito o es negativo, es un error de parseo. Un recuento de disponibles de `statvfs` con el bit más alto activado se lee como cero disponible, como hace `df`.

### Capacidades {#capabilities}

Cada recolector, y cada señal dentro de uno, tiene un estado de capacidad: `available`, `degraded`, `unsupported`, `denied`, `disabled` o `stuck`. Cada estado tiene un código de motivo, un detalle y el tiempo desde que se cumple. Un recolector que la configuración deja fuera se declara `disabled`. El agente registra un cambio en el log una sola vez, con un nivel que corresponde a su severidad, y `sysora status` lista todo lo que no está disponible. El archivo de estado lleva el registro completo. Un archivo que condiciona una serie y que el kernel rechaza se reporta como una señal `denied` que nombra la serie y la ruta, y las demás series del recolector se siguen reportando; un archivo ausente es silencioso, porque muchos kernels no lo tienen. El diseño está en el [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md).

### Signos vitales del agente {#agent-vitals}

El agente publica números sobre sí mismo como series, de modo que las mismas reglas que vigilan el host pueden vigilar al agente. Los valores describen el estado al final de la ronda anterior y se unen a las muestras de la siguiente. `agent.tick_duration_seconds` y `agent.collector_errors` empiezan en la segunda ronda.

| Métrica | Tipo | Unidad | Significado |
| --- | --- | --- | --- |
| `agent.tick_duration_seconds` | gauge | `seconds` | Cuánto duró la ronda anterior. |
| `agent.collector_errors` | gauge | `count` | Recolectores que fallaron en la ronda anterior. Un recolector que no está disponible no se cuenta. |
| `agent.series` | gauge | `count` | Series que guarda el almacén. |
| `agent.samples_rejected_total` | counter | `count` | Muestras que el almacén rechazó: por superar el límite de series, no finitas o fuera de orden. |
| `agent.sink_errors_total` | counter | `count` | Entregas fallidas a los sinks. |
| `agent.observer_faults_total` | counter | `count` | Panics y fallos leves de los observadores. |
| `agent.observers_disabled` | gauge | `count` | Observadores desactivados tras fallos repetidos. |
| `agent.open_incidents` | gauge | `count` | Incidentes que están abiertos. |
| `agent.models_loaded` | gauge | `count` | Modelos cargados desde el paquete de modelos. |
| `agent.models_rejected` | gauge | `count` | Modelos que el cargador rechazó. |

El recolector de proceso agrega `agent.memory_rss_bytes`, `agent.cpu_percent`, `agent.open_files` y `agent.threads`, que están en la tabla de arriba.

### Puntuaciones de los modelos {#model-scores}

Un modelo cargado publica una serie, `model.score`, con la etiqueta `model=<id>`. Es un gauge con la unidad `ratio`, entre 0 y 1. No la produce un recolector: el observador de modelos la agrega después de que se ejecutan los detectores, así que las reglas la ven en la ronda siguiente. Consulta [La serie `model.score`](observers.md#the-modelscore-series).

## Límites de lo que se puede ver {#limits-of-what-can-be-seen}

- No hay **visibilidad total** de las reglas de negocio sin instrumentación ni integración.
- eBPF no sustituye a los traces semánticos, no debe capturar payloads de forma indiscriminada y tiene requisitos de kernel y de permisos.
- El agente debe **detectar las capacidades al inicializarse** y recurrir a procfs/journald cuando eBPF no esté disponible.
- Los secretos, los cuerpos de las solicitudes y el contenido sensible **no se recolectan por defecto**.
- Todo evento identifica PID, cgroup, host, servicio, despliegue y timestamp. El pipeline debe tolerar la **reutilización de PIDs** y los **relojes divergentes**.

En la v0.1 el agente ve solo lo que el kernel exporta a través de procfs, sysfs y cgroup v2, y solo para los namespaces en los que se ejecuta. [Lo que un contenedor no puede ver](deployment.md#what-a-container-cannot-see) lista lo que cambia en un contenedor. Una muestra lleva el nombre de una métrica, etiquetas y un timestamp. No lleva PID ni despliegue, así que la reutilización de PID todavía no se da. El almacén rechaza una muestra que sea hasta un segundo más antigua que el punto más reciente de su serie y la cuenta en `agent.samples_rejected_total`. Un retroceso mayor se toma como un cambio del reloj: la muestra se acepta, la serie registra una interrupción con el motivo `clock_step`, y las ventanas que leen los observadores empiezan en esa muestra. Un reloj que retrocede no hace que el agente deje de estar sano.

## Motor de inteligencia de eventos {#event-intelligence-engine}

Pipeline en Rust:

```mermaid
flowchart LR
  A["Recolección asíncrona"] --> B["Normalización"]
  B --> C["Enmascaramiento"]
  C --> D["Agregación por ventana"]
  D --> E["Fingerprints de logs<br/>y deduplicación"]
  E --> F["Features"]
  F --> G["Detección de anomalías"]
  G --> H["Correlación local"]
  H --> I["Paquete de evidencias"]
```

- **Técnicas:** histogramas/cuantiles aproximados, tasas, derivadas, EWMA, MAD, detección de puntos de cambio y modelos compactos.
- **Historial:** un buffer circular acotado (por ejemplo, 15 minutos) más referencias a las evidencias.
- **Prioridad:** los eventos importantes tienen prioridad; la pérdida de datos se contabiliza.

Lo que existe en la v0.1:

| Etapa | En la v0.1 |
|---|---|
| Recolección asíncrona | Implementada como rondas síncronas. Los recolectores se ejecutan uno tras otro. |
| Normalización | Implementada. Cada recolector devuelve muestras con un nombre de métrica, una unidad, etiquetas y un timestamp. |
| Enmascaramiento | No implementado. El agente lee números de procfs, sysfs y cgroups, no logs ni payloads. |
| Agregación por ventana | Implementada en `sysora-event-engine`: una serie acotada por métrica y conjunto de etiquetas, con media, desviación estándar, mediana, MAD, mínimo, máximo y una tendencia por mínimos cuadrados sobre una ventana. |
| Fingerprints de logs y deduplicación | No implementados. No hay fuente de logs. |
| Features | Implementadas solo para modelos. Un modelo lee ventanas de series con nombre como sus entradas. |
| Detección de anomalías | Implementada en `sysora-observers`: detectores de umbral, previsión, anomalía y cambio, y modelos, todos como [observadores](observers.md). |
| Correlación local | Parcialmente. Los hallazgos del mismo dominio se unen en un incidente. No hay correlación entre dominios. |
| Paquete de evidencias | Parcialmente. Un hallazgo lleva evidencias numéricas, como el valor y el límite que cruzó. Los logs, los traces y los diffs no se adjuntan. |

| Técnica | En la v0.1 |
|---|---|
| Tasas y deltas por ronda | Implementadas: las métricas `*_per_second` y la señal `delta` de las reglas de umbral. |
| Mediana y MAD, detección de puntos de cambio | Implementados: el detector de anomalías usa la mediana y el MAD, y el detector de cambio es un CUSUM. |
| Tendencia | Implementada: el detector de previsión ajusta una recta por mínimos cuadrados y estima cuándo se alcanza un límite. |
| Modelos compactos | Implementados como un cargador y un observador. El paquete `sysora-trained` incluye tres modelos Nano, solo con evidencias del Lab. |
| Histogramas y cuantiles aproximados, EWMA | Conceptual. |

El historial es un buffer circular por serie, de 360 puntos por defecto. Con el intervalo por defecto eso es una hora (`store.capacity_per_series`). Las referencias a las evidencias y la prioridad de los eventos son Conceptual. La pérdida se cuenta en `agent.samples_rejected_total` y `agent.sink_errors_total`.

## Observabilidad adaptativa {#adaptive-observability}

La intensidad de la recolección sigue el estado del host:

| Estado | Comportamiento |
|---|---|
| `NORMAL` | Muestreo bajo; métricas cada 10 s como punto de partida |
| `SUSPECT` | Aumentar la recolección dirigida |
| `INVESTIGATE` | Traces/diagnósticos específicos bajo un presupuesto |
| `CRITICAL` | Activar el Hub y el LLM |
| `RECOVERY` | Verificar y luego reducir la recolección con histéresis |

Conceptual, previsto para el [M1](roadmap.md#m1-governor-schedules-and-bounded-flow), donde los estados pasan a ser los niveles del [governor](budgets.md#the-governor). El agente v0.1 no tiene estados. Recolecta cada `agent.interval`, y el intervalo no cambia mientras se ejecuta.

Los estados y su significado vienen de la especificación. Las transiciones de abajo son **illustrative** y deben definirse y probarse durante el M1.

```mermaid
stateDiagram-v2
  [*] --> NORMAL
  NORMAL --> SUSPECT: señal débil de anomalía
  SUSPECT --> NORMAL: la señal se disipa
  SUSPECT --> INVESTIGATE: anomalía confirmada
  INVESTIGATE --> CRITICAL: incidente declarado
  INVESTIGATE --> RECOVERY: señal ausente
  CRITICAL --> RECOVERY: acción verificada o incidente cerrado
  RECOVERY --> NORMAL: estable durante el período de histéresis
  RECOVERY --> SUSPECT: la señal vuelve
```

Reglas que siempre se aplican:

- Existen techos de costo estrictos en **todos** los estados.
- Nunca instrumentar más si hacerlo agravara la presión del host.

## Ejemplo resuelto de volumen (hipotético) {#worked-volume-example-hypothetical}

- 20 hosts × 100 eventos/s = **172,8 millones de eventos/día**.
- A 200 bytes/evento ≈ **34,56 GB/día** antes de la agregación.
- Dos incidentes por host y día ⇒ 40 investigaciones antes de la deduplicación, cada una posiblemente con varias llamadas.

Conclusión: un LLM nunca debe procesar este volumen de forma continua. Ve incidentes, no el flujo.

## Rendimiento y aislamiento {#performance-and-isolation}

- Tokio, canales acotados, buffers circulares y procesamiento por lotes.
- Backpressure interno que **nunca propaga bloqueos a las aplicaciones**.
- Muestreo adaptativo, prioridades, TTLs, deduplicación, circuit breakers y jitter.
- Spool en disco acotado.
- cgroups / `CPUQuota` / `MemoryMax` de systemd y un límite de hilos para el agente.
- No trazar cada llamada al sistema de forma continua; mantener las agregaciones en el kernel cuando corresponda.
- Acotar la cardinalidad de las etiquetas.
- Watchdog, cierre ordenado y un health check del propio agente.

Lo que existe en la v0.1:

| Intención de diseño | En la v0.1 |
|---|---|
| Tokio, canales acotados, buffers circulares y procesamiento por lotes | Los buffers circulares están implementados, uno por serie, acotados por `store.capacity_per_series` y `store.max_series`. El agente es síncrono. No tiene un runtime asíncrono ni un canal entre las etapas. Además del hilo principal, un hilo llamado `sysora-signals` espera SIGINT y SIGTERM, y una ronda inicia hilos de vida corta para dos recolectores, consulta el párrafo de debajo de la tabla. Los registros van a los sinks una vez por ronda. Tokio, los canales y el procesamiento por lotes son Conceptual. |
| Backpressure que nunca bloquea las aplicaciones | Ninguna aplicación habla con el agente, así que nada puede bloquear a una. Los sinks se escriben dentro de la ronda, así que un sink que nunca retorna paraliza la ronda. Los cuelgues no están aislados. El archivo de estado deja de actualizarse, y `sysora health` falla. |
| Muestreo adaptativo, prioridades, TTLs, deduplicación, circuit breakers y jitter | Parcialmente. Un recolector que falla aplica backoff, lo que actúa como un circuit breaker. Una serie que deja de reportar caduca tras `store.stale_after`. La histéresis y un incidente por dominio reducen las repeticiones. La planificación no tiene jitter. El muestreo adaptativo y las prioridades son Conceptual. |
| Spool en disco acotado | No implementado. El sink de archivo está acotado a `keep` + 1 archivos de como máximo `max_bytes` cada uno. Es un log, no un spool para entrega diferida. |
| cgroups, `CPUQuota`, `MemoryMax` y un límite de hilos | La unit de systemd define `MemoryMax=256M` y `TasksMax=64`, y ningún `CPUQuota`. El DaemonSet define un request de CPU y un límite de memoria. Consulta [Dimensionamiento de recursos](deployment.md#resource-sizing). |
| Sin trazado continuo de llamadas al sistema | No aplica hasta que exista eBPF. |
| Acotar la cardinalidad de las etiquetas | Implementado. El almacén guarda como máximo `store.max_series` series, y cada recolector limita los mounts, dispositivos, interfaces o cgroups que mide. |
| Watchdog, cierre ordenado y un health check | El cierre ordenado y el health check están implementados. SIGINT y SIGTERM hacen flush de los sinks y escriben un estado final, y `sysora health` lee el archivo de estado. El archivo de estado también nombra el proceso del agente en `pid`, y `sysora stop` lo usa para encontrar al agente, consulta [`agent stop` y `stop`](cli.md#agent-stop-and-stop). No hay watchdog. |

**Hilos.** El agente tiene su hilo principal y `sysora-signals`. Dos recolectores hacen lecturas que pueden bloquearse, cada uno en un hilo propio, para que una lectura bloqueada no pueda detener una ronda. El recolector de sistemas de archivos mantiene un pool de hilos `sysora-statvfs` entre rondas. Toma un hilo inactivo para cada mount que sondea, inicia un hilo nuevo solo cuando ninguno está inactivo, inicia todos los probes de un lote antes de leer cualquier resultado y mantiene como máximo `collectors.filesystem.max_mounts` hilos inactivos. Un hilo cuyo `statvfs` no ha vuelto cuando llega `probe_deadline` se queda con su mount, que se reporta como colgado y no se vuelve a sondear hasta que la llamada vuelva. Con los 8 mounts de la máquina de desarrollo, el agente tiene 10 hilos desde su primera ronda y no inicia ningún otro después. Cuando `collectors.cgroup.names` está activado, el recolector de cgroup inicia `sysora-container-names` para la solicitud al runtime de contenedores, como máximo una vez por `retry` mientras un contenedor no tiene nombre y nunca más de uno a la vez, consulta [`collectors.cgroup.names`](configuration.md#collectorscgroupnames). Verify: la unit de systemd define `TasksMax=64`, que también es el valor por defecto de `max_mounts`, así que un host con muchos mounts puede no poder iniciar todos los hilos de probe. El mount se omitiría entonces y el recolector de sistemas de archivos se reportaría como degradado. Esto sale de leer el código y no se ha probado en un host así.

## Metas iniciales (por validar, no garantías) {#initial-targets-to-validate-not-guarantees}

- Agente sin los modelos opcionales del lado del host ≤ 100 MB de RSS.
- Modelos del lado del host: hasta otros 100 MB de memoria residente combinados (un techo, no una meta; consulta el [ADR 0004](adr/0004-host-model-memory-budget.md)). El peor caso es, por tanto, de unos 200 MB, aproximadamente el 5% de un host de 4 GB.
- ≤ 1% de un núcleo en promedio con carga normal.
- Aumento del p95 de la aplicación < 1%.
- Métricas cada 10 s; buffer circular de 15 minutos dentro de un presupuesto de memoria.
- 20 hosts que comparten un Hub.

Plan de validación: benchmark en un host de 4 GB que ejecuta una carga de trabajo PHP, con y sin el agente; probar saturación, desconexión, colas llenas, pérdida de eventos, concurrencia y tormentas de incidentes. Los límites deberían adaptarse al hardware.

Estas son metas. Siguen siendo metas hasta que se midan y los resultados se publiquen aquí. Dos límites de la v0.1 salen del código y no de una medición. El almacén de series guarda como máximo 360 puntos de 16 bytes para cada una de las 4096 series por defecto, lo que da 22,5 MiB, y los modelos se cargan dentro de `models.memory_budget_mb`. El buffer circular por defecto es más largo que la meta de 15 minutos: una hora con el intervalo por defecto. Las metas relacionadas con el Hub son Conceptual, porque no existe un Hub.

### Primera medición {#first-measurement}

Existe una primera medición. Es un smoke test del consumo de recursos, no el plan de validación de arriba. Se ejecutó en la máquina de desarrollo (Linux, 19 GiB de RAM) con una compilación de release, los 13 recolectores, sin paquete de modelos y sin carga de trabajo. Tras la primera ronda, el agente muestreó unas 130 series por ronda. Cada ejecución inició el agente, esperó dos segundos y luego leyó el tiempo de CPU y la memoria residente del proceso desde `/proc` durante toda la ejecución.

| Intervalo | Ejecución | CPU, fracción de un núcleo | Memoria residente | Hilos |
| --- | --- | --- | --- | --- |
| 1 s | 40 s | 0,25% | 5,2 MiB | 2 |
| 10 s, el valor por defecto | 60 s | 0,02% | 4,9 MiB | 2 |

El agente terminó con código de salida 0 al recibir SIGTERM. Los dos hilos son el hilo principal y `sysora-signals`. Los hilos de vida corta que algunos recolectores inician dentro de una ronda, listados en [Rendimiento y aislamiento](#performance-and-isolation), no están en ese número. `scripts/footprint.sh`, o `make footprint`, repite la medición con cualquier binario, intervalo y duración. En una ejecución corta con el intervalo por defecto, la fracción de CPU queda por debajo de la resolución de los ticks de reloj que reporta `/proc`, así que usa una ejecución de un minuto o más.

La medición no registró el commit en el que se ejecutó, y encontró un binario de release de 3,0 MB. La compilación de release del commit 8bc0352 pesa 3,5 MB (3.520.128 bytes): un ejecutable x86_64 enlazado dinámicamente con glibc y sin símbolos, construido con el perfil de release del `Cargo.toml` del workspace (`lto = "thin"`, `codegen-units = 1`, `strip = "symbols"`). La [medición de overhead](#overhead-against-v01) repite las cifras de CPU y de memoria en una compilación posterior. El workflow de release compila binarios musl, y no se midió su tamaño.

Lo que esto no muestra: una ejecución larga en la que se llenen los buffers circulares, un host con miles de series o cientos de contenedores, un paquete de modelos cargado, incidentes en curso, un host de 4 GB y el efecto sobre una carga de trabajo. Las metas para esos casos siguen sin medirse.

### Overhead frente a la v0.1 {#overhead-against-v01}

La meta del M0 es como máximo 0,5 MiB más de memoria residente y 0,05% de un núcleo más que la v0.1. Para comprobarla, `scripts/footprint.sh` midió una compilación de release del código de la v0.1 (commit `dbd0b58`, 3.006.696 bytes) y una compilación de release del código del commit `f0e8d50` (3.533.744 bytes, con la cadena de versión todavía en `0.1.0-dev`), en la máquina de desarrollo y con los modelos y el archivo de estado desactivados. Los dos agentes se ejecutaron al mismo tiempo, y el que arrancaba primero se alternó de un par al siguiente, de modo que el resto del trabajo de la máquina recae sobre ambos. La máquina estaba en uso, con un promedio de carga de unos 3.

| Intervalo | Ejecución | v0.1, CPU | Ahora, CPU | v0.1, residente | Ahora, residente |
| --- | --- | --- | --- | --- | --- |
| 1 s | 120 s | 0,33% | 0,53% | 5,3 MiB | 6,1 MiB |
| 1 s | 120 s | 0,25% | 0,40% | 5,3 MiB | 6,1 MiB |
| 1 s | 120 s | 0,21% | 0,29% | 5,3 MiB | 6,1 MiB |
| 10 s | 300 s | 0,01% | 0,02% | 5,1 MiB | 5,8 MiB |
| 10 s | 300 s | 0,01% | 0,02% | 5,0 MiB | 5,8 MiB |

**La meta de memoria no se cumple.** La memoria residente es de 0,7 MiB a 0,8 MiB mayor en ambos intervalos. **La meta de CPU se cumple con los 10 s por defecto y no a un segundo.** La diferencia es de 0,01 puntos porcentuales a 10 s, que son unos pocos ticks de reloj de 10 ms en 300 s y por eso es una medida gruesa, y de 0,08 a 0,20 puntos porcentuales a un segundo.

Lo que muestran las dos compilaciones sobre la causa es parcial:

- **Memoria.** Una muestra de cada agente, 15 s después del arranque con un intervalo de un segundo, desglosada por `/proc/<pid>/status`: las páginas respaldadas por archivo pasaron de 4.644 kB a 5.212 kB y las páginas anónimas de 512 kB a 736 kB. De los 792 kB de más, 568 kB están respaldados por archivo, que es aproximadamente el tamaño del crecimiento del binario, 527 KB.
- **CPU.** Un recuento de llamadas al sistema a lo largo de 12 rondas a un segundo, hecho con `strace -c -f`, muestra 97 llamadas `clone3` en el agente actual y ninguna en la v0.1. El recolector de sistemas de archivos inicia un hilo por cada mount en cada ronda, 8 en esta máquina, para sondearlo con un plazo límite, y cada hilo necesita cerca de una docena de llamadas al sistema para arrancar y para terminar (`mmap`, `mprotect`, `sigaltstack`, `rt_sigprocmask`, `set_robust_list`, `munmap`, `madvise` y otras). El tiempo que `strace` atribuye a esas llamadas adicionales suma unos pocos milisegundos por segundo, que es el orden de magnitud de la diferencia a un segundo. Esa era la causa probable. Después se construyó un pool de hilos de probe que viven a lo largo de las rondas, y [el pool de probes](#the-probe-pool) muestra que eliminó la diferencia a un segundo.

Lo que esto no muestra: otras máquinas y kernels, un paquete de modelos cargado, un host con muchos mounts, donde el número de hilos de probe iniciados en cada ronda crecía hasta `collectors.filesystem.max_mounts`, y un host de 2 GB o 4 GB. Cinco pares no dan un intervalo para la diferencia.

### El pool de probes {#the-probe-pool}

El recolector de sistemas de archivos ahora conserva sus hilos `statvfs` entre rondas, consulta [Rendimiento y aislamiento](#performance-and-isolation). Se hicieron dos comparaciones en la máquina de desarrollo, con el método de la sección anterior: el agente antes del cambio frente al agente después de él, y la v0.1 frente al agente después de él. El agente anterior al cambio es `main` en el commit `a34c0fc` (4.313.400 bytes), el agente posterior es el commit `708af26` (4.479.288 bytes, que además incluye el comando `completions`), y la v0.1 es el commit `dbd0b58` (3.006.696 bytes). Los modelos y el archivo de estado estaban desactivados, la máquina tenía 8 mounts y estaba en uso, y los dos agentes de cada par se ejecutaron al mismo tiempo.

Antes y después del cambio:

| Intervalo | Ejecución | Antes, CPU | Después, CPU | Antes, residente | Después, residente | Hilos |
| --- | --- | --- | --- | --- | --- | --- |
| 1 s | 120 s | 0,53% | 0,38% | 6,4 MiB | 6,4 MiB | 2, luego 10 |
| 1 s | 120 s | 0,56% | 0,38% | 6,3 MiB | 6,4 MiB | 2, luego 10 |
| 1 s | 120 s | 0,57% | 0,35% | 6,4 MiB | 6,4 MiB | 2, luego 10 |
| 10 s | 300 s | 0,06% | 0,03% | 6,3 MiB | 6,1 MiB | 2, luego 10 |
| 10 s | 300 s | 0,05% | 0,04% | 6,1 MiB | 6,3 MiB | 2, luego 10 |

La v0.1 y después del cambio:

| Intervalo | Ejecución | v0.1, CPU | Después, CPU | v0.1, residente | Después, residente |
| --- | --- | --- | --- | --- | --- |
| 1 s | 120 s | 0,32% | 0,35% | 5,1 MiB | 6,0 MiB |
| 1 s | 120 s | 0,30% | 0,35% | 5,1 MiB | 6,4 MiB |
| 1 s | 120 s | 0,31% | 0,35% | 5,1 MiB | 6,3 MiB |
| 10 s | 300 s | 0,03% | 0,03% | 4,9 MiB | 6,2 MiB |
| 10 s | 300 s | 0,03% | 0,04% | 4,9 MiB | 6,2 MiB |

- **CPU.** A un segundo, el cambio redujo de 0,15 a 0,22 puntos porcentuales de un núcleo en los tres pares, y el agente posterior al cambio usa de 0,03 a 0,05 puntos porcentuales más que la v0.1. Con los 10 s por defecto, la diferencia con la v0.1 es de 0,00 a 0,01 puntos porcentuales. La meta de 0,05 puntos porcentuales del M0 se cumple en los cinco pares, y en uno de ellos justo en el límite, porque las cifras tienen una resolución de 0,01 puntos porcentuales. Esto respalda la lectura anterior de que iniciar un hilo por cada mount en cada ronda era la causa. `strace -c -f` a lo largo de unas 12 rondas a un segundo contó 9 llamadas `clone3`, los 8 hilos de probe y `sysora-signals`, en lugar de 97.
- **Memoria.** El cambio no la movió: los dos agentes difieren como máximo en 0,2 MiB, en ambos sentidos. Frente a la v0.1, el agente usa de 0,9 MiB a 1,3 MiB más, así que **la meta de memoria sigue sin cumplirse**. La brecha es mayor que los 0,7 MiB a 0,8 MiB de la medición anterior, y el binario es 0,9 MB mayor que entonces, pero el crecimiento no se desglosó por tipo en esta compilación, así que su causa no se conoce.
- **El recolector aislado.** Una prueba de benchmark desechable que no está en el repositorio ejecutó el recolector sobre 8 mounts simulados durante 20.000 rondas en una compilación de release. Una ronda tardó de 207 a 212 microsegundos de tiempo de reloj de pared y de 510 a 526 microsegundos de CPU antes del cambio, y 47 microsegundos y unos 101 microsegundos después.

Lo que esto no muestra: otras máquinas y kernels, un paquete de modelos cargado, un host con muchos mounts, donde el pool mantiene hasta `collectors.filesystem.max_mounts` hilos mientras el agente se ejecuta, y un host de 2 GB o 4 GB. Cinco pares no dan un intervalo para las diferencias.

### Verificación cruzada de los valores {#cross-checking-the-values}

`scripts/cross-check.sh BINARY`, o `make cross-check`, toma un snapshot de tres segundos y compara lo que ve con otras herramientas en el mismo host: `free` para la memoria y el swap, `df` para cada sistema de archivos que puede leer, `/proc/loadavg` y `/proc/uptime`, `vmstat` para la CPU, `ss` para las conexiones establecidas e `iostat` para los dispositivos de bloque. Para darle algo que medir al recolector de disco, escribe con I/O directo en el directorio temporal mientras se ejecuta, como máximo 819 MB (200.000 bloques de 4 KiB) y durante como máximo cuatro segundos. Necesita `free`, `df`, `vmstat`, `jq`, `awk` y `ss`, y sale con código 2 y un mensaje que nombra la primera que no encuentra. `iostat` es opcional: sin él se omite la comprobación de los dispositivos de bloque, y la salida lo dice. Sale con código 1 si algún valor queda fuera de su tolerancia, y dice cuál.

Las tolerancias no son cero, porque las herramientas leen el kernel en instantes ligeramente distintos: ninguna para los totales, un punto porcentual para la memoria, medio punto para el llenado de los sistemas de archivos, 15 puntos para la CPU y para el tiempo ocupado, y 30% para las tasas de disco. En la máquina de desarrollo (kernel 7.0, un dispositivo NVMe, un dispositivo SATA, un dispositivo de swap y zram), cuatro ejecuciones consecutivas dieron 39 comprobaciones y ninguna diferencia. Con una escritura sostenida de unos 115 MB/s, `iostat` y el agente dieron 27.915 y 27.916 operaciones de escritura por segundo, y 44,80% ocupado frente a 44,80%.

Eso muestra que las fórmulas coinciden con las herramientas estándar en un kernel y un conjunto de dispositivos. No lo muestra para otras distribuciones y kernels, otros sistemas de archivos o estructuras de cgroups, y los golden files que la hoja de ruta pide, de al menos seis combinaciones, todavía no existen.
