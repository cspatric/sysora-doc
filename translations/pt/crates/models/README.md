# sysora-models {#sysora-models}

Os modelos pequenos que vêm com o Sysora, as verificações de integridade que os protegem e a inferência em CPU que os executa.

- `Model` é a trait que todo modelo implementa: um tamanho de entrada fixo, um tamanho de saída fixo, um consumo de memória e `predict`.
- `DenseNetwork` é um perceptron multicamadas em Rust puro, com ativações `relu`, `tanh`, `sigmoid` e identidade. Não tem dependências de runtime e processa em microssegundos os modelos de 10k a 100k parâmetros dos níveis Nano e Predictor.
- `ModelPack` abre um diretório com um `manifest.toml` e arquivos de pesos `.safetensors`, verifica cada digest SHA-256 e carrega, dentro de um `MemoryBudget`, os modelos aprovados. Um modelo ausente, adulterado, não suportado ou acima do orçamento é rejeitado com um motivo e nunca é carregado, então o agente continua funcionando com os detectores estatísticos.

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

## Formato do pacote {#pack-format}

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

- O arquivo de pesos é um arquivo `safetensors` com tensores `f32` `layers.{i}.weight` de dimensões `[outputs, inputs]` e `layers.{i}.bias` de dimensões `[outputs]`, um par para cada entrada em `activations`. Essa é a estrutura de `torch.nn.Linear`, então uma rede treinada é exportada diretamente.
- A entrada da rede são as features na ordem listada, cada uma contribuindo com os seus `window` valores mais recentes, do mais antigo ao mais novo, normalizados como `(value - mean) / std` e limitados a mais ou menos 10. O tamanho da entrada deve ser igual a `window * features`.
- A saída da rede é uma única pontuação de risco em `[0, 1]`. `thresholds` a transforma em achados de aviso e críticos.
- `interval_ms` é opcional: o tempo entre duas leituras em milissegundos, que é o intervalo em que o modelo foi treinado. `ModelPack::load_at` recebe o intervalo em que o agente amostra e rejeita um modelo cujo `interval_ms` seja diferente, com o motivo `it was trained on readings N ms apart but the agent samples every M ms`. `ModelPack::load` carrega sem essa comparação, para um chamador que não tem um intervalo para fornecer. Um modelo sem a chave carrega em qualquer intervalo, e um valor zero é uma especificação de entrada inválida.
- `file` deve ser um nome de arquivo simples. Um manifesto que nomeia um caminho, um diretório pai ou um caminho absoluto é rejeitado.
- Chaves desconhecidas são ignoradas para que pacotes mais novos ainda abram em agentes mais antigos. Arquiteturas desconhecidas são rejeitadas por modelo, não por pacote.

## Orçamento {#budget}

`MemoryBudget` limita a memória que os modelos carregados podem usar. Os modelos são carregados na ordem do manifesto, então liste os mais importantes primeiro. Um arquivo maior que o orçamento restante mais uma folga de 64 KiB para o seu cabeçalho é recusado antes de ser lido. Qualquer outro arquivo é lido, e o seu modelo só é recusado por estar acima do orçamento se a rede carregada precisar de mais que o orçamento restante: o orçamento conta a rede, não o arquivo.
