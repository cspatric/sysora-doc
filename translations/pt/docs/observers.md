# Observadores {#observers}

Um observador é qualquer coisa que acompanha as séries de um host e reporta achados. Os detectores estatísticos e os modelos pequenos são do mesmo tipo: implementam um único trait, rodam em um único pipeline e reportam pelos mesmos achados, incidentes e sinks. A decisão e seus trade-offs estão no [ADR 0007](adr/0007-models-and-detectors-as-observers.md).

Esta página é para quem quer adicionar um detector, entregar um modelo ou entender o que o agente faz com eles. Para as chaves que configuram os detectores embutidos, veja [configuration.md](configuration.md).

## Onde os observadores se encaixam em uma rodada {#where-observers-sit-in-a-round}

A cada rodada, o agente coleta amostras, as armazena e entrega a rodada ao pipeline. O pipeline executa cada observador em uma ordem fixa: os detectores de limiar, de previsão, de anomalia e de mudança, depois os modelos na ordem do manifesto e, por fim, qualquer observador acrescentado por um programa que incorpora o agente. O diagrama da rodada completa está em [architecture.md](architecture.md#the-agent-round).

## O trait Observer {#the-observer-trait}

```rust
pub trait Observer: Send {
    fn name(&self) -> &str;

    fn observe(&mut self, update: &Update<'_>, output: &mut Output);
}

pub struct Update<'a> {
    pub at: Timestamp,
    pub samples: &'a [Sample],
    pub store: &'a SeriesStore,
    pub max_age: Duration,
}
```

- `name` identifica o observador no arquivo de status e nos logs.
- `observe` roda uma vez por rodada. O observador é `&mut self`, então mantém o seu próprio estado entre as rodadas.
- `Update::at` é o instante da rodada. `Update::samples` são as amostras coletadas nesta rodada, incluindo os sinais vitais do próprio agente. `Update::store` é todo o histórico limitado, que já contém as amostras desta rodada. `Update::max_age` é a idade máxima que o ponto mais recente de uma série pode ter antes de contar como desatualizado. `Update::new` o define como zero, o que aceita apenas pontos da rodada atual, e o agente o define como um intervalo e meio.
- `Output` é onde um observador escreve. `output.finding(finding)` reporta um achado. `output.sample(sample)` publica uma série derivada, como um modelo faz com a sua pontuação. `output.fault(message)` reporta que o observador não conseguiu fazer o seu trabalho nesta rodada, sem interrompê-lo.

As amostras que um observador escreve em `Output` entram no armazenamento depois que o pipeline termina de rodar, então os observadores as veem a partir da próxima rodada.

## Adicionar um detector {#adding-a-detector}

Há três maneiras, da mais leve à mais pesada.

### Com uma regra {#with-a-rule}

Se um detector de limiar, de previsão, de anomalia ou de mudança responde à pergunta, adicione uma regra à configuração. Não é preciso código. Veja [Escrever regras personalizadas](configuration.md#writing-custom-rules).

### Com um observador em um programa que incorpora o agente {#with-an-observer-in-an-embedding-program}

Um programa que incorpora o agente implementa `Observer` e o registra com `AgentBuilder::observer`. O observador roda depois dos embutidos e é agendado, isolado, reportado no arquivo de status e agrupado em incidentes como eles. `crates/agent/examples/custom_observer.rs` é um programa completo e roda com `cargo run -p sysora-agent --example custom_observer -- 80`. O observador que ele contém, tirado desse arquivo:

```rust
impl Observer for MemoryCeiling {
    fn name(&self) -> &'static str {
        "memory-ceiling"
    }

    fn observe(&mut self, update: &Update<'_>, output: &mut Output) {
        let Some(sample) = update.samples.iter().find(|sample| sample.metric.name() == METRIC)
        else {
            return;
        };
        let above = sample.value > self.ceiling;
        match (above, self.exceeded) {
            (true, false) => output.finding(self.finding(update, sample.value, Phase::Raised)),
            (false, true) => output.finding(self.finding(update, sample.value, Phase::Cleared)),
            _ => {}
        }
        self.exceeded = above;
    }
}
```

e o registro:

```rust
let mut agent =
    Agent::builder(config).sink(Console).observer(MemoryCeiling::new(ceiling)).build()?;
```

### Como um detector embutido {#as-a-built-in-detector}

Adicione um módulo a `crates/observers` com o observador e um tipo de regra. O tipo de regra deriva `Deserialize` com `deny_unknown_fields` e implementa `Rule`, cujo método `validate` recusa valores inválidos. Adicione uma seção para ele em `ObserversConfig` e inclua o observador em `ObserversConfig::pipeline`. Um detector que acompanha muitas séries deve guardar o seu estado em um `Episodes`, que lhe dá a histerese descrita abaixo.

Um observador reporta um estado, não um evento. Um bom observador emite `Raised` quando uma condição começa, `Updated` quando a severidade dela muda e `Cleared` quando ela termina, e não emite nada entre uma coisa e outra. O pipeline lembra os achados abertos de cada observador, e é assim que consegue encerrá-los se o observador for desativado.

## Achados e seu ciclo de vida {#findings-and-their-lifecycle}

Um achado diz que algo em uma série precisa de atenção.

| Campo | Significado |
| --- | --- |
| `at` | Instante da rodada, em milissegundos Unix. |
| `observer` | Qual observador o produziu: `threshold`, `forecast`, `anomaly`, `shift`, `model` ou um nome personalizado. |
| `rule` | O id da regra, ou o id do modelo, no caso de um modelo. |
| `domain` | `memory`, `cpu`, `storage`, `network`, `kernel`, `container`, `agent` ou `other`. |
| `severity` | `info`, `warning` ou `critical`. |
| `phase` | `raised`, `updated` ou `cleared`. |
| `metric`, `labels` | A série a que o achado se refere. |
| `summary` | Uma frase para uma pessoa. |
| `evidence` | Os números por trás do achado, como `value` e `threshold`, em um mapa de nome para número. |
| `windows` | A janela de cada série em que o veredito se apoia, omitida quando não há nenhuma. Cada entrada nomeia a série (`metric` e `labels`), o instante do seu primeiro e do seu último ponto (`from` e `to`, em milissegundos Unix) e o número de `points`. |

Uma regra de limiar lê um ponto, ou dois no caso de um delta. Uma regra de previsão, de anomalia ou de mudança lê toda a janela que ajusta ou compara, e um modelo lista uma janela por série de entrada, na ordem de suas features. Uma janela nunca atravessa uma interrupção da sua série. Quando um reset de contador ou um salto do relógio cortou a série e pontos mais antigos ficaram de fora, a janela tem `bounded_by`, com o `at` e o `reason` dessa interrupção, para que um leitor perceba que o histórico anterior não foi usado. Um achado que se encerra porque a sua série parou de reportar não tem janela, porque nada foi avaliado. As janelas dizem de onde veio o veredito. Elas não dizem que as entradas estavam saudáveis, e um achado ainda não lista uma entrada cujo coletor estava degradado ou negado.

A identidade de um achado é `observer/rule/series`, por exemplo `threshold/storage.filesystem_full/fs.used_percent{device="/dev/vda1",fstype="ext4",mount="/"}`. Uma regra sobre uma métrica com rótulos mantém um achado por série.

```mermaid
stateDiagram-v2
  [*] --> Quiet
  Quiet --> Active: disparado após raise_after rodadas
  Active --> Active: atualizado quando a severidade muda
  Active --> Quiet: encerrado após clear_after rodadas tranquilas
  Active --> Quiet: encerrado quando a série para de reportar
```

### A histerese conta rodadas {#hysteresis-counts-rounds}

Uma condição precisa se manter por várias rodadas antes de um achado aparecer, e precisa ter desaparecido por várias rodadas antes de ele ser encerrado. Isso evita que uma única rodada ruidosa dispare e encerre um alerta. As contagens são em rodadas, não em segundos: com o intervalo padrão de 10 segundos, `raise_after = 3` significa trinta segundos.

- **Disparar.** A condição precisa se manter por `raise_after` rodadas consecutivas. Uma rodada tranquila zera a contagem.
- **Elevar.** Uma severidade maior é reportada de imediato, como `updated`.
- **Reduzir.** Uma severidade menor precisa se manter por `clear_after` rodadas consecutivas antes de ser reportada, como `updated`.
- **Encerrar.** A condição precisa estar ausente por `clear_after` rodadas consecutivas. O achado `cleared` leva a severidade que foi reportada por último.
- **Desaparecer.** Se a série para de reportar e sai do armazenamento, o seu achado é encerrado de imediato com o resumo "stopped reporting".

Um exemplo com `raise_after = 3` e `clear_after = 3`:

| Rodada | Observado | Registro |
| --- | --- | --- |
| 1 | aviso | nenhum, 1 de 3 |
| 2 | aviso | nenhum, 2 de 3 |
| 3 | aviso | `raised`, aviso |
| 4 | crítico | `updated`, crítico |
| 5 | aviso | nenhum, 1 de 3 |
| 6 | aviso | nenhum, 2 de 3 |
| 7 | aviso | `updated`, aviso |
| 8 | tranquilo | nenhum, 1 de 3 |
| 9 | tranquilo | nenhum, 2 de 3 |
| 10 | tranquilo | `cleared`, aviso |

Um observador de modelo usa contagens fixas: disparar após 2 rodadas e encerrar após 3.

### Dados ausentes e séries curtas {#missing-and-short-data}

Uma rodada tranquila e uma rodada sem dados são coisas diferentes, e os detectores as mantêm separadas. Cada série que uma regra examina termina em um de três resultados.

| Resultado | Quando | Efeito sobre o episódio |
| --- | --- | --- |
| Avaliado | O ponto mais recente não é mais antigo que `max_age` (um intervalo e meio no agente), e há pontos suficientes desde a última interrupção | Conta como observado ou tranquilo, como acima |
| Insuficiente | A série tem menos pontos do que a regra precisa desde que começou ou desde a sua última interrupção | O episódio fica congelado |
| Indisponível | O ponto mais recente é mais antigo que `max_age`, ou o modelo falhou | O episódio fica congelado |

Um episódio congelado não é disparado, reduzido nem encerrado, e a sua contagem para disparar nem avança nem é zerada. Um coletor parado ou um reset de contador, portanto, não consegue encerrar um achado real, e dados desatualizados não conseguem disparar um. Se a série nunca voltar, ela sai do armazenamento depois de `store.stale_after` e o achado é encerrado como "stopped reporting". Uma tendência cujo ajuste é fraco demais para uma previsão conta como avaliada, porque o observador de fato a julgou. O observador de modelo congela o seu episódio da mesma forma e não publica nenhuma pontuação quando uma feature não tem uma janela completa.

O pipeline soma os resultados por observador, e `sysora status` os mostra como `EVALUATED`, `INSUFFICIENT` e `UNAVAILABLE`.

## Incidentes e cooldown {#incidents-and-cooldown}

O `IncidentTracker` agrupa os achados de um domínio em um incidente, de modo que um nó que fica sem memória produz um incidente e não um alerta por sintoma.

- Um incidente é aberto quando um achado de pelo menos `min_severity` é disparado ou atualizado em um domínio que não tem nenhum aberto. Há no máximo um incidente aberto por domínio.
- Os achados desse domínio entram no incidente como membros. A severidade do incidente é a maior severidade entre os seus membros ativos, e `peak_severity` é a maior que ele já alcançou.
- Ele é `updated` quando um membro entra, muda de severidade ou é encerrado.
- Ele é `resolved` quando todos os membros estão encerrados e o domínio permaneceu tranquilo por `cooldown`. Um achado que volta antes disso entra no mesmo incidente, de modo que uma condição oscilante não abre um novo incidente a cada vez.
- Um membro conta os seus retornos. `since` é quando ele entrou pela primeira vez, `occurrences` é quantas vezes ele foi disparado, começando em 1, e `last_raised_at` é quando foi disparado pela última vez. Um registro de um agente que não os escreveu é lido como uma ocorrência disparada em `since`.
- O id dele é o domínio e o instante de abertura, por exemplo `storage-1760000000000`.

`observers.incidents` na configuração define `cooldown`, `min_severity` e `max_members`.

Uma condição que volta em horários regulares abre um incidente a cada vez, quando o seu período é maior que `cooldown`. Em um host gravado, um job agendado levou um contêiner a ultrapassar o seu limite de memória a cada dez minutos durante 27 horas, e o agente abriu e resolveu 122 incidentes do domínio de memória e 122 do domínio de contêiner, cada um deles durando três minutos. Defina `cooldown` acima do período, `"15m"` nesse caso, e a mesma condição continua sendo um único incidente enquanto continuar voltando. O membro mostra quantas vezes foi disparado, e o incidente é resolvido depois do primeiro período tranquilo mais longo que o cooldown, como a noite.

## Registros {#records}

O agente escreve achados e mudanças de incidentes como linhas JSON. Cada linha tem um campo `record`, `finding` ou `incident`, e um `resource` que diz de onde ela veio, de modo que um pipeline de logs possa rotear por provedor de nuvem, nó ou pod. `at` está em milissegundos Unix. Os valores abaixo são exemplos.

Todo registro também leva um cabeçalho, achatado dentro do objeto, para que um consumidor possa detectar lacunas:

- `schema` é a versão do esquema do registro, 2 atualmente. Um registro sem ele é lido como esquema 1. Um campo pode ser adicionado sem mudar o número, de modo que um leitor ignora os campos que não conhece, como faz o `sysora-ml`. O número muda quando um campo é removido ou muda de significado.
- `boot_id` é novo a cada execução do agente. Ele é construído a partir do instante de início, do id do processo e de um contador, e não é um UUID.
- `seq` começa em 1 a cada execução e conta achados e eventos de incidente juntos. Um salto indica registros ausentes, uma queda para 1 com um novo `boot_id` indica um reinício, e um par repetido indica um replay.

Os exemplos abaixo omitem o cabeçalho por causa da largura. Uma linha real começa com `{"record":"finding","schema":2,"boot_id":"19b2f0c8a40-3a7f-0","seq":41,`.

```json
{"record":"finding","resource":{"host.name":"node-1","service.name":"sysora-agent","service.version":"0.1.0-dev","virtualization":"virtual"},"at":1760000000000,"observer":"threshold","rule":"storage.filesystem_full","domain":"storage","severity":"critical","phase":"raised","metric":"fs.used_percent","labels":{"device":"/dev/vda1","fstype":"ext4","mount":"/"},"summary":"Filesystem is nearly full: fs.used_percent{device=\"/dev/vda1\",fstype=\"ext4\",mount=\"/\"} is 96.2 (above 95)","evidence":{"threshold":95.0,"value":96.2},"windows":[{"metric":"fs.used_percent","labels":{"device":"/dev/vda1","fstype":"ext4","mount":"/"},"from":1760000000000,"to":1760000000000,"points":1}]}
```

Um registro de incidente leva o incidente inteiro com os seus membros. `change` é `opened`, `updated` ou `resolved`.

```json
{"record":"incident","resource":{"host.name":"node-1","service.name":"sysora-agent","service.version":"0.1.0-dev","virtualization":"virtual"},"change":"opened","incident":{"id":"storage-1760000000000","domain":"storage","severity":"critical","peak_severity":"critical","opened_at":1760000000000,"updated_at":1760000000000,"resolved_at":null,"members":[{"finding":"threshold/storage.filesystem_full/fs.used_percent{device=\"/dev/vda1\",fstype=\"ext4\",mount=\"/\"}","rule":"storage.filesystem_full","metric":"fs.used_percent","labels":{"device":"/dev/vda1","fstype":"ext4","mount":"/"},"severity":"critical","summary":"Filesystem is nearly full: fs.used_percent{device=\"/dev/vda1\",fstype=\"ext4\",mount=\"/\"} is 96.2 (above 95)","since":1760000000000,"cleared_at":null,"occurrences":1,"last_raised_at":1760000000000}]}}
```

O mapa `resource` guarda `service.name`, `service.version` e `host.name`, e as chaves que a detecção de ambiente encontrou: `cloud.provider`, `cloud.instance_id`, `orchestrator`, `container.runtime`, `virtualization`, `k8s.namespace` e `k8s.pod`.

## Isolamento de falhas {#fault-isolation}

Um observador com falha não pode derrubar o agente, e o host precisa continuar sendo observado.

- O pipeline executa cada observador dentro de uma proteção contra panic. Um panic é capturado, registrado como uma falha com a sua mensagem, contado em `agent.observer_faults_total` e escrito no log como um aviso. A rodada continua com os outros observadores.
- Três panics seguidos desativam o observador até o fim do processo. Os seus achados abertos são encerrados com o resumo `<rule>: observer disabled after repeated faults`, `agent.observers_disabled` o conta, e o arquivo de status o mostra como `disabled`. Uma rodada em que o observador retorna normalmente zera a contagem.
- Uma falha branda é `output.fault(message)`. Ela é registrada e contada como um panic, mas não conta para os três, e o observador continua rodando. Um modelo que retorna um erro a usa.
- Uma regra padrão para cada um desses contadores dispara um achado `agent`, de modo que um observador com falha fica visível nos mesmos registros que todo o resto.

O que não é isolado: um observador que nunca retorna bloqueia o loop único. Um observador lento alonga a rodada, o que `agent.tick_duration_seconds` mostra e a regra padrão `agent.slow_rounds` acompanha, e um que nunca retorna impede que o arquivo de status seja atualizado, então `sysora health` passa a falhar. O isolamento também depende de os panics desenrolarem a pilha, então um build com `panic = "abort"` o perderia.

## O pacote de modelos {#the-model-pack}

Um modelo chega ao agente apenas por meio de um **pacote de modelos**: um diretório com um `manifest.toml` e um arquivo `.safetensors` por modelo. O agente abre o pacote em `models.dir`, confere cada modelo com o seu digest SHA-256, carrega os que cabem em `models.memory_budget_mb` e adiciona um observador por modelo carregado. O formato, de [crates/models/README.md](../crates/models/README.md#pack-format):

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

- O arquivo de pesos é um arquivo `safetensors` com tensores `f32` `layers.{i}.weight` de shape `[outputs, inputs]` e `layers.{i}.bias` de shape `[outputs]`, um par por entrada em `activations`. Esse é o layout de `torch.nn.Linear`, então uma rede treinada é exportada diretamente.
- A entrada da rede são as features na ordem listada, cada uma contribuindo com os seus `window` valores mais recentes, do mais antigo ao mais novo, normalizados como `(value - mean) / std` e recortados em mais ou menos 10. O tamanho da entrada precisa ser igual a `window * features`.
- A saída da rede é uma única pontuação de risco em `[0, 1]`. `thresholds` a transformam em achados de aviso e críticos.
- `interval_ms` é opcional. É o tempo entre duas leituras, em milissegundos, que é o intervalo com que o modelo foi treinado. Quando está definido, o agente rejeita o modelo a menos que `agent.interval` seja o mesmo número de milissegundos, e em um replay o intervalo é o do trace. Um modelo sem ele carrega com qualquer intervalo. `sysora-ml train` sempre o escreve, a partir dos traces. Um agente que não conhece a chave a ignora, como faz com qualquer chave desconhecida.
- `file` precisa ser um nome de arquivo simples. Um manifesto que nomeie um caminho, um diretório pai ou um caminho absoluto é rejeitado.
- As chaves desconhecidas são ignoradas para que pacotes mais novos ainda abram em agentes mais antigos. As arquiteturas desconhecidas são rejeitadas por modelo, não por pacote.

O manifesto acrescenta alguns detalhes que o formato deixa implícitos:

- `tier` é `nano`, `predictor`, `embedding` ou `verifier`. `domain` é texto livre. `memory`, `cpu`, `storage` (também `disk` e `filesystem`), `network`, `kernel`, `container` (também `cgroup`) e `agent` correspondem aos domínios dos achados, e qualquer outra coisa é `other`. `source` é uma string opcional.
- Uma feature nomeia uma série com exatidão: o nome da métrica e o conjunto completo de rótulos. `series = "pressure.some_avg10"` com `labels = { resource = "memory" }` é uma série, e sem os rótulos não corresponderia a nada.
- Os limiares precisam satisfazer `0 < warning <= critical <= 1`. A pontuação é comparada com `>=`.
- `mean` e `std` precisam ser finitos, e `std` maior que 0.
- Os modelos são carregados na ordem do manifesto, então liste o mais importante primeiro. Os megabytes do orçamento são MiB, e o orçamento conta a rede carregada, não os buffers que uma predição aloca.
- Só existe `architecture = "mlp"`. As ativações são `relu`, `tanh`, `sigmoid` e `identity`. Uma rede precisa produzir exatamente uma saída.

### O que é rejeitado {#what-gets-rejected}

Um diretório sem `manifest.toml` não é um pacote. O agente registra isso no nível info e roda sem modelos, `sysora models list` diz que não há pacote e termina com sucesso, e `sysora doctor` o mostra como informação. Um problema no manifesto rejeita o pacote inteiro: um manifesto que não pode ser lido, um erro de TOML, um `schema` diferente de 1, um id de modelo vazio ou duplicado, um `file` que não é um nome de arquivo simples, um digest malformado, uma especificação de entrada inválida, o que inclui um `interval_ms` igual a zero, ou limiares fora da faixa. Qualquer outra coisa rejeita apenas o modelo em questão, com um motivo, e os outros modelos continuam carregando.

| Motivo para rejeitar um modelo | Significado |
| --- | --- |
| the weight file is missing | O arquivo indicado por `file` não está no diretório. |
| the weight file cannot be read | Um erro de I/O diferente de não encontrado. |
| the digest does not match | O SHA-256 do arquivo difere de `sha256`. Conferido antes de qualquer peso ser lido. |
| architecture is not supported | `architecture` não é `mlp`. |
| the weights are invalid | O arquivo não é um safetensors válido, falta um tensor, um tensor tem um dtype diferente de `f32` ou o shape errado, um peso ou um bias não é finito, uma camada tem uma dimensão igual a zero ou não recebe tantas entradas quanto a camada anterior produz, o arquivo tem mais camadas que `activations`, ou o manifesto não lista nenhuma ativação. |
| the network takes N inputs but the manifest describes M | A primeira camada não corresponde a `window * features`. |
| the network produces N outputs | Uma pontuação precisa de exatamente uma. |
| it was trained on readings N ms apart but the agent samples every M ms | `interval_ms` não é `agent.interval`. Uma janela de leituras feitas em outro ritmo é uma entrada diferente, então o modelo é recusado e os observadores estatísticos continuam. |
| it needs N bytes but only M remain in the memory budget | O modelo não cabe. N é o tamanho do arquivo quando ele é recusado antes de ser lido, o que acontece quando excede o que resta em mais de 64 KiB, e o tamanho da rede carregada nos demais casos. |

Em todos os casos, o agente continua rodando com os seus observadores estatísticos. Um modelo que o carregador recusa aparece em `sysora models list`, em `sysora models verify`, no arquivo de status e em `agent.models_rejected`, e a regra padrão `agent.models_rejected` dispara um achado para ele. Um pacote cujo manifesto é inválido não carrega nada e não conta nada, então essa regra fica em silêncio. Ele é `invalid` no arquivo de status, que `sysora status` imprime como `invalid pack at <dir>: <error>`. Também é uma falha em `sysora doctor`, um código de saída 1 em `sysora models list` e em `sysora models verify`, e um aviso no log.

O formato, o carregador, a verificação e o observador estão implementados e testados com pesos sintéticos. O primeiro pacote treinado, `sysora-trained`, com três modelos Nano apenas com evidências do Lab, acompanha os pacotes npm, os tarballs de release e a imagem de contêiner a partir da `0.1.0-alpha.3` ([a sua ficha](../models/sysora-trained/README.md)). O agente lê `models.dir` e, quando esse valor é deixado no padrão e o diretório não existe, lê `share/sysora/models` sob o prefixo do seu executável ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)).

## A série `model.score` {#the-modelscore-series}

Um modelo carregado se torna um `ModelObserver`. A cada rodada, ele reúne os `window` pontos mais recentes da série de cada feature. Se alguma feature tem menos de `window` pontos, ele não faz nada: nunca adivinha a partir de dados parciais. Caso contrário, normaliza os pontos, executa a rede e publica o resultado.

- A pontuação é a série `model.score`, um gauge com a unidade `ratio` e o rótulo `model` definido como o id do modelo. Ela é limitada a `[0, 1]`. Uma rede que falha ou produz um valor que não é finito produz uma falha branda e nenhuma pontuação.
- A pontuação é comparada com os `thresholds` do manifesto: igual ou acima de `critical` é crítico, igual ou acima de `warning` é um aviso. Em seguida passa pela histerese, disparando após 2 rodadas e encerrando após 3, como qualquer outra série.
- O achado tem `observer` definido como `model`, `rule` definido como o id do modelo e o assunto `model.score{model="<id>"}`. A sua evidência guarda `score`, `warning` e `critical`, e as suas janelas nomeiam os pontos de cada série de entrada que a rede leu. No arquivo de status, o observador se chama `model:<id>`.
- A pontuação é uma série como qualquer outra, mantida no armazenamento. Uma regra de limiar, de previsão, de anomalia ou de mudança pode acompanhá-la, como em [Acompanhar a pontuação de um modelo](configuration.md#watching-a-model-score).

## Como um modelo é treinado e exportado {#how-a-model-is-trained-and-exported}

Um modelo chega a um pacote nestes passos. O pacote `sysora-ml` implementa os passos 2 a 6 para um perceptron pequeno, com os limites listados em [treinamento](training.md#what-the-pipeline-does-not-show). O pacote de modelos `sysora-trained` foi feito dessa forma.

1. **Formular a pergunta.** Um modelo, um domínio, uma pontuação em `[0, 1]` para uma pergunta como "o comportamento da memória é anormal?".
2. **Coletar janelas rotuladas.** Grave execuções com o [gravador](recording.md) enquanto uma falha é injetada, ou em um host que tenha incidentes reais. `sysora-ml train` reproduz cada trace pelas regras de janela do agente e rotula cada janela por uma de duas [regras](training.md#labels): um nível que uma série alcança dentro de um horizonte, ou a linha do tempo de falhas da execução. O Lab existe como dois scripts que injetam quatro falhas ([fazer uma execução](evaluation.md#making-a-run)). O Lab isolado e os datasets curados estão planejados para a v0.2 no [roadmap](roadmap.md) e ainda não existem.
3. **Escolher as features e a normalização.** As séries e os rótulos são as flags `--feature` e a `window` é `--window`. O `mean` e o `std` de cada feature são calculados apenas nas execuções de treinamento, e o agente recorta o valor normalizado em ±10, como faz o trainer.
4. **Treinar uma rede pequena.** Um perceptron multicamadas com camadas ocultas relu ou tanh, terminando em uma única saída com uma sigmoide, treinado com numpy, com execuções inteiras reservadas para validação e teste. Nada mais é necessário para treiná-lo, e numpy é um extra opcional.
5. **Comparar com os baselines.** O relatório avalia o modelo nas execuções reservadas ao lado de dois baselines que não precisam de treinamento, o último valor e a tendência, e avisa quando o modelo não supera o melhor dos dois. Essa é a condição do [ADR 0006](adr/0006-ship-small-models-with-the-install.md) e a pergunta de pesquisa de [vision.md](vision.md). Superar os baselines nos dados de um único host não é o mesmo que superar os observadores estatísticos do agente em uma frota, e o [relatório](training.md#the-report) diz o que ele não consegue mostrar.
6. **Exportar e verificar.** O trainer grava os tensores no layout acima, constrói o manifesto com os seus digests e verifica o pacote. O pacote `sysora-ml` serializa safetensors `f32` de forma determinística, contém um perceptron de referência, constrói e verifica pacotes e tem um teste de contrato que faz o carregador em Rust e o lado Python concordarem sobre os mesmos bytes, dentro de `1e-5`. Esse teste cobre um pacote fixo e não cada pacote que é treinado.

O lado Python é uma ferramenta para pacotes e para este treinamento. As ferramentas de pacote não têm dependência de runtime, e o treinamento adiciona numpy. O repositório não contém nenhum dataset, os seus únicos pesos treinados são os do pacote em `models/sysora-trained`, e `ml/` é o único lugar onde Python é usado. `python -m sysora_ml verify <pack>` e `sysora models verify` conferem os mesmos digests dos dois lados.

A instalação de um pacote é descrita em [deployment.md](deployment.md#installing-a-model-pack).
