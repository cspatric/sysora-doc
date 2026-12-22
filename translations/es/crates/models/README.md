# sysora-models {#sysora-models}

Los modelos pequeños que se distribuyen con Sysora, las comprobaciones de integridad que los protegen y la inferencia en CPU que los ejecuta.

- `Model` es el trait que implementa todo modelo: una longitud de entrada fija, una longitud de salida fija, un consumo de memoria y `predict`.
- `DenseNetwork` es un perceptrón multicapa en Rust puro, con activaciones `relu`, `tanh`, `sigmoid` e identidad. No tiene dependencias de runtime y procesa en microsegundos los modelos de 10k a 100k parámetros de los niveles Nano y Predictor.
- `ModelPack` abre un directorio con un `manifest.toml` y archivos de pesos `.safetensors`, verifica cada digest SHA-256 y carga, dentro de un `MemoryBudget`, los modelos aprobados. Un modelo ausente, manipulado, no admitido o por encima del presupuesto se rechaza con un motivo y nunca se carga, así que el agente sigue funcionando con los detectores estadísticos.

```rust
use sysora_models::{Activation, DenseLayer, DenseNetwork, Model};

let hidden = DenseLayer::new(
    2,
    vec![1.0, 0.0, 0.0, 1.0, 1.0, 1.0],
    vec![0.0, 0.0, -1.0],
    Activation::Relu,
)
.unwrap();
let output = DenseLayer::new(3, vec![0.5, 0.5, 1.0], vec![0.25], Activation::Identity).unwrap();
let network = DenseNetwork::new(vec![hidden, output]).unwrap();

let score = network.predict(&[2.0, 4.0]).unwrap();
assert!((score[0] - 8.25).abs() < 1e-6);
```

## Formato del paquete {#pack-format}

```toml
schema = 1
name = "sysora-nano"
version = "0.1.0"

[[model]]
id = "nano-memory"
tier = "nano"
domain = "memory"
file = "nano-memory.safetensors"
sha256 = "<64 hex characters>"
architecture = "mlp"
activations = ["relu", "relu", "sigmoid"]
license = "Apache-2.0"
thresholds = { warning = 0.7, critical = 0.9 }

[model.input]
window = 12
interval_ms = 10000

[[model.input.features]]
series = "mem.used_percent"
mean = 55.0
std = 20.0

[[model.input.features]]
series = "pressure.some_avg10"
labels = { resource = "memory" }
mean = 1.0
std = 3.0
```

- El archivo de pesos es un archivo `safetensors` con tensores `f32` `layers.{i}.weight` de dimensiones `[outputs, inputs]` y `layers.{i}.bias` de dimensiones `[outputs]`, un par por cada entrada de `activations`. Esta es la estructura de `torch.nn.Linear`, así que una red entrenada se exporta directamente.
- La entrada de la red son las características en el orden indicado: cada una aporta sus `window` valores más recientes, del más antiguo al más nuevo, normalizados como `(value - mean) / std` y limitados a más o menos 10. La longitud de la entrada debe ser igual a `window * features`.
- La salida de la red es una única puntuación de riesgo en `[0, 1]`. `thresholds` la convierte en hallazgos de aviso y críticos.
- `interval_ms` es opcional: el tiempo entre dos lecturas en milisegundos, que es el intervalo con el que se entrenó el modelo. `ModelPack::load_at` recibe el intervalo con el que muestrea el agente y rechaza un modelo cuyo `interval_ms` sea distinto, con el motivo `it was trained on readings N ms apart but the agent samples every M ms`. `ModelPack::load` carga sin esa comparación, para quien la llama y no tiene un intervalo que dar. Un modelo sin la clave se carga con cualquier intervalo, y un valor de cero es una especificación de entrada no válida.
- `file` debe ser un nombre de archivo simple. Se rechaza un manifiesto que indique una ruta, un directorio padre o una ruta absoluta.
- Las claves desconocidas se ignoran para que los paquetes más nuevos sigan abriéndose en agentes más antiguos. Las arquitecturas desconocidas se rechazan por modelo, no por paquete.

## Presupuesto {#budget}

`MemoryBudget` limita la memoria que pueden usar los modelos cargados. Los modelos se cargan en el orden del manifiesto, así que lista primero los más importantes. Un archivo mayor que el presupuesto restante más un margen de 64 KiB para su encabezado se rechaza antes de leerlo. Cualquier otro archivo se lee, y su modelo solo se rechaza por superar el presupuesto si la red cargada necesita más que el presupuesto restante: el presupuesto cuenta la red, no el archivo.
