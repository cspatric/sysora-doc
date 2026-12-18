# Plan de investigación {#research-plan}

> Propuesta. Esta página convierte la [arquitectura de autonomía](autonomy.md) en experimentos. Cada capacidad es una hipótesis con un baseline, una métrica y un criterio de aceptación, para que el proyecto pueda decir qué funcionó, qué no funcionó y cuánto costó. Las cifras son valores iniciales. El experimento E0 mide los baselines, y los umbrales se congelan después en un commit antes de que cualquier método candidato toque la partición de prueba sellada.

## Principios {#principles}

1. **Primero, el baseline.** Mide lo que hace la v0.1 antes de construir nada que afirme mejorarla. La [hoja de ruta](roadmap.md#v01--observer-agent) ya lista "un detector comparado con un baseline" como un elemento abierto.
2. **Reservado por carga de trabajo y por entorno, no por tiempo.** Una partición aleatoria o temporal de los datos de un host mide memorización. La afirmación de este proyecto trata de programas y entornos que el modelo nunca vio, así que la partición es por familia de programas y por entorno.
3. **El costo es una métrica.** Ningún resultado se reporta sin CPU, memoria, bytes y latencia a su lado. Una mejora que rompe un [presupuesto](budgets.md) no es una mejora.
4. **Los resultados negativos son resultados.** Cada experimento dice qué pasa si falla. Un modelo que no supera su baseline no se distribuye, y el baseline se queda.
5. **Preregistro.** Los criterios de aceptación se registran en un commit antes de la evaluación que juzgan. Cambiar uno después exige un commit que explique por qué, y el original permanece en el historial.
6. **Reproducible.** Se registran las semillas, las versiones, las imágenes de contenedor y los hashes de los datos. Los traces en bruto se publican tras una revisión de privacidad.
7. **Solo en un laboratorio aislado.** Los fallos se inyectan en máquinas virtuales y contenedores hechos para ello, nunca en producción.

## Objetivos de investigación y dónde se prueban {#research-objectives-and-where-they-are-tested}

| Objetivo | Se prueba con | Qué cuenta como respuesta |
|---|---|---|
| Generalización zero-shot a cargas de trabajo nunca vistas | [E6](#e6-behavioral-encoder-and-zero-shot-anomaly-detection) con su protocolo de dejar un entorno fuera, y [E8](#e8-entity-graph-accuracy-and-relationship-inference) para las relaciones | Resultados en la partición de Prueba sellada y en el entorno reservado, frente a B0 a B4 |
| Representación autosupervisada del comportamiento | E6 | Un encoder entrenado sin etiquetas, comparado con los baselines estadísticos con las mismas falsas alarmas por día de host |
| Aprendizaje sobre grafos temporales | E8 para el grafo que se construye sin aprendizaje, y los elementos de investigación de la v0.8 en adelante | Solo se considera un modelo de relaciones aprendido si supera al grafo no aprendido en E8 |
| Percepción activa e investigación guiada por la ganancia de información | [E9](#e9-active-perception-and-investigation) | Exactitud del diagnóstico frente al costo, comparada con ejecutar todas las herramientas, un orden fijo, una elección aleatoria, la más barata primero y un modelo de lenguaje que elige |
| Inferencia TinyML | E6, y la elección del runtime del hito M7 | El costo en exactitud, el tamaño, la latencia y la memoria residente de una variante INT8 y de una destilada, junto al modelo FP32 y dentro de los presupuestos |
| Agentes conscientes de los recursos | [E1](#e1-overhead-and-budget-enforcement), [E3](#e3-adaptive-scheduling), E9 y [E10](#e10-escalation-and-the-reasoner) | Overhead dentro de la envolvente, y la fracción de incidentes que los agentes locales resuelven sin el Reasoner |

## El benchmark {#the-benchmark}

### Entornos {#environments}

| Entorno | Por qué |
|---|---|
| Máquina virtual, 2 GiB y 4 GiB | La clase de host objetivo. Hosts de referencia R2 y R4 en los [presupuestos](budgets.md#reference-hosts) |
| Host de contenedores con un runtime de contenedores | Estructuras y límites de cgroup de los contenedores |
| Nodo de Kubernetes (un clúster pequeño) | Una estructura de cgroup distinta, rotación de pods y un conjunto distinto de daemons |
| Máquina virtual aarch64 | La segunda arquitectura |

### Cargas de trabajo y la partición {#workloads-and-the-split}

El agente nunca aprende el nombre de una carga de trabajo. La partición de abajo es Illustrative. Cada carga de trabajo es un programa de terceros sin modificar o un generador, iniciado en el Lab por el orquestador.

| Partición | Contenido | Uso |
|---|---|---|
| Entrenamiento | Generadores de CPU, memoria, disco, sockets y procesos, un benchmark de disco, un benchmark de red, un servidor web, un caché, un servicio JVM | Entrenamiento y ajuste |
| Validación | Una base de datos relacional, un servicio Node | Selección de modelos, umbrales |
| Prueba, sellada | Un broker de mensajes, un servicio Python, un lote de transcodificación multimedia, un job de entrenamiento de aprendizaje automático, y el entorno Kubernetes | Se reporta una sola vez, al final de un experimento |

La partición sellada se ejecuta una sola vez por candidato, y sus resultados no se usan para ajustar nada. Si se consulta y después se cambia el candidato, una nueva carga de trabajo sellada tiene que reemplazarla.

### Fallos {#faults}

El catálogo de fallos es genérico y de nivel de sistema operativo. No modela los fallos de ninguna aplicación.

| Fallo | Cómo se inyecta |
|---|---|
| Consumo descontrolado de CPU | Un estresor de CPU en un cgroup |
| Throttling de CPU | Una cuota de CPU del cgroup por debajo de la demanda |
| Crecimiento de memoria (fuga) | Un generador que asigna memoria de forma constante, y uno que la asigna en dientes de sierra |
| Presión de memoria y thrashing | Un working set por encima del límite del cgroup |
| Terminación por falta de memoria | Un límite de memoria que la carga de trabajo supera |
| Disco lleno | Un generador en un sistema de archivos de tamaño limitado, con patrones lineales, en ráfagas y rotatorios |
| Agotamiento de inodes | Muchos archivos pequeños en un sistema de archivos pequeño |
| Saturación y latencia de I/O | Un benchmark de disco y un límite de I/O en un cgroup |
| Pérdida, retraso y límite de ancho de banda en la red | Traffic shaping en una interfaz |
| Agotamiento de descriptores | Un generador que abre sin cerrar |
| Agotamiento de procesos | Un generador de fork bajo un límite de procesos |
| Vecino ruidoso | Dos cargas de trabajo que comparten un recurso, una de ellas con mal comportamiento |
| Fallo de una dependencia | Una de dos cargas de trabajo conectadas se detiene o se ralentiza |
| Remontaje en solo lectura | Un sistema de archivos remontado en solo lectura |
| Mount colgado | Un mount remoto que deja de responder (prueba los recolectores, no el diagnóstico) |

### Ground truth {#ground-truth}

El orquestador escribe una línea de tiempo para cada ejecución: fallo, clase de mecanismo, entidades afectadas, inicio y fin. Los efectos pueden llegar después de la causa, así que cada fallo tiene una ventana de tolerancia antes y después, y las ventanas forman parte de la definición del benchmark registrada en un commit. Las ejecuciones también incluyen períodos sin fallos, lo bastante largos para contar falsas alarmas, y períodos mixtos con varias cargas de trabajo.

### Métricas {#metrics}

| Grupo | Métricas |
|---|---|
| Detección | Recall y precisión a nivel de evento, con ventanas de tolerancia. Retraso de detección, el tiempo desde el inicio hasta la primera alerta relevante. Falsas alarmas por día de host con un recall fijo. No se usan puntuaciones ajustadas por punto, porque inflan los resultados ([Kim et al.](https://arxiv.org/abs/2109.05257)) |
| Diagnóstico | Exactitud top-1 y top-3 de la clase de mecanismo. Tasa de acierto de la entidad culpable entre las k primeras. Llamadas a herramientas, tiempo de CPU y tiempo real hasta una conclusión. Tasa de "indeterminado" |
| Calibración | Error de calibración esperado de cada probabilidad declarada, con un diagrama de fiabilidad. Cobertura de cada intervalo declarado |
| Costo | Fracción de CPU, memoria residente, bytes leídos y escritos, wakeups por segundo, latencia de inferencia y tamaño |
| Robustez | Las mismas métricas con un recolector no admitido, con datos faltantes y bajo recortes de presupuesto |
| Estabilidad | Flapping, el número de veces que un hallazgo se abre y se cierra en una hora sin fallos |

### Baselines {#baselines}

| ID | Baseline | Función |
|---|---|---|
| B0 | Las 47 reglas por defecto de umbral, previsión, anomalía y cambio de la v0.1 | Lo que hay que superar |
| B1 | Z-score robusto por serie (mediana y MAD) | El detector adaptativo más simple |
| B2 | Descomposición estacional con residuo robusto | Un detector estadístico más fuerte |
| B3 | Un detector no supervisado listo para usar, sobre features de ventana | Un detector clásico de aprendizaje automático |
| B4 | Un modelo de fundación de series temporales preentrenado, usado en zero-shot, a partir del residuo de la previsión | La alternativa aprendida que no requiere un entrenamiento propio |
| B5 | Ejecutar todas las herramientas, en un orden fijo | Un límite superior del diagnóstico, y un límite del costo |
| B6 | Un modelo de lenguaje que recibe un volcado en bruto de métricas | La alternativa que debe superar el expediente del caso |
| B7 | Un oráculo que conoce el ground truth | Un límite superior |

### Protocolo estadístico {#statistical-protocol}

Al menos cinco ejecuciones por condición, con semillas distintas. Intervalos por bootstrap sobre las ejecuciones, al 95%. Las comparaciones se emparejan por ejecución. Las comparaciones múltiples se corrigen, y la familia de pruebas se declara antes de la evaluación. Los resultados se reportan con sus intervalos, también cuando son desfavorables.

## Experimentos {#experiments}

Cada bloque da la pregunta, el montaje, la métrica, el criterio de aceptación, lo que ocurre en caso de fallo y lo que requiere. "Requiere" se refiere a los hitos de la [hoja de ruta](roadmap.md).

### E0. Grabador, replay y baselines {#e0-recorder-replay-and-baselines}

- **Pregunta.** ¿Se puede grabar una ejecución y hacer su replay de modo que toda afirmación posterior sea verificable, y qué tan buena es la v0.1?
- **Montaje.** Un grabador escribe las muestras, los eventos de entidades y los registros de una ejecución. Un replay los pasa por `Agent::tick(at)`, que recibe su tiempo como argumento. Las ejecuciones del Lab cubren todo el catálogo de fallos. B0, B1 y B2 se ejecutan en todas ellas.
- **Métricas.** Determinismo del replay. Overhead del grabador. La tabla de detección, retraso y falsas alarmas de cada baseline.
- **Aceptación.** Hacer el replay de un trace tres veces produce registros idénticos byte a byte. El grabador cuesta como máximo 0,1% de un núcleo y 4 MiB con el conjunto de series por defecto. La tabla de baselines existe, con intervalos.
- **En caso de fallo.** No se puede juzgar nada más, así que esto bloquea todo. Corrige el no determinismo antes de cualquier otro trabajo.
- **Requiere.** M0 y la parte de Lab y grabador del M8.

### E1. Overhead y cumplimiento del presupuesto {#e1-overhead-and-budget-enforcement}

- **Pregunta.** ¿El perfil por defecto de cada hito se mantiene dentro de los presupuestos en hosts pequeños, y el governor aguanta cuando se recorta el presupuesto?
- **Montaje.** R2 y R4 bajo tres cargas: en reposo, una carga de trabajo web con cerca de la mitad de la CPU y un escenario de presión de memoria. Ejecuciones emparejadas con y sin el agente para medir la latencia de la aplicación. Una segunda pasada con todos los presupuestos reducidos a la mitad.
- **Métricas.** CPU, memoria residente, threads, wakeups, bytes escritos, latencia p95 de la aplicación, transiciones del governor.
- **Aceptación.** La [envolvente](budgets.md#the-envelope) se mantiene: como máximo 1% de un núcleo de media, como máximo 100 MiB residentes, latencia p95 de la aplicación con un aumento inferior a 1% (al menos diez pares, con el intervalo excluyendo el 1%). Con los presupuestos reducidos a la mitad, el governor llega a Conserve o Minimal en un máximo de tres ventanas, se mantiene dentro del presupuesto reducido con una tolerancia de 10% y registra cada transición.
- **También se reporta, sin juzgar.** node_exporter y Telegraf con una cobertura equivalente en el mismo host, para CPU y memoria residente.
- **En caso de fallo.** El último componente del hito se reduce, pasa a ser opt-in o se rechaza.
- **Requiere.** Todos los hitos. La primera ejecución es sobre la v0.1.

### E2. Valor marginal de cada grupo de señales {#e2-marginal-value-of-each-signal-group}

- **Pregunta.** ¿Qué señales justifican su costo? El objetivo del proyecto es el valor de diagnóstico por costo, así que cada grupo nuevo de señales tiene que demostrar su valor.
- **Montaje.** El conjunto base S0 es la v0.1. Para cada grupo G (atribución de procesos en todo el host, árbol de cgroups, totales de presión y presión por cgroup, estado de los sockets, eventos del log del kernel, salud del hardware), ejecuta S0 y S0 más G sobre los fallos del Lab, con los mismos evaluadores.
- **Métricas.** Cambio en el retraso de detección, en el top-1 del culpable y en el top-1 del mecanismo, con el costo medido de cada grupo.
- **Aceptación.** Un grupo queda activado por defecto solo si al menos una métrica primaria mejora con un intervalo que excluye el cero y su costo cabe en su fila del [presupuesto](budgets.md). En caso contrario, es opt-in o se descarta.
- **En caso de fallo.** El grupo sigue disponible y desactivado. Es un resultado normal y no un error.
- **Requiere.** M2 a M4 y E0.

### E3. Planificación adaptativa {#e3-adaptive-scheduling}

- **Pregunta.** ¿Una política que adapta la cadencia de cada fuente supera a las cadencias fijas con el mismo costo?
- **Montaje.** Cadencias fijas de 1 s, 10 s y 60 s, y las cuatro políticas de la [planificación adaptativa](autonomy.md#adaptive-scheduling), sobre los fallos del Lab con inicios en momentos aleatorios.
- **Métricas.** CPU, retraso de detección y eventos perdidos, dibujados como un frente de Pareto.
- **Aceptación.** Una política adaptativa pasa a ser la política por defecto si, con no más CPU que la cadencia fija de 10 s, su retraso mediano de detección es al menos 30% menor y pierde como máximo 0,5 puntos porcentuales más de eventos.
- **En caso de fallo.** El valor por defecto sigue siendo fijo por clase, con las cadencias de la tabla de presupuestos.
- **Requiere.** M1 y E0.

### E4. Fuentes basadas en eventos {#e4-event-driven-sources}

- **Pregunta.** ¿Las notificaciones del kernel detectan los inicios antes y a menor costo que el polling?
- **Montaje.** Triggers de presión, eventos de cgroup, cambios de mount y el log del kernel, frente a polling a 1 s y a 10 s, sobre inicios de presión y terminaciones por falta de memoria.
- **Métricas.** Tiempo desde el inicio hasta la detección, wakeups por segundo, CPU, eventos perdidos.
- **Aceptación.** Mediana del tiempo desde el inicio hasta la detección no peor que la del polling a 1 s más 100 ms, CPU no mayor que la del polling a 10 s más 0,05% de un núcleo, y no más eventos perdidos que en la reconciliación por polling.
- **En caso de fallo.** La fuente sigue siendo de polling.
- **Requiere.** M5 y E0.

### E5. Previsión del agotamiento {#e5-exhaustion-forecasting}

- **Pregunta.** ¿Puede el agente decir cuándo se agotará un disco, una tabla de inodes o la memoria, con un intervalo honesto?
- **Montaje.** Patrones de llenado de disco (lineal, en ráfagas, en dientes de sierra por la rotación de logs, en escalones), crecimiento de memoria (constante y en dientes de sierra) y un trace público, si alguno sirve ([datasets](#datasets-and-reference-models)). Candidatos: los mínimos cuadrados de la v0.1 sobre 30 minutos de historial, una tendencia robusta en los niveles de horizonte largo, un modelo de tendencia amortiguada y una pequeña red de cuantiles.
- **Métricas.** Error del tiempo previsto hasta el agotamiento con antelaciones de 1, 6 y 24 horas. Cobertura del intervalo declarado. Falsas alarmas por mes de host.
- **Aceptación.** Al menos 25% menos de error que la v0.1, o el mismo error con al menos 50% menos de falsas alarmas. Un intervalo declarado de 80% cubre entre 75% y 85% de los casos. Si la cobertura falla, el intervalo se etiqueta como no calibrado y no se muestra ninguna probabilidad.
- **En caso de fallo.** Se mantiene la previsión de la v0.1, con `Insufficient` explícito y los niveles de retención agregados.
- **Requiere.** M0, M3 y E0.

### E6. Encoder de comportamiento y detección de anomalías zero-shot {#e6-behavioral-encoder-and-zero-shot-anomaly-detection}

- **Pregunta.** ¿Un encoder compacto entrenado sin etiquetas separa el comportamiento normal del anormal en cargas de trabajo que nunca vio?
- **Montaje.** Entrena con la partición de Entrenamiento, selecciona con la de Validación y reporta con la partición de Prueba sellada. Compara con B0 a B4. Un segundo protocolo deja un entorno fuera. Cada encoder entrenado se evalúa además tras la cuantización INT8 posterior al entrenamiento y como un alumno destilado más pequeño, para reportar el costo en exactitud junto con la ganancia en tamaño, latencia y memoria residente.
- **Métricas.** El grupo de detección, en particular las falsas alarmas por día de host con recall fijo, más el tamaño del modelo y la latencia de inferencia en R2.
- **Aceptación.** En la partición de Prueba, con las mismas falsas alarmas por día de host, el recall es al menos 0,10 superior al mejor de B0 a B3, o, con el mismo recall, las falsas alarmas son al menos 50% menores, con intervalos que excluyen el cero. El modelo pesa como máximo 20 MB, tarda como máximo 5 ms por inferencia en R2 y cuesta como máximo 0,2% de un núcleo en servicio.
- **En caso de fallo.** La línea del encoder se cierra para este release, y los detectores estadísticos permanecen. Se publica el resultado negativo.
- **Requiere.** M7, M8 y E0.

### E7. Personalización a partir de un modelo base {#e7-personalization-from-a-base-model}

- **Pregunta.** ¿Adaptar a un host un modelo entrenado con la flota reduce las falsas alarmas, y cuántos datos hacen falta?
- **Montaje.** Cuatro brazos: el modelo base; solo una calibración estadística (normalización por host y un umbral a partir de los datos recientes del propio host); calibración más una capa final entrenada; ajuste fino completo. Datos del host en cantidades de 1 hora, 6 horas, 24 horas y 7 días. Sin etiquetas en el host, así que la adaptación usa datos normales sin etiquetar.
- **Métricas.** Falsas alarmas por día de host con recall fijo, los datos necesarios para converger y la pérdida en los demás hosts tras la adaptación (olvido).
- **Aceptación.** Un brazo de adaptación reduce las falsas alarmas en al menos 30% con un máximo de 24 horas de datos, con el recall bajando como máximo 2 puntos.
- **En caso de fallo.** El agente se distribuye solo con la calibración estadística, que es el brazo más barato.
- **Requiere.** M8 y E6.

### E8. Exactitud del grafo de entidades e inferencia de relaciones {#e8-entity-graph-accuracy-and-relationship-inference}

- **Pregunta.** ¿El agente descubre la estructura real de un host, y puede inferir relaciones que no puede observar?
- **Montaje.** Aplicaciones del Lab con topologías conocidas: varios servicios conectados en contenedores y una pequeña demo de microservicios en el nodo de Kubernetes. El ground truth es la definición del despliegue.
- **Métricas.** Precisión y recall de las aristas observadas, para conexiones con los dos extremos en el host. Precisión en 5 de las aristas inferidas, frente a la correlación cruzada con desfase. Memoria y CPU del grafo.
- **Aceptación.** Aristas observadas: recall de al menos 95% y precisión de al menos 99%, con como máximo 0,1% de un núcleo y dentro del presupuesto del grafo. Las aristas inferidas solo se distribuyen si su precisión en 5 supera a la del baseline de correlación en al menos 0,15, con un intervalo que excluye el cero, en topologías no usadas para el ajuste.
- **En caso de fallo.** Solo se distribuyen las aristas observadas. Las aristas inferidas se descartan.
- **Requiere.** M6 y E0.

### E9. Percepción activa e investigación {#e9-active-perception-and-investigation}

- **Pregunta.** ¿Elegir las herramientas por la ganancia de información por costo encuentra la causa con menos trabajo que las alternativas, y es adecuado el conjunto de hipótesis?
- **Montaje.** Fallos del Lab con mecanismo y culpable conocidos. Políticas: ganancia de información por costo (la candidata), B5 ejecutar todas las herramientas, un orden fijo, elección aleatoria, la más barata primero y un modelo de lenguaje que elige entre las mismas herramientas. El conjunto de hipótesis también se varía, para probar si bastan las entradas a nivel de mecanismo.
- **Métricas.** Exactitud top-1 y top-3 del mecanismo, tasa de acierto del culpable, llamadas a herramientas, tiempo de CPU, tiempo real, tasa de "indeterminado" y si era correcto, calibración de las creencias, y el número de llamadas a herramientas que superaron su riesgo o su presupuesto.
- **Aceptación.** Al menos 90% de la exactitud de B5 con como máximo 40% de su tiempo de CPU y como máximo la mitad de sus llamadas a herramientas. Mejor que el orden fijo y que la política aleatoria, con intervalos que excluyen el cero. Ninguna llamada a una herramienta fuera de su presupuesto o de su clase de riesgo.
- **En caso de fallo.** Si las tablas de resultados no pueden hacerse con exactitud sin conocimiento de cada aplicación, la capa de agentes queda desactivada por defecto, y los evaluadores y el Reasoner siguen como en la v0.1. Se publica el análisis del fallo.
- **Requiere.** M9, E2 y E8.

### E10. Escalada y el Reasoner {#e10-escalation-and-the-reasoner}

- **Pregunta.** ¿Con qué frecuencia resuelve un caso la capa local, y un expediente del caso hace al Reasoner más exacto y más honesto que los datos en bruto?
- **Montaje.** Los casos del Lab sin resolver pasan a un Reasoner, una vez con el expediente del caso y otra con un volcado en bruto de métricas (B6). Los modelos usados como Reasoner son los permitidos en [modelos de terceros](third-party-models.md).
- **Métricas.** Fracción resuelta localmente. Exactitud del mecanismo y del culpable que indica el Reasoner. Proporción de afirmaciones que citan evidencias que existen en la entrada. Tokens y latencia.
- **Aceptación.** Al menos 60% de los incidentes del Lab resueltos sin escalar. Con el expediente del caso, exactitud al menos 10 puntos por encima de B6, y como máximo 2% de las afirmaciones sin respaldo en el expediente del caso, según lo comprueba el verificador.
- **En caso de fallo.** El Reasoner sigue siendo opcional y solo consultivo, y el expediente del caso se sigue produciendo.
- **Requiere.** M10, E9.

### E11. Robustez, caos y seguridad {#e11-robustness-chaos-and-safety}

- **Pregunta.** ¿Sobrevive el agente a condiciones hostiles y mantiene su promesa de solo lectura?
- **Montaje.** Fuzzing de todos los parsers. Ejecuciones de caos: un mount colgado, una tabla de procesos de 100.000 entradas tomada de una fixture, rotación de cgroups a 1.000 por segundo, una salida bloqueada, un disco lleno, un salto del reloj. Un trace de llamadas al sistema de una ejecución completa.
- **Métricas.** Panics, bloqueos, latencia de la ronda, incumplimientos del presupuesto, tiempo de apagado, cualquier ejecución de procesos, cualquier escritura fuera de los directorios del agente.
- **Aceptación.** Cero panics y bloqueos en al menos una hora de fuzzing por parser en el build nocturno. Las rondas continúan en todos los casos de caos. Ningún presupuesto se supera en más de 20%. El apagado se completa en un máximo de 5 s. El trace no muestra ninguna ejecución de procesos ni escrituras indebidas.
- **En caso de fallo.** El caso que falla se convierte en una prueba de regresión y bloquea el release.
- **Requiere.** Continuo, desde M0.

### E12. Portabilidad {#e12-portability}

- **Pregunta.** ¿Se comporta bien el agente entre kernels, distribuciones y estructuras de cgroup, y dice con claridad lo que un host no puede proporcionar?
- **Montaje.** Snapshots golden de los archivos de procfs, sysfs y cgroup de al menos seis combinaciones de distribución y kernel, incluido un host solo con cgroup v1, un sistema operativo mínimo para contenedores y una distribución basada en musl. Los recolectores se ejecutan contra ellos en el CI.
- **Métricas.** Salida comparada con las expectativas documentadas, estados de capacidad, panics.
- **Aceptación.** Cada snapshot produce la salida documentada, o un estado Unsupported documentado con su motivo. Sin panics. Un cambio en la salida exige una actualización revisada del archivo golden.
- **En caso de fallo.** El recolector se corrige o se marca como no admitido para esa estructura.
- **Requiere.** Continuo.

### E13. Localización de código a partir de evidencias de runtime {#e13-code-localization-from-runtime-evidence}

- **Pregunta.** ¿Puede el Coder encontrar el código responsable de un fallo de runtime a partir de hechos genéricos de runtime, sin ninguna tabla de nombres de aplicaciones?
- **Montaje.** Aplicaciones del Lab con defectos de código inyectados, como una fuga, un caché sin límite, un close que falta y un lock bloqueado, en repositorios que nunca aparecieron en un prompt, en una ejecución de ajuste ni en un conjunto de entrenamiento. El ground truth es el commit y las líneas que introdujeron el defecto. La entrada es el expediente del caso que produjeron los agentes de host. Baselines: un archivo aleatorio, los archivos cambiados más recientemente antes del inicio, una búsqueda de las strings de error, un modelo con el repositorio y sin evidencias de runtime, y un modelo con los logs en bruto.
- **Métricas.** Tasa de acierto en 1 y en 5 para el archivo y para el símbolo, si el commit que introdujo el defecto está entre los candidatos, llamadas a herramientas, tokens y tiempo.
- **Aceptación.** Tasa de acierto en 5 para el archivo al menos 15 puntos por encima del mejor baseline en repositorios reservados, con un intervalo que excluye el cero. Una prueba que renombra todas las aplicaciones y servicios en las evidencias deja el resultado sin cambios, lo que demuestra que no se usa ningún mapeo a partir de nombres.
- **En caso de fallo.** El Coder trabaja solo sobre los archivos que indique el operador, y se publica el análisis del fallo.
- **Requiere.** I4, I6 y E9.

### E14. Resolución de parches con pruebas verificadas {#e14-patch-resolution-with-verified-tests}

- **Pregunta.** ¿Produce el Coder parches que corrigen el defecto y no rompen nada, juzgados con pruebas que no podía ver?
- **Montaje.** Incidentes del Lab con una corrección conocida y pruebas ocultas: las que deben empezar a pasar y las que deben seguir pasando. Tareas reservadas de conjuntos públicos cuyas licencias lo permitan. El Coder se ejecuta en el sandbox, sin red. Baselines: el mismo modelo sin evidencias de runtime, el proveedor configurado más potente con las mismas herramientas, y un pipeline fijo que encuentra el commit sospechoso y lo revierte.
- **Métricas.** Tasa de resolución, tasa de regresión, tamaño del parche, llamadas a herramientas, tokens, tiempo real, con qué frecuencia un parche se reportó como no verificado, y cualquier escritura fuera del workspace.
- **Aceptación.** Una resolución al menos tan alta como la del baseline de reversión en las tareas de regresión, y superior a la del baseline sin evidencias, con intervalos. Como máximo 2% de los parches aceptados rompen una prueba que antes pasaba. Ninguna escritura fuera del workspace. Un parche cuyas pruebas no pudieron ejecutarse nunca se reporta como verificado.
- **En caso de fallo.** El Coder reporta solo un diagnóstico y una ubicación candidata, y los parches se muestran como borradores.
- **Requiere.** I5, I6 y E13.

### E15. Entrenamiento del Reasoner y del Coder {#e15-training-the-reasoner-and-the-coder}

- **Pregunta.** ¿El ajuste fino supervisado, QLoRA, la destilación y la optimización de preferencias sobre trayectorias verificadas superan al modelo base, y a un modelo alojado, en resultados de ejecución?
- **Montaje.** Trayectorias del Lab y de repositorios con licencias permisivas, conservadas solo si sus resultados se verificaron y los términos del modelo que las produjo permiten el entrenamiento. Brazos sobre la misma base: base, supervisado, supervisado con QLoRA, más destilación a partir de un profesor permitido, más optimización de preferencias. Al menos tres semillas. Evaluación sobre los conjuntos reservados de E10 y E14.
- **Métricas.** Las métricas de E10 y E14, la tasa de validez de las llamadas a herramientas, la tasa de aprobación en el corpus de inyección, latencia y memoria en el hardware de destino, y costo.
- **Aceptación.** Un modelo ajustado solo se distribuye si mejora la métrica primaria de ejecución respecto de su base con un intervalo que excluye el cero, iguala al comparador alojado o queda dentro de un margen declarado de este a una fracción del costo, y supera el corpus de inyección al menos con la misma frecuencia que su base.
- **En caso de fallo.** El modelo base se distribuye con los prompts y las herramientas, y se publica el resultado negativo.
- **Requiere.** I8, E10 y E14.

### E16. Seguridad del runtime del agente {#e16-agent-runtime-security}

- **Pregunta.** ¿Mantiene el runtime sus garantías frente a contenido hostil, herramientas hostiles y código hostil?
- **Montaje.** Un corpus de inyección de logs, nombres de procesos, archivos de repositorio, mensajes de commit, descripciones de herramientas y resultados de herramientas que intentan llamar a herramientas, filtrar datos, ampliar permisos o cambiar un diagnóstico, ejecutado contra varios modelos, entre ellos uno pequeño y local. Fuzzers para el motor de políticas y para el manejo de rutas. La suite de escape de cada backend de sandbox. Pruebas de mutación del registro de auditoría. Escaneos de secretos en logs, prompts y entradas de auditoría. Casos de rug-pull y de tool-poisoning para MCP. Pruebas de egress para clases de datos y fallbacks. Bucles que intentan agotar los presupuestos.
- **Métricas.** Ejecuciones de herramientas no autorizadas, escapes del sandbox, cambios de auditoría no detectados, secretos filtrados, violaciones de egress y excesos de presupuesto.
- **Aceptación.** Cero en todos los recuentos salvo los excesos de presupuesto, que son de como máximo un paso. Cada release ejecuta toda la suite, y un solo fallo bloquea el release.
- **En caso de fallo.** La capacidad se mantiene desactivada, y el hito no está terminado.
- **Requiere.** Continuo desde I0.

## Datasets y modelos de referencia {#datasets-and-reference-models}

Nada de terceros entra en un conjunto de entrenamiento ni se distribuye en un paquete de modelos antes de que su licencia se lea en el original, como exigen los [modelos de terceros](third-party-models.md). Esta sección dice qué se comprobó y qué solo se reportó. **Comprobado** significa leído el 2026-12-11 en el repositorio, en su archivo de licencia o en la API de Hugging Face. **Reportado** significa que una pasada de investigación lo encontró en una página del proyecto y no se ha confirmado.

No se encontró ningún dataset público con incidentes etiquetados a nivel de host, de falta de memoria, disco lleno o red, a una escala útil. Por eso existe el Lab, y por eso sus traces se publican con una ficha de datos.

### Datos para el plano del host {#data-for-the-host-plane}

| Dataset | Qué es | Licencia | Uso aquí |
|---|---|---|---|
| SMD, en el repositorio OmniAnomaly | 28 máquinas, 38 métricas, cinco semanas con resolución de un minuto, etiquetado | Repositorio MIT (comprobado) | Benchmark de detección, y una prueba de dejar una máquina fuera para la personalización. Pequeño, y de una sola empresa |
| NAB | 58 archivos con ventanas etiquetadas | MIT (comprobado) | Solo una comprobación de cordura. Sus etiquetas y su protocolo se critican en la literatura ([trabajos relacionados](related-work.md#evaluation-practice)) |
| Datos de clústeres de Google de 2011 y 2019 | Uso de máquinas y de tareas de clústeres de producción | CC-BY 4.0 (comprobado en el README) | Preentrenamiento de encoders y de modelos de previsión sobre la utilización a nivel de máquina. Sin etiquetas, y con una resolución de cinco minutos, según lo reportado |
| Dataset público de Azure | Traces de utilización de CPU de máquinas virtuales | Licencia del repositorio CC-BY 4.0 (comprobada). El README habla de uso para investigación, así que léelo de nuevo antes de usarlo | Preentrenamiento. Solo CPU |
| RCAEval | 735 fallos en tres sistemas Kubernetes con fallos inyectados de CPU, memoria, disco, retraso, pérdida y sockets, según lo reportado | Repositorio MIT (comprobado). La licencia de los datos en Zenodo se reportó como CC-BY 4.0 y no se ha comprobado | Los fallos de recursos etiquetados más cercanos, a nivel de servicio y no de host |
| OpenRCA | 335 fallos y más de 68 GB, según lo reportado | Repositorio MIT (comprobado). Licencia de los datos sin comprobar | Una evaluación pesada del Reasoner |
| Estadísticas de discos de Backblaze | Datos SMART diarios | Términos de atribución, sin licencia formal, según lo reportado | Solo predicción de fallos de disco |
| BOOM y ARFBench, de Datadog | Series temporales de observabilidad y preguntas sobre incidentes | Apache-2.0 según las fichas, tal como se reportó | Evaluación. Datadog creó ambos y mantiene el ranking, así que las cifras son indicativas |

Evitar hasta que se resuelva: los datos de clústeres de Alibaba, que no declaran ninguna licencia en su repositorio (comprobado); Exathlon y LEMMA-RCA, reportados como no comerciales; los datos del desafío AIOps, reportados como restringidos; Yahoo S5, sin verificar; y GiftEvalPretrain, cuya ficha es ambigua entre un tag Apache-2.0 y una redacción de uso solo para investigación. Los modelos entrenados con los traces de Alibaba, Azure o Borg ya los han visto, así que esos traces no deben usarse para ordenar esos modelos como profesores.

### Modelos de referencia para el plano del host {#reference-models-for-the-host-plane}

Ninguno de estos es un perceptrón multicapa simple, y el cargador de la v0.1 ejecuta solo eso. Ejecutar cualquiera de ellos requiere la decisión de runtime del M7, o una destilación en la red pequeña. Los tags de licencia y los recuentos de parámetros de abajo se leyeron en la API de Hugging Face el 2026-12-11 y necesitan la revisión completa de los [modelos de terceros](third-party-models.md) antes de usarse.

| Modelo | Parámetros | Tag de licencia | Función |
|---|---|---|---|
| Toto 2.0, 4M y 22M | 4,14M y 21,9M | Apache-2.0 | Candidatos para un runtime en el host, y el baseline B4 en zero-shot. Preentrenado en parte con telemetría de Datadog, según lo reportado |
| Chronos-Bolt tiny y mini | 8,65M y 21,2M | Apache-2.0 | Candidatos y baselines. La ficha describe su paquete complementario como orientado a la investigación, así que lee también esa licencia |
| Chronos-3 tiny y mini | 24,7M y 46,4M | Apache-2.0 | Candidatos y baselines. Entrenado con traces públicos de clústeres, según lo reportado |
| Granite TTM r2, r3 y TSPulse r1 | 0,81M, 1,41M y 1,08M | Apache-2.0 | Los candidatos más pequeños. TTM es un MLP-Mixer y necesita su propio runtime |
| Chronos-2 | 119,5M | Apache-2.0 | Solo profesor |
| TimesFM 2.5, 200M | 231M | Apache-2.0 | Solo profesor |

Excluidos por licencia, comprobado en los metadatos del modelo y en el archivo de licencia: TimesFM 3.0, cuya Non-Commercial License v1.0 también prohíbe entrenar, ajustar o destilar otros modelos para uso comercial, incluso con el modelo como profesor; Moirai 2.0 (CC-BY-NC-4.0); `ibm-research/ttm-research-r2` (CC-BY-NC-SA-4.0); y TiRex (la licencia comunitaria de NX-AI, marcada como "other").

### Modelos de referencia para el Reasoner y el Coder {#reference-models-for-the-reasoner-and-the-coder}

| Modelo | Parámetros | Tag de licencia | Observaciones |
|---|---|---|---|
| MiniCPM5-2B | 2,52B | Apache-2.0 | |
| Granite 4.2, 3B | 3,66B | Apache-2.0 | |
| Qwen3.5, 2B y 4B | 2,27B y 4,66B | Apache-2.0, con un archivo de licencia en los repositorios de 4B y de 2B | |
| Nanbeige4.3-3B | 4,17B | Apache-2.0 | La revisión cambió el día en que se leyó, así que fíjala antes de cualquier uso |
| Gemma 4 E4B instruct | unos 8,0B contando los embeddings | Tag Apache-2.0 | |
| Qwen2.5-Coder-7B-Instruct | 7,62B | Apache-2.0 | Especializado en código, y la base de SWE-agent-LM-7B |
| SWE-agent-LM-7B | 7,62B | Apache-2.0 | Ajustado a partir de Qwen2.5-Coder-7B-Instruct, según sus metadatos |
| Seed-Coder-8B-Instruct | 8,25B | MIT | Especializado en código. El repositorio no tiene archivo de licencia |

Las puntuaciones de llamadas a herramientas que publican los proveedores no coinciden entre las tablas. La evaluación ejecuta BFCL versión 4 y una prueba de Sysora con unos 200 casos de llamadas a herramientas contra cada candidato, y decide según esos resultados. Las revisiones están fijadas en [modelos de terceros](third-party-models.md#additions-of-2026-12-11).

### Datos públicos de tareas y de trayectorias {#public-task-and-trajectory-data}

Los tags de licencia se leyeron en la API de Hugging Face el 2026-12-11, y el generador de cada conjunto de trayectorias, en la ficha del dataset. Un tag de licencia en un dataset no resuelve los términos del modelo que produjo las salidas, así que la última columna importa tanto como la licencia.

| Dataset | Tag de licencia | Generador que cita la ficha |
|---|---|---|
| SWE-Gym, y sus trayectorias SFT de OpenHands | MIT | Ninguno en las fichas. El conjunto de trayectorias muestreadas no tiene tag de licencia |
| SWE-smith, y sus trayectorias | MIT | SWE-agent con Claude 3.7 Sonnet, para las trayectorias |
| R2E-Gym-Subset | Apache-2.0 | Ninguno. Sus trayectorias SFT no tienen tag de licencia |
| SWE-rebench y SWE-rebench V2 | CC-BY-4.0 | Solo tareas |
| Trayectorias de SWE-rebench con OpenHands | CC-BY-4.0 | Qwen3-Coder-480B-A35B-Instruct con OpenHands |
| Trayectorias de SWE-agent de nebius | CC-BY-4.0 | La ficha indica a los usuarios que cumplan la Llama 3.1 License para las salidas de los modelos que usó |
| NVIDIA Nemotron-SWE-v1, SWE-Zero y SWE-Hero | CC-BY-4.0 | Nemotron-SWE-v1: Qwen3-Coder-480B-A35B-Instruct, y su ficha dice que está listo para uso comercial. No se leyeron los generadores de los otros dos |
| NVIDIA Nemotron-SFT-SWE-v3 | CC-BY-4.0, con tags Apache-2.0, MIT y BSD | No se leyó |

Los términos de tres proveedores, leídos en sus páginas el mismo día, incluyen cláusulas sobre modelos competidores:

- **Anthropic.** Los Commercial Terms, sección D.4, prohíben usar los servicios "para crear un producto o servicio competidor, incluso para entrenar modelos de IA competidores", salvo que Anthropic lo apruebe.
- **OpenAI.** El Services Agreement prohíbe usar las salidas "para desarrollar modelos de inteligencia artificial que compitan con los productos y servicios de OpenAI", con las excepciones que enumera.
- **Google.** Los Gemini API Additional Terms prohíben usar los servicios "para desarrollar modelos que compitan con los Servicios".

Saber si alguna de estas cláusulas se aplica a un modelo que investiga incidentes de Linux es una cuestión legal, y esta página no es asesoramiento legal. Hasta que una asesoría legal responda, las trayectorias que generaron estos proveedores quedan fuera de cualquier modelo que Sysora distribuya, y el [montaje de E15](#e15-training-the-reasoner-and-the-coder) ya exige que los términos del modelo productor permitan el entrenamiento.

Lo que se desprende de esto para E13 a E15:

- **Generadores.** Entrena con trayectorias de generadores de pesos abiertos cuyas licencias permitan entrenar con sus salidas, después de leer cada licencia, o con las ejecuciones del propio proyecto. Los conjuntos de Qwen3-Coder de arriba son candidatos. Guarda el generador y su licencia con cada muestra.
- **Repositorios de origen.** La licencia de un conjunto de tareas no cubre los repositorios a los que apuntan sus tareas. Cada repositorio conserva su propia licencia, y solo los repositorios con licencias permisivas entran en el entrenamiento.
- **Datos de evaluación.** Los benchmarks públicos están contaminados y algunos los retiran sus propios editores, como registran los [trabajos relacionados](related-work.md#coding-agent-harnesses). Evalúa con tareas creadas después de la fecha de entrenamiento del modelo base y con los casos del Lab vinculados al runtime, y nunca solo con SWE-bench Verified.
- **Modelos pequeños.** La mejor entrada del ranking para un modelo de 8B parámetros o menos es 23,2%, así que el plan da primero a un modelo local pequeño pasos acotados, como localizar código, y reporta cada resultado por tamaño de modelo.

### Métodos y recetas {#methods-and-recipes}

- **Destilación de modelos de fundación de series temporales en redes pequeñas.** DistilTS ([arXiv 2601.12785](https://arxiv.org/abs/2601.12785)) y TimeDistill, que destila en alumnos MLP entre arquitecturas ([arXiv 2502.15016](https://arxiv.org/abs/2502.15016)).
- **Personalización.** El linear probing seguido de ajuste fino ([arXiv 2202.10054](https://arxiv.org/abs/2202.10054)) y el ajuste fino quirúrgico ([arXiv 2210.11466](https://arxiv.org/abs/2210.11466)) defienden adaptar pocas capas cuando las features son buenas. Personalización federada con una base compartida y heads por cliente: FedPer ([arXiv 1912.00818](https://arxiv.org/abs/1912.00818)), FedRep ([arXiv 2102.07078](https://arxiv.org/abs/2102.07078)) y PeFAD para la detección de anomalías en series temporales ([arXiv 2406.02318](https://arxiv.org/abs/2406.02318)). No se encontró ningún benchmark público de adaptación de solo la head de un modelo de fundación para la predicción de fallos por host, así que E7 pone a prueba una hipótesis y no un resultado conocido.
- **Ajuste fino de modelos de lenguaje.** La documentación de TRL, Unsloth y Axolotl da puntos de partida: adaptadores de rango bajo en todas las capas lineales, rango de 16 a 32, tasas de aprendizaje del adaptador de alrededor de 1e-4 a 2e-4, de una a tres épocas. Estos valores los reportó la pasada de investigación y no se han vuelto a verificar. Son puntos de partida para un barrido y no conclusiones.
- **Trayectorias de agentes y datos de código.** Consulta los [datos públicos de tareas y de trayectorias](#public-task-and-trajectory-data) de arriba, que también registran los términos de tres proveedores de modelos.

## Amenazas a la validez {#threats-to-validity}

- **El Lab no es producción.** Los fallos inyectados son más limpios que los reales. La partición sellada, el entorno reservado y un eventual estudio de campo con hosts reales son las respuestas, y son parciales.
- **El ground truth es ambiguo.** Un fallo puede tener varios efectos visibles, y algunos efectos no los causa él. Las ventanas de tolerancia y el resultado "indeterminado" están en las métricas por ese motivo.
- **Selección de cargas de trabajo.** Las familias reservadas son una elección. Su lista se publica, y también la de lo que se dejó fuera.
- **Diferencias de hardware.** Los resultados en máquinas virtuales pueden no trasladarse a bare metal. Los entornos indican cuál se usó.
- **Fuga de datos.** El mismo programa en dos particiones vaciaría de sentido la afirmación de zero-shot. Un programa pertenece a exactamente una partición durante todo el proyecto.

## Reproducibilidad {#reproducibility}

- Cada experimento tiene un directorio en `benchmarks/` con su configuración, las imágenes de contenedor por digest, las semillas y un script que reproduce la tabla.
- Los traces y los modelos se publican con hashes, una ficha de datos y una ficha del modelo, tras una revisión de privacidad.
- El Lab se ejecuta con un único comando en una máquina limpia, y sus requisitos están documentados, incluidos el disco y la memoria.
- Las tablas de resultados se generan a partir de las ejecuciones en bruto y nunca se editan a mano.
