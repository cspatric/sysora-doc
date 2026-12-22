# Análisis de brechas {#gap-analysis}

Esta página compara el agente v0.1, tal como existe, con las dos direcciones que ha tomado el proyecto: una capa de percepción nativa de Linux que entiende entornos desconocidos y un runtime de agentes con un Coder, proveedores y herramientas. Termina en una lista priorizada que la [hoja de ruta](roadmap.md) convierte en hitos, con experimentos, criterios de aceptación y presupuestos.

- **Base:** el repositorio en el commit `83915d6`, leído el 2026-12-11, con sus 619 pruebas, sus 13 recolectores, sus 130 commits y los documentos existentes.
- **Mediciones:** tomadas en un único host de desarrollo, Linux 7.0.0-44 con 8 CPU lógicas. Muestran órdenes de magnitud y no garantías. La página de [presupuestos](budgets.md) explica cómo se medirán como es debido.
- **Nada de esto está implementado.** Este es el análisis que precede al trabajo, y el plan espera aprobación.

## Resumen {#summary}

**Lo que la v0.1 hace bien.** Es pequeña y honesta sobre su tamaño: unos 4,9 MiB de memoria residente, 0,02% de un núcleo con un intervalo de 10 segundos, 0,25% con un intervalo de un segundo y un binario de 3,0 MB. Sus capas están bien separadas, con la sensorización, el almacenamiento, la evaluación, los modelos y el agente en crates distintos que dependen hacia abajo. Tiene configuración estricta, aislamiento de panics alrededor de cada observador, histéresis, incidentes agrupados por dominio, un formato de paquete de modelos con comprobaciones de integridad y de memoria, detección de la nube sin conexión y `HostPaths` para observar un nodo desde un pod. La mayoría de sus fórmulas de métricas coinciden con la documentación del kernel y con mediciones pareadas ([Corrección de las métricas](#metric-correctness)).

**Dónde se queda corta frente al objetivo.**

1. **No sabe decir "no lo sé".** Una muestra es un número a secas. Ausente, no soportado, denegado, desactualizado e insuficiente no son estados, así que un consumidor no puede distinguir un host inactivo de un agente ciego, y la regla contra los datos fabricados no puede imponerse con tipos.
2. **Una lectura lenta lo detiene todo.** El bucle es de un solo hilo, sin plazo de lectura y con sinks síncronos. Un sistema de archivos de red colgado bloquea la recolección, la evaluación, la escritura del estado y el apagado.
3. **Ve poco del host.** Solo su propio proceso, como máximo 16 cgroups listados y ninguna atribución por proceso, por socket ni por unit. Todo se sondea, y nada reacciona a eventos.
4. **No tiene forma de decidir qué mirar.** Los evaluadores juzgan lo que los recolectores ya han reunido. No hay grafo de entidades, ni hipótesis, ni herramientas de investigación tipadas, ni vía de escalada.
5. **No se ha entrenado nada, y todavía no se puede evaluar nada.** No hay grabador, ni replay, ni Lab, ni inyección de fallos, ni una comparación que muestre que los detectores superan a un umbral. Es una brecha de investigación antes que una de ingeniería.
6. **Falta todo el plano de inteligencia y de ejecución.** No hay proveedores, harness, herramientas, permisos, sandbox, auditoría, Coder ni MCP. Es lo esperable en la v0.1, y es la pieza más grande del trabajo nuevo.
7. **Algunos recolectores tienen defectos verificados.** Dos de ellos importan en la práctica: un agente en contenedor puede informar de la CPU de todo el host como si fuera la suya, y una proporción de retransmisiones puede alcanzar el umbral crítico con un tráfico trivial.

```mermaid
flowchart LR
  subgraph PER["Percepción"]
    P1["13 recolectores<br/>existen"]
    P2["Procesos, árbol de cgroups,<br/>sockets, log del kernel<br/>ausentes"]
    P3["Eventos y planificación<br/>adaptativa<br/>ausentes"]
  end
  subgraph REP["Representación"]
    R1["Almacén de series<br/>existe, sin estados de calidad"]
    R2["Entidades y grafo<br/>ausentes"]
    R3["Especificación de features<br/>y modelos entrenados<br/>ausentes"]
  end
  subgraph COG["Cognición"]
    C1["Evaluadores e incidentes<br/>existen"]
    C2["Agentes del host, probes,<br/>expedientes de casos<br/>ausentes"]
  end
  subgraph INT["Plano de inteligencia"]
    I1["Proveedores, harness,<br/>herramientas, Coder, MCP<br/>ausentes"]
  end
  subgraph EXE["Plano de ejecución"]
    E1["Política, ejecutor,<br/>sandbox, auditoría<br/>ausentes"]
  end
  PER --> REP --> COG --> INT --> EXE
  classDef have fill:#e6f4ea,stroke:#2f7d32
  classDef gap fill:#fdecea,stroke:#c62828
  class P1,R1,C1 have
  class P2,P3,R2,R3,C2,I1,E1 gap
```

## Método {#method}

Cada hallazgo nombra el tipo de evidencia que lo respalda.

| Etiqueta | Significado |
|---|---|
| code | Leído en el repositorio, en el commit anterior |
| run | Medido en el host de desarrollo |
| doc | Indicado por la documentación del kernel o por una página de manual, nombrada donde se usa |
| audit | Encontrado por una auditoría independiente, línea por línea, de los recolectores frente al código fuente del kernel y a una medición pareada, y comprobado después leyendo el código y, cuando era barato, ejecutándolo |
| design | Se deduce de los requisitos y del [modelo de amenazas](threat-model.md), sin ninguna medición detrás |

Prioridades:

| Prioridad | Significado |
|---|---|
| P0 | Corrección, seguridad u honestidad de lo que ya existe, o un requisito previo sobre el que se apoya todo lo posterior. Se hace primero |
| P1 | Necesario para el objetivo central: inteligencia de diagnóstico por unidad de overhead |
| P2 | Necesario para la completitud, la escala o la operación |
| P3 | Opcional, o investigación que puede no dar fruto |

El trabajo de auditoría tiene un límite que se aplica a toda etiqueta `audit`: cubrió un kernel en un host. El hot-plug, los namespaces de cgroup y algunas rutas de error se comprobaron a partir del código fuente o se simularon, y las pruebas propuestas se razonaron, pero no se compilaron.

## Qué existe {#what-exists}

Esta tabla es el baseline de la auditoría, el estado del commit `83915d6`. No se actualiza a medida que avanza el trabajo: la [hoja de ruta](roadmap.md) y el [historial de cambios](../CHANGELOG.md) registran lo que cambió desde entonces. Una fila que ya está claramente desactualizada conserva su cifra del baseline y añade el estado actual después de `Now:`.

| Área | Estado |
|---|---|
| Recolectores | 13: CPU, memoria, carga, uptime, disco, sistema de archivos, red, TCP, vmstat, presión, cgroup, proceso, límites. Unos 76 nombres de métricas y de 123 a 130 series por snapshot. Now: 82 métricas en el catálogo, cuatro de ellas las métricas `agent.*` del recolector de procesos |
| Almacén | Buffer circular de 360 puntos por serie, como máximo 4.096 series, por orden de llegada, series desactualizadas eliminadas |
| Evaluadores | 47 reglas por defecto repartidas entre evaluadores de umbral, de previsión, de anomalía y de cambio, con histéresis, e incidentes agrupados por dominio |
| Modelos | Un formato de paquete con comprobaciones de integridad y un presupuesto de memoria, una propagación hacia adelante de red densa (solo `mlp`) y un observador de modelos. No existe ningún modelo entrenado. Now: `sysora-ml train` crea un paquete a partir de ejecuciones grabadas, y su primer paquete, `sysora-trained`, incluye tres modelos Nano con evidencia solo del Lab |
| Registros | Hallazgos y eventos de incidente como líneas JSON en stdout y en un archivo con rotación |
| Operación | Archivo de estado, probe `sysora health`, `doctor`, configuración TOML estricta, Dockerfile, unit de systemd reforzada y un DaemonSet. Now: también `sysora init`, un asistente interactivo que escribe el archivo de configuración con los ajustes que existen, un archivo de configuración en el directorio del usuario, `sysora agent start` y `sysora stop` para iniciar y detener un agente en segundo plano mediante el archivo de estado, `sysora incidents` para leer los incidentes que escribió un agente, `sysora diagnose` para una comprobación rápida del host y `sysora models install` para instalar un paquete de modelos verificado |
| Pruebas | 619, con hosts simulados y fixtures. Sin fuzzing, sin pruebas de propiedades, sin benchmarks en el CI. Now: 1323 con el mismo recuento, que son 1308 atributos `#[test]` y 15 ejemplos del README, frente a 605 y 14 en el baseline. En la última ejecución completa pasaron 1320 y se ignoraron 3. Entre ellas hay una prueba de archivos dañados de los recolectores, `crates/collectors/tests/robustness.rs`, que ejecuta cada recolector sobre archivos dañados al azar de un host simulado. El CI la ejecuta con 400 semillas, y `.github/workflows/nightly.yml` la ejecuta cada día con 150.000 semillas. La primera ejecución de ese workflow en GitHub, el 2026-12-16, terminó correctamente en 47,5 minutos. Es un daño aleatorio generado a partir de semillas y no fuzzing guiado por cobertura |

## Hallazgos {#findings}

### Modelo de datos y honestidad {#data-model-and-honesty}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| DM-1 | Una `Sample` es una métrica, etiquetas, un `f64` y un instante. No hay representación de ausente, no soportado, denegado, desactualizado o insuficiente, así que la ausencia y el cero se ven igual para cualquier consumidor | code (`telemetry/sample.rs`) | P0 | [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md), M0 |
| DM-2 | Los evaluadores no emiten nada cuando el historial es demasiado corto, y nada lo indica. Una regla de previsión espera 60 puntos, y el operador ve silencio | code (`observers/forecast.rs`) | P0 | M0 |
| DM-3 | La salud existe por recolector y no por fuente. Una lectura denegada y un kernel no soportado se ven igual, y una subfuente que desaparece deja al recolector marcado como sano | code, audit (`collectors/error.rs`, `set.rs`) | P0 | M0, registro de capacidades |
| DM-4 | Los registros no tienen versión de esquema, identificador de arranque ni número de secuencia, así que un consumidor no puede detectar un reinicio, un hueco ni un replay | code (`agent/sink.rs`, `observers/finding.rs`) | P0 | M0 |
| DM-5 | Un hallazgo lleva evidencia numérica en un mapa y nada más. No hay referencia a la ventana de la serie de la que salió, ni versión del modelo, ni predicción con su incertidumbre, ni vínculo con una investigación, ni línea de tiempo a lo largo de un incidente | code | P1 | M0 para el esquema, M9 para el contenido |
| DM-6 | El límite de series es global y por orden de llegada. Una fuente que crea muchas series, como los cgroups o los mounts, puede dejar sin espacio a las demás, y el agente no puede decir a qué propietario se rechazó | code (`event-engine/store.rs`) | P1 | Cuotas por propietario, M0 y M1 |
| DM-7 | El historial es de una hora con un intervalo de 10 segundos y de seis minutos con uno de un segundo. No hay un nivel más grueso, así que nada puede ver un patrón diario, y los baselines se pierden en cada reinicio | code | P1 | Niveles de varias resoluciones y baselines persistidos, M1 |

### Planificación y control de recursos {#scheduling-and-resource-control}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| SC-1 | Sin plazo por recolector. La ronda ejecuta cada recolector en secuencia en un solo hilo, así que un `statvfs` sobre un mount de red colgado, o una lectura de sysfs atascada, bloquea la recolección, la evaluación, la escritura del estado y el apagado, que solo se comprueba entre rondas. La lista de sistemas de archivos por defecto incluye `nfs` y `cifs`. Agentes comparables han sufrido exactamente esta caída | code, [trabajos relacionados](related-work.md#what-they-teach) | P0 | Watchdog de lectura que omite la fuente con backoff, M0 |
| SC-2 | Un único intervalo global. Todas las fuentes se ejecutan con la misma cadencia, cueste lo que cueste y por rápido que cambie su señal | code (`agent/schedule.rs`) | P1 | Planificaciones adaptativas por fuente, M1, experimento E3 |
| SC-3 | Los sinks son síncronos y no tienen cola ni política de descarte. Un pipe de stdout bloqueado frena la ronda | code (`agent/sink.rs`, `tick.rs`) | P0 | Cola acotada por sink con una política de descarte con recuento, M1 |
| SC-4 | El agente mide como series su propia memoria residente y su CPU, pero no actúa en consecuencia. No hay governor ni degradación controlada | code (`agent.rs`, `vitals`) | P1 | [Governor](budgets.md#the-governor), M1 |
| SC-5 | Los límites son silenciosos. Los discos, las interfaces, los cgroups y los mounts se truncan en 32, 32, 16 y 64, sin contador y sin línea de estado | audit | P1 | Informar de cada límite alcanzado, M1 |
| SC-6 | Sin recarga de la configuración. El agente lee su configuración al arrancar | code, hoja de ruta | P2 | Recarga que conserva la última configuración válida, M1 |
| SC-7 | La observabilidad interna es parcial. El agente informa de sus recursos y de la salud de los recolectores, y no de la profundidad de las colas, los eventos descartados, la latencia por etapa ni la latencia de inferencia, porque esas cosas aún no existen | code | P1 | M1, ampliado por cada hito |

### Cobertura de la percepción {#perception-coverage}

Los costos de abajo salen de la página de [presupuestos](budgets.md#cost-classes-of-a-source), medidos en el host de desarrollo.

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| PC-1 | Procesos: solo el propio agente. Sin lista de mayores consumidores, sin atribución de CPU, memoria, I/O ni descriptores a los procesos, sin tasas de crecimiento. Una lectura de `stat` cuesta unos 10 microsegundos por proceso, y una lectura de `smaps_rollup` unos 2,2 milisegundos, así que el recorrido debe organizarse por niveles de costo | code, run | P1 | M2, experimentos E1 y E2 |
| PC-2 | Cgroups: el cgroup del propio agente más como máximo 16 rutas listadas. Sin descubrimiento, sin `io.stat`, `memory.high`, `pids.events` ni `cgroup.events`, sin totales de PSI por cgroup | code | P1 | Recorrido de descubrimiento acotado, M2 |
| PC-3 | Presión: solo promedios. Sin contadores `total`, que permiten tasas exactas en cualquier intervalo, y sin disparadores de poll para ráfagas más cortas que el intervalo | code, doc ([PSI](https://docs.kernel.org/accounting/psi.html)) | P1 | M2 para los totales, M5 para los disparadores |
| PC-4 | Memoria: sin contabilidad de commit, slab ni slab no recuperable, dirty y writeback, tablas de páginas, hugepages, ni contadores de reclaim y de thrashing. La víctima del OOM nunca se nombra | code, [trabajos relacionados](related-work.md#what-sysora-lacks-against-them) | P1 | M3 y M4 |
| PC-5 | Red: solo las filas `Tcp:` de `snmp`. Sin `TcpExt` (desbordamientos y descartes de listen, timeouts, retransmisiones de SYN, descartes de la cola de recepción), errores de buffer UDP, descartes de softnet, estados de socket ni estadísticas de conntrack | code | P1 | M4 |
| PC-6 | Almacenamiento: existen capacidad, inodes, throughput, IOPS y latencia. Faltan: detección de solo lectura más allá de la opción `ro` (incluido `emergency_ro`), campos de discard y de flush, estado de RAID, salud de SMART y de NVMe | code, audit | P2 | M3, M4 |
| PC-7 | Sin log del kernel ni journal. Las víctimas del OOM, los errores de I/O de bloque y los errores del sistema de archivos solo se ven ahí. La recolección de journald es un punto abierto de la v0.1 | code, hoja de ruta | P1 | M4 para la fuente, M5 para los eventos |
| PC-8 | Sin estado de las units. Las units de systemd pueden derivarse de las rutas de cgroup sin el bus, y las units fallidas necesitan el bus | design | P2 | M4 |
| PC-9 | Ninguna fuente basada en eventos. Los disparadores de presión, `memory.events` y los cambios de mount pueden esperarse con los propios mecanismos de poll del kernel, y los eventos de procesos, rutas y dispositivos vienen de netlink | design | P1 | M5, experimento E4 |
| PC-10 | Sin probes bajo demanda. Las investigaciones costosas no tienen punto de entrada | design | P1 | M9 |
| PC-11 | La CPU es solo agregada. Sin vista por núcleo, y system, IRQ y soft IRQ están fusionados en una sola serie | code | P3 | M3 |
| PC-12 | Sin salud del hardware: temperaturas, throttling térmico, ECC | design | P3 | M4 |
| PC-13 | Sin eBPF. Lo que añade sobre procfs es de baja frecuencia: rastreo de retransmisiones con el peer, la víctima del OOM en el momento del evento, la rotación de exec y exit, histogramas de latencia de bloque. Proyectos comparables se han alejado de él por motivos de privilegios y de estabilidad | [trabajos relacionados](related-work.md#ebpf-and-kubernetes-native-tools) | P3 | Paquete opcional después de M9, condicionado al experimento E2 |

### Entidades y relaciones {#entities-and-relationships}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| EN-1 | No hay identidad de entidad. Una serie es una métrica con etiquetas de texto. Nada sobrevive a que se reutilice un identificador de proceso, a que se reconstruya un contenedor o a que se reinicie una unit | code | P1 | Tabla de entidades con identidad estable, M2 |
| EN-2 | Sin relaciones entre procesos, cgroups, units, contenedores, sockets, mounts y dispositivos | code | P1 | Grafo temporal, M6, experimento E8 |
| EN-3 | Sin descubrimiento de dependencias. Qué proceso habla con qué peer se puede saber con los diagnósticos de sockets y asignando inodes a propietarios, sin privilegios para los procesos del propio agente | design | P2 | M4 y M6 |
| EN-4 | Sin ciclo de vida: primera vez visto, última vez visto, reinicios | design | P1 | M6 |

### Interfaces de inteligencia {#intelligence-interfaces}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| IN-1 | No hay especificación de features. Un modelo lee una ventana simple de una serie con una media y una desviación. Sin tasas de cambio, resúmenes a varias escalas, features de calendario ni máscaras para datos ausentes | code (`models/input.rs`) | P1 | Especificación compartida con pruebas de paridad entre Python y Rust, M7 |
| IN-2 | Una arquitectura, `mlp`, y una salida sigmoide. Sin modelos de secuencia, sin varias salidas con nombre, sin metadatos de calibración, sin ONNX | code | P1 | Decidir el runtime por medición, M7 |
| IN-3 | Sin modelo entrenado, sin grabador, sin dataset, sin código de entrenamiento. `ml/` es un esqueleto. Now: existen un grabador, el replay, un pipeline de entrenamiento y un primer paquete entrenado con 80 ejecuciones del Lab, y no se publica ningún dataset | code | P0 para investigación | Grabador y replay, M8, experimento E0 |
| IN-4 | Un modelo da una puntuación y ninguna incertidumbre. No hay calibración ni forma de decir "no estoy seguro" | design | P2 | M7 |
| IN-5 | Sin modo sombra para un modelo nuevo, que publicaría su puntuación sin emitir hallazgos | design | P1 | M7 |
| IN-6 | Los baselines adaptativos están solo en memoria. Un reinicio los olvida, y no hay estacionalidad | code | P2 | Baselines compactos persistidos, M1 y M7 |
| IN-7 | Sin codificador de comportamiento autosupervisado y sin evidencia sobre la generalización a cargas de trabajo no vistas ni sobre la personalización | design | P1, investigación | M7 y M8, experimentos E6 y E7 |

### Cognición {#cognition}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| CG-1 | No hay agente. Es el estado previsto de la v0.1, en la que los observadores evalúan y nada elige la evidencia | code | P1 | M9, [ADR 0012](adr/0012-agents-separate-from-sensing.md) |
| CG-2 | Sin memoria compartida, hipótesis ni expediente del caso. El paquete de contexto existe solo en el papel | docs | P1 | M9 |
| CG-3 | Sin herramientas tipadas con un costo, un riesgo y unas capacidades declarados | code | P1 | M9 |
| CG-4 | Sin percepción activa: selección de la siguiente observación por la ganancia de información esperada por costo | design | P1 | M9, experimento E9 |
| CG-5 | Sin escalada. No hay a dónde escalar | code | P1 | M10, experimento E10 |

### Proveedores, harness y herramientas {#providers-harness-and-tools}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| AR-1 | Sin abstracción de proveedores, sin cliente HTTP ni TLS y sin runtime asíncrono. Es deliberado en el host y hay que construirlo en el plano de inteligencia | code | P1 | I0, [ADR 0013](adr/0013-host-and-intelligence-planes.md) y [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md) |
| AR-2 | Sin sesiones, estado de las tareas, bucle, construcción ni compresión del contexto, presupuestos ni cancelación | code | P1 | I1 |
| AR-3 | Sin gestión de credenciales y sin configuración de proveedores. El archivo TOML se edita a mano, `sysora config` solo lo comprueba y lo muestra, y no hay un flujo de `init`. Now: `sysora init` existe para los ajustes que lee el agente. No ofrece ningún ajuste de proveedor ni de credencial, porque nada lo lee, así que la brecha sigue abierta | code | P1 | I0 |
| AR-4 | Sin aprobaciones, sin flujo de escalada y sin registro de auditoría con evidencia de manipulación | code | P0 antes de que exista cualquier herramienta | I1, I2 |
| AR-5 | Sin cliente ni servidor MCP | code | P2 | I4, I7 |
| AR-6 | Sin verificación independiente de los resultados | design | P1 | I1, I6 |

### Ejecución y seguridad {#execution-and-safety}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| TL-1 | Sin trait de herramienta, registro, esquemas, concesiones ni motor de políticas. Los permisos no pueden aplicarse porque no existe nada sobre lo que aplicarlos | code | P0 antes de cualquier herramienta | I2, [ADR 0014](adr/0014-reasoning-separate-from-execution.md) |
| TL-2 | Sin sandbox, sin workspace aislado y sin ejecución con recursos limitados | code | P0 antes de ejecutar código de cualquier repositorio | I5 |
| TL-3 | Sin ejecutor y sin catálogo de acciones. El primer catálogo está vacío a propósito | design | P1 | I9 |
| TL-4 | Sin suite de pruebas de seguridad: sin corpus de inyección, sin pruebas de escape del sandbox, de elusión de las políticas ni de manipulación de la auditoría | design | P0 junto con TL-1 | Junto con I2, I5 e I9, experimento E11 |
| TL-5 | Lo que ya es bueno y debe conservarse: `unsafe` está prohibido en el workspace, el agente se ejecuta sin privilegios y la unit de systemd está reforzada | code | Conservar | [Módulos](modules.md#principles) |

### Inteligencia de código y el Coder {#code-intelligence-and-the-coder}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| CD-1 | Sin acceso a repositorios, búsqueda, consultas de sintaxis, descubrimiento de símbolos ni herramientas de parches. Git debe ejecutarse con los hooks y los comandos configurados desactivados | design | P1 | I4 |
| CD-2 | Sin vínculo entre la evidencia de runtime y el código: identificadores de ejecutable y de build, directorio de trabajo y etiquetas de imagen, análisis de stack traces, historial de despliegues | design | P1 | I6, experimento E13 |
| CD-3 | Sin descubrimiento ni ejecución de pruebas en aislamiento, sin comparación entre la base y la versión con el parche, sin detección de regresiones, sin revisión de diffs, sin herramientas de pull requests | design | P1 | I5 e I6, experimento E14 |
| CD-4 | Sin formato de trayectorias, sin pipeline de datasets, sin código de entrenamiento para el Reasoner y el Coder, y sin evaluación por ejecución | design | P1, investigación | I8, experimento E15 |

### Hub, transporte y almacenamiento {#hub-transport-and-storage}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| HB-1 | Sin Hub, sin transporte, sin TLS mutuo, sin spool ni store-and-forward, sin identidad por host. Los registros salen solo a stdout y a un archivo local | code | P1 | M10, ADR del protocolo de transmisión |
| HB-2 | Sin Console ni API | code | P2 | Después de M10 |
| HB-3 | La exportación a OpenTelemetry no existe, y cuando exista debe seguir siendo opcional | [ADR 0003](adr/0003-self-contained-observability-stack.md) | P3 | Un sink opcional, después de M10 |

### Pruebas y evaluación {#testing-and-evaluation}

| ID | Brecha | Evidencia | Prioridad | Plan |
|---|---|---|---|---|
| TE-1 | Sin fuzzing ni pruebas de propiedades para los parsers que leen bytes controlados por otros procesos: nombres de proceso raros, rutas de mounts con saltos de línea, valores enormes. La auditoría encontró que un archivo malformado aborta la lectura de los demás y que las lecturas no tienen un límite de tamaño | audit | P0 | Objetivos de fuzz por parser, M0 |
| TE-2 | Las fixtures son sintéticas. No hay golden files capturados en kernels reales, ni comprobación frente a herramientas de referencia como `iostat`, `free`, `vmstat` y `df` | audit | P1 | Golden fixtures y un script de verificación cruzada, M0 |
| TE-3 | Sin benchmarks y sin prueba de regresión del overhead en el CI. No se ha ejecutado el benchmark en un host de 4 GB con el agente y sin él | code, hoja de ruta | P0 | M1, experimento E1 |
| TE-4 | Sin Lab, sin inyección de fallos, sin ground truth, sin comparación con baselines. Nada muestra que las 47 reglas superen a un umbral simple. Now: dos scripts del Lab inyectan cuatro fallos y escriben las líneas de tiempo de los fallos, `sysora-ml evaluate` puntúa alertas frente a ellas con el baseline B1, el agente se puntuó frente a B1 en dos campañas, y las reglas se contrastaron con el primer paquete de modelos en máquinas virtuales. Todavía no hay un Lab aislado, ni B2, ni una campaña sobre el catálogo de fallos | code | P0 para investigación | M8, experimentos E0 y E2 |
| TE-5 | El DaemonSet no se ha ejecutado en un clúster real, y la imagen solo se ha ejecutado en Docker en un host | hoja de ruta | P2 | Cierre de la v0.1 |
| TE-6 | El workflow de release se ejecutó para `v0.1.0-alpha.1` y `v0.1.0-alpha.2`. La firma y la procedencia nunca se han ejecutado, los tres paquetes npm se publicaron a mano, y el job `npm` del workflow no se ha ejecutado | hoja de ruta | P2 | M10 |

### Corrección de las métricas {#metric-correctness}

Dos auditorías independientes leyeron cada recolector frente a la documentación del kernel, el código fuente del kernel y las páginas de manual, y ejecutaron una medición pareada de cinco y de diez segundos frente a `iostat`, `free`, `vmstat`, `mpstat`, `df` y el sondeo de los archivos del kernel. Esta sección expone lo que encontraron después de comprobar cada defecto contra el código de aquí.

**Resultado.** De los 39 nombres de métricas de memoria, vmstat, presión, carga, uptime, CPU, proceso y límites, 12 son correctos, 14 son correctos con una salvedad, uno es dudoso y uno es incorrecto, sin ningún defecto de gravedad alta. En sistema de archivos, disco, red, TCP y cgroup, cada fórmula coincide con su referencia y con los valores medidos, salvo una atribución errónea y una métrica dudosa. La concordancia medida fue estrecha: bytes y operaciones de disco con una diferencia máxima de 0,1% respecto de `iostat`, porcentajes de CPU con una diferencia máxima de 0,05% respecto de `mpstat`, tamaños de sistemas de archivos iguales a los de `df`, major faults con una diferencia máxima de 2,6% en 36 eventos y contadores TCP iguales a los de `snmp`.

Las fórmulas que se comprobaron y son correctas incluyen: la memoria usada como total menos disponible, como hace `free`; el swap; la carga; el uptime; los porcentajes de CPU como el cambio de cada columna sobre el cambio de la suma, que cancela la tasa de ticks e ignora correctamente las columnas guest, que el kernel ya cuenta dentro de user y nice; los cambios de contexto; el swap-in y el swap-out en páginas; el porcentaje usado del sistema de archivos tal como lo calcula `df` (usado sobre usado más disponible, de modo que quedan excluidos los bloques reservados); el porcentaje de inodes; el throughput de disco con sectores de 512 bytes; la latencia de disco a partir de los campos de tiempo de lectura y de escritura; la profundidad de la cola a partir del tiempo ponderado; los promedios de PSI; los contadores TCP de conexiones establecidas, retransmisiones, resets y errores; las proporciones de `memory.current`, `memory.events`, `cpu.stat` y `cpu.max` del cgroup.

| ID | Hallazgo | Por qué importa | Gravedad | Evidencia | Corrección |
|---|---|---|---|---|---|
| MC-1 | Las tasas dividen por la diferencia de timestamps del reloj de pared, y se toma un timestamp por ronda que comparten todos los recolectores. Un salto del reloj corrompe las tasas de esa ronda. Un salto hacia atrás hace que el almacén rechace todas las series por estar fuera de orden hasta que el reloj se ponga al día | Valores erróneos en silencio y un periodo ciego tras una corrección de NTP o la reanudación de una VM | Media | audit, code (`rate.rs`, `telemetry/time.rs`, `event-engine/series.rs`) | Llevar un instante monotónico tomado en cada lectura para el intervalo, y conservar el reloj de pared solo para el timestamp del registro. Probar con un salto de una hora |
| MC-2 | La etiqueta `cgroup="self"` se construye con la ruta que sigue a `0::` en `/proc/self/cgroup`. En un namespace de cgroup privado esa ruta es `/`, así que `self` se resuelve a la raíz del host e informa de la CPU de todo el host como si fuera la del agente. Las series de memoria y de pids no existen en la raíz, y el `full` de PSI es un cero del kernel. Los documentos prometen el cgroup del propio agente | Una atribución errónea justo en los despliegues en contenedores a los que apunta el proyecto | Alta para contenedores | audit, code (`cgroup.rs`), doc ([namespaces de cgroup](https://man7.org/linux/man-pages/man7/cgroup_namespaces.7.html)) | Cuando la ruta relativa esté vacía, etiquetarla como `root` u omitirla, decirlo en el estado y documentar `paths` |
| MC-3 | El recolector de sistemas de archivos aplica `max_mounts` antes de medir y omite sin dejar rastro un mount cuyo `statvfs` falla. Los mounts ilegibles agotan el límite, y los mounts overlay repiten su sistema de archivos superior | Los sistemas de archivos reales pueden quedarse sin su hueco por culpa de mounts que no se pueden leer | Media | audit, code (`filesystem.rs`) | Limitar el número de mounts medidos, contar las omisiones e informar de ellas |
| MC-4 | `net.tcp_retransmit_percent` divide los segmentos retransmitidos por todos los segmentos enviados, que incluyen los acuses de recibo puros, y no tiene un piso de volumen. Una retransmisión cada diez segmentos da 10%, el nivel crítico de la regla por defecto, así que un host casi inactivo puede generar un hallazgo crítico | Un falso positivo que pueden producir las reglas por defecto | Media | audit, code (`tcp.rs`, `observers/defaults.rs`), doc ([RFC 2012](https://www.rfc-editor.org/rfc/rfc2012.txt)) | Usar como denominador el contador de segmentos de datos enviados por primera vez de `TcpExt` y emitir solo por encima de un número mínimo de segmentos por intervalo |
| MC-5 | Los campos de tiempo de disco son de 32 bits en la salida del kernel y dan la vuelta tras unos 50 días de tiempo acumulado. Una vuelta hace que el dispositivo entero se salte un intervalo, porque cualquier disminución descarta todas sus métricas | Un hueco, no un valor erróneo | Baja a media | audit, doc (`diskstats_show` del kernel), code (`disk.rs`) | Usar diferencias modulares para los cuatro campos de tiempo, y tratar un reinicio solo cuando disminuyen los recuentos de operaciones |
| MC-6 | `pressure.full_*{resource="cpu"}` se emite como un cero constante. El kernel documenta el `full` de la CPU como indefinido para todo el sistema e imprime ceros solo por compatibilidad | Una medición fabricada, que es lo que el proyecto dice que nunca hace | Baja a media | run, doc ([PSI](https://docs.kernel.org/accounting/psi.html)), code (`pressure.rs`) | No emitirla. Forma parte del [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md) |
| MC-7 | Las reglas de agotamiento por defecto, como la del sistema de archivos, emiten un aviso con hasta 24 horas de antelación y un hallazgo crítico con 4 horas, a partir de una regresión sobre una ventana de 180 puntos, que son 30 minutos con el intervalo por defecto de 10 segundos. Exigen un R cuadrado de 0,9 sobre esa ventana | Un horizonte de 8 a 48 veces más largo que la evidencia. La salida es un número sin habilidad demostrada | Media | code (`observers/forecast.rs`, `defaults.rs`) | Añadir niveles de historial para el horizonte largo (DM-7), y medir la antelación y las falsas alarmas en el experimento E5 antes de conservar los horizontes |
| MC-8 | Una ronda de CPU se descarta cuando disminuye cualquier columna de `/proc/stat`. El kernel documenta que idle e iowait pueden retroceder. No se vio ningún caso en 794 lecturas | Una ronda perdida, y rara vez | Baja | audit, code (`cpu.rs`) | Saturar las diferencias de idle y de iowait por columna |
| MC-9 | El working set del cgroup usa cero cuando falta `inactive_file`, lo que lo convierte en `memory.current`. Ese valor alimenta las reglas de cercanía al límite | Una sobrestimación de hasta el tamaño de la caché de páginas | Baja | audit, code (`cgroup.rs`) | Omitir el working set y su porcentaje |
| MC-10 | `kernel.file_handles_percent` es aproximadamente cero cuando `file-max` es ilimitado, así que su regla nunca puede dispararse. `agent.open_files` cuenta su propio descriptor de directorio, así que sale uno de más. Cuando falta la tasa de ticks, el código recurre a uno, lo que hace que `agent.cpu_percent` salga 100 veces mayor | Tres valores erróneos pequeños | Baja | audit, code (`limits.rs`, `process.rs`) | Omitir cuando el máximo es ilimitado, restar uno, omitir cuando la tasa de ticks es cero |
| MC-11 | `CurrEstab` se imprime sin signo a partir de sumas por CPU, así que una suma negativa transitoria puede leerse como un número enorme | Un valor absurdo y poco frecuente | Baja | audit, doc (`tcp4_seq_show` del kernel), code (`tcp.rs`) | Rechazar los valores por encima del rango con signo |
| MC-12 | `MemAvailable` es obligatorio, así que los kernels que no lo tienen pierden también el total y el swap | Solo kernels antiguos | Baja | audit, code (`memory.rs`) | Hacerlo opcional con un estado de capacidad explícito |
| MC-13 | El alcance no se indica. En un contenedor, la carga, los recuentos de tareas, vmstat, PSI y meminfo son de todo el host salvo que estén virtualizados, el seguimiento de conexiones es por namespace de red, y `cpu.cores` y `load.per_core_1m` cuentan las CPU del host y no la cuota del cgroup | Un lector puede atribuir un número del host a una carga de trabajo | Informativa | audit | Decirlo en el catálogo de métricas y añadir variantes que tengan en cuenta la cuota donde importe |
| MC-14 | Higiene de la entrada: no se comprueba el rango de los valores de presión, un archivo malformado aborta la lectura de los demás en dos recolectores, las lecturas no tienen un límite de tamaño y un valor de `statvfs` con el bit más alto activado satura donde `df` lo trata como negativo | Robustez | Informativa | audit | Cubierto por los objetivos de fuzz de TE-1 |

**Resolución en la rama M0.** MC-1 está corregido: las tasas usan un intervalo monotónico, y el almacén acepta como interrupción un salto hacia atrás de más de un segundo. MC-2 está corregido de forma distinta a la propuesta: el marcador del propio kernel, la ausencia de `cgroup.events` en la raíz, separa la raíz del host, etiquetada como `root`, del árbol propio de un contenedor, que sigue siendo `self`. MC-3 y SC-1 están corregidos para el recolector de sistemas de archivos, con un plazo por mount, un límite de mounts medidos y omisiones contadas; las demás lecturas no tienen plazo. MC-4, MC-5, MC-6 y MC-8 a MC-12 están corregidos, cada uno con una prueba de regresión. MC-14 está corregido en cuanto al tamaño de lectura, los rangos de porcentajes, el aislamiento entre archivos y el signo de `statvfs`, y una prueba de archivos dañados generada con semillas encontró un defecto más, una carga media no finita. MC-13 está documentado en [Observabilidad](observability.md#what-the-values-mean). MC-7 sigue abierto hasta el experimento E5.

**Cómo se representan hoy los datos ausentes.** Una fuente ausente, denegada o no soportada no produce muestras y marca al recolector como no disponible o degradado. Una subfuente opcional se omite en silencio y el recolector sigue sano. Un contenido malformado hace fallar toda la ronda de ese recolector. Un historial insuficiente, el reinicio de un contador y un intervalo cero omiten la métrica, y ningún estado dice cuál de esas cosas ocurrió. Los valores que podrían confundirse con mediciones son MC-2, MC-6, MC-9, MC-10 y MC-11. El vocabulario honesto de estados del ADR 0011 lo sustituye todo.

## Lista priorizada {#prioritized-list}

**P0: hacer antes de construir encima.**

1. DM-1 a DM-4: estados de calidad de los datos, el registro de capacidades, el registro versionado.
2. SC-1 y SC-3: plazos de lectura y sinks acotados, para que una sola cosa lenta no pueda detener al agente.
3. MC-1, MC-2, MC-3, MC-4 y MC-6: los defectos que producen valores erróneos o fabricados en despliegues reales.
4. TE-1, TE-3 y TE-4: fuzzing de los parsers, un benchmark de overhead en el CI, y el grabador, el replay y los baselines, sin los cuales no se puede probar ninguna afirmación posterior.
5. AR-4, TL-1, TL-2 y TL-4: no existe ninguna herramienta, sandbox ni acción hasta que existan el motor de políticas, el registro de auditoría y la suite de pruebas de seguridad.

**P1: el núcleo del objetivo.** Atribución por proceso y por cgroup (PC-1, PC-2), totales de presión (PC-3), contadores de memoria y de red (PC-4, PC-5), el log del kernel (PC-7), eventos (PC-9), planificaciones adaptativas, el governor y los niveles (SC-2, SC-4, DM-6, DM-7), entidades y el grafo (EN-1, EN-2, EN-4), la especificación de features y los primeros modelos entrenados (IN-1 a IN-3, IN-5, IN-7), probes y agentes del host (CG-1 a CG-4, PC-10), el Hub y la escalada (HB-1, CG-5), la capa de proveedores, el harness y el Coder (AR-1 a AR-3, AR-6, CD-1 a CD-4).

**P2 y P3.** Salud del hardware, el bus de units, RAID, CPU por núcleo, MCP, la Console, un sink de OpenTelemetry y un paquete eBPF opcional. Esperan a que los experimentos E2 y E8 demuestren que compensan su costo.

## Qué se mantiene {#what-stays}

El plan conserva lo que funciona y solo lo cambia donde lo exige una brecha.

| Componente | Se mantiene tal cual | Se amplía | Se reemplaza |
|---|---|---|---|
| `telemetry` | Los tipos de métrica, etiqueta, clave de serie, tiempo, unidad y duración | Estados de calidad, registro versionado, identificadores de evidencia | |
| `event-engine` | Buffers circulares y ventanas | Niveles, cuotas, resultados de ventana que llevan su estado | El límite global por orden de llegada |
| `collectors` | Los 13 parsers, el seguimiento de tasas y el conjunto con salud y backoff | Plazos, un registro de capacidades, más fuentes, fuentes de eventos | El timestamp compartido por ronda y las correcciones de la sección Corrección de las métricas |
| `observers` | Evaluadores, histéresis, seguimiento de incidentes, el observador de modelos | Tratamiento de todos los estados de los datos, hallazgos más ricos | |
| `models` | El formato de paquete, las comprobaciones de integridad, el presupuesto de memoria y la red densa | Más arquitecturas, la especificación de features, varias salidas | |
| `agent` | Composición, archivo de estado, configuración | Governor, planificaciones por fuente, colas acotadas | La ronda síncrona única |
| `cli` | Todos los comandos existentes | `init`, que existe para los ajustes de hoy y crece con los proveedores, luego configuración de proveedores y del agente, probes, auditoría | |
| `cloud` | Todo | | |
| Documentación | Todo | Los términos de abajo | |

**Terminología.** Los documentos anteriores usan "microagente" para lo que en este plan son modelos, así que los documentos los llaman modelos Nano y reservan "agente" para los componentes con objetivos, memoria y acciones acotadas ([ADR 0010](adr/0010-principles-for-autonomous-operation.md)). El paquete de contexto de la [arquitectura](architecture.md#example-context-packet) es el expediente del caso del [diseño de autonomía](autonomy.md#escalation-to-the-reasoner). El Verifier de [Modelos](models.md), que clasifica el riesgo de una acción, pasa a ser una de las entradas del pipeline de Verifier del [runtime de agentes](agent-runtime.md#agents-and-roles).

## Riesgos del plan {#risks-of-the-plan}

| Riesgo | Cómo se manifestaría | Mitigación |
|---|---|---|
| Alcance | La capa de percepción crece más rápido que su evidencia | Cada grupo de señales debe pasar el experimento E2 en valor marginal, y los presupuestos se aplican desde M1 |
| Crecimiento paulatino del overhead | Pequeñas adiciones superan el límite de 100 MiB y 1% | El governor, clases de costo por fuente y un gate de overhead en el CI |
| Modelos que no superan a los baselines | Los modelos Nano añaden costo y ningún valor | Los criterios de aceptación se escriben primero y un modelo que no tiene éxito no se distribuye ([plan de investigación](research-plan.md#principles)) |
| Evaluación solo en el Lab | Resultados que no se trasladan | Una partición sellada, un entorno reservado y una amenaza a la validez declarada |
| Términos de los proveedores | Las trayectorias de un modelo comercial no se pueden usar para entrenar | Cada trayectoria se etiqueta con sus términos y el pipeline excluye las prohibidas |
| Escape del sandbox | El código de un repositorio no confiable llega al host | Backend según el riesgo, suites de pruebas de escape, sin red y sin credenciales por defecto |
| Prompt injection | La evidencia dirige a un modelo | Límites de capacidad y validación en código, como defiende el [modelo de amenazas](threat-model.md). No se confía en la detección |
| Carga de mantenimiento | Dos planos y un ejecutor son mucho para un equipo pequeño | Los crates aparecen solo cuando empieza su hito, y el primer catálogo de acciones está vacío |

## De las brechas al plan {#from-gaps-to-the-plan}

La [hoja de ruta](roadmap.md) agrupa estas brechas en dos vías. M0 a M10 construyen el plano del host y su evidencia de investigación, e I0 a I9 construyen los planos de inteligencia y de ejecución. [Módulos](modules.md) dice dónde vive el código nuevo y qué puede depender de qué, y el [plan de investigación](research-plan.md) reúne los experimentos que deciden qué se distribuye. Nada de ese plan se inicia hasta que se apruebe.
