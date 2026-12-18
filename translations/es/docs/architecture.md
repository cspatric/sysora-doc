# Arquitectura {#architecture}

> Propuesta. Los nombres y los límites de los componentes son un punto de partida, que se irá refinando mediante [ADRs](adr/README.md). Solo está construido el agente de cada host. El [estado de la implementación](#implementation-status) indica qué partes existen, y el resto de esta página describe la intención de diseño, que es Conceptual salvo que se diga lo contrario.
>
> Actualización de dirección. La [arquitectura de autonomía](autonomy.md), el [runtime de agentes](agent-runtime.md) y [Módulos](modules.md) amplían esta página con una capa de percepción, un grafo de entidades, agentes de host, proveedores de modelos, un Coder y un plano de ejecución, como propuestas que esperan aprobación. Donde difieren de lo que sigue, son la propuesta más reciente, y esta página se actualiza cuando se aceptan. Sus "microagentes" son los modelos Nano de esos documentos.

## Visión general {#overview}

```mermaid
flowchart TD
  A[Linux / aplicaciones / contenedores] --> B[Sysora Agent - Rust]
  B --> C[Normalización, agregación, buffer circular]
  C --> D[Microagentes: ML y estadística]
  D --> E[Incidente estructurado]
  E --> F[Sysora Hub: gateway y correlación]
  F --> G[Orquestador de investigación]
  G --> H[LLM local central o API opcional]
  H --> I[Plan de acción tipado]
  I --> J[Motor de políticas independiente]
  J --> K[Ejecutor restringido o sandbox de código]
  K --> L[Verificación, auditoría, notificación]
  L --> M[Dataset de experiencias validadas]
```

El diseño reparte el trabajo según el costo y la confianza:

- **Por host (barato, siempre activo):** la recolección, la agregación y los detectores compactos se ejecutan dentro de un único daemon en Rust.
- **De forma central (caro, bajo demanda):** la correlación y el razonamiento del LLM se ejecutan solo sobre *incidentes*, nunca sobre el flujo de eventos en bruto.
- **Por separado (con privilegios, acotado):** la ejecución está aislada del razonamiento y condicionada a un motor de políticas independiente.

## Estado de la implementación {#implementation-status}

La línea de releases v0.1 construye la parte por host del primer diagrama, hasta el incidente estructurado. El incidente sale del agente como un registro JSON de una línea, en stdout o en un archivo rotativo, porque no hay un Hub al que enviarlo.

| Parte del diseño | En la v0.1 | Dónde |
|---|---|---|
| Recolección desde procfs, sysfs, cgroups v2 y PSI | Implementada: 13 recolectores | `crates/collectors` |
| Normalización, ventanas acotadas, tendencias | Implementadas | `crates/telemetry`, `crates/event-engine` |
| Detectores en el host | Implementados como observadores: umbral, previsión, anomalía y cambio, con 47 reglas por defecto | `crates/observers` |
| Modelos compactos en el host | El formato del paquete de modelos, el cargador, las comprobaciones y la inferencia están implementados y probados con pesos sintéticos. Se distribuye un primer paquete de tres modelos Nano, `sysora-trained`, solo con evidencias del Lab | `crates/models`, `ml/`, `models/` |
| Incidente estructurado | Implementado como registros | `crates/observers`, `crates/agent` |
| Detección sin conexión del entorno | Implementada | `crates/cloud`, `crates/host` |
| La línea de comandos `sysora` | `init`, `agent`, `stop`, `run`, `snapshot`, `status`, `incidents`, `diagnose`, `health`, `doctor`, `config`, `models`, `replay`, `trace`, `completions` y `version`, y un menú en la primera ejecución. `init` solo pregunta por las configuraciones que el agente lee hoy. `agent start` y `stop` inician y detienen un agente en segundo plano, que encuentran a través del archivo de estado. `incidents` lee lo que escribió el agente, y `diagnose` ejecuta una comprobación rápida del host | `crates/cli`, `crates/prompt` |
| Recolectores de eBPF, journald, systemd y runtime | Conceptual | |
| Enmascaramiento, fingerprints de logs, muestreo adaptativo | Conceptual | |
| Hub, gRPC sobre mTLS, spool acotado, almacén embebido | Conceptual | |
| Orquestador de investigación, Reasoner, Verifier | Conceptual | |
| Motor de políticas, ejecutor restringido, remediación | Conceptual | |
| Console, SDK, notificaciones | Conceptual | |
| Lab | Dos scripts inyectan cuatro fallos en la máquina en la que se ejecutan, graban la ejecución y escriben su línea de tiempo de fallos. El entorno aislado y el resto del catálogo de fallos son Conceptual | `scripts` |
| Bench, modelos entrenados más allá del primer paquete | Conceptual | |

La [hoja de ruta](roadmap.md) da seguimiento a cada elemento frente a un hito.

## La ronda del agente {#the-agent-round}

El agente es un bucle. Una pasada es una ronda, y el código es `Agent::tick` en `crates/agent/src/agent.rs`. Esto es lo que hace el agente v0.1, en orden, cada `agent.interval`.

```mermaid
flowchart TD
  WAKE["La ronda empieza en un plazo fijo,<br/>cada agent.interval"] --> COLLECT["Ejecuta los recolectores sobre<br/>procfs, sysfs y cgroup v2"]
  COLLECT --> VITALS["Agrega los signos vitales<br/>del agente de la ronda anterior"]
  VITALS --> INGEST["Ingiere las muestras en el<br/>almacén de series acotado"]

  subgraph PIPE["Pipeline: cada observador aislado de los demás"]
    TH["Umbral"] --> FO["Previsión"] --> AN["Anomalía"] --> SH["Cambio"] --> MO["Modelos, en el orden del manifiesto"] --> CU["Observadores personalizados"]
  end

  INGEST --> TH
  CU --> OUTS["Ingiere las muestras que<br/>produjeron los observadores, como model.score"]
  OUTS --> INC["Seguimiento de incidentes:<br/>un incidente abierto por dominio"]
  INC --> REC["Construye los registros de hallazgos y de incidentes<br/>con las etiquetas de recurso"]
  REC --> PUB["Publica en todos los sinks"]
  PUB --> EVICT["Elimina las series que dejaron de reportar"]
  EVICT --> STAT["Escribe el archivo de estado de forma atómica"]
  STAT --> NEXT{"Espera el siguiente plazo.<br/>¿Se pidió detenerse mientras tanto?"}
  NEXT -- no --> WAKE
  NEXT -- sí --> STOP["Hace flush de los sinks y escribe el estado final<br/>con running en false"]
```

1. **Recolectar.** Los recolectores se ejecutan en un orden fijo sobre las rutas de `[paths]`. Un recolector que falla se registra en el log con nivel `warn` y se cuenta en `agent.collector_errors`, y los demás siguen ejecutándose. Tras un fallo, se omite durante 1 ronda, luego 2, luego 4, hasta 32. Un recolector cuya fuente de datos no existe o no se puede leer, y que nunca ha funcionado, queda `unavailable` y no se cuenta como error.
2. **Agregar los signos vitales.** El agente agrega series sobre sí mismo, como `agent.tick_duration_seconds` y `agent.open_incidents`. Contienen los valores de la ronda anterior. Consulta [los signos vitales del agente](observability.md#agent-vitals).
3. **Ingerir.** Todas las muestras van al almacén de series. El almacén rechaza y cuenta una muestra que no es finita, cuyo timestamp es anterior al último punto de su serie, o que agregaría una serie por encima de `store.max_series`.
4. **Observar.** El pipeline entrega a cada observador un `Update`: las muestras de esta ronda y una vista de solo lectura del almacén. El orden es umbral, previsión, anomalía y cambio, cada uno solo cuando tiene reglas, luego los modelos en el orden del manifiesto, y luego cualquier observador que haya agregado un programa que incorpora el agente. Un panic en un observador se captura. Tras tres seguidos, el observador se desactiva y sus hallazgos se cierran. Consulta [observers.md](observers.md#fault-isolation).
5. **Ingerir lo que produjeron los observadores.** Las muestras que publican los observadores, como `model.score`, entran en el almacén. Las reglas las ven en la ronda siguiente.
6. **Dar seguimiento a los incidentes.** Los hallazgos que se generan, se actualizan o se cierran se agrupan en incidentes, un incidente abierto por dominio. Consulta [incidentes y cooldown](observers.md#incidents-and-cooldown).
7. **Publicar.** Los hallazgos y los eventos de incidente se convierten en registros con las etiquetas de recurso del host. Cada sink los recibe. Un sink que falla se cuenta en `agent.sink_errors_total` y no detiene a los demás.
8. **Eliminar.** Una serie que no ha reportado durante `store.stale_after` se descarta. Un hallazgo sobre ella se cierra en la ronda siguiente, con el resumen "stopped reporting".
9. **Escribir el archivo de estado.** El archivo se escribe de forma atómica y nombra el proceso del agente en `pid`. `sysora status` y `sysora health` lo leen, y `sysora agent start` y `sysora stop` encuentran el agente a través de él, consulta [`agent stop` y `stop`](cli.md#agent-stop-and-stop).

El siguiente plazo es el plazo anterior más `agent.interval`, así que una ronda lenta no desplaza el calendario. Una ronda que supera el intervalo registra una advertencia en el log, y las rondas que dejó pasar se omiten, no se ejecutan de golpe. Con SIGINT o SIGTERM, el agente hace flush de los sinks, escribe un estado final con `running` en false y termina con código de salida 0.

Nada en la ronda toca la red. La ronda no envía nada a un Hub, no enmascara datos, no cambia su tasa de muestreo ni actúa sobre un hallazgo. Esas partes del diseño son Conceptual. El mismo `Agent` puede ejecutarse dentro de otro programa, con observadores adicionales: consulta [Agregar un detector](observers.md#adding-a-detector).

## Autocontenido por diseño {#self-contained-by-design}

Sysora debe funcionar de extremo a extremo **sin Grafana, Prometheus, un OpenTelemetry Collector, Loki, Tempo, Elasticsearch, Kafka ni ningún servicio en la nube.** Nada en la ruta de instalación por defecto puede requerirlos. La decisión está registrada en el [ADR 0003](adr/0003-self-contained-observability-stack.md).

| Necesidad | Stack externo habitual | Respuesta integrada de Sysora |
|---|---|---|
| Recolectar señales del host | node_exporter, OTel Collector, Fluent Bit | Los recolectores del agente leen procfs, sysfs, cgroups v2, PSI, journald y systemd directamente, además de eBPF cuando está disponible |
| Transporte | OTLP, remote_write, Kafka | Protocolo gRPC/Protobuf propio de Sysora sobre mTLS, con un spool en disco acotado |
| Almacenamiento | Prometheus TSDB, Loki, Elasticsearch | Agente: buffer circular en memoria + spool acotado. Hub: almacén embebido (SQLite para incidentes y metadatos, Parquet para evidencias y rollups) |
| Detección y alertas | Reglas de Alertmanager, alertas de Grafana | Microagentes y detectores estadísticos en el host; deduplicación y correlación en el Hub |
| Paneles | Grafana | La **Sysora Console**, servida por el Hub, y la CLI (`sysora status`, `sysora incidents`) |
| Notificaciones | Alertmanager | Webhooks, Slack, Teams, correo electrónico (todos opcionales) |
| Diagnóstico | Una persona leyendo paneles | Orquestador de investigación con herramientas tipadas de solo lectura, más un LLM opcional |

Notas:

- El Hub recibe **resúmenes y evidencias de incidentes, no el flujo en bruto**, así que un almacén embebido es un punto de partida razonable. Esto debe validarse midiendo; ClickHouse sigue siendo una mejora opcional para gran escala.
- Se propone que la Console se sirva desde el propio binario del Hub (con los assets estáticos embebidos), de modo que no haya nada extra que desplegar. Es una intención de diseño, todavía no una decisión.
- Una API de lectura en el Hub permite que terceros construyan sus propias vistas, si quieren. Es una opción, nunca una dependencia.

Integraciones opcionales, nunca obligatorias y fuera del MVP: ingesta de OTLP de traces y excepciones, SDKs, webhooks, ClickHouse / Arrow / Kafka a gran escala.

Estado: la v0.1 tiene la columna del agente de esta tabla, a partir de procfs, sysfs, cgroups v2 y PSI. No lee journald ni systemd, no tiene eBPF, transporte, spool ni Hub, y sus vistas en la línea de comandos son `sysora status`, `incidents`, `diagnose`, `snapshot` y `doctor`. Los registros van a stdout o a un archivo rotativo, y el resto de la tabla es Conceptual.

## Vista de despliegue {#deployment-view}

Conceptual. El diagrama es el diseño completo. La v0.1 solo distribuye el agente, como un proceso por host que escribe registros en stdout o en un archivo. [Despliegue](deployment.md) describe lo que existe: systemd, contenedores y un DaemonSet de Kubernetes.

```mermaid
flowchart LR
  subgraph HOST1["Host 1"]
    APP1["Aplicaciones<br/>(nunca dependen del agente)"]
    AG1["Sysora Agent<br/>recolectores + Nano + buffer circular"]
    SP1[("Spool local<br/>acotado")]
    EX1["Ejecutor restringido<br/>(separado, mínimo privilegio)"]
    APP1 -. observado por .-> AG1
    AG1 --- SP1
  end

  subgraph HOSTN["Host N"]
    AGN["Sysora Agent"]
    EXN["Ejecutor restringido"]
  end

  subgraph HUB["Sysora Hub (servicio único en Rust)"]
    GW["Gateway gRPC<br/>mTLS, identidad del host"]
    COR["Correlación y<br/>deduplicación"]
    ORC["Orquestador de<br/>investigación"]
    POL["Motor de políticas"]
    ST[("Almacén embebido<br/>SQLite + Parquet")]
    CON["Console + API"]
  end

  LLM["Endpoint central de LLM<br/>llama.cpp (opcional)"]
  EXT["API externa de LLM<br/>(opcional, desactivada por defecto)"]
  OP["Operador<br/>CLI / Console"]

  AG1 -- "resúmenes, incidentes" --> GW
  AGN -- "resúmenes, incidentes" --> GW
  GW --> COR --> ORC
  COR --> ST
  ORC --> ST
  ORC --> LLM
  ORC -. "solo si está configurada" .-> EXT
  ORC --> POL
  POL -- "acción aprobada" --> EX1
  POL -- "acción aprobada" --> EXN
  CON --> ST
  OP --> CON
```

Dónde se aplica el motor de políticas (solo en el Hub, solo en el host, o en ambos) es una **pregunta abierta** para el ADR de seguridad. Aplicarlo también en el host limitaría el daño de un Hub comprometido.

## Componentes {#components}

| Componente | Función | En la v0.1 |
|---|---|---|
| **Sysora Core (Agent)** | Daemon por host: recolección, normalización, enmascaramiento, ventanas, detección local, empaquetado de evidencias. | Implementado como `sysora-agent` y el binario `sysora`, sin enmascaramiento y sin eBPF. |
| **Sysora Nano** | Microagentes compactos (memoria, almacenamiento, red, proceso, aplicación) que se ejecutan dentro del agente. | El runtime existe. Un modelo Nano es un observador cargado desde un paquete de modelos. Tres modelos Nano entrenados, para memoria, CPU y almacenamiento, se distribuyen en `sysora-trained`, solo con evidencias del Lab. |
| **Sysora Predictor** | Modelo temporal para la predicción de fallos y del tiempo hasta el evento. | Conceptual como modelo. El detector de previsión da hoy una estimación estadística del tiempo hasta el límite. |
| **Sysora Reasoner / Cortex** | LLM especializado (1,5B–4B) para diagnóstico y llamada a herramientas. No tiene autoridad propia. | Conceptual. |
| **Sysora Verifier** | Clasificador que estima la probabilidad de éxito o el riesgo de una acción propuesta. No reemplaza la política determinista, las pruebas ni la aprobación. | Conceptual. |
| **Sysora Hub** | Gateway, correlación entre hosts, orquestación de investigaciones. | Conceptual. |
| **Sysora Lab** | Entorno aislado y reproducible de inyección de fallos que produce datos etiquetados. | Parcialmente construido: dos scripts inyectan cuatro fallos y graban ejecuciones etiquetadas en la máquina en la que se ejecutan. El entorno aislado es Conceptual. |
| **Sysora Bench** | Suite de benchmark y metodología. | Conceptual. |
| **Sysora SDK / Console** | Suscribirse a predicciones e incidentes; inspeccionar evidencias, riesgo, acción y el historial de antes y después. | Conceptual. |

Los modelos, y cuáles de ellos se ejecutan en los hosts y cuáles de forma central, se describen en [models.md](models.md). Cómo se ejecuta un modelo como observador está en [observers.md](observers.md) y en el [ADR 0007](adr/0007-models-and-detectors-as-observers.md).

## Dentro del agente {#inside-the-agent}

Este es el diseño previsto del agente. [La ronda del agente](#the-agent-round) es lo que ejecuta la v0.1. Las diferencias: la v0.1 no tiene recolector de eBPF, journald, systemd, Docker, health HTTP ni OTLP, no tiene enmascaramiento, fingerprints de logs, spool ni Hub, y su buffer circular guarda una hora por serie por defecto, no 15 minutos.

```mermaid
flowchart TD
  INIT["Inicio del agente"] --> CAP{"¿eBPF compatible<br/>y permitido?"}
  CAP -- sí --> EBPF["Probes eBPF seleccionadas (Aya)"]
  CAP -- no --> FALL["Alternativa: procfs, cgroups, PSI, journald"]

  subgraph SRC["Recolectores"]
    PROC["procfs / sysfs / cgroups v2 / PSI"]
    LOGS["journald y archivos de log"]
    SYSD["systemd, Docker / containerd"]
    HEALTH["Health checks HTTP"]
    OTLP["Receptor OTLP (opcional)"]
  end

  EBPF --> NORM
  FALL --> NORM
  SRC --> NORM["Normalizar"]
  NORM --> RED["Enmascarar secretos"]
  RED --> WIN["Agregación por ventana"]
  WIN --> FP["Fingerprints de logs y deduplicación"]
  FP --> FEAT["Features"]
  FEAT --> RB[("Buffer circular<br/>~15 min, acotado")]
  FEAT --> NANO["Microagentes Nano<br/>estadística + ML"]
  NANO --> EVID["Paquete de evidencias"]
  EVID --> INC["Incidente estructurado"]
  INC --> OUT["Spool y envío al Hub"]
  RB -. referencias de evidencia .-> EVID
```

Todas las etapas están acotadas: los canales, los buffers y el spool tienen límites fijos, y los datos descartados se **cuentan**, nunca se pierden en silencio. En la v0.1, el almacén de series y el sink de archivo están acotados y sus pérdidas se cuentan. No hay canales ni spool.

## Flujo del incidente {#incident-flow}

Conceptual a partir del paso 3. El agente v0.1 implementa los pasos 1 y 2 y escribe el incidente como un registro. El Hub, el orquestador, el motor de políticas y el ejecutor todavía no existen.

1. El agente recolecta señales y las normaliza (consulta [observability.md](observability.md)).
2. Los microagentes detectan una anomalía o un riesgo previsto y emiten un **incidente estructurado** con un paquete de evidencias.
3. El Hub deduplica y correlaciona incidentes entre hosts, despliegues y dependencias, y agrupa las alertas que comparten una causa.
4. El orquestador arma un **paquete de contexto pequeño** y le pide al LLM que investigue usando herramientas tipadas y de solo lectura.
5. El LLM devuelve hipótesis con evidencias verificables, incertidumbre y próximos pasos — y, si corresponde, un **plan de acción tipado**.
6. El **motor de políticas** (independiente del LLM) valida el plan según el nivel de autonomía configurado.
7. Un **ejecutor restringido** realiza la acción aprobada con el mínimo privilegio.
8. El sistema **verifica** el resultado (salud, tasa de errores, p95, memoria, disponibilidad), lo audita, notifica y guarda el episodio para futuros datasets.

```mermaid
sequenceDiagram
  autonumber
  participant AG as Agente (host)
  participant HUB as Hub (gateway + correlación)
  participant ORC as Orquestador
  participant LLM as LLM (opcional)
  participant POL as Motor de políticas
  participant EX as Ejecutor restringido
  participant OP as Operador

  AG->>HUB: Incidente estructurado + referencias de evidencias
  HUB->>HUB: Deduplicar y correlacionar
  HUB->>ORC: Grupo de incidentes
  ORC->>LLM: Paquete de contexto pequeño
  loop Investigación de solo lectura
    LLM->>ORC: Llamar a una herramienta tipada (get_process_metrics ...)
    ORC->>HUB: Obtener evidencias acotadas
    HUB-->>ORC: Datos limitados
    ORC-->>LLM: Resultado de la herramienta
  end
  LLM-->>ORC: Hipótesis, evidencias, plan de acción tipado
  ORC->>POL: Validar el plan
  alt No permitido en este nivel
    POL-->>OP: Solo recomendación
  else Requiere aprobación (L3)
    POL->>OP: Solicitar aprobación
    OP-->>POL: Aprobar o rechazar
  else Preautorizado (L4)
    POL->>EX: Acción tipada aprobada
  end
  EX->>AG: Ejecutar la acción y luego verificar
  AG-->>HUB: Verificación antes/después
  HUB-->>OP: Notificar con evidencias, acción, resultado
```

Si no hay ningún LLM configurado, se omiten los pasos 4–5: el sistema sigue detectando, correlacionando, notificando y recomendando solo con estadística y ML.

### Ejemplo de paquete de contexto {#example-context-packet}

Illustrative. El LLM recibe un resumen compacto, no la telemetría en bruto:

```json
{
  "host": "prod-api-03",
  "service": "queue-worker",
  "incident": "suspected_memory_leak",
  "observations": {
    "rss_start_mb": 320,
    "rss_now_mb": 1850,
    "growth_mb_min": 51,
    "traffic_stable": true,
    "recent_deploy": true
  },
  "evidence_refs": ["metrics:123", "logs:456", "deploy:789"]
}
```

### Herramientas tipadas de solo lectura (conjunto candidato) {#typed-read-only-tools-candidate-set}

`get_process_metrics`, `get_log_samples`, `get_traces` (cuando está disponible), `get_recent_commits`, `get_file_content` (sandbox autorizado), `get_dependencies`.

Cada herramienta limita el alcance, la ventana de tiempo, el volumen de datos y los tokens. Los logs y el contenido de los archivos se tratan como **datos no confiables** y pueden contener prompt injection.

## El Hub {#the-hub}

Conceptual. Nada de esta sección está implementado.

- **Transporte:** gRPC/Protobuf sobre mTLS.
- **Identidad:** identidad por host, revocación, autenticación y aislamiento de tenants.
- **Resiliencia:** lotes comprimidos, spool en disco acotado, reintentos idempotentes, colas acotadas.
- **Correlación:** ventanas, despliegues y dependencias entre máquinas; agrupar las alertas con la misma causa.
- **Reutilización:** consultar investigaciones pasadas similares sin asumir que la causa sea idéntica.
- **Opciones de LLM:** un endpoint central local (llama.cpp), un endpoint que ejecutas tú, una API externa configurada de forma explícita, o ningún LLM. El Reasoner se configura solo en el Hub; los agentes nunca lo contactan ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

## Escalado {#scaling}

Conceptual, porque depende del Hub. Ejemplo: 20 servidores Ubuntu, cada uno con un daemon en Rust que contiene microagentes compactos, y un Hub. Un único LLM compartido atiende **incidentes**, no el flujo en bruto.

La escala depende de la tasa de incidentes, del tamaño del contexto, de los tokens/s y de la concurrencia — no solo del número de servidores. Para evitar tormentas de inferencia, el Hub usa:

- colas de prioridad,
- cuotas por host,
- deduplicación global,
- plazos,
- límites en el número de llamadas al LLM.

## Comportamiento ante fallos {#failure-behavior}

| Fallo | Comportamiento esperado |
|---|---|
| Hub inaccesible | La recolección local y las alertas locales continúan. Las acciones que necesitan autorización remota **fallan de forma segura** (no se ejecutan). No se intentan correcciones peligrosas. |
| El agente se cae o se detiene | Las aplicaciones no se ven afectadas; nunca deben depender del agente. |
| Spool o cola llenos | Descartar con contabilización; la pérdida de datos se cuenta y se reporta. |
| Desbordamiento del buffer circular de eBPF | Se pueden perder eventos; las pérdidas se miden. |
| LLM no disponible | Recurrir a la detección estadística/de ML y a recomendaciones sin razonamiento del LLM. |
| La verificación falla después de una acción | Detenerse y escalar; no seguir actuando. |

La tabla anterior es el diseño. Lo que hace hoy el agente v0.1:

| Fallo | Comportamiento |
|---|---|
| Un recolector falla | Los demás recolectores se ejecutan. El que falló entra en backoff, y `agent.collector_errors` lo cuenta. |
| Una fuente de datos no existe o no se puede leer | Si el recolector nunca ha funcionado, queda `unavailable` y no se cuenta como error. Si ya funcionó antes, queda `degraded`. |
| Un observador sufre un panic | El panic se captura. Tras tres seguidos, el observador se desactiva y sus hallazgos se cierran. |
| Falta un modelo, fue alterado, no está admitido o supera el presupuesto | El modelo se rechaza y se cuenta en `agent.models_rejected`. El agente sigue ejecutándose. |
| Un sink falla | Los registros de esa ronda se descartan para ese sink y se cuentan en `agent.sink_errors_total`. La entrega se reintenta en la ronda siguiente. |
| El almacén alcanza `store.max_series` | Las series nuevas se rechazan y se cuentan en `agent.samples_rejected_total`. |
| Una ronda tarda más que el intervalo | Se registra una advertencia en el log y se omiten las rondas perdidas. |
| El agente se cae o se detiene | Las aplicaciones no se ven afectadas. El agente solo lee, y nada depende de él. systemd lo reinicia ante un fallo, y Kubernetes reinicia el contenedor cuando falla su liveness probe. |
| El bucle se cuelga | No hay aislamiento. El archivo de estado deja de actualizarse y `sysora health` falla. |

```mermaid
flowchart TD
  S["Agente ejecutándose en el host"] --> H{"¿Hub accesible?"}
  H -- sí --> N["Ruta normal:<br/>enviar incidentes, recibir autorizaciones"]
  H -- no --> L["Seguir recolectando y detectando localmente"]
  L --> SP["Guardar incidentes en spool en disco<br/>(acotado, descartar y contar cuando se llene)"]
  L --> A{"¿La acción necesita<br/>autorización remota?"}
  A -- sí --> F["Fallo seguro:<br/>no ejecutar"]
  A -- no --> LO["Solo acciones estrictamente locales<br/>y preautorizadas"]
  SP --> R{"¿Volvió el Hub?"}
  R -- sí --> FL["Vaciar el spool con reintentos idempotentes"]
  R -- no --> SP
```

## Tecnologías candidatas {#technology-candidates}

Rust/Tokio, Aya (eBPF), tonic/prost (gRPC), serde, rustls, tracing, ONNX Runtime o tract/Candle (inferencia), llama.cpp (LLM central), Arrow/Parquet, SQLite; Python/PyTorch/Transformers/PEFT para el entrenamiento; Wasmtime para plugins aislados (futuro).

En la v0.1 el agente es un bucle síncrono, así que Tokio todavía no es una dependencia. Usa clap, clap_complete, serde, TOML, tracing, thiserror, sha2, safetensors, signal-hook y rustix. La inferencia es un pequeño perceptrón multicapa escrito en Rust, y no ONNX Runtime, tract ni Candle: consulta el [ADR 0007](adr/0007-models-and-detectors-as-observers.md) y [El paquete de modelos](observers.md#the-model-pack). Aya, tonic y prost, rustls, Arrow, Parquet, SQLite, llama.cpp y Wasmtime no se usan.

Las dependencias y el consumo de recursos deben evaluarse antes de fijarlos. No se debe reimplementar desde cero un runtime de tensores sin una hipótesis de investigación.

Sin Kafka ni Flink en el MVP: al principio bastan SQLite o un spool local más gRPC. ClickHouse, Arrow/Parquet, Kafka/Redpanda/Flink y el almacenamiento de objetos son opcionales para gran escala.

## Estructura del repositorio {#repository-layout}

Lo que existe hoy:

```text
sysora/
  Cargo.toml
  crates/
    telemetry/ event-engine/ host/ cloud/ collectors/
    models/ observers/ agent/ prompt/ cli/
  ml/
  models/
    sysora-trained/
  deploy/
    config/ kubernetes/ systemd/
  packages/
    npm/
  scripts/
  docs/
  .github/workflows/
  Dockerfile
  Makefile
```

| Ruta | Contenido |
|---|---|
| `crates/telemetry` | Muestras, métricas, etiquetas, claves de serie y timestamps. |
| `crates/event-engine` | El almacén de series acotado, las ventanas y las tendencias. |
| `crates/host` | `HostPaths`, para que el agente pueda observar un nodo desde un contenedor. |
| `crates/cloud` | Detección sin conexión de proveedor, orquestador, runtime de contenedores y virtualización. |
| `crates/collectors` | Los 13 recolectores y el catálogo de métricas. |
| `crates/models` | El formato del paquete de modelos, las comprobaciones de integridad y la inferencia. |
| `crates/observers` | El trait `Observer`, el pipeline, los detectores, el observador de modelos, la histéresis, los incidentes y las reglas por defecto. |
| `crates/agent` | El bucle, la configuración, los sinks y el archivo de estado. |
| `crates/prompt` | Prompts de terminal, un spinner y una pantalla virtual para pruebas. |
| `crates/cli` | El binario `sysora`. |
| `ml/` | Herramientas en Python que construyen y verifican paquetes de modelos, evalúan detectores sobre ejecuciones grabadas y entrenan pequeños perceptrones. |
| `models/` | El paquete de modelos `sysora-trained`, su ficha y su `NOTICE`. |
| `deploy/` | La unit de systemd, las configuraciones de ejemplo y los manifiestos de Kubernetes. |
| `packages/npm` | El launcher de npm, los scripts que preparan y publican los paquetes de npm, y sus pruebas. |
| `scripts/` | Los scripts del Lab, que inyectan fallos y graban ejecuciones, y los scripts que miden el consumo de recursos y hacen una verificación cruzada del agente. |

Todavía propuestos y no creados:

```text
sysora/
  crates/
    ebpf/ nano/ inference/ adaptive-sampling/ protocol/ gateway/
    hub/ correlation/ context-builder/ llm-orchestrator/
    policy-engine/ remediation/ security/ sdk/
  packages/
    npm-sdk/
  ml/
    datasets/ preprocessing/ predictor/ nano/ reasoner/
    verifier/ fine-tuning/ quantization/ evaluation/
  lab/
  benchmarks/
  tests/
```

Los modelos y la inferencia están hoy en `crates/models` y `crates/observers`, así que sigue abierto si `nano/` e `inference/` pasarán a ser crates separados. Los scripts del Lab están en `scripts/` hasta que exista `lab/`. El resto de esta lista es una propuesta.
