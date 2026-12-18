# 0009. Configuración en TOML con claves estrictas y valores por defecto por clave {#0009-toml-configuration-with-strict-keys-and-per-key-defaults}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

La especificación original (`Sysora.md`) esboza la configuración del agente en YAML y dice que el esbozo es ilustrativo. El agente observador necesita un formato de verdad. Lo que tiene que cumplir:

- Un error de tipeo no debe cambiar el comportamiento en silencio. En un agente de monitoreo, una clave mal escrita puede significar una regla que nunca se dispara, y nadie lo nota hasta el incidente.
- Un archivo vacío o ausente debe funcionar. Un contenedor tiene que poder iniciar sin configuración, y cada clave necesita un valor por defecto seguro.
- El archivo lo escriben personas y plantillas (un ConfigMap, una herramienta de gestión de configuración), así que tiene que ser legible, tipado y difícil de escribir mal por culpa de la indentación.
- Las reglas son listas de registros con muchos campos, como una métrica, dos límites y una duración. El formato debe expresarlas sin ruido.
- El agente, `sysora config check` y `sysora config show` deben coincidir en un único esquema, y ese esquema debe definirse una sola vez.
- Leer el archivo no debe ejecutar nada.

## Decisión {#decision}

La configuración es un documento **TOML**, deserializado en tipos de Rust por `serde`.

- **Selección del archivo.** `--config <PATH>` o `SYSORA_CONFIG` indica el archivo. Sin ninguno de los dos, se usa `/etc/sysora/sysora.toml` cuando existe y, en caso contrario, los valores por defecto integrados. Una ruta explícita que no se puede leer ni interpretar es un error. Modificado el 2026-12-14: la búsqueda incorporó un archivo de usuario, consulta [Cambio posterior](#later-change).
- **Valores por defecto por clave.** Cada clave tiene un valor por defecto, y un documento vacío equivale a la configuración por defecto. Un archivo enumera solo lo que cambia.
- **Claves estrictas.** Una clave desconocida es un error en todos los niveles: tablas, entradas de sink y entradas de regla. El error nombra la clave y su posición. El manifiesto de modelos es la única excepción, porque lo escribe otra herramienta y tiene que seguir siendo legible por agentes más antiguos (consulta [observers.md](../observers.md#the-model-pack)).
- **Valores simples.** Las duraciones son cadenas de texto como `"10s"` o `"2m"`. Las enumeraciones son cadenas en minúsculas. Las listas son arrays de TOML y arrays de tablas.
- **Las listas reemplazan, las reglas se suman.** Una lista que se define, como `collectors.enabled` o `include_fstypes`, reemplaza la lista integrada. Las reglas personalizadas se añaden a las reglas por defecto, `defaults = false` descarta el conjunto por defecto de un detector y `disable` elimina reglas por defecto según su id.
- **Validación antes de iniciar.** El agente valida todo el documento antes de iniciar. Rechaza un intervalo menor de 1 segundo, un `stale_after` menor de tres intervalos, un almacén sin series, una ruta de sink vacía, un tamaño de rotación igual a cero, una ruta de estado vacía, un presupuesto de modelos igual a cero con los modelos habilitados, un nivel de log desconocido y cualquier regla de observador no válida. `sysora config check` ejecuta la misma validación y termina con 1 si hay un problema.
- **Sin plantillas.** El archivo no tiene includes, ni interpolación de variables de entorno, ni condicionales. Genera el archivo fuera del agente cuando un despliegue necesite variaciones.
- **Reiniciar para aplicar.** Cambiar el archivo requiere un reinicio. La recarga con SIGHUP es Conceptual.

[configuration.md](../configuration.md) es la referencia de todas las claves.

## Alternativas consideradas {#alternatives-considered}

- **YAML**, como en el esbozo. Es familiar por Kubernetes. En su contra: el tipado implícito convierte `no`, `on` y algunos números de versión en otros tipos, los errores de indentación son fáciles de cometer en un ConfigMap y a menudo se interpretan igualmente, y el formato trae funciones (anclas, claves de combinación, tags) que un parser crítico para la seguridad no necesita. TOML no tiene ninguno de estos problemas, y sus arrays de tablas encajan bien en las listas de reglas.
- **JSON**. Estricto y universal. No tiene comentarios, ni comas finales, ni un tipo para las duraciones, y es cansado de editar a mano. JSON se queda para lo que leen las máquinas: los registros en stdout y el archivo de estado.
- **Solo flags y variables de entorno.** Sirve para unos pocos escalares (la ruta de la configuración ya tiene una variable de entorno), pero una lista de reglas no cabe.
- **Un lenguaje de scripting para la configuración** (Lua, Starlark). Potente, pero leer el archivo ejecutaría código, y el esquema no se podría comprobar antes de iniciar.
- **Ignorar en silencio las claves desconocidas**, que es el comportamiento por defecto de serde. Tolera un archivo escrito para una versión más nueva, y también oculta todos los errores de tipeo. Elegimos la protección contra los errores de tipeo.

## Consecuencias {#consequences}

- **Positivo:**
  - Una tabla o una clave mal escrita detiene el agente al iniciar con un error, en lugar de dejar una regla sin configurar.
  - El esquema son los tipos de Rust. Hay una única definición de cada clave y de cada valor por defecto, `sysora config show` imprime la configuración efectiva como TOML, y una prueba comprueba que la configuración por defecto sobrevive a una ida y vuelta.
  - TOML no tiene tipado implícito, y la indentación no significa nada.
- **Negativo:**
  - TOML es menos común que YAML en Kubernetes. Un ConfigMap lo lleva como una cadena de texto, por ejemplo `sysora.toml: |` seguido del documento.
  - Las claves estrictas hacen que un archivo escrito para una versión más nueva falle en un binario más antiguo. Actualiza el binario antes que el archivo y mantén ambos en sincronía.
  - No hay una clave de versión del esquema en la v0.1. Un cambio que elimina o renombra una clave es un cambio incompatible, y tiene que indicarlo en el changelog.
  - Sin includes ni interpolación, una lista larga de reglas vive en un solo archivo.
- **Seguimiento:**
  - **El YAML de los documentos más antiguos queda sustituido.** El esbozo de `Sysora.md` se conserva como registro de la propuesta original. En los documentos que abarca este cambio, los dos ejemplos en YAML se reemplazaron: `docs/security.md` ("Configuración por defecto Illustrative") y `docs/distribution.md` (los ajustes del Reasoner). Ambos usan ahora TOML y están marcados como Conceptual, porque las claves que muestran pertenecen al Hub, al Reasoner, a los controles de privacidad y al ejecutor de remediación, y ninguno de ellos existe todavía.
  - **Nombres de claves que difieren del esbozo y de los ADRs anteriores.** `sample_interval` es `agent.interval`. `telemetry_budget_mb` no tiene clave, porque la memoria acotada proviene de `store.capacity_per_series` y `store.max_series`. El presupuesto de modelos es `models.memory_budget_mb`, mientras que el [ADR 0004](0004-host-model-memory-budget.md) lo llama `models.host_budget_mb`. Ese ADR está aceptado y no se edita. El nombre implementado es el de [configuration.md](../configuration.md#models).
  - Decidir si se añade una clave `schema` cuando las claves se estabilicen.
  - Considerar generar un JSON Schema a partir de los tipos de Rust, para la validación en el editor (Conceptual).
  - La recarga con SIGHUP (Conceptual) necesita su propia decisión sobre qué claves pueden cambiar mientras el agente se ejecuta.

## Cambio posterior {#later-change}

**2026-12-14.** La selección del archivo de más arriba incorporó un archivo de usuario, que el [ADR 0019](0019-interactive-setup-in-the-cli.md) propone y que la línea de comandos implementa. Sin `--config` ni `SYSORA_CONFIG`, se usa el primer archivo que exista entre estos: `$XDG_CONFIG_HOME/sysora/sysora.toml` o `~/.config/sysora/sysora.toml`, que root nunca lee, y luego `/etc/sysora/sysora.toml`. Si no existe ninguno, se aplican los valores por defecto integrados. Un archivo que existe y no se puede leer ni interpretar es un error, y la búsqueda no continúa con el siguiente archivo. El resto de esta decisión sigue en pie, y el texto anterior se conserva tal como se escribió, salvo por la referencia a esta nota.
