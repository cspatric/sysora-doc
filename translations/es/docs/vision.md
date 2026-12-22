# Visión {#vision}

## Propósito {#purpose}

Crear una plataforma de código abierto, local-first e independiente de la nube, que convierta servidores Linux en una red de inteligencia distribuida. Sysora debe:

1. Observar los hosts de forma continua y barata.
2. Predecir los fallos antes de que ocurran.
3. Diagnosticar las causas raíz probables con evidencias verificables.
4. Proponer y — solo donde esté explícitamente autorizado — ejecutar remediaciones.
5. Verificar que una remediación funcionó y, si no lo hizo, revertir o escalar.
6. Comunicar los incidentes con claridad a las personas responsables.
7. Conectar las señales de infraestructura con el código fuente, sin modificar nunca la producción de forma arbitraria.

El proyecto también debe demostrar ingeniería de sistemas, ML aplicado, entrenamiento de modelos, manejo de big data, inferencia local, seguridad, sistemas distribuidos e investigación reproducible. No debe ser solo un wrapper alrededor de un LLM.

## Principios {#principles}

### Lenguaje y stack {#language-and-stack}
- **Rust** para el daemon, la CLI, el runtime, la recolección, el procesamiento, el gateway, la orquestación y la seguridad.
- **Python** solo para preparar datos, entrenar, evaluar y exportar modelos.
- Una capa mínima de **JS/TS** es aceptable para el SDK de npm.

### Integración {#integration}
- OpenTelemetry es una integración **opcional**, nunca un requisito. La instalación debe aportar valor sin instrumentar aplicaciones.

### Modelos {#models}
- No se exige un LLM en cada host. Las formas admitidas son: un modelo central compartido (por ejemplo, un modelo cuantizado de ~4B), un endpoint propio, una API externa opcional, o ningún LLM.

### Consumo de recursos {#footprint}
- El agente local debe ser lo bastante ligero para un host Ubuntu con 4 GB de RAM.
- Las aplicaciones nunca deben depender del agente para funcionar.

### Privacidad {#privacy}
- Sin envío de datos al exterior por defecto.
- Los modelos y el código se distribuyen públicamente según sus licencias. La monetización no es un objetivo.

### Seguridad {#safety}
- Autonomía progresiva, acciones tipadas, mínimo privilegio, auditoría y aprobación humana para las acciones de alto riesgo. Consulta [security.md](security.md).

## No objetivos {#non-goals}

- Implementar toda la hoja de ruta de una vez.
- Afirmar que un modelo pequeño puede resolver todos los incidentes. Abstenerse y escalar son resultados de primera clase.
- Visibilidad total de la lógica de negocio sin instrumentación ni integración. No es posible; Sysora es explícito sobre los límites de lo que puede observar.
- Inyectar fallos en producción. La inyección de fallos ocurre solo en el laboratorio aislado.
- Preentrenar un modelo fundacional desde cero. El Reasoner es un derivado de un modelo existente y con licencia, y nunca debe describirse de otro modo.
- Exigir Kafka, Flink o cualquier plataforma de datos pesada para el MVP.

## Pregunta central de investigación {#central-research-question}

> ¿Pueden modelos locales compactos y especializados, combinados con observabilidad adaptativa y razonamiento central bajo demanda, predecir y diagnosticar incidentes con menor costo y menos impacto operativo que los agentes basados exclusivamente en LLMs — preservando la seguridad y la eficacia?

Esto debe **demostrarse, no presumirse.** Eso implica baselines (reglas, estadística), ablaciones, semillas fijas, particiones temporales y por host, intervalos de confianza y publicar los resultados negativos. Consulta [models.md](models.md) y la sección de benchmarking de [roadmap.md](roadmap.md).

## Límites honestos {#honest-limits}

- Todas las cifras de estos documentos (RSS, CPU, overhead, número de parámetros, tasas de tokens) son metas experimentales.
- Los fallos sintéticos del laboratorio no bastan, por sí solos, para justificar afirmaciones de generalización a producción.
- Millones de eventos no son millones de incidentes independientes.
- Un LLM compacto puede ser insuficiente para bugs complejos; hay que admitir la escalada a un modelo mayor configurado, o la abstención.
