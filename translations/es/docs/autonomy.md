# Arquitectura de autonomía {#autonomy-architecture}

> Propuesta. Nada de lo que hay en esta página está implementado, y toda capacidad descrita aquí está sujeta a los experimentos del [plan de investigación](research-plan.md). Una capacidad que no cumple sus criterios de aceptación se descarta o se mantiene desactivada por defecto, y no se distribuye. El agente de la v0.1 es la base de sensorización y evaluación sobre la que se apoya este diseño. El [análisis de brechas](gap-analysis.md) enumera lo que le falta a esa base y la [hoja de ruta](roadmap.md) ordena el trabajo.

## Por qué cambia la arquitectura {#why-the-architecture-changes}

El agente de la v0.1 percibe bien para su tamaño y luego se detiene en un umbral. Los recolectores alimentan un almacén acotado, los evaluadores generan hallazgos y los hallazgos se agrupan en incidentes. Todo lo que queda por encima de esa línea se diseñó en torno a un modelo de lenguaje central que hace el razonamiento. De ahí se desprenden dos límites.

1. El agente puede decir que un número cruzó una línea. No puede decidir qué más examinar, así que todo incidente llega al Reasoner con las evidencias que los recolectores fijos terminaron reuniendo.
2. El conocimiento sobre lo que se está ejecutando tiene que escribirlo una persona. Eso no funciona en un entorno que el agente nunca ha visto.

La dirección es un agente que percibe el host de forma genérica, construye su propia imagen de él, decide qué evidencias adicionales valen su costo y solo consulta al modelo central cuando no puede resolver un caso de forma local. La medida del éxito es qué tan bien entiende e investiga un entorno desconocido con lo poco que gasta, y no cuántas métricas recolecta.

## Invariantes {#invariants}

Estos diez principios son el [ADR 0010](adr/0010-principles-for-autonomous-operation.md). Cada uno debe tener un mecanismo que lo haga cumplir y una prueba que falle cuando se rompa. Los mecanismos de abajo son el diseño, y la mayoría todavía no existe.

| # | Principio | Cómo se hace cumplir |
|---|---|---|
| 1 | **Percepción genérica.** El núcleo lee solo interfaces del kernel. El conocimiento de aplicaciones por su nombre es un enriquecimiento opcional | Los crates del núcleo no pueden depender de ningún crate de enriquecimiento, lo cual verifica una prueba de dependencias. Un ítem de la checklist de revisión rechaza nombres de aplicaciones, puertos y convenciones de frameworks en el núcleo. El benchmark reservado oculta al agente los nombres de las cargas de trabajo |
| 2 | **Mundo abierto.** No observado no es ausente | Las aristas del grafo y los atributos de las entidades tienen un estado `unknown` explícito. Una investigación siempre mantiene una creencia distinta de cero en "indeterminado" |
| 3 | **Procedencia.** Todo hecho tiene una fuente, un instante y un método | Los hechos se crean con constructores que exigen un valor de procedencia. Los hallazgos citan identificadores de evidencias, y un verificador rechaza un registro cuya cita no se resuelve |
| 4 | **Calidad de datos explícita.** Ausente, sin soporte, denegado, desactualizado e insuficiente son estados, nunca valores por defecto | El registro de capacidades y los estados de serie del [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md). Una prueba por evaluador y por estado |
| 5 | **La sensorización no es agencia.** Los recolectores y los evaluadores no son agentes | El límite entre crates del [ADR 0012](adr/0012-agents-separate-from-sensing.md). Los agentes dependen del almacén, del grafo y de las herramientas, nunca de los recolectores |
| 6 | **Todo acotado.** Cada presupuesto se hace cumplir donde se gasta | Estructuras acotadas con capacidades declaradas, el governor de los [presupuestos](budgets.md#the-governor) y una prueba de consumo de recursos en el CI. Ni el governor ni la prueba del CI existen todavía |
| 7 | **Mínimo privilegio, solo lectura por defecto.** Solo herramientas tipadas | Una herramienta declara capacidades, costo y riesgo. El agente no ejecuta procesos, lo cual verifica una prueba que rastrea las llamadas al sistema |
| 8 | **Local primero, modelo de lenguaje al final.** Escalar con un expediente del caso | Un contador de escaladas y un presupuesto para las llamadas al Reasoner. El expediente del caso es una estructura tipada, no texto libre |
| 9 | **Ninguna salida inventada.** Ninguna métrica, predicción o probabilidad sin respaldo | La salida de un modelo solo es una probabilidad si su manifiesto trae evidencia de calibración. Las previsiones por debajo de su historial mínimo devuelven `Insufficient` |
| 10 | **Python solo offline.** OpenTelemetry opcional | Python vive en `ml/`, `lab/` y `benchmarks/`. El agente no tiene dependencia de Python ni de OpenTelemetry |

## Qué es un agente {#what-is-an-agent}

Los documentos de la v0.1 llaman microagentes a los detectores entrenados. En esta dirección no son agentes, y la palabra queda reservada.

| Término | Qué es | Ejemplos | ¿Agente? |
|---|---|---|---|
| Fuente | Lee una interfaz del sistema operativo y emite observaciones. Pasiva | Los recolectores de la v0.1, las fuentes de eventos | No |
| Evaluador | Convierte observaciones en hallazgos con lógica fija o un modelo fijo. Sin objetivo, sin acción | Observadores de umbral, previsión, anomalía y cambio, el observador de modelo | No |
| Modelo | Una función entrenada sobre una ventana de características | Los modelos Nano | No |
| Herramienta | Una acción tipada, acotada y de solo lectura | Leer el detalle de un cgroup | No |
| Agente | Tiene un objetivo, creencias, memoria compartida, una política de decisión, acciones acotadas y un presupuesto | Centinela, investigador, cartógrafo | Sí |
| Reasoner | El modelo de lenguaje central, al que se consulta al escalar | | No, no es local |

## Capas {#layers}

```mermaid
flowchart TB
  subgraph PERCEPTION["Percepción"]
    SRC["Fuentes por sondeo<br/>procfs, sysfs, cgroup v2"]
    EVT["Fuentes de eventos<br/>disparadores de PSI, inotify, netlink, kmsg"]
    CAP["Registro de capacidades"]
  end
  subgraph REPRESENTATION["Representación"]
    STORE["Almacén de series multirresolución"]
    GRAPH["Registro de entidades y<br/>grafo de conocimiento temporal"]
    FEAT["Extracción de características"]
  end
  subgraph COGNITION["Cognición"]
    EVAL["Evaluadores<br/>umbral, previsión, anomalía, cambio"]
    MODELS["Modelos compactos<br/>codificador, anomalía, predictor"]
    AGENTS["Agentes<br/>centinela, investigador, cartógrafo"]
  end
  subgraph AGENCY["Agencia"]
    TOOLS["Herramientas tipadas y probes"]
    CASE["Constructor del expediente del caso"]
  end
  SRC --> STORE
  EVT --> STORE
  SRC --> GRAPH
  EVT --> GRAPH
  CAP -.-> SRC
  CAP -.-> EVT
  STORE --> FEAT
  GRAPH --> FEAT
  FEAT --> MODELS
  STORE --> EVAL
  EVAL --> AGENTS
  MODELS --> AGENTS
  GRAPH --> AGENTS
  AGENTS --> TOOLS
  TOOLS -. más evidencia .-> SRC
  AGENTS --> CASE
  CASE --> REASONER["Reasoner (central, al escalar)"]
  GOV["Governor de recursos y presupuestos"] -.-> PERCEPTION
  GOV -.-> REPRESENTATION
  GOV -.-> COGNITION
  GOV -.-> AGENCY
```

Las flechas continuas transportan datos. Las flechas punteadas transportan control: el registro de capacidades dice lo que puede hacer una fuente, el governor limita lo que puede gastar cada capa, y una llamada a una herramienta le pide más evidencias a la percepción.

## Percepción {#perception}

### Fuentes y el registro de capacidades {#sources-and-the-capability-registry}

Una fuente es un recolector por sondeo o una fuente de eventos. Cada una declara, antes de ejecutarse:

- las métricas, los eventos y los tipos de entidad que puede producir;
- los privilegios y las funcionalidades del kernel que necesita;
- una clase de costo, de C0 a C3, definida en los [presupuestos](budgets.md#cost-classes-of-a-source);
- la menor y la mayor cadencia que acepta;
- sus modos de fallo, por ejemplo una lectura que puede quedarse colgada;
- su límite de cardinalidad.

El registro de capacidades guarda un estado para cada capacidad declarada.

| Estado | Significado | Ejemplo |
|---|---|---|
| Disponible | Funcionando | |
| Degradado | Funcionando con un límite conocido | `/proc` montado con `hidepid=2`, de modo que solo algunos procesos son visibles |
| Sin soporte | El host no puede proporcionarla | Un kernel sin pressure stall information. Una máquina virtual sin sensores de hardware |
| Denegado | El host podría proporcionarla y el agente no tiene permiso | El `/proc/<pid>/io` de un proceso de otro usuario. Un log del kernel restringido por `kernel.dmesg_restrict` |
| Desactivado | Apagada por la configuración o por el governor | |
| Atascado | Superó su plazo y está en cuarentena | Una consulta de capacidad en un mount de red que no responde |

Sin soporte y Denegado son estados normales y esperados en muchos hosts. Se informan una vez, con el motivo, y todo consumidor puede leerlos. Un modelo entrenado con una señal que el host no puede suministrar declara que la necesita, y el cargador se niega a ejecutarlo a ciegas.

### Fuentes candidatas {#candidate-sources}

Los privilegios y las interfaces de abajo provienen de la documentación del kernel cuando se da un enlace. Las entradas marcadas con **Verify** están escritas de memoria y hay que comprobarlas en un kernel de destino antes de que empiece el hito. Las clases de costo son provisionales hasta que el experimento E1 las mida.

| Fuente | Interfaz | Privilegio | Modo | Hito |
|---|---|---|---|---|
| Tabla de procesos | `/proc/<pid>/stat`, `statm`, `status`. La visibilidad depende de la opción de mount `hidepid` ([proc](https://docs.kernel.org/filesystems/proc.html)) | Ninguno | Sondeo, C1 por proceso | M2 |
| Detalle de proceso | El `/proc/<pid>/io` se rige por el acceso de lectura de ptrace ([proc_pid_io(5)](https://man7.org/linux/man-pages/man5/proc_pid_io.5.html)). Conteos de `fd`, `limits`, `smaps_rollup` | Los procesos propios, sin privilegio. Los demás exigen la capacidad de ptrace | Bajo demanda, C1 a C3 | M2, M9 |
| Árbol de cgroups | Archivos de cgroup v2: `cpu.stat`, `memory.current`, `memory.stat`, `memory.events`, `io.stat`, `pids.*`, `cgroup.events` ([cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)) | Normalmente ninguno. **Verify** en hosts reforzados | Sondeo, C2 por cgroup | M2 |
| Presión | `/proc/pressure/*` con los contadores `total`, y los `*.pressure` por cgroup ([PSI](https://docs.kernel.org/accounting/psi.html)) | Ninguno | Sondeo C0 y disparadores | M2, M5 |
| Dispositivos de bloque | `/proc/diskstats`, incluidos los campos de discard ([iostats](https://docs.kernel.org/admin-guide/iostats.html)), `/sys/block/*/queue` | Ninguno | Sondeo, C0 | M3 |
| Sistemas de archivos | `statvfs` con un plazo. El `/proc/self/mounts` admite poll ([proc_pid_mounts(5)](https://man7.org/linux/man-pages/man5/proc_pid_mounts.5.html)) | Ninguno | Sondeo, más eventos de mount | M0, M3 |
| Sockets | `NETLINK_SOCK_DIAG` ([sock_diag(7)](https://man7.org/linux/man-pages/man7/sock_diag.7.html)): estados, tamaños de cola, temporizadores, inodo del dueño | **Verify** qué ve un llamador sin privilegios | Sondeo, C1 a C2 | M4 |
| Contadores de red | `/proc/net/dev`, `snmp`, `netstat`, `softnet_stat` ([contadores de snmp](https://docs.kernel.org/networking/snmp_counter.html)), `/sys/class/net` | Ninguno | Sondeo, C0 | M4 |
| Cambios de enlace y de dirección | Grupos multicast de `NETLINK_ROUTE` ([netlink](https://man7.org/linux/man-pages/man7/netlink.7.html)) | **Verify** | Evento | M5 |
| Log del kernel | `/dev/kmsg` ([ABI](https://www.kernel.org/doc/Documentation/ABI/testing/dev-kmsg)). Restringido por `kernel.dmesg_restrict` ([sysctl](https://docs.kernel.org/admin-guide/sysctl/kernel.html)) en el caso de `dmesg`. **Verify** para `/dev/kmsg` | Puede necesitar una capacidad | Evento | M4 |
| Ciclo de vida de procesos | Conector de eventos de proceso ([conector](https://docs.kernel.org/driver-api/connector.html)) | **Verify**. Históricamente, una capacidad de administración de red | Evento, con un fallback por sondeo | M5 |
| Cambios de dispositivo | `NETLINK_KOBJECT_UEVENT` | **Verify** | Evento | M5 |
| Journal | El journal de systemd, como fuente opcional | Pertenecer a un grupo del journal, por lo general | Evento | M4, opcional |
| Units de systemd | Derivadas primero de las rutas de cgroup, así que no hace falta ningún bus. El estado y los conteos de reinicio necesitan el bus del sistema | Ninguno para la derivación. **Verify** para el bus | Sondeo | M4, bus opcional |
| Salud del hardware | `/sys/class/hwmon` ([hwmon](https://docs.kernel.org/hwmon/sysfs-interface.html)), `/sys/class/thermal`, EDAC ([edac](https://docs.kernel.org/driver-api/edac.html)), `/sys/class/power_supply` | Ninguno | Sondeo, lento. En su mayoría Sin soporte en máquinas virtuales | M4 |
| Trazado del kernel (paquete opcional) | Programas eBPF compilados una vez contra BTF ([BPF](https://docs.kernel.org/bpf/)): latencia de la cola de ejecución, histogramas de latencia de bloque, trazado de retransmisiones | Capacidades para BPF y para eventos de perf. **Verify** según la versión del kernel | Evento | Después de M9, detrás de una feature flag |

Tres notas sobre la tabla.

- **Procesos ocultos.** Un host montado con `hidepid=1` o `2` oculta los procesos de otros usuarios a un agente sin privilegios. Eso es Degradado, con el motivo, y no una tabla de procesos vacía.
- **eBPF.** El agente es un binario estático que se ejecuta sin privilegios. eBPF necesita privilegios y un kernel con BTF. Por eso se distribuye como un paquete opcional, detrás de una feature de Cargo y de una comprobación de capacidades en runtime. Viene desactivado por defecto y tiene su propio presupuesto de memoria.
- **El bus del sistema.** Un cliente de bus en Rust puro agrega dependencias y tamaño al binario. El costo se mide antes de aceptar la fuente, y la derivación a partir de las rutas de cgroup va primero porque no necesita nada.

### Recolección orientada a eventos {#event-driven-collection}

El sondeo con una cadencia fija desperdicia despertares cuando no pasa nada y reacciona tarde cuando pasa algo. El kernel ofrece notificaciones para los eventos que más importan.

- Disparadores de presión: escribe `some 150000 1000000` en un archivo de presión y usa poll sobre el descriptor. Las ventanas van de 500 ms a 10 s, y un llamador sin privilegios debe usar un múltiplo de 2 s. Las notificaciones se limitan a una por ventana, y cada disparador necesita su propio descriptor ([PSI](https://docs.kernel.org/accounting/psi.html)).
- Eventos de cgroup: `memory.events`, `pids.events` y `cgroup.events` generan un evento de archivo modificado cuando cambian, así que se pueden vigilar con poll o inotify ([cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)). `memory.events` es jerárquico, y `memory.events.local` es local al cgroup.
- Cambios de mounts: el `/proc/self/mounts` admite poll.
- Log del kernel, ciclo de vida de procesos y cambios de enlace y de dispositivo, mediante netlink y `/dev/kmsg`. Consulta la tabla de arriba.

Un evento hace dos cosas. Registra el evento, con su hora, como una observación y una entrada de la línea de tiempo. También le pide al planificador una ráfaga corta de muestreo a mayor cadencia alrededor del recurso afectado, para capturar la causa mientras todavía está ocurriendo. El sondeo sigue siendo el baseline y la reconciliación, porque una fuente de eventos puede perder eventos, y el valor obtenido por sondeo es el que lo corrige.

### Planificación adaptativa {#adaptive-scheduling}

Un intervalo global se reemplaza por uno por fuente, con cuatro políticas candidatas que los experimentos E3 y E4 comparan con cadencias fijas, con la misma CPU.

1. **Fija por clase.** Fuentes esenciales baratas a la cadencia base, las caras más despacio. Este es el baseline.
2. **Guiada por la sorpresa.** La cadencia se acorta, hasta su mínimo, cuando una serie se aleja de su baseline o sube la presión, y se relaja con backoff cuando está estable.
3. **Ráfagas disparadas por eventos.** Un evento aumenta la cadencia de las fuentes relacionadas durante un tiempo fijo.
4. **Atenta al presupuesto.** El governor ajusta cada cadencia para que el costo medido quepa en el presupuesto.

Cada fuente se ejecuta bajo un plazo, en un worker que el hilo de planificación nunca espera. Una fuente que excede el plazo se marca como Atascada y se pone en cuarentena, y la ronda sigue sin ella. El número de workers está acotado por el número de fuentes, porque un hilo atascado en el kernel no se puede matar.

## Representación {#representation}

### Almacén de series {#series-store}

El nivel en bruto sigue como está: un buffer circular acotado por serie, a 16 bytes por punto. Del análisis de brechas se desprenden dos cambios.

- **Niveles de largo horizonte para algunas series.** Prever que un disco se llena en un día exige más que la media hora de historial que usa la regla por defecto. Un conjunto pequeño de series, como el espacio libre por mount, la memoria disponible y el uso de inodos, conserva agregaciones de un minuto y de cinco minutos durante 24 horas y 14 días, con mínimo, máximo, media y conteo. Unas 64 series caben en 6 MiB.
- **Cuotas.** Cada métrica y cada fuente tiene un tope, para que un número creciente de cgroups o de interfaces no deje sin espacio a las series que se registraron primero.

### Entidades e identidad {#entities-and-identity}

Una entidad es algo que el host contiene y que persiste entre muestras. La identidad viene del kernel y no de un nombre, y se elige para que un identificador reciclado nunca se confunda con el objeto anterior.

| Tipo | Identidad | Por qué |
|---|---|---|
| Proceso | El id del proceso con su hora de inicio y el id de arranque | Los ids de proceso se reciclan |
| Cgroup | El cgroup id del directorio, con la ruta como atributo | Una ruta puede reutilizarla un cgroup nuevo. **Verify** que el id es estable tras la recreación |
| Socket | El inodo con el namespace de red | El par es único en un host |
| Listener | Namespace, protocolo, dirección y puerto | |
| Dispositivo de bloque | Números major y minor | |
| Mount | El id del mount con el número de dispositivo | |
| Interfaz de red | El índice de la interfaz con el namespace | |
| Endpoint remoto | Un hash con sal de la dirección, con puerto y protocolo | Las direcciones de otros hosts son datos personales por defecto. La sal se queda en el host |
| Archivo | Dispositivo e inodo, solo para archivos que mantiene una entidad bajo investigación | Nunca se enumeran en masa |

Los atributos son un conjunto abierto de pares de clave y valor, cada uno con procedencia. El agente guarda el nombre del proceso y la ruta del ejecutable. Por defecto no guarda líneas de comandos ni variables de entorno, porque pueden contener secretos.

### Grafo de conocimiento temporal {#temporal-knowledge-graph}

El grafo enlaza entidades. Cada nodo y cada arista tiene un intervalo de validez (visto por primera vez, visto por última vez), una fuente, una confianza y referencias a las evidencias en que se basa.

| Arista | Fuente | Cómo se sabe |
|---|---|---|
| Padre de | Observado | La tabla de procesos |
| Miembro de | Observado | Un proceso pertenece a un cgroup, según `/proc/<pid>/cgroup` |
| Escucha en | Observado | Un inodo de socket cotejado con los descriptores de un proceso y con la tabla de sockets |
| Se conecta a | Observado | Los dos endpoints de una conexión en el host se resuelven en entidades. Un endpoint remoto sigue siendo opaco |
| Monta | Observado | La tabla de mounts |
| Usa el dispositivo | Observado | Las líneas por dispositivo del `io.stat` de un cgroup |
| Comparte recurso | Observado | Hermanos en un cgroup que tiene un límite. Procesos que comparten un dispositivo |
| Covaría con | Inferido | Una relación estadística entre las series de dos entidades, con una significancia y un desfase |

Reglas que mantienen honesto al grafo:

- **Lo observado y lo inferido nunca se mezclan.** Una arista inferida lleva su confianza y la prueba que la produjo, y nunca se promueve a arista observada. Todo lo que renderiza el grafo muestra la diferencia.
- **Mundo abierto.** Una arista ausente significa desconocido. Un consumidor consulta `neighbors(entity, kinds, depth)` y recibe de vuelta lo que se vio, más qué fuentes no pudieron ver.
- **Acotado.** Como máximo 20.000 nodos y 100.000 aristas por defecto, con topes por tipo. Salen primero los vistos hace más tiempo, y las entidades a las que se refiere un incidente o una investigación abierta quedan protegidas. Los procesos de vida corta se pliegan en un nodo de resumen bajo su padre, para que una tormenta de forks no inunde el grafo.

### Extracción de características {#feature-extraction}

Los modelos necesitan los mismos números en el entrenamiento y en el host. Una especificación de características se declara en el manifiesto del modelo y se ejecuta dos veces, una en Python para el entrenamiento y otra en Rust para la inferencia.

| Parte | Contenido |
|---|---|
| Entradas | Selectores de series, por métrica y por filtros de etiquetas o relativos a una entidad, como la entidad con el mayor crecimiento de memoria |
| Ventana | Número de puntos, a una resolución dada |
| Transformaciones | Identidad, logaritmo, diferencia, tasa, razón entre dos series, estandarización robusta sobre una ventana |
| Huecos | Hueco máximo y una regla de relleno: ninguna, último valor o interpolación hasta un límite |
| Calidad | Cobertura mínima de la ventana |

El extractor devuelve la ventana con un valor de cobertura, o `Insufficient` cuando la cobertura queda por debajo del mínimo. Una prueba de paridad ejecuta las dos implementaciones sobre los mismos traces grabados y exige una salida igual con una tolerancia de 1e-5. La especificación está versionada y entra en el digest del paquete, de modo que un modelo no puede ejecutarse sobre características con las que no fue entrenado.

## Aprendizaje {#learning}

Todo el entrenamiento ocurre offline, en Python, y el agente nunca entrena pesos online. Lo que el agente adapta en un host es estadístico: baselines, constantes de normalización y umbrales, estimados de forma robusta a partir de los datos recientes de ese host, sin necesidad de etiquetas.

| Modelo | Propósito | Entrada | Salida | Baseline que debe superar |
|---|---|---|---|---|
| Codificador de comportamiento | Representar el comportamiento normal de una clase de entidades | Una ventana de características por entidad | Un embedding de 16 a 64 números, y un error de reconstrucción o de predicción | El z-score robusto y la detección de cambio de nivel de la v0.1 |
| Puntuador de anomalías | Convertir la salida del codificador en una puntuación por entidad | Embedding y error | Una puntuación, con un umbral por host a partir de datos recientes | El mismo |
| Predictor temporal | Prever agotamientos y trayectorias | Una ventana larga | Cuantiles del tiempo hasta un límite | El ajuste lineal de la v0.1 |
| Inferencia de relaciones | Proponer aristas de covariación | Ventanas de dos entidades | Una arista con una confianza | Correlación cruzada con desfase y control de pruebas múltiples |
| Selector de acciones | Elegir la siguiente herramienta | El estado de creencia | Una herramienta y sus argumentos | La ganancia esperada de información por costo |

Los tres primeros se entrenan con objetivos autosupervisados, de modo que no hacen falta incidentes etiquetados para aprender qué aspecto tiene lo normal: reconstrucción enmascarada, predicción de la ventana siguiente y contraste entre ventanas de la misma entidad y de entidades distintas. Los modelos de relaciones y de acciones son líneas de investigación, y lo que se distribuye son los baselines, a menos que los modelos ganen.

Runtimes. El paso hacia adelante nativo de red densa de la v0.1 se mantiene para los perceptrones multicapa pequeños. Otras arquitecturas necesitan un runtime ONNX para Rust, y la elección entre los candidatos se hace midiendo el tamaño del binario, la memoria residente, la cobertura de operadores y la latencia, y se registra en un ADR propio. El [paquete de modelos](observers.md#the-model-pack) incorpora un esquema con la especificación de características, varias salidas con nombre y metadatos de calibración.

Salidas y honestidad. Una salida tiene un tipo: una puntuación, un cuantil, un embedding o una distribución de clases. Solo es una probabilidad si el manifiesto declara un método de calibración y el error medido con datos reservados. De lo contrario es una puntuación y se etiqueta como tal en todas partes. Un modelo nuevo se ejecuta primero en modo sombra, en el que publica su puntuación y no genera ningún hallazgo, de modo que su comportamiento se pueda comparar con el de los evaluadores antes de que pueda despertar a alguien.

## Agentes {#agents}

### Anatomía {#anatomy}

| Parte | Contenido |
|---|---|
| Objetivo | Lo que el agente intenta lograr, en términos que puede medir |
| Creencias | Una distribución de probabilidad sobre las hipótesis, con incertidumbre |
| Memoria | El blackboard compartido, más estado privado |
| Observaciones | Hechos a los que se suscribe: hallazgos, sorpresas, cambios en el grafo, resultados de herramientas |
| Política | Una función que convierte las creencias y el presupuesto en una decisión |
| Acciones | Herramientas tipadas y solicitudes al governor |
| Presupuesto | CPU, tiempo de reloj, llamadas a herramientas y bytes, con un plazo |
| Ciclo de vida | Lo inicia un disparador y termina con una conclusión, al agotarse el presupuesto o por un timeout |

El blackboard guarda hechos tipados, cada uno con procedencia y un tiempo de vida: observaciones, creencias, hipótesis, evidencias y resultados de herramientas. Está acotado, y los hechos antiguos expiran. Una decisión es una de estas: actuar con una herramienta, concluir, esperar o escalar.

### Roles {#roles}

Los roles son genéricos y no dicen nada sobre las aplicaciones.

- **Centinela.** Uno por dominio de recurso. Mantiene lo que es normal para cada clase de entidad, usando el codificador y estadísticas robustas, y publica una sorpresa con su incertidumbre. Puede pedir un muestreo extra barato de su propio conjunto de vigilancia, y nada más.
- **Investigador.** Se inicia ante un incidente o una sorpresa fuerte. Su objetivo es reducir la incertidumbre sobre la causa. Formula hipótesis, elige herramientas por valor y costo, actualiza sus creencias y termina con una conclusión.
- **Cartógrafo.** Mantiene el grafo preciso para las entidades que importan. Reconcilia los eventos con el estado obtenido por sondeo y propone un probe para una entidad que es importante y se conoce poco.

### Hipótesis {#hypotheses}

Una hipótesis es un mecanismo, expresado en términos de recursos del kernel y de eventos de ciclo de vida. Nunca nombra una aplicación. El conjunto es un conocimiento previo sobre cómo fallan los hosts Linux, y se evalúa y se amplía en el experimento E9, solo con entradas de este nivel.

| Mecanismo | Patrón genérico | Herramientas discriminantes |
|---|---|---|
| Saturación de recurso | Presión creciente en un recurso, utilización cercana a la capacidad, una cola de ejecución en crecimiento | Mayores consumidores del recurso, detalle de sus cgroups |
| Crecimiento de recurso | Un aumento sostenido en la memoria, los descriptores, los hilos o el uso de disco de una entidad | Historial de la entidad, resumen de descriptores, detalle de memoria |
| Contención | El uso de una entidad sube mientras sube el throttling, la presión o la latencia de otra, con un recurso compartido | Detalle de ambas, I/O por dispositivo, límites compartidos |
| Límite alcanzado | Uso en el límite de un cgroup o de un recurso, con el contador correspondiente en movimiento | Detalle del cgroup, límites |
| Degradación de dependencias | Errores, resets, retransmisiones o latencia en aumento en las aristas hacia un peer, o un cambio en el estado del peer | Subconjunto de sockets de la entidad, detalle del peer |
| Fallo de hardware o del kernel | Eventos del log del kernel, errores de dispositivo, oscilaciones de enlace, lecturas de sensores | Ventana del log del kernel, detalle del dispositivo |
| Cambio de entorno | Eventos de ciclo de vida, como entidades nuevas o reiniciadas antes de un cambio de comportamiento | Línea de tiempo del grafo |
| Indeterminado | Siempre presente, nunca cero | |

La tabla es Illustrative. Muestra el nivel de abstracción, y el conjunto real es un resultado.

### Percepción activa {#active-perception}

El investigador elige su siguiente herramienta según lo que se espera que la herramienta enseñe, dividido por lo que cuesta.

```mermaid
flowchart LR
  F["Hallazgo o sorpresa"] --> H["Formular hipótesis<br/>a partir del grafo y de las evidencias"]
  H --> B["Estado de creencia<br/>y su entropía"]
  B --> S["Puntuar cada herramienta:<br/>ganancia de información por costo,<br/>condicionada por el riesgo"]
  S --> T["Ejecutar la mejor herramienta<br/>dentro del presupuesto"]
  T --> U["Actualizar las creencias,<br/>registrar las evidencias"]
  U --> D{"¿Entropía lo bastante baja?"}
  D -- sí --> R["Concluir, con<br/>incertidumbre y evidencias"]
  D -- no, queda presupuesto --> S
  D -- no, presupuesto agotado --> E["Escalar con un expediente del caso"]
```

Para creencias `b` sobre las hipótesis y una herramienta `a` con resultados posibles `o`:

```
gain(a)  = H(b) - sum over o of P(o | a) * H(b | o, a)
score(a) = gain(a) / (cost(a) + lambda * risk(a))
```

El agente ejecuta la herramienta con mayor puntuación por encima de una ganancia mínima, y se detiene cuando la entropía es lo bastante baja, cuando se agota el presupuesto o cuando ninguna herramienta vale su costo. `H` es la entropía. Los resultados se discretizan en pocos niveles, así que, con a lo sumo ocho hipótesis, doce herramientas y cuatro niveles de resultado, el cálculo es insignificante frente al costo de las herramientas.

Lo que necesita la fórmula es `P(o | h, a)`, es decir, qué tan probable es cada resultado de una herramienta bajo cada hipótesis. Son supuestos de modelado y no hechos. La primera versión los deriva de la semántica del kernel y los calibra con ejecuciones de inyección de fallos en el Lab. Están versionados, se evalúan en el experimento E9, y una creencia se informa como no calibrada hasta que se haya medido su fiabilidad. Esta es la parte más difícil del diseño. Si las tablas no se pueden hacer exactas sin conocimiento por aplicación, entonces esta parte no cumple sus criterios de aceptación y se elimina de la configuración por defecto.

### Herramientas {#tools}

Una herramienta tiene entradas y salidas tipadas, capacidades declaradas, un modelo de costo, una clase de riesgo y un timeout. Los argumentos son identificadores de entidades que se validan contra el grafo, nunca rutas, ids de proceso ni líneas de comandos que aporte un llamador. Una herramienta se ejecuta dentro del agente y no inicia un proceso.

| Clase de riesgo | Significado | Por defecto |
|---|---|---|
| Pasiva | Efecto insignificante sobre el host. Leer un archivo pequeño | Permitida |
| Perturbadora | Puede costarle algo al host: toma un lock del kernel, lee muchos archivos o se ejecuta durante mucho tiempo | Permitida dentro del presupuesto, y la primera que descarta el governor |
| Privilegiada | Necesita una capacidad que el agente podría no tener | Permitida solo si se concede, e indisponible en caso contrario |
| Intrusiva | Se engancha al kernel o altera el estado | Desactivada por defecto. Necesita su propio ADR |

Primer conjunto Illustrative. Todas son de solo lectura.

| Herramienta | Lee | Clase |
|---|---|---|
| Mayores consumidores | La tabla de procesos y el árbol de cgroups que ya están en memoria | Pasiva |
| Detalle de proceso | `status`, `stat`, `limits`, `cgroup` de un proceso | Pasiva |
| Resumen de descriptores | Un conteo de descriptores por tipo, de un proceso, con un tope | Perturbadora |
| Desglose de memoria | `smaps_rollup` de un proceso | Perturbadora |
| Detalle de cgroup | `cpu.stat`, `memory.stat`, `memory.events`, `io.stat`, `pids.*` | Pasiva |
| Subconjunto de sockets | La tabla de sockets filtrada por entidad | Perturbadora |
| Ventana del log del kernel | Un rango de tiempo del log del kernel | Pasiva, o Denegada |
| Detalle de dispositivo | Estadísticas y ajustes de cola de un dispositivo de bloque | Pasiva |
| Muestreo en ráfaga | Una muestra corta, de mayor frecuencia, de un conjunto elegido de series | Perturbadora |

El desglose de memoria es de la clase Perturbadora por una razón medida: en la máquina de desarrollo costó unos 2,2 ms por proceso, doscientas veces una lectura de `stat`, y es el tipo de lectura que los presupuestos limitan a unos pocos procesos.

### Resultados {#outcomes}

Una investigación termina en uno de tres resultados: una conclusión con sus evidencias y la incertidumbre que queda, una escalada con un expediente del caso, o "indeterminado". Indeterminado es un resultado válido y contado, y es mejor que una suposición hecha con seguridad. Una conclusión nunca afirma más de lo que sus evidencias respaldan.

## Escalada al Reasoner {#escalation-to-the-reasoner}

Se invoca al Reasoner cuando una investigación termina sin una conclusión segura, cuando las creencias entran en conflicto o cuando una persona lo pide. Recibe un expediente del caso, que es una estructura tipada. El expediente del caso es el paquete de contexto de la [arquitectura](architecture.md#example-context-packet), ampliado con creencias, procedencia de las evidencias y la lista de lo que el host no pudo proporcionar.

- el incidente y su línea de tiempo correlacionada;
- las principales hipótesis, con sus creencias y las evidencias a favor y en contra de cada una;
- las entidades involucradas y su vecindad en el grafo, con tamaño acotado;
- lo que se desconoce y lo que el host no pudo proporcionar, según el registro de capacidades;
- las herramientas que se ejecutaron, sus resultados en resumen y su costo;
- el presupuesto gastado.

El Reasoner puede proponer llamadas adicionales a herramientas. La política local decide si se ejecutan. Su respuesta debe citar identificadores de evidencias, y un verificador rechaza una respuesta que cita un hecho que no está en el expediente del caso. El Reasoner nunca ejecuta nada. El expediente del caso reemplaza un volcado en bruto de métricas, que es lo que prueba el experimento E10.

## Seguridad {#safety}

- **Solo lectura.** El agente lee interfaces del kernel y escribe únicamente sus propios archivos. Una prueba rastrea las llamadas al sistema y falla ante cualquier ejecución de procesos o cualquier escritura fuera de los directorios del agente.
- **Cumplimiento forzoso.** Landlock y seccomp son candidatos para hacer cumplir la propiedad de solo lectura en el kernel y no solo en el código. Un ADR aparte lo decide, antes de que exista cualquier herramienta por encima de la clase Pasiva. Landlock necesita un kernel que lo admita, así que se aplica cuando está disponible y su ausencia se informa como un estado de capacidad ([Landlock](https://docs.kernel.org/userspace-api/landlock.html)).
- **Sin ejecución libre.** No hay shell, ni línea de comandos, ni ruta aportada por un llamador en ninguna herramienta.
- **Privacidad.** Ninguna línea de comandos, variable de entorno ni dirección remota en texto claro por defecto. La sal del hash de la dirección nunca sale del host.
- **La remediación es aparte.** Queda detrás de su propio motor de políticas y de su propio ADR. Los niveles de autonomía de [Seguridad](security.md) siguen vigentes, y este plan se detiene en la observación y la investigación.

## Contratos de datos {#data-contracts}

Los registros reciben una versión de esquema y el contexto suficiente para que un consumidor detecte huecos. El esbozo es Illustrative.

```json
{
  "schema": 2,
  "record": "finding",
  "agent": { "id": "a1", "boot_id": "b7", "version": "0.2.0" },
  "seq": 1204,
  "at": 1797011046688,
  "observer": { "kind": "model", "id": "memory-nano", "version": "0.1.0", "digest": "sha256:0f3a" },
  "rule": "memory.exhaustion_forecast",
  "domain": "memory",
  "severity": "warning",
  "phase": "opened",
  "subject": { "metric": "mem.available_bytes", "entity": "host" },
  "summary": "Available memory will run out",
  "evidence": [
    { "id": "e1", "kind": "series_window", "series": "mem.available_bytes",
      "from": 1797009246688, "to": 1797011046688, "points": 180,
      "min": 412000000, "max": 903000000, "last": 421000000,
      "source": "procfs:/proc/meminfo", "quality": "observed" }
  ],
  "prediction": {
    "kind": "time_to_limit", "status": "estimated",
    "point_seconds": 5400, "low_seconds": 3600, "high_seconds": 9000,
    "level": 0.8, "method": "least_squares", "calibrated": false
  },
  "data_quality": [
    { "input": "pressure.some_avg10{resource=memory}", "state": "unsupported",
      "reason": "pressure stall information is off" }
  ],
  "investigation": null
}
```

Un registro de incidente incorpora una línea de tiempo correlacionada de hallazgos, eventos de entidades, resultados de herramientas y actualizaciones de creencias, las entidades involucradas, referencias a investigaciones y la calidad de las entradas. Un incidente deja de ser uno por dominio. Se agrupa por entidad y por tiempo, y el dominio sigue siendo una etiqueta. Un registro de investigación guarda el disparador, las hipótesis con sus creencias a lo largo del tiempo, cada paso con la herramienta, sus argumentos, su costo y su evidencia, la conclusión y el presupuesto gastado.

El agente también informa sobre sí mismo, como series: CPU y memoria por componente, latencia de recolección por fuente, profundidad de cola, registros descartados por motivo, latencia de inferencia por modelo y el nivel del governor.

## Qué se conserva de la v0.1 {#what-stays-from-v01}

El diseño reutiliza las partes que funcionan y no las reescribe.

- El trait `Collector` y los trece recolectores. Incorporan una declaración de capacidades y de costo.
- `SeriesStore` y sus buffers circulares, con cuotas y los niveles agregados.
- El trait `Observer`, el pipeline con su aislamiento de fallos, la histéresis y los evaluadores de umbral, previsión, anomalía y cambio.
- El rastreador de incidentes, ampliado y no reemplazado.
- El formato del paquete de modelos, el cargador y sus comprobaciones de integridad, y el presupuesto de memoria del [ADR 0004](adr/0004-host-model-memory-budget.md).
- La configuración en TOML, el archivo de estado, el probe de salud, el empaquetado y el CI.

## Preguntas abiertas {#open-questions}

- **Modelos de resultados sin conocimiento de aplicaciones.** ¿Puede `P(o | h, a)` alcanzar una exactitud útil solo con la semántica del kernel y la calibración del Lab? El experimento E9 lo responde.
- **Aprendizaje de grafos a este tamaño.** ¿Puede un modelo aprendido de relaciones caber en los presupuestos de CPU y de memoria y superar a la correlación con desfase? Es una línea de investigación, y primero se distribuye el baseline.
- **Comportamiento zero-shot.** ¿Un codificador entrenado con algunas cargas de trabajo separa lo normal de lo anormal en cargas que nunca vio? El experimento E6 lo responde, y un resultado negativo también es un resultado.
- **El bus del sistema y eBPF.** Su costo en tamaño, memoria y privilegios frente a su valor. Ambos se miden antes de aceptarlos.
- **Privacidad del grafo.** Qué se guarda sobre los endpoints remotos y qué sale del host cuando exista un Hub.
- **Alcance de la flota.** Este diseño es por host. Un grafo entre hosts pertenece al Hub y queda fuera del alcance aquí.
