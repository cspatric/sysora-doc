# Entrenamiento de un modelo {#training-a-model}

`sysora-ml train` convierte ejecuciones grabadas en un paquete de modelos y en un informe. Es la mitad de entrenamiento del camino que describe [Observadores](observers.md#how-a-model-is-trained-and-exported). El [grabador](recording.md) aporta los datos, esta página explica cómo se hace un modelo a partir de ellos, y [la evaluación de un detector](evaluation.md) juzga a un detector con ejecuciones que no ha visto. El código está en `ml/src/sysora_ml/training/` y su única dependencia es numpy.

No se publica ningún dataset. El pipeline se prueba con ejecuciones sintéticas, y [Una primera ejecución](#a-first-run) lo usó una vez con grabaciones de un host, donde mostró que el pipeline funciona desde un trace hasta un paquete que el agente carga y que un modelo de CPU no era mejor que un umbral. Una segunda ejecución, sobre 80 ejecuciones grabadas con el intervalo por defecto de diez segundos en cuatro máquinas virtuales del Lab, entrenó el paquete que se distribuye, `sysora-trained`, y [su ficha](../models/sysora-trained/README.md) da los datos, la selección y los resultados, con evidencia solo del Lab. El informe está hecho para avisar cuando un modelo no supera a un baseline simple, y solo un replay contra las reglas por defecto, en [evaluación de un detector](evaluation.md), muestra si un modelo encuentra algo que los observadores estadísticos pasan por alto.

## Qué necesitas {#what-you-need}

| Requisito | Detalle |
| --- | --- |
| Ejecuciones | Directorios que contienen, cada uno, un `trace.jsonl` y, para la etiqueta `faults`, un `timeline.toml`. [Grabación y replay](recording.md) produce el trace, y [qué es una ejecución](evaluation.md#what-a-run-is) describe la línea de tiempo. Todas las ejecuciones deben tener el mismo intervalo. |
| numpy | `uv sync --extra train` en `ml/`, o cualquier entorno donde `import numpy` funcione. Sin él, el comando imprime cómo instalarlo y termina con el código de salida 2. Los demás comandos de `sysora-ml` no lo necesitan. |
| Una licencia | `--license` no tiene valor por defecto. Quien entrena un modelo declara los términos de sus pesos. |

```console
$ cd ml
$ uv sync --extra train
$ uv run sysora-ml train --runs runs --out model \
    --id nano-memory --domain memory --license Apache-2.0 \
    --feature mem.used_percent \
    --feature 'pressure.some_avg10{resource="memory"}' \
    --window 30 \
    --label future-level --target mem.used_percent --level 90 --horizon 60s
```

`--runs` indica un directorio cuyos subdirectorios son las ejecuciones, y puede darse más de una vez. `--out` recibe `pack/`, que `sysora models install` acepta, y `report.json`. Un error en la entrada es una línea en el error estándar y el código de salida 2. Un archivo ausente, una ejecución desconocida, una opción en conflicto y una feature que nunca varía son todos de ese tipo.

| Opción | Por defecto | Significado |
| --- | --- | --- |
| `--runs DIR` | obligatorio | Un directorio de ejecuciones. Se puede repetir. |
| `--out DIR` | obligatorio | Recibe `DIR/pack` y `DIR/report.json`. |
| `--id`, `--domain`, `--license` | obligatorio | El id del modelo, el dominio de los hallazgos que emite y la licencia de los pesos. El dominio es uno de los del agente: `memory`, `cpu`, `storage`, `network`, `kernel`, `container`, `agent` u `other`. |
| `--tier` | `nano` | El nivel escrito en el manifiesto. |
| `--pack-name`, `--pack-version` | el `--id`, `0.1.0` | El nombre y la versión del paquete en su manifiesto, que imprime `sysora models list`. |
| `--feature SERIES` | obligatorio | Una serie de entrada, como `mem.used_percent` o `pressure.some_avg10{resource="memory"}`. Se puede repetir. La primera es la que miran los baselines. |
| `--window N` | 30 | Puntos de cada serie que ve el modelo. |
| `--label` | obligatorio | `future-level` o `faults`. Consulta [Etiquetas](#labels). |
| `--target`, `--level`, `--horizon` | | La serie, el nivel y el tiempo hacia adelante de `future-level`, como `60s` o `5m`. |
| `--below` | desactivado | `future-level` busca una caída hasta el nivel y no una subida hasta él. |
| `--include-in-breach` | desactivado | `future-level` conserva las ventanas que ya han pasado el nivel. |
| `--fault-domain DOMAIN` | el dominio del modelo | Un dominio de la línea de tiempo cuyos fallos cuentan para `faults`. Se puede repetir. |
| `--validation-run NAME`, `--test-run NAME` | un sorteo con semilla | Eligen las ejecuciones de esas particiones. Se pueden repetir. |
| `--seed` | 0 | Fija la semilla de la partición y del entrenamiento. |
| `--hidden` | `16` | Las capas ocultas, como `16` o `32,16`. |
| `--activation` | `relu` | `relu` o `tanh`. |
| `--learning-rate`, `--weight-decay`, `--batch-size`, `--max-epochs`, `--patience` | `0.001`, `0.0001`, 64, 300, 20 | El optimizador. |
| `--warning-rate`, `--critical-rate` | `0.01`, `0.001` | La proporción de ventanas de validación no positivas que pueden alcanzar cada umbral. |
| `--warning-floor`, `--critical-floor` | `0.5`, `0.9` | El mínimo que puede tener cada umbral, sea cual sea el resultado de las tasas. |
| `--baseline-feature` | 0 | La posición de la feature que usan los baselines. |

## Ventanas {#windows}

Un modelo ve los últimos `window` puntos de cada feature, del más antiguo al más nuevo, una feature detrás de otra. El código de entrenamiento reproduce el trace con las reglas del observador de modelos del agente, así que una ventana de entrenamiento es una que el agente podría haber construido.

- Una feature está lista tras `window` puntos desde su última interrupción, como el reinicio de un contador, y desde el último salto hacia atrás del reloj de más de un segundo. Un salto hacia atrás menor se descarta.
- El punto más reciente no puede tener más de un intervalo y medio de antigüedad. Una ronda sin un valor reciente para cada feature no da ninguna ventana.
- Los valores que no son finitos se descartan.
- El agente conserva 360 puntos de cada serie por defecto, así que una ventana no puede ser más larga que eso. El entrenamiento rechaza una ventana más larga, porque el modelo nunca podría ejecutarse.

Una prueba de contrato mantiene este replay igual al del agente. `ml/tests/fixtures/windows/cases.json` enumera a mano un conjunto de casos pequeños: las lecturas y las interrupciones de cada ronda, y la entrada que debe recibir el modelo, o ninguna. El código de entrenamiento reproduce el archivo en `ml/tests/test_windows_contract.py`, y `crates/agent/tests/windows_contract.rs` lo reproduce por el propio camino de replay del agente con un modelo que registra lo que recibe. Ambos deben producir las entradas listadas con una diferencia de hasta `1e-6`, y ambos comprueban los límites anteriores, 360 puntos y un segundo, frente a los registrados en el archivo. Un cambio en cómo el agente construye una ventana hace fallar un lado hasta que el otro lo sigue.

Cada feature se normaliza con su media y su desviación estándar sobre los puntos de las ventanas etiquetadas de las ejecuciones de entrenamiento, y el valor se limita a ±10, que es lo que hace el agente. Se rechaza una feature que no varía en las ventanas de entrenamiento, porque no se puede normalizar nada con una dispersión cero.

Una serie se identifica por su nombre y sus etiquetas exactas. Una serie de un contenedor lleva la ruta de cgroup de ese contenedor, así que un modelo entrenado con ella sirve para ese contenedor, y una ruta que incorpora un identificador sirve solo para la ejecución que la grabó. Los modelos sobre series del host, como `mem.*`, `cpu.*` y `pressure.*`, se trasladan a otros hosts. Un modelo todavía no puede recibir una serie mediante un patrón ni un agregado sobre muchas entidades.

## Etiquetas {#labels}

Cada ventana recibe una etiqueta que es positiva, negativa o ninguna. Una ventana sin etiqueta queda fuera del entrenamiento y de todas las cifras, y el informe la cuenta como sin etiquetar en cada ejecución.

### `future-level` {#future-level}

La etiqueta se calcula a partir del propio trace y no necesita línea de tiempo. Una ventana es positiva cuando la serie objetivo alcanza el nivel dentro del horizonte posterior a la ventana. Es negativa cuando ninguna ronda dentro del horizonte lo alcanza y todas las rondas del horizonte tienen un valor. El objetivo no tiene que ser una de las features.

Una ventana se queda sin etiqueta en tres casos. El objetivo no tiene valor en la última ronda de la ventana o ya ha pasado el nivel, salvo que se indique `--include-in-breach`, porque predecir un estado que ya se cumple no dice nada. El trace termina antes que el horizonte. Una ronda del horizonte no tiene valor para el objetivo y ninguna de las otras alcanza el nivel.

La regla pregunta "¿llegará esto pronto a ese nivel?". No pregunta si el nivel significa un problema, algo que le corresponde decidir a quien lo fija. Un modelo que lo aprende a partir de la tendencia del propio objetivo es una previsión, y los [baselines](#the-report) dicen si una tendencia sola ya lo hace igual de bien.

### `faults` {#faults}

La etiqueta sale de la línea de tiempo de fallos de cada ejecución. Una ventana es positiva desde el inicio de un fallo de los dominios elegidos hasta su final. Es negativa fuera de todo fallo y fuera de los márgenes de tolerancia anteriores y posteriores a un fallo. Una ventana dentro de un margen se queda sin etiqueta, porque no está claro a qué lado pertenece. Una ejecución sin línea de tiempo es un error.

Esto etiqueta el estado del fallo, que es detección y no predicción. Una ventana que ya está dentro del fallo es positiva se vea como se vea, así que un modelo puede puntuar bien con solo reconocer el fallo en curso.

## Destilación a partir de un modelo de previsión {#distillation-from-a-forecasting-model}

Un modelo de previsión preentrenado no puede ejecutarse en el agente, que solo ejecuta perceptrones multicapa. Aun así, puede enseñar a uno. `sysora-ml teach` reproduce cada ejecución, pide al modelo que prevea cada punto de cada feature a partir de los puntos anteriores y escribe `teacher.json` junto al trace: para cada ronda, cuánto se alejó el valor real de la mediana de la previsión, en unidades de la dispersión entre los cuantiles del 10% y el 90%, tomando el peor valor entre las features. Un punto que el modelo no esperaba puntúa alto.

```console
$ cd ml
$ uv sync --extra teacher
$ uv run sysora-ml teach --runs runs --feature mem.used_percent \
    --feature 'pressure.some_stall_percent{resource="memory"}' --context 64
$ uv run sysora-ml train --runs runs ... --teacher-weight 0.3
```

`--name` escribe un archivo distinto de `teacher.json`, para que cada modelo de un paquete pueda aprender de un profesor de sus propias features, y `train --teacher-file` lo lee. El modelo por defecto es `amazon/chronos-bolt-tiny` en la revisión fijada en [modelos de terceros](third-party-models.md#pinned-revisions), con licencia Apache-2.0, y `--model` y `--revision` eligen otro. El extra `teacher` instala torch y `chronos-forecasting`, que el agente nunca carga. `--context` es el máximo de historial que ve una previsión: una ronda recibe una puntuación cuando su feature tiene dos puntos sin interrupción, y el contexto crece a partir de ahí hasta esa longitud.

`--teacher-weight` es la parte de la pérdida que sigue al profesor. Cada ventana de entrenamiento recibe el objetivo `s² / (s² + 9)` de su puntuación `s`, de modo que una sorpresa de tres dispersiones vale 0,5, y la entropía cruzada frente a ese objetivo se mezcla con la entropía cruzada ponderada por clase frente a la etiqueta. Como la entropía cruzada es lineal en su objetivo, la mezcla es un solo objetivo y un solo peso por ventana, y la red y su archivo no cambian. La parada temprana y los umbrales siguen usando solo las etiquetas de las ejecuciones de validación, así que el profesor puede cambiar lo que aprende el modelo, y no cómo se lo juzga. Con un peso del profesor, cada ventana de entrenamiento necesita una puntuación, y el comando nombra las ejecuciones a las que les falta. El informe y el `source` del manifiesto registran el profesor, su revisión, su contexto y el peso.

El profesor ve una serie a la vez y no sabe nada de fallos, así que un modelo que lo siga solo es un detector de anomalías y no un detector de fallos. Que la mezcla ayude es una medición, hecha como cualquier otra con ejecuciones de prueba y frente al agente.

## Particiones {#splits}

Se dividen las ejecuciones, nunca las ventanas. Las ventanas vecinas se solapan casi por completo, así que una partición por ventanas pondría copias casi idénticas del mismo momento en el entrenamiento y en la prueba.

- `--validation-run` y `--test-run` eligen las ejecuciones. Todo lo demás entrena.
- Si no se indican, un sorteo con semilla reparte por separado las ejecuciones con eventos y las ejecuciones sin ellos, para que cada partición vea ambos tipos. Un grupo de menos de tres ejecuciones no se divide, y se rechaza una partición que se queda sin ninguna ejecución.
- Cada partición debe contener al menos una ventana positiva y una negativa, o el comando se detiene y nombra la partición.

El entrenamiento ajusta los pesos con las ejecuciones de entrenamiento. La parada temprana y los umbrales usan las ejecuciones de validación. Las ejecuciones de prueba se puntúan una sola vez y no se usan para nada más.

## El modelo {#the-model}

El modelo es un perceptrón multicapa del tipo que ejecuta el agente: capas densas con unidades ocultas `relu` o `tanh` y una salida con una sigmoide, entre 0 y 1. Se entrena con la entropía cruzada de la salida frente a la etiqueta, ponderada para que las dos clases cuenten lo mismo, porque los incidentes son ventanas raras. Una penalización L2 actúa sobre los pesos, el optimizador es Adam sobre minibatches barajados, y el entrenamiento se detiene cuando la pérdida de validación no ha mejorado durante `--patience` épocas. Conserva los pesos de la mejor época. La semilla fija los pesos iniciales y el barajado, de modo que los mismos datos y opciones dan el mismo paquete.

Los pesos se redondean a `f32` antes de medir nada, porque esa es la precisión del archivo y del agente. Las cifras del informe son las del modelo redondeado.

La puntuación es un ranking de ventanas. No es una probabilidad y no está calibrada: bastaría con los pesos de las clases para desplazarla. El agente la compara con los dos umbrales y la publica como la serie `model.score`, y en ningún lugar la llama probabilidad.

## Umbrales {#thresholds}

Los umbrales de aviso y crítico salen de las puntuaciones que el modelo entrenado da a las ventanas de validación no positivas. Un umbral es la puntuación más baja, redondeada hacia arriba a seis decimales, que alcanzan como máximo `floor(rate × N)` de esas `N` ventanas. `--warning-rate` y `--critical-rate` fijan las tasas, 1% y 0,1% por defecto, y el umbral crítico nunca queda por debajo del umbral de aviso. Un umbral tampoco queda nunca por debajo de su piso, `--warning-floor` y `--critical-floor`, 0,5 y 0,9 por defecto. Los pesos de las clases equilibran la pérdida, así que 0,5 es la puntuación en la que la red no se inclina por ninguna clase. Cuando un modelo separa casi a la perfección las ventanas de validación, las ventanas no positivas puntúan casi cero, las tasas colocan los umbrales dentro de ese ruido, y una ejecución nueva o un host nuevo los cruza sin motivo; el piso mantiene un umbral donde la red tiene que inclinarse hacia un fallo.

Esto convierte una tolerancia a las ventanas falsas en un número. No la convierte en una tasa de falsas alarmas del agente, porque el agente solo emite un hallazgo tras varias rondas consecutivas. El [informe](#the-report) reproduce esa regla para estimar las falsas alarmas por hora. Las ejecuciones de validación también deciden cuándo se detiene el entrenamiento, así que sus cifras favorecen al modelo, y la partición de prueba es la que hay que leer.

## El informe {#the-report}

`report.json` y la tabla que imprime el comando recogen, para las particiones de entrenamiento, validación y prueba:

| Cifra | Significado |
| --- | --- |
| AUC y precisión media | Qué tan bien las puntuaciones colocan las ventanas positivas por encima de las demás. No está disponible cuando una partición tiene ventanas de una sola clase. |
| Recall, tasa de falsos positivos y precisión, en el umbral de aviso y en el crítico | Recuentos de ventanas, en una matriz de confusión. |
| Episodios falsos por hora | La histéresis del agente aplicada a las puntuaciones de cada ejecución, en orden: una alarma empieza tras dos ventanas consecutivas en el umbral de aviso o por encima, y termina tras tres por debajo. Un episodio sin ninguna ventana positiva es falso, y el recuento se divide entre las horas de ventanas no positivas. |
| Eventos detectados | Un evento es un tramo ininterrumpido de ventanas positivas. Se detecta cuando un episodio de alarma se solapa con él. |
| Retraso | El tiempo desde la primera ventana positiva de un evento detectado hasta el inicio de la alarma, en segundos, como mediana. Cero significa que la alarma ya estaba activa. |

Dos baselines que no necesitan entrenamiento se puntúan sobre las mismas ventanas: el último valor de la feature de baseline y su tendencia extendida a lo largo de una ventana. Si un valor alto o uno bajo cuenta como problema se decide en la partición de entrenamiento, de modo que un baseline no sale penalizado por apuntar en la dirección equivocada. Son un primer listón. Un modelo que no supera al mejor de los dos por 0,01 de AUC en la partición de prueba no debería distribuirse, y el margen es una regla empírica de esta herramienta. El listón real del [ADR 0006](adr/0006-ship-small-models-with-the-install.md) son los observadores estadísticos del agente, que este informe no ejecuta. Para medir frente a él, reproduce las ejecuciones de prueba con el paquete y sin él, y entrega los dos archivos de alertas de cada ejecución a [`sysora-ml compare`](evaluation.md#comparing-two-detectors).

`n/a` marca una cifra que no se puede calcular en esa partición, y es `null` en el JSON. Nunca es cero. El JSON también registra las bibliotecas usadas, las opciones, la regla de la etiqueta y, para cada ejecución, su partición y sus recuentos de rondas, ventanas listas, ventanas sin etiqueta, positivas y negativas. No nombra ningún host: registra solo de cuántos hosts vienen los traces, cuando lo indican.

El comando añade un aviso en estos casos:

- siempre, de que el modelo solo es válido con el intervalo de sus datos de entrenamiento, algo que el manifiesto registra y el agente hace cumplir;
- los traces proceden de menos de cinco hosts, cuando nombran su host;
- la partición de validación o la de prueba tiene menos de cinco ejecuciones, lo que es demasiado poco para un intervalo en cualquier cifra;
- la partición de validación o la de prueba tiene menos de cinco eventos, así que la tasa de detección se apoya en muy pocos casos;
- el modelo no supera al mejor baseline en la partición de prueba por 0,01 de AUC.

## Lo que el pipeline no muestra {#what-the-pipeline-does-not-show}

- **Un ritmo distinto se rechaza, no se adapta.** Un modelo entrenado a un segundo ve una señal distinta a diez. El paquete registra `interval_ms` y el agente rechaza el modelo cuando `agent.interval` es otro número de milisegundos, de modo que un paquete entrenado con traces del Lab a un segundo no carga en un agente que toma muestras cada diez segundos. Nada remuestrea los datos: para usar un modelo con otro intervalo, graba traces con ese intervalo y vuelve a entrenar. Un agente compilado antes de que existiera la clave la ignora y carga el modelo.
- **Comportamiento en el agente.** El modelo se entrena en `f64` y se almacena en `f32`, y el agente calcula en `f32`. Una prueba de contrato hace que el cargador en Rust y el lado Python coincidan con una diferencia de `1e-5` en un paquete fijo. La construcción de las ventanas tiene su propia prueba de contrato, descrita en [Ventanas](#windows). Ninguna de las dos pruebas se ejecuta con cada paquete entrenado. Para comprobar uno, reproduce con el agente un trace reservado, con el paquete instalado, como en [Una primera ejecución](#a-first-run), y compara.
- **El replay de las alarmas es una estimación.** Aplica la histéresis del agente y nada más. Deja fuera los demás observadores, las reglas y la agrupación de hallazgos en incidentes.
- **Pocas ejecuciones y un solo host.** Una partición de pocas ejecuciones da cifras sin intervalo, y un host no dice nada de otro. `sysora-ml evaluate` calcula intervalos bootstrap para un detector sobre ejecuciones, y el informe de entrenamiento no.
- **Fallos inyectados.** Los scripts del Lab inyectan cuatro fallos: una CPU saturada, un límite de memoria en un cgroup, una fuga de memoria y un disco saturado. Un modelo entrenado con ellos reconoce esos, y nada de esto dice cómo se comporta ante una fuga real, un vecino ruidoso o un disco que falla.
- **Sin comparación con los observadores estadísticos del agente.** Los baselines del informe son un umbral y una tendencia sobre una serie. Los baselines del [experimento E0](research-plan.md#e0-recorder-replay-and-baselines) ejecutan los propios detectores del agente, y un modelo tiene que superarlos antes de distribuirse.

## Una primera ejecución {#a-first-run}

Se usaron las 13 ejecuciones de una campaña del Lab: 5 con una saturación de CPU de 90 segundos, 5 con un límite de memoria en un cgroup y 3 sin ningún fallo. Se grabaron a un segundo en una estación de trabajo que estaba en uso, con los [scripts del Lab](evaluation.md#running-a-campaign), y cada una tiene entre 301 y 304 rondas. La etiqueta es el fallo de CPU, así que las únicas ventanas positivas están en las 5 ejecuciones de saturación.

```console
$ sysora-ml train --runs runs --out model \
    --id nano-cpu-lab --domain cpu --license Apache-2.0 \
    --feature cpu.usage_percent \
    --feature 'pressure.some_avg10{resource="cpu"}' \
    --window 15 --label faults --hidden 8 --seed 1
```

```text
model nano-cpu-lab  domain cpu  window 15 x 2 features at 1 s  257 parameters
label: a fault of cpu is active, from its onset to its end
trained 300 epochs, best 292
thresholds: warning 0.039708, critical 0.289702

split       runs  windows positive     AUC      AP  recall  false/h  events  delay s
train          7     1690      270   1.000   1.000   1.000     0.00     3/3      1.0
validation     3      759       90   1.000   1.000   1.000     5.38     1/1      1.0
test           3      759       90   1.000   1.000   1.000    21.52     1/1      1.0
baseline on test, last value: AUC 1.000
baseline on test, trend extended over one window: AUC 0.995
```

A continuación vinieron los siete avisos del informe: un host, particiones de tres ejecuciones, un evento en cada una de las particiones de validación y de prueba, el intervalo, y que el modelo no supera al mejor baseline. Lo que muestra la ejecución:

- **La cadena funciona.** El trace se convirtió en un paquete de 1,2 KiB que `sysora models verify` aceptó y `sysora models list` cargó.
- **El agente y el código de entrenamiento coinciden.** Cada una de las 13 ejecuciones se reprodujo con `sysora replay` con el paquete instalado, y las rondas en las que se emitió y se cerró el hallazgo del modelo se compararon con la regla de alarma del informe aplicada a puntuaciones calculadas en Python a partir de los pesos del paquete. Las 13 ejecuciones dieron las mismas rondas, entre ellas ejecuciones sin ninguna alarma y una ejecución con cuatro episodios. En la ejecución reservada `cpu-burn-4`, las tres puntuaciones que publicó el agente difieren de las puntuaciones en Python en menos de 4e-8. La comparación se hizo a mano con scripts que no están en el repositorio. Comprueba que dos implementaciones coinciden, en ejecuciones que incluyen las de entrenamiento, y no dice nada sobre lo bien que generaliza el modelo.
- **El modelo no es mejor que un umbral.** El último valor de CPU, por sí solo, ordena las ventanas de prueba con un AUC de 1,000, igual que el modelo. Una CPU saturada es fácil de ver, así que este paquete es una demostración del pipeline y no un candidato a distribuirse.
- **Los umbrales no se trasladaron.** Salen de tres ejecuciones de validación en las que la CPU estaba tranquila, así que el umbral de aviso es 0,04. En la partición de prueba el replay cuenta 21,5 episodios falsos por hora, cuatro episodios en 0,19 horas de ventanas no positivas, todos en `memory-cgroup-1`, una ejecución en la que la CPU del host llegó al 75% sin ningún fallo de CPU inyectado. Una tasa del 1% de ventanas de validación no es una tasa de falsas alarmas en un host ocupado por otros motivos, y las particiones de tres ejecuciones no pueden decir más que eso.

## Después del entrenamiento {#after-training}

```console
$ python -m sysora_ml verify model/pack
$ sysora models install model/pack
```

`sysora models install` verifica el paquete otra vez, lo copia a `models.dir` e imprime qué modelos cargan dentro del presupuesto de memoria. Luego reinicia el agente, como describe [Instalar un paquete de modelos](deployment.md#installing-a-model-pack).

Para ver qué hará el agente con un paquete antes de ejecutarlo en vivo, reproduce con él un trace reservado y lee los hallazgos del observador de modelos:

```console
$ cat replay.toml
[models]
enabled = true
dir = "model/pack"
$ sysora replay runs/cpu-burn-4/trace.jsonl --config replay.toml --format json | grep '"observer":"model"'
```

Guarda el informe junto con el paquete. Un paquete que entrenas es tuyo para licenciarlo y publicarlo. Los únicos pesos del repositorio son los de `sysora-trained`, en `models/`.
