# 0002. Rust para el runtime, Python para la IA y los modelos {#0002-rust-for-the-runtime-python-for-ai-and-models}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El agente de Sysora se ejecuta en hosts Linux de producción, incluidas máquinas con 4 GB de RAM, junto a aplicaciones que nunca deben depender de él. Debe tener un consumo de recursos pequeño y predecible, ninguna pausa de recolección de basura en la ruta crítica, una sólida seguridad de memoria (interpreta logs no confiables y maneja entradas de red) y buen soporte para eBPF, I/O asíncrono y gRPC. Metas por validar: el agente, sin modelos opcionales en el host, con ≤ 100 MB de RSS (los modelos en el host tienen su propio presupuesto de 100 MB, consulta el [ADR 0004](0004-host-model-memory-budget.md)) y ≤ 1% de un núcleo en promedio.

El entrenamiento de modelos, en cambio, depende del ecosistema de ML de Python (PyTorch, Transformers, PEFT).

El propietario del proyecto confirmó la división el 2026-12-11: Python para la IA y los modelos, Rust para todo lo demás.

## Decisión {#decision}

- **Python** se usa para todo lo relacionado con la IA y los modelos: preparación de datos, entrenamiento, ajuste fino, evaluación, cuantización y exportación de los artefactos de modelo (ONNX para los modelos pequeños, GGUF para el Reasoner).
- **Rust** se usa para todo lo demás: el daemon, la CLI, el runtime, la recolección, el procesamiento, el gateway, la orquestación, el motor de políticas, el ejecutor y los componentes de seguridad.
- **Ningún Python se ejecuta en los hosts monitoreados.** Rust consume los artefactos exportados; Python nunca está en la ruta de ejecución.
- El único código que no es Rust y se permite en los bordes es el mínimo de código de enlace que exige un ecosistema, como el launcher en JavaScript que necesita un paquete de npm. Cualquier otra excepción requiere un nuevo ADR.

## Alternativas consideradas {#alternatives-considered}

- **Go** — rápido de escribir y bueno para la programación de redes, pero un runtime con recolección de basura dificulta un consumo de recursos ajustado y predecible, y los ecosistemas de eBPF y de inferencia están menos alineados con los objetivos.
- **C/C++** — consumo de recursos adecuado, pero garantías de seguridad de memoria más débiles para un componente que interpreta entradas no confiables.
- **Python para el agente** — rechazado: por el consumo de recursos y por la exigencia de que no se cargue Python en el host.

## Consecuencias {#consequences}

- **Positivo:** consumo de recursos pequeño, seguridad de memoria, un único binario estático por plataforma, buen encaje con Tokio, Aya, tonic y rustls, y todo el ecosistema de ML para el entrenamiento.
- **Negativo:** una barrera de contribución más alta; el código de entrenamiento y el código del runtime están en lenguajes distintos y tienen que ponerse de acuerdo en los formatos de modelo (ONNX) y en las definiciones de las features.
- **Puntos abiertos:**
  - El paquete de npm necesita un launcher mínimo en JavaScript. Es la excepción del código de enlace mencionada arriba.
  - El Console lo sirve el Hub y se muestra en un navegador. Todavía no está decidido si su front end puede evitar el JavaScript escrito a mano (por ejemplo, con páginas renderizadas en el servidor), y debería resolverse cuando se diseñe el Console.
  - Las metas de consumo de recursos todavía deben validarse con las pruebas de overhead de la v0.1. Si no se pueden cumplir, este ADR se revisará.
- **Seguimiento:** elegir el runtime de inferencia (Candle, tract u ONNX Runtime) por medición, en un ADR posterior, y definir el contrato entre las exportaciones de Python y el loader de Rust (esquema de features, dimensiones, hashes, metadatos de licencia).
