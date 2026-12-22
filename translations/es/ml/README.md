# sysora-ml {#sysora-ml}

Herramientas de Python para los modelos que se distribuyen con Sysora. Construyen, serializan y verifican los **paquetes de modelos** que el agente de Rust carga al arrancar, entrenan un modelo pequeño con ejecuciones grabadas y son el único lugar del repositorio donde el código de los modelos se escribe en Python.

Las herramientas de paquetes y la evaluación no tienen dependencias de runtime. Son responsables del *contrato* entre el lado de Python y el runtime de Rust: el esquema del manifiesto, la estructura de los tensores, la normalización de la entrada y los digests. El entrenamiento agrega numpy como el extra `train`, y la destilación agrega torch y `chronos-forecasting` como el extra `teacher`. Los datasets, los exportadores de frameworks de aprendizaje profundo y el entrenamiento de los modelos de lenguaje llegan con los hitos posteriores.

## Qué es un paquete {#what-a-pack-is}

Un paquete es un directorio con un `manifest.toml` y un archivo `.safetensors` por modelo:

```text
models/
├── manifest.toml
├── nano-memory.safetensors
└── nano-storage.safetensors
```

El manifiesto declara el nivel, el dominio, la ventana de entrada, la normalización por característica, las activaciones, los umbrales, la licencia y el digest SHA-256 de cada modelo. El agente verifica el digest antes de leer un solo peso, y rechaza cualquier modelo que no quepa en el presupuesto de memoria configurado. El [formato del paquete](../crates/models/README.md#pack-format) lo especifica el crate [sysora-models](../crates/models/README.md), que implementa el cargador del lado de Rust, y [docs/models.md](../docs/models.md) explica dónde encajan los modelos en el producto.

| Módulo | Responsabilidad |
| --- | --- |
| `sysora_ml.safetensors_io` | Lee y escribe archivos safetensors `F32`, de forma determinista |
| `sysora_ml.network` | El perceptrón multicapa de referencia: capas, activaciones, `predict` |
| `sysora_ml.manifest` | Dataclasses del manifiesto, validación y generación del TOML |
| `sysora_ml.pack` | `PackBuilder` para escribir un paquete y `verify` para comprobar uno |
| `sysora_ml.fixture` | El paquete determinista que usa la prueba de contrato entre lenguajes |
| `sysora_ml.evaluation` | Lee traces, alertas y líneas de tiempo de fallos, puntúa las alertas por evento con intervalos de bootstrap, ejecuta el baseline B1 y compara dos detectores sobre las mismas ejecuciones ([evaluar un detector](../docs/evaluation.md)) |
| `sysora_ml.teacher` | Puntúa cada ronda de las ejecuciones grabadas con un modelo de previsión, `amazon/chronos-bolt-tiny`, y escribe el archivo teacher que el entrenamiento mezcla en sus etiquetas ([destilación](../docs/training.md#distillation-from-a-forecasting-model)) |
| `sysora_ml.training` | Reproduce los traces y los convierte en las ventanas que ve el agente, etiqueta esas ventanas, divide las ejecuciones, entrena un perceptrón con numpy, lo puntúa frente a dos baselines y escribe un paquete y un informe ([entrenar un modelo](../docs/training.md)) |
| `sysora_ml.cli` | El comando `sysora-ml` |

## Construir un paquete {#building-a-pack}

```python
import tempfile
from pathlib import Path

from sysora_ml import InputSpec, Layer, Network, PackBuilder, Thresholds, verify
from sysora_ml.pack import feature

network = Network(
    (
        Layer(weight=((0.5, -0.25), (0.1, 0.2)), bias=(0.0, 0.1), activation="relu"),
        Layer(weight=((1.0, -1.0),), bias=(0.0,), activation="sigmoid"),
    )
)

pack = PackBuilder(name="example", version="0.1.0")
pack.add(
    id="nano-memory",
    tier="nano",
    domain="memory",
    network=network,
    input=InputSpec(window=2, features=(feature("mem.used_percent", mean=50.0, std=20.0),)),
    thresholds=Thresholds(warning=0.7, critical=0.9),
    license="Apache-2.0",
)

with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    pack.write(root)
    assert verify(root) == []
```

`PackBuilder.add` comprueba que la red recibe exactamente `window × features` entradas y produce una única puntuación, así que un modelo incompatible falla cuando se construye y no cuando un agente intenta cargarlo.

## Línea de comandos {#command-line}

```console
$ python -m sysora_ml fixture --out /tmp/pack
$ python -m sysora_ml verify /tmp/pack
every model verified
```

`verify` sale con el código de salida 1 y nombra cada modelo cuyo archivo falta, no se puede leer o no coincide con su digest. El equivalente en Rust es `sysora models verify`.

| Comando | Qué hace |
| --- | --- |
| `fixture` | Escribe el paquete que se usa para probar el cargador de Rust |
| `verify` | Verifica los digests de un paquete |
| `evaluate` | Puntúa las alertas de un detector frente a una línea de tiempo de fallos ([evaluar un detector](../docs/evaluation.md)) |
| `compare` | Compara las alertas de un detector con un baseline, o con otras alertas, sobre las mismas ejecuciones |
| `teach` | Puntúa cada ronda de las ejecuciones grabadas con un modelo de previsión, para la destilación. Necesita el extra `teacher` |
| `train` | Entrena un modelo pequeño con ejecuciones grabadas y lo escribe como un paquete de modelos. Necesita el extra `train` |

## Entrenar un modelo {#training-a-model}

```console
$ cd ml
$ uv sync --extra train
$ uv run sysora-ml train --runs runs --out model --id nano-memory --domain memory \
    --license Apache-2.0 --feature mem.used_percent --window 30 \
    --label future-level --target mem.used_percent --level 90 --horizon 60s
```

El comando lee las ejecuciones de `runs/`, entrena con algunas de ellas y escribe `model/pack`, un paquete que `sysora models install` acepta, y `model/report.json`, con las cifras de las ejecuciones que se dejaron fuera y los avisos sobre lo que no pueden mostrar. Sin numpy, imprime cómo instalarlo y sale con 2, y los demás comandos siguen funcionando. [Entrenar un modelo](../docs/training.md) describe las etiquetas, la partición, los umbrales y los límites del informe.

## La prueba de contrato {#the-contract-test}

Dos suites de pruebas mantienen a los dos lenguajes honestos frente a los mismos bytes:

- `tests/fixtures/pack` es un paquete versionado, producido por `sysora_ml.fixture`, junto con `expected.toml`, que lista entradas, las puntuaciones que Python calculó para ellas y algunas comprobaciones de normalización. La red tiene cuatro capas, una por cada activación admitida.
- La suite de Python regenera el paquete y falla si un solo byte difiere de los archivos versionados.
- La suite de Rust en `crates/models/tests/python_contract.rs` abre el mismo directorio, lo verifica, lo carga y comprueba que la inferencia en `f32` y la normalización coinciden con los valores de Python dentro de `1e-5`. El paquete lleva `interval_ms = 1000`, y la misma prueba lo lee de vuelta, así que los dos lados coinciden en la clave y su unidad.

Cuando el formato cambia, regenera la fixture y haz commit de ambos lados juntos:

```console
$ cd ml
$ PYTHONPATH=src python3 -m sysora_ml fixture --out tests/fixtures/pack
```

### Ventanas {#windows}

Las ventanas que ve un modelo tienen una segunda fixture. `tests/fixtures/windows/cases.json` se escribe a mano. Cada caso lista el intervalo, la ventana, las características con su normalización y las rondas, con las lecturas y las interrupciones de cada ronda y la entrada que debe recibir el modelo, o `null` cuando debe quedarse en silencio. `tests/test_windows_contract.py` reproduce los casos con `replay_windows` y `normalize`, y `crates/agent/tests/windows_contract.rs` los reproduce a través de `Agent::replay` con un modelo que registra su entrada. Nada genera el archivo, así que un cambio que altere una ventana en cualquiera de los dos lados falla hasta que la expectativa se cambie a propósito, en los dos lados, en el mismo commit.

## Desarrollo {#development}

Las herramientas requieren Python 3.11 o posterior y usan [uv](https://docs.astral.sh/uv/) para el entorno de desarrollo. `uv.lock` fija los linters y el verificador de tipos.

```console
$ cd ml
$ uv run python -m unittest discover -s tests
$ uv run ruff check .
$ uv run ruff format --check .
$ uv run mypy
```

Sin uv, las pruebas se ejecutan directamente desde el árbol de código fuente:

```console
$ PYTHONPATH=src python3 -m unittest discover -s tests
```

## Estado {#status}

Esta biblioteca cubre el formato del paquete, la evaluación de detectores sobre ejecuciones grabadas, la destilación a partir de un modelo de previsión y un pipeline de entrenamiento para perceptrones pequeños. Entrenó `sysora-trained`, el paquete que se distribuye con el agente, con 80 ejecuciones grabadas en cuatro máquinas virtuales ([su ficha](../models/sysora-trained/README.md)). Las ejecuciones no se publican, porque sus traces llevan la identidad de las máquinas que las grabaron. La hoja de ruta de [docs/roadmap.md](../docs/roadmap.md) lleva el seguimiento de cuándo llegan los datasets y el entrenamiento de los demás modelos.
