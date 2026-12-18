# Presupuestos de recursos {#resource-budgets}

> Metas. Cada cifra de esta página es una meta inicial que se debe validar midiendo, nunca una garantía. Las que ya existen como límites en el código están marcadas como límites. Un presupuesto es el contrato entre componentes: un componente que consume más que su presupuesto debe ser degradado por el governor, y un cambio que sube un presupuesto necesita una medición y un ADR. Cada cifra se revisa después de la primera medición en hardware de referencia ([experimento E1](research-plan.md#e1-overhead-and-budget-enforcement)).
>
> Estado. El governor es Conceptual: la v0.1 no tiene ninguno, y nada degrada a un agente que consume más que un presupuesto. Lo que existe son los límites del código, que esta página marca, y los topes que fija el supervisor: `MemoryMax=256M` y `TasksMax=64` en la unit de systemd, y un límite de memoria de 256Mi en el DaemonSet. El CI no ejecuta ninguna prueba de consumo ni ningún benchmark, y el workflow nocturno solo ejecuta la prueba de robustez de los recolectores. `scripts/footprint.sh`, que se inicia a mano con `make footprint`, mide la CPU y la memoria de un binario, y la prueba de tiempos `recorder_cost` se ignora salvo que se pida. Toda parte de esta página que no sea un límite del código ni una medición es Conceptual.

## La envolvente {#the-envelope}

Los límites exteriores vienen de [Observabilidad](observability.md#initial-targets-to-validate-not-guarantees) y del [ADR 0004](adr/0004-host-model-memory-budget.md). El plan de autonomía no los amplía. Los reparte.

| Recurso | Envolvente | Fuente |
|---|---|---|
| Memoria residente del agente, sin modelos | Como máximo 100 MiB | Metas de observabilidad |
| Modelos del host, residentes | Como máximo 100 MB, configurable con `models.memory_budget_mb` | ADR 0004 |
| CPU | Como máximo un 1% de un núcleo en promedio | Metas de observabilidad |
| Latencia de la aplicación | Aumento del p95 por debajo del 1% | Metas de observabilidad |
| Hosts | Máquinas de 2 GB y de 4 GB | Dirección del 2026-12-11 |

El agente hoy, según la [medición del pool de probes](observability.md#the-probe-pool): 6,1 MiB a 6,3 MiB residentes y 0,03% a 0,04% de un núcleo con el intervalo por defecto de 10 s, y 6,0 MiB a 6,4 MiB y 0,35% a 0,38% con 1 s, con 10 hilos en un host con 8 mounts, que son los dos del agente y uno por cada mount que se sondea. La v0.1 midió 4,9 MiB y 0,03% con 10 s, y 5,1 MiB y 0,30% a 0,32% con 1 s, en las mismas ejecuciones. Eso es en una máquina de desarrollo de 19 GiB sin carga de trabajo, así que todavía no dice nada sobre un host de 2 GB. El binario de release pesa 4,5 MB (4.479.288 bytes) en el build de release con glibc, frente a 3,0 MB de la v0.1. Los hilos están listados en [Observabilidad](observability.md#performance-and-isolation).

## Asignación de memoria {#memory-allocation}

Cada componente de abajo debe tener un tope que haga cumplir su propia estructura de datos. En la v0.1 solo el nivel crudo del almacén de series tiene uno en el código, y la fila del runtime se apoya en una medición. Las demás filas son topes Conceptual: nada los hace cumplir, y algunos de los componentes todavía no existen. La suma queda por debajo de la envolvente, con margen.

| Componente | Tope | Base |
|---|---|---|
| Runtime, binario, parsers, configuración | 8 MiB | Se midieron 5,8 MiB con el valor por defecto de 10 s en el build actual y 4,9 MiB a 5,1 MiB en la v0.1, con margen para las nuevas fuentes |
| Almacén de series, nivel crudo | 22,5 MiB | Límite del código: 4096 series × 360 puntos × 16 bytes |
| Almacén de series, niveles de largo horizonte | 6 MiB | Unas 64 series × (1.440 puntos de un minuto + 4.032 puntos de cinco minutos) × 16 bytes = 5,3 MiB |
| Tabla de procesos y árbol de cgroups, conjunto de trabajo | 8 MiB | Estimación. Acotado por el Top-K y por los topes de cgroups de más abajo |
| Registro de entidades y grafo de conocimiento | 24 MiB | Estimación. Hasta 20.000 nodos y 100.000 aristas, a unos 150 bytes por nodo y 100 bytes por arista |
| Colas de eventos y spool, en memoria | 8 MiB | Colas acotadas con una política de descarte |
| Runtime de agentes: blackboard e investigaciones | 8 MiB | Estimación |
| Buffers de features y espacio temporal de la inferencia | 8 MiB | Los pesos no se cuentan aquí, están en el presupuesto del ADR 0004 |
| **Total** | **92,5 MiB** | Deja 7,5 MiB por debajo de la envolvente |

Las bases marcadas como estimaciones son las primeras que hay que comprobar. Si una medición supera un tope, la estructura de datos se reduce o no se acepta el hito que la agrega.

## Asignación de CPU {#cpu-allocation}

Conceptual. Estas porciones son un plan: nada en el código las mide ni las hace cumplir por capa, y las investigaciones y las herramientas no existen. Suman la envolvente del 1%, promediada a lo largo de diez minutos.

| Capa | Porción de un núcleo | Incluye |
|---|---|---|
| Percepción | 0,4% | Recolectores por polling, fuentes de eventos, recorridos de procesos y de cgroups |
| Representación | 0,2% | Ingesta de series, rollups, actualizaciones del grafo, extracción de features |
| Cognición | 0,2% | Evaluadores e inferencia de modelos |
| Agencia | 0,1% en promedio, con ráfagas | Investigaciones y herramientas |
| Margen | 0,1% | |

Las investigaciones son ráfagas, así que también llevan un tope estricto. Una llamada a una herramienta puede usar como máximo 250 ms de CPU. Una investigación puede usar como máximo 2 s de CPU en total y ejecutarse durante como máximo 60 s. Como máximo se ejecutan dos investigaciones a la vez. Una investigación nunca lleva al agente por encima del 10% de un núcleo.

## Clases de costo de una fuente {#cost-classes-of-a-source}

Conceptual, previsto para [M1](roadmap.md#m1-governor-schedules-and-bounded-flow). Ninguna fuente declara una clase de costo en la v0.1: todos los recolectores corren con una única planificación, la de `agent.interval`, cueste lo que cueste. En el diseño cada fuente declara una clase de costo, y el governor planifica la cadencia con ella. Las clases se miden, no se suponen. Las dos mediciones de abajo se hicieron una vez, en la máquina de desarrollo, con Python leyendo archivos, así que son una cota superior del costo de las llamadas al sistema y solo una ilustración de la dispersión.

| Clase | Costo de una lectura | Ejemplo |
|---|---|---|
| C0 | Menos de 50 µs | `/proc/meminfo`, `/proc/pressure/*`, `/proc/loadavg` |
| C1 | Menos de 1 ms | `/proc/<pid>/stat` de un proceso: unos 10 µs aquí, 4,9 ms para los 461 procesos |
| C2 | Menos de 10 ms | Un directorio de cgroup con sus `cpu.stat`, `memory.stat` y `io.stat` |
| C3 | 10 ms o más, o toma un lock del kernel | `/proc/<pid>/smaps_rollup`: unos 2,2 ms por proceso aquí, 493 ms para 226 procesos legibles |

La dispersión es el argumento a favor de una recolección que tenga en cuenta el costo. Un recorrido completo de `stat` es lo bastante barato como para ejecutarlo en cada ronda en una laptop, y a 10 µs por proceso costaría como máximo un 0,5% de un núcleo cada 10 s con 5.000 procesos. El detalle de memoria por proceso de `smaps_rollup` es doscientas veces más caro por proceso, así que queda reservado a los pocos procesos que una investigación ya está examinando. Los números reales salen de los benchmarks en Rust del experimento E1.

## Cadencia {#cadence}

Conceptual, salvo las filas marcadas v0.1. El agente v0.1 ejecuta cada recolector con la única planificación de `agent.interval`, y ninguna fuente tiene una cadencia, un piso ni un techo propios. Los valores de abajo son valores iniciales, que serán reemplazados por los resultados de los experimentos E3 y E4. En el diseño una fuente también tiene un piso y un techo que el governor no puede cruzar.

| Fuente | Cadencia inicial | Notas |
|---|---|---|
| Memoria, carga, CPU, presión, vmstat | 10 s (v0.1) | Clase C0 |
| Disco, red, TCP | 10 s (v0.1) | Clase C0 o C1 |
| Capacidad del sistema de archivos | 30 s | Necesita un plazo por llamada, consulta [S2](gap-analysis.md#scheduling-and-resource-control) |
| Recorrido de la tabla de procesos | 30 s, adaptativa | Clase C1 por proceso, acotado por un tope de procesos leídos |
| Detalle de procesos, solo los mayores consumidores | 30 s, adaptativa | Como máximo 16 entidades |
| Recorrido del árbol de cgroups | 60 s | Cgroups con seguimiento a 10 s |
| Log del kernel, ciclo de vida, disparadores de presión | Orientada a eventos | Una activación solo cuando ocurre algo |

## Disco, red y registros {#disk-network-and-records}

| Elemento | Presupuesto | Notas |
|---|---|---|
| Sink de archivo de registros | 64 MiB por archivo, 3 rotados | Límite del código: hasta unos 256 MiB, incluido el archivo activo. No hay protección contra falta de espacio libre, y una escritura fallida se cuenta en `agent.sink_errors_total` |
| Grabador de series para datos de entrenamiento | Desactivado por defecto. 64 MiB por archivo con 3 rotados, unos 256 MiB, cuando está activado | Límite del código, los valores por defecto de `recorder.max_bytes` y `recorder.keep`. Lo necesitan el experimento E0 y el pipeline de entrenamiento |
| Red | Ninguna por defecto | El agente es local-first. Un enlace con el Hub tiene una meta de 5 KiB/s de promedio y 64 KiB/s en ráfagas |
| Exportación a OpenTelemetry | Desactivada salvo que se configure | Conceptual: la v0.1 no tiene exportación. Integración opcional, nunca obligatoria |

## Cardinalidad acotada {#bounded-cardinality}

Un límite de series que se llena por orden de llegada protege la memoria y nada más. Cada métrica y cada fuente tiene su propio tope, y un desbordamiento tiene un resultado definido.

La v0.1 solo tiene ese tipo de límite. `store.max_series` es un tope global, a partir del cual se descarta una muestra de una serie nueva y se cuenta en `agent.samples_rejected_total`, y cada recolector pone un tope a los mounts, dispositivos, interfaces o cgroups que mide. Los mecanismos de la tabla son Conceptual.

| Mecanismo | Regla |
|---|---|
| Tope de series por métrica | Una métrica no puede ocupar más que su tope, así que un solo conjunto de etiquetas ruidoso no puede dejar sin espacio a las demás |
| Tope por fuente | Una fuente tiene un tope total entre todas sus métricas |
| Atribución Top-K | Solo existen series por proceso para los K mayores consumidores de cada recurso, con histéresis para que una entidad no entre y salga en cada ronda. Todo lo demás se agrupa en un único agregado `other` |
| Topes de entidades | Los nodos, aristas y entidades por tipo tienen tope. Los procesos de vida corta se agrupan en un nodo de resumen por proceso padre |
| Desbordamiento | Uno de tres resultados por métrica: descartar, agrupar en `other` o conservar los K mayores. Cada uno se cuenta, nunca es silencioso |

## El governor {#the-governor}

Conceptual, previsto para [M1](roadmap.md#m1-governor-schedules-and-bounded-flow). En la v0.1 no existe ningún governor: nada en el código vigila los presupuestos, mueve al agente entre niveles ni hace que termine cuando la memoria supera un tope. Un agente que está por encima de un presupuesto sigue ejecutándose tal como está, y lo que lo protege son los límites del código y los topes de su supervisor. Lo que hace hoy el agente es reportar su propio uso como series, `agent.memory_rss_bytes`, `agent.cpu_percent` y `agent.tick_duration_seconds`, y las reglas por defecto `agent.memory`, `agent.cpu` y `agent.slow_rounds` generan un hallazgo cuando una de ellas supera un umbral fijo. El resto de esta sección es el diseño.

El governor vigila el uso que hace el propio agente de cada presupuesto y la profundidad de las colas, y mueve al agente entre niveles. Cada movimiento es un registro y un campo de estado, así que la degradación es observable.

| Nivel | Cuándo | Qué cambia |
|---|---|---|
| Normal | Todos los presupuestos dentro del 80% | Cadencias configuradas |
| Conserve | CPU o memoria por encima del 80% del presupuesto durante tres ventanas, o una cola llena a más de la mitad | Las fuentes opcionales se ralentizan a dos o cuatro veces su cadencia. Las investigaciones nuevas esperan |
| Minimal | Por encima del presupuesto durante tres ventanas más | Las fuentes opcionales se detienen. Los modelos se detienen y los evaluadores estadísticos permanecen. Las herramientas se detienen. Los niveles de largo horizonte se descartan |
| Safe | Se alcanza un tope estricto | Solo se ejecutan los recolectores esenciales y un heartbeat. Si la memoria sigue por encima del tope, el agente termina de forma limpia, con el motivo en su archivo de estado, para que su supervisor lo reinicie |

Los niveles se recuperan de un paso en un paso, con histéresis. Cuando el propio host está bajo mucha presión, el governor descarta primero las fuentes que son pesadas para el host, y conserva las señales esenciales baratas y las orientadas a eventos, porque un host en apuros es el que más necesita datos.

## Cómo se mide un presupuesto {#how-a-budget-is-measured}

| Presupuesto | Medición | En la v0.1 |
|---|---|---|
| CPU por componente | Tiempo de CPU del hilo alrededor de cada recolección, evaluación y llamada a una herramienta, mantenido como un promedio exponencial | Conceptual. El agente reporta su proceso completo como `agent.cpu_percent` y la duración de la última ronda como `agent.tick_duration_seconds`. El archivo de estado guarda la duración de la última ejecución de cada recolector y de cada observador |
| Memoria | Capacidades declaradas de las estructuras acotadas, contrastadas con el tamaño residente de `/proc/self/statm` | El tamaño residente es `agent.memory_rss_bytes`. Nada lo compara con las capacidades declaradas. La regla por defecto `agent.memory` usa umbrales fijos de 150 y 250 MiB |
| Colas | Contadores de profundidad y de descarte, expuestos como series | Conceptual. No hay colas. Las muestras que rechaza el almacén y las entregas fallidas a los sinks se cuentan en `agent.samples_rejected_total` y `agent.sink_errors_total` |
| Inferencia | Latencia y conteo por modelo, expuestos como series | Conceptual. Un modelo publica `model.score`. El archivo de estado guarda las ejecuciones y la última duración de cada observador de modelo, y ninguna serie lo hace |

El diseño es que el agente reporte todo esto sobre sí mismo como series, de modo que los presupuestos se puedan comprobar en un host en ejecución sin herramientas adicionales.

Conceptual. El plan es que el CI mantenga una prueba de consumo con umbrales fijos, y que un benchmark nocturno en los hosts de referencia rechace un cambio que aumente un costo medido en más de un 10% sin una actualización de esta página. Ninguno de los dos existe. El CI no ejecuta ninguna prueba de consumo, y el workflow nocturno solo ejecuta la prueba de robustez de los recolectores. El consumo se mide a mano con `scripts/footprint.sh`, o `make footprint`, consulta [Observabilidad](observability.md#first-measurement), y la prueba ignorada `recorder_cost` mide el tiempo del grabador, consulta [Grabación y replay](recording.md#what-it-costs).

## Hosts de referencia {#reference-hosts}

Conceptual. Este es el plan, y el repositorio no contiene ningún resultado para estos hosts. Los benchmarks usan el mismo conjunto pequeño de hosts, para que las cifras se puedan comparar entre hitos.

| Nombre | Perfil |
|---|---|
| R2 | x86_64, 2 vCPU, 2 GiB |
| R4 | x86_64, 4 vCPU, 4 GiB |
| A4 | aarch64, 2 vCPU, 4 GiB |

En la máquina de desarrollo, R2 y R4 se aproximan con máquinas virtuales o con límites de cgroup, y los resultados indican cuál de los dos. Una cifra medida en una aproximación no se reporta como una cifra de un host real de ese tamaño.
