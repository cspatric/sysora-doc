# Treinamento de um modelo {#training-a-model}

O `sysora-ml train` transforma execuções gravadas em um pacote de modelos e em um relatório. É a metade de treinamento do caminho que [Observadores](observers.md#how-a-model-is-trained-and-exported) descreve. O [gravador](recording.md) fornece os dados, esta página diz como um modelo é feito a partir deles, e [a avaliação de um detector](evaluation.md) julga um detector em execuções que ele não viu. O código fica em `ml/src/sysora_ml/training/` e a sua única dependência é o numpy.

Nenhum dataset é publicado. O pipeline é testado com execuções sintéticas, e [Uma primeira execução](#a-first-run) o usou uma vez em gravações de um host, onde mostrou que o pipeline funciona de um trace até um pacote que o agente carrega e que um modelo de CPU não era melhor que um limiar. Uma segunda execução, sobre 80 execuções gravadas no intervalo padrão de dez segundos em quatro máquinas virtuais do Lab, treinou o pacote que é distribuído, o `sysora-trained`, e [a sua ficha](../models/sysora-trained/README.md) traz os dados, a seleção e os resultados, com evidência apenas do Lab. O relatório é feito para avisar quando um modelo não supera um baseline simples, e somente um replay contra as regras padrão, em [avaliação de um detector](evaluation.md), mostra se um modelo encontra algo que os observadores estatísticos deixam passar.

## O que você precisa {#what-you-need}

| Requisito | Detalhe |
| --- | --- |
| Execuções | Diretórios que contêm, cada um, um `trace.jsonl` e, para o rótulo `faults`, um `timeline.toml`. [Gravação e replay](recording.md) produz o trace, e [o que é uma execução](evaluation.md#what-a-run-is) descreve a linha do tempo. Todas as execuções devem ter o mesmo intervalo. |
| numpy | `uv sync --extra train` em `ml/`, ou qualquer ambiente em que `import numpy` funcione. Sem ele, o comando imprime como instalá-lo e termina com o código de saída 2. Os outros comandos do `sysora-ml` não precisam dele. |
| Uma licença | `--license` não tem valor padrão. Quem treina um modelo declara os termos dos seus pesos. |

```console
$ cd ml
$ uv sync --extra train
$ uv run sysora-ml train --runs runs --out model \
    --id nano-memory --domain memory --license Apache-2.0 \
    --feature mem.used_percent \
    --feature 'pressure.some_avg10{resource="memory"}' \
    --window 30 \
    --label future-level --target mem.used_percent --level 90 --horizon 60s
```

`--runs` nomeia um diretório cujos subdiretórios são as execuções, e pode ser dado mais de uma vez. `--out` recebe `pack/`, que o `sysora models install` aceita, e `report.json`. Um erro na entrada é uma linha no erro padrão e o código de saída 2. Um arquivo ausente, uma execução desconhecida, uma opção em conflito e uma feature que nunca varia são todos desse tipo.

| Flag | Padrão | Significado |
| --- | --- | --- |
| `--runs DIR` | obrigatório | Um diretório de execuções. Pode ser repetida. |
| `--out DIR` | obrigatório | Recebe `DIR/pack` e `DIR/report.json`. |
| `--id`, `--domain`, `--license` | obrigatório | O id do modelo, o domínio dos achados que ele emite e a licença dos pesos. O domínio é um dos do agente: `memory`, `cpu`, `storage`, `network`, `kernel`, `container`, `agent` ou `other`. |
| `--tier` | `nano` | O nível gravado no manifesto. |
| `--pack-name`, `--pack-version` | o `--id`, `0.1.0` | O nome e a versão do pacote no seu manifesto, que o `sysora models list` imprime. |
| `--feature SERIES` | obrigatório | Uma série de entrada, como `mem.used_percent` ou `pressure.some_avg10{resource="memory"}`. Pode ser repetida. A primeira é a que os baselines observam. |
| `--window N` | 30 | Pontos de cada série que o modelo vê. |
| `--label` | obrigatório | `future-level` ou `faults`. Veja [Rótulos](#labels). |
| `--target`, `--level`, `--horizon` | | A série, o nível e o tempo à frente do `future-level`, como `60s` ou `5m`. |
| `--below` | desligado | O `future-level` procura uma queda até o nível, e não uma subida até ele. |
| `--include-in-breach` | desligado | O `future-level` mantém as janelas que já passaram do nível. |
| `--fault-domain DOMAIN` | o domínio do modelo | Um domínio da linha do tempo cujas falhas contam para `faults`. Pode ser repetida. |
| `--validation-run NAME`, `--test-run NAME` | um sorteio com seed | Escolhem as execuções dessas divisões. Podem ser repetidas. |
| `--seed` | 0 | Define a seed da divisão e do treinamento. |
| `--hidden` | `16` | As camadas ocultas, como `16` ou `32,16`. |
| `--activation` | `relu` | `relu` ou `tanh`. |
| `--learning-rate`, `--weight-decay`, `--batch-size`, `--max-epochs`, `--patience` | `0.001`, `0.0001`, 64, 300, 20 | O otimizador. |
| `--warning-rate`, `--critical-rate` | `0.01`, `0.001` | A proporção das janelas de validação que não são positivas e que podem atingir cada limiar. |
| `--warning-floor`, `--critical-floor` | `0.5`, `0.9` | O mínimo que cada limiar pode ter, sejam quais forem as taxas. |
| `--baseline-feature` | 0 | A posição da feature que os baselines usam. |

## Janelas {#windows}

Um modelo vê os últimos `window` pontos de cada feature, do mais antigo ao mais novo, uma feature depois da outra. O código de treinamento reproduz o trace com as regras do observador de modelos do agente, de modo que uma janela de treinamento é uma que o agente poderia ter construído.

- Uma feature está pronta depois de `window` pontos desde a sua última interrupção, como o reinício de um contador, e desde o último salto para trás do relógio de mais de um segundo. Um salto para trás menor é descartado.
- O ponto mais recente não pode ser mais antigo que um intervalo e meio. Uma rodada sem um valor novo para cada feature não gera janela.
- Valores que não são finitos são descartados.
- O agente mantém 360 pontos de cada série por padrão, então uma janela não pode ser mais longa que isso. O código de treinamento recusa uma janela mais longa, porque o modelo nunca poderia rodar.

Um teste de contrato mantém este replay igual ao do agente. `ml/tests/fixtures/windows/cases.json` lista à mão um conjunto de casos pequenos: as leituras e as interrupções de cada rodada, e a entrada que o modelo deve receber, ou nenhuma. O código de treinamento reproduz o arquivo em `ml/tests/test_windows_contract.py`, e `crates/agent/tests/windows_contract.rs` o reproduz pelo próprio caminho de replay do agente, com um modelo que registra o que recebe. Os dois devem produzir as entradas listadas com diferença de até `1e-6`, e os dois conferem os limites acima, 360 pontos e um segundo, com os registrados no arquivo. Uma mudança em como o agente constrói uma janela faz um lado falhar até que o outro a acompanhe.

Cada feature é normalizada com a sua média e o seu desvio padrão sobre os pontos das janelas rotuladas das execuções de treinamento, e o valor é limitado a ±10, que é o que o agente faz. Uma feature que não varia nas janelas de treinamento é recusada, porque nada pode ser normalizado por uma dispersão zero.

Uma série é conhecida pelo seu nome e pelos seus rótulos exatos. Uma série de um contêiner carrega o caminho de cgroup desse contêiner, então um modelo treinado com ela serve àquele contêiner, e um caminho que embute um identificador serve apenas à execução que o gravou. Modelos sobre séries do host, como `mem.*`, `cpu.*` e `pressure.*`, se transferem para outros hosts. Um modelo ainda não consegue receber uma série por meio de um padrão nem um agregado sobre muitas entidades.

## Rótulos {#labels}

Toda janela recebe um rótulo que é positivo, negativo ou nenhum. Uma janela sem rótulo fica de fora do treinamento e de todos os números, e o relatório a conta como não rotulada em cada execução.

### `future-level` {#future-level}

O rótulo é calculado a partir do próprio trace e não precisa de linha do tempo. Uma janela é positiva quando a série-alvo atinge o nível dentro do horizonte depois da janela. Ela é negativa quando nenhuma rodada dentro do horizonte o atinge e toda rodada do horizonte tem um valor. O alvo não precisa ser uma das features.

Uma janela fica sem rótulo em três casos. O alvo não tem valor na última rodada da janela ou já passou do nível, a menos que `--include-in-breach` seja informado, porque prever um estado que já vale não diz nada. O trace termina antes do horizonte. Uma rodada do horizonte não tem valor para o alvo e nenhuma das outras atinge o nível.

A regra pergunta "isto vai atingir esse nível em breve?". Ela não pergunta se o nível significa problema, o que cabe a quem o define. Um modelo que aprende isso a partir da própria tendência do alvo é uma previsão, e os [baselines](#the-report) dizem se uma tendência sozinha já faz tão bem quanto ele.

### `faults` {#faults}

O rótulo vem da linha do tempo de falhas de cada execução. Uma janela é positiva desde o início de uma falha dos domínios escolhidos até o seu fim. Ela é negativa fora de toda falha e fora das margens de tolerância antes e depois de uma falha. Uma janela dentro de uma margem fica sem rótulo, porque não está claro a que lado ela pertence. Uma execução sem linha do tempo é um erro.

Isso rotula o estado da falha, o que é detecção e não previsão. Uma janela que já está dentro da falha é positiva seja qual for a sua aparência, então um modelo pode pontuar bem apenas reconhecendo a falha em andamento.

## Destilação a partir de um modelo de previsão {#distillation-from-a-forecasting-model}

Um modelo de previsão pré-treinado não pode rodar no agente, que roda apenas perceptrons multicamadas. Mesmo assim, ele pode ensinar um. O `sysora-ml teach` reproduz cada execução, pede ao modelo que preveja cada ponto de cada feature a partir dos pontos anteriores e grava `teacher.json` ao lado do trace: para cada rodada, o quanto o valor real se afastou da mediana da previsão, em unidades da dispersão entre os quantis de 10% e 90%, tomando o pior valor entre as features. Um ponto que o modelo não esperava recebe uma pontuação alta.

```console
$ cd ml
$ uv sync --extra teacher
$ uv run sysora-ml teach --runs runs --feature mem.used_percent \
    --feature 'pressure.some_stall_percent{resource="memory"}' --context 64
$ uv run sysora-ml train --runs runs ... --teacher-weight 0.3
```

`--name` grava um arquivo diferente de `teacher.json`, de modo que cada modelo de um pacote possa aprender com um professor das suas próprias features, e `train --teacher-file` o lê. O modelo padrão é `amazon/chronos-bolt-tiny`, na revisão fixada em [modelos de terceiros](third-party-models.md#pinned-revisions), sob Apache-2.0, e `--model` e `--revision` escolhem outro. O extra `teacher` instala o torch e o `chronos-forecasting`, que o agente nunca carrega. `--context` é o máximo de histórico que uma previsão vê: uma rodada recebe uma pontuação quando a sua feature tem dois pontos sem interrupção, e o contexto cresce a partir daí até esse comprimento.

`--teacher-weight` é a parcela da perda que segue o professor. Cada janela de treinamento recebe o alvo `s² / (s² + 9)` da sua pontuação `s`, de modo que uma surpresa de três dispersões vale 0,5, e a entropia cruzada contra esse alvo é misturada com a entropia cruzada ponderada por classe contra o rótulo. Como a entropia cruzada é linear no seu alvo, a mistura é um só alvo e um só peso por janela, e a rede e o seu arquivo não mudam. A parada antecipada e os limiares continuam usando apenas os rótulos das execuções de validação, então o professor pode mudar o que o modelo aprende, e não como ele é julgado. Com um peso do professor, toda janela de treinamento precisa de uma pontuação, e o comando nomeia as execuções que não têm uma. O relatório e o `source` do manifesto registram o professor, a sua revisão, o seu contexto e o peso.

O professor vê uma série de cada vez e não sabe nada sobre falhas, então um modelo que o siga sozinho é um detector de anomalias e não um detector de falhas. Se a mistura ajuda é uma medição, feita como qualquer outra em execuções de teste e contra o agente.

## Divisões {#splits}

Dividem-se as execuções, nunca as janelas. Janelas vizinhas se sobrepõem quase por completo, então uma divisão por janela colocaria cópias quase idênticas do mesmo momento no treinamento e no teste.

- `--validation-run` e `--test-run` escolhem as execuções. Todo o resto treina.
- Sem elas, um sorteio com seed divide separadamente as execuções com eventos e as execuções sem eles, para que cada divisão veja as duas. Um grupo com menos de três execuções não é dividido, e uma divisão que fica sem nenhuma execução é recusada.
- Cada divisão deve conter ao menos uma janela positiva e uma negativa, ou o comando para e nomeia a divisão.

O treinamento ajusta os pesos nas execuções de treinamento. A parada antecipada e os limiares usam as execuções de validação. As execuções de teste são pontuadas uma única vez e não servem para mais nada.

## O modelo {#the-model}

O modelo é um perceptron multicamadas do tipo que o agente executa: camadas densas com unidades ocultas `relu` ou `tanh` e uma saída com uma sigmoide, entre 0 e 1. Ele é treinado com a entropia cruzada da saída contra o rótulo, ponderada para que as duas classes contem o mesmo, porque os incidentes são janelas raras. Uma penalidade L2 age sobre os pesos, o otimizador é o Adam sobre minibatches embaralhados, e o treinamento para quando a perda de validação não melhora por `--patience` épocas. Ele guarda os pesos da melhor época. A seed fixa os pesos iniciais e o embaralhamento, de modo que os mesmos dados e opções dão o mesmo pacote.

Os pesos são arredondados para `f32` antes de qualquer medição, porque essa é a precisão do arquivo e do agente. Os números do relatório são os do modelo arredondado.

A pontuação é um ranking das janelas. Ela não é uma probabilidade e não é calibrada: só os pesos das classes já a deslocariam. O agente a compara com os dois limiares e a publica como a série `model.score`, e em nenhum lugar a chama de probabilidade.

## Limiares {#thresholds}

Os limiares de aviso e crítico vêm das pontuações que o modelo treinado dá às janelas de validação que não são positivas. Um limiar é a menor pontuação, arredondada para cima em seis casas decimais, que no máximo `floor(rate × N)` dessas `N` janelas atingem. `--warning-rate` e `--critical-rate` definem as taxas, 1% e 0,1% por padrão, e o limiar crítico nunca fica abaixo do limiar de aviso. Um limiar também nunca fica abaixo do seu piso, `--warning-floor` e `--critical-floor`, 0,5 e 0,9 por padrão. Os pesos das classes deixam a perda equilibrada, então 0,5 é a pontuação em que a rede não pende para nenhuma das classes. Quando um modelo separa quase perfeitamente as janelas de validação, as janelas que não são positivas pontuam perto de zero, as taxas colocam os limiares dentro desse ruído, e uma execução nova ou um host novo os cruza sem motivo; o piso mantém um limiar onde a rede precisa pender para uma falha.

Isso transforma uma tolerância a janelas falsas em um número. Não a transforma em uma taxa de alarmes falsos do agente, porque o agente só emite um achado depois de rodadas consecutivas. O [relatório](#the-report) reproduz essa regra para estimar os alarmes falsos por hora. As execuções de validação também decidem quando o treinamento para, então os seus números favorecem o modelo, e a divisão de teste é a que deve ser lida.

## O relatório {#the-report}

O `report.json` e a tabela que o comando imprime trazem, para as divisões de treinamento, validação e teste:

| Número | Significado |
| --- | --- |
| AUC e precisão média | Quão bem as pontuações colocam as janelas positivas acima das demais. Indisponível quando uma divisão tem janelas de apenas uma classe. |
| Recall, taxa de falsos positivos e precisão, nos limiares de aviso e crítico | Contagens de janelas, em uma matriz de confusão. |
| Episódios falsos por hora | A histerese do agente aplicada às pontuações de cada execução em ordem: um alarme começa depois de duas janelas consecutivas iguais ou acima do limiar de aviso e termina depois de três abaixo dele. Um episódio sem nenhuma janela positiva é falso, e a contagem é dividida pelas horas de janelas que não são positivas. |
| Eventos detectados | Um evento é um trecho ininterrupto de janelas positivas. Ele é detectado quando um episódio de alarme se sobrepõe a ele. |
| Atraso | O tempo desde a primeira janela positiva de um evento detectado até o início do alarme, em segundos, como mediana. Zero significa que o alarme já estava ativo. |

Dois baselines que não precisam de treinamento são pontuados nas mesmas janelas: o último valor da feature de baseline e a sua tendência estendida por uma janela. Se um valor alto ou um baixo conta como problema é decidido na divisão de treinamento, de modo que um baseline não é penalizado por apontar na direção errada. Eles são uma primeira régua. Um modelo que não supera o melhor dos dois por 0,01 de AUC na divisão de teste não deve ser distribuído, e a margem é uma regra prática desta ferramenta. A régua real do [ADR 0006](adr/0006-ship-small-models-with-the-install.md) são os observadores estatísticos do agente, que este relatório não executa. Para medir contra ela, reproduza as execuções de teste com o pacote e sem ele, e entregue os dois arquivos de alertas de cada execução ao [`sysora-ml compare`](evaluation.md#comparing-two-detectors).

`n/a` marca um número que não pode ser calculado naquela divisão, e é `null` no JSON. Nunca é zero. O JSON também registra as bibliotecas usadas, as opções, a regra do rótulo e, para cada execução, a sua divisão e as suas contagens de rodadas, janelas prontas, janelas sem rótulo, positivas e negativas. Ele não nomeia nenhum host: registra apenas de quantos hosts vieram os traces, quando eles informam.

O comando acrescenta um aviso nestes casos:

- sempre, de que o modelo só vale no intervalo dos seus dados de treinamento, o que o manifesto registra e o agente impõe;
- os traces vêm de menos de cinco hosts, quando nomeiam o seu host;
- a divisão de validação ou a de teste tem menos de cinco execuções, o que é pouco demais para um intervalo em qualquer número;
- a divisão de validação ou a de teste tem menos de cinco eventos, de modo que a taxa de detecção se apoia em pouquíssimos casos;
- o modelo não supera o melhor baseline na divisão de teste por 0,01 de AUC.

## O que o pipeline não mostra {#what-the-pipeline-does-not-show}

- **Um ritmo diferente é recusado, não adaptado.** Um modelo treinado a um segundo vê um sinal diferente a dez. O pacote registra `interval_ms` e o agente rejeita o modelo quando `agent.interval` é outro número de milissegundos, de modo que um pacote treinado com traces do Lab a um segundo não carrega em um agente que coleta amostras a cada dez segundos. Nada reamostra os dados: para usar um modelo em outro intervalo, grave traces nesse intervalo e treine de novo. Um agente compilado antes de a chave existir a ignora e carrega o modelo.
- **Comportamento no agente.** O modelo é treinado em `f64` e armazenado em `f32`, e o agente calcula em `f32`. Um teste de contrato faz o carregador em Rust e o lado Python concordarem dentro de `1e-5` em um pacote fixo. A construção das janelas tem o seu próprio teste de contrato, descrito em [Janelas](#windows). Nenhum dos dois testes roda em cada pacote treinado. Para conferir um, reproduza, no agente, um trace reservado com o pacote instalado, como em [Uma primeira execução](#a-first-run), e compare.
- **O replay dos alarmes é uma estimativa.** Ele aplica a histerese do agente e nada mais. Deixa de fora os outros observadores, as regras e o agrupamento de achados em incidentes.
- **Poucas execuções e um só host.** Uma divisão com poucas execuções dá números sem intervalo, e um host não diz nada sobre outro. O `sysora-ml evaluate` calcula intervalos bootstrap para um detector sobre execuções, e o relatório de treinamento não.
- **Falhas injetadas.** Os scripts do Lab injetam quatro falhas: uma CPU saturada, um limite de memória em um cgroup, um vazamento de memória e um disco saturado. Um modelo treinado com elas reconhece essas, e nada aqui diz como ele se comporta diante de um vazamento real, de um vizinho barulhento ou de um disco com defeito.
- **Sem comparação com os observadores estatísticos do agente.** Os baselines do relatório são um limiar e uma tendência sobre uma série. Os baselines do [experimento E0](research-plan.md#e0-recorder-replay-and-baselines) executam os detectores do próprio agente, e um modelo precisa superá-los antes de ser distribuído.

## Uma primeira execução {#a-first-run}

Foram usadas as 13 execuções de uma campanha do Lab: 5 com uma saturação de CPU de 90 segundos, 5 com um limite de memória em um cgroup e 3 sem falha. Elas foram gravadas a um segundo em uma estação de trabalho que estava em uso, com os [scripts do Lab](evaluation.md#running-a-campaign), e cada uma tem de 301 a 304 rodadas. O rótulo é a falha de CPU, então as únicas janelas positivas estão nas 5 execuções de saturação.

```console
$ sysora-ml train --runs runs --out model \
    --id nano-cpu-lab --domain cpu --license Apache-2.0 \
    --feature cpu.usage_percent \
    --feature 'pressure.some_avg10{resource="cpu"}' \
    --window 15 --label faults --hidden 8 --seed 1
```

```text
model nano-cpu-lab  domain cpu  window 15 x 2 features at 1 s  257 parameters
label: a fault of cpu is active, from its onset to its end
trained 300 epochs, best 292
thresholds: warning 0.039708, critical 0.289702

split       runs  windows positive     AUC      AP  recall  false/h  events  delay s
train          7     1690      270   1.000   1.000   1.000     0.00     3/3      1.0
validation     3      759       90   1.000   1.000   1.000     5.38     1/1      1.0
test           3      759       90   1.000   1.000   1.000    21.52     1/1      1.0
baseline on test, last value: AUC 1.000
baseline on test, trend extended over one window: AUC 0.995
```

Vieram em seguida os sete avisos do relatório: um host, divisões de três execuções, um evento em cada uma das divisões de validação e de teste, o intervalo, e que o modelo não supera o melhor baseline. O que a execução mostra:

- **A cadeia funciona.** O trace virou um pacote de 1,2 KiB que o `sysora models verify` aceitou e o `sysora models list` carregou.
- **O agente e o código de treinamento concordam.** Cada uma das 13 execuções foi reproduzida com o `sysora replay` com o pacote instalado, e as rodadas em que o achado do modelo foi emitido e encerrado foram comparadas com a regra de alarme do relatório aplicada a pontuações calculadas em Python a partir dos pesos do pacote. As 13 execuções deram as mesmas rodadas, entre elas execuções sem nenhum alarme e uma execução com quatro episódios. Na execução reservada `cpu-burn-4`, as três pontuações que o agente publicou diferem das pontuações em Python por menos de 4e-8. A comparação foi feita à mão, com scripts que não estão no repositório. Ela verifica que duas implementações concordam, em execuções que incluem as de treinamento, e não diz nada sobre quão bem o modelo generaliza.
- **O modelo não é melhor que um limiar.** O último valor de CPU, sozinho, ordena as janelas de teste com uma AUC de 1,000, como o modelo faz. Uma CPU saturada é fácil de ver, então este pacote é uma demonstração do pipeline e não um candidato a ser distribuído.
- **Os limiares não se transferiram.** Eles vêm de três execuções de validação em que a CPU estava tranquila, então o limiar de aviso é 0,04. Na divisão de teste, o replay conta 21,5 episódios falsos por hora, quatro episódios em 0,19 hora de janelas que não são positivas, todos em `memory-cgroup-1`, uma execução em que a CPU do host chegou a 75% sem nenhuma falha de CPU injetada. Uma taxa de 1% das janelas de validação não é uma taxa de alarmes falsos em um host ocupado por outros motivos, e divisões de três execuções não podem dizer mais que isso.

## Depois do treinamento {#after-training}

```console
$ python -m sysora_ml verify model/pack
$ sysora models install model/pack
```

O `sysora models install` verifica o pacote de novo, o copia para `models.dir` e imprime quais modelos carregam dentro do orçamento de memória. Depois reinicie o agente, como descreve [Instalar um pacote de modelos](deployment.md#installing-a-model-pack).

Para ver o que o agente fará com um pacote antes de ele rodar ao vivo, reproduza com ele um trace reservado e leia os achados do observador de modelos:

```console
$ cat replay.toml
[models]
enabled = true
dir = "model/pack"
$ sysora replay runs/cpu-burn-4/trace.jsonl --config replay.toml --format json | grep '"observer":"model"'
```

Guarde o relatório junto com o pacote. Um pacote que você treina é seu para licenciar e publicar. Os únicos pesos no repositório são os do `sysora-trained`, em `models/`.
