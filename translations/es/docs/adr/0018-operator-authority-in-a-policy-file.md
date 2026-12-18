# 0018. La autoridad del operador se escribe en un archivo de política que el agente no puede escribir {#0018-the-operators-authority-is-written-in-a-policy-file-that-the-agent-cannot-write}

- **Estado:** Propuesto
- **Fecha:** 2026-12-14
- **Responsables:** Propietario del proyecto

## Contexto {#context}

Los operadores preguntan dónde permitir `sudo` y los cambios automáticos. Hoy no existe ese lugar, a propósito: `sysora.toml` rechaza `[remediation]`, `agent.mode` y cualquier otra clave que concedería autoridad, porque nada en el agente actúa en función de ellas ([Configuración](../configuration.md#what-the-file-does-not-control)). El [ADR 0014](0014-reasoning-separate-from-execution.md) dice que la autoridad debe pertenecer a código que no lee texto de modelos, y deja el lenguaje de políticas para un ADR posterior. No dice dónde escribe el operador la política ni cómo se protege ese archivo.

La pregunta importa porque `sysora.toml` es el lugar equivocado. El agente lo lee, y el agente interpreta archivos del kernel, nombres de contenedores y, más adelante, la salida de modelos. La gestión de configuración suele escribirlo, un orquestador lo monta desde un ConfigMap y `sysora config show` lo imprime. Un interruptor de autoridad en un archivo con esa exposición puede ser alcanzado por aquello que se está manipulando, o accionado por un conjunto amplio de personas.

## Decisión {#decision}

Vamos a mantener la autoridad en un archivo aparte, `policy.toml`, que solo leen el motor de políticas y el ejecutor, y que el agente observador no puede recibir como opción de configuración ni escribir.

1. **Un archivo aparte, con su propia ubicación.** La ruta por defecto es `/etc/sysora/policy.toml`. La ruta es una opción del ejecutor y del motor de políticas, nunca de `sysora.toml`, de una variable de entorno ni de un proceso expuesto a un modelo. `sysora.toml` sigue rechazando las claves de autoridad.
2. **Ausente significa que no se permite nada.** Sin archivo, con un archivo vacío o con un archivo que no pasa la validación, el motor de políticas deniega toda solicitud y el agente se queda en L0 y L1. Una recarga que falla conserva la última política válida y lo informa. Un arranque sin una política válida lo deniega todo.
3. **El archivo se protege como `sudo` protege su configuración.** El lector rechaza un archivo de política, o un directorio por encima de él, que root no posea o que un grupo u otro usuario pueda escribir. Rechaza un enlace simbólico en la ruta. El usuario que ejecuta el agente observador no puede escribir en el archivo.
4. **Tipado, cerrado y estricto.** El archivo es TOML, con las claves desconocidas rechazadas, como en el [ADR 0009](0009-toml-configuration.md). Nombra las acciones solo por su identificador en el catálogo del ejecutor, que empieza vacío ([ADR 0014](0014-reasoning-separate-from-execution.md), punto 5). Cada entrada tiene los parámetros tipados que define el catálogo. Ninguna entrada contiene una línea de comandos, un string de shell ni un patrón que un modelo pueda rellenar.
5. **Las concesiones son acotadas y vencen.** Una entrada nombra una acción, el alcance al que se aplica, el nivel de autonomía más alto que puede alcanzar, si hace falta aprobación, las ventanas de cambio, un límite de tasa y una fecha de vencimiento. Una política sin vencimiento se rechaza, para que una concesión olvidada en un host termine por sí sola. Una entrada `deny` gana sobre cualquier `allow`.
6. **No existe un interruptor de `sudo`.** Lo que el ejecutor puede hacer lo fija el sistema operativo y no Sysora: las capacidades de su unit, una regla de polkit limitada a units con nombre o una entrada de `sudoers` para un vector de argumentos exacto. La política decide si el ejecutor puede usar lo que se le dio, y cuándo, y el sistema operativo decide qué puede dar. Ambos tienen que permitir una acción, y Sysora nunca pide root general.
7. **La aprobación es la opción por defecto.** Una entrada que permite una acción sin aprobación solo es válida en L4, solo para una acción reversible del catálogo y solo dentro de una ventana de cambio. Todo lo demás, en L3, necesita una aprobación vinculada, como en el ADR 0014.
8. **El operador puede probar una política antes de que se aplique.** `sysora policy check FILE` la valida y dice en palabras sencillas qué permite. `sysora policy simulate FILE --trace TRACE` reproduce solicitudes grabadas y dice qué se habría permitido, denegado o enviado a aprobación ([ADR 0016](0016-traces-as-the-input-of-the-analysis.md)). Ninguno de los dos comandos actúa.
9. **Cada decisión se audita**, con el hash del archivo de política que la tomó.

## Alternativas consideradas {#alternatives-considered}

- **Una tabla `[remediation]` en `sysora.toml`, como esboza la [configuración Illustrative](../security.md#illustrative-default-configuration).** No elegida. Pone la autoridad en el archivo con más audiencia y más escritores, y en un archivo que carga el agente observador.
- **Variables de entorno o flags de línea de comandos.** No elegidas. Cualquier usuario puede ver una línea de comandos en el listado de procesos, todo proceso hijo hereda el entorno, y un manifiesto de orquestador suele definir ambos para muchos hosts a la vez.
- **Una política solo en el Hub.** No elegida como único lugar. Un Hub comprometido o inaccesible pasaría entonces a decidir por todos los hosts, y un host sin Hub no se podría limitar en absoluto. Dónde se aplica el motor de políticas sigue abierto en el ADR 0014. Este ADR dice solo cómo se escribe y se protege una política del lado del host.
- **Un lenguaje de políticas de propósito general desde el principio, como Cedar o Rego.** Aplazado. Este ADR fija la ubicación, la protección y la forma de las entradas. Un lenguaje puede reemplazar más adelante el cuerpo del archivo sin cambiar las reglas anteriores.
- **Reglas de `sudo` escritas por Sysora.** Rechazadas. Una herramienta que edita las reglas de `sudo` tiene la autoridad que esas reglas existen para limitar.

## Consecuencias {#consequences}

- **Positivo:** el archivo que concede autoridad es pequeño, lo leen pocos programas, solo root puede escribirlo y se rechaza cuando sus permisos son incorrectos. El operador ve toda la autoridad de un host en un solo lugar y la quita borrando el archivo.
- **Negativo:** un archivo más que desplegar, con un segundo propietario. Un contenedor o un pod de Kubernetes necesita tenerlo montado en solo lectura, desde una fuente que pertenezca a root, algo que un ConfigMap no ofrece por sí solo. Un operador que quiere un único interruptor para todo no lo tendrá.
- **Riesgos:** una entrada equivocada es una vulnerabilidad, y por eso una política se puede simular antes. Las fechas de vencimiento suman trabajo operativo y pueden dejar a un host sin una concesión en un mal momento, y el fallo siempre resulta en denegar.
- **Seguimiento:** el ADR del lenguaje de políticas y el del lugar donde se ejecuta el motor de políticas, ambos mencionados en el ADR 0014. Las reglas de permisos para un contenedor, donde el propietario de un archivo no siempre es root. El formato del catálogo del ejecutor. Nada de esto está implementado: no hay motor de políticas, ni ejecutor, ni comando `sysora policy`.
