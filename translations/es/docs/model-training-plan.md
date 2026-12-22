# Plan: entrenar los primeros modelos de host {#plan-training-the-first-host-models}

> Implementado, con desviaciones. El plan se ejecutó el 2026-12-16 y produjo el paquete `sysora-trained`. [Su ficha](../models/sysora-trained/README.md) contiene los datos, la selección, los resultados y el veredicto: los tres modelos superan el [criterio de éxito](#success-criterion) que aparece más abajo, y solo `nano-memory` cumple además el E6 del plan de investigación. La ejecución se apartó de esta página en estos puntos:
>
> - La campaña corrió en cuatro máquinas virtuales Ubuntu 24.04 dentro de la máquina de desarrollo, y no en la máquina misma, que solo grabó una comprobación de falsas alarmas por replay, de 30 minutos.
> - La campaña fue de 80 ejecuciones, 20 de cada uno de los tres fallos y 20 sin fallo, en lugar de las 55 ejecuciones de una noche que se describen más abajo. Las cuatro máquinas corrieron al mismo tiempo.
> - Las particiones son por máquina y por ronda, no elegidas ejecución por ejecución: toda ejecución de la cuarta máquina es una ejecución de prueba.
> - La escalera usó ventanas de 12 y 30 puntos, capas ocultas de hasta 2048 × 1024 para `nano-cpu` y `nano-io`, y destilación a partir de un modelo de previsión, que no ayudó ([destilación](training.md#distillation-from-a-forecasting-model)).
> - `nano-memory` lee solo `mem.used_percent`, se entrenó con copias de las ejecuciones desplazadas en nivel y en escala, con subidas benignas sintéticas, y tiene umbrales elegidos a mano a partir de un barrido sobre las ejecuciones de validación.
> - `sysora-ml train` incorporó valores mínimos para sus umbrales.
>
> El resto de la página es el plan tal como se escribió, y donde difiere de la ficha, la que tiene razón es la ficha.

## Por qué un plan y no un modelo más grande {#why-a-plan-and-not-a-bigger-model}

[Una primera ejecución](training.md#a-first-run) mostró que el pipeline funciona desde un trace hasta un paquete que el agente carga, y que un modelo de CPU no es mejor que un umbral. Un piloto hecho después, fuera del repositorio, preguntó si el tamaño ayuda. Entrenó modelos de 6 KB a 3 MB con un trace de 27,4 horas de un servidor, grabado con el intervalo por defecto de 10 segundos y cortado en 16 ejecuciones, con etiquetas `future-level`:

- **El último valor superó a todos los modelos.** Para la presión de I/O, el último valor ordenó las ventanas de prueba con un AUC de 0,998 y ningún modelo pasó de 0,54. Para la memoria usada por encima del 60%, el último valor obtuvo de 0,82 a 0,83 y los modelos de 0,78 a 0,81.
- **El tamaño no ayudó.** Todos los modelos se detuvieron pronto, con su mejor época entre 0 y 8, así que la capacidad adicional nunca se usó. Una ventana más larga ayudó más que una red más ancha, en 0,01 a 0,02 de AUC, lo que está dentro del ruido de 7 a 11 eventos de prueba.
- **La etiqueta era demasiado fácil.** `future-level` pregunta si una serie va a cruzar un nivel. La presión y la memoria se mueven con suavidad, así que el valor actual ya lo responde.
- **Los datos no tenían eventos que aprender.** La memoria nunca pasó del 70,5%, así que una etiqueta en 90% no tuvo ninguna ventana positiva entre las 8908. Los kills por falta de memoria de ese servidor fueron límites de cgroup dentro de una sola ronda de 10 segundos, que ningún modelo de series del host ve.

Lo que falta son datos con eventos reales al intervalo con que corre el agente, y una medida de "mejor" que sean los propios observadores del agente. Este plan aporta ambas cosas.

**Verify.** El piloto corrió en otra estación de trabajo, con Python 3.12 y numpy 1.26, sobre un host y 2 a 11 eventos por partición. Sus traces quedan fuera del repositorio porque nombran el host, y sus cifras son datos de desarrollo, no resultados.

## Qué bloquea el entrenamiento hoy {#what-blocks-training-today}

| Brecha | Dónde | Efecto |
| --- | --- | --- |
| El Lab solo graba a 1 segundo | `scripts/lab-run.sh` escribe `interval = "1s"` | El agente impone el `interval_ms` de un paquete y corre a 10 segundos por defecto, así que un paquete entrenado con ejecuciones del Lab no se carga en un agente por defecto |
| El período inicial, el fallo y el período final están dimensionados para 1 segundo | los valores por defecto de `lab-run.sh` y los valores fijos 120, 90, 90 de `lab-campaign.sh` | A 10 segundos una ventana de 30 puntos son 300 segundos, así que un período inicial de 120 segundos no da ninguna ventana lista antes del inicio del fallo |
| Ningún fallo de memoria ni de I/O del host | `lab-run.sh` inyecta `cpu-burn` y `memory-cgroup` | `memory-cgroup` presiona un cgroup, de dominio `container`. Nada produce un evento de memoria o de almacenamiento que un modelo de series del host pueda aprender |
| La campaña ejecuta un conjunto fijo de fallos | `lab-campaign.sh` | No se pueden elegir las ejecuciones por fallo |
| `compare` solo empareja alertas con un baseline integrado | `sysora-ml compare` en `ml/src/sysora_ml/cli.py` | El agente con un paquete no se puede comparar, emparejado por ejecución, con el agente sin él, que es el criterio del [ADR 0006](adr/0006-ship-small-models-with-the-install.md) |
| El comando de entrenamiento no comprueba `--domain` | `sysora-ml train` | Un dominio como `io` pasa a ser `other` en el agente sin ningún aviso |
| Los paquetes npm no llevan modelos | `packages/npm/scripts/build.js` | Fuera de alcance hasta que un modelo pase |

## Decisiones ya tomadas {#decisions-already-made}

- **Dónde.** La campaña graba en la laptop de desarrollo, no en una máquina virtual desechable. Eso mantiene pequeña la configuración y hace que se apliquen los [riesgos](#risks) de abajo sobre otros trabajos en la máquina.
- **Fallos.** Se pueden inyectar dos fallos nuevos en esa máquina: una fuga de memoria del host y una saturación de I/O, cada uno acotado y reversible.
- **Licencia.** Los pesos de cualquier paquete están bajo Apache-2.0, como el código.
- **Datos.** Los traces quedan fuera del repositorio. Se decide después de los resultados si se convierten en un dataset público, y a un trace publicado se le quitarían antes el nombre del host y los identificadores.

## La campaña {#the-campaign}

El agente graba con su intervalo por defecto de 10 segundos, con los modelos apagados, como hicieron las dos primeras campañas. Un trace grabado a 1 segundo no se remuestrea, porque las tasas y los promedios `*_avg10` del kernel significan otra cosa a otro ritmo.

| Fase | Segundos | Por qué |
| --- | --- | --- |
| Período inicial | 360 | Una ventana de 30 puntos, 300 segundos, queda lista antes del inicio del fallo, con un minuto de margen |
| Fallo | 300 | 30 rondas del fallo |
| Período final | 180 | La recuperación y la tolerancia después del final |

Una ejecución dura 14 minutos. Los fallos:

| Fallo | Qué hace | Dominio | Ejecuciones |
| --- | --- | --- | --- |
| `memory-leak` (nuevo) | Un servicio transitorio de usuario llena tmpfs en pasos regulares hasta que la memoria usada del host suba en una proporción definida, mantiene ese nivel y libera la memoria. El servicio tiene `MemorySwapMax=0`, un `MemoryMax` que lo limita, y se detiene antes cuando la memoria disponible cae por debajo de un mínimo | `memory` | 15 |
| `io-saturation` (nuevo) | I/O directa y síncrona sobre un archivo del directorio de estado, con tamaño fijo y un tope de bytes escritos por ejecución, que se elimina al final | `storage` | 15 |
| `cpu-burn` | Como hoy | `cpu` | 15 |
| `none` | Nada | ninguno | 10 |

`memory-cgroup` queda fuera porque su dominio es `container` y ningún modelo de host entrena con él. `cpu-burn` se mantiene, tanto para un modelo de CPU como para dar negativos a los otros dos: un modelo de memoria o de almacenamiento debe quedarse en silencio mientras la CPU está saturada.

Son 55 ejecuciones y unas 13 horas, que se corren en una noche con la laptop conectada a la corriente, con la suspensión inhibida y sin nada más en uso. Una segunda noche del mismo tamaño se agrega solo si la primera da un modelo que se acerque al criterio y necesite más ejecuciones de prueba.

## Entrenamiento {#training}

- **Etiqueta.** `faults`, con `--fault-domain` definido como el dominio del modelo. Etiqueta el estado de un fallo, así que mide detección y no predicción. El caso en el que un modelo puede aportar algo es la fuga: memoria que crece de forma constante mientras todavía está muy por debajo del 90% de la regla por defecto.
- **Entradas.** Solo series del host, que sirven para otro host: `mem.*`, `swap.*`, `vm.*`, `pressure.*`, `cpu.*` y `load.*`. Las series de un contenedor o de un dispositivo de disco llevan un identificador y quedan fuera.
- **Modelos.** `nano-memory` (dominio `memory`), `nano-io` (`storage`) y `nano-cpu` (`cpu`).
- **Escalera.** Capas ocultas `32,16`, `64,32` y `128,64`, ventanas de 30 y 90 puntos, semillas 0, 1 y 2: 18 entrenamientos por modelo. Una red más grande se prueba solo si la partición de entrenamiento también es mala, lo que es subajuste. Si el entrenamiento es bueno y la validación es mala, la respuesta son más datos y no más parámetros.
- **Particiones.** Por ejecución, elegidas a mano antes del primer entrenamiento y anotadas: para cada fallo, 5 ejecuciones entrenan, 5 validan y 5 prueban, y de las ejecuciones sin fallo, 4, 3 y 3. Las ejecuciones de prueba se puntúan una sola vez por candidato y no se usan para elegir nada.

## Criterio de éxito {#success-criterion}

Un modelo entra en un paquete solo si supera a los propios observadores del agente, que son el baseline B0 del [plan de investigación](research-plan.md#baselines), en las ejecuciones de prueba:

1. Cada ejecución de prueba se reproduce dos veces con `sysora replay --format json`, sin el paquete y con él.
2. Los dos archivos de alertas se puntúan con `sysora-ml evaluate` frente a la línea de tiempo de la ejecución, y los dos detectores se comparan emparejados por ejecución, lo que requiere la extensión de `compare` que figura entre los ítems de trabajo.
3. El modelo pasa cuando, en su fallo y con al menos 5 ejecuciones de prueba, tiene un retraso mediano menor con recall y falsas alarmas por día no peores, o menos falsas alarmas por día con el mismo recall, y el intervalo de bootstrap del 95% de la diferencia excluye el cero.

El margen de AUC del informe sobre el último valor y sobre la tendencia sigue siendo un primer filtro, no el criterio.

Un modelo que pasa también se reproduce sobre unas horas de uso normal de la laptop, grabadas a 10 segundos con una línea de tiempo que solo tiene una tolerancia, para contar sus falsas alarmas en un host ocupado. El trace de 27,4 horas del piloto puede servir al mismo fin si se copia a esta máquina, solo como replay: entrenar con él un paquete distribuido pondría las estadísticas de un servidor de producción en el manifiesto.

## Ítems de trabajo {#work-items}

Cada ítem es un pull request pequeño, en este orden, y nada posterior al ítem 1 empieza antes de que se apruebe este plan.

1. Este plan.
2. `lab-run.sh` recibe el intervalo, y el período inicial, el fallo y el período final escalan con él. `lab-campaign.sh` recibe la lista de fallos y las ejecuciones de cada uno, y sus fases fijas pasan a ser argumentos. [Evaluar un detector](evaluation.md#making-a-run) lo acompaña.
3. Los fallos `memory-leak` e `io-saturation` en `lab-run.sh`, con sus líneas de tiempo y su documentación.
4. `sysora-ml train` rechaza un `--domain` que el agente no conoce. `sysora-ml compare` acepta dos archivos de alertas por ejecución, de modo que dos configuraciones del agente se comparan emparejadas por ejecución.
5. La campaña. Ningún cambio en el repositorio: los traces van a un directorio fuera de él, con el commit del binario que los grabó.
6. Entrenamiento y evaluación. El resultado entra en [Entrenamiento de un modelo](training.md) como una segunda ejecución, sea cual sea.
7. Solo si un modelo pasa: un ADR sobre cómo los paquetes npm llevan el paquete de modelos, sus digests y su tamaño.

## Entorno {#environment}

La laptop tiene un kernel Linux 7.0 con cgroup v2 e información de presión, 16 núcleos y 30 GB de memoria. Compilar y entrenar requieren una toolchain de Rust de la versión 1.88 o más reciente, instalada con rustup en el directorio home, `uv` para el entorno de `ml/` con `uv sync --extra train`, y `fio` para el fallo de I/O si el fallo lo usa. La campaña ejecuta un build de release de un solo commit, y los directorios de las ejecuciones registran cuál.

## Riesgos {#risks}

- **Otros trabajos en la máquina.** Las dos primeras campañas encontraron falsas alarmas que correspondían a otros trabajos en el host. Una laptop en uso haría de los negativos una propiedad de su dueño. La campaña corre de noche, sin nada más abierto, y las condiciones conocidas van en `SYSORA_LAB_CONDITIONS`.
- **Suspensión y calor.** Una laptop que se suspende interrumpe una ejecución, y una que hace throttling cambia la señal de CPU. La suspensión se inhibe durante la campaña y la máquina permanece conectada a la corriente.
- **Desgaste del disco.** Saturar una unidad NVMe durante 300 segundos puede escribir cientos de gigabytes. El fallo de I/O favorece las lecturas de un archivo escrito una vez y las escrituras síncronas pequeñas, y limita los bytes escritos en una ejecución, de modo que la campaña escribe una cantidad declarada, que se reporta.
- **Una fuga que perjudica al escritorio.** El fallo de memoria está limitado por el tope de su servicio, no usa swap y se detiene cuando la memoria disponible cae por debajo de su mínimo.
- **Un solo host.** Todo modelo habrá visto una sola máquina, y la normalización de su manifiesto es la de esa máquina. El informe lo advierte, y los documentos no afirmarán que un modelo sirve para otros hosts hasta que ejecuciones de otro host lo digan.
- **Datos de desarrollo.** Estas ejecuciones no son la partición de prueba sellada del plan de investigación, cuyas cargas de trabajo todavía no existen. Un modelo que pasa aquí es un candidato, y los experimentos del plan de investigación todavía se aplican a él.

## Decisiones que se dejan al dueño {#decisions-left-to-the-owner}

Estas surgen durante el trabajo y las propone, sin implementarlas, este plan: un modelo sobre un patrón de series o sobre un agregado, como el peor contenedor, que el loader no admite y que corresponde a los fallos reales del servidor del piloto; un formato de trace disperso, ya que la mayoría de los valores no cambian de una ronda a la siguiente; y cómo los paquetes npm llevan modelos.

**Verify.** Este plan se escribió a partir del código y los documentos del commit `c4440a2`. Nada de él se ejecutó en la laptop, y la duración, los bytes que escribe el fallo de I/O y el tamaño del fallo de memoria son estimaciones hasta que el ítem 2 y el ítem 3 las midan.
