# 0014. El razonamiento está separado de la ejecución, con un motor de políticas independiente {#0014-reasoning-is-separate-from-execution-with-an-independent-policy-engine}

- **Estado:** Propuesto
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El [ADR 0010](0010-principles-for-autonomous-operation.md) dice que la remediación queda fuera de alcance hasta que tenga su propio ADR, y que un modelo nunca es una frontera de confianza. La nueva dirección pide agentes que conviertan el razonamiento de un modelo en acciones reales, autorizadas y verificables: cambios de infraestructura y cambios de código. También exige que el razonamiento esté separado de la ejecución privilegiada, que las herramientas apliquen los permisos con independencia de las instrucciones del modelo y que no exista un shell root sin restricciones.

El riesgo es concreto. Los logs, los nombres de procesos, los archivos de los repositorios y los resultados de las herramientas son todos texto influido por un atacante que termina en el contexto de un modelo. Un modelo que tiene autoridad puede ser manipulado para que la use. Las mitigaciones habituales en otras herramientas de agentes son listas de prefijos de comando permitidos e instrucciones en el prompt. Una lista de prefijos no controla lo que hace un comando permitido, y una instrucción es una petición que un texto puede anular.

## Decisión {#decision}

Vamos a hacer de la autoridad una propiedad de código que no lee texto de modelos.

1. **Los modelos producen propuestas tipadas.** Un Reasoner o un Coder devuelve datos: un diagnóstico, un patch o un plan de acción que nombra una entrada de un catálogo cerrado, con parámetros tipados. Una propuesta no concede nada.
2. **El motor de políticas decide.** Recibe una solicitud tipada: el solicitante, la capacidad y el alcance pedidos, el nivel de autonomía, la clase de riesgo y el contexto. Devuelve una denegación, una autorización con una concesión o una exigencia de aprobación. No interpreta texto libre de un modelo y no incorpora ningún crate de proveedor ([módulos](../modules.md#layers-and-rules), R4).
3. **Las concesiones llevan la autoridad.** Una concesión se emite para una tarea, enumera capacidades con alcances y límites, vence y solo se puede restringir cuando se delega el trabajo. Las herramientas reciben handles de capacidad para lo que la concesión permite, y ninguna autoridad ambiente.
4. **El ejecutor realiza las acciones.** Es un programa aparte, con un catálogo cerrado y versionado. Verifica una firma, las precondiciones y el vencimiento, hace un dry run, realiza la acción mediante una primitiva propia, ejecuta los probes de verificación y hace rollback cuando puede. No ofrece shell, se ejecuta como un usuario dedicado con solo las capacidades que su catálogo necesita, y tiene una lista de dependencias sin código de modelos ([módulos](../modules.md#layers-and-rules), R3).
5. **El primer catálogo está vacío.** El sistema es de solo lectura hasta que se agrega una acción a propósito, con una prueba, una revisión y una política.
6. **Las aprobaciones están vinculadas.** En el nivel L3, una aprobación nombra el hash de la acción exacta, vence, lleva un nonce de un solo uso y está firmada por la identidad del operador. Por defecto, al vencer se deniega. Las clases de riesgo más altas nunca ofrecen "aprobar para la sesión".
7. **Los cambios de código nunca tocan el código fuente de producción.** El Coder trabaja en un workspace aislado, en un commit indicado, sin red y sin credenciales, y el resultado es un patch y un informe. Aplicar un patch fuera del workspace, hacer push o abrir un pull request son herramientas separadas, con sus propias concesiones y aprobaciones. Sysora no hace merge ni despliega.
8. **Todo se audita.** Las solicitudes, las decisiones, las aprobaciones, las concesiones y las ejecuciones se escriben en un registro encadenado por hashes, cuyos checkpoints firma una clave que el harness no puede usar.

## Alternativas consideradas {#alternatives-considered}

- **Un modelo con una herramienta de shell y una lista de prefijos de comando permitidos.** Rechazado. Un prefijo no limita lo que hace el comando, los argumentos llevan el efecto y la comprobación lee strings producidos por el modelo. Es el patrón que la investigación sobre otros productos muestra como débil ([trabajos relacionados](../related-work.md#patterns-across-the-field)).
- **Autoridad declarada en el prompt del sistema.** Rechazada. Es una petición al modelo, y el modelo es justamente lo que se está manipulando.
- **Correr el ejecutor dentro del proceso del Hub.** Rechazado. Pone código privilegiado en el mismo dominio de fallo que el cliente de modelos y el servidor expuesto a la red.
- **Dejar que el modelo Verifier decida si una acción es segura.** Rechazado como control. Una revisión hecha por un modelo se registra como una opinión. El control es la política y las comprobaciones deterministas.
- **Un lenguaje de políticas completo desde el principio.** Aplazado. El lenguaje, ya sea un pequeño conjunto de reglas tipadas o uno existente como Cedar, tiene su propio ADR, escrito antes del ejecutor.

## Consecuencias {#consequences}

- **Positivo:** una inyección de prompt exitosa queda limitada a lo que permite la concesión de la tarea, y la concesión es pequeña. El camino que va del texto de un modelo a un cambio en el sistema pasa por código que se puede probar, someter a fuzzing y revisar por separado.
- **Negativo:** agregar capacidades es más lento. Cada acción necesita una entrada de catálogo, una política, una verificación y una prueba. Los operadores que quieran un agente de shell de propósito general no lo tendrán.
- **Riesgos:** una política equivocada es una vulnerabilidad, por eso las políticas se simulan contra solicitudes grabadas antes de aplicarse. La fatiga de aprobaciones es real, por eso las solicitudes de aprobación son específicas, raras y tienen límite de tasa, y el [modelo de amenazas](../threat-model.md) la enumera (T32).
- **Seguimiento:** ADRs para el lenguaje de políticas, para los backends de sandbox y sus suites de pruebas de escape, para la custodia de la clave de firma de la auditoría y para el lugar donde se aplica el motor de políticas (Hub, host o ambos). El experimento E11 y las pruebas de seguridad del [modelo de amenazas](../threat-model.md#security-tests) condicionan cada paso que vaya más allá del solo lectura.
