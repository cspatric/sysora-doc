# Módulos y fronteras {#modules-and-boundaries}

> Los diez crates de la primera tabla existen. Todo lo que viene después es una propuesta, y un crate de esa parte se crea cuando empieza su hito, no antes. Las reglas están pensadas para que las haga cumplir una prueba, y esa prueba está descrita en [Cumplimiento de las reglas](#enforcement) y todavía no existe.

La [arquitectura de autonomía](autonomy.md) y el [runtime de agentes](agent-runtime.md) agregan mucha capacidad a un sistema cuyo agente mide unos 6 MiB residentes y 3,5 MB en disco. La forma de conservar eso es decidir, antes de que exista el código, qué crates pueden conocer a cuáles, y hacer que el build falle cuando la respuesta sea incorrecta.

## Principios {#principles}

1. **Un crate existe por una frontera.** Una frontera es una dependencia que no debe existir, un binario que debe seguir siendo pequeño o un privilegio que debe seguir separado. Un módulo que es solo una forma ordenada de dividir el código sigue siendo un módulo.
2. **Las dependencias apuntan hacia abajo.** Un crate depende de crates de su propia capa o de una inferior. Un crate inferior nunca sabe qué hay por encima de él.
3. **El binario del host es un presupuesto.** Lo que se enlaza en el agente por host lo decide una regla y se comprueba, porque cada dependencia ahí se paga en cada máquina monitoreada.
4. **La autoridad es una frontera de crate.** El código que puede ejecutar acciones en un sistema tiene una lista cerrada de dependencias y ningún código de modelo dentro.
5. **Python queda fuera.** Python y Rust se encuentran solo a través de archivos con un formato versionado, nunca mediante una llamada a una biblioteca en el runtime.
6. **Ningún `unsafe` en el código propio de Sysora.** El workspace lo prohíbe hoy y seguirá prohibiéndolo. Las funciones del sistema operativo que lo necesitan, como la carga de eBPF, el sandboxing y las llamadas al sistema, llegan a través de crates auditados que se admiten uno por uno mediante un ADR.

## Qué existe {#what-exists}

| Crate | Función | Depende de (Sysora) | Líneas de Rust, pruebas incluidas |
|---|---|---|---|
| `sysora-telemetry` | Tipos de métrica, etiqueta, muestra, clave de serie, timestamp, unidad y duración | ninguna | 1.399 |
| `sysora-host` | Las rutas del host observado, para que un pod pueda observar su nodo | ninguna | 126 |
| `sysora-models` | Formato del paquete de modelos, manifiesto, integridad, presupuesto de memoria, propagación hacia adelante de una red densa | ninguna | 1.733 |
| `sysora-event-engine` | Almacén de series, buffers circulares y ventanas | telemetry | 1.111 |
| `sysora-collectors` | Los 13 recolectores, el seguimiento de tasas y el conjunto de recolectores con salud y backoff | host, telemetry | 9.335 |
| `sysora-cloud` | Detección sin conexión de proveedor, orquestador, runtime de contenedores y virtualización | host, telemetry | 1.513 |
| `sysora-observers` | Evaluadores de umbral, previsión, anomalía y cambio, el observador de modelos, histéresis, hallazgos e incidentes | event-engine, models, telemetry | 5.315 |
| `sysora-agent` | La raíz de composición: configuración, bucle de ticks, sinks, archivo de estado, apagado | cloud, collectors, event-engine, host, models, observers, telemetry | 5.165 |
| `sysora-prompt` | Prompts de terminal, un spinner y una pantalla virtual para pruebas | ninguna | 3.704 |
| `sysora-cli` | El binario `sysora`: `init`, `agent`, `stop`, `run`, `snapshot`, `status`, `incidents`, `diagnose`, `health`, `doctor`, `config`, `models` con `list`, `verify` e `install`, `replay`, `trace`, `completions`, `version`, y el menú de bienvenida | agent, cloud, collectors, event-engine, host, models, observers, prompt, telemetry | 10.936 |

Los conteos de líneas son `wc -l` sobre cada archivo `.rs` del directorio del crate, medidos el 2026-12-14. `sysora-prompt` no depende de ningún crate de Sysora, y solo `sysora-cli` depende de él. Es una hoja del binario del host y no agrega ningún paquete externo: usa `rustix` y `thiserror`, que el workspace ya tenía. Las cifras de unos 6 MiB residentes y 3,5 MB en disco de este documento se midieron antes de que existieran `sysora-prompt` y los comandos `agent`, `stop`, `incidents`, `diagnose` y `models install`, y no se han vuelto a medir. **Verify.**

Las dependencias externas son pocas: `clap`, `clap_complete`, `rustix`, `safetensors`, `serde`, `serde_json`, `sha2`, `signal-hook`, `thiserror`, `toml`, `tracing` y `tracing-subscriber`, todas declaradas una sola vez en el workspace. No hay runtime asíncrono ni pila de HTTP o TLS. Por eso el agente es pequeño, y es la propiedad que defienden las reglas de abajo.

## El mapa objetivo {#the-target-map}

Los crates marcados como **nuevo** son propuestas. "Requiere" nombra el hito de la [hoja de ruta](roadmap.md) que crea el crate.

### Compartido {#shared}

| Crate | Función | Requiere |
|---|---|---|
| `sysora-telemetry` (crece) | Agrega los tipos de registro con versión de esquema de los [contratos de datos](autonomy.md#data-contracts), el vocabulario de calidad de datos y de capacidades del [ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md) y los identificadores de evidencia | M0 |
| `sysora-protocol` **nuevo** | Los tipos que viajan entre el agente del host y el Hub. Solo tipos y codec, sin transporte | M10 |
| `sysora-tool` **nuevo** | El trait de herramienta, declaraciones, esquemas, clases de riesgo, concesiones de capacidad y handles. Sin runtime asíncrono, sin red, sin modelo | M9 |
| `sysora-audit` **nuevo** | El registro de auditoría encadenado por hash, checkpoints y verificación | I1 |
| `sysora-secret` **nuevo** | Referencias a credenciales, los tipos de secreto que no se imprimen y los cargadores. El único crate que guarda bytes de secretos | I0 |

### Plano del host {#host-plane}

| Crate | Función | Requiere |
|---|---|---|
| `sysora-collectors`, `sysora-cloud` (crecen) | Más fuentes, fuentes de eventos, plazos de lectura, el registro de capacidades | M0 a M5 |
| `sysora-event-engine` (crece) | Niveles de múltiple resolución, cuotas por propietario, resultados de ventana que llevan su estado | M0, M1 |
| `sysora-entities` **nuevo** | La tabla de entidades, la identidad y el grafo temporal | M2, M6 |
| `sysora-features` **nuevo** | La especificación de la extracción de features y su implementación en Rust, probada contra vectores producidos por Python | M7 |
| `sysora-models` (crece) | Más arquitecturas, y el runtime de inferencia elegido mediante un ADR | M7 |
| `sysora-observers` (crece) | El mismo contrato. Los evaluadores manejan cada estado de los datos | M0 |
| `sysora-probes` **nuevo** | Las herramientas tipadas de solo lectura del host, con su modelo de costo y sus presupuestos | M9 |
| `sysora-cognition` **nuevo** | El blackboard, el trait de política, los agentes del host y el constructor del expediente del caso | M9 |
| `sysora-agent` (crece) | El governor, planificaciones independientes, colas acotadas, los sinks | M1 |
| `sysora-cli` | El binario `sysora`. `init` existe para los ajustes de hoy. Gana los comandos de configuración de proveedores y de agentes, y `init` los pide cuando existan. Consulta [empaquetado](#packaging) | I0 |

### Plano de inteligencia {#intelligence-plane}

| Crate | Función | Requiere |
|---|---|---|
| `sysora-provider` | El trait de proveedor y los tipos neutros de solicitud, mensaje, evento y error. Ningún código de fabricante | I0 |
| `sysora-provider-openai`, `-ollama`, `-anthropic`, `-bedrock`, `-gguf` | Un adaptador por crate, cada uno detrás de una feature de la raíz de composición | I0, I3 |
| `sysora-harness` | Sesiones, el bucle, la construcción y la compresión de contexto, presupuestos, aprobaciones, el almacén de sesiones | I1 |
| `sysora-policy` | El motor de políticas tipado. Las entradas son solicitudes tipadas y las salidas son decisiones. No puede enlazar un crate de proveedor | I2 |
| `sysora-code` | Acceso a repositorios, búsqueda, consultas de sintaxis, símbolos, patches. Ningún modelo | I4 |
| `sysora-sandbox` | Backends de sandbox, workspaces, límites de recursos y las fixtures de las pruebas de escape | I5 |
| `sysora-coder` | El rol del Coder: ubicar código, el bucle de patches, la detección de regresiones, la revisión de diffs | I6 |
| `sysora-mcp` | Cliente y servidor MCP | I4, I7 |
| `sysora-hub` | Ingesta, almacenamiento, flota, expedientes de caso, la API para la Console y la CLI | M10 |
| `sysora-console` | La interfaz web que sirve el Hub | después de M10 |

### Plano de ejecución {#execution-plane}

| Crate | Función | Requiere |
|---|---|---|
| `sysora-executor` | El catálogo cerrado de acciones, comprobaciones de firma y de precondiciones, ejecución simulada, verificación y reversión. Sin shell | I9 |

### Fuera del runtime {#outside-the-runtime}

| Ruta | Función |
|---|---|
| `ml/` | Python para datasets, entrenamiento y evaluación. Lee y escribe los formatos que se listan en [la frontera con Python](#the-boundary-with-python) |
| `lab/` | El harness de inyección de fallos y de carga de trabajo. Rust y shell, que se ejecuta solo en máquinas hechas para ello ([plan de investigación](research-plan.md#environments)). Sus primeros scripts están hoy en `scripts/` |
| `tools/` | Programas de build y de comprobación, como la comprobación de dependencias. No forman parte de ningún binario de release |

## Capas y reglas {#layers-and-rules}

```mermaid
flowchart TB
  subgraph L4["Capa 4: binarios y raíces de composición"]
    CLI["sysora-cli"]
    AGT["sysora-agent"]
    HUB["sysora-hub"]
    EXE["sysora-executor"]
  end
  subgraph L3["Capa 3: cognición y orquestación"]
    COG["cognition"]
    HAR["harness"]
    COD["coder"]
    MCP["mcp"]
    PRB["probes"]
  end
  subgraph L2["Capa 2: sensorización, evaluación y capacidad"]
    COL["collectors, cloud"]
    OBS["observers"]
    ENT["entities"]
    COD2["code"]
    SBX["sandbox"]
    POL["policy"]
    PRV["provider y adaptadores"]
  end
  subgraph L1["Capa 1: motores"]
    EVE["event-engine"]
    MOD["models, features"]
    TOOL["tool"]
    AUD["audit"]
  end
  subgraph L0["Capa 0: tipos"]
    TEL["telemetry"]
    HST["host"]
    PRO["protocol"]
    SEC["secret"]
  end
  L4 --> L3 --> L2 --> L1 --> L0
```

Un crate puede depender de crates de su propia capa o de una inferior. Dentro del diagrama, las reglas específicas que importan más que la división en capas son estas:

| Regla | Enunciado | Por qué |
|---|---|---|
| R1 | El cierre de dependencias del agente del host no contiene ningún crate de proveedor, harness, coder, sandbox, MCP, Hub ni cliente HTTP | Mantiene pequeño el host monitoreado y sin la superficie de red de un cliente de modelos |
| R2 | El plano del host y el plano de inteligencia solo se encuentran a través de `sysora-protocol` y `sysora-tool` | Una única costura estrecha y tipada, que se puede revisar y someter a fuzzing |
| R3 | `sysora-executor` depende de una lista de permitidos de crates, y ninguno de ellos es un crate de modelo, proveedor, harness, MCP ni Coder | El código de modelo no puede llegar al código que tiene la autoridad |
| R4 | `sysora-policy` no depende de ningún crate de proveedor y no hace parsing de texto de modelo | La decisión es independiente de aquello que juzga ([ADR 0014](adr/0014-reasoning-separate-from-execution.md)) |
| R5 | Los adaptadores de proveedor son hojas. Nada depende de un adaptador salvo una raíz de composición, detrás de una feature | Un fabricante nuevo es un crate nuevo y ningún otro cambio |
| R6 | Solo `sysora-secret` lee bytes de secretos. Los demás crates guardan referencias y secretos tipados que no se pueden formatear ni serializar | Una fuga exige un cambio de código en un único crate revisado |
| R7 | Ningún Python en un artefacto de release. El lock file no contiene ningún binding a un intérprete, y ninguna imagen instala uno | Python se queda en la investigación |
| R8 | `unsafe` está prohibido en los crates de Sysora. Una dependencia que lo necesita se admite mediante un ADR y se lista en `deny.toml` | El compilador comprueba la seguridad de memoria de nuestro propio código |
| R9 | Las dependencias pesadas van detrás de features que están desactivadas en el build del host: pilas TLS más allá del cliente del Hub, runtimes asíncronos, parsers de código fuente, motores de inferencia | Un build por defecto pequeño |
| R10 | Las herramientas son la única forma en que un agente actúa, y reciben handles de capacidad para lo que se les concedió, nunca el entorno del proceso | [ADR 0012](adr/0012-agents-separate-from-sensing.md), SR-1 y SR-22 en el [modelo de amenazas](threat-model.md#security-requirements) |

## Contratos de frontera {#boundary-contracts}

Lo que cruza cada frontera, y en qué tipo. Cada fila es un contrato que recibe un golden file y, en las cuatro primeras, un fuzz target.

| Frontera | Transporta | Formato | Versionado |
|---|---|---|---|
| Del agente del host al Hub | Registros: muestras resumidas, hallazgos, eventos de incidente, informes de capacidad, evidencias | Mensajes de `sysora-protocol` | Versión explícita del esquema e identificador de arranque en cada registro, con una ventana de compatibilidad documentada |
| Del Hub al agente del host | Solicitudes de probe y presupuestos | Mensajes de `sysora-protocol`, validados de nuevo en el host | Igual |
| Del harness a la herramienta | Una llamada tipada y una concesión | Tipos de `sysora-tool` | El hash del catálogo de herramientas se registra en cada sesión |
| Del harness al proveedor | Los tipos neutros de solicitud, mensaje y evento | Tipos de `sysora-provider` | Los adaptadores convierten desde y hacia el formato del fabricante |
| Del harness a la política | Una solicitud tipada: quién, qué capacidad, qué alcance, qué contexto | Tipos de `sysora-policy` | Los archivos de política están versionados y su hash se graba en el registro de auditoría |
| De la política al ejecutor | Una acción firmada: entrada del catálogo, argumentos, precondiciones, vencimiento, nonce | Sobre firmado | El catálogo está versionado y es cerrado |
| De cualquier cosa a la auditoría | Una entrada que lleva el hash de la anterior | Entradas de `sysora-audit` | Los checkpoints de la cadena están firmados |
| Del sandbox a cualquier cosa | Un resultado: código de salida, salida, artefactos, uso de recursos | Tipos de `sysora-sandbox` | Ninguno más allá de la versión del crate |
| De Python a Rust | Paquetes de modelos, vectores de features, archivos de calibración | Archivos, más abajo | Una versión de formato en cada archivo |
| De Rust a Python | Series grabadas, trayectorias, resultados de evaluación | Archivos, más abajo | Una versión de formato en cada archivo |

## La frontera con Python {#the-boundary-with-python}

El runtime no importa Python y Python no importa el runtime. Los dos lados comparten especificaciones y archivos.

| Artefacto | Productor | Consumidor | Garantía |
|---|---|---|---|
| Especificación de features | Un documento en `docs/` y un archivo legible por máquina | Ambos | Una implementación en Rust y otra en Python pasan los mismos vectores golden, de modo que una feature significa lo mismo en el entrenamiento y en producción |
| Paquete de modelos | Exportación de `ml/` | `sysora-models` | Las comprobaciones de integridad y de presupuesto de memoria que existen hoy |
| Series grabadas | El sink del grabador del agente | `ml/` | Versionadas, con el estado de capacidad de cada serie para que un dato ausente nunca se lea como cero |
| Trayectorias | La exportación del harness, tras la ocultación de datos sensibles | `ml/` | Los resultados se adjuntan y se verifican, y se registran el modelo generador y sus términos |
| Informes de evaluación | `ml/` | El proceso de release | Un informe indica la partición, los baselines y los intervalos |

## Empaquetado {#packaging}

El agente del host y el lado central tienen necesidades distintas, así que son artefactos distintos, aunque un único front end de línea de comandos sirva a ambos.

| Artefacto | Contiene | Target |
|---|---|---|
| `sysora` (host) | Los crates de la v0.1, los crates de entidades, features y cognición, el cliente del Hub y los probes tipados | Sigue siendo pequeño. 3,5 MB hoy. **Target, por validar:** como máximo 10 MB, sin símbolos, en las arquitecturas admitidas, y memoria residente dentro del [presupuesto](budgets.md#the-envelope) |
| `sysora-hub` | El Hub, el harness, proveedores, herramientas, inteligencia de código, MCP y la Console | Se informa, sin tope. Se ejecuta en un servidor o una estación de trabajo |
| `sysora-executor` | El ejecutor y sus dependencias | Tan pequeño como lo permita su catálogo de acciones |

Si los dos primeros comparten una sola línea de comandos con features o se distribuyen como programas separados es una pregunta abierta en [runtime de agentes](agent-runtime.md#open-questions). De cualquier modo, el build del host debe cumplir la regla R1.

## Cumplimiento de las reglas {#enforcement}

Las reglas de arriba son propiedades del build, así que una prueba las comprueba, y una checklist de revisión cubre lo que la prueba no puede.

- **La prueba de dependencias.** Un programa en `tools/` lee el grafo del workspace con `cargo metadata`, asigna cada crate a una capa y a un plano a partir de una tabla incluida en el repositorio, y falla ante cualquier arista que rompa una regla. Calcula el cierre de dependencias de cada binario y lo compara con una lista de permitidos, para R1 y R3. El CI la ejecuta en cada pull request.
- **`cargo deny`.** La configuración actual prohíbe por licencia y por fuente. Gana prohibiciones de bindings de intérpretes (R7) y una lista de crates que solo pueden aparecer detrás de una feature con nombre (R9).
- **El lint de `unsafe`.** El lint del workspace se mantiene en `forbid` (R8).
- **Presupuestos de tamaño y de cierre.** El CI registra el tamaño sin símbolos de cada binario y el número de crates de su cierre, y falla cuando el agente del host se pasa de su presupuesto sin un ADR que lo aumente.
- **Checklist de revisión para un crate o una dependencia nueva.** Qué frontera lo justifica, qué capa y plano, qué agrega a qué binario, su licencia, su mantenimiento, si necesita `unsafe` y qué prueba hace cumplir sus reglas.
- **Checklist de revisión para un proveedor nuevo.** Un crate de adaptador, las pruebas de contrato que debe pasar todo adaptador, el mapeo de errores, la entrada en la tabla de capacidades y ningún cambio en ningún otro lugar. Si hace falta un cambio en otro lugar, la abstracción está mal, y es la abstracción lo que se arregla.

## Agregar una capacidad: ¿dónde va? {#adding-a-capability-where-does-it-go}

| Si la capacidad | Va en |
|---|---|
| Lee una interfaz del kernel | `sysora-collectors`, con una entrada de capacidad y una clase de costo |
| Juzga una ventana de series | `sysora-observers` |
| Elige qué mirar a continuación | `sysora-cognition`, a través de `sysora-probes` |
| Llama a un modelo | `sysora-harness`, a través de `sysora-provider` |
| Lee o cambia código fuente | `sysora-code`, ejecutado a través de `sysora-sandbox` cuando ejecuta cualquier cosa |
| Cambia un sistema | `sysora-executor`, con una entrada de catálogo, una política y una prueba |
| Decide quién puede hacer cualquiera de lo anterior | `sysora-policy` |
