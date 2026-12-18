# 0011. Calidad de datos explícita y un registro de capacidades {#0011-explicit-data-quality-and-a-capability-registry}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El [ADR 0010](0010-principles-for-autonomous-operation.md) exige que los recolectores no soportados, los datos ausentes y el historial insuficiente se representen y nunca se sustituyan por un valor por defecto. El código de la v0.1 no hace esto a nivel de una métrica o de un valor.

- Una `Sample` lleva un `f64` y nada más (`crates/telemetry/src/sample.rs`). La ausencia es implícita: no se produjo ninguna muestra, y nadie puede saber por qué.
- La salud existe solo por recolector. `CollectError::Unsupported` marca el recolector entero como `Unavailable` (`crates/collectors/src/set.rs`). Una métrica no soportada mientras su recolector está sano no tiene representación.
- Los consumidores se quedan callados. `ModelObserver` no devuelve nada cuando una ventana es demasiado corta, y el observador de previsión hace lo mismo por debajo de `min_points`. Un consumidor no puede distinguir "todo está bien" de "no pude evaluar".
- Un valor está mal en el sentido contrario. El kernel documenta que la presión `full` de CPU a nivel de sistema es indefinida y se informa como cero por compatibilidad. El recolector de presión la publica como `pressure.full_avg10{resource="cpu"}` con valor 0, lo que parece una medición ([documentación de PSI](https://docs.kernel.org/accounting/psi.html)).

El costo de la corrección está acotado por una restricción. Un punto ocupa 16 bytes, y el almacén guarda por defecto 4096 series de 360 puntos. Un campo de calidad en cada muestra aumentaría eso en la mitad para llevar información que casi siempre es "ok".

## Decisión {#decision}

Vamos a llevar la calidad fuera de banda y a mantener ligeros los puntos numéricos.

1. **Un registro de capacidades.** Cada fuente declara las métricas, los eventos y los tipos de entidad que puede producir. El registro guarda un estado para cada capacidad: `Available`, `Degraded`, `Unsupported`, `Denied`, `Disabled` o `Stuck`. Cada estado salvo `Available` tiene un motivo y el momento del último cambio. `sysora doctor`, `sysora status` y los registros lo exponen.
2. **Estado de la serie.** Cada serie tiene un estado junto a sus puntos: en calentamiento (con los puntos que tiene y los que necesita), activa, desactualizada desde un momento determinado, o interrumpida por un hueco o por un reinicio del contador.
3. **Consultas de ventana que no se pueden confundir con el silencio.** Las APIs de ventana y de estadísticas devuelven `Ready`, `Insufficient { have, need }` o `Unavailable { reason }`, y no un `Option`. Los evaluadores y los modelos informan de una entrada insuficiente o no disponible como un resultado contado y visible.
4. **Las tasas nunca inventan un cero.** La primera muestra de un contador, un reinicio del contador y un desbordamiento del contador no producen ningún punto. Interrumpen la serie e incrementan un contador en ella.
5. **Los campos indefinidos del kernel no se emiten.** Un campo que el kernel documenta como indefinido en un contexto se omite, y el registro de capacidades lo marca como `Unsupported` con el motivo documentado.
6. **Los registros llevan la calidad de sus entradas.** Un hallazgo enumera toda entrada que no estaba `Available` o activa cuando se disparó, con el motivo.

## Alternativas consideradas {#alternatives-considered}

- **`NaN` como marcador de ausencia.** Rechazado. El almacén ya rechaza los valores no finitos, y un marcador no puede decir por qué.
- **`Option<f64>` o un campo de estado en `Sample`.** Rechazado. Añade memoria a cada punto y aun así no lleva ningún motivo.
- **Un byte de calidad en cada punto.** Rechazado por la memoria: 24 bytes en lugar de 16 por punto, unos 11 MiB más con los límites por defecto, para una información que casi nunca hace falta.
- **Mantener el comportamiento actual y documentarlo.** Rechazado. Es el fallo silencioso que la dirección prohíbe.

## Consecuencias {#consequences}

- **Positivo:** los consumidores pueden distinguir lo sano de lo ciego. La salida de estado puede decir qué señales no puede proporcionar el host. Los modelos y los agentes pueden tener en cuenta lo que se desconoce. El cero de la presión `full` de CPU desaparece.
- **Negativo:** las APIs de ventana y de estadísticas cambian, y eso afecta a `event-engine`, `observers`, `models` y `agent`. Cada evaluador necesita un resultado definido para cada estado. Las pruebas se multiplican, porque cada estado es un caso.
- **Implementación:** el registro de capacidades y sus seis estados, los estados de las series, los resultados de ventana, el tratamiento honesto de cada estado en los detectores y en el observador de modelos, el encabezado de los registros y la salida de estado están implementados, con pruebas. El costo del registro por ronda no se ha medido. Los hallazgos llevan las ventanas en las que se apoyan, con la interrupción que acortó una ventana, pero todavía no enumeran una entrada cuya capacidad estaba degradada o denegada, así que el punto 6 está hecho solo en parte.
- **Seguimiento:** el hito que implementa esto es el M0 de la [hoja de ruta](../roadmap.md). Los estados y los motivos del registro necesitan un vocabulario estable antes de versionar el esquema de los registros. Comprobar, en la primera medición, que las actualizaciones del registro no cuestan más que unos pocos microsegundos por ronda.
