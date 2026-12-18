# sysora-ml {#sysora-ml}

Ferramentas em Python para os modelos que vêm com o Sysora. Elas constroem, serializam e verificam os **pacotes de modelos** que o agente em Rust carrega na inicialização, treinam um modelo pequeno com execuções gravadas e são o único lugar do repositório em que o código dos modelos é escrito em Python.

As ferramentas de pacotes e a avaliação não têm dependências de runtime. Elas são responsáveis pelo *contrato* entre o lado Python e o runtime Rust: o esquema do manifesto, a estrutura dos tensores, a normalização da entrada e os digests. O treinamento adiciona o numpy como o extra `train`, e a destilação adiciona o torch e o `chronos-forecasting` como o extra `teacher`. Datasets, exportadores de frameworks de deep learning e o treinamento dos modelos de linguagem chegam com os marcos posteriores.

## O que é um pacote {#what-a-pack-is}

Um pacote é um diretório com um `manifest.toml` e um arquivo `.safetensors` por modelo:

```text
models/
├── manifest.toml
├── nano-memory.safetensors
└── nano-storage.safetensors
```

O manifesto declara o nível, o domínio, a janela de entrada, a normalização por feature, as ativações, os limiares, a licença e o digest SHA-256 de cada modelo. O agente verifica o digest antes de ler um único peso, e recusa qualquer modelo que não caiba no orçamento de memória configurado. O [formato do pacote](../crates/models/README.md#pack-format) é especificado pela crate [sysora-models](../crates/models/README.md), que implementa o carregador do lado Rust, e [docs/models.md](../docs/models.md) explica onde os modelos se encaixam no produto.

| Módulo | Responsabilidade |
| --- | --- |
| `sysora_ml.safetensors_io` | Lê e escreve arquivos safetensors `F32`, de forma determinística |
| `sysora_ml.network` | O perceptron multicamadas de referência: camadas, ativações, `predict` |
| `sysora_ml.manifest` | Dataclasses do manifesto, validação e geração do TOML |
| `sysora_ml.pack` | `PackBuilder` para escrever um pacote e `verify` para verificar um |
| `sysora_ml.fixture` | O pacote determinístico usado pelo teste de contrato entre linguagens |
| `sysora_ml.evaluation` | Lê traces, alertas e linhas do tempo de falhas, pontua os alertas por evento com intervalos de bootstrap, executa o baseline B1 e compara dois detectores nas mesmas execuções ([avaliando um detector](../docs/evaluation.md)) |
| `sysora_ml.teacher` | Pontua cada rodada das execuções gravadas com um modelo de previsão, `amazon/chronos-bolt-tiny`, e escreve o arquivo teacher que o treinamento mistura aos seus rótulos ([destilação](../docs/training.md#distillation-from-a-forecasting-model)) |
| `sysora_ml.training` | Reproduz os traces e os converte nas janelas que o agente vê, rotula essas janelas, divide as execuções, treina um perceptron com numpy, o pontua contra dois baselines e escreve um pacote e um relatório ([treinando um modelo](../docs/training.md)) |
| `sysora_ml.cli` | O comando `sysora-ml` |

## Construir um pacote {#building-a-pack}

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

`PackBuilder.add` verifica que a rede recebe exatamente `window × features` entradas e produz uma única pontuação, então um modelo incompatível falha quando é construído e não quando um agente tenta carregá-lo.

## Linha de comando {#command-line}

```console
$ python -m sysora_ml fixture --out /tmp/pack
$ python -m sysora_ml verify /tmp/pack
every model verified
```

`verify` sai com o código de saída 1 e nomeia cada modelo cujo arquivo está ausente, ilegível ou não corresponde ao seu digest. O equivalente em Rust é `sysora models verify`.

| Comando | O que faz |
| --- | --- |
| `fixture` | Escreve o pacote usado para testar o carregador em Rust |
| `verify` | Verifica os digests de um pacote |
| `evaluate` | Pontua os alertas de um detector contra uma linha do tempo de falhas ([avaliando um detector](../docs/evaluation.md)) |
| `compare` | Compara os alertas de um detector com um baseline, ou com outros alertas, nas mesmas execuções |
| `teach` | Pontua cada rodada das execuções gravadas com um modelo de previsão, para a destilação. Exige o extra `teacher` |
| `train` | Treina um modelo pequeno com execuções gravadas e o escreve como um pacote de modelos. Exige o extra `train` |

## Treinar um modelo {#training-a-model}

```console
$ cd ml
$ uv sync --extra train
$ uv run sysora-ml train --runs runs --out model --id nano-memory --domain memory \
    --license Apache-2.0 --feature mem.used_percent --window 30 \
    --label future-level --target mem.used_percent --level 90 --horizon 60s
```

O comando lê as execuções em `runs/`, treina com algumas delas e escreve `model/pack`, um pacote que o `sysora models install` aceita, e `model/report.json`, com os números das execuções que ficaram de fora e os avisos sobre o que elas não conseguem mostrar. Sem o numpy, ele imprime como instalá-lo e sai com 2, e os outros comandos continuam funcionando. [Treinar um modelo](../docs/training.md) descreve os rótulos, a divisão, os limiares e os limites do relatório.

## O teste de contrato {#the-contract-test}

Duas suítes de testes mantêm as duas linguagens honestas diante dos mesmos bytes:

- `tests/fixtures/pack` é um pacote versionado, produzido por `sysora_ml.fixture`, junto com `expected.toml`, que lista entradas, as pontuações que o Python calculou para elas e algumas verificações de normalização. A rede tem quatro camadas, uma para cada ativação suportada.
- A suíte do Python regenera o pacote e falha se um único byte for diferente dos arquivos versionados.
- A suíte do Rust em `crates/models/tests/python_contract.rs` abre o mesmo diretório, o verifica, o carrega e confere que a inferência em `f32` e a normalização concordam com os valores do Python dentro de `1e-5`. O pacote traz `interval_ms = 1000`, e o mesmo teste o lê de volta, então os dois lados concordam sobre a chave e a sua unidade.

Quando o formato muda, regenere a fixture e faça o commit dos dois lados juntos:

```console
$ cd ml
$ PYTHONPATH=src python3 -m sysora_ml fixture --out tests/fixtures/pack
```

### Janelas {#windows}

As janelas que um modelo vê têm uma segunda fixture. `tests/fixtures/windows/cases.json` é escrito à mão. Cada caso lista o intervalo, a janela, as features com a sua normalização e as rodadas, com as leituras e as interrupções de cada rodada e a entrada que o modelo deve receber, ou `null` quando ele deve ficar em silêncio. `tests/test_windows_contract.py` reproduz os casos com `replay_windows` e `normalize`, e `crates/agent/tests/windows_contract.rs` os reproduz por meio de `Agent::replay` com um modelo que registra a sua entrada. Nada gera o arquivo, então uma mudança que altera uma janela em qualquer um dos lados falha até que a expectativa seja alterada de propósito, nos dois lados, no mesmo commit.

## Desenvolvimento {#development}

As ferramentas exigem Python 3.11 ou mais recente e usam o [uv](https://docs.astral.sh/uv/) para o ambiente de desenvolvimento. `uv.lock` fixa os linters e o verificador de tipos.

```console
$ cd ml
$ uv run python -m unittest discover -s tests
$ uv run ruff check .
$ uv run ruff format --check .
$ uv run mypy
```

Sem o uv, os testes rodam direto da árvore de código-fonte:

```console
$ PYTHONPATH=src python3 -m unittest discover -s tests
```

## Status {#status}

Esta biblioteca cobre o formato do pacote, a avaliação de detectores em execuções gravadas, a destilação a partir de um modelo de previsão e um pipeline de treinamento para perceptrons pequenos. Ela treinou o `sysora-trained`, o pacote que vem com o agente, com 80 execuções gravadas em quatro máquinas virtuais ([a sua ficha](../models/sysora-trained/README.md)). As execuções não são publicadas, porque os seus traces carregam a identidade das máquinas que as gravaram. O roadmap em [docs/roadmap.md](../docs/roadmap.md) acompanha quando os datasets e o treinamento dos outros modelos chegam.
