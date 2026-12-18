# 0001. Registrar las decisiones de arquitectura {#0001-record-architecture-decisions}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Mantenedores del proyecto

## Contexto {#context}

Sysora es una propuesta grande, con un fuerte componente de investigación y muchas cuestiones abiertas: el runtime de inferencia, el modelo base, la estrategia de recolección, el protocolo y las licencias. La especificación pide de forma explícita registrar hipótesis, limitaciones y decisiones, y evitar declarar resultados sin pruebas y benchmarks reales. Sin un registro duradero, la justificación de las decisiones se pierde y se repiten los mismos debates.

## Decisión {#decision}

Vamos a registrar cada decisión arquitectónica significativa como un registro de decisión de arquitectura en `docs/adr/`, con el formato de [template.md](template.md). Los ADRs son inmutables una vez aceptados; los cambios se hacen sustituyéndolos.

## Alternativas consideradas {#alternatives-considered}

- **Decisiones solo en las discusiones de los pull requests** — difíciles de encontrar después y sin versionar junto con la documentación.
- **Un único documento de diseño largo** — las decisiones se editan sobre el mismo texto y el historial se pierde.

## Consecuencias {#consequences}

- **Positivo:** la justificación se puede encontrar y revisar; las cuestiones abiertas quedan explícitas.
- **Negativo:** un pequeño overhead por decisión.
- **Seguimiento:** escribir los ADRs iniciales que figuran en la [hoja de ruta](../roadmap.md).
