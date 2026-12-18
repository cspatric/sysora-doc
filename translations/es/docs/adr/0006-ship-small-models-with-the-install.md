# 0006. Entregar los modelos pequeños con la instalación; conectar solo el Reasoner {#0006-ship-the-small-models-with-the-install-connect-only-the-reasoner}

- **Estado:** Aceptado
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

Sysora usa cinco niveles de modelos ([models.md](../models.md#model-tiers-what-runs-where)). Los niveles 0 a 3 son pequeños: código sin pesos, los microagentes Nano, el Predictor y los modelos Embed y Verifier del Hub. Juntos suman unos pocos MB en un host y decenas de MB en el Hub (estimaciones). El nivel 4, el Reasoner, es un LLM de 1,5B–4B, de unos 1–3 GB en Q4. Es central y opcional.

La propuesta anterior incluía, como máximo, los modelos Nano, descargaba el Predictor y los modelos del Hub con `sysora models pull` y nunca incluía pesos de terceros.

El propietario del proyecto quiere que el usuario instale la biblioteca **ya con los modelos más pequeños** y solo tenga que ocuparse del **modelo más grande**: su conexión y los ajustes que lo rodean.

Restricciones que siguen vigentes: `npm install` no debe descargar modelos pesados ni instalar un servicio privilegiado; todo lo que se descarga usa una revisión fijada y verificación de hash; los modelos del host comparten un presupuesto de 100 MB ([ADR 0004](0004-host-model-memory-budget.md)); ningún dato sale de la red por defecto.

## Decisión {#decision}

Vamos a entregar todos los modelos, salvo el Reasoner, **dentro del release**, y a hacer del Reasoner el **único modelo que el usuario tiene que configurar**.

1. **Los niveles 0 a 3 vienen con la instalación.** Los pesos son archivos de los paquetes publicados. Ningún script de instalación los descarga, no se obtiene nada en el primer arranque y el agente funciona sin conexión desde la primera ejecución.
2. **El nivel 4 nunca se incluye.** Es opcional, grande y depende del hardware en el que se ejecuta.
3. **Los pesos incluidos se describen en un manifiesto**: id del modelo, versión, SHA-256 de cada archivo, licencia y origen, y la versión del esquema de features que el modelo espera. El agente comprueba los hashes y la versión del esquema al cargar un modelo. Un modelo que no supera la comprobación, o que no cabe en el presupuesto del host, no se carga. El agente recurre a las estadísticas del nivel 0 y lo informa.
4. **El pipeline de release obtiene los pesos, no el usuario.** Toma los pesos propios de Sysora del registro de modelos y los pesos de terceros del publicador original, en la revisión fijada, los verifica y los empaqueta.
5. **Un modelo de terceros solo se puede incluir cuando se cumplen todas estas condiciones.** Su licencia permite la redistribución y las obligaciones del §4 de Apache-2.0 se cumplen en el paquete (texto de la licencia, avisos, cambios señalados; consulta [third-party-models.md](../third-party-models.md#usage-patterns)). La revisión de la licencia está al día para la revisión fijada. El modelo ha superado en los benchmarks a un baseline de Sysora o estadístico, de modo que no se entrega nada que no se use. En caso contrario, se descarga bajo demanda.
6. **El Reasoner se configura en el Hub.** Los agentes nunca lo contactan. El usuario elige una de cuatro opciones: dejarlo sin configurar (la opción por defecto); descargar un modelo local con `sysora models pull reasoner-4b` y dejar que el Hub lo sirva; apuntar el Hub a un endpoint compatible con OpenAI que ejecuta el propio usuario; o apuntarlo a una API externa. Un endpoint fuera de la red del propio usuario es un opt-in explícito, y la evidencia que se le envía se enmascara antes.
7. **`sysora models pull` sigue vigente para los modelos que no están en el release**: el Reasoner y cualquier variante opcional más grande o de terceros.

## Alternativas consideradas {#alternatives-considered}

- **Descargar los modelos pequeños en la primera ejecución** — deja el paquete más pequeño, pero requiere acceso a la red en el primer arranque, añade un modo de fallo y rompe las instalaciones sin conexión y air-gapped, que la especificación pide admitir.
- **Un paquete de modelos aparte, que el usuario instala** — un paso más, justamente lo que esta decisión elimina. Dividir los pesos en paquetes que se instalan automáticamente como dependencias sigue siendo posible (consulta el seguimiento).
- **Incluir también el Reasoner** — 1–3 GB por instalación para un componente que la mayoría de los hosts nunca ejecuta, y contrario a la regla de que `npm install` no descarga modelos pesados.

## Consecuencias {#consequences}

- **Positivo:** el primer arranque funciona sin conexión y no requiere configurar modelos. El único paso opcional es conectar el Reasoner. El binario y los pesos se publican y se prueban como una unidad, así que no pueden desincronizarse.
- **Negativo:** los paquetes crecen (unos pocos MB en un host con los tamaños iniciales, decenas de MB para los modelos del Hub; ambos son estimaciones). Corregir un modelo exige un nuevo release. Incluir pesos de terceros crea obligaciones de redistribución. El pipeline tiene que generar los pesos de forma reproducible a partir de entradas fijadas.
- **Seguimiento:**
  - Todavía **no hay pesos entrenados**. Hasta que existan los primeros modelos (v0.2), una instalación contiene solo el nivel 0. Este ADR fija cómo se entregan los modelos, no que existan.
  - Decidir si los pesos se **embeben en el binario o se entregan como archivos** junto a él. Los archivos facilitan `sysora models list` y la verificación, y permiten que el Lab cambie los pesos sin recompilar. Embeberlos da un único ejecutable.
  - Separar los pesos en un **paquete del host** y un **paquete del Hub**, para que un host monitoreado no cargue los modelos del Hub. Fijar un presupuesto de tamaño de descarga para el paquete del host.
  - Definir el formato del manifiesto y decidir si se añade una firma al hash (la especificación dice "hash/firma").
  - Definir los ajustes del Reasoner y su comprobación de salud, y cómo los informa `sysora doctor`.
