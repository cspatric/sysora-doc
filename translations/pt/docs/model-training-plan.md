# Plano: treinar os primeiros modelos de host {#plan-training-the-first-host-models}

> Implementado, com desvios. O plano foi executado em 2026-12-16 e produziu o pacote `sysora-trained`. [A ficha dele](../models/sysora-trained/README.md) traz os dados, a seleção, os resultados e o veredito: os três modelos passam no [critério de sucesso](#success-criterion) abaixo, e só o `nano-memory` também cumpre o E6 do plano de pesquisa. A execução se desviou desta página nestes pontos:
>
> - A campanha rodou em quatro máquinas virtuais Ubuntu 24.04 na máquina de desenvolvimento, e não na máquina em si, que gravou apenas uma verificação de alarmes falsos por replay, de 30 minutos.
> - A campanha teve 80 execuções, 20 de cada uma das três falhas e 20 sem falha, no lugar das 55 execuções de uma noite descritas abaixo. As quatro máquinas rodaram ao mesmo tempo.
> - As divisões são por máquina e por rodada, e não escolhidas execução a execução: toda execução da quarta máquina é uma execução de teste.
> - A escada usou janelas de 12 e 30 pontos, camadas ocultas de até 2048 × 1024 para `nano-cpu` e `nano-io`, e destilação a partir de um modelo de previsão, que não ajudou ([destilação](training.md#distillation-from-a-forecasting-model)).
> - O `nano-memory` lê apenas `mem.used_percent`, foi treinado com cópias das execuções deslocadas em nível e em escala, com subidas benignas sintéticas, e tem limiares escolhidos à mão a partir de uma varredura nas execuções de validação.
> - O `sysora-ml train` ganhou pisos para os seus limiares.
>
> O resto da página é o plano como foi escrito, e onde ele difere da ficha, a ficha é que está certa.

## Por que um plano e não um modelo maior {#why-a-plan-and-not-a-bigger-model}

[Uma primeira execução](training.md#a-first-run) mostrou que o pipeline funciona de um trace até um pacote que o agente carrega, e que um modelo de CPU não é melhor que um limiar. Um piloto feito depois dela, fora do repositório, perguntou se o tamanho ajuda. Ele treinou modelos de 6 KB a 3 MB em um trace de 27,4 horas de um servidor, gravado no intervalo padrão de 10 segundos e dividido em 16 execuções, com rótulos `future-level`:

- **O último valor superou todos os modelos.** Na pressão de I/O, o último valor ordenou as janelas de teste com uma AUC de 0,998, e nenhum modelo passou de 0,54. Para memória usada acima de 60%, o último valor obteve de 0,82 a 0,83 e os modelos, de 0,78 a 0,81.
- **O tamanho não ajudou.** Todo modelo parou cedo, com a melhor época entre 0 e 8, então a capacidade extra nunca foi usada. Uma janela mais longa ajudou mais que uma rede mais larga, em 0,01 a 0,02 de AUC, o que está dentro do ruído de 7 a 11 eventos de teste.
- **O rótulo era fácil demais.** `future-level` pergunta se uma série vai cruzar um nível. A pressão e a memória variam de forma suave, então o valor atual já responde a isso.
- **Os dados não tinham eventos para aprender.** A memória nunca passou de 70,5%, então um rótulo em 90% não teve nenhuma janela positiva entre 8.908. Os kills por falta de memória desse servidor foram limites de cgroup dentro de uma única rodada de 10 segundos, que nenhum modelo de séries do host enxerga.

O que falta são dados com eventos reais no intervalo em que o agente roda, e uma medida de "melhor" que seja a dos próprios observadores do agente. Este plano fornece as duas coisas.

**Verify.** O piloto rodou em outra estação de trabalho, com Python 3.12 e numpy 1.26, em um único host e com 2 a 11 eventos por divisão. Os traces dele ficam fora do repositório porque nomeiam o host, e os números dele são dados de desenvolvimento, não resultados.

## O que bloqueia o treinamento hoje {#what-blocks-training-today}

| Lacuna | Onde | Efeito |
| --- | --- | --- |
| O Lab grava apenas a 1 segundo | `scripts/lab-run.sh` escreve `interval = "1s"` | O agente impõe o `interval_ms` de um pacote e roda a 10 segundos por padrão, então um pacote treinado com execuções do Lab não carrega em um agente padrão |
| A antecedência, a falha e a cauda são dimensionadas para 1 segundo | os padrões do `lab-run.sh` e os valores fixos 120, 90, 90 do `lab-campaign.sh` | A 10 segundos uma janela de 30 pontos são 300 segundos, então uma antecedência de 120 segundos não dá nenhuma janela pronta antes do início da falha |
| Nenhuma falha de memória ou de I/O do host | `lab-run.sh` injeta `cpu-burn` e `memory-cgroup` | `memory-cgroup` pressiona um cgroup, de domínio `container`. Nada produz um evento de memória ou de armazenamento que um modelo de séries do host possa aprender |
| A campanha roda um conjunto fixo de falhas | `lab-campaign.sh` | Não é possível escolher as execuções por falha |
| O `compare` só pareia alertas com um baseline embutido | `sysora-ml compare` em `ml/src/sysora_ml/cli.py` | O agente com um pacote não pode ser comparado, em pares por execução, com o agente sem ele, que é o critério do [ADR 0006](adr/0006-ship-small-models-with-the-install.md) |
| O `--domain` não é verificado pelo comando de treinamento | `sysora-ml train` | Um domínio como `io` vira `other` no agente, sem nenhum aviso |
| Os pacotes npm não trazem modelos | `packages/npm/scripts/build.js` | Fora do escopo até que um modelo passe |

## Decisões já tomadas {#decisions-already-made}

- **Onde.** A campanha grava no laptop de desenvolvimento, e não em uma máquina virtual descartável. Isso mantém a configuração pequena e faz valerem os [riscos](#risks) abaixo, relativos a outros trabalhos na máquina.
- **Falhas.** Duas novas falhas podem ser injetadas nessa máquina: um vazamento de memória do host e uma saturação de I/O, cada uma limitada e reversível.
- **Licença.** Os pesos de qualquer pacote ficam sob a Apache-2.0, como o código.
- **Dados.** Os traces ficam fora do repositório. Se eles viram um dataset público, isso é decidido depois dos resultados, e um trace publicado teria antes o nome do host e os identificadores removidos.

## A campanha {#the-campaign}

O agente grava no seu intervalo padrão de 10 segundos, com os modelos desligados, como fizeram as duas primeiras campanhas. Um trace gravado a 1 segundo não é reamostrado, porque as taxas e as médias `*_avg10` do kernel significam outra coisa em outro ritmo.

| Fase | Segundos | Por quê |
| --- | --- | --- |
| Antecedência | 360 | Uma janela de 30 pontos, 300 segundos, fica pronta antes do início da falha, com um minuto de margem |
| Falha | 300 | 30 rodadas da falha |
| Cauda | 180 | A recuperação e a tolerância depois do fim |

Uma execução dura 14 minutos. As falhas:

| Falha | O que faz | Domínio | Execuções |
| --- | --- | --- | --- |
| `memory-leak` (novo) | Um serviço transitório de usuário enche o tmpfs em passos constantes até que a memória usada do host suba uma parcela definida, mantém esse nível e libera a memória. O serviço tem `MemorySwapMax=0`, um `MemoryMax` que o limita, e para antes quando a memória disponível cai abaixo de um piso | `memory` | 15 |
| `io-saturation` (novo) | I/O direto e síncrono em um arquivo do diretório de estado, com tamanho fixo e um limite de bytes escritos por execução, removido no fim | `storage` | 15 |
| `cpu-burn` | Como hoje | `cpu` | 15 |
| `none` | Nada | nenhum | 10 |

O `memory-cgroup` fica de fora porque o seu domínio é `container` e nenhum modelo de host treina com ele. O `cpu-burn` permanece, tanto para um modelo de CPU quanto como negativos para os outros dois: um modelo de memória ou de armazenamento precisa ficar em silêncio enquanto a CPU está saturada.

São 55 execuções e cerca de 13 horas, rodadas em uma noite, com o laptop ligado na tomada, com a suspensão inibida e sem mais nada em uso. Uma segunda noite do mesmo tamanho só é acrescentada se a primeira der um modelo que chegue perto do critério e precise de mais execuções de teste.

## Treinamento {#training}

- **Rótulo.** `faults`, com `--fault-domain` definido como o domínio do modelo. Ele rotula o estado de uma falha, então mede detecção e não previsão. O caso em que um modelo pode acrescentar algo é o vazamento: memória que cresce de forma constante enquanto ainda está bem abaixo dos 90% da regra padrão.
- **Entradas.** Apenas séries do host, que valem para outro host: `mem.*`, `swap.*`, `vm.*`, `pressure.*`, `cpu.*` e `load.*`. As séries de um contêiner ou de um dispositivo de disco carregam um identificador e ficam de fora.
- **Modelos.** `nano-memory` (domínio `memory`), `nano-io` (`storage`) e `nano-cpu` (`cpu`).
- **Escada.** Camadas ocultas `32,16`, `64,32` e `128,64`, janelas de 30 e 90 pontos, seeds 0, 1 e 2: 18 treinamentos por modelo. Uma rede maior só é testada se a divisão de treinamento também for ruim, o que é underfitting. Se o treinamento for bom e a validação for ruim, a resposta é mais dados e não mais parâmetros.
- **Divisões.** Por execução, escolhidas à mão antes do primeiro treinamento e anotadas: para cada falha, 5 execuções treinam, 5 validam e 5 testam, e das execuções sem falha, 4, 3 e 3. As execuções de teste são pontuadas uma única vez por candidato e não servem para escolher nada.

## Critério de sucesso {#success-criterion}

Um modelo entra em um pacote somente se superar os próprios observadores do agente, que são o baseline B0 do [plano de pesquisa](research-plan.md#baselines), nas execuções de teste:

1. Cada execução de teste é reproduzida duas vezes com `sysora replay --format json`, sem o pacote e com ele.
2. Os dois arquivos de alertas são pontuados com `sysora-ml evaluate` contra a linha do tempo da execução, e os dois detectores são comparados em pares por execução, o que exige a extensão do `compare` listada nos itens de trabalho.
3. O modelo passa quando, na sua falha e com pelo menos 5 execuções de teste, tem um atraso mediano menor com recall e alarmes falsos por dia que não sejam piores, ou menos alarmes falsos por dia com o mesmo recall, e o intervalo de bootstrap de 95% da diferença exclui o zero.

A margem de AUC do relatório sobre o último valor e sobre a tendência continua sendo um primeiro filtro, e não o critério.

Um modelo que passa também é reproduzido (replay) sobre algumas horas de uso comum do laptop, gravadas a 10 segundos com uma linha do tempo que tem apenas uma tolerância, para contar os alarmes falsos em um host ocupado. O trace de 27,4 horas do piloto pode servir ao mesmo propósito se for copiado para esta máquina, apenas como replay: treinar um pacote distribuído com ele poria as estatísticas de um servidor de produção no manifesto.

## Itens de trabalho {#work-items}

Cada item é um pull request pequeno, nesta ordem, e nada depois do item 1 começa antes de este plano ser aprovado.

1. Este plano.
2. O `lab-run.sh` recebe o intervalo, e a antecedência, a falha e a cauda escalam com ele. O `lab-campaign.sh` recebe a lista de falhas e as execuções de cada uma, e as suas fases fixas viram argumentos. [Avaliando um detector](evaluation.md#making-a-run) acompanha.
3. As falhas `memory-leak` e `io-saturation` no `lab-run.sh`, com as suas linhas do tempo e a documentação.
4. O `sysora-ml train` recusa um `--domain` que o agente não conhece. O `sysora-ml compare` aceita dois arquivos de alertas por execução, de modo que duas configurações do agente são comparadas em pares por execução.
5. A campanha. Nenhuma mudança no repositório: os traces vão para um diretório fora dele, com o commit do binário que os gravou.
6. Treinamento e avaliação. O resultado entra em [Treinamento de um modelo](training.md) como uma segunda execução, seja qual for.
7. Somente se um modelo passar: um ADR sobre como os pacotes npm carregam o pacote de modelos, os seus digests e o seu tamanho.

## Ambiente {#environment}

O laptop tem um kernel Linux 7.0 com cgroup v2 e informações de pressão, 16 núcleos e 30 GB de memória. Compilar e treinar exigem uma toolchain Rust na versão 1.88 ou mais recente, instalada com o rustup no diretório home, o `uv` para o ambiente de `ml/` com `uv sync --extra train`, e o `fio` para a falha de I/O, se a falha o usar. A campanha roda um build de release de um único commit, e os diretórios das execuções registram qual.

## Riscos {#risks}

- **Outros trabalhos na máquina.** As duas primeiras campanhas encontraram alarmes falsos que correspondiam a outros trabalhos no host. Um laptop em uso faria dos negativos uma propriedade do seu dono. A campanha roda durante a noite, sem mais nada aberto, e as condições conhecidas vão em `SYSORA_LAB_CONDITIONS`.
- **Suspensão e calor.** Um laptop que suspende interrompe uma execução, e um que sofre throttling muda o sinal de CPU. A suspensão fica inibida durante a campanha e a máquina permanece ligada na tomada.
- **Desgaste do disco.** Saturar um drive NVMe durante 300 segundos pode escrever centenas de gigabytes. A falha de I/O privilegia leituras de um arquivo escrito uma vez e pequenas escritas síncronas, e limita os bytes escritos em uma execução, de modo que a campanha escreve uma quantidade declarada, que é reportada.
- **Um vazamento que prejudica o desktop.** A falha de memória é contida pelo limite do seu serviço, não usa swap e para quando a memória disponível cai abaixo do seu piso.
- **Um único host.** Todo modelo terá visto uma única máquina, e a normalização no seu manifesto é a dessa máquina. O relatório avisa sobre isso, e os documentos não afirmarão que um modelo vale para outros hosts até que execuções de outro host digam isso.
- **Dados de desenvolvimento.** Estas execuções não são a divisão de teste lacrada do plano de pesquisa, cujas cargas de trabalho ainda não existem. Um modelo que passa aqui é um candidato, e os experimentos do plano de pesquisa ainda valem para ele.

## Decisões deixadas para o dono {#decisions-left-to-the-owner}

Estas surgem no trabalho e são propostas, não implementadas, por este plano: um modelo sobre um padrão de séries ou sobre um agregado, como o pior contêiner, que o carregador não suporta e que corresponde às falhas reais do servidor do piloto; um formato de trace esparso, já que a maior parte dos valores não muda de uma rodada para a seguinte; e como os pacotes npm carregam modelos.

**Verify.** Este plano foi escrito a partir do código e dos documentos do commit `c4440a2`. Nada nele foi executado no laptop, e a duração, os bytes escritos pela falha de I/O e o tamanho da falha de memória são estimativas até que o item 2 e o item 3 os meçam.
