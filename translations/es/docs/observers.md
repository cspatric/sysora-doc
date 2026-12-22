# Observadores {#observers}

Un observador es cualquier cosa que vigila las series de un host e informa hallazgos. Los detectores estadísticos y los modelos pequeños son de la misma clase: implementan un solo trait, se ejecutan en un único pipeline e informan mediante los mismos hallazgos, incidentes y sinks. La decisión y sus trade-offs están en el [ADR 0007](adr/0007-models-and-detectors-as-observers.md).

Esta página es para quien quiere agregar un detector, entregar un modelo o entender qué hace el agente con ellos. Para las claves que configuran los detectores integrados, consulta [configuration.md](configuration.md).

## Dónde encajan los observadores en una ronda {#where-observers-sit-in-a-round}

En cada ronda, el agente recolecta muestras, las almacena y entrega la ronda al pipeline. El pipeline ejecuta cada observador en un orden fijo: los detectores de umbral, de previsión, de anomalía y de cambio, luego los modelos en el orden del manifiesto y, por último, cualquier observador que agregue un programa que incorpora el agente. El diagrama de la ronda completa está en [architecture.md](architecture.md#the-agent-round).

## El trait Observer {#the-observer-trait}

```rust
pub trait Observer: Send {
    fn name(&self) -> &str;

    fn observe(&mut self, update: &Update<'_>, output: &mut Output);
}

pub struct Update<'a> {
    pub at: Timestamp,
    pub samples: &'a [Sample],
    pub store: &'a SeriesStore,
    pub max_age: Duration,
}
```

- `name` identifica al observador en el archivo de estado y en los logs.
- `observe` se ejecuta una vez por ronda. El observador es `&mut self`, así que conserva su propio estado entre rondas.
- `Update::at` es el instante de la ronda. `Update::samples` son las muestras recolectadas en esta ronda, incluidos los signos vitales del propio agente. `Update::store` es todo el historial acotado, que ya contiene las muestras de esta ronda. `Update::max_age` es la antigüedad máxima que puede tener el punto más reciente de una serie antes de contar como desactualizado. `Update::new` lo fija en cero, con lo que solo acepta puntos de la ronda actual, y el agente lo fija en un intervalo y medio.
- `Output` es donde escribe un observador. `output.finding(finding)` informa un hallazgo. `output.sample(sample)` publica una serie derivada, como hace un modelo con su puntuación. `output.fault(message)` informa que el observador no pudo hacer su trabajo en esta ronda, sin detenerlo.

Las muestras que un observador escribe en `Output` entran en el almacén después de que el pipeline se ejecuta, así que los observadores las ven a partir de la ronda siguiente.

## Agregar un detector {#adding-a-detector}

Hay tres maneras, de la más ligera a la más pesada.

### Con una regla {#with-a-rule}

Si un detector de umbral, de previsión, de anomalía o de cambio responde a la pregunta, agrega una regla a la configuración. No hace falta código. Consulta [Escribir reglas personalizadas](configuration.md#writing-custom-rules).

### Con un observador en un programa que incorpora el agente {#with-an-observer-in-an-embedding-program}

Un programa que incorpora el agente implementa `Observer` y lo registra con `AgentBuilder::observer`. El observador se ejecuta después de los integrados, y se planifica, se aísla, se informa en el archivo de estado y se agrupa en incidentes igual que ellos. `crates/agent/examples/custom_observer.rs` es un programa completo, y se ejecuta con `cargo run -p sysora-agent --example custom_observer -- 80`. El observador que contiene, tomado de ese archivo:

```rust
impl Observer for MemoryCeiling {
    fn name(&self) -> &'static str {
        "memory-ceiling"
    }

    fn observe(&mut self, update: &Update<'_>, output: &mut Output) {
        let Some(sample) = update.samples.iter().find(|sample| sample.metric.name() == METRIC)
        else {
            return;
        };
        let above = sample.value > self.ceiling;
        match (above, self.exceeded) {
            (true, false) => output.finding(self.finding(update, sample.value, Phase::Raised)),
            (false, true) => output.finding(self.finding(update, sample.value, Phase::Cleared)),
            _ => {}
        }
        self.exceeded = above;
    }
}
```

y el registro:

```rust
let mut agent =
    Agent::builder(config).sink(Console).observer(MemoryCeiling::new(ceiling)).build()?;
```

### Como detector integrado {#as-a-built-in-detector}

Agrega un módulo a `crates/observers` con el observador y un tipo de regla. El tipo de regla deriva `Deserialize` con `deny_unknown_fields` e implementa `Rule`, cuyo método `validate` rechaza los valores incorrectos. Agrega una sección para él en `ObserversConfig` e incluye el observador en `ObserversConfig::pipeline`. Un detector que vigila muchas series debería guardar su estado en un `Episodes`, que le da la histéresis que se describe más abajo.

Un observador informa un estado, no un evento. Un buen observador emite `Raised` cuando empieza una condición, `Updated` cuando cambia su severidad y `Cleared` cuando termina, y no emite nada entre una cosa y otra. El pipeline recuerda los hallazgos abiertos de cada observador, y así es como puede cerrarlos si el observador se desactiva.

## Hallazgos y su ciclo de vida {#findings-and-their-lifecycle}

Un hallazgo dice que algo de una serie necesita atención.

| Campo | Significado |
| --- | --- |
| `at` | Instante de la ronda, en milisegundos Unix. |
| `observer` | Qué observador lo produjo: `threshold`, `forecast`, `anomaly`, `shift`, `model` o un nombre personalizado. |
| `rule` | El id de la regla, o el id del modelo en el caso de un modelo. |
| `domain` | `memory`, `cpu`, `storage`, `network`, `kernel`, `container`, `agent` u `other`. |
| `severity` | `info`, `warning` o `critical`. |
| `phase` | `raised`, `updated` o `cleared`. |
| `metric`, `labels` | La serie a la que se refiere el hallazgo. |
| `summary` | Una frase para una persona. |
| `evidence` | Los números que respaldan el hallazgo, como `value` y `threshold`, en un mapa de nombre a número. |
| `windows` | La ventana de cada serie en la que se apoya el veredicto, que se omite cuando no hay ninguna. Cada entrada nombra la serie (`metric` y `labels`), el instante de su primer y de su último punto (`from` y `to`, en milisegundos Unix) y el número de `points`. |

Una regla de umbral lee un punto, o dos para un delta. Una regla de previsión, de anomalía o de cambio lee toda la ventana que ajusta o compara, y un modelo enumera una ventana por serie de entrada, en el orden de sus features. Una ventana nunca cruza una interrupción de su serie. Cuando un reinicio de contador o un salto del reloj cortó la serie y se dejaron fuera puntos más antiguos, la ventana lleva `bounded_by`, con el `at` y el `reason` de esa interrupción, para que el lector pueda saber que no se usó el historial anterior. Un hallazgo que se cierra porque su serie dejó de informar no tiene ventana, porque no se evaluó nada. Las ventanas dicen de dónde salió el veredicto. No dicen que las entradas estuvieran sanas, y un hallazgo todavía no enumera una entrada cuyo recolector estaba degradado o denegado.

La identidad de un hallazgo es `observer/rule/series`, por ejemplo `threshold/storage.filesystem_full/fs.used_percent{device="/dev/vda1",fstype="ext4",mount="/"}`. Una regla sobre una métrica con etiquetas mantiene un hallazgo por serie.

```mermaid
stateDiagram-v2
  [*] --> Quiet
  Quiet --> Active: disparado tras raise_after rondas
  Active --> Active: actualizado cuando cambia la severidad
  Active --> Quiet: cerrado tras clear_after rondas tranquilas
  Active --> Quiet: cerrado cuando la serie deja de informar
```

### La histéresis cuenta rondas {#hysteresis-counts-rounds}

Una condición tiene que mantenerse durante varias rondas antes de que aparezca un hallazgo, y tiene que haber desaparecido durante varias rondas antes de que se cierre. Así se evita que una sola ronda ruidosa dispare y cierre una alerta. Los conteos se miden en rondas, no en segundos: con el intervalo por defecto de 10 segundos, `raise_after = 3` equivale a treinta segundos.

- **Disparar.** La condición debe mantenerse durante `raise_after` rondas consecutivas. Una ronda tranquila reinicia la cuenta.
- **Elevar.** Una severidad mayor se informa de inmediato, como `updated`.
- **Reducir.** Una severidad menor debe mantenerse durante `clear_after` rondas consecutivas antes de informarse, como `updated`.
- **Cerrar.** La condición debe estar ausente durante `clear_after` rondas consecutivas. El hallazgo `cleared` lleva la última severidad informada.
- **Desaparecer.** Si la serie deja de informar y sale del almacén, su hallazgo se cierra de inmediato con el resumen "stopped reporting".

Un ejemplo con `raise_after = 3` y `clear_after = 3`:

| Ronda | Observado | Registro |
| --- | --- | --- |
| 1 | aviso | ninguno, 1 de 3 |
| 2 | aviso | ninguno, 2 de 3 |
| 3 | aviso | `raised`, aviso |
| 4 | crítico | `updated`, crítico |
| 5 | aviso | ninguno, 1 de 3 |
| 6 | aviso | ninguno, 2 de 3 |
| 7 | aviso | `updated`, aviso |
| 8 | tranquilo | ninguno, 1 de 3 |
| 9 | tranquilo | ninguno, 2 de 3 |
| 10 | tranquilo | `cleared`, aviso |

Un observador de modelo usa conteos fijos: disparar tras 2 rondas y cerrar tras 3.

### Datos ausentes y series cortas {#missing-and-short-data}

Una ronda tranquila y una ronda sin datos son cosas distintas, y los detectores las mantienen separadas. Cada serie que mira una regla termina en uno de tres resultados.

| Resultado | Cuándo | Efecto sobre el episodio |
| --- | --- | --- |
| Evaluado | El punto más reciente no es más antiguo que `max_age` (un intervalo y medio en el agente), y hay suficientes puntos desde la última interrupción | Cuenta como observado o tranquilo, como arriba |
| Insuficiente | La serie tiene menos puntos de los que necesita la regla desde que empezó o desde su última interrupción | El episodio se congela |
| No disponible | El punto más reciente es más antiguo que `max_age`, o el modelo falló | El episodio se congela |

Un episodio congelado no se dispara, ni se reduce ni se cierra, y su cuenta para disparar ni avanza ni se reinicia. Por eso un recolector detenido o un reinicio de contador no pueden cerrar un hallazgo real, y los datos desactualizados no pueden disparar uno. Si la serie nunca vuelve, sale del almacén tras `store.stale_after` y el hallazgo se cierra como "stopped reporting". Una tendencia cuyo ajuste es demasiado débil para una previsión cuenta como evaluada, porque el observador sí la juzgó. El observador de modelo congela su episodio de la misma manera y no publica ninguna puntuación cuando a una feature le falta una ventana completa.

El pipeline suma los resultados por observador, y `sysora status` los muestra como `EVALUATED`, `INSUFFICIENT` y `UNAVAILABLE`.

## Incidentes y cooldown {#incidents-and-cooldown}

El `IncidentTracker` agrupa los hallazgos de un dominio en un incidente, de modo que un nodo que se queda sin memoria produce un incidente y no una alerta por síntoma.

- Un incidente se abre cuando un hallazgo de al menos `min_severity` se dispara o se actualiza en un dominio que no tiene ninguno abierto. Hay como máximo un incidente abierto por dominio.
- Los hallazgos de ese dominio se unen al incidente como miembros. La severidad del incidente es la mayor severidad entre sus miembros activos, y `peak_severity` es la mayor que alcanzó alguna vez.
- Pasa a `updated` cuando un miembro se une, cambia de severidad o se cierra.
- Pasa a `resolved` cuando todos los miembros están cerrados y el dominio se mantuvo tranquilo durante `cooldown`. Un hallazgo que vuelve antes de eso se une al mismo incidente, de modo que una condición oscilante no abre un incidente nuevo cada vez.
- Un miembro cuenta sus regresos. `since` es cuándo se unió por primera vez, `occurrences` es cuántas veces se disparó, empezando en 1, y `last_raised_at` es cuándo se disparó por última vez. Un registro de un agente que no los escribió se lee como una ocurrencia disparada en `since`.
- Su id es el dominio y la hora de apertura, por ejemplo `storage-1760000000000`.

`observers.incidents` en la configuración define `cooldown`, `min_severity` y `max_members`.

Una condición que vuelve a intervalos regulares abre un incidente cada vez, cuando su período es más largo que `cooldown`. En un host grabado, un job programado llevó un contenedor por encima de su límite de memoria cada diez minutos durante 27 horas, y el agente abrió y resolvió 122 incidentes del dominio de memoria y 122 del dominio de contenedor, cada uno de ellos con una duración de tres minutos. Define `cooldown` por encima del período, `"15m"` en ese caso, y la misma condición sigue siendo un solo incidente mientras siga volviendo. El miembro muestra cuántas veces se disparó, y el incidente se resuelve tras el primer tramo tranquilo más largo que el cooldown, como la noche.

## Registros {#records}

El agente escribe los hallazgos y los cambios de incidentes como líneas JSON. Cada línea tiene un campo `record`, `finding` o `incident`, y un `resource` que dice de dónde vino, de modo que un pipeline de logs pueda enrutar por proveedor de nube, nodo o pod. `at` está en milisegundos Unix. Los valores de abajo son ejemplos.

Todo registro lleva además un encabezado, aplanado dentro del objeto, para que un consumidor pueda detectar huecos:

- `schema` es la versión del esquema del registro, 2 por ahora. Un registro sin él se lee como esquema 1. Se puede agregar un campo sin cambiar el número, así que un lector ignora los campos que no conoce, como hace `sysora-ml`. El número cambia cuando se elimina un campo o cambia su significado.
- `boot_id` es nuevo en cada ejecución del agente. Se construye a partir de la hora de inicio, el id del proceso y un contador, y no es un UUID.
- `seq` empieza en 1 en cada ejecución y cuenta juntos los hallazgos y los eventos de incidente. Un salto significa registros faltantes, una caída a 1 con un `boot_id` nuevo significa un reinicio, y un par repetido significa un replay.

Los ejemplos de abajo omiten el encabezado por el ancho. Una línea real empieza con `{"record":"finding","schema":2,"boot_id":"19b2f0c8a40-3a7f-0","seq":41,`.

```json
{"record":"finding","resource":{"host.name":"node-1","service.name":"sysora-agent","service.version":"0.1.0-dev","virtualization":"virtual"},"at":1760000000000,"observer":"threshold","rule":"storage.filesystem_full","domain":"storage","severity":"critical","phase":"raised","metric":"fs.used_percent","labels":{"device":"/dev/vda1","fstype":"ext4","mount":"/"},"summary":"Filesystem is nearly full: fs.used_percent{device=\"/dev/vda1\",fstype=\"ext4\",mount=\"/\"} is 96.2 (above 95)","evidence":{"threshold":95.0,"value":96.2},"windows":[{"metric":"fs.used_percent","labels":{"device":"/dev/vda1","fstype":"ext4","mount":"/"},"from":1760000000000,"to":1760000000000,"points":1}]}
```

Un registro de incidente lleva el incidente completo con sus miembros. `change` es `opened`, `updated` o `resolved`.

```json
{"record":"incident","resource":{"host.name":"node-1","service.name":"sysora-agent","service.version":"0.1.0-dev","virtualization":"virtual"},"change":"opened","incident":{"id":"storage-1760000000000","domain":"storage","severity":"critical","peak_severity":"critical","opened_at":1760000000000,"updated_at":1760000000000,"resolved_at":null,"members":[{"finding":"threshold/storage.filesystem_full/fs.used_percent{device=\"/dev/vda1\",fstype=\"ext4\",mount=\"/\"}","rule":"storage.filesystem_full","metric":"fs.used_percent","labels":{"device":"/dev/vda1","fstype":"ext4","mount":"/"},"severity":"critical","summary":"Filesystem is nearly full: fs.used_percent{device=\"/dev/vda1\",fstype=\"ext4\",mount=\"/\"} is 96.2 (above 95)","since":1760000000000,"cleared_at":null,"occurrences":1,"last_raised_at":1760000000000}]}}
```

El mapa `resource` contiene `service.name`, `service.version` y `host.name`, y las claves que encontró la detección del entorno: `cloud.provider`, `cloud.instance_id`, `orchestrator`, `container.runtime`, `virtualization`, `k8s.namespace` y `k8s.pod`.

## Aislamiento de fallos {#fault-isolation}

Un observador defectuoso no debe tumbar el agente, y el host tiene que seguir siendo observado.

- El pipeline ejecuta cada observador dentro de una protección contra panics. Un panic se captura, se registra como un fallo con su mensaje, se cuenta en `agent.observer_faults_total` y se escribe en el log como una advertencia. La ronda continúa con los demás observadores.
- Tres panics seguidos desactivan el observador por el resto del proceso. Sus hallazgos abiertos se cierran con el resumen `<rule>: observer disabled after repeated faults`, `agent.observers_disabled` lo cuenta, y el archivo de estado lo muestra como `disabled`. Una ronda en la que el observador retorna con normalidad reinicia la cuenta.
- Un fallo leve es `output.fault(message)`. Se registra y se cuenta como un panic, pero no cuenta para los tres, y el observador sigue funcionando. Un modelo que devuelve un error lo usa.
- Una regla por defecto sobre cada uno de estos contadores dispara un hallazgo `agent`, de modo que un observador defectuoso es visible en los mismos registros que todo lo demás.

Lo que no está aislado: un observador que nunca retorna bloquea el bucle único. Un observador lento alarga la ronda, lo que muestra `agent.tick_duration_seconds` y vigila la regla por defecto `agent.slow_rounds`, y uno que nunca retorna impide que se actualice el archivo de estado, así que `sysora health` empieza a fallar. El aislamiento también depende de que los panics desenrollen la pila, así que una compilación con `panic = "abort"` lo perdería.

## El paquete de modelos {#the-model-pack}

Un modelo llega al agente solo mediante un **paquete de modelos**: un directorio con un `manifest.toml` y un archivo `.safetensors` por modelo. El agente abre el paquete en `models.dir`, comprueba cada modelo con su digest SHA-256, carga los que caben en `models.memory_budget_mb` y agrega un observador por cada modelo cargado. El formato, de [crates/models/README.md](../crates/models/README.md#pack-format):

```toml
schema = 1
name = "sysora-nano"
version = "0.1.0"

[[model]]
id = "nano-memory"
tier = "nano"
domain = "memory"
file = "nano-memory.safetensors"
sha256 = "<64 hex characters>"
architecture = "mlp"
activations = ["relu", "relu", "sigmoid"]
license = "Apache-2.0"
thresholds = { warning = 0.7, critical = 0.9 }

[model.input]
window = 12
interval_ms = 10000

[[model.input.features]]
series = "mem.used_percent"
mean = 55.0
std = 20.0

[[model.input.features]]
series = "pressure.some_avg10"
labels = { resource = "memory" }
mean = 1.0
std = 3.0
```

- El archivo de pesos es un archivo `safetensors` con tensores `f32` `layers.{i}.weight` de forma `[outputs, inputs]` y `layers.{i}.bias` de forma `[outputs]`, un par por cada entrada de `activations`. Este es el layout de `torch.nn.Linear`, así que una red entrenada se exporta directamente.
- La entrada de la red son las features en el orden listado, cada una aportando sus `window` valores más recientes, del más antiguo al más nuevo, normalizados como `(value - mean) / std` y recortados a más o menos 10. La longitud de la entrada debe ser igual a `window * features`.
- La salida de la red es una única puntuación de riesgo en `[0, 1]`. `thresholds` la convierten en hallazgos de aviso y críticos.
- `interval_ms` es opcional. Es el tiempo entre dos lecturas, en milisegundos, que es el intervalo con el que se entrenó el modelo. Cuando está definido, el agente rechaza el modelo a menos que `agent.interval` sea el mismo número de milisegundos, y en un replay el intervalo es el del trace. Un modelo sin él se carga con cualquier intervalo. `sysora-ml train` siempre lo escribe, a partir de los traces. Un agente que no conoce la clave la ignora, como hace con cualquier clave desconocida.
- `file` debe ser un nombre de archivo simple. Se rechaza un manifiesto que nombre una ruta, un directorio padre o una ruta absoluta.
- Las claves desconocidas se ignoran para que los paquetes más nuevos todavía se puedan abrir en agentes más antiguos. Las arquitecturas desconocidas se rechazan por modelo, no por paquete.

El manifiesto agrega algunos detalles que el formato deja implícitos:

- `tier` es `nano`, `predictor`, `embedding` o `verifier`. `domain` es texto libre. `memory`, `cpu`, `storage` (también `disk` y `filesystem`), `network`, `kernel`, `container` (también `cgroup`) y `agent` se corresponden con los dominios de los hallazgos, y cualquier otra cosa es `other`. `source` es una cadena opcional.
- Una feature nombra una serie con exactitud: el nombre de la métrica y el conjunto completo de etiquetas. `series = "pressure.some_avg10"` con `labels = { resource = "memory" }` es una serie, y sin las etiquetas no coincidiría con nada.
- Los umbrales deben cumplir `0 < warning <= critical <= 1`. La puntuación se compara con `>=`.
- `mean` y `std` deben ser finitos, y `std` mayor que 0.
- Los modelos se cargan en el orden del manifiesto, así que lista primero el más importante. Los megabytes del presupuesto son MiB, y el presupuesto cuenta la red cargada, no los buffers que asigna una predicción.
- Solo existe `architecture = "mlp"`. Las activaciones son `relu`, `tanh`, `sigmoid` e `identity`. Una red debe producir exactamente una salida.

### Qué se rechaza {#what-gets-rejected}

Un directorio sin `manifest.toml` no es un paquete. El agente lo registra en el nivel info y funciona sin modelos, `sysora models list` dice que no hay paquete y termina con éxito, y `sysora doctor` lo reporta como información. Un problema en el manifiesto rechaza todo el paquete: un manifiesto que no se puede leer, un error de TOML, un `schema` distinto de 1, un id de modelo vacío o duplicado, un `file` que no es un nombre de archivo simple, un digest mal formado, una especificación de entrada inválida, lo que incluye un `interval_ms` igual a cero, o umbrales fuera de rango. Cualquier otra cosa rechaza solo el modelo en cuestión, con un motivo, y los demás modelos se cargan igual.

| Motivo para rechazar un modelo | Significado |
| --- | --- |
| the weight file is missing | El archivo que nombra `file` no está en el directorio. |
| the weight file cannot be read | Un error de E/S distinto de no encontrado. |
| the digest does not match | El SHA-256 del archivo difiere de `sha256`. Se comprueba antes de analizar cualquier peso. |
| architecture is not supported | `architecture` no es `mlp`. |
| the weights are invalid | El archivo no es un safetensors válido, falta un tensor, un tensor tiene un dtype distinto de `f32` o una forma incorrecta, un peso o un bias no es finito, una capa tiene una dimensión igual a cero o no recibe tantas entradas como produce la capa anterior, el archivo contiene más capas que `activations`, o el manifiesto no lista ninguna activación. |
| the network takes N inputs but the manifest describes M | La primera capa no coincide con `window * features`. |
| the network produces N outputs | Una puntuación necesita exactamente una. |
| it was trained on readings N ms apart but the agent samples every M ms | `interval_ms` no es `agent.interval`. Una ventana de lecturas tomadas a otro ritmo es una entrada distinta, así que el modelo se rechaza y los observadores estadísticos siguen adelante. |
| it needs N bytes but only M remain in the memory budget | El modelo no cabe. N es el tamaño del archivo cuando se rechaza antes de leerlo, lo que ocurre cuando supera lo que queda en más de 64 KiB, y el tamaño de la red cargada en caso contrario. |

En todos los casos el agente sigue funcionando con sus observadores estadísticos. Un modelo que el loader rechaza aparece en `sysora models list`, en `sysora models verify`, en el archivo de estado y en `agent.models_rejected`, y la regla por defecto `agent.models_rejected` dispara un hallazgo para él. Un paquete cuyo manifiesto es inválido no carga nada y no cuenta nada, así que esa regla se mantiene en silencio. Es `invalid` en el archivo de estado, que `sysora status` imprime como `invalid pack at <dir>: <error>`. También es un fallo en `sysora doctor`, un código de salida 1 en `sysora models list` y en `sysora models verify`, y una advertencia en el log.

El formato, el loader, la verificación y el observador están implementados y probados con pesos sintéticos. El primer paquete entrenado, `sysora-trained`, tres modelos Nano con evidencia solo del Lab, se distribuye con los paquetes de npm, los tarballs de release y la imagen de contenedor desde `0.1.0-alpha.3` ([su ficha](../models/sysora-trained/README.md)). El agente lee `models.dir` y, cuando se deja en su valor por defecto y no existe, `share/sysora/models` bajo el prefijo de su ejecutable ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)).

## La serie `model.score` {#the-modelscore-series}

Un modelo cargado se convierte en un `ModelObserver`. En cada ronda reúne los `window` puntos más recientes de la serie de cada feature. Si alguna feature tiene menos de `window` puntos, no hace nada: nunca adivina a partir de datos parciales. En caso contrario, los normaliza, ejecuta la red y publica el resultado.

- La puntuación es la serie `model.score`, un gauge con la unidad `ratio` y la etiqueta `model` definida como el id del modelo. Se limita a `[0, 1]`. Una red que falla o produce un valor que no es finito produce un fallo leve y ninguna puntuación.
- La puntuación se compara con los `thresholds` del manifiesto: igual o por encima de `critical` es crítico, igual o por encima de `warning` es un aviso. Luego pasa por la histéresis, con disparo tras 2 rondas y cierre tras 3, como cualquier otra serie.
- El hallazgo tiene `observer` definido como `model`, `rule` definido como el id del modelo y el sujeto `model.score{model="<id>"}`. Su evidencia contiene `score`, `warning` y `critical`, y sus ventanas nombran los puntos de cada serie de entrada que leyó la red. En el archivo de estado el observador se llama `model:<id>`.
- La puntuación es una serie como cualquier otra, guardada en el almacén. Una regla de umbral, de previsión, de anomalía o de cambio puede vigilarla, como en [Vigilar la puntuación de un modelo](configuration.md#watching-a-model-score).

## Cómo se entrena y se exporta un modelo {#how-a-model-is-trained-and-exported}

Un modelo llega a un paquete en estos pasos. El paquete `sysora-ml` implementa los pasos 2 a 6 para un perceptrón pequeño, con los límites que se listan en [entrenamiento](training.md#what-the-pipeline-does-not-show). El paquete `sysora-trained` se hizo de esta manera.

1. **Formular la pregunta.** Un modelo, un dominio, una puntuación en `[0, 1]` para una pregunta como "¿el comportamiento de la memoria es anormal?".
2. **Recolectar ventanas etiquetadas.** Graba ejecuciones con el [grabador](recording.md) mientras se inyecta un fallo, o en un host que tenga incidentes reales. `sysora-ml train` reproduce cada trace por las reglas de ventana del agente y etiqueta cada ventana con una de dos [reglas](training.md#labels): un nivel que una serie alcanza dentro de un horizonte, o la línea de tiempo de fallos de la ejecución. El Lab existe como dos scripts que inyectan cuatro fallos ([hacer una ejecución](evaluation.md#making-a-run)). El Lab aislado y los datasets curados están planeados para la v0.2 en la [hoja de ruta](roadmap.md), y todavía no existen.
3. **Elegir las features y la normalización.** Las series y las etiquetas son las opciones `--feature` y la `window` es `--window`. La `mean` y la `std` de cada feature se calculan solo en las ejecuciones de entrenamiento, y el agente recorta el valor normalizado a ±10, como hace el trainer.
4. **Entrenar una red pequeña.** Un perceptrón multicapa con capas ocultas relu o tanh, que termina en una única salida con una sigmoide, entrenado con numpy, con ejecuciones completas reservadas para validación y prueba. No hace falta nada más para entrenarlo, y numpy es un extra opcional.
5. **Comparar con los baselines.** El informe puntúa el modelo sobre las ejecuciones reservadas junto a dos baselines que no necesitan entrenamiento, el último valor y la tendencia, y avisa cuando el modelo no supera al mejor de los dos. Esa es la condición del [ADR 0006](adr/0006-ship-small-models-with-the-install.md) y la pregunta de investigación de [vision.md](vision.md). Superar los baselines con los datos de un solo host no es lo mismo que superar a los observadores estadísticos del agente en una flota, y el [informe](training.md#the-report) dice lo que no puede mostrar.
6. **Exportar y verificar.** El trainer escribe los tensores con el layout de arriba, construye el manifiesto con sus digests y comprueba el paquete. El paquete `sysora-ml` serializa safetensors `f32` de forma determinista, contiene un perceptrón de referencia, construye y verifica paquetes, y tiene una prueba de contrato que hace que el loader de Rust y el lado de Python coincidan en los mismos bytes, dentro de `1e-5`. Esa prueba cubre un paquete fijo y no cada paquete que se entrena.

El lado de Python es una herramienta para paquetes y para este entrenamiento. Las herramientas de paquetes no tienen dependencias de runtime, y el entrenamiento agrega numpy. El repositorio no contiene ningún dataset, sus únicos pesos entrenados son los del paquete en `models/sysora-trained`, y `ml/` es el único lugar donde se usa Python. `python -m sysora_ml verify <pack>` y `sysora models verify` comprueban los mismos digests desde los dos lados.

La instalación de un paquete se describe en [deployment.md](deployment.md#installing-a-model-pack).
