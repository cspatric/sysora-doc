# Modelos {#models}

> Propuesta. Los números de parámetros, las arquitecturas y los modelos base candidatos son ilustrativos o están por verificar. Ninguno es una elección final sin experimentación.
>
> Estado. La v0.1 tiene el runtime para modelos pequeños del host y un primer paquete, `sysora-trained`, con tres perceptrones Nano entrenados con ejecuciones del Lab. El formato del paquete, el cargador con sus comprobaciones de integridad y su presupuesto de memoria, un perceptrón multicapa en Rust puro y el observador que convierte una puntuación en hallazgos están implementados y probados con pesos sintéticos. En un host del Lab reservado, `nano-memory` cumple el experimento E6, y `nano-cpu` y `nano-io` solo mejoran en el retraso. Todavía nada muestra cómo se comportan en hosts de producción ([la ficha del modelo](../models/sysora-trained/README.md)). [Lo que existe hoy](#what-exists-today) recorre cada nivel.
>
> Terminología. Esta página llama "microagentes" a los modelos pequeños del host. El [diseño de autonomía](autonomy.md#what-is-an-agent) reserva la palabra agente para componentes con objetivos, memoria y acciones acotadas, y llama a estos modelos modelos Nano. Son los mismos modelos, y las páginas pasan a usar el término nuevo a medida que se actualizan ([ADR 0010](adr/0010-principles-for-autonomous-operation.md)).

## Niveles de modelos: qué se ejecuta dónde {#model-tiers-what-runs-where}

Sí: Sysora usa **modelos pequeños en cada host** y un **modelo más grande, opcional y compartido de forma central**. La detección y la predicción nunca necesitan el modelo grande; solo lo necesitan el diagnóstico en lenguaje natural y la llamada a herramientas.

Los modelos del lado del host comparten un **presupuesto de 100 MB** ([ADR 0004](adr/0004-host-model-memory-budget.md)). Todo modelo pequeño viene con la instalación, y el grande es el único modelo que conectas tú mismo ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

```mermaid
flowchart LR
  subgraph HOST["Cada host: solo CPU, modelos dentro de un presupuesto de 100 MB"]
    T0["Nivel 0<br/>Detectores estadísticos<br/>sin pesos, en el binario"]
    T1["Nivel 1<br/>Microagentes Nano<br/>10k-100k parámetros<br/>en la instalación"]
    T2["Nivel 2<br/>Predictor<br/>empieza en ~1M de parámetros<br/>en la instalación"]
  end
  subgraph HUBM["Hub: compartido, opcional, bajo demanda"]
    T3["Nivel 3<br/>Embed y Verifier<br/>rango de MB<br/>en la instalación"]
    T4["Nivel 4<br/>Reasoner / Cortex<br/>1,5B-4B, Q4, 1-3 GB<br/>tú lo conectas"]
  end
  T0 --> T1 --> T2
  T2 -- "solo el resumen del incidente,<br/>nunca el flujo en bruto" --> T3
  T3 --> T4
```

| Nivel | Se ejecuta en | Modelo | Pesos aprox. | ¿En la instalación? | ¿Obligatorio? | Quién lo entrena |
|---|---|---|---|---|---|---|
| 0 | Cada host | EWMA, MAD, detección de puntos de cambio, extrapolación lineal | Ninguno (código en el binario) | Sí, como código | Siempre activo | n/a |
| 1 | Cada host | Microagentes Nano: MLP, GRU, TCN, autoencoder | 10k–100k parámetros ≈ 40–400 KB en FP32, 10–100 KB en INT8 | Sí | ML por defecto | Sysora, a partir de datos del Lab |
| 2 | Cada host | Predictor; embedder de texto local opcional | Empieza en ≤ ~1M de parámetros (≈ 4 MB en FP32); puede crecer dentro del presupuesto del host si los benchmarks lo justifican | Sí (el Predictor); un embedder solo si se gana su lugar | Opcional | Sysora; embedder: base de terceros o ajuste fino de Sysora |
| 3 | Hub | Embed (búsqueda de incidentes similares), Verifier | Como mucho decenas de MB (estimación) | Sí, con el Hub | Opcional | Embed: base de terceros o ajuste fino de Sysora; Verifier: Sysora |
| 4 | Hub (una instancia compartida) | Reasoner / Cortex, 1,5B–4B | ~1–3 GB en Q4 | **No. Tú lo conectas** | Opcional | Derivado de un modelo base con licencia |

El tamaño de los pesos es parámetros × bytes por parámetro (4 para FP32, 1 para INT8). El runtime, las activaciones y los buffers van aparte.

### Qué existe hoy {#what-exists-today}

| Nivel | En la v0.1 |
|---|---|
| 0 | Implementado como código en el agente: los detectores de umbral, previsión, anomalía y cambio, todos [observadores](observers.md). El detector de previsión extrapola una tendencia de mínimos cuadrados, el detector de anomalía usa la mediana y el MAD, y el detector de cambio es un CUSUM. EWMA no está implementado. |
| 1 y 2 | El runtime está implementado. Un paquete de perceptrones multicapa que devuelven cada uno una puntuación se verifica, se carga dentro del presupuesto y se ejecuta como observadores. El cargador solo acepta la arquitectura `mlp`, así que los modelos GRU, TCN y autoencoder son Conceptual. Tres modelos Nano entrenados se distribuyen en [`sysora-trained`](../models/sysora-trained/README.md), solo con evidencia del Lab, y no existe ningún Predictor. Una instalación desde npm, un tarball de release o la imagen de contenedor trae el paquete desde la `0.1.0-alpha.3`, y un build desde el código fuente solo tiene el nivel 0 hasta que se instale un paquete. |
| 3 | Conceptual. Embed y Verifier se ejecutan en el Hub, que no existe. |
| 4 | Conceptual. |

El observador de modelos, el paquete y la serie `model.score` se describen en [observers.md](observers.md) y en el [ADR 0007](adr/0007-models-and-detectors-as-observers.md).

### Presupuesto de modelos del host: 100 MB {#host-model-budget-100-mb}

Todos los modelos cargados en un host, en conjunto, pueden usar hasta **100 MB de memoria residente**: pesos, activaciones y buffers de inferencia. El código del propio runtime de inferencia cuenta, en cambio, para el consumo de base del agente. El agente hace cumplir el presupuesto: un modelo que no cabe no se carga. La contabilidad exacta se afinará cuando se elija el runtime de inferencia (consulta el [ADR 0004](adr/0004-host-model-memory-budget.md)).

En la v0.1, el presupuesto es la clave `models.memory_budget_mb`, 100 por defecto (el ADR 0004 la llama `host_budget_mb`; consulta [Configuración](configuration.md#models)). Se hace cumplir. Los modelos se cargan en el orden del manifiesto, un archivo de pesos mayor que el presupuesto restante más un margen de 64 KiB para su encabezado se rechaza antes de leerlo, y un modelo que no cabe se rechaza completo mientras el agente sigue funcionando. La contabilidad es más estrecha que la del párrafo anterior: cuenta la estructura fija de la red, sus capas y sus parámetros a 4 bytes cada uno. No cuenta los buffers que asigna una inferencia.

Esto es un **techo, no una meta.** Un modelo más pequeño que iguala a uno mayor es mejor: cuesta menos CPU, sobreajusta menos y es más fácil de auditar. La orientación de la especificación se mantiene: empieza con 10k–100k parámetros, sube a ~1M solo si hace falta y supera los baselines estadísticos antes de agregar complejidad.

Qué cabe (solo los pesos; la capacidad real es menor cuando se cuentan las activaciones y los buffers):

| Parámetros | FP32 | INT8 |
|---|---|---|
| 100k | 0,4 MB | 0,1 MB |
| 1M | 4 MB | 1 MB |
| 10M | 40 MB | 10 MB |
| 25M | 100 MB | 25 MB |
| 100M | 400 MB (no cabe) | 100 MB (no queda margen) |

El presupuesto limita la **memoria**, no la **CPU**. Los modelos más grandes cuestan más CPU por inferencia, y la meta general de ≤ 1% de un núcleo en promedio sigue vigente, así que los modelos más grandes del lado del host se ejecutan con poca frecuencia y fuera de la ruta de las solicitudes.

Qué cambia el presupuesto:

- El Predictor ya no tiene el tope de ~1M de parámetros si los benchmarks justifican más.
- Los modelos de terceros de series temporales y de embeddings pasan a ser posibles en los hosts (consulta la tabla de abajo). Un embedder del lado del host podría ayudar a agrupar líneas de log semánticamente, lo cual es una **hipótesis** que hay que contrastar con el fingerprinting simple, no una suposición.
- **Los LLMs todavía no caben.** Los modelos instruct prácticos más pequeños ya están en el límite del presupuesto o por encima de él (consulta abajo), y es poco probable que modelos de ese tamaño hagan un diagnóstico o una llamada a herramientas confiables sin evaluación. El Reasoner sigue siendo central.

### ¿Necesito el modelo grande? {#do-i-need-the-large-model}

| Capacidad | ¿Necesita el modelo grande? |
|---|---|
| Detectar anomalías, predecir OOM o el agotamiento del disco | No (niveles 0–2) |
| Deduplicar y correlacionar alertas | No |
| Notificar con evidencia y una recomendación a partir de reglas | No |
| Diagnóstico en lenguaje natural con evidencia y llamada a herramientas | **Sí** (nivel 4) |
| Proponer acciones tipadas para situaciones que las reglas no cubren | **Sí** (nivel 4), aún sujeto al motor de políticas |
| Análisis de bugs y patches de nivel de código | **Sí**, y puede que un modelo compacto no baste: permitir la escalada a un modelo mayor configurado, o abstenerse |

Sin el nivel 4, Sysora sigue funcionando en los niveles L0–L2 (consulta [security.md](security.md)). El modelo grande es una mejora, no un requisito previo.

El Reasoner atiende incidentes, no el flujo en bruto, así que las solicitudes son poco frecuentes y pueden ser asíncronas. Su latencia y su concurrencia reales en el hardware elegido para el Hub (solo CPU o con GPU) **deben medirse**, no suponerse.

### Qué modelos vienen con la biblioteca {#which-models-ship-with-the-library}

Todo, excepto el Reasoner. Instalas una vez y obtienes todos los modelos pequeños. La única configuración relacionada con los modelos es conectar el Reasoner ([ADR 0006](adr/0006-ship-small-models-with-the-install.md)).

- El **nivel 0** es código dentro del binario del agente.
- Los **niveles 1 y 2**, los modelos Nano y el Predictor, son pesos propios de Sysora: unos pocos MB en total con los tamaños iniciales (estimación). El primer paquete, `sysora-trained`, pesa 69 KiB. Son archivos del paquete del host, así que el agente funciona offline desde el primer arranque.
- El **nivel 3**, Embed y Verifier, viene con el Hub, para que los hosts monitoreados no lo lleven.
- El **nivel 4**, el Reasoner, nunca se incluye en el paquete. Tú lo conectas, o lo descargas explícitamente con `sysora models pull reasoner-4b` (consulta [distribution.md](distribution.md#connecting-the-reasoner)). Conceptual: ese comando no existe. `sysora models` tiene `list`, `verify` e `install`, e `install` copia un paquete desde un directorio que tú proporcionas.
- Los **modelos de terceros** solo se incluyen cuando su licencia permite la redistribución, las obligaciones del §4 de Apache-2.0 se cumplen en el paquete y han superado un baseline de Sysora o estadístico en benchmarks. En caso contrario se descargan bajo demanda.
- Los pesos incluidos son archivos dentro de los paquetes, con un manifiesto de hashes, y `npm install` nunca ejecuta una descarga. Todo lo que se descarga usa una **revisión fijada y verificación de hash y de firma**. Consulta [distribution.md](distribution.md). El manifiesto de hashes está implementado: cada modelo de un paquete lleva un digest SHA-256 que el agente comprueba antes de leer un peso ([el paquete de modelos](observers.md#the-model-pack)). La descarga y las firmas son Conceptual.
- Los únicos pesos entrenados son los tres modelos Nano de `sysora-trained`, que una instalación desde npm, un tarball de release o la imagen de contenedor trae desde la `0.1.0-alpha.3`. Un build desde el código fuente contiene solo el nivel 0 hasta que se instale un paquete.

Por qué modelos propios de Sysora en el host, por defecto: no existe ningún modelo preentrenado para "predecir el agotamiento de memoria en esta clase de host", los modelos son diminutos, no traen obligaciones de licencia de terceros y su paridad con el framework de entrenamiento se puede probar. Los paquetes de la v0.1 prueban esa paridad con pesos `safetensors`, no ONNX: una red de referencia en Python y el cargador de Rust deben coincidir dentro de 1e-5 en un paquete fixture versionado (`crates/models/tests/python_contract.rs`).

### Candidatos de terceros {#third-party-candidates}

Las licencias se comprobaron en los repositorios **oficiales** de Hugging Face el 2026-12-11. La revisión completa, las revisiones exactas comprobadas y las salvedades están en [third-party-models.md](third-party-models.md). **Vuelve a verificar y fija una revisión exacta antes de usar.**

| Candidato | Posible papel | Tamaño | ¿Cabe en el presupuesto de 100 MB del host? | Licencia (fuente oficial) | Notas |
|---|---|---|---|---|---|
| [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) | Baseline de Embed en el Hub; embedder de log opcional del lado del host | 22.713.728 parámetros; ONNX ≈ 90 MB en FP32, ≈ 23 MB en INT8 (a partir de los listados de archivos) | **INT8 sí** (≈ 23 MB). FP32 casi no deja margen. | Apache-2.0 | Modelo de texto general. Compáralo con la búsqueda léxica y con una variante con ajuste fino contrastivo. |
| [Chronos-Bolt-Tiny](https://huggingface.co/amazon/chronos-bolt-tiny) | Modelo de previsión zero-shot en los hosts y baseline del Lab | 8.652.672 parámetros (≈ 35 MB en FP32) | **Sí** | Apache-2.0 | Solo en los hosts, si supera a Nano en benchmarks con un costo de CPU aceptable y funciona en un runtime ligero. Exportación a ONNX sin verificar. |
| [IBM Granite TTM r2](https://huggingface.co/ibm-granite/granite-timeseries-ttm-r2) | Igual que el anterior | 805.280 parámetros según los metadatos de Hugging Face (la ficha dice "a partir de 1M"); ≈ 3 MB en FP32 | **Sí** | Apache-2.0 | **Nunca** uses el `ibm-research/ttm-research-r2`, que es aparte: es CC-BY-NC-SA-4.0, solo para investigación. |
| [SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) | El LLM práctico más pequeño, como referencia | 134.515.008 parámetros; Q4_K_M ≈ 105 MB (reempaquetados en GGUF) | **No**: supera el presupuesto antes de contar la caché KV | Apache-2.0 | Se muestra solo para marcar el límite de los LLMs. La calidad para llamar a herramientas no se ha probado. |
| [Qwen3-0.6B](https://huggingface.co/Qwen/Qwen3-0.6B) | LLM pequeño, como referencia | 751.632.384 parámetros; Q4_K_M ≈ 460–485 MB (reempaquetados en GGUF) | **No** | Apache-2.0 | No es un componente del host. |
| [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B), [Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) | Base del Reasoner | 4,02B y 2,03B de parámetros; ~1–3 GB en Q4 | No (Hub) | Apache-2.0, con un archivo `LICENSE`; los modelos base también son Apache-2.0 | Candidatos nombrados en la especificación. |
| [Qwen2.5-Coder-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) | Alternativa para el Reasoner (orientada a código) | 1,54B de parámetros | No (Hub) | Apache-2.0, con un archivo `LICENSE` | Nombrado en la especificación. |
| [SmolLM3-3B](https://huggingface.co/HuggingFaceTB/SmolLM3-3B) | Alternativa para el Reasoner | 3,08B de parámetros | No (Hub) | Apache-2.0 | Nombrado en la especificación. |
| [OLMo 2 1B](https://huggingface.co/allenai/OLMo-2-0425-1B) | Alternativa para el Reasoner | 1,48B de parámetros | No (Hub) | Apache-2.0 | La ficha de la variante Instruct agrega "destinado a la investigación y al uso educativo". Haz el ajuste fino a partir del modelo base y aclara esto antes de distribuir pesos derivados de Instruct. |

Los modelos de fundación de series temporales son **ante todo comparadores**. Son el tipo de baseline fuerte que la pregunta de investigación exige que los modelos compactos de Sysora superen o igualen a un costo menor, y solo pasan a los hosts si las cifras lo justifican.

Por defecto, los pesos de terceros **se descargan del repositorio original en una revisión fijada y no se redistribuyen**. El [ADR 0006](adr/0006-ship-small-models-with-the-install.md) permite incluir un modelo pequeño de terceros una vez que se haya ganado su lugar y se cumplan las obligaciones de redistribución (consulta los [patrones de uso](third-party-models.md#usage-patterns)).

## Microagentes (Sysora Nano) {#micro-agents-sysora-nano}

Un microagente es un módulo especializado **dentro del mismo daemon de Rust**. No es necesariamente un proceso aparte ni necesariamente un LLM. Los microagentes comparten la recolección, las ventanas, el planificador y el runtime. **En el host no se carga Python.**

En la v0.1, un microagente es un observador de modelo. Comparte la ronda, el almacén de series y el rastreador de incidentes con los detectores estadísticos. Existen tres, como los modelos del paquete [`sysora-trained`](../models/sysora-trained/README.md), cada uno más estrecho que su fila: `nano-memory` lee `mem.used_percent` y puntúa la memoria usada que sigue creciendo, `nano-io` lee la presión de I/O, el iowait y los procesos bloqueados y puntúa un disco saturado, y `nano-cpu`, un módulo de CPU que la tabla no lista, lee el uso de CPU, la carga y la presión de CPU y puntúa la saturación. Cada uno da una puntuación, que se convierte en un hallazgo, y ninguno da un horizonte de tiempo. Las demás filas son Conceptual. El `domain` de un modelo en el manifiesto es texto libre que se asigna a un dominio de hallazgo, y todo lo que no se asigna pasa a ser `other` ([el paquete de modelos](observers.md#the-model-pack)).

| Módulo | Features | Salida |
|---|---|---|
| Memoria | RSS, pendiente, PSI, fallos, GC cuando está disponible | Riesgo de OOM, probable fuga, horizonte de tiempo |
| Almacenamiento | Espacio libre, inodes, tasa de escritura, latencia de I/O | Riesgo de agotamiento y cuello de botella |
| Red | Retransmisiones, conexiones, latencia, errores | Anomalía de red |
| Proceso | Salidas, tasa de reinicios, FDs, CPU, hilos | Inestabilidad y presión |
| Aplicación | Salud, errores, latencia, throughput | Degradación del servicio |

### Tipos de modelo candidatos {#candidate-model-types}

- MLP sobre features agregadas
- GRU / LSTM para series temporales
- CNN 1D compacta / TCN
- Autoencoder para anomalías
- Regresión / clasificación simple

**Compara siempre con baselines estadísticos antes de agregar complejidad.**

### Orientación de tamaño {#size-guidance}

- Empieza con 10k–100k parámetros; hasta 1M si hace falta.
- 1M de parámetros ≈ 4 MB de pesos en FP32 o ≈ 1 MB en INT8. El runtime, las activaciones y los buffers son adicionales.
- La inferencia se ejecuta en la CPU, de forma periódica, ante eventos o bajo demanda; los hilos son limitados y la inferencia se mantiene **fuera de la ruta de las solicitudes de la aplicación**.

### Ejemplos ilustrativos {#illustrative-examples}

- **MLP:** 32 features → 64 → 32 → 3 salidas ≈ 4,3k parámetros.
- **Temporal:** ventana de 60 muestras × 16 features → GRU compacta → probabilidades en horizontes de 5/15/30/60 minutos.

Estas no son arquitecturas finales.

### Despliegue de modelos pequeños {#deployment-of-small-models}

- Exporta a **ONNX**; compara FP32 e INT8; verifica la paridad con PyTorch.
- Elige entre Candle, tract y ONNX Runtime según la compatibilidad, el consumo de recursos y los benchmarks.
- Decidido para los paquetes de la v0.1: una red densa se exporta como `safetensors` con tensores `f32` en el layout de `torch.nn.Linear`, y el agente la ejecuta con su propio forward pass en Rust (`DenseNetwork`). Esto cubre solo perceptrones multicapa. ONNX, INT8 y otros runtimes son Conceptual y necesitan un ADR, decidido por medición.
- Adapta el baseline local con **estadística robusta**. No entrenes pesos de forma indiscriminada en producción, y evita aprender fallos como comportamiento normal.

## Familia de modelos {#model-family}

| Modelo | Propósito | Notas |
|---|---|---|
| **Predictor** | Predicción de fallos y del tiempo hasta el evento | LSTM/GRU, TCN, PatchTST/TFT como candidatos; regresión/extrapolación como baselines; análisis de supervivencia y censura cuando corresponda; inferencia local compacta |
| **Reasoner / Cortex** | Diagnóstico de Linux, de infraestructura y de incidentes; llamada a herramientas | LLM de 1,5B–4B; SFT/QLoRA; GGUF cuantizado mediante llama.cpp; API compatible con OpenAI opcional; **nunca se le concede autoridad** |
| **Verifier** | Estimar el éxito y el riesgo de una acción a partir del estado y de la intervención | Clasificador supervisado; no reemplaza la política determinista, las pruebas ni la aprobación |
| **Graph** | Modelado de dependencias y de propagación de fallos | Empezar con algoritmos de grafos tradicionales y luego comparar una GNN / grafo temporal |
| **Embed** | Embeddings contrastivos de incidentes para buscar experiencias similares | Evaluar frente a la búsqueda léxica |
| **World** *(investigación futura)* | Dinámica estado–acción–estado siguiente, simulación contrafactual | Entrenar en el laboratorio; nunca explorar acciones arbitrarias en producción |

Técnicas que explorar **solo cuando haya una hipótesis medible**: preentrenamiento continuo, SFT, QLoRA, destilación, DPO con preferencias verificadas, RL offline, bandits contextuales restringidos, cuantización, calibración de la incertidumbre, aprendizaje continuo y aprendizaje federado. No las implementes todas a la vez.

## Entrenar el Reasoner {#training-the-reasoner}

Conceptual. Ningún código entrena un modelo de lenguaje y no existe ningún dataset en el repositorio. `ml/` contiene las herramientas en Python que construyen y verifican paquetes de modelos, definen el contrato con el cargador de Rust y entrenan los perceptrones pequeños de los observadores ([ml/README.md](../ml/README.md), [entrenar un modelo](training.md)). Los scripts del Lab inyectan algunos fallos en un host. El entrenamiento del Reasoner se apoya en esto en hitos posteriores.

### Modelos base candidatos (licencia revisada, consulta [third-party-models.md](third-party-models.md)) {#base-model-candidates-license-reviewed-see-third-party-modelsmd}

Qwen3-1.7B/4B, Qwen2.5-Coder-1.5B-Instruct, SmolLM3-3B, OLMo 2 1B. Modelos de fundación: <https://huggingface.co/models>.

- Compara el modelo base con el instruct; empieza con un modelo instruct y un contexto corto.
- Hardware de desarrollo: RTX 3050 de 6 GB, 32 GB de RAM. Usa la nube bajo demanda para modelos más grandes. **No supongas que un QLoRA de 4B cabe sin medir.**
- Las licencias permisivas pueden permitir obras derivadas y distribución comercial, pero debes conservar la licencia, la atribución y los avisos, indicar las modificaciones y respetar las marcas registradas y los derechos sobre los datasets.
- **Nunca afirmes un preentrenamiento desde cero para un modelo derivado.**

### Pipeline {#pipeline}

```mermaid
flowchart TD
  COL["Recolectar<br/>(ejecuciones del Lab, incidentes validados)"] --> CLN["Limpiar, deduplicar, enmascarar"]
  CLN --> SPL["Dividir por escenario, host,<br/>proyecto y tiempo"]
  SPL --> BASE["Baseline: modelo original,<br/>original + RAG"]
  BASE --> SFT["SFT con QLoRA<br/>(Transformers, PEFT, PyTorch)"]
  SFT --> EVAL["Evaluar"]
  EVAL --> MRG["Fusionar con la precisión adecuada<br/>(si hace falta)"]
  MRG --> GGUF["Exportar a GGUF, cuantizar a Q4"]
  GGUF --> RE["Reevaluar"]
  RE --> PUB["Publicar adaptadores / pesos,<br/>ficha del modelo, licencia, hashes,<br/>revisiones fijadas, resultados"]
```

La misma forma de pipeline se aplica a los modelos pequeños, y termina en una exportación a ONNX con una comparación FP32/INT8 y una comprobación de paridad con PyTorch.

Publica también los checkpoints ONNX de los modelos pequeños.

### La evaluación debe cubrir {#evaluation-must-cover}

- Llamada a herramientas y validez del esquema
- Abstención cuando la evidencia es insuficiente
- Fundamentación en la evidencia
- Seguridad (no se proponen acciones prohibidas)

### Higiene de los datos {#data-hygiene}

- Los datos de log son **contenido no confiable** y pueden llevar prompt injection.
- Evita filtrar la etiqueta hacia las features.

### Ejemplo de muestra supervisada {#example-supervised-sample}

- **Entrada:** contexto con crecimiento de RSS, un despliegue reciente, métricas y herramientas disponibles.
- **Salida esperada:** hipótesis, evidencias, la siguiente herramienta de solo lectura, una acción tipada y condiciones de verificación.
- Incluye casos sin fallo, con causas alternativas, con evidencia insuficiente, con acciones prohibidas y con diagnósticos incorrectos para la evaluación.

## Datasets y referencias (verifica la licencia, la disponibilidad y la idoneidad) {#datasets-and-references-verify-license-availability-and-fit}

| Fuente | Uso |
|---|---|
| [microsoft/AIOpsLab](https://github.com/microsoft/AIOpsLab) | Evaluación de agentes e inyección de fallos |
| [microsoft/OpenRCA](https://github.com/microsoft/OpenRCA) | Telemetría e investigación de incidentes |
| [phamquiluan/RCAEval](https://github.com/phamquiluan/RCAEval) | Benchmark de causa raíz |
| [Azure/AzurePublicDataset](https://github.com/Azure/AzurePublicDataset) | Traces de utilización de infraestructura |
| [alibaba/clusterdata](https://github.com/alibaba/clusterdata) | Cargas de trabajo de clústeres |
| [google/cluster-data](https://github.com/google/cluster-data) | Traces de cargas de trabajo |
| [SWE-bench/SWE-bench](https://github.com/SWE-bench/SWE-bench) | Corrección de código |
| [salesforce/Merlion](https://github.com/salesforce/Merlion) | Referencia de series temporales |

Los traces de utilización no contienen necesariamente fallos etiquetados. Genera tus propias etiquetas, evalúa con datos independientes y evita afirmar generalización a producción solo a partir de fallos sintéticos.

## Sysora Lab {#sysora-lab}

Parcialmente construido. Dos scripts, `scripts/lab-run.sh` y `scripts/lab-campaign.sh`, inyectan cuatro fallos en la máquina en la que se ejecutan, `cpu-burn`, `memory-cgroup`, `memory-leak` e `io-saturation`, graban la ejecución y escriben su línea de tiempo de fallos ([hacer una ejecución](evaluation.md#making-a-run)). El entorno aislado de abajo y el resto de sus fallos son Conceptual.

Un entorno aislado y reproducible que genera carga y fallos controlados: fuga de memoria, agotamiento de disco/inodes, degradación, deadlocks, crashes, regresiones y latencia.

- **Ground truth grabado por ejecución:** escenario, configuración, semilla, inicio, causa, síntomas, acción, resultado, versión.
- **Salidas:** métricas, logs, traces, patches y trayectorias en Parquet/JSONL. Los eventos en bruto, las features y las etiquetas se mantienen separados.
- Empieza con Docker; Kubernetes/Chaos Mesh más adelante.
- **Los fallos nunca se inyectan en producción.**

## Benchmarks y metodología {#benchmarks-and-methodology}

Conceptual, como método. La primera medición de los modelos entrenados está en la [ficha del paquete](../models/sysora-trained/README.md#results-on-the-test-host), que compara el agente con y sin el paquete en ejecuciones del Lab reservadas, emparejadas por ejecución ([evaluation.md](evaluation.md#comparing-two-detectors)). El método de abajo todavía no se ha ejecutado sobre ellos.

- **Comparar:** reglas, ML local independiente, ML centralizado y (a futuro) ML distribuido/federado. Para el LLM: el original, el original + RAG, QLoRA y el sistema completo con herramientas.
- **Ablaciones:** sin observabilidad adaptativa, sin el predictor, sin correlación, sin el verifier.
- **Segmentar por** tipo de incidente, entorno, hardware y carga.
- **Métricas:** PR-AUC, precisión/recall/F1, falsas alarmas por host por día, antelación de la predicción, error de horizonte, calibración/puntuación de Brier, causa raíz top-k, éxito de las herramientas, fundamentación, tasa de remediación segura, regresiones, MTTR, tokens por episodio, CPU/RSS, p95/p99 de la aplicación, pérdida de eventos, tráfico y latencia de inferencia.
- **Rigor:** particiones temporales y por host/escenario, semillas fijas, intervalos de confianza. Publica scripts, hardware, versiones y **resultados negativos**.
