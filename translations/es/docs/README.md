# Documentación de Sysora {#sysora-documentation}

> Sysora es una **propuesta** con una parte construida: el agente observador v0.1. Estos documentos describen el diseño y las restricciones previstos, y marcan lo que existe. Siempre que un documento diga "will" o "should", léelo como una intención de diseño que debe validarse. Solo ese agente está publicado, como preversiones en GitHub, en `ghcr.io` y en npm.

## Orden de lectura {#reading-order}

1. [Visión](vision.md) — para qué sirve Sysora, qué no es y la pregunta de investigación que debe responder.
2. [Arquitectura](architecture.md) — los componentes, qué existe hoy, la ronda del agente y cómo fluye un incidente por el diseño.
3. [Observabilidad](observability.md) — qué se recolecta, cómo y a qué costo, con el catálogo de métricas del agente v0.1.
4. [Observadores](observers.md) — cómo encajan detectores y modelos en el agente, cómo añadir uno y el formato del paquete de modelos.
5. [Modelos](models.md) — microagentes, niveles de modelos, el presupuesto del host, entrenamiento y publicación.
6. [Modelos de terceros](third-party-models.md) — revisión de licencias de modelos candidatos y cómo pueden usarse.
7. [Seguridad](security.md) — niveles de autonomía, seguridad de la remediación y el modelo de amenazas.
8. [Distribución](distribution.md) — canales de release, empaquetado y seguridad de la instalación.
9. [Hoja de ruta](roadmap.md) — dos vías de hitos, la checklist de la v0.1 y los criterios para dar cada uno por terminado.
10. [Registros de decisiones de arquitectura](adr/README.md) — las decisiones detrás del diseño.

## Las propuestas de autonomía y de runtime de agentes {#the-autonomy-and-agent-runtime-proposals}

Propuestas que esperan aprobación. Llevan el proyecto de un observador a un sistema que investiga entornos desconocidos, razona con modelos de lenguaje, propone cambios de código y, solo cuando está autorizado, actúa. Léelas en este orden.

1. [Análisis de brechas](gap-analysis.md) — qué tiene y qué le falta a la v0.1 frente a la nueva dirección, con evidencias, prioridades y una auditoría de corrección de las métricas.
2. [Arquitectura de autonomía](autonomy.md) — percepción, representación, cognición y agencia en el host, con las invariantes que las unen.
3. [Presupuestos](budgets.md) — la envolvente de recursos y cómo se reparte y se hace cumplir.
4. [Runtime de agentes](agent-runtime.md) — proveedores de modelos, el harness, el motor de herramientas, el Coder, MCP y los datos de entrenamiento.
5. [Módulos](modules.md) — el mapa de crates, las capas y las reglas que mantienen pequeño el agente del host.
6. [Modelo de amenazas](threat-model.md) — activos, adversarios, amenazas, requisitos de seguridad y las pruebas que los comprueban.
7. [Plan de investigación](research-plan.md) — el benchmark, los baselines y los experimentos que deciden qué se distribuye.
8. [Trabajos relacionados](related-work.md) — qué hacen proyectos comparables y qué tiene que demostrar Sysora.
9. [Nombre del proyecto](naming.md) — disponibilidad del nombre y qué más lo usa.

## Ejecutar el agente v0.1 {#running-the-v01-agent}

Estos describen lo que existe y se contrastan con el código.

- [Configuración](configuration.md) — cada clave de `sysora.toml`, las reglas por defecto y cómo escribir las tuyas.
- [CLI](cli.md) — los comandos `sysora`, su salida y sus códigos de salida.
- [Grabación y replay](recording.md) — el grabador, el formato del trace y `sysora replay`, con lo que cuestan y lo que no cubren.
- [Evaluación de un detector](evaluation.md) — cómo `sysora-ml evaluate` puntúa alertas frente a una línea de tiempo de fallos, y lo que nunca muestra como número.
- [Entrenamiento de un modelo](training.md) — cómo `sysora-ml train` convierte ejecuciones grabadas en un paquete de modelos y en un informe, y lo que el informe no puede mostrar.
- [Plan: entrenamiento de los primeros modelos del host](model-training-plan.md) — la campaña del Lab a 10 segundos y el criterio que debía cumplir un modelo, llevada a cabo con las desviaciones que el plan enumera.
- [La ficha de `sysora-trained`](../models/sysora-trained/README.md) — los datos, los resultados y los límites del paquete que se distribuye.
- [Despliegue](deployment.md) — systemd, Docker y Kubernetes, health probes, dimensionamiento y los trade-offs de seguridad de los mounts del host.
- [Publicación de versiones](releasing.md) — cómo una versión pasa de `main` a GitHub, `ghcr.io` y npm, y qué no se puede deshacer.

El [README](../README.md) tiene el inicio rápido, y [CONTRIBUTING](../CONTRIBUTING.md) explica cómo compilar, probar y ampliar el código.

## Convenciones usadas en estos documentos {#conventions-used-in-these-documents}

- **Target** — un objetivo que se valida midiendo. Nunca una garantía.
- **Illustrative** — un ejemplo para explicar un concepto. No es un diseño final.
- **Conceptual** — una interfaz o un comando que todavía no existe.
- **Verify** — un hecho externo (licencia, disponibilidad, revisión) que hay que comprobar antes de confiar en él.

## Material de origen {#source-material}

Estos documentos derivan de la especificación original en portugués, [Sysora.md](../Sysora.md). Si los dos discrepan alguna vez, abre una issue o un ADR en lugar de elegir uno en silencio.
