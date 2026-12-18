# 0012. Los agentes están separados de la sensorización y de la evaluación {#0012-agents-are-separate-from-sensing-and-evaluation}

- **Estado:** Propuesto
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El [ADR 0010](0010-principles-for-autonomous-operation.md) reserva la palabra agente para componentes con objetivos, creencias, memoria compartida, una política de decisión, acciones acotadas y un presupuesto. El [ADR 0007](0007-models-and-detectors-as-observers.md) hizo de los modelos y los detectores estadísticos observadores: leen una ventana de series y emiten hallazgos. Esa decisión se mantiene. Un observador evalúa lo que los recolectores ya reunieron y no puede decidir mirar nada más.

La dirección pide componentes capaces de hacerlo. Cuando se abre un incidente, algo tiene que decidir qué proceso inspeccionar, qué archivo de cgroup leer y si un probe vale lo que cuesta, usando solo lo que el host expone y sin un mapeo de nombres de aplicaciones a diagnósticos. Es un trabajo distinto de evaluar una serie, con entradas, salidas y modos de fallo distintos.

## Decisión {#decision}

Vamos a agregar una capa cognitiva como nuevos crates y a dejar las capas existentes como están.

1. **Fronteras.** Los recolectores y las fuentes de eventos producen observaciones. Los evaluadores y los modelos convierten las observaciones en hallazgos. Los agentes consumen hallazgos, el grafo de entidades y la incertidumbre, y actúan solo a través de herramientas tipadas. Los recolectores y los evaluadores nunca llaman a los agentes. Los agentes nunca leen directamente una interfaz del sistema operativo.
2. **Las herramientas son las únicas acciones.** Una herramienta tiene entradas tipadas, salidas tipadas, capacidades declaradas, un modelo de costo, una clase de riesgo y un timeout. Sus argumentos son identificadores de entidades validados contra el grafo, no rutas ni líneas de comandos. El primer conjunto de herramientas es de solo lectura.
3. **La memoria compartida es un blackboard.** Las observaciones, las creencias, las hipótesis, las evidencias y los resultados de las herramientas son hechos tipados, con procedencia y tiempo de vida, mantenidos dentro de un presupuesto fijo.
4. **La política es intercambiable.** Un agente decide a través de un trait de política que devuelve una de estas opciones: actuar con una herramienta, concluir, esperar, escalar. Las primeras políticas se escriben a mano y son genéricas. Eligen según la ganancia de información esperada por costo. Una política aprendida compite con ellas en los experimentos y solo se entrega si gana.
5. **Planificación cooperativa dentro del presupuesto.** Los agentes se ejecutan con el presupuesto del governor, sin un runtime asíncrono, y como máximo se ejecuta a la vez un número pequeño y fijo de investigaciones.
6. **Los resultados incluyen "indeterminado".** Una conclusión lleva sus evidencias, su incertidumbre y lo que siguió sin saberse. No resolver un caso es un resultado válido y dispara la escalada.

## Alternativas consideradas {#alternatives-considered}

- **Extender el trait `Observer` con acciones.** Rechazado. Mezcla la evaluación, que es barata, pura y acotada, con la acción, que es costosa y puede perturbar el host. El contrato del observador y sus pruebas siguen siendo simples.
- **Un runtime asíncrono para los agentes.** Rechazado por el consumo de recursos que agrega en un host de 2 GB. Las investigaciones son cortas y acotadas, así que basta con la planificación cooperativa. Reevaluar si la medición indica lo contrario.
- **Un modelo de lenguaje como el bucle del agente.** Rechazado como opción por defecto, por las razones del ADR 0010. El Reasoner recibe un expediente del caso cuando el bucle local no logra concluir.

## Consecuencias {#consequences}

- **Positivo:** la propiedad que importa, la capacidad de elegir evidencias según su valor y su costo, vive en un solo lugar y se mide contra baselines explícitos. El código de sensorización y de evaluación conserva su forma actual.
- **Negativo:** una nueva capa supone una nueva superficie que proteger y mantener dentro del presupuesto. Una mala política puede desperdiciar el presupuesto o sondear un host que ya tiene problemas, así que el governor debe poder detener a todos los agentes.
- **Seguimiento:** la capa depende del grafo de entidades, del conjunto de herramientas y de la interfaz de features, que son los hitos M6, M7 y M9 de la [hoja de ruta](../roadmap.md). Los experimentos E8 a E10 del [plan de investigación](../research-plan.md) deciden si la capa se entrega activada por defecto. Un ADR aparte debe definir el sandbox de las herramientas, con Landlock y seccomp como candidatos, antes de que exista cualquier herramienta por encima de la clase de riesgo más baja.
