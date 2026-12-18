# 0007. Los modelos y los detectores estadísticos son observadores {#0007-models-and-statistical-detectors-are-observers}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

Sysora encuentra problemas con dos tipos de componente. Los **detectores estadísticos** son código sin pesos: un umbral, una previsión lineal de agotamiento, una desviación robusta respecto de un baseline, un cambio de nivel sostenido. Los **modelos pequeños** son redes entrenadas que asignan una puntuación a una ventana de mediciones recientes ([models.md](../models.md)). Ambos necesitan lo mismo:

- un historial acotado de series como entrada, leído en ventanas;
- hallazgos como salida, cada uno con una severidad y con evidencias;
- histéresis, para que una sola ronda ruidosa no dispare y cierre una alerta;
- agrupación de los hallazgos en incidentes y entrega a los mismos sinks;
- aislamiento, para que un bug o un archivo de pesos defectuoso no pueda tumbar el agente y el host siga siendo observado.

El [ADR 0006](0006-ship-small-models-with-the-install.md) entrega los modelos pequeños dentro de la instalación y exige que el agente recurra a la detección estadística cuando se rechaza un modelo. La pregunta de investigación de [vision.md](../vision.md) exige que los modelos se comparen con baselines estadísticos. Ambas cosas resultan más fáciles cuando los dos tipos de componente comparten un mismo contrato.

Todavía no hay pesos entrenados. El formato del paquete, el loader, las comprobaciones de integridad y el observador existen y se prueban con pesos sintéticos. Este ADR fija cómo se conectan los modelos al agente. No afirma que algún modelo supere un umbral.

## Decisión {#decision}

Vamos a convertir cada detector en un **observador** y a ejecutar los modelos pequeños como observadores.

- Hay un único trait `Observer`, con dos métodos: `name` y `observe(update, output)`. En cada ronda, un observador recibe un `Update` (el instante, las muestras de la ronda y todo el almacén de series) y escribe hallazgos, muestras derivadas y fallos en un `Output`.
- Hay un único `Pipeline`. Ejecuta los observadores en un orden fijo en cada ronda, captura los panics y combina su salida. Primero van los detectores estadísticos, luego los modelos en el orden del manifiesto y, por último, cualquier observador que un programa que incorpora el agente añada con `AgentBuilder::observer`.
- Un modelo es un `ModelObserver`. Lee las ventanas indicadas en su manifiesto, las normaliza, ejecuta la red y publica el resultado como la serie `model.score`, etiquetada con el id del modelo. La puntuación es un número en [0, 1]. Los umbrales del manifiesto la convierten en hallazgos de aviso y críticos, con la misma histéresis que cualquier otro detector.
- Los hallazgos son la forma en que un observador se expresa. Pasan por el mismo rastreador de incidentes, los mismos sinks y el mismo archivo de estado. Un modelo no tiene alertas, planificación ni almacenamiento propios.
- Un modelo entra en el agente solo a través de un paquete de modelos: un manifiesto de esquema 1 y pesos en safetensors, verificados con SHA-256 y cargados dentro del presupuesto de memoria ([ADR 0004](0004-host-model-memory-budget.md)). Un modelo ausente, alterado, no soportado o que excede el presupuesto se rechaza con un motivo, y el agente sigue funcionando con los observadores estadísticos.

El funcionamiento se describe en [observers.md](../observers.md).

## Alternativas consideradas {#alternatives-considered}

- **Un runtime de modelos aparte, con su propia planificación, almacenamiento y alertas** — duplicaría la histéresis, la deduplicación, el manejo de fallos y la entrega, y habría que conciliar dos flujos de alertas. La puntuación de un modelo no se podría evaluar con umbrales ni con previsiones como una métrica. Comparar un modelo con un baseline dependería de código de enlace.
- **Modelos solo detrás del Reasoner** — toda detección dependería del Hub, lo que contradice los modelos pequeños en cada host y el primer arranque sin conexión del [ADR 0006](0006-ship-small-models-with-the-install.md). El Reasoner es opcional y todavía no existe.
- **Modelos en un proceso de Python junto al agente** — rompe la regla de que no se ejecuta Python en los hosts monitoreados ([ADR 0002](0002-rust-as-primary-runtime-language.md)).
- **Detectores estadísticos como modelos** — un modelo transforma una ventana en un número. Un umbral o una previsión también lleva estado por serie, etiquetas, niveles de severidad y evidencias, que esa forma no puede contener.

## Consecuencias {#consequences}

- **Positivo:**
  - Un modelo defectuoso no puede tumbar el agente. Un panic se captura y se cuenta, tres seguidos desactivan solo ese observador y cierran sus hallazgos abiertos, un error de modelo es un fallo informado, y un paquete defectuoso deja al agente con los detectores estadísticos.
  - La puntuación de un modelo es una serie común. Las reglas de umbral, previsión, anomalía y cambio pueden vigilar `model.score` como cualquier métrica ([un ejemplo](../configuration.md#watching-a-model-score)).
  - La histéresis, la agrupación de incidentes, los sinks, el archivo de estado y los signos vitales del propio agente (`agent.models_loaded`, `agent.models_rejected`, `agent.observer_faults_total`) se aplican a los modelos sin código adicional.
  - Un modelo y un baseline estadístico se ejecutan sobre los mismos datos e informan en el mismo formato de registro, que es lo que necesitan los benchmarks de [models.md](../models.md#benchmarks-and-methodology).
  - Un nuevo detector o un nuevo modelo no cambia el bucle del agente. Un programa que incorpora el agente puede añadir su propio detector con `AgentBuilder::observer` y obtiene la misma planificación, el mismo aislamiento, el mismo informe de estado y la misma agrupación de incidentes, sin tocar los crates.
- **Negativo:**
  - El contrato es estrecho. Un modelo lee ventanas fijas de series con nombre y devuelve una puntuación en [0, 1]. Un modelo con varias salidas, por ejemplo la probabilidad de fallo en varios horizontes, necesita varios modelos o un nuevo ADR que amplíe el contrato.
  - Una feature nombra una única serie con exactitud, por el nombre de la métrica y por el conjunto completo de etiquetas. Un modelo no puede decir "cualquier sistema de archivos".
  - La puntuación de un modelo entra en el almacén de series al final de la ronda, así que una regla que la vigila la ve una ronda después.
  - Los observadores se ejecutan uno tras otro en el único bucle del agente. Un panic queda aislado; un cuelgue, no. Un observador lento alarga la ronda (`agent.tick_duration_seconds` lo muestra, y la regla por defecto `agent.slow_rounds` lo vigila), y uno que nunca regresa impide que se actualice el archivo de estado, así que `sysora health` empieza a fallar.
  - El presupuesto de memoria cuenta la red cargada (sus parámetros como f32 y su estructura fija), no los buffers que asigna una predicción. El [ADR 0004](0004-host-model-memory-budget.md) dice que las activaciones y los buffers cuentan. Para las redes pequeñas la diferencia es pequeña, pero hay que corregirla antes de que lleguen modelos más grandes.
  - La histéresis de un modelo está fijada en el código (se dispara tras 2 rondas, se cierra tras 3). El manifiesto no tiene ninguna clave para ella.
- **Seguimiento:**
  - Los modelos entrenados (v0.2 en la [hoja de ruta](../roadmap.md)) deben superar a los baselines estadísticos en los mismos escenarios, con mediciones, antes de entregarse en un paquete.
  - El [ADR 0002](0002-rust-as-primary-runtime-language.md) indica ONNX como formato de exportación de los modelos pequeños y deja abiertos el runtime de inferencia y el contrato entre Python y Rust. El primer formato de paquete cubre redes densas (perceptrones multicapa): pesos en safetensors leídos mediante un forward pass de unas pocas decenas de líneas, que no es un runtime de tensores. Las otras arquitecturas (GRU, TCN) y ONNX todavía necesitan su propio ADR, decidido por medición.
  - Decidir si los modelos necesitan una histéresis configurable.
