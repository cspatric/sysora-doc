# Evaluar un detector {#evaluating-a-detector}

`sysora-ml evaluate` puntúa las alertas de un detector sobre una ejecución grabada. Es la mitad de medición del [experimento E0](research-plan.md#e0-recorder-replay-and-baselines): el [grabador](recording.md) aporta los datos, y esta página explica cómo se calcula un resultado. El código está en `ml/src/sysora_ml/evaluation/` y no tiene dependencias fuera de la biblioteca estándar.

## Qué es una ejecución {#what-a-run-is}

Una ejecución consta de tres archivos:

| Archivo | Hecho por | Contiene |
| --- | --- | --- |
| Trace | `sysora` con el grabador activado | Las muestras de cada ronda |
| Línea de tiempo | Una persona, o `scripts/lab-run.sh` | Los fallos que se inyectaron, con su inicio, fin y tolerancia |
| Alertas | `sysora replay --format json`, o un baseline | Los hallazgos que un detector emitió sobre el trace |

La línea de tiempo es el ground truth, y nada aquí la infiere. `scripts/lab-run.sh` la escribe para los cuatro fallos que inyecta, `cpu-burn`, `memory-cgroup`, `memory-leak` y `io-saturation`. Para cualquier otro fallo se escribe a mano, a partir de lo que hizo un operador en el host.

```toml
schema = 1

[tolerance]
before_seconds = 30
after_seconds = 120

[[fault]]
id = "fill-1"
mechanism = "disk_fill"
onset = 2026-12-14T13:40:00Z
end = 2026-12-14T13:55:00Z
domains = ["storage"]
entities = ['fs.used_percent{mount="/data"}']

[[fault]]
id = "leak-1"
onset = 1797255900000
end = 1797256500000
before_seconds = 0
```

Un host puede tener un problema real que nadie inyectó, como un sistema de archivos casi lleno. Un detector que lo reporta acierta, y contarlo como falsa alarma lo penalizaría por ello. Una `[[condition]]` identifica una alerta así por dominio, por métrica o por ambos, y opcionalmente por un rango de tiempo, y la alerta pasa a ignorarse: no se cuenta como relevante, espuria ni no atribuida, y el informe la cuenta aparte. Una condición que no nombra ni un dominio ni una métrica se rechaza, porque ocultaría todas las alertas. Una alerta que coincide con una condición se ignora incluso dentro de una ventana de fallo, así que una condición conocida nunca cuenta como detectar un fallo inyectado.

```toml
[[condition]]
id = "storage-full-before-the-run"
domains = ["storage"]
metrics = ["fs.used_percent"]
```

Los instantes son milisegundos unix o fechas con zona horaria. Una fecha sin zona se rechaza, porque se puede leer de dos maneras. La tolerancia es la ventana antes del inicio y después del fin en la que una alerta todavía cuenta, porque un efecto puede preceder a su causa o ir por detrás de ella. Las ventanas forman parte del benchmark y se versionan con él. `domains` limita qué alertas cuentan como relevantes, y una lista vacía admite cualquier dominio.

## Hacer una ejecución {#making-a-run}

`scripts/lab-run.sh` hace una ejecución con una causa conocida en la máquina en la que se ejecuta. Inicia el agente con el grabador activado, con un intervalo de un segundo salvo que `SYSORA_LAB_INTERVAL` indique otro número de segundos de 1 a 60, espera un período inicial tranquilo, inyecta un fallo, espera otra vez y luego escribe la línea de tiempo y las alertas del replay junto al trace:

```console
$ scripts/lab-run.sh target/release/sysora cpu-burn runs/cpu-burn-1 120 90 90
```

Los argumentos después del directorio de salida son el período inicial, el fallo y el período final, en segundos. Sin ellos, siguen el intervalo, de modo que una ventana de modelo de 30 puntos esté lista antes del inicio: 36, 30 y 18 intervalos, y nunca menos de 120, 90 y 90 segundos. A un segundo eso es 120, 90 y 90, y a diez segundos 360, 300 y 180. Un modelo solo es válido con el intervalo de sus datos de entrenamiento, así que graba con el intervalo con el que se ejecutará el agente, que es de diez segundos por defecto, y no remuestrees un trace. Los fallos son pequeños a propósito, porque el script se ejecuta en un host real:

| Fallo | Qué hace | Dominio de una alerta relevante |
| --- | --- | --- |
| `cpu-burn` | Tres bucles ocupados por núcleo con la prioridad más baja | `cpu` |
| `memory-cgroup` | Un servicio con un límite de 256 MiB que llena 240 MiB de tmpfs, de modo que solo el servicio sufre presión | `container` |
| `memory-leak` | Un servicio que llena tmpfs en pasos iguales cada segundo durante todo el fallo, hasta que la memoria usada del host haya crecido en `SYSORA_LAB_LEAK_PERCENT` por ciento del total, 40 por defecto y como máximo 70, y la libera al final. El tamaño también se mantiene por debajo de la memoria libre menos una reserva de una décima parte del total y de al menos 2 GiB, y por debajo del espacio libre de `/dev/shm`. El servicio no tiene swap y tiene un límite de memoria de ese tamaño, y deja de crecer mientras la memoria disponible esté por debajo de la reserva | `memory` |
| `io-saturation` | Cuatro lectores de un archivo de 2 GiB con I/O directo, escrito antes de que arranque el agente, y un escritor de escrituras pequeñas síncronas que se detiene tras `SYSORA_LAB_IO_WRITE_MIB` MiB, 2048 por defecto. Los dos archivos están en el directorio de la ejecución y se eliminan al final | `storage` |
| `none` | Nada, para una ejecución sin fallos | ninguno |

El inicio y el fin salen del reloj en el momento de la inyección, y la tolerancia es de 15 segundos antes y 120 segundos después, porque el promedio de carga tarda en reaccionar a una ráfaga, o de 2 y 12 intervalos cuando estos son más largos. `memory-leak` y `io-saturation` también dejan `fault-size-mib`, la memoria para la que se dimensionó la fuga o el tope de bytes escritos. `SYSORA_LAB_CONDITIONS` indica un archivo de tablas `[[condition]]` que se añaden a la línea de tiempo, y un valor que no es un archivo legible se rechaza con código de salida 2 antes de que empiece nada. El fallo se detiene y su archivo se elimina cuando el script termina, también si falla.

Esto no es el catálogo de fallos del plan de investigación. Tiene cuatro fallos y ninguno de llenado de disco, de red o de procesos, que requieren más cuidado en un host que no es desechable. Una ejecución de `io-saturation` escribe en el disco unos 2 GiB más su tope de escritura, lo que consume vida útil de un SSD.

## Ejecutar una campaña {#running-a-campaign}

`scripts/lab-campaign.sh` repite `lab-run.sh` sobre una lista de fallos y un número de ejecuciones sin fallos, de modo que un detector se puntúe con las ejecuciones suficientes para obtener un intervalo:

```console
$ scripts/lab-campaign.sh target/release/sysora runs
```

Los argumentos son el binario y el directorio de salida, y luego las ejecuciones por fallo y las ejecuciones sin fallos, que por defecto son 5 y 3. Cada cantidad es un entero de 0 a 9999, y no pueden ser cero las dos a la vez. Cinco es el mínimo de ejecuciones con el que el informe da un intervalo. `scripts/lab-campaign.sh target/release/sysora runs 8 4` hace 20 ejecuciones. El script se niega a iniciar, con código de salida 2, cuando el directorio de salida existe y no está vacío, de modo que una campaña nunca sobrescribe otra, cuando el binario no es un archivo ejecutable, cuando `lab-run.sh` no es un archivo ejecutable junto al script y cuando `SYSORA_LAB_CONDITIONS` indica un archivo que no se puede leer, como también hace `lab-run.sh`.

`SYSORA_LAB_FAULTS` indica los fallos, separados por espacios, y por defecto vale `cpu-burn memory-cgroup`. Un nombre que `lab-run.sh` no inyecta se rechaza con código de salida 2. `SYSORA_LAB_INTERVAL` fija el intervalo de cada ejecución y se rechaza del mismo modo fuera de 1 a 60. Las ejecuciones siguen un orden fijo: para cada número desde 1, los fallos en el orden indicado y, por último, las ejecuciones sin fallos. Cada una tiene su propio directorio, `<fault>-<number>`, con los archivos que escribe `lab-run.sh`, y la campaña no añade nada más:

```text
runs/
  cpu-burn-1/
  memory-cgroup-1/
  cpu-burn-2/
  memory-cgroup-2/
  ...
  none-1/
  none-2/
  none-3/
```

Un directorio contiene `sysora.toml`, `trace.jsonl`, `agent.log`, `timeline.toml`, `alerts.jsonl` y `replay.log`, y una ejecución de `memory-cgroup` deja además `onset` y `end`. Puntúa la campaña pasándole a `sysora-ml evaluate` un `--run` por cada directorio, como en [Cómo ejecutarlo](#running-it). `SYSORA_LAB_CONDITIONS` se aplica a todas las ejecuciones, así que las mismas condiciones conocidas se añaden a cada línea de tiempo.

El período inicial, el fallo y el período final son los que `lab-run.sh` deriva del intervalo: 120, 90 y 90 segundos a un segundo, los valores del ejemplo de arriba, y 360, 300 y 180 a diez segundos. El script imprime una línea cuando empieza y termina cada ejecución y un resumen al final. Una ejecución fallida no detiene la campaña: el script ejecuta las demás, lista las ejecuciones fallidas y sale con código 1. Una interrupción, Ctrl-C o SIGTERM, detiene la ejecución en curso, que limpia lo que creó, no inicia ninguna otra y sale con 130 o 143. La duración es:

```text
(faults * runs_per_fault + fault_free_runs) * (lead + fault + tail + start_up)
```

El arranque son los pocos segundos que una ejecución pasa fuera de las tres fases: el fallo `memory-cgroup` espera 3 segundos más que los demás, y hace falta que el agente arranque y que el trace pase por el replay. Con los valores por defecto son 13 ejecuciones de 300 segundos más el arranque, unos 65 minutos. Deja el host en paz durante ese tiempo, porque el período inicial tiene que ser tranquilo y los fallos lo cargan. En una laptop, mantenla conectada a la corriente e impide que se suspenda, por ejemplo con `systemd-inhibit --what=sleep:idle:handle-lid-switch scripts/lab-campaign.sh ...`.

**Verify.** `memory-leak` y `io-saturation` se ejecutaron una vez cada uno, a mano, en una laptop, a un segundo y con fases de 20, 30 y 20 segundos. La fuga creció 4,7 GiB y los liberó, y el fallo de I/O elevó la presión de I/O al 65% en diez segundos y escribió unos 2,5 GB con un tope de escritura de 256 MiB. Ninguno de los dos dejó un servicio ni un archivo. Los rechazos de un intervalo incorrecto y de un fallo desconocido se probaron a mano. A diez segundos, `lab-run.sh` hizo luego las 80 ejecuciones del [paquete `sysora-trained`](../models/sysora-trained/README.md#data) en cuatro máquinas virtuales, 20 de cada una de `memory-leak`, `io-saturation` y `cpu-burn` y 20 sin fallo, manejadas por un script fuera del repositorio y no por `lab-campaign.sh`.

## Qué se cuenta {#what-is-counted}

Una alerta es un hallazgo en la fase `raised`. Las actualizaciones, los cierres y los incidentes no son alertas, así que un episodio cuenta una vez.

Cada alerta es una de tres cosas:

- **Relevante**, cuando cae en la ventana de un fallo que admite su dominio.
- **No atribuida**, cuando cae en una ventana que no admite su dominio.
- **Espuria**, cuando no cae en ninguna ventana.

Una alerta que coincide con una condición conocida no es ninguna de ellas.

| Métrica | Definición |
| --- | --- |
| Recall | Fallos con al menos una alerta relevante, divididos entre todos los fallos |
| Precisión | Alertas relevantes divididas entre todas las alertas. Una alerta no atribuida cuenta en su contra |
| Falsas alarmas por día | Alertas espurias divididas entre los días que no cubre ninguna ventana. Las ventanas que se solapan se unen antes |
| Retraso de detección | Tiempo desde el inicio hasta la primera alerta relevante. Es negativo para una alerta dentro de la tolerancia previa al inicio. El informe da la mediana |

Las puntuaciones con ajuste por punto no se usan, porque premian a un detector por un solo acierto dentro de un evento largo ([Kim et al.](https://arxiv.org/abs/2109.05257)). Una alerta fuera del período que cubre el trace es un error, porque significa que las alertas pertenecen a otra ejecución.

## Qué nunca se muestra como número {#what-is-never-shown-as-a-number}

Un valor que no se puede calcular se imprime como `unavailable`, con el motivo. Nunca es cero. El recall necesita fallos, la precisión necesita alertas, las falsas alarmas necesitan tiempo que no cubra ninguna ventana, y el retraso necesita un fallo detectado.

Los intervalos son un bootstrap con semilla sobre las ejecuciones, al 95%, y necesitan al menos cinco ejecuciones, como exige el [protocolo estadístico](research-plan.md#statistical-protocol). Con menos, el informe imprime el valor y dice por qué no hay intervalo. Comparar dos detectores sobre las mismas ejecuciones es `paired_difference`, que remuestrea juntas las ejecuciones de ambos.

## Cómo ejecutarlo {#running-it}

```console
$ sysora replay --format json /var/lib/sysora/trace.jsonl > alerts.jsonl
$ sysora-ml evaluate --run trace.jsonl timeline.toml alerts.jsonl
```

```text
detector              alerts
runs                  1
faults                1 detected of 1
alerts                2 (2 relevant, 0 unattributed, 0 outside every window; 0 more ignored as known conditions)
fault-free time       0.000 days
recall                1.000  (no interval: an interval needs at least 5 runs and there are 1)
precision             1.000  (no interval: an interval needs at least 5 runs and there are 1)
false alarms per day  unavailable (the faults cover the whole trace)
median delay          2.0 s  (no interval: an interval needs at least 5 runs and there are 1)
```

Esa salida procede de un trace real de 61 segundos de un host cuyos dos sistemas de archivos estaban casi llenos, puntuado frente a un fallo escrito para cubrir todo el trace. Muestra la forma del informe y no dice nada sobre lo bueno que es el detector.

Repite `--run` para cada ejecución. `--format json` imprime los mismos números para otra herramienta, y `--seed` cambia el bootstrap. El código de salida es 2 si la entrada no se puede leer.

### Comparar dos detectores {#comparing-two-detectors}

`compare` puntúa las alertas de una ejecución y de un baseline sobre las mismas ejecuciones e imprime las dos tablas con la diferencia, emparejada por ejecución:

```console
$ sysora-ml compare --run trace.jsonl timeline.toml alerts.jsonl
```

Con un cuarto archivo, el segundo detector son esas alertas y no un baseline, de modo que se comparan dos configuraciones del agente sobre las mismas ejecuciones, como el agente con un paquete de modelos y sin él:

```console
$ sysora-ml compare --run trace.jsonl timeline.toml with-pack.jsonl without-pack.jsonl
```

O todas las ejecuciones dan las segundas alertas o ninguna las da, y `--baseline`, cuyo valor por defecto es `b1`, no se aplica cuando se indican. Cualquiera de los dos errores se rechaza con código de salida 2.

La diferencia es el primer detector menos el segundo. Su intervalo remuestrea juntas las ejecuciones de ambos detectores, así que una ejecución difícil para uno lo es para el otro, y necesita al menos cinco ejecuciones. Un estadístico que uno de los lados no puede calcular no tiene diferencia, y el informe dice por qué.

### Baseline B1 {#baseline-b1}

`--baseline b1` genera las alertas a partir del trace y no recibe ningún archivo de alertas:

```console
$ sysora-ml evaluate --baseline b1 --run trace.jsonl timeline.toml
```

B1 es el z-score robusto del [plan de investigación](research-plan.md#baselines): la mediana y la desviación absoluta mediana de una ventana retrospectiva de cada serie, y una alerta tras tres lecturas consecutivas a más de seis desviaciones escaladas de distancia. Los valores por defecto son una ventana de 360 lecturas, 60 como mínimo, recuperación tras seis lecturas normales y un valor mínimo para la escala que depende de la unidad, de modo que una serie que nunca se mueve no convierte un cambio pequeño en una puntuación infinita. Los contadores se juzgan por su tasa, y un reinicio o un paso hacia atrás descarta la lectura. El dominio de una alerta sale del nombre de la métrica.

Estos números son valores iniciales y no se han ajustado. La [primera medición](#first-measurement) los ejecutó sobre diez fallos de dos tipos, que son datos de desarrollo, así que ningún resultado de B1 es todavía una afirmación. El plan los congela en un commit después del E0 y antes de que un método candidato toque la partición de prueba sellada.

## Primera medición {#first-measurement}

Una campaña hecha con `scripts/lab-run.sh` en la estación de trabajo de desarrollo: cinco ejecuciones de `cpu-burn`, cinco de `memory-cgroup` y tres sin fallo, de 300 segundos cada una con un intervalo de un segundo, lo que da 65 minutos de trace. Las líneas de tiempo son las que escribió el script, con los dos sistemas de archivos casi llenos de la máquina declarados como condiciones conocidas. El agente se ejecutó con los modelos desactivados, así que sus alertas salen de los observadores de umbral, previsión y anomalía con las reglas por defecto, y esas reglas no se cambiaron después de la campaña. Los traces se quedan fuera del repositorio porque llevan el nombre del host.

Los intervalos son intervalos bootstrap del 95% sobre las 13 ejecuciones.

| | Alertas del agente | Baseline B1 |
| --- | --- | --- |
| Fallos detectados | 10 de 10 | 10 de 10 |
| Alertas | 22 | 229 |
| Relevantes, no atribuidas, espurias | 15, 4, 3 | 58, 117, 54 |
| Precisión | 0,68 [0,36; 1,00] | 0,25 [0,17; 0,34] |
| Falsas alarmas por día | 133 [0; 498] | 2393 [1125; 4186] |
| Retraso mediano | 10,0 s [3,0; 22,0] | 3,0 s [3,0; 3,0] |

El agente tuvo además 26 alertas que coincidieron con las condiciones conocidas y se ignoraron. Emparejado por ejecución, el agente menos B1 es de -2260 falsas alarmas por día [-3938; -1125] y +7,0 s de retraso [0,0; 19,0]. El recall no difiere.

### Qué muestran las ejecuciones {#what-the-runs-show}

- **Una ejecución concentra todas las falsas alarmas.** Las 7 alertas no atribuidas y espurias del agente salen de `memory-cgroup-1`: alertas sobre latencia de disco, tiempo ocupado del disco y presión de I/O, tres de ellas de 98 s a 102 s antes del inicio y cuatro dentro de la ventana del fallo, de 9 s a 14 s después del inicio. Las otras 12 ejecuciones, incluidas las tres sin fallo, no tuvieron ninguna alerta que sus líneas de tiempo no admitan. El protocolo no controla el resto del trabajo de la máquina, y nada de lo que hay aquí muestra qué causó esas alertas. Las cuatro de dentro de la ventana pueden ser un efecto del fallo, algo que el dominio declarado de un fallo no contempla.
- **La saturación de CPU se detecta tarde.** El retraso es de 17,0 s a 23,9 s en las cinco ejecuciones de `cpu-burn` y de 3,0 s en cada una de las cinco ejecuciones de `memory-cgroup`. El trace muestra por qué. La regla `cpu.pressure` vigila `pressure.some_avg10`, el promedio que el kernel mantiene sobre una ventana de 10 segundos. En las cinco ejecuciones esa serie alcanzó por primera vez el umbral de aviso del 50% entre 12 s y 19 s después de que empezara la carga, y llegó a un máximo del 61% al 78%, así que ninguna regla que la espere puede ser más rápida. La [documentación del kernel](https://docs.kernel.org/accounting/psi.html) exporta el tiempo de stall acumulado, `total` en microsegundos, para detectar picos que los promedios ocultan y "para promediar tendencias en ventanas de tiempo personalizadas". La primera campaña se ejecutó antes de que el recolector de presión leyera ese contador.
- **Se detectaron todos los fallos, lo cual es una evidencia débil.** Un bootstrap sobre ejecuciones en las que no se escapó ningún fallo no puede mostrar uno, así que el intervalo del recall es [1,00; 1,00]. Si los diez fallos se tratan como ensayos independientes, el límite superior unilateral del 95% de la tasa de no detección sigue siendo del 26%.

### Qué no muestra esto {#what-this-does-not-show}

Es un solo host, dos tipos de fallo sintético pequeño, cinco ejecuciones de cada uno y 32 minutos sin fallo, así que una tasa por día es una extrapolación a partir de media hora y un evento. Las ejecuciones son datos de desarrollo: la partición de prueba sellada del plan no existe, y B1 no está ajustado. Nada de lo que hay aquí se refiere a fallos de almacenamiento, de red o de procesos, a otros kernels, a contenedores en un host de nube ni a modelos.

El recolector ahora deriva el stall de cada intervalo a partir de `total`, y la regla `cpu.pressure` por defecto lo lee. La [segunda medición](#second-measurement) repite la campaña con él. Los números de arriba son los del promedio del kernel.

## Segunda medición {#second-measurement}

La campaña se repitió después de que el recolector empezara a derivar el stall de cada intervalo a partir de `total` y de que la regla `cpu.pressure` por defecto empezara a leerlo. Es el mismo protocolo en el mismo host: 13 ejecuciones de al menos 300 segundos con un intervalo de un segundo, cinco de `cpu-burn`, cinco de `memory-cgroup` y tres sin fallo, con las mismas dos condiciones conocidas, la misma puntuación y los modelos desactivados. El agente era una compilación de release del árbol de código posterior al cambio de la fracción de stall y al trabajo sobre las rutas de cgroup, y anterior a las ventanas de evidencia. Se diferencia de la compilación de la primera campaña en la regla `cpu.pressure`, cuyos umbrales e histéresis no cambiaron, y en los commits hechos entretanto en el recolector de cgroup, de los que no se espera que cambien una métrica o una regla por defecto. La compilación de la primera campaña no se conservó, así que eso no se puede comprobar. Los traces se quedan fuera del repositorio.

| | Agente, primera campaña | Agente, segunda campaña | B1, segunda campaña |
| --- | --- | --- | --- |
| Fallos detectados | 10 de 10 | 10 de 10 | 10 de 10 |
| Alertas | 22 | 55 | 531 |
| Relevantes, no atribuidas, espurias | 15, 4, 3 | 16, 19, 20 | 69, 315, 147 |
| Precisión | 0,68 [0,36; 1,00] | 0,29 [0,19; 0,55] | 0,13 [0,08; 0,21] |
| Falsas alarmas por día | 133 [0; 498] | 886 [222; 2314] | 6513 [3057; 12111] |
| Retraso mediano | 10,0 s [3,0; 22,0] | 4,5 s [3,0; 6,0] | 3,0 s [3,0; 3,0] |
| Retraso de `cpu-burn` | 17,0 s a 23,9 s | 6,0 s a 6,6 s | no calculado |
| Retraso de `memory-cgroup` | 3,0 s | 3,0 s | no calculado |

El agente tuvo además 26 alertas que coincidieron con las condiciones conocidas y se ignoraron. Emparejado por ejecución, el agente menos B1 es de -5627 falsas alarmas por día [-9846; -2714], 0,161 más de precisión [0,095; 0,368] y +1,5 s de retraso [0,0; 3,0]. El recall no difiere.

### Qué muestra la segunda campaña {#what-the-second-campaign-shows}

- **La saturación de CPU se detecta en unos 6 s, donde antes tardaba de 17 s a 24 s.** En las cinco ejecuciones de `cpu-burn`, la primera alerta relevante es `cpu.pressure` sobre `pressure.some_stall_percent`, de 6,0 s a 6,6 s después del inicio. En la primera campaña era la misma regla sobre `pressure.some_avg10`. La regla espera seis lecturas por encima del 50%, y seis lecturas tardan 6 s con un intervalo de un segundo. El retraso de `memory-cgroup` es el mismo de 3,0 s. La mediana de 4,5 s mezcla los dos tipos de fallo, así que las dos líneas que le siguen en la tabla dicen más.
- **Las falsas alarmas aumentaron, y la regla que cambió no generó ninguna.** El agente tuvo 39 alertas que sus líneas de tiempo no admiten, frente a 7, y `cpu.pressure` no está entre sus reglas. Veinticinco de ellas salen de dos ejecuciones, cada una con una ráfaga de hallazgos de presión de memoria, stall de reclaim, presión de I/O, latencia de disco e iowait en un minuto. En `cpu-burn-5` hay 12, de 74 s a 44 s antes del inicio, es decir, antes de que se inyectara el fallo. En `memory-cgroup-4` hay 13, de 19 s a 64 s después de él. El fallo `memory-cgroup` se ejecuta con el swap desactivado, así que sus propias páginas no pueden provocar swapping, y el host sí hace swap. Eso encaja con otro trabajo en la máquina, y los traces no lo prueban. Los otros 14 son 6 hallazgos de retransmisión TCP, que la primera campaña no tuvo, 5 previsiones de que el sistema de archivos raíz se llenará y 3 hallazgos de uso de swap. El sistema de archivos raíz estuvo casi lleno durante todas las ejecuciones, pero las condiciones conocidas nombran `fs.used_percent` y `fs.inodes_used_percent` y no la previsión de `fs.avail_bytes`, así que esas 5 cuentan en contra del agente aunque la condición era real.
- **Los datos no dicen si el detector empeoró.** Los intervalos de las dos campañas se solapan, de 222 a 498 falsas alarmas por día y de 0,36 a 0,55 de precisión. El código de B1 no cambió y sus alertas pasaron de 229 a 531. B1 también lee las series de stall que ahora contiene el trace, así que ese aumento solo muestra que las dos campañas no se hicieron en las mismas condiciones.

### Qué no muestra la segunda campaña {#what-the-second-campaign-does-not-show}

Es el mismo host, los mismos dos fallos y cinco ejecuciones de cada uno. La regla se cambió después de que la primera campaña mostrara el retraso, así que los diez fallos de la primera campaña fueron datos de desarrollo para ese cambio. La segunda campaña lo comprueba con ejecuciones nuevas, y aun así no es una prueba de él. El retraso es un número de lecturas, seis, así que con el intervalo por defecto de diez segundos sería diez veces más largo que con el segundo de estas ejecuciones. La máquina estaba en uso durante las ejecuciones, lo que hace que la tasa de falsas alarmas sea una propiedad de la máquina y del detector juntos. El protocolo cuenta los hallazgos emitidos, y una perturbación que emite hallazgos de memoria, almacenamiento y CPU cuenta una vez por cada uno.

Todavía sin hacer: repetir la campaña en un host sin otro trabajo y contar incidentes y no hallazgos.

## Qué no está construido {#what-is-not-built}

- La puntuación por incidente, de modo que una perturbación cuente una vez.
- El orquestador de inyección de fallos y su catálogo. Los scripts inyectan cuatro fallos, y la línea de tiempo de cualquier otro fallo se escribe a mano.
- B2, el baseline estacional, y de B3 a B7.
- Las métricas de diagnóstico, calibración, costo y estabilidad.
- Un generador de informes que reúne ejecuciones, detectores y tablas. `evaluate` imprime un detector a la vez.

## Mantener coherentes los dos lenguajes {#keeping-the-two-languages-honest}

El trace lo escribe Rust y lo lee Python. Un golden file, `crates/agent/tests/fixtures/trace-v1.jsonl`, lo produce el escritor de Rust, y una prueba de Rust falla cuando cambian sus bytes. Las pruebas de Python leen el mismo archivo. Un cambio del formato rompe por tanto las dos suites, y la solución es subir la versión del esquema y regenerar el archivo con `SYSORA_UPDATE_GOLDEN=1`.
