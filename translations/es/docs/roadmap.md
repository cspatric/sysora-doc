# Hoja de ruta {#roadmap}

> Propuesta. Los hitos están ordenados por dependencia, no por fecha, y ningún hito está completo hasta que se cumplan sus criterios de aceptación con **pruebas y benchmarks reales**. La v0.1 está construida. El formato del paquete de modelos, previsto para la v0.2, se construyó antes de tiempo para que los modelos se integren en el agente como observadores. Todo lo demás que sigue es un plan que espera aprobación. Los motivos de cada punto están en el [análisis de brechas](gap-analysis.md).

## Regla guía {#guiding-rule}

Trata la especificación como visión y restricciones, **no** como una instrucción para construir todo a la vez. Cada hito indica sobre qué se apoya, qué experimento lo evalúa, qué debe lograr para darse por terminado y cuánto puede costar en CPU y memoria. Un hito cuyo experimento falla se reduce, pasa a ser opt-in o se descarta, y el resultado negativo se publica. El criterio de éxito principal es el del [plan de investigación](research-plan.md#principles): entender e investigar entornos que el sistema no ha visto, con un overhead mínimo y con una dependencia mínima de un modelo grande.

## Cómo está organizada la hoja de ruta {#how-the-roadmap-is-organized}

Dos vías avanzan en paralelo y se encuentran en el Hub.

- **Vía del host, de M0 a M10.** El agente de cada host: datos honestos, planificación y presupuestos, percepción, entidades, features y modelos, investigación y el Hub.
- **Vía de inteligencia, de I0 a I9.** La parte que razona con modelos de lenguaje, escribe código y, cuando está autorizada, actúa: proveedores, el harness, herramientas y política, el Reasoner, inteligencia de código, el sandbox, el Coder, MCP, entrenamiento y remediación tipada.

Cada hito de abajo tiene los mismos campos.

| Campo | Significado |
|---|---|
| Entrega | Qué existe después |
| Reutiliza | Qué de la v0.1 o de un hito anterior le sirve de base, para que no se reescriba código que ya funciona |
| Evaluado por | Los experimentos del [plan de investigación](research-plan.md#experiments) |
| Aceptación | Qué debe ser verdad. Una cifra marcada como *target* es una propuesta por validar |
| Presupuesto | Cuánto puede costar, frente a los [presupuestos](budgets.md) |
| Cierra | Las brechas del [análisis de brechas](gap-analysis.md) |

```mermaid
flowchart LR
  subgraph HOST["Vía del host"]
    M0["M0 Datos honestos"] --> M8a["M8a Grabador, replay, Lab"]
    M0 --> M1["M1 Governor y planificaciones"]
    M1 --> M2["M2 Procesos, cgroups, identidad"]
    M2 --> M3["M3 Almacenamiento y memoria en profundidad"]
    M3 --> M4["M4 Red, log del kernel, units"]
    M4 --> M5["M5 Fuentes orientadas a eventos"]
    M2 --> M6["M6 Grafo de conocimiento"]
    M8a --> M7["M7 Features e inferencia"]
    M7 --> M8b["M8b Datasets y entrenamiento"]
    M5 --> M9["M9 Agentes del host y probes"]
    M6 --> M9
    M9 --> M10["M10 Hub y escalada"]
  end
  subgraph INTEL["Vía de inteligencia"]
    I0["I0 Proveedores e init"] --> I1["I1 Núcleo del harness"]
    I1 --> I2["I2 Herramientas, concesiones, política"]
    I2 --> I3["I3 Reasoner"]
    I2 --> I4["I4 Inteligencia de código"]
    I2 --> I5["I5 Sandbox"]
    I4 --> I6["I6 Coder"]
    I5 --> I6
    I2 --> I7["I7 Servidor MCP"]
    I1 --> I8["I8 Trayectorias y entrenamiento"]
    I2 --> I9["I9 Remediación tipada"]
  end
  M10 --> I3
  M8b --> I8
```

### Temas de las versiones {#release-themes}

Una versión se corta cuando se cumplen los criterios de aceptación de sus hitos. Los temas conservan los nombres de la hoja de ruta anterior donde todavía encajan.

| Versión | Tema | Vía del host | Vía de inteligencia | Experimentos |
|---|---|---|---|---|
| v0.1 | Agente observador | Cierre y M0 | | Primera ejecución de E1; E11 y E12 iniciados |
| v0.2 | Lab y primeros modelos | M8a, M7, M8b | I0 | E0, E6, E7 |
| v0.3 | Percepción con presupuesto | M1 a M5 | I1 | E1 a E5 |
| v0.4 | Entidades, investigación y el Hub | M6, M9, M10 | I2, I3 | E8 a E10 |
| v0.5 | Inteligencia de código y el Coder | | I4, I5, I6 | E13, E14 |
| v0.6 | MCP y remediación tipada | | I7, I9 | E16, E11 |
| v0.7 | Lab público, Bench y entrenamiento | Releases con procedencia | I8 | E15 |
| v0.8+ | Investigación | Aprendizaje en grafos temporales, aprendizaje federado con privacidad y robustez frente al envenenamiento, destilación, modelos del mundo | | |

El orden dentro de la vía del host es un orden de dependencia. En particular, M8a, el grabador y el replay, va justo después de M0, porque toda afirmación posterior lo necesita ([experimento E0](research-plan.md#e0-recorder-replay-and-baselines)).

## v0.1 — Agente observador {#v01--observer-agent}

- Agente en Rust que lee procfs/sysfs/cgroups y journald.
- CLI, recolección normalizada, buffer circular, salud del agente.
- Pruebas de overhead.
- **Sin LLM y sin acciones de escritura.**

Estado de los criterios de entrega de arriba y de lo que se agregó al construirlos:

- [x] Agente en Rust que lee procfs, sysfs y cgroup v2 con 13 recolectores.
- [ ] Recolección de journald. Pasa a M4, junto con el log del kernel.
- [x] Recolección normalizada en un almacén de series acotado, un buffer circular de 360 puntos por serie por defecto.
- [x] La línea de comandos `sysora`: `init`, `agent`, `stop`, `run`, `snapshot`, `status`, `incidents`, `diagnose`, `health`, `doctor`, `config`, `models`, `replay`, `trace`, `completions` y `version`. `agent start` y `stop` inician y detienen un agente en segundo plano, consulta el [ADR 0020](adr/0020-process-control-through-the-status-file.md). `init` es la configuración interactiva de las opciones que existen hoy, consulta [I0](#i0-providers-credentials-and-sysora-init).
- [x] Salud del agente: un archivo de estado, los signos vitales del propio agente como series y `sysora health` como probe de contenedor.
- [ ] Pruebas de overhead. Existe una primera medición tipo smoke test ([Observabilidad](observability.md#first-measurement)), y `make footprint` la repite. El benchmark en un host de 4 GB con una carga de trabajo, con y sin el agente, no se ha ejecutado, así que las metas de [Observabilidad](observability.md#initial-targets-to-validate-not-guarantees) siguen sin validar. Esta es la primera ejecución del experimento E1.
- [x] Sin LLM y sin acciones de escritura. El agente solo lee.
- [x] Detectores en el host: umbral, previsión, anomalía y cambio, con 47 reglas por defecto, histéresis e incidentes agrupados por dominio.
- [ ] Un detector de memoria y de disco comparado con un baseline, como pide la regla guía. Los detectores existen y tienen pruebas unitarias. El agente se puntuó frente al baseline B1 con fallos de CPU y de memoria de cgroup, en dos campañas en una laptop ([evaluar un detector](evaluation.md#first-measurement)), y las reglas por defecto se contrastaron con el paquete `sysora-trained` en fugas de memoria y saturación de disco en máquinas virtuales ([su ficha](../models/sysora-trained/README.md)). El experimento E0 en sí, de B0 a B2 sobre el catálogo de fallos, no se ha ejecutado.
- [x] Registros como líneas JSON por stdout y en un archivo rotativo.
- [x] Configuración TOML estricta ([ADR 0009](adr/0009-toml-configuration.md)).
- [x] Detección offline de proveedor, orquestador, runtime de contenedores y virtualización, y `HostPaths` para observar un nodo desde un pod ([ADR 0008](adr/0008-cloud-native-agent-contract.md)).
- [x] Archivos de empaquetado: un Dockerfile, una unit de systemd reforzada y un DaemonSet de Kubernetes, y el CI con formato, clippy, pruebas, documentación, la versión mínima de Rust y cargo-deny.
- [x] Un release publicado. La preversión `v0.1.0-alpha.1` del 2026-12-14 tiene binarios estáticos para x86_64 y aarch64 y la imagen en `ghcr.io`. Se cortó antes de que se aceptara M0 y antes de la primera ejecución de E1, por eso es una alpha. Los tres paquetes de npm se publicaron a mano ese mismo día. `v0.1.0-alpha.2` llegó el 2026-12-15 con el mismo workflow, sin paquetes de npm.
- [ ] La imagen de contenedor y el DaemonSet se ejecutan en un clúster real. La imagen amd64 se ha ejecutado en Docker en un host, y el DaemonSet no se ha ejecutado en ninguna parte.
- [x] Adelantados desde la v0.2: el formato del paquete de modelos, el loader con comprobaciones de integridad y presupuesto de memoria, y el observador de modelos, probados con pesos sintéticos ([ADR 0007](adr/0007-models-and-detectors-as-observers.md)). El primer paquete entrenado, `sysora-trained`, se distribuye desde la `0.1.0-alpha.3`, solo con evidencia del Lab ([su ficha](../models/sysora-trained/README.md)).
- [ ] Recarga de la configuración con SIGHUP. Pasa a M1 y conserva la última configuración válida cuando una recarga falla.

Los detalles de lo que existe están en [Observabilidad](observability.md#what-the-v01-agent-collects) y en [Despliegue](deployment.md).

## Vía del host {#host-track}

### M0. Datos honestos y un registro versionado {#m0-honest-data-and-a-versioned-record}

- **Entrega.** El modelo de calidad de datos del [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md): resultados de ventana que informan `Ready`, `Insufficient` o `Unavailable`, estados de serie y un registro de capacidades con seis estados y motivos. Registros de la versión 2 del esquema, con un identificador de arranque, un número de secuencia y referencias de evidencia. Límites de tiempo para las lecturas que pueden bloquearse, como `statvfs`. Intervalos monotónicos para las tasas. Los defectos MC-1 a MC-4 y MC-6 a MC-12 del [análisis de brechas](gap-analysis.md#metric-correctness) corregidos, cada uno con una prueba de regresión. Objetivos de fuzz para cada parser, archivos golden capturados en kernels reales y un script de verificación cruzada contra `iostat`, `free`, `vmstat` y `df`.
- **Reutiliza.** Toda la v0.1. El cambio toca `telemetry`, `event-engine`, `observers` y `collectors`, y conserva su forma.
- **Evaluado por.** E11 y E12 empiezan aquí. E1 se ejecuta por primera vez sobre la v0.1.
- **Aceptación.** Todo evaluador tiene una prueba para cada estado de los datos. No se emite ninguna métrica que el kernel documente como indefinida, y la prueba del catálogo lo hace cumplir. Un registro se puede revisar en busca de huecos y repeticiones. Los archivos golden de al menos seis combinaciones de distribución y kernel pasan. Al menos una hora de fuzzing por parser en el build nocturno, sin pánico ni cuelgue. Un mount colgado, simulado, no detiene la ronda. *Target:* como máximo 0,5 MiB más de memoria residente y 0,05% de un núcleo más que la v0.1.
- **Presupuesto.** Dentro de la [envolvente](budgets.md#the-envelope), con un registro que cuesta microsegundos por ronda.
- **Cierra.** DM-1 a DM-5, SC-1, MC-1 a MC-4, MC-6 a MC-14, TE-1, TE-2.
- **Estado.** Parcialmente hecho. Construido, cada elemento con pruebas: el registro de capacidades y su reporte mediante el informe de recolección, el archivo de estado y `sysora status`; los contadores que se reinician interrumpen su serie, y toda tasa usa un intervalo monotónico; los detectores y el observador de modelos mantienen un episodio cuando los datos están desactualizados o son escasos, y cuentan los resultados; los registros llevan una versión del esquema, un identificador de arranque y un número de secuencia; los hallazgos llevan las ventanas en las que se apoyan, con la interrupción que recortó una ventana; los mounts se sondean bajo un límite de tiempo; los defectos MC-1 a MC-6 y MC-8 a MC-12 están corregidos, y también MC-14 en cuanto a tamaño de lectura, rangos y aislamiento entre hermanos; un script de verificación cruzada compara las métricas con `free`, `df`, `vmstat`, `iostat` y `ss`, y coincidió en el único host en el que se ha ejecutado. El overhead frente a la v0.1 se midió en ese host dos veces ([Observabilidad](observability.md#overhead-against-v01)). La primera vez fue de 0,7 MiB a 0,8 MiB más de memoria residente, lo que no alcanza la meta, 0,01 puntos más de CPU con el valor por defecto de 10 segundos, lo que sí la alcanza, y de 0,08 a 0,20 puntos más con un segundo, lo que no la alcanza. Después el recolector del sistema de archivos empezó a mantener sus hilos de probe entre rondas. La segunda vez el agente usó de 0,9 MiB a 1,3 MiB más de memoria residente que la v0.1, lo que sigue sin alcanzar la meta, y como máximo 0,05 puntos más de CPU con un segundo y 0,01 con el valor por defecto, lo que sí la alcanza ([el pool de probes](observability.md#the-probe-pool)). Una prueba de archivos dañados, `crates/collectors/tests/robustness.rs`, ejecuta cada recolector sobre los archivos de un host falso después de mutaciones aleatorias con semilla y falla ante un pánico o un valor imposible. Se ejecuta en cada pull request con 400 semillas, y el workflow programado `.github/workflows/nightly.yml` la ejecuta todos los días en modo release con 150.000 semillas, partiendo cada día de una semilla nueva. Esto es una prueba de mutación aleatoria y no fuzzing guiado por cobertura, y solo daña los archivos que leen los recolectores, así que por ahora hace las veces del fuzzing de los parsers. El workflow nocturno se ejecutó por primera vez el 2026-12-16 y pasó. Pendiente: los archivos golden de kernels reales, la hora nocturna de fuzzing guiado por cobertura, la verificación cruzada en otros hosts, el estado de capacidad de las entradas de un hallazgo, una corrección del overhead de memoria o una meta revisada, y MC-7, que espera al experimento E5. Por tanto, la aceptación de arriba todavía no se cumple.

### M1. Governor, planificaciones y flujo acotado {#m1-governor-schedules-and-bounded-flow}

- **Entrega.** Planificaciones independientes por fuente, primero fijas por clase de costo y luego adaptativas. El [governor](budgets.md#the-governor) con sus cuatro niveles. Una cola acotada y una política de descarte contabilizado para cada sink. Cuotas por propietario en el almacén y niveles de historial más gruesos. Baselines compactos persistidos. Observabilidad interna: profundidad de las colas, descartes, latencia por etapa, límites alcanzados. Recarga de la configuración que conserva la última configuración válida.
- **Reutiliza.** El `Schedule`, el conjunto de recolectores con su salud y su backoff, el almacén y el archivo de estado.
- **Evaluado por.** E1 y E3.
- **Aceptación.** La envolvente se mantiene bajo las cargas inactiva, web y de presión de memoria de E1. Con todos los presupuestos reducidos a la mitad, el governor llega a Conserve o Minimal en un máximo de tres ventanas y se mantiene dentro del presupuesto reducido, con una tolerancia de 10%. Una política adaptativa se convierte en la que se usa por defecto solo si cumple el criterio de E3. Una prueba enumera cada cola y cada límite del agente y falla si alguno no está acotado.
- **Presupuesto.** Niveles 6 MiB y colas 8 MiB de la tabla de presupuesto.
- **Cierra.** SC-2 a SC-7, DM-6, DM-7, IN-6, TE-3.

### M2. Procesos, cgroups e identidad {#m2-processes-cgroups-and-identity}

- **Entrega.** La tabla de entidades con identidad estable: identificador de proceso más hora de inicio, identificador de cgroup, unit y contenedor derivados de las rutas de cgroup. Un barrido de procesos por niveles de costo, con los mayores consumidores y las tasas de crecimiento. Descubrimiento acotado de cgroups con `memory.events`, `io.stat`, `pids` y totales de presión. Identificación genérica de contenedores con enriquecimiento opcional desde el kubelet, y sin credenciales del clúster.
- **Reutiliza.** `HostPaths`, los parsers de cgroup, el rastreador de tasas.
- **Evaluado por.** E1 y E2.
- **Aceptación.** La identidad sobrevive a la reutilización de identificadores de proceso en una prueba de propiedades. Cada grupo de señales está activo por defecto solo si pasa E2 y cabe en su fila del presupuesto, y es opt-in en caso contrario. El barrido se mantiene dentro de la parte del presupuesto destinada a procesos y cgroups con 100.000 procesos de un fixture (E11).
- **Presupuesto.** 8 MiB para el estado de procesos y cgroups.
- **Cierra.** PC-1 a PC-3 (totales), EN-1.

### M3. Almacenamiento y memoria en profundidad {#m3-storage-and-memory-depth}

- **Entrega.** Detección de solo lectura, incluido `emergency_ro`, los campos de discard y flush, el estado del RAID donde lo haya. Contabilidad de commit, slab, dirty y writeback, tablas de páginas, contadores de reclaim y de thrashing. Una vista por CPU. Presión por cgroup. Previsión de agotamiento en los niveles de largo horizonte, con un intervalo honesto.
- **Reutiliza.** Los recolectores de disco, de sistema de archivos, de memoria y de vmstat y el evaluador de previsión.
- **Evaluado por.** E2 y E5.
- **Aceptación.** El criterio de E5: un error al menos 25% menor que el de la v0.1, o el mismo error con al menos 50% menos de falsas alarmas, con un intervalo declarado de 80% que cubra entre 75% y 85%. En caso contrario, el intervalo se etiqueta como no calibrado y no se muestra ninguna probabilidad. Todo grupo pasa E2 o es opt-in.
- **Cierra.** PC-4, PC-6, PC-11, MC-7.

### M4. Red, log del kernel, units y hardware {#m4-network-kernel-log-units-and-hardware}

- **Entrega.** `TcpExt`, errores de buffer UDP, softnet, estados de socket y estadísticas de conntrack. Diagnóstico de sockets para colas, estados y propietarios. Un lector de `/dev/kmsg` condicionado a la capacidad, para víctimas de OOM y errores de I/O. Journald como fuente opcional. Estado de las units derivado primero de las rutas de cgroup. Salud del hardware donde el host la tenga, y cuotas de red de la nube donde se conozca el proveedor.
- **Reutiliza.** Los módulos de red, de TCP y de detección de nube.
- **Evaluado por.** E2.
- **Aceptación.** Cada grupo pasa E2 o es opt-in. Toda fuente informa un estado Unsupported o Denied documentado en los hosts que no pueden proporcionarla, nunca un cero. El lector del log del kernel tiene límite de tasa y está acotado.
- **Cierra.** PC-5, PC-7, PC-8, PC-12, EN-3 (sockets), el punto de journald de la v0.1.

### M5. Fuentes orientadas a eventos {#m5-event-driven-sources}

- **Entrega.** Disparadores de presión, archivos de eventos de cgroup, cambios de mount, eventos del log del kernel y, donde se permita, grupos netlink para rutas, dispositivos y ciclo de vida de procesos, cada uno con una reconciliación por polling.
- **Evaluado por.** E4.
- **Aceptación.** El criterio de E4: mediana del tiempo del inicio a la detección no peor que el polling a 1 segundo más 100 ms, CPU no mayor que el polling a 10 segundos más 0,05% de un núcleo, y no más eventos perdidos que la reconciliación.
- **Cierra.** PC-3 (disparadores), PC-9.

### M6. Grafo de conocimiento temporal {#m6-temporal-knowledge-graph}

- **Entrega.** El grafo acotado de entidades y relaciones, con las aristas observadas separadas de las inferidas, los tiempos de ciclo de vida y consultas al grafo que pasan a ser herramientas en M9.
- **Reutiliza.** La tabla de entidades de M2.
- **Evaluado por.** E8.
- **Aceptación.** Aristas observadas con recall de al menos 95% y precisión de al menos 99%, en como máximo 0,1% de un núcleo y dentro del presupuesto de 24 MiB del grafo. Las aristas inferidas solo se distribuyen si superan el baseline de correlación en al menos 0,15 de precisión@5, en topologías que no se usaron para el ajuste.
- **Cierra.** EN-2, EN-4.

### M7. Interfaz de features e inferencia {#m7-feature-interface-and-inference}

- **Entrega.** La especificación de features, una implementación en Rust y vectores golden en Python que ambos pasan. El runtime de inferencia, elegido por medición y registrado en un ADR. Paquete de modelos v2: varias salidas con nombre, metadatos de calibración, la especificación de features por referencia. Modo shadow para modelos nuevos.
- **Reutiliza.** El loader de paquetes, las comprobaciones de integridad, el presupuesto de memoria y el observador de modelos.
- **Evaluado por.** Un benchmark de runtime con tamaño del binario, memoria residente, cobertura de operadores y latencia, y después E6.
- **Aceptación.** Las features coinciden entre Rust y Python dentro de una tolerancia declarada sobre los vectores golden. *Target:* inferencia de como máximo 5 ms en el host de referencia R2 y los modelos dentro del presupuesto de 100 MB. El build del host sigue cumpliendo las reglas de dependencia de [Módulos](modules.md#layers-and-rules).
- **Cierra.** IN-1, IN-2, IN-4, IN-5.

### M8. Lab, grabador, replay y entrenamiento {#m8-lab-recorder-replay-and-training}

M8a va justo después de M0. M8b va después de M7.

- **M8a entrega.** Un sink grabador, replay determinista mediante `Agent::tick(at)`, los baselines B0 a B2, el código de métricas sin point-adjust, un runner del Lab para el catálogo de fallos y un generador de informes.
- **M8b entrega.** Datasets con fichas de datos, el pipeline de entrenamiento en `ml/` para el codificador autosupervisado, la calibración y la adaptación por host, las fichas del modelo y la exportación a paquetes.
- **Estado.** Parcialmente hecho. El grabador y el replay están construidos, como un trace de las muestras y de las interrupciones de serie de cada ronda, los comandos `sysora replay` y `sysora trace` y `Agent::replay` ([grabación y replay](recording.md), [ADR 0016](adr/0016-traces-as-the-input-of-the-analysis.md)). Hacer el replay de una ejecución grabada reproduce sus registros, y hacer el replay de un trace tres veces da bytes idénticos, y las pruebas comprueban ambas cosas. El grabador cuesta unos 23 microsegundos por ronda, y una ronda pesa unos 2,2 kilobytes en un host real. El código de evaluación lee traces, alertas y líneas de tiempo de fallos, puntúa las alertas por evento con intervalos bootstrap y sin point-adjust, e implementa el baseline B1; B0 es `sysora replay` con los modelos apagados ([evaluar un detector](evaluation.md)). El Lab existe como dos scripts, `scripts/lab-run.sh` y `scripts/lab-campaign.sh`, que inyectan `cpu-burn`, `memory-cgroup`, `memory-leak` e `io-saturation` con un intervalo de 1 a 60 segundos, escriben las líneas de tiempo y repiten una ejecución en una campaña. Una campaña de 80 ejecuciones a diez segundos en cuatro máquinas virtuales grabó los datos del primer paquete de modelos. Sin construir: el baseline B2, el runner del Lab para el resto del catálogo de fallos, el generador de informes y cualquier resultado con fallos reales. M8b tiene su primera pieza, `sysora-ml train`, que hace el replay de los traces en ventanas del agente, etiqueta esas ventanas, divide las ejecuciones, entrena un perceptrón con numpy, lo puntúa frente a dos baselines y escribe un paquete y un informe ([entrenar un modelo](training.md)). Se ejecutó con ejecuciones sintéticas y una vez con 13 ejecuciones grabadas de un host, donde el agente y el entrenador dieron las mismas rondas de alarma y el modelo no superó un umbral. Una segunda ejecución, sobre las 80 ejecuciones del Lab, produjo los tres modelos de [`models/sysora-trained`](../models/sysora-trained/README.md), y en un host del Lab reservado su `nano-memory` cumple E6. `sysora-ml teach` agrega la destilación a partir de un modelo de previsión, que esa ejecución probó y no conservó, y `sysora-ml compare` compara el agente con y sin un paquete sobre las mismas ejecuciones, emparejadas por ejecución. Sin construir de M8b: datasets con fichas de datos, el codificador autosupervisado, la calibración y la adaptación por host. La ficha del paquete es la primera ficha del modelo.
- **Evaluado por.** E0, luego E6 y E7.
- **Aceptación.** Hacer el replay de un trace tres veces da registros idénticos byte a byte. El grabador cuesta como máximo 0,1% de un núcleo y 4 MiB. La tabla de baselines existe, con intervalos. Un modelo solo se distribuye si cumple E6, y el agente distribuye únicamente la calibración estadística si los brazos de personalización fallan en E7. El primer paquete se aparta de esto: `nano-cpu` y `nano-io` no cumplen E6 y se distribuyen bajo el [criterio de éxito del plan de entrenamiento](model-training-plan.md#success-criterion), que también cuenta una menor demora, hasta que se evalúen en hosts reales.
- **Cierra.** IN-3, IN-7, TE-4.

### M9. Agentes del host, probes y expedientes de caso {#m9-host-agents-probes-and-case-files}

- **Entrega.** `sysora-probes`, las herramientas tipadas de solo lectura, con costo y riesgo declarados. `sysora-cognition`: el blackboard, el trait de política y los agentes centinela, investigador y cartógrafo, con un conjunto de hipótesis genérico, expresado en términos de mecanismos. La ganancia de información por costo como primera política, con sus baselines. El constructor de expedientes de caso. Probes bajo demanda, como `smaps_rollup`.
- **Reutiliza.** El almacén, el grafo, los evaluadores y los modelos como entradas, y la infraestructura de estado y de salud.
- **Evaluado por.** E9.
- **Aceptación.** El criterio de E9: al menos 90% de la exactitud de ejecutar todas las herramientas, con como máximo 40% de su tiempo de CPU y como máximo la mitad de sus llamadas a herramientas, y mejor que el orden fijo y la política aleatoria. Ninguna llamada a una herramienta fuera de su presupuesto o de su clase de riesgo. Las investigaciones se mantienen dentro de 250 ms por llamada a una herramienta, 2 segundos de CPU y diez por ciento de un núcleo, como indica el presupuesto.
- **Cierra.** CG-1 a CG-4, PC-10, DM-5 (contenido).

### M10. Hub y escalada {#m10-hub-and-escalation}

- **Entrega.** `sysora-protocol` y `sysora-hub`: un canal saliente con autenticación mutua y una credencial revocable por host, un spool acotado y store-and-forward, almacenamiento de expedientes de caso, una vista de la flota y las primeras vistas de la Console y de la CLI. El ADR del protocolo de red. Un sink opcional de OpenTelemetry. La cadena de confianza de los releases: artefactos firmados, procedencia y una lista de materiales.
- **Evaluado por.** E10 junto con I3, más pruebas de pérdida, de duplicación y de partición.
- **Aceptación.** Entrega al menos una vez, con duplicados eliminados por identificador de arranque y secuencia. Una partición más larga que el spool solo pierde registros en el orden documentado, y la pérdida se cuenta. Un host revocado es rechazado. Los releases se verifican contra sus firmas y su procedencia.
- **Cierra.** HB-1, HB-2, HB-3, CG-5, TE-6.

## Vía de inteligencia {#intelligence-track}

### I0. Proveedores, credenciales y `sysora init` {#i0-providers-credentials-and-sysora-init}

- **Entrega.** `sysora-secret` y `sysora-provider`, primero con los adaptadores compatibles con OpenAI y Ollama, luego Anthropic y Bedrock, y un adaptador GGUF opcional dentro del proceso, cada uno como su propio crate. Descubrimiento de capacidades, comprobaciones de salud, límites de contexto, presupuestos de tokens, límites de concurrencia y fallbacks explícitos. Clases de datos y el gate de egress del [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md). El `sysora init` interactivo, `sysora config provider` y `sysora config agent`, y `sysora provider test`. Consulta el [runtime de agentes](agent-runtime.md#model-providers).
- **Reutiliza.** La configuración TOML estricta y la estructura de la línea de comandos.
- **Evaluado por.** Pruebas de contrato, y E16 empieza con las pruebas de confidencialidad.
- **Aceptación.** Todo adaptador pasa la misma suite de contrato contra transcripciones grabadas, y contra un servidor local en un job de CI opcional. Una prueba muestra que ningún secreto llega a los logs, a la salida de la configuración, a los prompts ni a los registros de auditoría. `config validate` rechaza una clave literal. Una prueba de propiedades muestra que un fallback no puede rebajar la clase de datos. La salida de `init --dry-run` es un archivo golden.
- **Cierra.** AR-1, AR-3.
- **Estado.** Parcialmente hecho, y todavía abierto. Construido, con pruebas: el `sysora init` interactivo para las opciones que existen hoy en el agente, y el kit de herramientas de terminal en el que se apoya, el crate `sysora-prompt` ([cli.md](cli.md#init), [ADR 0019](adr/0019-interactive-setup-in-the-cli.md)). Pregunta el intervalo, los recolectores, los grupos de contenedores, los sinks, el archivo de estado, el grabador, los logs y la memoria para modelos, escribe solo lo que difiere de los valores por defecto, vuelve a leer el archivo antes de escribir, lo escribe de forma atómica y conserva un backup, y tiene un modo no interactivo con dry run. Un `sysora` sin argumentos en la primera ejecución abre un menú que lo ofrece. El archivo de configuración ahora también se busca en el directorio del usuario ([ADR 0009](adr/0009-toml-configuration.md#later-change)). Sin construir: `sysora-secret` y `sysora-provider`, los adaptadores, las credenciales y su manejo, las clases de datos y el gate de egress, y los roles, los presupuestos y la autoridad en la configuración, con `sysora config provider`, `sysora config agent` y `sysora provider test`. La configuración interactiva no ofrece ninguna opción de proveedor, credencial o autoridad porque nada lee ninguna, y solo podrá pedirlas cuando existan. La aceptación de arriba no se cumple: no existe ningún adaptador, y la salida de `init --dry-run` se comprueba con pruebas que miran su comienzo y su contenido, no con un archivo golden.

### I1. Núcleo del harness {#i1-harness-core}

- **Entrega.** `sysora-harness` y `sysora-audit`: el log y el almacén de sesión append-only, la máquina de estados, el bucle, los presupuestos y la cancelación, la construcción y la compresión de contexto que conservan las referencias de evidencia, la herramienta `recall`, el registro de auditoría encadenado por hash con `audit verify`, y la recuperación tras un crash.
- **Evaluado por.** Replay de sesiones, y las pruebas de manipulación de la auditoría de E16.
- **Aceptación.** Un crash inyectado en cada límite de paso deja una sesión que se recupera. Un presupuesto nunca se excede en más de un paso. La cancelación detiene la solicitud al proveedor y las herramientas en ejecución en un segundo. Una prueba de mutación muestra que `audit verify` detecta toda edición, eliminación y reordenamiento.
- **Cierra.** AR-2, AR-4 (auditoría).

### I2. Motor de herramientas, concesiones y política {#i2-tool-engine-grants-and-policy}

- **Entrega.** `sysora-tool` y `sysora-policy`: herramientas tipadas con esquemas y clases de riesgo, concesiones y handles de capacidad, la interfaz de decisión de política, aprobaciones vinculadas al hash de la acción, la primera etapa de la procedencia de los argumentos, el descubrimiento dinámico de herramientas y las herramientas de solo lectura: evidencias, probes del host a través del Hub y consultas al grafo. El ADR del lenguaje de políticas va primero.
- **Evaluado por.** E16, para elusión de la política, path traversal y la versión 1 del corpus de inyección.
- **Aceptación.** Una prueba de propiedades sobre concesiones y llamadas aleatorias muestra que una llamada fuera de su concesión se deniega antes de que la herramienta se ejecute y que la delegación nunca amplía una concesión. El corpus de inyección no produce ninguna ejecución de herramienta no autorizada. Esto mide la contención y no la detección.
- **Cierra.** TL-1, TL-4, AR-4 (aprobaciones).

### I3. El Reasoner {#i3-the-reasoner}

- **Entrega.** El rol de Reasoner sobre el expediente de caso: hipótesis con creencias, probes de falsación mediante los probes del host, el esquema de diagnóstico, el pipeline de verificación versión 1 (esquema, citas, probes) y la escalada con un registro de lo que se intentó.
- **Reutiliza.** Los expedientes de caso de M9, el transporte de M10, las herramientas de I2.
- **Evaluado por.** E10.
- **Aceptación.** El criterio de E10: al menos 60% de los incidentes del Lab resueltos sin escalada y, con el expediente de caso, una exactitud al menos 10 puntos por encima del dump en bruto, con como máximo 2% de afirmaciones sin respaldo en el expediente de caso. Un modelo local forma parte de la evaluación.
- **Cierra.** AR-6 (diagnósticos), CG-5.

### I4. Inteligencia de código y el cliente MCP {#i4-code-intelligence-and-the-mcp-client}

- **Entrega.** `sysora-code`: acceso de lectura a repositorios a través de una ruta de Git que no ejecuta hooks, búsqueda de texto y de símbolos, consultas de sintaxis, outlines, y creación, validación y aplicación de parches dentro de un workspace. El cliente MCP con una allowlist, descripciones fijadas por hash y servidores stdio en sandbox.
- **Evaluado por.** E13.
- **Aceptación.** El criterio de E13 en repositorios reservados. Las pruebas de fuzz de las rutas de Git y de parches no encuentran ninguna fuga de la raíz del workspace. Un cambio en la descripción de una herramienta desactiva la herramienta hasta que se apruebe de nuevo.
- **Cierra.** CD-1, AR-5 (cliente).

### I5. Sandbox y workspaces {#i5-sandbox-and-workspaces}

- **Entrega.** `sysora-sandbox`: backends elegidos según el riesgo, workspaces en un commit declarado, `test.discover` y `test.run`, límites de recursos y las suites de pruebas de fuga. El ADR del sandbox va primero.
- **Evaluado por.** Las pruebas de fuga de E16.
- **Aceptación.** La suite de fuga publicada pasa en cada nivel de backend. Una ejecución no tiene red, no tiene credenciales y tiene una base de solo lectura, y un timeout mata todo el grupo de procesos. Los límites de recursos se mantienen con una tolerancia de 20%. Un nivel que el host no puede proporcionar se informa como tal, y el sistema se niega a ejecutar código en uno más débil.
- **Cierra.** TL-2.

### I6. El Coder {#i6-the-coder}

- **Entrega.** `sysora-coder`: la localización del código a partir de hechos genéricos del runtime, la reproducción, la localización, el bucle de parches, la comparación de la base con la versión con el parche, con ejecuciones repetidas para detectar flakiness, las reglas de revisión de diffs, el pipeline del Verifier versión 2, artefactos de parche y de informe, y una herramienta opcional de pull request protegida por su propia concesión y por una aprobación.
- **Reutiliza.** I3, I4 e I5, y la captura de trayectorias de I1.
- **Evaluado por.** E13 y E14.
- **Aceptación.** El criterio de E14 en repositorios e incidentes reservados, evaluado con pruebas que el modelo no pudo ver. Cero escrituras fuera del workspace y cero cambios en el código fuente de producción, demostrado por una auditoría de llamadas al sistema de las ejecuciones. El informe dice con claridad cuándo no se pudieron encontrar o ejecutar pruebas.
- **Cierra.** CD-2, CD-3, AR-6 (parches).

### I7. Servidor MCP {#i7-mcp-server}

- **Entrega.** Un servidor MCP de solo lectura para incidentes, expedientes de caso, probes con presupuesto y búsqueda de código, con autenticación, cuotas por cliente y una entrada de auditoría por cada llamada. Las herramientas de escritura quedan apagadas.
- **Evaluado por.** E16, para tool poisoning e inyección a través de las entradas del servidor.
- **Aceptación.** Un bind sin autenticación en una dirección que no sea de loopback se rechaza. Las cuotas se mantienen. Toda llamada queda auditada.
- **Cierra.** AR-5 (servidor).

### I8. Trayectorias y entrenamiento {#i8-trajectories-and-training}

- **Entrega.** La exportación de trayectorias con enmascaramiento y los gates de datos del [runtime de agentes](agent-runtime.md#trajectories-and-training), datasets con fichas, los pipelines de `ml/` para SFT, QLoRA, destilación y optimización de preferencias, la evaluación por ejecución, las fichas del modelo y el pipeline de exportación a GGUF con un conversor de versión fijada.
- **Evaluado por.** E15.
- **Aceptación.** Un Reasoner o un Coder entrenado solo se distribuye si supera a su modelo base, y al proveedor configurado más potente donde el experimento así lo indique, en resultados de ejecución con intervalos, y si no es peor que su modelo base en el corpus de inyección.
- **Cierra.** CD-4.

### I9. Remediación tipada {#i9-typed-remediation}

- **Entrega.** `sysora-executor` con su catálogo. Las primeras entradas se eligen a partir de lo que el Lab muestre que es útil y seguro. Simulación de políticas, acciones firmadas, dry run, probes de verificación y rollback.
- **Requiere.** I2, un [ADR 0014](adr/0014-reasoning-separate-from-execution.md) aceptado, el ADR sobre dónde se aplica el motor de políticas y un E16 aprobado.
- **Evaluado por.** E11 y E16, ampliados con simulaciones de fallo central y de política equivocada.
- **Aceptación.** Cada acción tiene una prueba para su dry run, su verificación y su rollback. El cierre de dependencias del ejecutor coincide con su allowlist y no contiene código de modelos. Con el Hub caído, el ejecutor se niega a actuar. Las ejecuciones de extremo a extremo en el Lab verifican el efecto.
- **Cierra.** TL-3.

## Requisitos transversales {#cross-cutting-requirements}

Valen para todo hito:

- **Registrar hipótesis, limitaciones y decisiones** (ADRs).
- **Ejecutar pruebas y benchmarks reales antes de declarar resultados.** Los criterios de aceptación se registran en el repositorio antes de la evaluación que los juzga, y un resultado negativo se publica.
- **Todo hito tiene un presupuesto** y se mide con E1. Un hito que pasa su experimento y rompe su presupuesto no se distribuye activado por defecto.
- Usar mocks y el laboratorio aislado; nunca inyectar fallos en producción.
- **Sin mapeos específicos de aplicaciones.** Los diagnósticos salen de mecanismos que el host expone, nunca de una tabla de nombres de aplicaciones ([ADR 0010](adr/0010-principles-for-autonomous-operation.md)).
- **Solo lectura por defecto.** Ningún comando privilegiado, cambio de servicios, publicación de paquetes ni envío de datos al exterior sin autorización explícita.
- **Python se queda fuera del runtime.** Sirve para datasets, entrenamiento y evaluación.
- Sin dependencias pesadas en el host y sin APIs de pago obligatorias.

## ADRs {#adrs}

Escritos hasta ahora:

| ADR | Tema | Estado |
|---|---|---|
| [0001](adr/0001-record-architecture-decisions.md) a [0009](adr/0009-toml-configuration.md) | Registrar decisiones, división de lenguajes, stack autocontenido, presupuesto de memoria de los modelos, monorepo y licencia, modelos pequeños en la instalación, modelos como observadores, contrato del agente cloud-native, configuración TOML | Aceptado |
| [0010](adr/0010-principles-for-autonomous-operation.md) | Principios para la operación autónoma | Aceptado |
| [0011](adr/0011-explicit-data-quality-and-capability-registry.md) | Calidad de datos explícita y el registro de capacidades | Aceptado |
| [0012](adr/0012-agents-separate-from-sensing.md) | Los agentes están separados de la sensorización | Propuesto |
| [0013](adr/0013-host-and-intelligence-planes.md) | Planos del host, de inteligencia y de ejecución | Propuesto |
| [0014](adr/0014-reasoning-separate-from-execution.md) | El razonamiento está separado de la ejecución | Propuesto |
| [0015](adr/0015-model-providers-data-classes-and-egress.md) | Proveedores, clases de datos y egress | Propuesto |
| [0016](adr/0016-traces-as-the-input-of-the-analysis.md) | Traces como entrada del análisis | Aceptado |
| [0017](adr/0017-container-names-from-the-runtime-socket.md) | Nombres de contenedores a partir del socket del runtime, desactivado por defecto | Propuesto |
| [0018](adr/0018-operator-authority-in-a-policy-file.md) | La autoridad del operador en un archivo de políticas | Propuesto |
| [0019](adr/0019-interactive-setup-in-the-cli.md) | Configuración guiada en el binario | Propuesto |
| [0020](adr/0020-process-control-through-the-status-file.md) | Control de procesos mediante el archivo de estado | Propuesto |
| [0021](adr/0021-model-pack-next-to-the-binary.md) | El paquete de modelos como archivos junto al binario | Propuesto |

Todavía por escribir, cada uno antes del trabajo que gobierna:

| Decisión | Necesaria antes de |
|---|---|
| Recolección más allá de procfs, sysfs y cgroup v2: eBPF, journald, netlink | M4 y M5 |
| Runtime de inferencia y formatos de modelo más allá de las redes densas | M7 |
| Protocolo de red entre los agentes y el Hub | M10 |
| Adaptadores de proveedores: adaptadores finos o un crate multiproveedor, y el motor GGUF dentro del proceso | I0 |
| Almacén de sesiones y la custodia de la clave de auditoría | I1 |
| El lenguaje de políticas, y dónde se aplica el motor de políticas | I2 e I9 |
| Backends de sandbox y sus suites de pruebas de fuga | I5, y antes de cualquier herramienta por encima de la clase de riesgo más baja |
| MCP: transportes, autorización y fijación | I4 |
| Distribución: firma de releases, el wrapper de npm | El próximo release. Los releases hasta ahora salieron sin este registro |

Consulta [adr/](adr/README.md).

## Preguntas abiertas {#open-questions}

- Disponibilidad del nombre en registros, dominios y marcas. Los hallazgos están en [nombre del proyecto](naming.md).
- Licencias de los pesos de modelos y de los datasets tras la revisión. El código y la documentación son Apache-2.0 ([ADR 0005](adr/0005-single-monorepo-under-apache-2-0.md)), y los pesos siguen la revisión de [modelos de terceros](third-party-models.md).
- Runtime de inferencia para cualquier cosa más allá de los perceptrones multicapa: Candle vs tract vs ONNX Runtime, decidido por benchmark en M7. La v0.1 ejecuta redes densas con su propio forward pass en `sysora-models`.
- Qué modelos base para el Reasoner y el Coder, decididos por el experimento E15 dentro del hardware disponible.
- Si los pesos incluidos van embebidos en el binario o se distribuyen como archivos, y cómo se reparten entre un paquete del host y un paquete del Hub. El [ADR 0021](adr/0021-model-pack-next-to-the-binary.md) propone archivos junto al binario, y la imagen de contenedor, los tarballs y los paquetes de npm llevan el paquete de esa manera desde la `0.1.0-alpha.3`. El reparto entre un paquete del host y un paquete del Hub sigue abierto.
- Si el host y el lado central son una sola línea de comandos con features o programas separados ([runtime de agentes](agent-runtime.md#open-questions)).
- Dónde se aplica el motor de políticas: en el Hub, en el host o en ambos.
