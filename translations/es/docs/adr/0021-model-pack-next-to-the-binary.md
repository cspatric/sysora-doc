# 0021. El paquete de modelos se entrega como archivos junto al binario {#0021-the-model-pack-ships-as-files-next-to-the-binary}

- **Estado:** Propuesto
- **Fecha:** 2026-12-16
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El [ADR 0006](0006-ship-small-models-with-the-install.md) decidió que los modelos pequeños vienen con la instalación, y dejó abierto si los pesos se embeben en el binario o se entregan como archivos junto a él. El agente lee un paquete de modelos desde `models.dir`, `/usr/share/sysora/models` por defecto. Una instalación con npm no escribe nada fuera de `node_modules`: ningún paquete ejecuta un script de instalación, así que nada copia un paquete de modelos a `/usr/share`. Un paquete de modelos dentro de un paquete queda, por lo tanto, invisible para el agente, a menos que cada usuario escriba `models.dir` en un archivo de configuración. Los tarballs de release y la imagen de contenedor tienen la misma carencia.

Hechos que influyen en la elección:

- El loader ya verifica un paquete de modelos a partir de archivos: el manifiesto, el SHA-256 de cada archivo de pesos, el intervalo y el presupuesto de memoria. `sysora models list`, `verify` e `install` funcionan sobre un directorio.
- npm instala solo el paquete de plataforma que corresponde al host, así que los pesos dentro de cada paquete de plataforma se descargan una vez por instalación y se almacenan una vez por plataforma en el registry.
- Un binario iniciado por el launcher, por un servicio o a mano conoce su propia ruta mediante `/proc/self/exe`, que resuelve los enlaces.

## Decisión {#decision}

Vamos a entregar el paquete de modelos como archivos en `share/sysora/models`, bajo el prefijo del binario, es decir, junto al directorio `bin` que lo contiene. Cuando la configuración deja `models.dir` en su valor por defecto y ese valor no existe, la línea de comandos usa `<prefix of the executable>/share/sysora/models` si contiene un `manifest.toml`. Un `models.dir` configurado nunca se reemplaza, y un valor por defecto existente siempre gana.

## Alternativas consideradas {#alternatives-considered}

- **Embeber los pesos en el binario** — un solo archivo y nada que buscar, pero cada cambio de modelo necesita un binario nuevo, el Lab no puede cambiar un paquete de modelos sin recompilar, `models list` y `verify` necesitarían una segunda ruta de código, y el binario de cada plataforma crecería con el tamaño del paquete de modelos.
- **Un paquete `@sysora/models` aparte** — una sola copia en el registry, pero el launcher tendría que encontrarlo y pasarle su ruta al binario, y podrían encontrarse un paquete de modelos y un binario de versiones distintas. El paquete de modelos es lo bastante pequeño como para que una copia por paquete de plataforma cueste poco.
- **Una variable de entorno definida por el launcher** — funciona solo a través del launcher, y un servicio que ejecuta el binario nativo, que es lo que recomienda [el README de npm](../../packages/npm/README.md#behavior-of-the-launcher), no la vería.

## Consecuencias {#consequences}

- **Positivo:** una instalación con npm y una instalación por prefijo en `/usr/local`, con el binario en `bin` y el paquete de modelos en `share`, cargan su paquete de modelos sin ninguna configuración. Un tarball de release contiene el binario en su nivel superior, así que su paquete de modelos se instala con `sysora models install share/sysora/models`. La comprobación del digest y el presupuesto se aplican como con cualquier otro paquete de modelos. La regla está en la línea de comandos, así que `init`, `run`, `replay`, `doctor`, `diagnose`, `models list` y `config show` ven todos el mismo directorio.
- **Negativo:** de dónde viene el paquete de modelos depende de dónde está el binario, algo que quien lee solo la configuración no puede ver. `config show` y `doctor` imprimen el directorio en uso. Un paquete de modelos en `/usr/share/sysora/models` oculta el paquete incluido, que es lo previsto, pero puede sorprender.
- **Excepción al ADR 0005:** el paquete de modelos que se entrega está versionado en `models/sysora-trained`, 69 KiB en total, donde el [ADR 0005](0005-single-monorepo-under-apache-2-0.md) pone los pesos de los modelos en un registry o en el almacenamiento de releases. El workflow de release y el build de la imagen lo copian del commit etiquetado y comprueban sus digests con el binario que construyeron, así que un release no tiene una segunda fuente que mantener en sincronía. Aceptar este ADR acepta esa excepción para un paquete de modelos de este tamaño. Los paquetes de modelos más grandes y los datasets se quedan fuera de git.
- **Seguimiento:** el build de npm copia un paquete de modelos en cada paquete de plataforma, el tarball de release y la imagen de contenedor llevan el mismo directorio, y una firma en el manifiesto sigue abierta, como en el ADR 0006.
