# Modelo de amenazas {#threat-model}

> Propuesta. Este es el modelo de amenazas que la página [Seguridad](security.md) enumeró como un tema por desarrollar. Cubre el diseño de [Arquitectura de autonomía](autonomy.md) y de [Runtime de agentes](agent-runtime.md), casi todo lo cual no está construido. Los controles son requisitos, los riesgos residuales son reales y todavía falta una revisión hecha por alguien que no escribió el diseño. Ninguna capacidad que actúe sobre un sistema (nivel L3 o L4 en [Seguridad](security.md#autonomy-levels)) ni ninguna ejecución de código en nombre de un modelo se publica antes de que existan y pasen las pruebas de seguridad del final de esta página.

## Alcance y método {#scope-and-method}

El modelo de amenazas sigue los pasos habituales. Nombra los activos, los adversarios y las fronteras de confianza, enumera las amenazas que cruzan esas fronteras, indica el control de cada una y dice qué queda. Las amenazas se agrupan según lo que atacan. Para cada una, usa las categorías de STRIDE donde encajan, la lista de riesgos de OWASP para aplicaciones de modelos de lenguaje ([OWASP LLM06, agencia excesiva](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/) entre ellos) y la guía de seguridad del [Model Context Protocol](https://modelcontextprotocol.io/specification/latest/server/tools) en las partes que cubren.

Dos posturas recorren toda la página.

1. **Un modelo no es una frontera de confianza.** Todo lo que un modelo lee puede condicionar lo que propone. El diseño no intenta detectar todas las inyecciones. Limita lo que puede hacer un modelo manipulado: no tiene autoridad, sus propuestas las comprueba un código que no lee el texto del modelo, y una tarea recibe solo las capacidades que esa tarea necesita.
2. **No confiable significa no confiable en todas partes.** Los logs, los nombres de procesos, el contenido de archivos, el contenido de repositorios, los mensajes de commit, los resultados de herramientas, los mensajes de protocolo de otros servidores y la propia salida del modelo son datos. Nada de eso es una instrucción, y nada de eso puede ampliar un permiso.

## Qué se protege {#what-is-protected}

| ID | Activo | Por qué importa |
|---|---|---|
| A1 | Integridad y disponibilidad de los sistemas monitoreados | Lo único que una remediación puede dañar |
| A2 | Credenciales: claves de proveedores, tokens de nube y de repositorios, claves del Hub y del ejecutor, la clave de firma de la auditoría | Una fuga da a un atacante el alcance del agente |
| A3 | Código fuente y los secretos dentro de los repositorios | Propiedad intelectual y una vía de entrada a otros sistemas |
| A4 | Telemetría, logs y topología | Contienen datos personales, secretos en líneas de comandos y un mapa de la red |
| A5 | El registro de auditoría | La única evidencia de lo que ocurrió y de quién lo permitió |
| A6 | Pesos de modelos, paquetes y descripciones de herramientas | Un modelo o una herramienta alterados son un decisor alterado |
| A7 | Política y configuración | Definen lo que está permitido |
| A8 | Presupuestos: tokens, dinero, CPU, tiempo | Un atacante puede quemarlos, y un error también |
| A9 | Datos de entrenamiento y trayectorias | El envenenamiento cambia el comportamiento futuro, y los datos contienen A3 y A4 |
| A10 | La confianza del operador en una aprobación | Una aprobación que no significa nada es peor que ninguna |

## Adversarios {#adversaries}

| ID | Adversario | Qué controla |
|---|---|---|
| V1 | Atacante remoto sin credenciales | La ruta de red hasta cualquier puerto expuesto |
| V2 | Una carga de trabajo en un host monitoreado | Lo que reporta el host: logs, nombres de procesos, contenido de archivos, patrones de uso de recursos |
| V3 | Un colaborador del repositorio o el autor de una dependencia | Código, pruebas, scripts de compilación, comentarios, mensajes de commit, documentación |
| V4 | Una herramienta de terceros, un servidor MCP, un proveedor de modelos o un registro de paquetes | Lo que devuelven esos servicios y las descripciones de sus herramientas |
| V5 | Root en un host monitoreado | La identidad del agente de ese host y todo lo que reporta |
| V6 | Ejecución de código dentro del Hub o del harness | Todo lo que hay en el plano de inteligencia |
| V7 | Un operador que comete un error | Configuración, aprobaciones |
| V8 | Un atacante de la cadena de suministro | Crates, artefactos de release, archivos de modelo, el wrapper de instalación |

Fuera de alcance: un atacante con root en un host monitoreado que burle el propio agente de ese host (el diseño limita lo que gana más allá de ese host), la integridad del kernel y del hardware, y la calidad del razonamiento de un modelo más allá de lo que la verificación puede comprobar.

## Zonas de confianza y flujos de datos {#trust-zones-and-data-flows}

```mermaid
flowchart LR
  subgraph Z0["Contenido no confiable"]
    LOGS["Logs, nombres de procesos,<br/>contenido de archivos"]
    REPO["Contenido de repositorios"]
    EXT["Salidas de herramientas y de MCP,<br/>páginas web"]
  end
  subgraph Z1["Plano del host"]
    HA["Agente del host<br/>sin privilegios, solo lectura"]
  end
  subgraph Z2["Plano de inteligencia"]
    HUB["Hub y harness"]
    PROV["Clientes de proveedores"]
    TOOLS["Motor de herramientas"]
  end
  subgraph Z3["Política y aprobación"]
    POL["Motor de políticas"]
    OP["Operador"]
  end
  subgraph Z4["Plano de ejecución"]
    EXE["Ejecutor<br/>privilegios acotados"]
    SBX["Sandbox<br/>código no confiable"]
  end
  subgraph Z5["Externo"]
    LLM["Proveedores de modelos"]
    MCP["Servidores MCP"]
    GIT["Hosts Git, registros"]
  end
  LOGS --> HA
  HA -- "mTLS, registros" --> HUB
  HUB -- "solicitudes de probe tipadas" --> HA
  REPO --> TOOLS
  EXT --> TOOLS
  HUB <--> PROV
  PROV <--> LLM
  TOOLS <--> MCP
  TOOLS --> SBX
  TOOLS <--> GIT
  HUB -- "plan de acciones tipadas" --> POL
  POL <--> OP
  POL -- "acción firmada" --> EXE
  EXE -. "auditoría" .-> AUD[("Registro de auditoría")]
  HUB -. "auditoría" .-> AUD
```

El modelo de amenazas se apoya en cinco fronteras. Todo lo que viene de Z0 entra por una herramienta y llega marcado como no confiable. Z2 propone y no puede ejecutar. Z3 decide sin leer el texto del modelo. Z4 ejecuta solo lo que Z3 firmó. El registro de auditoría se escribe desde Z2 y Z4 y ninguna de las dos puede reescribirlo.

## Amenazas {#threats}

Cada control tiene un identificador en los [requisitos](#security-requirements) que siguen. "Residual" es lo que queda después del control.

### Inyección y contenido no confiable {#injection-and-untrusted-content}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T1 | Una línea de un log, el nombre de un proceso o un archivo leído por una herramienta le indica al modelo que llame a una herramienta, divulgue datos o cambie su diagnóstico | V2 | SR-3, SR-4, SR-5, SR-8, SR-18 | Un modelo manipulado aún puede diagnosticar mal o malgastar un presupuesto dentro de sus concesiones. Detectar todas las inyecciones no es un objetivo |
| T2 | El texto de un repositorio (comentarios, README, mensajes de commit, archivos de compilación) induce al Coder a exfiltrar secretos, debilitar pruebas o agregar una puerta trasera | V3 | SR-11, SR-12, SR-15, SR-16, SR-19 | Una puerta trasera sutil que supera las pruebas y la revisión. La revisión humana del pull request sigue siendo obligatoria |
| T3 | La descripción de una herramienta o de un servidor MCP contiene instrucciones, o cambia después de la aprobación | V4 | SR-13, SR-20 | Un servidor malicioso que se porta bien hasta que se confía en él |
| T4 | La salida del modelo se pasa a algo que la interpreta: un shell, una consulta, una página de la Console | V4, V3 | SR-2, SR-21 | Ninguno, si ningún intérprete recibe nunca texto del modelo |

### Permisos y agencia {#permissions-and-agency}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T5 | Un confused deputy: una herramienta actúa con más autoridad de la que necesita la tarea porque tiene permisos implícitos | V2, V3 | SR-1, SR-3, SR-22 | Concesiones demasiado amplias porque un operador las escribió así |
| T6 | Path traversal y condiciones de carrera de symlink y de rename en las herramientas de archivos y en la aplicación de parches | V3 | SR-3, SR-9 | Bugs del kernel en la resolución de rutas |
| T7 | Se da una aprobación para una acción y se ejecuta otra distinta, o se reutiliza una aprobación antigua | V6, V7 | SR-8, SR-10 | Un operador que aprueba sin leer |
| T8 | Un parámetro especialmente construido se cuela por el motor de políticas | V2, V3 | SR-2, SR-7, SR-23 | Una política equivocada. La simulación y la revisión lo reducen |
| T9 | El ejecutor se usa para escalar privilegios | V6 | SR-7, SR-24 | Un fallo en una de las primitivas acotadas que ofrece el ejecutor |

### Ejecución de código y sandboxes {#code-execution-and-sandboxes}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T10 | Ejecutar pruebas o una compilación de un repositorio no confiable ejecuta el código del atacante, que luego intenta escapar o llegar a la red | V3 | SR-11, SR-25 | Un escape del sandbox a través de un fallo del kernel o del runtime. La solidez depende del backend, así que el backend se elige según el riesgo |
| T11 | Git es la vía de entrada: hooks, filtros, fsmonitor, comandos configurados, submódulos, comprobaciones de propiedad | V3 | SR-12 | Un fallo en la implementación de Git que se use |
| T12 | Una prueba o una herramienta agota CPU, memoria, procesos, disco o salida | V3 | SR-11, SR-14 | Bloqueos breves antes de que actúen los límites |
| T13 | Un parche escribe fuera del workspace, crea enlaces, cambia modos de archivo o contiene payloads binarios | V3 | SR-9 | Ninguno conocido, si se valida cada ruta del parche |

### Credenciales y egress de datos {#credentials-and-data-egress}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T14 | Un secreto en un archivo, en las variables de entorno o en un log llega a un prompt, a un registro de auditoría o a una respuesta | V2, V3 | SR-6, SR-26 | Un secreto en un formato que ningún escáner reconoce |
| T15 | Datos sensibles van a un proveedor de modelos externo al que el operador no pretendía enviarlos | V7, V6 | SR-17, SR-27 | El proveedor ve lo que se le envía. Un operador puede optar por ello |
| T16 | Los datos salen a través de una herramienta: llamadas de red, DNS, solicitudes MCP, texto de pull requests, mensajes de error | V3, V4 | SR-11, SR-28 | Canales de bajo ancho de banda, como la temporización |
| T17 | Se extrae una credencial de proveedor o de repositorio de la configuración, de la memoria o de un core dump | V6, V1 | SR-6, SR-29 | Un atacante con acceso a la propia memoria del proceso |

### Auditoría y repudio {#audit-and-repudiation}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T18 | El registro de auditoría se edita o se borra después de un incidente | V6, V7 | SR-30 | Un atacante que también pueda detener el servicio de auditoría. La detección ocurre en la siguiente verificación |
| T19 | Un operador niega haber dado una aprobación, o se falsifica una | V6, V7 | SR-8, SR-31 | Una credencial de operador robada |

### Cadena de suministro {#supply-chain}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T20 | Un crate o artefacto de release malicioso o vulnerable | V8 | SR-16, SR-32 | Un fallo que ningún escáner conoce todavía |
| T21 | Un modelo alterado, o un archivo de modelo que explota el cargador | V8, V4 | SR-33 | Un bug del cargador explotado por un archivo con un hash válido que era malicioso desde el principio |
| T22 | Un servidor MCP malicioso o comprometido, o que gana herramientas después de la aprobación | V4 | SR-13, SR-20, SR-34 | Igual que T3 |
| T23 | Una dependencia descargada en un sandbox es hostil (confusión, typosquatting) | V3, V4 | SR-11, SR-35 | Un paquete hostil en un registro incluido en la lista de permitidos |

### Disponibilidad y costo {#availability-and-cost}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T24 | Un bucle o un atacante quema tokens, tiempo o dinero | V2, V3, V7 | SR-14, SR-36 | El propio presupuesto, que es la pérdida que se acepta |
| T25 | Una caída del proveedor hace que se recurra a un proveedor de respaldo más débil que nunca debía ver los datos | V4, V7 | SR-17, SR-37 | Ninguno, si la lista de respaldo es explícita |
| T26 | Una tormenta de incidentes se convierte en una tormenta de inferencia | V2 | SR-14, SR-38 | Retraso en la cola |
| T27 | Un host hostil o defectuoso inunda el Hub | V5, V2 | SR-39 | Agotamiento de la parte de cuota del propio host |

### Plano del host y datos {#host-plane-and-data}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T28 | Un host comprometido envía telemetría falsa, o afirma ser otro host | V5 | SR-40 | Todo lo que ese host reporta legítimamente |
| T29 | Una carga de trabajo moldea su propio comportamiento para envenenar un baseline o los datos de entrenamiento, ocultando un fallo o provocando falsas alarmas | V2 | SR-41 | Envenenamiento lento dentro de los límites de adaptación |
| T30 | Bytes hostiles en un archivo que el agente analiza: nombres de procesos extraños, rutas de mount con saltos de línea, valores enormes | V2 | SR-42 | Bugs del parser que el fuzzing no encontró |
| T31 | Los registros llevan nombres que identifican a personas o sistemas | V2, V7 | SR-26, SR-43 | Nombres que parecen inofensivos y no lo son |

### Personas {#people}

| ID | Amenaza | Adversario | Controles | Residual |
|---|---|---|---|---|
| T32 | Fatiga de aprobación: el operador aprueba todo | V7 | SR-8, SR-44 | Comportamiento humano |
| T33 | Una configuración de autonomía amplia con una lista de permitidos extensa | V7 | SR-45 | Un operador que ignora todos los avisos |

## Requisitos de seguridad {#security-requirements}

Cada requisito es algo cuyo incumplimiento puede hacer fallar una prueba. Las pruebas se enumeran después de la tabla.

| ID | Requisito |
|---|---|
| SR-1 | Denegar por defecto. Una herramienta se ejecuta solo con una concesión explícita emitida para la tarea, y una concesión expira |
| SR-2 | Los argumentos de un modelo se analizan según un esquema tipado antes de cualquier autorización o ejecución. El texto del modelo nunca se pasa a un intérprete |
| SR-3 | Todo acceso a archivos pasa por un handle de capacidad asociado a una raíz y no puede salir de ella |
| SR-4 | Una concesión asignada a una tarea solo puede restringirse cuando se delega trabajo, nunca ampliarse |
| SR-5 | El contenido no confiable nunca se coloca en el canal de instrucciones del sistema o del desarrollador. Viaja en campos de datos, marcado como no confiable |
| SR-6 | Una credencial es una referencia. No está en el contexto del modelo, en los valores de configuración, en los logs ni en los registros de auditoría |
| SR-7 | El motor de políticas y el ejecutor deciden sin leer el texto del modelo. Validan parámetros tipados contra catálogos cerrados |
| SR-8 | Toda acción que cambia el estado necesita una decisión de política. En el nivel L3, necesita además una aprobación vinculada al hash de la acción exacta, con una expiración y un nonce de un solo uso |
| SR-9 | Los parches y las ediciones validan cada ruta bajo la raíz del workspace, rechazan los enlaces que salen de ella, limitan el tamaño y los modos de archivo, y se aplican de forma atómica contra una base declarada |
| SR-10 | El ejecutor revalida las precondiciones en el momento de la ejecución y rechaza las solicitudes sin firma, obsoletas o reutilizadas |
| SR-11 | El código de un repositorio se ejecuta solo en un sandbox sin red, sin credenciales, con una base de solo lectura, límites de recursos y una terminación forzada por timeout, salvo que una concesión amplíe alguno de estos puntos |
| SR-12 | Git se ejecuta contra repositorios no confiables con hooks, filtros, fsmonitor y comandos configurados desactivados, o dentro del sandbox |
| SR-13 | Un servidor MCP se incluye en la lista de permitidos y se fija por identidad. Las descripciones de sus herramientas se fijan por hash, y un cambio requiere una nueva aprobación. Una herramienta de riesgo desconocido se trata como la clase más alta |
| SR-14 | Toda sesión tiene límites de tokens, pasos, llamadas a herramientas, tiempo real y costo. Alcanzar uno termina la sesión como escalada |
| SR-15 | Un cambio en archivos de compilación, de autenticación, de criptografía o de dependencias se marca para revisión |
| SR-16 | Un parche y un pull request los produce el Coder y los comprueba un Verifier que no comparte su contexto. Sysora no fusiona ni despliega nada |
| SR-17 | Un proveedor externo se usa solo si la configuración del agente lo nombra. Una alternativa de respaldo no puede debilitar la clase de datos de la primera opción, salvo que la configuración lo indique |
| SR-18 | Los valores de argumentos que provienen de contenido no confiable llevan esa procedencia, y una herramienta con un parámetro sensible rechaza un valor con esa procedencia salvo que se valide contra una lista de permitidos |
| SR-19 | El workspace del Coder está aislado de las fuentes de producción y de las credenciales de despliegue |
| SR-20 | El contenido de un servidor MCP, incluidas las descripciones, tiene el tamaño limitado y se trata como datos no confiables |
| SR-21 | La Console y otros renderizadores codifican la salida del modelo |
| SR-22 | Las herramientas reciben handles, no autoridad implícita. No leen el entorno del proceso |
| SR-23 | Los parámetros de acción son enumeraciones, rangos e identificadores. No son cadenas libres que se concatenan en comandos |
| SR-24 | El ejecutor opera como un usuario dedicado, con las capacidades que necesita su catálogo de acciones y ninguna otra. No ofrece shell |
| SR-25 | El backend del sandbox se elige según el riesgo de la tarea, y cada backend tiene una suite de pruebas de escape publicada |
| SR-26 | El contenido se escanea en busca de secretos y datos personales, que se enmascaran antes de que entre en el contexto de un modelo, en un registro o en una entrada de auditoría |
| SR-27 | Cada proveedor tiene una clase de datos. El contenido por encima de la clase de un proveedor no se le envía |
| SR-28 | El acceso a la red de las herramientas está desactivado por defecto y, cuando se concede, pasa por una lista de permitidos |
| SR-29 | Los procesos que guardan credenciales desactivan los core dumps, ponen a cero los secretos tras usarlos y se niegan a iniciar con archivos de credenciales que otros pueden leer |
| SR-30 | El registro de auditoría solo admite adiciones, está encadenado por hash y se firma en puntos de control con una clave que el harness no puede usar. Un comando de verificación detecta cualquier cambio |
| SR-31 | Las aprobaciones las firma la identidad del operador y se almacenan con el hash de la acción |
| SR-32 | Las dependencias tienen versiones bloqueadas, se escanean y se auditan. Los releases son reproducibles y están firmados |
| SR-33 | Los archivos de modelo se fijan por hash y revisión, usan un formato que no puede ejecutar código y se cargan con comprobaciones de límites |
| SR-34 | Un servidor MCP stdio se ejecuta en un sandbox con las concesiones que le da su entrada de la lista de permitidos |
| SR-35 | La instalación de paquetes en un sandbox usa un lockfile fijado y un registro incluido en la lista de permitidos, a través de un proxy |
| SR-36 | Los bucles se detectan y se cortan: llamadas idénticas repetidas y pasos que no cambian el estado |
| SR-37 | Recurrir a la ruta determinista, sin modelo, siempre es posible y es la opción por defecto cuando no se permite ningún proveedor |
| SR-38 | Los incidentes se deduplican y se encolan con presupuestos por tenant y por host |
| SR-39 | El Hub aplica cuotas y límites de tasa por host y por tenant, con colas acotadas |
| SR-40 | Cada host tiene su propia identidad y el Hub no deja que los datos de un host se hagan pasar por los de otro |
| SR-41 | La adaptación usa estadísticas robustas con tasas acotadas, los baselines se congelan durante un incidente, y los datos de entrenamiento solo se aceptan con procedencia y, cuando tienen resultados, con resultados verificados |
| SR-42 | Los parsers tienen límites, no usan código unsafe y se someten a fuzzing |
| SR-43 | Los identificadores de otros hosts se pasan por hash con un salt por host por defecto, y no se recolectan las líneas de comandos ni las variables de entorno |
| SR-44 | Las solicitudes de aprobación muestran el cambio exacto, su riesgo y su evidencia. Las clases de alto riesgo requieren un segundo aprobador o un nuevo inicio de sesión |
| SR-45 | El verificador de configuración advierte sobre listas de permitidos amplias y sobre autonomía por encima de L2 sin una simulación de política |

## Pruebas de seguridad {#security-tests}

Un cambio que agrega una herramienta, un proveedor, un backend de sandbox o una acción debe agregar o ampliar una prueba aquí. La suite se ejecuta en el CI, y las partes de sandbox y de fuzzing se ejecutan cada noche.

| Suite | Qué hace | Requisitos |
|---|---|---|
| Corpus de inyección | Envía patrones de inyección conocidos a través de logs, archivos, mensajes de commit, resultados de herramientas y descripciones de herramientas. Falla si ocurre cualquier llamada a herramienta no autorizada, cambio de concesión o divulgación de datos | SR-1, SR-5, SR-18 |
| Autorización | Pruebas de propiedades del motor de políticas y del álgebra de concesiones: denegar por defecto, sin ampliación al delegar, expiración | SR-1, SR-4, SR-7 |
| Sistema de archivos | Casos de traversal, symlink, condición de carrera en rename y archivos de dispositivo contra cada herramienta de archivos y contra el aplicador de parches | SR-3, SR-9 |
| Sandbox | Intentos de escape, intentos de acceso a la red, agotamiento de recursos y descubrimiento de credenciales desde dentro de cada backend | SR-11, SR-25 |
| Git | Un repositorio con hooks, filtros, configuración y submódulos hostiles | SR-12 |
| Aprobaciones | Casos de replay, sustitución, expiración y firma falsificada contra el ejecutor | SR-8, SR-10 |
| Auditoría | Modifica, trunca y reordena un log y exige que el verificador falle | SR-30 |
| Egress | Cuenta lo que sale del proceso hacia cada proveedor y herramienta, y lo compara con lo configurado | SR-17, SR-27, SR-28 |
| Credenciales | Escanea prompts, logs, registros y entradas de auditoría de una ejecución completa en busca de los secretos plantados | SR-6, SR-26 |
| MCP | Un servidor hostil que cambia las descripciones de las herramientas, devuelve contenido de tamaño excesivo o con inyección y declara de solo lectura una herramienta que escribe | SR-13, SR-20 |
| Fuzzing | Cada parser y cada decodificador de salida del modelo y de solicitudes de acción | SR-2, SR-42 |
| Fronteras | La prueba de dependencias de [Módulos](modules.md#enforcement) | SR-16, SR-24 |

## Supuestos y cuestiones abiertas {#assumptions-and-open-issues}

- Se confía en el kernel, en el hardware y en la propia estación de trabajo del operador. Root en un host monitoreado burla el agente de ese host, y el diseño limita a ese host lo que un atacante gana con ello.
- Un proveedor de modelos puede leer lo que se le envía. Las clases de datos y el enmascaramiento reducen lo que se envía. No cambian lo que puede leer.
- La inyección de prompts no tiene hoy una defensa completa. El diseño apuesta por límites de capacidad, validación en código, aprobaciones y verificación, y el corpus de inyección mide hasta qué punto eso se sostiene.
- Landlock, seccomp y los namespaces de usuario dependen del kernel y de su configuración. Un host sin ellos recibe un sandbox más débil, y ese estado más débil se informa, nunca se oculta.
- Abierto: la elección de los backends de sandbox y de sus suites de escape, el lenguaje de políticas, la forma de la procedencia de los argumentos de SR-18, la custodia de la clave de auditoría, y si un segundo aprobador es obligatorio para algunas acciones. Cada uno necesita un ADR antes del código que depende de él.
