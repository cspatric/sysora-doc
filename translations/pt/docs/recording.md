# Gravação e replay {#recording-and-replay}

O gravador escreve em um arquivo a entrada da análise de cada rodada. O `sysora replay` alimenta de novo os mesmos observadores com esse arquivo e imprime o que eles teriam relatado. Toda afirmação posterior do [plano de pesquisa](research-plan.md), sobre um detector, um baseline ou um modelo, precisa ser conferida com dados que alguém possa executar de novo, e é daqui que esses dados vêm. Esta página descreve o que existe. É o [experimento E0](research-plan.md#e0-recorder-replay-and-baselines) com a primeira parte construída.

## O que um trace guarda {#what-a-trace-holds}

Um trace guarda, para cada rodada, as amostras que os coletores e os sinais vitais do próprio agente colocam no armazenamento de séries, e as interrupções de série que os coletores relataram, como um contador que foi reiniciado. As amostras incluem as séries `agent.*` do próprio agente, porque elas também são entradas das regras. A série `model.score`, que os observadores de modelos publicam, também vai para o armazenamento, mas não é gravada: um replay a calcula de novo a partir das amostras.

Ele não guarda os registros. Os sinks os escrevem, e um replay os produz de novo. Também não guarda os arquivos brutos de `/proc`, então um replay não consegue testar uma mudança em um coletor. Ele testa tudo o que vem depois dos coletores: as regras, os detectores, o agrupamento de incidentes e o pacote de modelos.

Um trace ainda não tem eventos de entidade, porque o agente não coleta nenhum.

## Ativando o gravador {#turning-it-on}

O gravador vem desativado por padrão. Adicione uma tabela `recorder` ao `sysora.toml`:

```toml
[recorder]
enabled = true
path = "/var/lib/sysora/trace.jsonl"
max_bytes = 67108864
keep = 3
```

As chaves estão na [referência de configuração](configuration.md#recorder). Cada execução começa um arquivo novo, e o arquivo da execução anterior é rotacionado para `trace.jsonl.1`. O `sysora status` mostra as rodadas escritas, o tamanho e os erros.

Quando o gravador não consegue escrever, a falha é contada, registrada uma vez no log e a escrita é tentada de novo na rodada seguinte. Ele nunca para o agente.

### Quanto custa {#what-it-costs}

| O quê | Medido | Condições |
| --- | --- | --- |
| Tempo para codificar e escrever uma rodada | 23 microssegundos | 150 séries, build de release, uma máquina de desenvolvimento. No intervalo padrão de 10 segundos, isso dá 0,0002% de um núcleo |
| Tamanho de uma rodada | 2,2 kilobytes em uma execução real, 2,8 na sintética | 130 séries em um host real, 150 na sintética |
| Tamanho por dia no intervalo padrão | cerca de 19 megabytes | 8640 rodadas de 2,2 kilobytes. Os limites padrão guardam até 256 megabytes, o que dá entre 10 e 14 dias, conforme o quão cheio esteja o arquivo atual |

Duas execuções do agente de 60 rodadas com intervalo de um segundo, uma com o gravador e outra sem, usaram 0,22 e 0,20 segundos de CPU e um pico de 5,8 e 5,9 MiB de memória residente. O relógio avança em centésimos de segundo e as execuções são curtas, então leia isso como "nenhuma diferença que esta medição consiga ver". A meta de 0,1% de um núcleo e 4 MiB está, portanto, cumprida quanto ao tempo, com folga, e não foi verificada quanto à memória com uma medição que pudesse mostrar algumas centenas de kilobytes.

A verificação de tempo é um teste ignorado: `cargo test --release -p sysora-agent --test recorder_cost -- --ignored --nocapture`.

### Privacidade {#privacy}

Um trace guarda os valores dos rótulos de toda série: pontos de montagem, nomes de dispositivos, interfaces de rede, caminhos de cgroup e os atributos de recurso do host, entre eles o seu nome. Trate um trace como um log. Revise-o antes de compartilhá-lo.

## Executando o replay {#replaying}

```text
sysora replay /var/lib/sysora/trace.jsonl
```

O comando monta um agente a partir da configuração, entrega a ele cada rodada do trace e imprime os achados e os eventos de incidente. A saída fica assim:

```text
TIME                  RECORD    PHASE   SEVERITY  DOMAIN   WHAT                     SUMMARY
2026-12-14 13:31:34Z  finding   raised  critical  storage  storage.filesystem_full  Filesystem is nearly full: fs.used_percent{device="/dev/sda1",fstype="ext4",mount="/data"} is 99.69 (above 95)
2026-12-14 13:31:34Z  incident  opened  critical  storage  storage-1797255094909    1 active findings

replayed 61 rounds from 2026-12-14 13:31:32Z to 2026-12-14 13:32:32Z
1 findings, 1 incident events, 0 series interruptions
```

Com `--format json`, os registros vão para o stdout como as linhas JSON que um sink escreve, e o resumo vai para o stderr, para que a saída possa ser usada em um pipe.

- **A configuração decide o que é detectado.** Faça o replay do mesmo trace com outro conjunto de regras, outros limiares ou outro pacote de modelos para compará-los. As regras padrão de uma versão mais nova podem dar outra resposta em um trace antigo, e é justamente essa a ideia.
- **O trace decide o resto.** O replay toma do cabeçalho do trace o identificador de boot, a hora de início, o recurso e o intervalo. Ele usa esse intervalo, porque um limite de atualidade de um intervalo e meio significa outra coisa com 60 segundos do que com um.
- **A configuração é validada com o intervalo do trace.** O replay define `agent.interval` com o intervalo do cabeçalho e só então valida a configuração, de modo que `store.stale_after` precisa ser de pelo menos três vezes esse intervalo. O `sysora config check` não tem como saber o intervalo de um trace. Um trace gravado com intervalo de 5 minutos não passa por replay com o `store.stale_after` padrão de 10 minutos: o comando termina com o código de saída 1 e a mensagem `store.stale_after must be at least three times agent.interval`. Aumente `store.stale_after` no arquivo que você passa a `--config`.
- **As métricas do host não são lidas.** Um replay não executa nenhum coletor nem abre nenhum arquivo de métricas. Ele ainda detecta o ambiente, como um agente em execução faz, a partir de alguns arquivos locais e variáveis de ambiente, e o resultado não entra na sua saída, porque o recurso vem do trace. Ele carrega o pacote de modelos de `models.dir` quando `models.enabled` é true, então o pacote da máquina que faz o replay participa da análise. Ele não escreve em nenhum sink configurado, nem em arquivo de status, nem em trace, e por isso é seguro na máquina que está gravando.

O `sysora trace FILE` imprime o cabeçalho e conta as rodadas, as séries, os valores e as interrupções de um trace, e avisa se o arquivo termina em uma linha truncada:

```text
trace          trace.jsonl
schema         1
written by     sysora 0.1.0-dev
run            1a274c05aad-1eedf-0, started 2026-12-14 13:31:32Z
interval       1s
rounds         61 from 2026-12-14 13:31:32Z to 2026-12-14 13:32:32Z
series         130
values         7736
interruptions  0
resource       host.name = node-1
resource       service.name = sysora-agent
resource       service.version = 0.1.0-dev
```

Em Rust, `sysora_agent::replay(config, reader, sink)` faz o mesmo, e `Agent::replay` entrega uma rodada de cada vez.

### O que é garantido {#what-is-guaranteed}

Um trace reproduzido com a configuração com que foi gravado gera os registros que o agente em execução produziu: os mesmos achados, os mesmos incidentes, o mesmo identificador de boot e os mesmos números de sequência. Fazer o replay de um trace três vezes gera uma saída idêntica byte a byte. Ambas as garantias são testes: `replaying_a_recorded_run_reproduces_its_records_exactly` e `replaying_three_times_gives_byte_identical_output` em `crates/agent/tests/recording.rs`.

A garantia vale porque a análise depende apenas das amostras, dos horários e da configuração. Ela deixaria de valer se um observador lesse o relógio ou uma fonte aleatória, e são os testes que pegariam isso.

## O formato {#the-format}

Um trace é formado por linhas JSON. Existem três tipos de linha, distinguidos pelo campo `trace`.

```json
{"trace":"header","schema":1,"version":"0.1.0-dev","boot_id":"1a274c05aad-1eedf-0","started_at":1797255092910,"interval_ms":1000,"resource":{"host.name":"node-1","service.name":"sysora-agent","service.version":"0.1.0-dev"}}
{"trace":"series","id":0,"metric":"mem.used_percent","unit":"percent","kind":"gauge","labels":{}}
{"trace":"series","id":1,"metric":"fs.used_percent","unit":"percent","kind":"gauge","labels":{"device":"/dev/sda1","fstype":"ext4","mount":"/"}}
{"trace":"tick","at":1797255092910,"values":[[0,41.5],[1,97.35]]}
{"trace":"tick","at":1797255093910,"values":[[0,41.6],[1,97.35]],"interruptions":[{"metric":"net.rx_bytes_per_second","labels":{"interface":"eth0"},"reason":"counter_reset"}]}
```

- **Cabeçalho.** A primeira linha de todo arquivo: a versão do esquema, a versão do agente, o identificador de boot, a hora de início em milissegundos Unix, o intervalo em milissegundos e o recurso.
- **Série.** Declara uma série uma vez e lhe dá um número. Um tick se refere às séries pelo número. É isso que mantém uma rodada em cerca de dois kilobytes: sem isso, cada valor repetiria o nome, a unidade e os rótulos. Uma série que só aparece mais tarde é declarada logo antes do tick que a usa.
- **Tick.** Um por rodada. `at` é a hora da rodada em milissegundos Unix, e todo valor dentro dele leva essa hora. `values` é uma lista de pares `[series, value]`. `interruptions` só está presente quando a rodada teve alguma, e identifica a série pela métrica e pelos rótulos, porque uma série interrompida pode não ter valor naquela rodada.

Algumas regras sustentam o formato:

- Um arquivo é um **segmento**: as rodadas de uma execução, começando por um cabeçalho. Quando um arquivo passaria de `max_bytes`, o gravador o rotaciona e começa o próximo com um novo cabeçalho e novas declarações de série, de modo que qualquer arquivo possa passar por replay sozinho, a partir de um armazenamento vazio. Uma nova execução sempre começa um arquivo novo.
- Um valor que não é finito não é escrito. A contagem de valores ignorados está no status. O armazenamento também o teria recusado.
- Um dicionário com mais de 65.536 séries é declarado de novo a partir do número 0. Um leitor trata uma linha de série com um número já conhecido como uma redefinição.
- Valores de ponto flutuante são escritos na sua forma exata mais curta, de modo que um valor é lido de volta com os mesmos 64 bits.
- Um leitor recusa um esquema que não conhece, um número de série não declarado e um segundo cabeçalho no mesmo arquivo, e indica a linha de um registro danificado. Ele aceita uma última linha cortada, que é o que um crash ou um kill deixa, e avisa disso.

Ler um trace a partir do Python, por exemplo para o treinamento, não exige nada além da biblioteca padrão:

```python
import json

series = {}
rounds = []
with open("trace.jsonl") as handle:
    header = json.loads(handle.readline())
    for line in handle:
        entry = json.loads(line)
        if entry["trace"] == "series":
            series[entry["id"]] = (entry["metric"], tuple(sorted(entry["labels"].items())))
        elif entry["trace"] == "tick":
            rounds.append((entry["at"], {series[i]: v for i, v in entry["values"]}))
```

A decisão e as alternativas estão no [ADR 0016](adr/0016-traces-as-the-input-of-the-analysis.md).

## O que não foi construído {#what-is-not-built}

O gravador e o replay são a primeira parte do M8a. Ainda faltam estes itens:

- o baseline B2 do [experimento E0](research-plan.md#e0-recorder-replay-and-baselines). O B0 é o `sysora replay` com `[models] enabled = false`, porque, de outro modo, um replay também executa o pacote que a instalação traz, e o B1 e o código das métricas estão no `sysora-ml` ([avaliando um detector](evaluation.md));
- o runner do Lab para o catálogo de falhas, do qual quatro falhas têm scripts, e o gerador de relatórios;
- eventos de entidade no trace, que aguardam a camada de entidades;
- compressão dos arquivos rotacionados, e a assinatura ou o hash de um trace;
- uma medição da velocidade do replay em um trace de vários dias, e da memória do gravador com uma ferramenta capaz de enxergar algumas centenas de kilobytes.

O gravador escreveu os traces das campanhas do Lab, sob falhas injetadas: execuções de cerca de cinco minutos com intervalo de um segundo em um laptop, e 80 execuções de 14 minutos com intervalo de dez segundos em quatro máquinas virtuais. Ele não rodou por dias, e um disco cheio é coberto apenas pelo teste que escreve em `/dev/full`.
