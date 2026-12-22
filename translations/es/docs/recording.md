# Grabación y replay {#recording-and-replay}

El grabador escribe en un archivo la entrada del análisis de cada ronda. `sysora replay` vuelve a pasar ese archivo por los mismos observadores e imprime lo que habrían reportado. Toda afirmación posterior del [plan de investigación](research-plan.md), sobre un detector, un baseline o un modelo, tiene que comprobarse con datos que alguien pueda volver a ejecutar, y de aquí salen esos datos. Esta página describe lo que existe. Es el [experimento E0](research-plan.md#e0-recorder-replay-and-baselines) con su primera parte construida.

## Qué contiene un trace {#what-a-trace-holds}

Un trace contiene, por cada ronda, las muestras que los recolectores y los signos vitales del propio agente ponen en el almacén de series, y las interrupciones de serie que los recolectores informaron, como un contador que se reinició. Las muestras incluyen las series `agent.*` del propio agente, porque también son entradas de las reglas. La serie `model.score`, que publican los observadores de modelos, también va al almacén, pero no se graba: un replay la calcula de nuevo a partir de las muestras.

No contiene los registros. Los escriben los sinks, y un replay los produce de nuevo. Tampoco contiene los archivos en bruto de `/proc`, así que un replay no puede probar un cambio en un recolector. Prueba todo lo que viene después de los recolectores: las reglas, los detectores, la agrupación de incidentes y el paquete de modelos.

Un trace todavía no tiene eventos de entidad, porque el agente no recolecta ninguno.

## Activar el grabador {#turning-it-on}

El grabador está desactivado por defecto. Agrega una tabla `recorder` a `sysora.toml`:

```toml
[recorder]
enabled = true
path = "/var/lib/sysora/trace.jsonl"
max_bytes = 67108864
keep = 3
```

Las claves están en la [referencia de configuración](configuration.md#recorder). Cada ejecución empieza un archivo nuevo, y el archivo de la ejecución anterior se rota a `trace.jsonl.1`. `sysora status` muestra las rondas escritas, el tamaño y los errores.

Cuando el grabador no puede escribir, el fallo se cuenta, se registra una vez en el log y se reintenta en la ronda siguiente. Nunca detiene al agente.

### Cuánto cuesta {#what-it-costs}

| Qué | Medido | Condiciones |
| --- | --- | --- |
| Tiempo para codificar y escribir una ronda | 23 microsegundos | 150 series, build de release, una máquina de desarrollo. Con el intervalo por defecto de 10 segundos, eso es el 0,0002% de un núcleo |
| Tamaño de una ronda | 2,2 kilobytes en una ejecución real, 2,8 en la sintética | 130 series en un host real, 150 en la sintética |
| Tamaño por día con el intervalo por defecto | unos 19 megabytes | 8640 rondas de 2,2 kilobytes. Los límites por defecto conservan hasta 256 megabytes, lo que equivale a entre 10 y 14 días, según qué tan lleno esté el archivo actual |

Dos ejecuciones del agente de 60 rondas con un intervalo de un segundo, una con el grabador y otra sin él, usaron 0,22 y 0,20 segundos de CPU y un pico de 5,8 y 5,9 MiB de memoria residente. El reloj avanza en centésimas de segundo y las ejecuciones son cortas, así que léelo como "ninguna diferencia que esta medición pueda ver". Por tanto, la meta de 0,1% de un núcleo y 4 MiB se cumple en cuanto al tiempo, con un amplio margen, y no se ha comprobado en cuanto a la memoria con una medición capaz de mostrar unos cientos de kilobytes.

La verificación de tiempo es una prueba ignorada: `cargo test --release -p sysora-agent --test recorder_cost -- --ignored --nocapture`.

### Privacidad {#privacy}

Un trace contiene los valores de las etiquetas de cada serie: puntos de montaje, nombres de dispositivos, interfaces de red, rutas de cgroup y los atributos de recurso del host, entre ellos su nombre. Trata un trace como un log. Revísalo antes de compartirlo.

## Ejecutar el replay {#replaying}

```text
sysora replay /var/lib/sysora/trace.jsonl
```

El comando construye un agente a partir de la configuración, le entrega cada ronda del trace e imprime los hallazgos y los eventos de incidente. La salida se ve así:

```text
TIME                  RECORD    PHASE   SEVERITY  DOMAIN   WHAT                     SUMMARY
2026-12-14 13:31:34Z  finding   raised  critical  storage  storage.filesystem_full  Filesystem is nearly full: fs.used_percent{device="/dev/sda1",fstype="ext4",mount="/data"} is 99.69 (above 95)
2026-12-14 13:31:34Z  incident  opened  critical  storage  storage-1797255094909    1 active findings

replayed 61 rounds from 2026-12-14 13:31:32Z to 2026-12-14 13:32:32Z
1 findings, 1 incident events, 0 series interruptions
```

Con `--format json`, los registros van a stdout como las líneas JSON que escribe un sink, y el resumen va a stderr, así que la salida se puede encadenar con un pipe.

- **La configuración decide qué se detecta.** Haz el replay del mismo trace con otro conjunto de reglas, otros umbrales u otro paquete de modelos para compararlos. Las reglas por defecto de una versión más nueva pueden dar otra respuesta sobre un trace antiguo, y ese es justamente el objetivo.
- **El trace decide el resto.** El replay toma del encabezado del trace el identificador de arranque, la hora de inicio, el recurso y el intervalo. Usa ese intervalo, porque un límite de actualidad de uno y medio intervalos significa otra cosa a 60 segundos que a uno.
- **La configuración se valida con el intervalo del trace.** El replay establece `agent.interval` con el intervalo del encabezado y después valida la configuración, así que `store.stale_after` debe ser al menos tres veces ese intervalo. `sysora config check` no puede conocer el intervalo de un trace. Un trace grabado con un intervalo de 5 minutos no se reproduce con el `store.stale_after` por defecto de 10 minutos: el comando termina con el código de salida 1 y el mensaje `store.stale_after must be at least three times agent.interval`. Aumenta `store.stale_after` en el archivo que pasas a `--config`.
- **No se leen las métricas del host.** Un replay no ejecuta ningún recolector ni abre ningún archivo de métricas. Aun así detecta el entorno, como lo hace un agente en ejecución, a partir de unos pocos archivos locales y variables de entorno, y el resultado no entra en su salida, porque el recurso viene del trace. Carga el paquete de modelos desde `models.dir` cuando `models.enabled` es true, así que el paquete de la máquina que hace el replay participa en el análisis. No escribe en ningún sink configurado, ni en un archivo de estado, ni en un trace, así que es seguro en la máquina que está grabando.

`sysora trace FILE` imprime el encabezado y cuenta las rondas, las series, los valores y las interrupciones de un trace, y avisa si el archivo termina en una línea truncada:

```text
trace          trace.jsonl
schema         1
written by     sysora 0.1.0-dev
run            1a274c05aad-1eedf-0, started 2026-12-14 13:31:32Z
interval       1s
rounds         61 from 2026-12-14 13:31:32Z to 2026-12-14 13:32:32Z
series         130
values         7736
interruptions  0
resource       host.name = node-1
resource       service.name = sysora-agent
resource       service.version = 0.1.0-dev
```

Desde Rust, `sysora_agent::replay(config, reader, sink)` hace lo mismo, y `Agent::replay` entrega una ronda a la vez.

### Qué se garantiza {#what-is-guaranteed}

Un trace reproducido con la configuración con la que se grabó da los registros que produjo el agente en ejecución: los mismos hallazgos, los mismos incidentes, el mismo identificador de arranque y los mismos números de secuencia. Hacer el replay de un trace tres veces da una salida idéntica byte a byte. Ambas están cubiertas por pruebas: `replaying_a_recorded_run_reproduces_its_records_exactly` y `replaying_three_times_gives_byte_identical_output` en `crates/agent/tests/recording.rs`.

La garantía se sostiene porque el análisis depende solo de las muestras, los tiempos y la configuración. Se rompería si un observador leyera el reloj o una fuente aleatoria, y son las pruebas las que lo detectarían.

## El formato {#the-format}

Un trace está formado por líneas JSON. Hay tres tipos de línea, que se distinguen por el campo `trace`.

```json
{"trace":"header","schema":1,"version":"0.1.0-dev","boot_id":"1a274c05aad-1eedf-0","started_at":1797255092910,"interval_ms":1000,"resource":{"host.name":"node-1","service.name":"sysora-agent","service.version":"0.1.0-dev"}}
{"trace":"series","id":0,"metric":"mem.used_percent","unit":"percent","kind":"gauge","labels":{}}
{"trace":"series","id":1,"metric":"fs.used_percent","unit":"percent","kind":"gauge","labels":{"device":"/dev/sda1","fstype":"ext4","mount":"/"}}
{"trace":"tick","at":1797255092910,"values":[[0,41.5],[1,97.35]]}
{"trace":"tick","at":1797255093910,"values":[[0,41.6],[1,97.35]],"interruptions":[{"metric":"net.rx_bytes_per_second","labels":{"interface":"eth0"},"reason":"counter_reset"}]}
```

- **Encabezado.** La primera línea de todo archivo: la versión del esquema, la versión del agente, el identificador de arranque, la hora de inicio en milisegundos Unix, el intervalo en milisegundos y el recurso.
- **Serie.** Declara una serie una sola vez y le da un número. Un tick se refiere a las series por número. Eso es lo que mantiene una ronda en unos dos kilobytes: sin él, cada valor repetiría el nombre, la unidad y las etiquetas. Una serie que aparece por primera vez más tarde se declara justo antes del tick que la usa.
- **Tick.** Uno por ronda. `at` es la hora de la ronda en milisegundos Unix, y todo valor que contiene lleva esa hora. `values` es una lista de pares `[series, value]`. `interruptions` está presente solo cuando la ronda tuvo alguna, e identifica la serie por métrica y etiquetas porque una serie interrumpida puede no tener valor en esa ronda.

Unas pocas reglas sostienen el formato:

- Un archivo es un **segmento**: las rondas de una ejecución, que empieza con un encabezado. Cuando un archivo fuera a pasar de `max_bytes`, el grabador lo rota y empieza el siguiente con un nuevo encabezado y declaraciones de series nuevas, de modo que cualquier archivo se pueda reproducir por sí solo, desde un almacén vacío. Una ejecución nueva siempre empieza un archivo nuevo.
- Un valor que no es finito no se escribe. El número de valores omitidos está en el estado. El almacén también lo habría rechazado.
- Un diccionario de más de 65.536 series se declara de nuevo desde el número 0. Un lector trata una línea de serie con un número ya conocido como una redefinición.
- Los valores de punto flotante se escriben en su forma exacta más corta, de modo que un valor se lee de vuelta con los mismos 64 bits.
- Un lector rechaza un esquema que no conoce, un número de serie no declarado y un segundo encabezado en un mismo archivo, e indica la línea de un registro dañado. Acepta una última línea cortada, que es lo que dejan un crash o un kill, y la informa.

Leer un trace desde Python, por ejemplo para el entrenamiento, no requiere nada más que la biblioteca estándar:

```python
import json

series = {}
rounds = []
with open("trace.jsonl") as handle:
    header = json.loads(handle.readline())
    for line in handle:
        entry = json.loads(line)
        if entry["trace"] == "series":
            series[entry["id"]] = (entry["metric"], tuple(sorted(entry["labels"].items())))
        elif entry["trace"] == "tick":
            rounds.append((entry["at"], {series[i]: v for i, v in entry["values"]}))
```

La decisión y las alternativas están en el [ADR 0016](adr/0016-traces-as-the-input-of-the-analysis.md).

## Lo que no está construido {#what-is-not-built}

El grabador y el replay son la primera parte de M8a. Todavía faltan estos elementos:

- el baseline B2 del [experimento E0](research-plan.md#e0-recorder-replay-and-baselines). B0 es `sysora replay` con `[models] enabled = false`, porque de otro modo un replay también ejecuta el paquete que trae la instalación, y B1 y el código de las métricas están en `sysora-ml` ([evaluar un detector](evaluation.md));
- el runner del Lab para el catálogo de fallos, del cual cuatro fallos tienen scripts, y el generador de informes;
- eventos de entidad en el trace, que esperan a la capa de entidades;
- compresión de los archivos rotados, y la firma o el hash de un trace;
- una medición de la velocidad del replay sobre un trace de varios días, y de la memoria del grabador con una herramienta capaz de ver unos cientos de kilobytes.

El grabador escribió los traces de las campañas del Lab, bajo fallos inyectados: ejecuciones de unos cinco minutos con un intervalo de un segundo en una laptop, y 80 ejecuciones de 14 minutos con un intervalo de diez segundos en cuatro máquinas virtuales. No se ha ejecutado durante días, y un disco lleno solo está cubierto por la prueba que escribe en `/dev/full`.
