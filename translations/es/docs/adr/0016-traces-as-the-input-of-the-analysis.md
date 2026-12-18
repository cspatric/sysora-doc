# 0016. Traces como entrada del análisis {#0016-traces-as-the-input-of-the-analysis}

- **Estado:** Aceptado
- **Fecha:** 2026-12-14
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El [Experimento E0](../research-plan.md#e0-recorder-replay-and-baselines) necesita que una ejecución se grabe y se reproduzca, para que cada afirmación sobre un detector, un baseline o un modelo se pueda comprobar de nuevo y para que exista el primer dato de entrenamiento. El replay debe ser determinista, lo bastante barato como para dejarlo siempre activado y lo bastante pequeño como para conservarlo durante días en un host con 2 a 4 GB de RAM.

La ronda del agente tiene dos mitades. Los recolectores leen el kernel y producen muestras. El análisis, que es el almacén, los observadores, el rastreador de incidentes y los sinks, convierte muestras y un instante en registros. El análisis recibe el tiempo como argumento y no depende de nada más que de su configuración. El punto donde se hace el corte decide qué puede probar un replay.

## Decisión {#decision}

Vamos a grabar la entrada del análisis: para cada ronda, las muestras y las interrupciones de series, escritas como líneas JSON, con cada serie declarada una sola vez y referida por número. Un replay ejecuta el análisis sobre esas rondas con cualquier configuración, mediante `Agent::replay`, con el identificador de boot, el recurso y el intervalo tomados del encabezado del trace.

Cada archivo contiene las rondas de una ejecución y empieza con un encabezado, de modo que cualquier archivo rotado se pueda reproducir por sí solo. El grabador nunca agrega datos al archivo de una ejecución anterior. El lector rechaza lo que no puede interpretar y tolera solo una última línea cortada.

## Alternativas consideradas {#alternatives-considered}

- **Grabar los archivos que leen los recolectores.** Un replay probaría entonces también los recolectores. Se rechazó por ahora: los snapshots son mucho más grandes, dependen de la versión del kernel, y los recolectores tienen sus propias fixtures y pruebas con archivos dañados. El análisis es donde están las preguntas de investigación.
- **Grabar los registros.** Los sinks ya lo hacen. Un replay de registros no prueba nada, porque los observadores no se vuelven a ejecutar.
- **Una línea por muestra.** Es simple, pero cada línea repite el nombre de la métrica, la unidad y las etiquetas, que son unos cien bytes frente a un par de números. Con el diccionario, una ronda ocupa unos dos kilobytes, y el archivo sigue siendo legible con `jq` y unas pocas líneas de Python.
- **Un formato binario o columnar.** Más pequeño y más rápido de leer. Agrega una dependencia y quita la inspección a simple vista. El tamaño medido es de 19 megabytes al día con el intervalo por defecto, lo que todavía no lo justifica.
- **Replay ejecutando el agente real contra un host falso.** Reproduce los recolectores, pero necesita una fixture por escenario y se ejecuta al ritmo del tiempo real.

## Consecuencias {#consequences}

- **Positivo:** una ejecución se puede reproducir cuantas veces se quiera con reglas, umbrales y paquetes de modelos distintos, con salida idéntica para entradas idénticas. El costo es de unos 23 microsegundos por ronda. El mismo archivo es el dato de entrenamiento del encoder autosupervisado, y se puede leer sin Rust.
- **Negativo:** un replay no puede encontrar un defecto en un recolector. Un trace lleva valores de etiquetas, como puntos de montaje y nombres de hosts, así que es sensible. El formato es un compromiso: el número de esquema existe para que pueda cambiar, y los lectores antiguos rechazan un esquema más nuevo.
- **Seguimiento:** medir la velocidad del replay en un trace de varios días y la memoria del grabador con una herramienta más precisa. Agregar eventos de entidad cuando exista la capa de entidades. Decidir sobre la compresión y las comprobaciones de integridad de los archivos rotados antes de compartir traces. Revisar el formato si el tamaño diario se vuelve una restricción.
