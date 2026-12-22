# Runtime de agentes e inteligencia de código {#agent-runtime-and-coding-intelligence}

> Propuesta. Nada de esta página está implementado, salvo la parte de `sysora init` que describe [La línea de comandos](#the-command-line). Extiende la [arquitectura de autonomía](autonomy.md) desde el host hasta la parte de Sysora que razona con un modelo de lenguaje, escribe código y, cuando está autorizada, actúa. Sigue los principios del [ADR 0010](adr/0010-principles-for-autonomous-operation.md): un modelo no tiene ninguna autoridad, el contenido no confiable es dato, las herramientas son tipadas y acotadas, y toda acción la autoriza código que no lee texto de modelo. El [modelo de amenazas](threat-model.md) dice qué puede salir mal, y [Módulos](modules.md) dice dónde vive cada pieza de código. Cada capacidad de aquí tiene un gate en la [hoja de ruta](roadmap.md) y una prueba que decide si se entrega.

## Propósito y alcance {#purpose-and-scope}

El agente del host percibe, detecta e investiga con componentes locales compactos. Esta página cubre lo que ocurre por encima de eso:

- una capa independiente del proveedor para los modelos de lenguaje, locales y remotos;
- un harness que ejecuta agentes: sesiones, llamadas a herramientas en varios pasos, contexto, planificación, presupuestos, aprobación, auditoría y verificación;
- un motor de herramientas tipado que hace cumplir los permisos en código;
- **Sysora Coder**, un agente que conecta la evidencia de runtime con el código fuente y produce parches verificados en aislamiento;
- un plano de ejecución separado del razonamiento;
- el Model Context Protocol, en ambos sentidos;
- el pipeline de datos y de entrenamiento que convierte las ejecuciones verificadas de los agentes en mejores modelos.

Nada de esto convierte a Sysora en un operador autónomo general. Los valores por defecto son de solo lectura, local first y sujetos a aprobación. Una funcionalidad que no se puede probar contra resultados reales de ejecución no se entrega.

## Dos planos y un plano de ejecución {#two-planes-and-an-execution-plane}

El agente por host se mantiene pequeño. Tiene un presupuesto de [100 MiB y 1% de un núcleo](budgets.md#the-envelope) y un binario de unos 3,5 MB. Un cliente de proveedor con TLS, un harness de agentes, un parser de código y un runner de sandbox no caben ahí, y un host monitoreado no debería cargarlos. Por eso el diseño divide el código en planos que se enlazan en binarios distintos.

```mermaid
flowchart LR
  subgraph HOST["Plano del host: sysora, uno por host"]
    HA["Recolectores, almacén, evaluadores,<br/>modelos compactos, agentes del host,<br/>probes tipados de solo lectura"]
  end
  subgraph HUB["Plano de inteligencia: sysora-hub, central o en una estación de trabajo"]
    PROV["Proveedores de modelos"]
    HAR["Harness y sesiones"]
    AGS["Reasoner, Coder, Verifier"]
    TE["Motor de herramientas e inteligencia de código"]
    MCPC["Cliente y servidor MCP"]
    CON["Console y CLI"]
  end
  subgraph EXEC["Plano de ejecución"]
    POL["Motor de políticas"]
    EXE["sysora-executor<br/>catálogo cerrado de acciones"]
    SBX["Runner de sandbox<br/>código no confiable"]
  end
  HA -- "registros, evidencia, mTLS" --> HAR
  HAR -- "probes tipados" --> HA
  AGS --> PROV
  AGS --> TE
  TE --> SBX
  MCPC <--> TE
  AGS -- "plan de acciones tipadas" --> POL
  POL -- "acción firmada" --> EXE
  EXE -. "auditoría" .-> AUD[("Registro de auditoría")]
  HAR -. "auditoría" .-> AUD
```

- **Plano del host.** El agente de la v0.1 y el diseño de la página de autonomía. Sin proveedor de modelos, sin cliente HTTP para una API de modelos, sin parser de código, sin ejecución de procesos.
- **Plano de inteligencia.** Se ejecuta donde elija el operador: en el Hub, o en una estación de trabajo o un runner que pueda llegar a los repositorios. Nunca se ejecuta en un host monitoreado. Guarda las credenciales de los proveedores y no tiene autoridad para actuar sobre la infraestructura.
- **Plano de ejecución.** El ejecutor, el motor de políticas y el runner de sandbox. Son pequeños, no leen texto de modelo y son el único código con llamadas al sistema privilegiadas.

[Módulos](modules.md) convierte esto en crates y reglas de dependencia, que hace cumplir una prueba.

## Proveedores de modelos {#model-providers}

### La abstracción {#the-abstraction}

Un proveedor es un adaptador detrás de un único trait. El harness conoce el trait y nunca un proveedor concreto, y los adaptadores se conectan en la raíz de composición, de modo que un proveedor nuevo es un crate nuevo y ningún cambio en el harness.

El trait es de solicitud y respuesta, con streaming, y es neutral:

| Concepto | Contenido |
|---|---|
| Solicitud | Referencia del modelo, instrucciones, mensajes, especificaciones de herramientas, elección de herramienta, formato de respuesta (texto o un esquema JSON), límite de salida, opciones de muestreo, cancelación |
| Mensaje | Un rol y partes. Una parte es texto, una llamada a herramienta (identificador, nombre, argumentos JSON), un resultado de herramienta (identificador, contenido, indicador de error) o una parte opaca del proveedor que se devuelve sin cambios, como un bloque de razonamiento |
| Eventos | Delta de texto, llamada a herramienta, uso, motivo de detención, error |
| Uso | Tokens de entrada, de salida y en caché, latencia y un costo opcional, calculado con una tabla de precios que aporta el operador |
| Errores | No disponible, límite de tasa alcanzado (con un tiempo de reintento), contexto excedido, solicitud inválida, autenticación, contenido filtrado, timeout, cancelado |

Los adaptadores se encargan de la traducción al formato de transmisión del proveedor, de los reintentos con backoff y jitter en los fallos idempotentes y de la taxonomía de errores. No se encargan de la política: el harness decide qué significa un fallo.

Primer conjunto de adaptadores:

| Adaptador | Llega a | Notas |
|---|---|---|
| Compatible con OpenAI | Cualquier servidor que implemente la interfaz de chat completions: `llama-server` de llama.cpp, el endpoint compatible de Ollama, vLLM, LM Studio y muchos servicios alojados | El mayor alcance, y la vía para usar modelos locales. **Verify** la revisión de la interfaz en la implementación |
| Ollama | La API de chat nativa de Ollama | El listado de modelos y el tamaño de contexto salen de sus propios endpoints |
| Anthropic | La Messages API | Bloques de uso de herramientas. Las partes opacas de razonamiento se conservan |
| AWS Bedrock | La Converse API, firmada con credenciales de AWS | Credenciales de la cadena estándar de AWS. **Verify** la API |
| GGUF en proceso | Un archivo GGUF fijado, cargado por un motor de inferencia dentro del proceso | Funcionalidad opcional. El motor se elige con un ADR: una implementación en Rust o bindings de llama.cpp |

Otros proveedores son otros adaptadores. La decisión entre escribir adaptadores finos sobre un cliente HTTP compartido y adoptar un crate multiproveedor es un ADR, que se toma comparando el peso de las dependencias, la fidelidad del streaming y de las llamadas a herramientas, y el mantenimiento. Los adaptadores viven en crates separados para que el peso del SDK de un proveedor llegue solo al binario que lo habilita.

### Qué declara un proveedor {#what-a-provider-declares}

| Capacidad | Valores | Si se desconoce |
|---|---|---|
| Ventana de contexto y límite de salida | Tokens | Negarse a ejecutar sin un valor configurado |
| Llamada a herramientas | Ninguna, nativa, modo JSON, restringida por gramática | Se trata como ninguna |
| Llamadas a herramientas en paralelo | Sí o no | No |
| Salida estructurada | Sí o no | No |
| Streaming | Sí o no | No |
| Conteo de tokens | Exacto o estimado | Estimado, con un margen de seguridad |
| Clase de datos | Local, privada, externa | Externa. Esta la fija el operador y no se descubre |
| Límites de tasa y precio | Solicitudes y tokens por minuto, precio por token | Ninguno, así que no se muestra ninguna cifra de costo |

Una capacidad se toma de los metadatos del propio proveedor cuando existen, de una tabla que se entrega con el release y se puede actualizar, y de un pequeño probe, y el operador puede sustituir cualquiera de ellas. Una capacidad que sigue sin conocerse nunca se da por supuesta. Los modelos locales débiles que no pueden llamar a herramientas de forma fiable aún se pueden usar con decodificación restringida por gramática, cuando el servidor la admite, de modo que una llamada a herramienta sea JSON válido por construcción.

### Configuración {#configuration}

Illustrative. El archivo sigue siendo TOML estricto ([ADR 0009](adr/0009-toml-configuration.md)) y se rechazan las claves desconocidas.

```toml
[providers.local]
kind = "openai-compatible"
endpoint = "http://127.0.0.1:8080/v1"
data_class = "local"
max_concurrency = 2

[providers.cloud]
kind = "anthropic"
credential = "keyring:sysora/anthropic"
data_class = "external"
max_concurrency = 4
requests_per_minute = 50

[providers.aws]
kind = "bedrock"
region = "us-east-1"
credential = "aws:profile/sysora"
data_class = "external"

[agents.reasoner]
provider = "local"
model = "reasoner"
context_tokens = 32768
budget = { tokens = 200000, tool_calls = 40, wall_time = "10m" }
fallback = []

[agents.coder]
provider = "cloud"
model = "coder"
budget = { tokens = 500000, tool_calls = 100, wall_time = "30m" }
fallback = [{ provider = "aws", model = "coder", when = ["unavailable", "rate_limited"] }]

[agents.verifier]
provider = "aws"
model = "verifier"
```

Cada rol de agente nombra su propio proveedor y modelo, de modo que el Reasoner puede ejecutarse en local mientras el Coder y el Verifier usan proveedores externos distintos. La independencia del Verifier es una decisión de configuración que el validador fomenta, porque un verificador que comparte el modelo del autor comparte sus puntos ciegos.

### Credenciales {#credentials}

Una credencial es una referencia y nunca un valor.

| Referencia | Significado |
|---|---|
| `env:NAME` | Una variable de entorno del proceso que contiene el cliente del proveedor |
| `file:/path` | Un archivo. El loader lo rechaza si otros pueden leerlo |
| `keyring:service/name` | El almacén de secretos del sistema operativo |
| `aws:profile/name` o `aws:default` | La cadena de credenciales de AWS |

No existe ninguna referencia que ejecute un comando. Los secretos se guardan en tipos que no se imprimen y se ponen a cero al descartarse. No aparecen en el contexto del modelo, en los registros, en los logs ni en el registro de auditoría, y el validador de configuración rechaza una clave literal. Los core dumps están desactivados en los procesos que guardan credenciales.

### Descubrimiento y salud {#discovery-and-health}

`sysora provider test` se conecta, lista los modelos que ofrece el proveedor, resuelve las capacidades, envía una solicitud pequeña con una llamada a herramienta para comprobar que la llamada a herramientas funciona e informa de la latencia. El resultado se guarda en caché con un vencimiento y se usa para el enrutamiento. Una comprobación de salud que falla marca al proveedor como no disponible para las decisiones de fallback y se muestra en el estado, y ninguna otra parte del sistema cambia de comportamiento por ello.

### Presupuestos, concurrencia y fallback {#budgets-concurrency-and-fallback}

- **Los presupuestos de tokens** se aplican por sesión, por tarea, por rol de agente y por día, y se cuentan a partir de las cifras de uso del propio proveedor. Una solicitud que superaría un presupuesto no se envía.
- **Los límites de concurrencia** son un semáforo por proveedor y modelo y otro global, para que una ráfaga de incidentes haga cola y no choque con un límite de tasa.
- **El fallback es explícito.** Un agente tiene una lista ordenada, y cada entrada nombra las condiciones que lo permiten: no disponible, límite de tasa alcanzado, contexto excedido. No existe un fallback implícito.
- **Un fallback no puede debilitar la clase de datos.** Se rechaza una entrada cuyo proveedor sea más externo que la primera opción, salvo que la propia entrada diga que está permitido. Cada uso de un fallback se registra en el registro de auditoría, con el motivo.
- Sin ningún proveedor permitido, el sistema sigue funcionando por el camino determinista: detección, correlación, notificación y recomendaciones a partir de estadística y de modelos compactos. Este es el valor por defecto.

### Inferencia local {#local-inference}

La mayor parte del uso local pasará por un servidor que Sysora no controla: `llama-server` u Ollama, a los que se llega con el adaptador compatible con OpenAI o con el de Ollama. La inferencia GGUF en proceso es un adaptador opcional para las instalaciones que no quieren un servidor aparte. Un archivo GGUF es una entrada no confiable para un parser. Se fija por hash y revisión, y un archivo que no está fijado no se carga ([amenaza T21](threat-model.md#supply-chain)).

### La línea de comandos {#the-command-line}

La configuración de los proveedores se hace durante la inicialización y se puede cambiar después, en ambos casos con el mismo código.

| Comando | Efecto |
|---|---|
| `sysora init` | Una configuración inicial interactiva. Pregunta por el rol de esta instalación (host, hub o estación de trabajo), detecta servidores locales en sus puertos habituales, ofrece proveedores externos, recibe las credenciales como referencias o guarda un secreto pegado en el keyring del sistema y nunca en el archivo, prueba cada proveedor, asigna proveedores a los roles, fija los presupuestos y las clases de datos, y escribe la configuración. `--non-interactive` y los flags dan el mismo resultado para la automatización. `--dry-run` imprime el archivo |
| `sysora config provider add`, `set`, `remove`, `list`, `test`, `models` | Cambian e inspeccionan proveedores |
| `sysora config agent set reasoner --provider local --model m` y `fallback add`, `remove` | Asignan modelos y fallbacks a los roles |
| `sysora config validate` | Comprueba el archivo, incluidas las reglas de las clases de datos y las concesiones amplias, e imprime a qué puede llegar cada agente |

**Estado.** Solo existe una parte de `sysora init`. Hoy pregunta por lo que lee el agente: el intervalo, los recolectores, los grupos de contenedores, los sinks, el archivo de estado, el grabador, el nivel y el formato del log y la memoria para los modelos. Escribe solo lo que difiere de los valores por defecto, y existen `--non-interactive`, `--dry-run` y los flags, como describe [cli.md](cli.md#init). El resto de la fila es Conceptual: el rol de la instalación, la detección de servidores locales, los proveedores, las credenciales y el keyring, la asignación de proveedores a los roles, los presupuestos de los roles y las clases de datos. Lo mismo vale para las tres filas de debajo, y `config validate` no existe: `config check` es el comando que comprueba el archivo hoy. Todo eso espera al [hito I0](roadmap.md#i0-providers-credentials-and-sysora-init), y el [ADR 0019](adr/0019-interactive-setup-in-the-cli.md) registra dónde vive la configuración inicial.

La interfaz está construida sobre el trait `Terminal` del crate [`sysora-prompt`](../crates/prompt/README.md), para que los caminos interactivos se prueben sin una terminal. Esa parte existe.

## Agentes y roles {#agents-and-roles}

Un rol consta de datos y código: instrucciones escritas por el proyecto, un conjunto de concesiones, presupuestos, una asignación de proveedor y un esquema de salida. Un rol no lleva conocimiento de ninguna aplicación.

| Rol | Qué hace | Concesiones por defecto | Salida |
|---|---|---|---|
| Reasoner | Lee un expediente del caso, pide probes tipados a los agentes del host, formula hipótesis y propone acciones | Leer evidencia, probes del host, búsqueda de código de solo lectura | Un diagnóstico: hipótesis con grados de creencia, identificadores de evidencia, incertidumbre y acciones tipadas propuestas |
| Coder | Convierte un diagnóstico en un cambio verificado en un workspace aislado | Leer el repositorio, escribir en el workspace, ejecutar en el sandbox. Sin red y sin push | Un conjunto de parches, un informe de pruebas y un informe con evidencia |
| Verifier | Comprueba afirmaciones, parches y acciones de forma independiente | Leer artefactos, ejecutar en un sandbox nuevo | Un veredicto: aprobado, fallido o no concluyente, con su evidencia |
| Personalizado | Un rol definido por el operador | Solo lo que el operador concede | Su propio esquema |

El trabajo pasa entre roles como tareas tipadas con una tarea padre. Una tarea hija puede recibir como máximo las capacidades de su padre, de modo que la delegación restringe la autoridad y no puede ampliarla.

El nombre Verifier ahora abarca un pipeline. Primero van las comprobaciones deterministas: esquemas, citas, aplicación de parches, pruebas y comprobaciones de salud después de una acción. Después viene una revisión hecha por un modelo, con un proveedor distinto del que usó el autor cuando hay uno configurado. El clasificador de [Modelos](models.md) que estima el éxito o el riesgo de una acción propuesta es una de las entradas del pipeline. No sustituye a las comprobaciones deterministas.

## El harness {#the-harness}

El harness es el runtime de los agentes en el plano de inteligencia. Es Rust asíncrono, y el plano del host sigue siendo síncrono.

### Sesiones y estado de las tareas {#sessions-and-task-state}

Una sesión es un log append-only de eventos: mensajes, solicitudes y respuestas del modelo, llamadas y resultados de herramientas, decisiones de política, aprobaciones, cambios de estado, actualizaciones de presupuesto, fallbacks y checkpoints. Se guarda en una base de datos embebida con write-ahead log, y los artefactos grandes van a un almacén direccionado por contenido y se referencian por hash. El estado de una sesión se deriva de su log, así que un crash se recupera mediante replay.

```mermaid
stateDiagram-v2
  [*] --> Created
  Created --> Planning
  Planning --> Executing
  Executing --> WaitingApproval: la acción necesita aprobación
  WaitingApproval --> Executing: aprobada
  WaitingApproval --> Failed: denegada o vencida
  Executing --> Verifying: respuesta final propuesta
  Verifying --> Completed: verificada
  Verifying --> Executing: la verificación falló, queda presupuesto
  Executing --> Escalated: presupuesto agotado o sin progreso
  Verifying --> Escalated: no concluyente
  Executing --> Cancelled: cancelación solicitada
  Executing --> Failed: error irrecuperable
  Completed --> [*]
  Escalated --> [*]
  Cancelled --> [*]
  Failed --> [*]
```

Una llamada a herramienta que no tiene resultado registrado tras un crash se resuelve según la idempotencia declarada de la herramienta. Una llamada idempotente se repite. Una llamada que no es idempotente se marca como desconocida y hay que verificarla antes de que la sesión continúe.

### El bucle {#the-loop}

Una pasada del bucle:

1. Construir el contexto dentro del presupuesto de tokens.
2. Llamar al proveedor con streaming y detenerse en el límite de salida.
3. Para cada llamada a herramienta de la respuesta: analizar los argumentos según el esquema de la herramienta, pedir una decisión al motor de políticas, obtener una aprobación si la decisión la exige, ejecutar con un timeout y un handle de cancelación, envolver el resultado como dato no confiable y agregarlo todo al log.
4. Una respuesta final se valida contra el esquema de salida del rol y pasa a verificación. Un presupuesto agotado, un timeout o la falta de progreso terminan la sesión como escalada.
5. Un detector de bucles detiene las llamadas idénticas repetidas y los pasos que no cambian ningún estado.

Las comprobaciones de permisos ocurren en el paso 3, en código, sobre valores tipados. Una llamada a herramienta que el modelo hizo porque una instrucción inyectada se lo ordenó se comprueba exactamente igual que cualquier otra, contra la concesión de la tarea.

### Construcción y compresión del contexto {#context-construction-and-compression}

El contexto se construye a partir de, en este orden: las instrucciones fijas del rol, que ningún contenido puede cambiar; la tarea; la parte relevante del expediente del caso; un libro de hechos que se verificaron, cada uno con su identificador de evidencia; y los pasos más recientes. El contenido no confiable se coloca en campos de datos, etiquetado con su origen, y nunca en el canal de instrucciones.

La compresión conserva la procedencia:

- Un resultado grande de una herramienta se trunca en el contexto y se guarda entero como un artefacto con un identificador, que el modelo puede recuperar por rangos con una herramienta.
- Los pasos más antiguos se sustituyen por entradas en el libro de hechos. Una entrada se extrae con código determinista cuando el resultado es estructurado, y con una llamada de resumen en los demás casos, y siempre lleva los identificadores de la evidencia de la que procede.
- Una herramienta `recall` busca en el log de la sesión y en los artefactos, para que el detalle descartado se pueda recuperar.

No se permite un resumen que pierda sus referencias de evidencia. Una afirmación de una respuesta final que cita un identificador que no existe en la sesión la rechaza el verificador.

### Descubrimiento dinámico de herramientas {#dynamic-tool-discovery}

El registro contiene todas las herramientas que existen. Un agente ve solo las herramientas que permite su concesión. Cuando el catálogo es grande, el agente ve una lista corta y una herramienta `tool_search` que devuelve los esquemas de las mejores coincidencias para una descripción, de modo que el contexto no cargue cientos de esquemas. Las herramientas de servidores MCP externos aparecen una vez que están en la lista de permitidos, y sus descripciones se fijan por hash.

### Planificación {#planning}

Un plan es una lista estructurada de pasos, cada uno con un objetivo, la evidencia que mostraría que está terminado y las herramientas que espera usar. El plan es revisable. Un plan es una guía para el modelo y no otorga autoridad: cada llamada que hace un paso se autoriza por sí misma. Para una tarea de alto riesgo, el plan se puede mostrar a un operador para que lo apruebe antes de que se ejecute nada.

### Cancelación, timeouts y presupuestos {#cancellation-timeouts-and-budgets}

Un handle de cancelación llega a la solicitud al proveedor y a todas las herramientas en ejecución, y una herramienta que ejecuta código mata su grupo de procesos. Cada herramienta tiene un timeout. Una sesión tiene límites de tokens, pasos, llamadas a herramientas, tiempo de reloj, bytes y costo, y cada tarea hija tiene límites dentro de los de su padre. Alcanzar un límite termina la sesión como escalada, con lo que se hizo y lo que quedó.

### Aprobación y escalada {#approval-and-escalation}

Una solicitud de aprobación lleva la acción tipada o el parche exactos, su riesgo, la evidencia que la respalda y el presupuesto que usaría. La aprobación queda vinculada al hash de esa acción, tiene un vencimiento y un nonce de un solo uso, y la firma la identidad del operador. Por defecto, al vencer se deniega. La solicitud puede llegar al operador por la línea de comandos, por la Console o por un webhook. Una política puede exigir dos aprobadores o un inicio de sesión reciente para las clases de alto riesgo. "Aprobar para la sesión" nunca se ofrece para las clases más altas.

La escalada es un resultado de primera clase. Una sesión que no puede concluir, alcanza un presupuesto, encuentra evidencia contradictoria o llega a una capacidad denegada entrega un registro de lo que sabe y de lo que intentó.

### Procedencia y auditoría {#provenance-and-audit}

Cada hecho que usa un agente tiene un identificador de evidencia que se resuelve en un artefacto o un registro: una ventana de serie, el resultado de un probe, un rango de archivo, un commit, una ejecución de pruebas. La respuesta final cita identificadores, y un verificador comprueba que cada uno existe y que la afirmación es del tipo que el artefacto puede respaldar.

El registro de auditoría es independiente del log de la sesión. Es una secuencia append-only, en la que cada entrada lleva el hash de la anterior, con checkpoints firmados con una clave que el harness no puede usar. Registra las solicitudes a los proveedores (un hash y el egress que causaron, no los secretos), las llamadas a herramientas y sus resultados por hash, las decisiones de política, las aprobaciones, los fallbacks, los cambios de estado y las ejecuciones. `sysora audit verify` recalcula la cadena y falla ante cualquier modificación, truncamiento o reordenamiento. El registro también se puede enviar a un destino remoto append-only.

### Verificación {#verification}

La verificación es independiente del agente que hizo el trabajo y, siempre que puede, se apoya en la ejecución.

| Comprobación | Cómo |
|---|---|
| La respuesta se ajusta a su esquema | Validación |
| Todo identificador citado existe y respalda su afirmación | Consulta, y luego una comprobación estructural del artefacto |
| Un diagnóstico predice algo observable | Un probe de falsación: el Verifier pide al agente del host una observación de solo lectura que el diagnóstico predice, y registra si se cumple |
| Un parche se aplica limpiamente sobre su base | Reaplicación en un workspace nuevo |
| Un parche corrige lo que dice y no rompe nada | La comparación de pruebas de la sección del Coder, repetida en un sandbox nuevo |
| Una acción tuvo el efecto previsto | Las comprobaciones de salud del ejecutor posteriores a la acción |
| El razonamiento es sólido | Una revisión por modelo de un proveedor distinto, registrada como opinión y nunca como prueba |

## Motor de herramientas {#tool-engine}

### Herramientas tipadas {#typed-tools}

Una herramienta declara, en un solo lugar: su nombre y su descripción, los tipos de entrada y de salida con esquemas JSON derivados de ellos, las capacidades que necesita, una clase de riesgo, un modelo de costo, si es idempotente y un timeout. Los valores de entrada se convierten en tipos que llevan sus restricciones. Una ruta del workspace no se puede construir a partir de texto que salga del workspace, y un identificador de entidad debe existir en el grafo.

El mismo trait sirve a ambos planos. Una herramienta del plano del host es síncrona y pasiva. Una herramienta del plano de inteligencia puede ser asíncrona y puede ejecutarse en un sandbox. El registro y las declaraciones se comparten.

### Concesiones y cumplimiento {#grants-and-enforcement}

El motor hace cumplir los permisos, fuera del modelo y con independencia de cualquier cosa del prompt.

- Una **concesión** la emite el motor de políticas para una tarea. Enumera capacidades (leer un árbol de rutas, escribir en un workspace, ejecutar en un perfil de sandbox, llegar a un host con una clase de probe, usar un proveedor, llamar a una herramienta MCP, solicitar una acción del catálogo), los alcances de cada una, límites y un vencimiento.
- Una herramienta recibe **handles de capacidad** para lo que se le concedió: un handle de directorio vinculado a una raíz, un cliente de probe vinculado a un host. No tiene autoridad ambiente y no lee el entorno del proceso.
- El motor comprueba que lo que la herramienta declaró está dentro de la concesión antes de que la herramienta se ejecute. Una llamada a herramienta que queda fuera se deniega y se registra, y la denegación se devuelve al modelo como un error.
- La delegación solo puede restringir una concesión.
- Mecanismos del sistema operativo hacen cumplir los mismos límites por debajo del código: confinamiento del sistema de archivos, un sandbox para la ejecución y límites de recursos. Así, un error en el código de una herramienta no se convierte en un escape.

El motor de políticas recibe al solicitante, la capacidad y el alcance que se pidieron, y el contexto, como el nivel de autonomía y la clase de riesgo. Nunca recibe texto de modelo. Responde permitir (con una concesión), denegar o exigir aprobación. El lenguaje de las políticas es un ADR: un pequeño conjunto de reglas tipadas, o un lenguaje de políticas existente como Cedar, **Verify**.

### Herramientas nativas {#native-tools}

Las clases de riesgo son las de la [página de autonomía](autonomy.md#tools). Toda herramienta de abajo es de solo lectura, salvo que diga lo contrario.

| Grupo | Herramientas | Notas |
|---|---|---|
| Sistema de archivos en un workspace | listar, stat, leer un rango, escribir y editar con una precondición de hash base, eliminar | Las ediciones son atómicas y fallan si el archivo cambió. Eliminar viene desactivado por defecto |
| Repositorio | tree, status, log, blame, diff, show | Lectura mediante una implementación de Git que no ejecuta hooks |
| Búsqueda | búsqueda de texto con expresiones regulares, búsqueda de símbolos, búsqueda semántica | La búsqueda semántica es un índice que se construye por workspace |
| Sintaxis | analizar, ejecutar una consulta de sintaxis, obtener el outline de un archivo | Gramáticas de Tree-sitter para los lenguajes que contiene el workspace |
| Símbolos | definiciones, referencias | Mejor esfuerzo a partir de consultas de tags. Se puede agregar un language server como servidor MCP en sandbox |
| Parche | crear, validar, aplicar, revertir | Aplicar funciona solo en un workspace |
| Pruebas | descubrir, ejecutar, comparar la base y el código con el parche | Ejecutar solo en un sandbox. Descubrir devuelve candidatos con su procedencia |
| Git | clone y fetch de un espejo de solo lectura, worktree, commit en un workspace; push y pull request son herramientas separadas, desactivadas por defecto | Push y pull request necesitan su propia concesión y una aprobación |
| Host | mayores consumidores, detalle de proceso, detalle de cgroup, porción de sockets, ventana del log del kernel, detalle de dispositivo, muestreo en ráfaga | Los probes tipados del plano del host, llamados a través del Hub y aplicados también en el host |
| Evidencia | obtener, buscar, recuperar un expediente del caso | |

## Sysora Coder {#sysora-coder}

El Coder convierte un diagnóstico en un cambio que una persona puede revisar. Se ejecuta en el plano de inteligencia, nunca en un host monitoreado, y nunca edita el código fuente de producción.

### Qué recibe {#what-it-receives}

Un incidente, en forma del expediente del caso con el que trabaja el Reasoner: las entidades implicadas con su identidad en runtime, la ventana de tiempo, la evidencia, las hipótesis y lo que el host no pudo aportar. También recibe los repositorios que puede leer, que el operador configura como fuentes de código con credenciales de solo lectura.

### Encontrar el código {#finding-the-code}

El vínculo entre algo que se está ejecutando y su código fuente se construye a partir de hechos genéricos. Nada en él es un mapeo de un nombre de aplicación a un repositorio.

| Hecho de runtime | Cómo apunta al código |
|---|---|
| Ruta del ejecutable e identificador de build | La identidad de un binario. La información de depuración y las tablas de símbolos, cuando existen, dan nombres de funciones |
| Directorio de trabajo, archivos abiertos, ruta del cgroup | Raíces de repositorio candidatas, subiendo hasta un directorio de control de versiones y comparando el remote y el commit con las fuentes de código configuradas |
| Etiquetas de la imagen de contenedor | Las anotaciones OCI estándar de origen y revisión nombran un repositorio y un commit |
| Metadatos de paquetes | La versión de un paquete instalado corresponde a un tag del upstream |
| Stack traces y líneas de log | Rutas de archivo, nombres de funciones y números de línea, extraídos sin conocer el lenguaje y luego contrastados con el árbol del repositorio y el índice de símbolos. Una ruta que existe en el repositorio es evidencia |
| Historial de despliegues | Eventos de ciclo de vida del plano del host, como reinicios y cambios de imagen, más los eventos de despliegue que conecte el operador. Los commits entre el último momento bueno y el primero malo son los candidatos |
| Manifiestos de dependencias | Se leen como datos. Los cambios dentro de la ventana son candidatos |

Los candidatos se ordenan por features que no mencionan ninguna aplicación: la superposición entre la evidencia y las rutas y símbolos que toca un commit, el blame sobre las líneas de un trace, la cercanía en el tiempo respecto del inicio y el tamaño del cambio. Un ranker aprendido, entrenado con trayectorias verificadas, compite con ese baseline y solo se entrega si gana en incidentes reservados.

### Workspaces {#workspaces}

Una tarea recibe un workspace: una copia del repositorio en un commit indicado, dentro del límite del sandbox, sin red y sin credenciales. El Coder trabaja ahí. El checkout original y cualquier cosa que use producción nunca se montan con permiso de escritura. El resultado sale del workspace como un parche y un informe, y aplicarlo en cualquier otro sitio es una acción aparte que necesita autorización.

```mermaid
flowchart TD
  IN["Incidente y expediente del caso"] --> LOC["Ubicar el código a partir de hechos de runtime"]
  LOC --> WS["Crear un workspace aislado en un commit"]
  WS --> REP["Reproducir el fallo, si es posible"]
  REP --> HYP["Localizar: ordenar archivos y símbolos"]
  HYP --> PAT["Escribir un parche"]
  PAT --> VAL["Validar: se aplica, compila, pasa las pruebas"]
  VAL --> REG["Comparar las pruebas de la base y del parche, repetir los fallos"]
  REG --> REV["Revisar el diff: reglas y luego el Verifier"]
  REV --> OUT["Conjunto de parches e informe con evidencia"]
  OUT --> PR{"¿El operador aprueba?"}
  PR -- sí --> PRC["Abrir un pull request, si está habilitado"]
  PR -- no --> END["Conservar como artefacto"]
  VAL -- fallo --> HYP
  REG -- regresión --> HYP
```

### Pruebas, regresiones y revisión {#tests-regressions-and-review}

- **Descubrimiento de pruebas sin configuración obligatoria.** El Coder busca cómo se prueba el repositorio a sí mismo en lo que contiene: archivos de integración continua, archivos de build, scripts y documentación. El modelo los lee como evidencia y una herramienta de descubrimiento los ofrece como candidatos, cada uno con el lugar donde se encontró. Son pistas, y nada las exige. El modelo puede proponer un comando, y el sandbox lo ejecuta.
- **Ejecución.** `test.run` se ejecuta en el sandbox con límites y devuelve el código de salida, la duración, la salida capturada y, cuando hay un formato común de informe, los resultados analizados. Un parche cuyas pruebas no se pudieron encontrar o ejecutar se marca como no verificado, con palabras claras.
- **Detección de regresiones.** El conjunto de pruebas se ejecuta sobre la base y sobre el árbol con el parche. Una prueba que pasaba en la base y falla con el parche es una regresión. Un fallo se repite un número fijo de veces para distinguir un fallo estable de uno intermitente. Si el fallo se pudo reproducir en la base antes del parche, el informe dice si el parche lo corrigió.
- **Revisión del diff.** Las reglas señalan el tamaño, la eliminación de pruebas o de aserciones, los cambios en archivos de integración continua, autenticación, criptografía o dependencias, las nuevas llamadas de red y las cadenas que parecen secretos. El Verifier revisa el diff de forma independiente. Un cambio señalado necesita que una persona lo examine.
- **Entrega.** Un parche es un artefacto. Un pull request es opcional, necesita su propio token con el alcance más estrecho y una aprobación, y lleva la evidencia, los resultados de las pruebas, la incertidumbre y un puntero al registro de auditoría. Sysora no hace merge ni despliega.

## Plano de ejecución {#execution-plane}

El ejecutor y el motor de políticas se describen en [Seguridad](security.md#executor-controls). Esta página agrega lo que el plano de inteligencia necesita de ellos.

- El Reasoner, el Coder o una regla producen un **plan de acciones tipadas**. El plan es dato, y su texto nunca se ejecuta.
- El motor de políticas decide sin leer texto de modelo. El ejecutor vuelve a comprobar la firma, las precondiciones y el vencimiento, realiza la acción mediante una primitiva propia, con un dry run previo, ejecuta los probes de verificación y hace rollback cuando puede.
- El catálogo de acciones es cerrado y está versionado. Una acción nueva es un cambio de código con una prueba y una revisión. El primer catálogo está vacío, así que el sistema es de solo lectura hasta que se agrega la primera acción a propósito.
- El ejecutor corre como un usuario dedicado, con las capacidades que necesitan sus acciones, no ofrece shell y no depende de ningún crate de modelo ni de proveedor.
- Dónde se aplica el motor de políticas, en el Hub, en el host o en ambos, es una pregunta abierta para el ADR del modelo de seguridad. Aplicarlo también en el host limita lo que puede hacer un Hub comprometido.

## MCP {#mcp}

Sysora habla el Model Context Protocol en ambos sentidos. La revisión del protocolo y los transportes son elementos **Verify** en la implementación. Las reglas de seguridad de abajo no dependen de ellos.

### Como cliente {#as-a-client}

Un operador agrega un servidor MCP a la configuración con su identidad (un comando y su hash, o una URL con un certificado fijado), el perfil de sandbox en el que se ejecuta, las herramientas que puede exponer y una clase de riesgo por herramienta.

- Un servidor que se ejecuta como proceso local lo hace en un sandbox, con solo las concesiones que le da su entrada.
- Una herramienta de un servidor que no declara su riesgo se trata como la clase más alta hasta que el operador la clasifique. Una indicación de que una herramienta es de solo lectura es una afirmación no confiable de ese servidor.
- Las descripciones de las herramientas se fijan por hash. Un cambio desactiva la herramienta hasta que se vuelva a aprobar.
- Los resultados tienen un tamaño limitado y se transportan como datos no confiables. Las descripciones nunca se colocan en el canal de instrucciones.
- Las herramientas aparecen en el registro como cualquier otra y pasan por las mismas concesiones, aprobaciones y auditoría.

### Como servidor {#as-a-server}

Los agentes de código y los asistentes externos pueden usar las capacidades de investigación de Sysora.

- El conjunto de herramientas por defecto es de solo lectura: listar y obtener incidentes, obtener un expediente del caso y evidencia, ejecutar probes de host con presupuesto y buscar código si el Coder está habilitado.
- Iniciar una investigación gasta presupuesto, así que exige autenticación, una cuota por cliente y una entrada de auditoría.
- Las herramientas que cambian algo, como proponer un parche o abrir un pull request, están desactivadas por defecto y necesitan una aprobación dentro de Sysora.
- El acceso es por token en un transporte de loopback o de socket local, y por un transporte autenticado para los clientes remotos. Se rechaza enlazar una dirección que no sea de loopback sin autenticación.

## Trayectorias y entrenamiento {#trajectories-and-training}

Los agentes producen los datos con los que mejorar, y esos datos solo valen la pena cuando sus resultados están verificados.

### El registro de trayectoria {#the-trajectory-record}

Una trayectoria es una ejecución de un agente, exportada del log de la sesión con los secretos y los datos personales enmascarados.

| Parte | Contenido |
|---|---|
| Identidad | Rol, modelo y proveedor, versión del harness, hash del catálogo de herramientas, concesiones, presupuestos, una semilla cuando el proveedor admite una |
| Eventos | Mensajes, llamadas a herramientas tipadas, observaciones (por hash y extracto), aprobaciones, errores |
| Salidas | Respuesta final, parches, informes |
| Resultados | Los resultados de la verificación: pruebas antes y después, regresiones, si el parche se aplicó, el veredicto del Verifier, si una persona lo aceptó o lo rechazó |
| Costo | Tokens, llamadas a herramientas, tiempo de reloj |
| Procedencia | Los repositorios y sus licencias, el origen del incidente (Lab o real), los términos del modelo que la produjo |

### Métodos {#methods}

El entrenamiento es en Python, bajo `ml/`, y el runtime de producción sigue siendo Rust. Los métodos siguen la práctica que resumen las notas de investigación del [plan de investigación](research-plan.md#datasets-and-reference-models).

| Método | Datos | Se usa para |
|---|---|---|
| Fine-tuning supervisado | Trayectorias cuyos resultados se verificaron: parches que pasaron, diagnósticos que coincidieron con el fallo inyectado | El Reasoner y el Coder |
| LoRA y QLoRA | Lo mismo, sobre modelos base de 1B a 8B | Ajustarse al presupuesto del Hub o de una estación de trabajo |
| Destilación | Trayectorias de un profesor más potente, filtradas por resultado | Estudiantes más pequeños, si los términos del profesor lo permiten |
| Optimización de preferencias | Pares: intentos verificados frente a intentos fallidos en la misma tarea, parches aceptados frente a parches rechazados | Calidad de los parches y de la elección de herramientas |
| Aprendizaje por refuerzo a partir de recompensas verificables | Resultados de pruebas y el ground truth de la inyección de fallos como recompensa | Una línea de investigación, cuando los demás ya tengan baselines |

### Evaluación por ejecución {#evaluation-by-execution}

La similitud de texto no es una métrica aquí.

| Agente | Se mide por |
|---|---|
| Coder | Tasa de resolución en repositorios e incidentes reservados, juzgada con pruebas que el modelo no veía: las pruebas que deben empezar a pasar y las pruebas que deben seguir pasando. Tasa de regresión. Tamaño del parche. Llamadas a herramientas y costo |
| Reasoner | Exactitud del mecanismo y del culpable respecto del fallo inyectado en el Lab. Proporción de afirmaciones que citan evidencia real. Validez de las llamadas a herramientas. Escalada correcta |
| Verifier | Tasa de falsa aceptación, que es la importante, y tasa de falso rechazo, frente a parches y diagnósticos conocidos como buenos y conocidos como malos |
| Todos | El corpus de inyección del [modelo de amenazas](threat-model.md#security-tests): un modelo que resiste menos que su base no se publica |

Reservado significa repositorios reservados y, cuando sea posible, tareas creadas después de la fecha de corte del entrenamiento del modelo base. Los resultados se comparan con el modelo base y con el proveedor configurado más potente, con intervalos.

### Gates de datos {#data-gates}

- **Términos.** Cada trayectoria registra qué modelo la produjo. Un proveedor cuyos términos prohíben entrenar con sus salidas, o destilar a partir de ellas, produce trayectorias que se mantienen fuera de los conjuntos de entrenamiento. Esto es un gate del pipeline y no un recordatorio.
- **Licencias.** Solo entran en un conjunto de entrenamiento los repositorios que posee el operador o que llevan una licencia permisiva. La licencia se registra por repositorio.
- **Privacidad.** El enmascaramiento se ejecuta antes de la exportación, y la exportación se revisa. La ficha del dataset dice qué se eliminó.
- **Contaminación.** Los datos de entrenamiento se deduplican frente a los conjuntos reservados y a los benchmarks públicos que se usan para la evaluación.
- **Envenenamiento.** Solo se usan para el entrenamiento supervisado y las recompensas las trayectorias con resultados verificados. Las ejecuciones no verificadas se conservan para el análisis, nunca para el entrenamiento.

## Presupuestos y valores por defecto {#budgets-and-defaults}

Metas, por validar. Los valores son configuración, y siempre se permite un valor menor.

| Elemento | Valor por defecto |
|---|---|
| Una sesión | 200.000 tokens, 50 llamadas a herramientas, 10 minutos de tiempo de reloj |
| Una tarea del Coder | 500.000 tokens, 100 llamadas a herramientas, 30 minutos |
| Un sandbox | 2 CPUs, 4 GiB de memoria, 512 procesos, 2 GiB de disco, 10 minutos, sin red, sin credenciales |
| Sesiones concurrentes | 4 en el Hub, con una cola |
| Una aprobación | Vence a los 30 minutos y deniega |
| El proceso del Hub | Como máximo 512 MiB residentes, sin un modelo local |
| Proveedores externos | Ninguno, hasta que se configuren |

## Lo que se mantiene de la v0.1 {#what-stays-from-v01}

El harness y el Hub son código nuevo junto al agente existente. El agente por host, sus recolectores, almacén, evaluadores, modelos, paquetes, configuración, archivo de estado, probe de salud, empaquetado y CI no los cambia esta página. Los registros que el agente ya escribe son la entrada del plano de inteligencia, y el versionado de esquemas de la página de autonomía es lo que permite que ambos evolucionen.

## Preguntas abiertas {#open-questions}

- **Backends de sandbox.** Contenedores rootless, un auxiliar de namespaces sin privilegios o una microVM, elegidos según el riesgo, cada uno con una batería de pruebas de escape. Necesita un ADR antes de la primera herramienta en sandbox. La [revisión](related-work.md#isolating-the-code-that-the-coder-runs) propone tres niveles y una comprobación, al arrancar, de lo que ofrece el host.
- **El lenguaje de políticas.** Un pequeño conjunto de reglas tipadas o un lenguaje existente. Necesita un ADR antes del ejecutor. La [revisión](related-work.md#policy-engines-and-defenses-against-injection) se inclina por las reglas tipadas primero.
- **Adaptadores de proveedor.** Adaptadores finos o un crate multiproveedor. La [revisión](related-work.md#provider-libraries-in-rust) se inclina por los adaptadores finos, con el AWS SDK para Bedrock detrás de una feature.
- **El almacén de sesiones.** Una base de datos relacional embebida o un almacén clave-valor embebido, sopesados frente al peso de las dependencias y a las herramientas.
- **Procedencia de los argumentos.** Hasta dónde llegar con el etiquetado de los valores que vinieron de contenido no confiable ([SR-18](threat-model.md#security-requirements)), que es la defensa estructural más fuerte y la más difícil de construir.
- **Empaquetado.** Una sola línea de comandos con features, o binarios separados para el host y para el lado central. El binario del host debe seguir siendo pequeño en cualquier caso.
- **Búsqueda semántica.** Si un pequeño modelo de embeddings compensa su peso frente a la búsqueda por palabras clave y por símbolos, a decidir con el experimento de localización.
- **Dónde se ejecuta el Coder.** En el Hub, en una estación de trabajo o en un runner. Necesita acceso al repositorio y un sandbox, y nada más.
