# Avaliando um detector {#evaluating-a-detector}

`sysora-ml evaluate` pontua os alertas de um detector em uma execução gravada. É a metade de medição do [experimento E0](research-plan.md#e0-recorder-replay-and-baselines): o [gravador](recording.md) fornece os dados, e esta página diz como um resultado é calculado. O código fica em `ml/src/sysora_ml/evaluation/` e não tem dependências fora da biblioteca padrão.

## O que é uma execução {#what-a-run-is}

Uma execução consiste em três arquivos:

| Arquivo | Feito por | Contém |
| --- | --- | --- |
| Trace | `sysora` com o gravador ligado | As amostras de cada rodada |
| Linha do tempo | Uma pessoa, ou `scripts/lab-run.sh` | As falhas que foram injetadas, com seu início, fim e tolerância |
| Alertas | `sysora replay --format json`, ou um baseline | Os achados que um detector disparou sobre o trace |

A linha do tempo é o ground truth, e nada aqui a infere. `scripts/lab-run.sh` a escreve para as quatro falhas que injeta, `cpu-burn`, `memory-cgroup`, `memory-leak` e `io-saturation`. Para qualquer outra falha, ela é escrita à mão, a partir do que um operador fez no host.

```toml
schema = 1

[tolerance]
before_seconds = 30
after_seconds = 120

[[fault]]
id = "fill-1"
mechanism = "disk_fill"
onset = 2026-12-14T13:40:00Z
end = 2026-12-14T13:55:00Z
domains = ["storage"]
entities = ['fs.used_percent{mount="/data"}']

[[fault]]
id = "leak-1"
onset = 1797255900000
end = 1797256500000
before_seconds = 0
```

Um host pode ter um problema real que ninguém injetou, como um sistema de arquivos quase cheio. Um detector que o reporta está certo, e contá-lo como alarme falso o puniria por isso. Uma `[[condition]]` identifica um alerta assim por domínio, por métrica ou por ambos, e opcionalmente por um intervalo de tempo, e o alerta passa a ser ignorado: ele não é contado como relevante, como espúrio nem como não atribuído, e o relatório o conta à parte. Uma condição que não nomeia nem um domínio nem uma métrica é recusada, porque esconderia todos os alertas. Um alerta que corresponde a uma condição é ignorado mesmo dentro de uma janela de falha, então uma condição conhecida nunca conta como detectar uma falha injetada.

```toml
[[condition]]
id = "storage-full-before-the-run"
domains = ["storage"]
metrics = ["fs.used_percent"]
```

Os instantes são milissegundos unix ou datas com fuso horário. Uma data sem fuso é recusada, porque pode ser lida de duas maneiras. A tolerância é a janela antes do início e depois do fim em que um alerta ainda conta, porque um efeito pode preceder a sua causa ou vir depois dela com atraso. As janelas fazem parte do benchmark e são versionadas com ele. `domains` limita quais alertas contam como relevantes, e uma lista vazia admite qualquer domínio.

## Fazendo uma execução {#making-a-run}

`scripts/lab-run.sh` faz uma execução com uma causa conhecida na máquina em que roda. Ele inicia o agente com o gravador ligado, com intervalo de um segundo, a menos que `SYSORA_LAB_INTERVAL` indique outro número de segundos, de 1 a 60, espera um período inicial tranquilo, injeta uma falha, espera de novo e então escreve a linha do tempo e os alertas do replay ao lado do trace:

```console
$ scripts/lab-run.sh target/release/sysora cpu-burn runs/cpu-burn-1 120 90 90
```

Os argumentos depois do diretório de saída são o período inicial, a falha e o período final, em segundos. Sem eles, seguem o intervalo, de modo que uma janela de modelo de 30 pontos esteja pronta antes do início: 36, 30 e 18 intervalos, e nunca menos de 120, 90 e 90 segundos. A um segundo isso dá 120, 90 e 90, e a dez segundos 360, 300 e 180. Um modelo só é válido no intervalo dos seus dados de treinamento, então grave no intervalo em que o agente vai rodar, que é de dez segundos por padrão, e não reamostre um trace. As falhas são pequenas de propósito, porque o script roda em um host real:

| Falha | O que faz | Domínio de um alerta relevante |
| --- | --- | --- |
| `cpu-burn` | Três loops ocupados por núcleo, na prioridade mais baixa | `cpu` |
| `memory-cgroup` | Um serviço sob um limite de 256 MiB que enche 240 MiB de tmpfs, de modo que só o serviço fica sob pressão | `container` |
| `memory-leak` | Um serviço que enche o tmpfs em passos iguais a cada segundo durante toda a falha, até que a memória usada do host tenha crescido em `SYSORA_LAB_LEAK_PERCENT` por cento do total, 40 por padrão e no máximo 70, e a libera no fim. O tamanho também é mantido abaixo da memória livre menos uma reserva de um décimo do total e de pelo menos 2 GiB, e abaixo do espaço livre de `/dev/shm`. O serviço não tem swap e tem um limite de memória desse tamanho, e para de crescer enquanto a memória disponível estiver abaixo da reserva | `memory` |
| `io-saturation` | Quatro leitores de um arquivo de 2 GiB com I/O direto, escrito antes de o agente iniciar, e um escritor de pequenas escritas síncronas que para depois de `SYSORA_LAB_IO_WRITE_MIB` MiB, 2048 por padrão. Os dois arquivos ficam no diretório da execução e são removidos no fim | `storage` |
| `none` | Nada, para uma execução sem falha | nenhum |

O início e o fim vêm do relógio no momento da injeção, e a tolerância é de 15 segundos antes e 120 segundos depois, porque a média de carga demora a reagir a uma rajada, ou de 2 e 12 intervalos quando estes forem mais longos. `memory-leak` e `io-saturation` também deixam `fault-size-mib`, a memória para a qual o vazamento foi dimensionado ou o teto de bytes escritos. `SYSORA_LAB_CONDITIONS` indica um arquivo de tabelas `[[condition]]` a acrescentar à linha do tempo, e um valor que não é um arquivo legível é recusado com código de saída 2 antes de qualquer coisa começar. A falha é interrompida e o seu arquivo é removido quando o script termina, inclusive em caso de erro.

Este não é o catálogo de falhas do plano de pesquisa. Ele tem quatro falhas e nenhuma de preenchimento de disco, de rede ou de processos, que exigem mais cuidado em um host que não é descartável. Uma execução de `io-saturation` escreve no disco cerca de 2 GiB mais o seu teto de escrita, o que consome a vida útil de um SSD.

## Executando uma campanha {#running-a-campaign}

`scripts/lab-campaign.sh` repete o `lab-run.sh` para uma lista de falhas e um número de execuções sem falha, de modo que um detector seja pontuado em execuções suficientes para obter um intervalo:

```console
$ scripts/lab-campaign.sh target/release/sysora runs
```

Os argumentos são o binário e o diretório de saída, e depois as execuções por falha e as execuções sem falha, cujos padrões são 5 e 3. Cada contagem é um inteiro de 0 a 9999, e as duas não podem ser zero ao mesmo tempo. Cinco é o menor número de execuções para o qual o relatório dá um intervalo. `scripts/lab-campaign.sh target/release/sysora runs 8 4` faz 20 execuções. O script se recusa a iniciar, com código de saída 2, quando o diretório de saída existe e não está vazio, de modo que uma campanha nunca sobrescreve outra, quando o binário não é um arquivo executável, quando o `lab-run.sh` não é um arquivo executável ao lado do script e quando `SYSORA_LAB_CONDITIONS` indica um arquivo que não pode ser lido, como o `lab-run.sh` também faz.

`SYSORA_LAB_FAULTS` indica as falhas, separadas por espaços, e o seu padrão é `cpu-burn memory-cgroup`. Um nome que o `lab-run.sh` não injeta é recusado com código de saída 2. `SYSORA_LAB_INTERVAL` define o intervalo de cada execução e é recusado do mesmo modo fora de 1 a 60. As execuções seguem uma ordem fixa: para cada número a partir de 1, as falhas na ordem dada e, por último, as execuções sem falha. Cada uma tem o seu próprio diretório, `<fault>-<number>`, com os arquivos que o `lab-run.sh` escreve, e a campanha não acrescenta mais nada:

```text
runs/
  cpu-burn-1/
  memory-cgroup-1/
  cpu-burn-2/
  memory-cgroup-2/
  ...
  none-1/
  none-2/
  none-3/
```

Um diretório contém `sysora.toml`, `trace.jsonl`, `agent.log`, `timeline.toml`, `alerts.jsonl` e `replay.log`, e uma execução de `memory-cgroup` também deixa `onset` e `end`. Pontue a campanha dando ao `sysora-ml evaluate` um `--run` para cada diretório, como em [Como executar](#running-it). `SYSORA_LAB_CONDITIONS` vale para todas as execuções, então as mesmas condições conhecidas são acrescentadas a cada linha do tempo.

O período inicial, a falha e o período final são os que o `lab-run.sh` deriva do intervalo: 120, 90 e 90 segundos a um segundo, os valores do exemplo acima, e 360, 300 e 180 a dez segundos. O script imprime uma linha quando cada execução começa e termina e um resumo no fim. Uma execução com falha não interrompe a campanha: o script roda as demais, lista as execuções que falharam e termina com código 1. Uma interrupção, Ctrl-C ou SIGTERM, encerra a execução em andamento, que faz a própria limpeza, não inicia nenhuma outra e termina com 130 ou 143. A duração é:

```text
(faults * runs_per_fault + fault_free_runs) * (lead + fault + tail + start_up)
```

A inicialização é o punhado de segundos que uma execução gasta fora das três fases: a falha `memory-cgroup` espera 3 segundos a mais que as outras, e o agente precisa iniciar e o trace passar pelo replay. Com os padrões, são 13 execuções de 300 segundos mais a inicialização, cerca de 65 minutos. Deixe o host em paz durante esse tempo, porque o período inicial precisa ser tranquilo e as falhas o sobrecarregam. Em um notebook, mantenha-o ligado na tomada e impeça que ele entre em suspensão, por exemplo com `systemd-inhibit --what=sleep:idle:handle-lid-switch scripts/lab-campaign.sh ...`.

**Verify.** `memory-leak` e `io-saturation` foram executados uma vez cada, à mão, em um notebook, a um segundo, com fases de 20, 30 e 20 segundos. O vazamento cresceu 4,7 GiB e liberou a memória, e a falha de I/O elevou a pressão de I/O a 65% ao longo de dez segundos e escreveu cerca de 2,5 GB com um teto de escrita de 256 MiB. Nenhuma das duas deixou serviço nem arquivo para trás. As recusas de um intervalo inválido e de uma falha desconhecida foram exercitadas à mão. A dez segundos, o `lab-run.sh` fez então as 80 execuções do [pacote `sysora-trained`](../models/sysora-trained/README.md#data) em quatro máquinas virtuais, 20 de cada uma de `memory-leak`, `io-saturation` e `cpu-burn` e 20 sem falha, conduzidas por um script fora do repositório e não pelo `lab-campaign.sh`.

## O que é contado {#what-is-counted}

Um alerta é um achado na fase `raised`. Atualizações, encerramentos e incidentes não são alertas, então um episódio conta uma vez.

Cada alerta é uma de três coisas:

- **Relevante**, quando cai na janela de uma falha que admite o seu domínio.
- **Não atribuído**, quando cai em uma janela que não admite o seu domínio.
- **Espúrio**, quando não cai em nenhuma janela.

Um alerta que corresponde a uma condição conhecida não é nenhuma dessas coisas.

| Métrica | Definição |
| --- | --- |
| Recall | Falhas com pelo menos um alerta relevante, divididas por todas as falhas |
| Precisão | Alertas relevantes divididos por todos os alertas. Um alerta não atribuído conta contra ela |
| Alarmes falsos por dia | Alertas espúrios divididos pelos dias que nenhuma janela cobre. As janelas que se sobrepõem são unidas antes |
| Atraso de detecção | Tempo do início até o primeiro alerta relevante. É negativo para um alerta dentro da tolerância anterior ao início. O relatório informa a mediana |

Pontuações com ajuste por ponto não são usadas, porque premiam um detector por um único acerto dentro de um evento longo ([Kim et al.](https://arxiv.org/abs/2109.05257)). Um alerta fora do período coberto pelo trace é um erro, pois significa que os alertas pertencem a outra execução.

## O que nunca é mostrado como número {#what-is-never-shown-as-a-number}

Um valor que não pode ser calculado é impresso como `unavailable`, com o motivo. Nunca é zero. O recall precisa de falhas, a precisão precisa de alertas, os alarmes falsos precisam de tempo que nenhuma janela cobre, e o atraso precisa de uma falha detectada.

Os intervalos são um bootstrap com seed sobre as execuções, a 95%, e exigem pelo menos cinco execuções, como o [protocolo estatístico](research-plan.md#statistical-protocol) requer. Com menos, o relatório imprime o valor e diz por que não há intervalo. A comparação de dois detectores nas mesmas execuções é a `paired_difference`, que reamostra juntas as execuções dos dois.

## Como executar {#running-it}

```console
$ sysora replay --format json /var/lib/sysora/trace.jsonl > alerts.jsonl
$ sysora-ml evaluate --run trace.jsonl timeline.toml alerts.jsonl
```

```text
detector              alerts
runs                  1
faults                1 detected of 1
alerts                2 (2 relevant, 0 unattributed, 0 outside every window; 0 more ignored as known conditions)
fault-free time       0.000 days
recall                1.000  (no interval: an interval needs at least 5 runs and there are 1)
precision             1.000  (no interval: an interval needs at least 5 runs and there are 1)
false alarms per day  unavailable (the faults cover the whole trace)
median delay          2.0 s  (no interval: an interval needs at least 5 runs and there are 1)
```

Essa saída vem de um trace real de 61 segundos de um host cujos dois sistemas de arquivos estavam quase cheios, pontuado contra uma falha escrita para cobrir o trace inteiro. Ela mostra o formato do relatório e não diz nada sobre quão bom é o detector.

Repita `--run` para cada execução. `--format json` imprime os mesmos números para outra ferramenta, e `--seed` muda o bootstrap. O código de saída é 2 para uma entrada que não pode ser lida.

### Comparando dois detectores {#comparing-two-detectors}

`compare` pontua os alertas de uma execução e de um baseline nas mesmas execuções e imprime as duas tabelas com a diferença, pareada por execução:

```console
$ sysora-ml compare --run trace.jsonl timeline.toml alerts.jsonl
```

Com um quarto arquivo, o segundo detector passa a ser esses alertas e não um baseline, de modo que duas configurações do agente são comparadas nas mesmas execuções, como o agente com um pacote de modelos e sem ele:

```console
$ sysora-ml compare --run trace.jsonl timeline.toml with-pack.jsonl without-pack.jsonl
```

Todas as execuções fornecem os segundos alertas ou nenhuma fornece, e `--baseline`, cujo padrão é `b1`, não se aplica quando eles são fornecidos. Qualquer um dos dois erros é recusado com código de saída 2.

A diferença é o primeiro detector menos o segundo. O seu intervalo reamostra juntas as execuções dos dois detectores, de modo que uma execução difícil para um é difícil para o outro, e exige pelo menos cinco execuções. Uma estatística que um dos lados não consegue calcular não tem diferença, e o relatório diz por quê.

### Baseline B1 {#baseline-b1}

`--baseline b1` gera os alertas a partir do trace e não recebe arquivo de alertas:

```console
$ sysora-ml evaluate --baseline b1 --run trace.jsonl timeline.toml
```

B1 é o z-score robusto do [plano de pesquisa](research-plan.md#baselines): a mediana e o desvio absoluto mediano de uma janela retrospectiva de cada série, e um alerta após três leituras consecutivas a mais de seis desvios escalados de distância. Os padrões são uma janela de 360 leituras, 60 como mínimo, recuperação após seis leituras normais e um valor mínimo para a escala que depende da unidade, de modo que uma série que nunca se move não transforma uma pequena mudança em uma pontuação infinita. Os contadores são julgados pela sua taxa, e um reset ou um passo para trás descarta a leitura. O domínio de um alerta vem do nome da métrica.

Esses números são valores iniciais e não foram ajustados. A [primeira medição](#first-measurement) os executou em dez falhas de dois tipos, que são dados de desenvolvimento, então nenhum resultado do B1 é uma afirmação ainda. O plano os congela em um commit depois do E0 e antes de um método candidato tocar a divisão de teste lacrada.

## Primeira medição {#first-measurement}

Uma campanha feita com `scripts/lab-run.sh` na estação de trabalho de desenvolvimento: cinco execuções de `cpu-burn`, cinco de `memory-cgroup` e três sem falha, de 300 segundos cada, com intervalo de um segundo, o que dá 65 minutos de trace. As linhas do tempo são as que o script escreveu, com os dois sistemas de arquivos quase cheios da máquina declarados como condições conhecidas. O agente rodou com os modelos desligados, então os seus alertas vêm dos observadores de limiar, previsão e anomalia com as regras padrão, e essas regras não foram alteradas depois da campanha. Os traces ficam fora do repositório porque carregam o nome do host.

Os intervalos são intervalos de bootstrap de 95% sobre as 13 execuções.

| | Alertas do agente | Baseline B1 |
| --- | --- | --- |
| Falhas detectadas | 10 de 10 | 10 de 10 |
| Alertas | 22 | 229 |
| Relevantes, não atribuídos, espúrios | 15, 4, 3 | 58, 117, 54 |
| Precisão | 0,68 [0,36; 1,00] | 0,25 [0,17; 0,34] |
| Alarmes falsos por dia | 133 [0; 498] | 2393 [1125; 4186] |
| Atraso mediano | 10,0 s [3,0; 22,0] | 3,0 s [3,0; 3,0] |

O agente também teve 26 alertas que corresponderam às condições conhecidas e foram ignorados. Pareado por execução, o agente menos o B1 é de -2260 alarmes falsos por dia [-3938; -1125] e +7,0 s de atraso [0,0; 19,0]. O recall não difere.

### O que as execuções mostram {#what-the-runs-show}

- **Uma execução concentra todos os alarmes falsos.** Todos os 7 alertas não atribuídos e espúrios do agente vêm de `memory-cgroup-1`: alertas sobre latência de disco, tempo ocupado do disco e pressão de I/O, três deles de 98 s a 102 s antes do início e quatro dentro da janela da falha, de 9 s a 14 s depois do início. As outras 12 execuções, incluindo as três sem falha, não tiveram nenhum alerta que as suas linhas do tempo não admitam. O protocolo não controla o outro trabalho da máquina, e nada aqui mostra o que causou esses alertas. Os quatro dentro da janela podem ser um efeito da falha, algo que o domínio declarado de uma falha não contempla.
- **A saturação de CPU é detectada tarde.** O atraso é de 17,0 s a 23,9 s nas cinco execuções de `cpu-burn` e de 3,0 s em cada uma das cinco execuções de `memory-cgroup`. O trace mostra por quê. A regra `cpu.pressure` observa `pressure.some_avg10`, a média que o kernel mantém em uma janela de 10 segundos. Nas cinco execuções, essa série atingiu pela primeira vez o limiar de aviso de 50% entre 12 s e 19 s depois do início da carga, e teve um pico de 61% a 78%, então nenhuma regra que espere por ela pode ser mais rápida. A [documentação do kernel](https://docs.kernel.org/accounting/psi.html) exporta o tempo de stall cumulativo, `total` em microssegundos, para detectar picos que as médias escondem e "para calcular a média de tendências em janelas de tempo personalizadas". A primeira campanha rodou antes de o coletor de pressão ler esse contador.
- **Todas as falhas foram detectadas, o que é uma evidência fraca.** Um bootstrap sobre execuções em que nenhuma falha passou despercebida não consegue mostrar uma, então o intervalo do recall é [1,00; 1,00]. Se as dez falhas forem tratadas como ensaios independentes, o limite superior unilateral de 95% da taxa de não detecção ainda é de 26%.

### O que isto não mostra {#what-this-does-not-show}

É um único host, dois tipos de falha sintética pequena, cinco execuções de cada e 32 minutos sem falha, de modo que uma taxa por dia é uma extrapolação a partir de meia hora e um evento. As execuções são dados de desenvolvimento: a divisão de teste lacrada do plano não existe, e o B1 não foi ajustado. Nada aqui diz respeito a falhas de armazenamento, de rede ou de processo, a outros kernels, a contêineres em um host de nuvem nem a modelos.

O coletor agora deriva o stall de cada intervalo a partir de `total`, e a regra padrão `cpu.pressure` o lê. A [segunda medição](#second-measurement) repete a campanha com ele. Os números acima são os da média do kernel.

## Segunda medição {#second-measurement}

A campanha foi repetida depois que o coletor passou a derivar o stall de cada intervalo a partir de `total` e a regra padrão `cpu.pressure` passou a lê-lo. É o mesmo protocolo no mesmo host: 13 execuções de pelo menos 300 segundos com intervalo de um segundo, cinco de `cpu-burn`, cinco de `memory-cgroup` e três sem falha, com as mesmas duas condições conhecidas, a mesma pontuação e os modelos desligados. O agente era um build de release da árvore de código depois da mudança da fração de stall e do trabalho nos caminhos de cgroup, e antes das janelas de evidência. Ele difere do build da primeira campanha na regra `cpu.pressure`, cujos limiares e histerese não mudaram, e nos commits feitos nesse meio-tempo no coletor de cgroup, dos quais não se espera que alterem uma métrica ou uma regra padrão. O build da primeira campanha não foi guardado, então isso não pode ser verificado. Os traces ficam fora do repositório.

| | Agente, primeira campanha | Agente, segunda campanha | B1, segunda campanha |
| --- | --- | --- | --- |
| Falhas detectadas | 10 de 10 | 10 de 10 | 10 de 10 |
| Alertas | 22 | 55 | 531 |
| Relevantes, não atribuídos, espúrios | 15, 4, 3 | 16, 19, 20 | 69, 315, 147 |
| Precisão | 0,68 [0,36; 1,00] | 0,29 [0,19; 0,55] | 0,13 [0,08; 0,21] |
| Alarmes falsos por dia | 133 [0; 498] | 886 [222; 2314] | 6513 [3057; 12111] |
| Atraso mediano | 10,0 s [3,0; 22,0] | 4,5 s [3,0; 6,0] | 3,0 s [3,0; 3,0] |
| Atraso de `cpu-burn` | 17,0 s a 23,9 s | 6,0 s a 6,6 s | não calculado |
| Atraso de `memory-cgroup` | 3,0 s | 3,0 s | não calculado |

O agente também teve 26 alertas que corresponderam às condições conhecidas e foram ignorados. Pareado por execução, o agente menos o B1 é de -5627 alarmes falsos por dia [-9846; -2714], 0,161 a mais de precisão [0,095; 0,368] e +1,5 s de atraso [0,0; 3,0]. O recall não difere.

### O que a segunda campanha mostra {#what-the-second-campaign-shows}

- **A saturação de CPU é detectada em cerca de 6 s, onde levava de 17 s a 24 s.** Nas cinco execuções de `cpu-burn`, o primeiro alerta relevante é `cpu.pressure` em `pressure.some_stall_percent`, de 6,0 s a 6,6 s depois do início. Na primeira campanha era a mesma regra em `pressure.some_avg10`. A regra espera seis leituras acima de 50%, e seis leituras levam 6 s com intervalo de um segundo. O atraso de `memory-cgroup` é o mesmo: 3,0 s. A mediana de 4,5 s mistura os dois tipos de falha, então as duas linhas que vêm depois dela na tabela dizem mais.
- **Os alarmes falsos aumentaram, e a regra que mudou não disparou nenhum deles.** O agente teve 39 alertas que as suas linhas do tempo não admitem, contra 7, e `cpu.pressure` não está entre as regras deles. 25 deles vêm de duas execuções, cada uma com uma rajada de achados de pressão de memória, stall de reclaim, pressão de I/O, latência de disco e iowait em um minuto. Em `cpu-burn-5` são 12, de 74 s a 44 s antes do início, ou seja, antes de a falha ser injetada. Em `memory-cgroup-4` são 13, de 19 s a 64 s depois dele. A falha `memory-cgroup` roda com o swap desligado, então as suas próprias páginas não podem provocar swap, e o host faz swap. Isso é compatível com outro trabalho na máquina, e os traces não o provam. Os outros 14 são 6 achados de retransmissão TCP, que a primeira campanha não teve, 5 previsões de que o sistema de arquivos raiz vai encher e 3 achados de uso de swap. O sistema de arquivos raiz estava quase cheio durante todas as execuções, mas as condições conhecidas nomeiam `fs.used_percent` e `fs.inodes_used_percent` e não a previsão de `fs.avail_bytes`, então esses 5 contam contra o agente embora a condição fosse real.
- **Os dados não dizem se o detector piorou.** Os intervalos das duas campanhas se sobrepõem, de 222 a 498 alarmes falsos por dia e de 0,36 a 0,55 de precisão. O código do B1 não mudou e os seus alertas passaram de 229 para 531. O B1 também lê as séries de stall que o trace agora contém, então esse aumento mostra apenas que as duas campanhas não foram feitas nas mesmas condições.

### O que a segunda campanha não mostra {#what-the-second-campaign-does-not-show}

É o mesmo host, as mesmas duas falhas e cinco execuções de cada. A regra foi alterada depois que a primeira campanha mostrou o atraso, então as dez falhas da primeira campanha foram dados de desenvolvimento para essa mudança. A segunda campanha a verifica em execuções novas, e ainda assim não é um teste dela. O atraso é um número de leituras, seis, então no intervalo padrão de dez segundos seria dez vezes mais longo do que a um segundo, como nestas execuções. A máquina estava em uso durante as execuções, o que faz da taxa de alarmes falsos uma propriedade da máquina e do detector em conjunto. O protocolo conta os achados disparados, e uma perturbação que dispara achados em memória, armazenamento e CPU conta uma vez para cada um.

Ainda não feito: repetir a campanha em um host sem outro trabalho e contar incidentes, não achados.

## O que não foi construído {#what-is-not-built}

- A pontuação por incidente, de modo que uma perturbação conte uma vez.
- O orquestrador de injeção de falhas e o seu catálogo. Os scripts injetam quatro falhas, e a linha do tempo de qualquer outra falha é escrita à mão.
- O B2, o baseline sazonal, e do B3 ao B7.
- As métricas de diagnóstico, calibração, custo e estabilidade.
- Um gerador de relatórios que reúne execuções, detectores e tabelas. `evaluate` imprime um detector por vez.

## Mantendo as duas linguagens coerentes {#keeping-the-two-languages-honest}

O trace é escrito por Rust e lido por Python. Um golden file, `crates/agent/tests/fixtures/trace-v1.jsonl`, é produzido pelo escritor em Rust, e um teste em Rust falha quando os seus bytes mudam. Os testes em Python leem o mesmo arquivo. Uma mudança de formato, portanto, quebra as duas suítes, e a correção é aumentar a versão do esquema e regenerar o arquivo com `SYSORA_UPDATE_GOLDEN=1`.
