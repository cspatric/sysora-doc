# 0015. Proveedores de modelos, clases de datos y control de egress {#0015-model-providers-data-classes-and-egress-control}

- **Estado:** Propuesto
- **Fecha:** 2026-12-11
- **Responsables:** Propietario del proyecto

## Contexto {#context}

El Reasoner, el Coder y el Verifier necesitan modelos de lenguaje, y el operador debería poder elegirlos con libertad: un servidor local, una API en la nube, un despliegue privado en su propia cuenta en la nube. Agentes distintos pueden usar proveedores distintos. El [ADR 0006](0006-ship-small-models-with-the-install.md) ya dice que los modelos pequeños del host se entregan con la instalación y que solo el modelo grande lo conecta el usuario.

Lo que el operador envía a un proveedor importa tanto como cuál es ese proveedor. La evidencia del host y el código fuente contienen nombres, direcciones, rutas, líneas de log y, a veces, secretos. Un fallback que los envía en silencio a un proveedor más externo, o una solicitud que lleva un secreto sacado de una línea de log, es una filtración de datos que ninguna calidad de modelo puede justificar.

## Decisión {#decision}

Vamos a construir los proveedores como adaptadores detrás de una única abstracción neutral y a aplicar el egress de datos en código, en la frontera del proveedor.

1. **Un único trait neutral.** `sysora-provider` define solicitudes, mensajes con partes (texto, llamada a herramienta, resultado de herramienta, parte opaca del proveedor), eventos de streaming, uso y una taxonomía cerrada de errores. No contiene código de fabricantes. Los primeros adaptadores son un adaptador compatible con OpenAI, que también llega al servidor de llama.cpp, a vLLM y a muchos servicios alojados, un adaptador de Ollama, un adaptador de Anthropic y un adaptador de AWS Bedrock. Un adaptador GGUF en proceso es opcional. Cada adaptador es un crate, y una raíz de composición lo conecta detrás de una feature.
2. **Las capacidades se declaran, nunca se suponen.** Cada modelo tiene una ventana de contexto, un límite de salida, un modo de llamada a herramientas, soporte de salida estructurada, un modo de conteo de tokens, límites de tasa y un precio, todos declarados. Los valores provienen de los metadatos del proveedor, de una tabla que se entrega con un release, de un pequeño probe y de una sustitución definida por el operador. Una capacidad desconocida se trata como ausente.
3. **Los proveedores tienen una clase de datos fijada por el operador.** `local` significa que el contenido se queda en la máquina o en la red del operador, `private` significa un despliegue que el operador controla en una cuenta en la nube, y `external` significa un servicio de terceros. La clase es configuración y nunca se descubre.
4. **El contenido tiene una etiqueta de sensibilidad.** El contenido que entra en una solicitud lleva una de cuatro etiquetas, fijada por quien lo produjo. El resultado de una herramienta lleva la etiqueta de su fuente.

   | Etiqueta | Ejemplos |
   |---|---|
   | `aggregate` | Números, nombres de series, estados, tipos de entidades |
   | `identifying` | Nombres de hosts, direcciones, rutas, líneas de comandos, nombres de imágenes, nombres de usuarios |
   | `restricted` | Líneas de log, contenido de archivos, código fuente, patches |
   | `secret` | Todo lo que coincide con un patrón de secreto y todo lo que una herramienta marca como secreto |

5. **El gate de egress.** Entre el harness y cada adaptador, un gate comprueba cada parte de una solicitud contra la etiqueta más alta que la configuración del agente permite para ese proveedor. Un proveedor `local` o `private` puede recibir hasta `restricted`, tras el enmascaramiento. Un proveedor `external` recibe `aggregate` por defecto, e `identifying` solo después de una seudonimización con un mapa reversible que se queda del lado del operador. Permitir contenido `restricted` a un proveedor externo es un opt-in por agente, con un motivo registrado. El contenido `secret` nunca se envía a ninguna parte y se reemplaza por un placeholder. El gate trabaja sobre partes tipadas. No interpreta prompts. Todo lo que descarta, reemplaza o permite se escribe en el registro de auditoría.
6. **Los fallbacks son explícitos y no pueden debilitar la clase.** Un agente enumera sus fallbacks con las condiciones que los permiten. Un fallback a un proveedor con una clase más externa se rechaza, salvo que su entrada diga que está permitido.
7. **Las credenciales son referencias.** `env:`, `file:`, `keyring:` y la cadena de credenciales de AWS. No existe ninguna referencia que ejecute un comando. Los secretos están tipados de modo que no se puedan imprimir, serializar ni registrar en logs, y existen solo en `sysora-secret` y en el adaptador que los necesita.
8. **Ningún proveedor por defecto.** Sin ninguno configurado, la ruta determinista sigue funcionando: detección, correlación, notificación y recomendaciones a partir de estadísticas y de modelos compactos.
9. **El uso para entrenamiento se etiqueta.** Cada trayectoria registra el modelo que la produjo y los términos del proveedor. El pipeline de entrenamiento excluye las trayectorias cuyos términos prohíben el entrenamiento o la destilación.

## Alternativas consideradas {#alternatives-considered}

- **Adoptar el SDK de un único fabricante como abstracción.** Rechazado. Ata el harness al modelo de mensajes de un fabricante y relega a los demás a segunda clase.
- **Exigir un gateway compatible con OpenAI delante de todo.** Rechazado como requisito. Un gateway es una buena elección para un operador y funciona a través del adaptador compatible con OpenAI, pero los adaptadores nativos conservan funciones como la firma de Bedrock y el formato de mensajes de Anthropic sin una capa de traducción.
- **Confiar en que el prompt diga qué no se puede divulgar.** Rechazado. El gate es código que actúa antes de que exista la solicitud.
- **Detectar secretos con un modelo.** Rechazado como control. El escaneo por patrones y por entropía, junto con las etiquetas fijadas por los productores, es determinista y se puede probar, y el riesgo residual se describe en el [modelo de amenazas](../threat-model.md#credentials-and-data-egress).

## Consecuencias {#consequences}

- **Positivo:** un operador puede combinar un Reasoner local con un Coder externo y un Verifier privado, y los datos que ve cada uno de ellos están acotados por una configuración que el operador puede leer. Un nuevo fabricante es un nuevo crate y nada más.
- **Negativo:** las etiquetas y el gate son infraestructura de apoyo que toda herramienta debe respetar, y el enmascaramiento reduce lo que un modelo puede aprovechar. El Reasoner puede ser menos eficaz en un proveedor externo que solo reciba contenido `aggregate`, y los experimentos miden ese costo.
- **Riesgos:** una herramienta que etiqueta mal su salida anula el gate para esa salida. Cada herramienta declara una etiqueta por defecto y las pruebas la comprueban. El gate no puede proteger lo que un proveedor infiere a partir de lo que recibe legítimamente.
- **Seguimiento:** un ADR sobre adaptadores finos frente a un crate multiproveedor, un ADR sobre el motor GGUF en proceso y el escáner de secretos y de datos personales como parte de la suite de pruebas de seguridad. La superficie de configuración se describe en el [runtime del agente](../agent-runtime.md#configuration).
