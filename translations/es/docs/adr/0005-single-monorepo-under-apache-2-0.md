# 0005. Un monorepo, con licencia Apache-2.0 {#0005-one-monorepo-licensed-under-apache-20}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

Sysora tiene varios componentes: el núcleo en Rust (agente, CLI, Hub), los microagentes y los modelos, un Lab y benchmarks, una CLI y un SDK de npm, la documentación y, más adelante, un Console. La pregunta era si cada uno necesita su propio repositorio y qué licencia se aplica.

Los componentes dependen unos de otros. Cambiar el formato de salida de un modelo afecta al agente, al código de inferencia, a las pruebas, a los benchmarks y a la documentación, y esos cambios deben hacerse y revisarse en conjunto.

El propietario del proyecto creó [github.com/cspatric/sysora](https://github.com/cspatric/sysora) con la licencia Apache-2.0 y pidió empezar allí.

## Decisión {#decision}

Vamos a mantener **un único repositorio**, `cspatric/sysora`, para todos los componentes, y a licenciar el trabajo propio de Sysora bajo la licencia **Apache-2.0**.

- **Monorepo.** La idea es que cada componente se pueda compilar, probar y publicar de forma independiente (un workspace de Cargo para Rust, un proyecto de Python aparte para el trabajo de IA y, más adelante, un paquete de npm), mientras todos comparten un único historial, un único CI y un único rastreador de issues.
- **Los artefactos grandes quedan fuera de git.** Los pesos de los modelos y los datasets se publican en un registro de modelos, como Hugging Face, o en el almacenamiento de releases, y se referencian por revisión y hash. El repositorio guarda solo código, documentación, pruebas y fixtures pequeños.
- **Licencia del trabajo propio de Sysora.** El código y la documentación son Apache-2.0, con el texto estándar en [LICENSE](../../LICENSE), en la raíz del repositorio. Las contribuciones se aceptan bajo la misma licencia, como establece la sección 5 de Apache-2.0, a menos que quien contribuye indique lo contrario.
- **Modelos y datasets.** La intención es que los pesos que Sysora entrena desde cero también se publiquen bajo Apache-2.0, cada uno con una ficha del modelo que indica su licencia. Un derivado de un modelo de terceros conserva los términos originales y las obligaciones de redistribución descritas en [third-party-models.md](../third-party-models.md). Las licencias de los datasets necesitan su propia revisión y no se deciden aquí.

## Alternativas consideradas {#alternatives-considered}

- **Un repositorio por componente** (núcleo, modelos, Lab, Bench, sitio web, Console) — útil cuando los equipos, los ritmos de release o los permisos empiecen a divergir. Nada de eso se da todavía, y un cambio que cruce componentes exigiría pull requests coordinados en varios repositorios. Separarlos más adelante sigue siendo posible, por ejemplo en una organización de GitHub.
- **Otra licencia** — la licencia MIT es más simple, pero no incluye una concesión de patentes explícita. Las licencias copyleft pueden desalentar la adopción por parte de los equipos de infraestructura a los que se dirige Sysora. Todos los modelos preseleccionados hasta ahora también declaran Apache-2.0, lo que mantiene simple la redistribución. Esta comparación es un razonamiento del autor, no algo tomado de la especificación.

## Consecuencias {#consequences}

- **Positivo:** un solo CI, cambios atómicos entre componentes, versionado simple y toda la arquitectura en un solo lugar para quienes contribuyen y para las herramientas. Los usuarios obtienen una concesión de patentes explícita.
- **Negativo:** una única tag tiene que disparar varios tipos de release (crates, npm, registro de modelos, imágenes de contenedor), lo que requiere cuidado. El repositorio debe seguir siendo pequeño, así que el pipeline de release tiene que obtener los pesos fuera de git.
- **Seguimiento:**
  - Definir `license = "Apache-2.0"` y la URL del repositorio en todos los manifiestos de Cargo y de Python.
  - Decidir si se quiere un archivo `NOTICE` o encabezados en cada archivo, y a nombre de quién. El apéndice de Apache-2.0 deja en blanco al titular de los derechos de autor, y este ADR no elige uno.
  - Los nombres de los paquetes en npm, crates.io, Hugging Face y los registros de contenedores **no están verificados**.
  - Las herramientas sugeridas durante la discusión (workspaces de pnpm, uv, un SDK de TypeScript, nombres de crates `sysora-*`, un directorio `packages/`) **todavía no se han adoptado**. Decidir cuando existan esos paquetes.
  - Hacer que se revisen las licencias de las dependencias, los modelos y los datasets antes del primer release.
