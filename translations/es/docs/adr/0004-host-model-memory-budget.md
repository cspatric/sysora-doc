# 0004. Presupuesto de memoria de 100 MB para los modelos en el host {#0004-host-model-memory-budget-of-100-mb}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

Sysora ejecuta modelos pequeños en cada host monitoreado, que puede ser tan modesto como una máquina Ubuntu con 4 GB de RAM, y las aplicaciones nunca deben depender del agente. La especificación sugería empezar con modelos de 10k a 100k parámetros (hasta aproximadamente 1M) y una meta de ≤ 100 MB de RSS para el daemon completo, sin separar el consumo del agente del consumo de sus modelos.

El propietario del proyecto indicó que los modelos pueden usar hasta 100 MB en el host. Eso es mucho más de lo que necesita un modelo de 1M de parámetros (unos 4 MB en FP32) y abre la puerta a modelos de terceros de series temporales y de embeddings, pero no deja espacio para ningún LLM práctico: los modelos instruct más pequeños encontrados ya rondan los 105 MB (SmolLM2-135M, Q4_K_M) o más.

## Decisión {#decision}

Los modelos en el host pueden usar, **en conjunto, hasta 100 MB de memoria residente** (pesos, activaciones y buffers de inferencia). Es un **techo, no una meta**.

- El presupuesto es configurable (`models.host_budget_mb`, techo por defecto de 100) y **lo aplica el agente**: un modelo que no cabe no se carga.
- La meta de baseline del propio agente se controla por separado: el agente sin modelos opcionales en el host debe mantenerse en ≤ 100 MB de RSS. El código del runtime de inferencia cuenta para este baseline, no para el presupuesto de los modelos.
- El presupuesto limita solo la memoria. La meta de CPU (≤ 1% de un núcleo en promedio) sigue vigente, así que los modelos más grandes en el host se ejecutan con poca frecuencia y fuera de la ruta de las solicitudes de la aplicación.
- Los LLMs no se ejecutan en los hosts. El Reasoner sigue siendo un componente central y opcional.
- Lo más pequeño sigue siendo lo preferido: un modelo más grande solo se acepta cuando los benchmarks muestran que supera a un modelo más pequeño o a un baseline estadístico.

## Alternativas consideradas {#alternatives-considered}

- **Mantener los modelos del host en ≤ ~1M de parámetros** — coherente con la orientación original, pero descarta sin necesidad buenos modelos pequeños preentrenados y un Predictor más grande, si los benchmarks los favorecen.
- **Sin un tope explícito** — arriesga un crecimiento sin límites del agente en hosts pequeños y rompe la promesa de que el agente es ligero.
- **100 MB en total para el agente más los modelos** — más estricto y más simple de enunciar, pero dejaría muy poco para los modelos una vez contado el consumo del propio agente. Este ADR supone que los 100 MB valen solo para los modelos; si la intención era un límite combinado, este ADR debe revisarse.

## Consecuencias {#consequences}

- **Positivo:** espacio para un Predictor más grande y para modelos de terceros, como un generador de embeddings de texto cuantizado o un pequeño modelo de fundación para series temporales, con un límite claro y aplicable.
- **Negativo:** en el peor caso, la memoria residente del agente más la de los modelos llega a unos 200 MB, aproximadamente el 5% de un host de 4 GB; esto debe justificarse con benchmarks, y el presupuesto debe probarse bajo presión de memoria.
- **Seguimiento:** definir exactamente qué cuenta para los 100 MB una vez elegido el runtime de inferencia (Candle, tract u ONNX Runtime); medir la memoria residente real en un host de 4 GB; decidir el comportamiento cuando se supere el presupuesto (omitir el modelo, recurrir a las estadísticas del nivel 0 e informarlo).
