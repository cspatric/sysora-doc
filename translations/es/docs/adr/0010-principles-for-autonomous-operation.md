# 0010. Principios para la operación autónoma {#0010-principles-for-autonomous-operation}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

La dirección arquitectónica del propietario del proyecto, de 2026-12-11, lleva a Sysora del monitoreo basado en umbrales hacia el descubrimiento, la investigación y la predicción autónomos en entornos Linux que nunca ha visto. Esa dirección fija restricciones que los ADRs anteriores dejaron implícitas: qué cuenta como un agente, qué puede suponer el agente sobre un host, qué debe decir cuando no sabe y qué no puede hacer nunca.

Sin una declaración vinculante, cada uno de estos puntos se resolvería en un pull request a la vez, y las respuestas se irían desviando. El código de la v0.1 ya sigue la mayoría de ellos por casualidad, a causa del alcance. Solo lee, no tiene conocimiento de aplicaciones y está acotado por un límite fijo de series. La dirección los vuelve deliberados antes de que el código crezca más allá del punto en que es barato mantenerlos.

## Decisión {#decision}

Adoptamos diez principios. Obligan a todo diseño posterior y a todo cambio en el código. La [arquitectura de autonomía](../autonomy.md#invariants) explica cómo se aplica y se prueba cada uno.

1. **Percepción genérica.** El núcleo lee solo interfaces del kernel de Linux. No tiene nombres de aplicaciones, puertos, convenciones de frameworks ni parsers específicos de servicios. El conocimiento sobre una aplicación concreta es un enriquecimiento opcional, que puede añadir etiquetas y relaciones, y nada en el núcleo puede exigirlo.
2. **Mundo abierto.** La ausencia de evidencia no es evidencia de ausencia. Una relación, identidad o causa que no se observó se representa como desconocida, nunca como ausente y nunca como supuesta.
3. **Procedencia.** Cada hecho registra su interfaz de origen, el momento y el método. Cada afirmación de un hallazgo se remonta a una evidencia registrada.
4. **Calidad de datos explícita.** Un valor es observado, derivado o estimado. Un valor que falta está ausente, no soportado, denegado, desactualizado o es insuficiente, y dice por qué. Un recolector, una métrica o un modelo que no puede funcionar se muestra como incapaz de funcionar y nunca se sustituye por un valor por defecto.
5. **La sensorización no es agencia.** Los recolectores y los evaluadores (umbrales, previsiones, detectores de anomalías, modelos) no son agentes. Un agente tiene un objetivo, creencias, memoria compartida, una política de decisión, acciones acotadas y un presupuesto.
6. **Todo acotado.** CPU, memoria, disco, red, cardinalidad, profundidad de cola y tiempo por acción tienen, cada uno, un presupuesto que se aplica en la frontera del componente que lo consume. Cuando se excede un presupuesto, el agente se degrada de forma visible y ordenada y no falla en silencio.
7. **Mínimo privilegio, solo lectura por defecto.** El agente se ejecuta sin privilegios cuando puede. Las acciones de investigación son herramientas tipadas, con capacidades, costo y riesgo declarados. No hay ejecución libre de comandos. La remediación es una capacidad aparte, detrás de un motor de políticas independiente, y queda fuera del alcance hasta que tenga su propio ADR.
8. **Primero lo local, el modelo de lenguaje al final.** Los componentes locales compactos perciben, detectan e investigan. Al Reasoner central solo se le consulta cuando la investigación local no puede resolver un caso dentro del presupuesto, y recibe un expediente estructurado del caso.
9. **Ninguna salida fabricada.** Ninguna métrica sin una fuente en el kernel, ninguna predicción sin historial suficiente y ninguna probabilidad sin evidencia de calibración. Una puntuación sin calibrar se etiqueta como puntuación.
10. **Python solo fuera de línea.** Python es para datasets, entrenamiento, experimentos y evaluación. La ejecución del agente en producción es Rust. OpenTelemetry sigue siendo una integración opcional, nunca una dependencia ([ADR 0003](0003-self-contained-observability-stack.md)).

## Alternativas consideradas {#alternatives-considered}

- **Incluir en el núcleo conocimiento específico de aplicaciones, como un camino más rápido hacia diagnósticos útiles.** Rechazado. No se generaliza a entornos desconocidos, que es el objetivo, y convierte un mapeo escrito a mano en una pretensión de inteligencia.
- **Dejar que un modelo de lenguaje central investigue desde la primera señal.** Rechazado como opción por defecto. Cuesta latencia, dinero y una ruta de red en cada incidente, falla sin conexión y descarta la evidencia local barata que podría resolver la mayoría de los casos. Sigue siendo el camino de escalada.
- **Llamar agente a todo observador.** Rechazado. Un umbral no tiene objetivo y no realiza ninguna acción. Usar una sola palabra para ambos oculta qué componentes pueden decidir qué mirar y cuáles no, y esa es la propiedad de la que depende este diseño.

## Consecuencias {#consequences}

- **Positivo:** las restricciones se pueden probar. Cada principio corresponde a una prueba, a una regla de dependencias o a una comprobación en la revisión, y un cambio que viola uno de ellos resulta visible en la revisión.
- **Negativo:** los términos de los documentos anteriores cambian. Los detectores entrenados que [models.md](../models.md) llama microagentes son modelos y evaluadores, y la palabra agente queda reservada para los componentes que cumplen el principio 5. Parte del trabajo se vuelve más difícil: los estados no soportado e insuficiente tienen que propagarse por APIs que hoy no devuelven nada.
- **Seguimiento:** el [ADR 0011](0011-explicit-data-quality-and-capability-registry.md) y el [ADR 0012](0012-agents-separate-from-sensing.md) proponen los mecanismos para los principios 4 y 5. El [ADR 0007](0007-models-and-detectors-as-observers.md) y el [ADR 0004](0004-host-model-memory-budget.md) siguen en vigor. Los documentos que usan el término antiguo se actualizan cuando se apruebe el plan.
