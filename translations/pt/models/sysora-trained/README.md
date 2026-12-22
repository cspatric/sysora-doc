# sysora-trained {#sysora-trained}

Status: **Implementado** como pacote; **apenas evidência do Lab**. Em um host do Lab que ficou de fora do treinamento, o `nano-memory` encontra vazamentos de memória que as regras padrão deixam passar, e o `nano-cpu` e o `nano-io` encontram as mesmas falhas que as regras, mais cedo. Nada aqui mostra que eles se aplicam a hosts de produção, cujas cargas de trabalho o Lab não tem.

| Modelo | Domínio | Falha que aprendeu | Features | Janela | Camadas ocultas | Parâmetros | Arquivo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `nano-memory` | memory | memória usada que continua crescendo | `mem.used_percent` | 12 × 10 s | 128, 64 | 9.985 | 40 KB |
| `nano-cpu` | cpu | todos os núcleos ocupados | `cpu.usage_percent`, `cpu.user_percent`, `cpu.system_percent`, `load.per_core_1m`, `pressure.some_stall_percent{resource="cpu"}` | 30 × 10 s | 32, 16 | 5.377 | 22 KB |
| `nano-io` | storage | o disco saturado por leituras diretas e escritas síncronas | `pressure.some_stall_percent{resource="io"}`, `pressure.full_stall_percent{resource="io"}`, `cpu.iowait_percent`, `cpu.procs_blocked` | 12 × 10 s | 32, 16 | 2.113 | 9 KB |

Cada modelo é um perceptron multicamadas com uma saída sigmoide. Cada um precisa de um agente que amostre a cada 10 s, o padrão. Os limiares estão em `manifest.toml`: 0,99 e 0,995 para o `nano-memory`, 0,5 e 0,9 para os outros dois.

## Dados {#data}

O Lab ([fazer uma execução](../../docs/evaluation.md#making-a-run)) rodou em quatro máquinas virtuais Ubuntu 24.04 em uma única estação de trabalho: duas com 2 núcleos e 4 GiB, duas com 4 núcleos e 6 GiB, kernel 6.8, informações de pressão ativadas, sem swap. Cada VM gravou 20 execuções a 10 s: 5 de cada falha (`memory-leak`, `cpu-burn`, `io-saturation`) e 5 sem nenhuma, 80 execuções no total. Uma execução consiste em 6 minutos de baseline, 5 de falha e 3 de recuperação. As VMs se revezaram para que apenas uma por vez saturasse o disco compartilhado.

| Divisão | Execuções | Quais |
| --- | --- | --- |
| treinamento | 36 | VMs 1 a 3, rodadas 1 a 3 |
| validação | 24 | VMs 1 a 3, rodadas 4 e 5 |
| teste | 20 | VM 4, todas as rodadas |

Uma janela é positiva enquanto uma falha do domínio do modelo está ativa, do seu início até o seu fim; as execuções das outras falhas são negativas para ele.

### Execuções aumentadas para `nano-memory` {#augmented-runs-for-nano-memory}

Todos os vazamentos gravados começam com 5 a 15% da memória em uso e crescem 40 pontos em 5 minutos, e nada nas execuções gravadas faz a memória crescer por um motivo benigno. Um modelo treinado só com elas aprendeu uma subida a partir de um nível baixo: deixou passar um vazamento que começava acima de cerca de 40% em uso, e sinalizou como vazamento um único degrau de 5 pontos. Em vez disso, o `nano-memory` foi treinado com 1.200 execuções derivadas das 80, que mantêm a divisão da execução de origem:

- Cada execução em 9 cópias, com a sua subida escalada por 1, 0,5 ou 0,25 em torno do seu baseline e a série inteira deslocada por uma quantidade sorteada de forma uniforme entre zero e o valor que a mantém em 98% ou menos.
- Cada execução sem falha de memória em mais 8 cópias, com uma subida benigna adicionada em um momento aleatório e mantida até o fim: um degrau ou uma rampa de 60 segundos de 5 ou 12 pontos, deslocada do mesmo modo.

`mem.available_bytes` é reescrito para ficar coerente, de modo que as regras padrão vejam um trace consistente. A pressão de memória, as paralisações de reclaim e o swap ficaram em zero em todas as execuções gravadas, já que o vazamento nunca chega a gerar pressão, e as falhas de página maiores foram quase sempre zero, então uma única rajada em um host real saturava a entrada normalizada; o `nano-memory` não usa nenhum deles.

## Treinamento e seleção {#training-and-selection}

`sysora-ml train` ajustou cada modelo com parada antecipada nas execuções de validação:

- `nano-cpu` e `nano-io`: quatro tamanhos (camadas ocultas de 32 × 16 até 2048 × 1024, o maior com 2,4 milhões de parâmetros ou cerca de 9,6 MB), janelas de 12 e 30, peso do professor de 0 e 0,3, três seeds, 48 modelos cada. O professor foi o `amazon/chronos-bolt-tiny` ([destilação](../../docs/training.md#distillation-from-a-forecasting-model)) com um contexto de 24 rodadas sobre as features de cada modelo.
- `nano-memory`: três tamanhos até 512 × 256, janelas de 12 e 30, sem professor, três seeds, 18 modelos.

Cada configuração foi classificada pela sua AUC de validação média sobre as três seeds, arredondada para três casas decimais, com os empates resolvidos a favor da que tem menos parâmetros, e foi mantida a seed com a melhor AUC de validação. Toda configuração atingiu uma AUC de validação de 0,99 ou mais. As maiores redes e o professor não melhoraram em relação às pequenas, então a seleção manteve redes pequenas sem professor.

Os limiares do `nano-cpu` e do `nano-io` são os pisos de `--warning-floor` e `--critical-floor`, 0,5 e 0,9. Sem eles, as taxas colocavam os limiares dentro das pontuações das janelas sem falha, entre 0,003 e 0,04, e os replays das execuções de validação e de teste geravam alarmes falsos que os pisos eliminaram. Os limiares do `nano-memory` foram escolhidos nas execuções de validação aumentadas, com a regra do agente de duas janelas seguidas: o de aviso é a menor pontuação que gerou um achado em no máximo 1% das 306 execuções sem vazamento, 0,99, e o crítico é a menor que não gerou nenhum, 0,995. Com 0,99, todos os 54 vazamentos de validação foram encontrados, com atraso mediano de 90 s.

## Resultados no host de teste {#results-on-the-test-host}

`sysora replay` executou o agente sobre cada trace de teste duas vezes, com as 47 regras padrão sozinhas e com as regras e o pacote, e `sysora-ml compare` emparelhou as duas por execução. Cada modelo é pontuado nas execuções da sua própria falha e nas execuções sem falha, e a linha `all` em todas as execuções. Os intervalos são intervalos de bootstrap de 95% sobre as execuções.

Execuções gravadas, 20:

| Modelo | Falhas encontradas, pacote | Falhas encontradas, regras | Atraso mediano, pacote | Atraso mediano, regras | Alarmes falsos, pacote |
| --- | --- | --- | --- | --- | --- |
| `nano-memory` | 5 de 5 | 0 de 5 | 80 s | nenhum | 0 |
| `nano-cpu` | 5 de 5 | 5 de 5 | 20 s | 60 s (−40 s, [−40; −40]) | 0 |
| `nano-io` | 5 de 5 | 5 de 5 | 20 s | 30 s (−10 s, [−10; −10]) | 0 |
| all | 15 de 15 | 10 de 15 | 20 s | 45 s | 0 |

Execuções aumentadas do host de teste, 300. O `nano-memory` é pontuado nas cópias das execuções com vazamento e das execuções sem falha: 130 execuções, 45 delas com vazamento.

| | Pacote | Regras | Diferença |
| --- | --- | --- | --- |
| Vazamentos encontrados | 45 de 45 | 7 de 45 | recall +0,84, [0,74; 0,95] |
| Atraso mediano | 90 s | 270 s | −180 s, [−200; −150] |
| Alarmes falsos por dia | 7,73 | 6,76 | +0,97, [0,00; 3,00] |

Os alarmes falsos das regras nas execuções aumentadas são regras de memória que disparam quando uma série deslocada fica perto de 98%. O pacote acrescenta 2, ambos em uma rampa de 60 segundos de 5 pontos; das 120 subidas benignas do host de teste, ele sinalizou essas 2 e nenhum degrau. Um atraso de 20 s corresponde às duas janelas que o agente precisa ter no limiar de aviso ou acima dele antes de gerar um achado.

Frente ao critério de aceitação do [E6](../../docs/research-plan.md#e6-behavioral-encoder-and-zero-shot-anomaly-detection), recall pelo menos 0,10 acima das regras com os mesmos alarmes falsos, ou alarmes falsos pelo menos 50% menores com o mesmo recall, com intervalos que excluem o zero, o `nano-memory` passa tanto nas execuções gravadas quanto nas aumentadas. O `nano-cpu` e o `nano-io` igualam as regras em recall e alarmes falsos e ganham apenas em atraso, que o E6 não conta; eles são distribuídos por esse ganho, que o [critério de sucesso do plano de treinamento](../../docs/model-training-plan.md#success-criterion) conta, e devem ser julgados de novo em hosts reais. A comparação é contra o B0, as regras padrão; B1 a B3 não foram executados.

As execuções de teste gravadas tinham 2,8 horas sem falha, então zero alarmes falsos limita a taxa a cerca de 25 por dia com 95% de confiança, e não a um valor menor: o intervalo de bootstrap de largura zero diz apenas que nenhuma execução teve um. Nesta própria estação de trabalho, um host que os modelos nunca viram, uma gravação de 30 minutos a 10 s reproduzida com o pacote não gerou nenhum achado; as maiores pontuações foram 0,19, 0,02 e 0,003.

## Limites {#limits}

- Uma estação de trabalho, um kernel, três falhas sintéticas. Um vazamento real, uma saturação real de CPU ou uma saturação real de disco podem ter outra aparência, e um host de produção tem cargas de trabalho que o Lab não tem.
- As subidas benignas do `nano-memory` são sintéticas. Ele sinaliza memória usada que cresce por cerca de 90 segundos ou mais, qualquer que seja a causa: um processo que aloca 12% da memória ao longo de 2 minutos e depois para gera um achado. Em séries sintéticas, ele encontrou vazamentos de 2,4 e 4,8 pontos por minuto depois de 40 a 90 s em todos os níveis de 10 a 85% em uso, e deixou passar um de 1,2 ponto por minuto acima de 50%.
- O pacote acrescenta achados e não substitui nenhum: as regras continuam rodando.

## Verificar {#verify}

```sh
sysora models verify --config <a file with models.dir pointing here>
sysora models list --config <the same file>
```

`models list` mostra três modelos carregados, 69,0 KiB de 100 MiB. A partir da `0.1.0-alpha.3`, os pacotes de plataforma do npm e os tarballs do release trazem este diretório em `share/sysora/models` ([ADR 0021](../../docs/adr/0021-model-pack-next-to-the-binary.md)), e a imagem de contêiner o traz em `/usr/share/sysora/models`. `crates/models/tests/shipped_pack.rs` confere os digests deste diretório e carrega os seus três modelos com o intervalo de 10 s a cada execução de `cargo test`, então um pull request que danifique o pacote faz o CI falhar.
