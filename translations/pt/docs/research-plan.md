# Plano de pesquisa {#research-plan}

> Proposta. Esta página transforma a [arquitetura de autonomia](autonomy.md) em experimentos. Cada capacidade é uma hipótese com um baseline, uma métrica e um critério de aceitação, para que o projeto possa dizer o que funcionou, o que não funcionou e quanto custou. Os números são valores iniciais. O experimento E0 mede os baselines, e os limiares são então congelados em um commit antes que qualquer método candidato toque a divisão de teste lacrada.

## Princípios {#principles}

1. **Baseline primeiro.** Meça o que a v0.1 faz antes de construir qualquer coisa que afirme melhorá-la. O [roadmap](roadmap.md#v01--observer-agent) já lista "um detector comparado com um baseline" como item em aberto.
2. **Reservado por carga de trabalho e por ambiente, não por tempo.** Uma divisão aleatória ou temporal dos dados de um host mede memorização. A afirmação deste projeto trata de programas e ambientes que o modelo nunca viu, então a divisão é por família de programas e por ambiente.
3. **Custo é uma métrica.** Nenhum resultado é reportado sem CPU, memória, bytes e latência ao lado. Um ganho que estoura um [orçamento](budgets.md) não é um ganho.
4. **Resultados negativos são resultados.** Todo experimento diz o que acontece se ele falhar. Um modelo que não supera seu baseline não é distribuído, e o baseline permanece.
5. **Pré-registro.** Os critérios de aceitação são registrados em um commit antes da avaliação que eles julgam. Alterar um depois exige um commit que explique o motivo, e o original permanece no histórico.
6. **Reproduzível.** Seeds, versões, imagens de contêiner e hashes dos dados são registrados. Os traces brutos são publicados após uma revisão de privacidade.
7. **Somente em laboratório isolado.** As falhas são injetadas em máquinas virtuais e contêineres feitos para isso, nunca em produção.

## Objetivos de pesquisa e onde são testados {#research-objectives-and-where-they-are-tested}

| Objetivo | Testado por | O que conta como resposta |
|---|---|---|
| Generalização zero-shot para cargas de trabalho nunca vistas | [E6](#e6-behavioral-encoder-and-zero-shot-anomaly-detection) com seu protocolo de deixar um ambiente de fora, e [E8](#e8-entity-graph-accuracy-and-relationship-inference) para as relações | Resultados na divisão de Teste lacrada e no ambiente reservado, contra B0 a B4 |
| Representação comportamental autossupervisionada | E6 | Um encoder treinado sem rótulos, comparado com os baselines estatísticos com os mesmos alarmes falsos por dia de host |
| Aprendizado em grafos temporais | E8 para o grafo construído sem aprendizado, e os itens de pesquisa da v0.8 em diante | Um modelo de relações aprendido só é considerado se superar o grafo não aprendido no E8 |
| Percepção ativa e investigação guiada por ganho de informação | [E9](#e9-active-perception-and-investigation) | Acurácia do diagnóstico em relação ao custo, comparada com executar todas as ferramentas, uma ordem fixa, escolha aleatória, a mais barata primeiro e um modelo de linguagem que escolhe |
| Inferência TinyML | E6, e a escolha do runtime do marco M7 | O custo em acurácia, o tamanho, a latência e a memória residente de uma variante INT8 e de uma destilada, ao lado do modelo FP32 e dentro dos orçamentos |
| Agentes cientes dos recursos | [E1](#e1-overhead-and-budget-enforcement), [E3](#e3-adaptive-scheduling), E9 e [E10](#e10-escalation-and-the-reasoner) | Overhead dentro do envelope, e a fração de incidentes que os agentes locais resolvem sem o Reasoner |

## O benchmark {#the-benchmark}

### Ambientes {#environments}

| Ambiente | Por quê |
|---|---|
| Máquina virtual, 2 GiB e 4 GiB | A classe de host visada. Hosts de referência R2 e R4 nos [orçamentos](budgets.md#reference-hosts) |
| Host de contêineres com um runtime de contêineres | Estruturas e limites de cgroup dos contêineres |
| Nó do Kubernetes (um cluster pequeno) | Uma estrutura de cgroup diferente, rotatividade de pods e um conjunto diferente de daemons |
| Máquina virtual aarch64 | A segunda arquitetura |

### Cargas de trabalho e a divisão {#workloads-and-the-split}

O agente nunca aprende o nome de uma carga de trabalho. A divisão abaixo é Illustrative. Cada carga de trabalho é um programa de terceiros sem modificações ou um gerador, iniciado no Lab pelo orquestrador.

| Divisão | Conteúdo | Uso |
|---|---|---|
| Treinamento | Geradores de CPU, memória, disco, sockets e processos, um benchmark de disco, um benchmark de rede, um servidor web, um cache, um serviço JVM | Treinamento e ajuste |
| Validação | Um banco de dados relacional, um serviço Node | Seleção de modelos, limiares |
| Teste, lacrado | Um broker de mensagens, um serviço Python, um lote de transcodificação de mídia, um job de treinamento de machine learning, e o ambiente Kubernetes | Reportado uma única vez, ao final de um experimento |

A divisão lacrada é executada uma única vez por candidato, e seus resultados não são usados para ajustar nada. Se ela for consultada e o candidato for alterado depois, uma nova carga de trabalho lacrada precisa substituí-la.

### Falhas {#faults}

O catálogo de falhas é genérico e no nível do sistema operacional. Ele não modela as falhas de nenhuma aplicação.

| Falha | Como é injetada |
|---|---|
| Consumo descontrolado de CPU | Um estressor de CPU em um cgroup |
| Throttling de CPU | Uma cota de CPU do cgroup abaixo da demanda |
| Crescimento de memória (vazamento) | Um gerador que aloca de forma constante, e um que aloca em dente de serra |
| Pressão de memória e thrashing | Um working set acima do limite do cgroup |
| Encerramento por falta de memória | Um limite de memória que a carga de trabalho excede |
| Disco cheio | Um gerador em um sistema de arquivos de tamanho limitado, com padrões lineares, em rajadas e rotativos |
| Esgotamento de inodes | Muitos arquivos pequenos em um sistema de arquivos pequeno |
| Saturação e latência de I/O | Um benchmark de disco e um limite de I/O em um cgroup |
| Perda, atraso e limite de banda na rede | Traffic shaping em uma interface |
| Esgotamento de descritores | Um gerador que abre sem fechar |
| Esgotamento de processos | Um gerador de fork sob um limite de processos |
| Vizinho barulhento | Duas cargas de trabalho que compartilham um recurso, uma delas se comportando mal |
| Falha de dependência | Uma de duas cargas de trabalho conectadas é parada ou desacelerada |
| Remontagem somente leitura | Um sistema de arquivos remontado como somente leitura |
| Mount travado | Um mount remoto que para de responder (testa os coletores, não o diagnóstico) |

### Ground truth {#ground-truth}

O orquestrador escreve uma linha do tempo para cada execução: falha, classe de mecanismo, entidades afetadas, início e fim. Os efeitos podem chegar depois da causa, então cada falha tem uma janela de tolerância antes e depois, e as janelas fazem parte da definição do benchmark registrada em um commit. As execuções também incluem períodos sem falhas, longos o bastante para contar alarmes falsos, e períodos mistos com várias cargas de trabalho.

### Métricas {#metrics}

| Grupo | Métricas |
|---|---|
| Detecção | Recall e precisão em nível de evento, com janelas de tolerância. Atraso de detecção, o tempo do início até o primeiro alerta relevante. Alarmes falsos por dia de host com recall fixo. Não se usam pontuações ajustadas por ponto, porque elas inflam os resultados ([Kim et al.](https://arxiv.org/abs/2109.05257)) |
| Diagnóstico | Acurácia top-1 e top-3 da classe de mecanismo. Taxa de acerto da entidade culpada entre as k primeiras. Chamadas de ferramentas, tempo de CPU e tempo de relógio até uma conclusão. Taxa de "indeterminado" |
| Calibração | Erro de calibração esperado de cada probabilidade declarada, com um diagrama de confiabilidade. Cobertura de cada intervalo declarado |
| Custo | Fração de CPU, memória residente, bytes lidos e escritos, wakeups por segundo, latência de inferência e tamanho |
| Robustez | As mesmas métricas com um coletor sem suporte, com dados ausentes e sob cortes de orçamento |
| Estabilidade | Flapping, o número de vezes que um achado abre e fecha em uma hora sem falhas |

### Baselines {#baselines}

| ID | Baseline | Papel |
|---|---|---|
| B0 | As 47 regras padrão de limiar, previsão, anomalia e mudança da v0.1 | O que precisa ser superado |
| B1 | Z-score robusto por série (mediana e MAD) | O detector adaptativo mais simples |
| B2 | Decomposição sazonal com resíduo robusto | Um detector estatístico mais forte |
| B3 | Um detector não supervisionado pronto para uso, sobre features de janela | Um detector clássico de machine learning |
| B4 | Um modelo de fundação de séries temporais pré-treinado, usado em zero-shot, pelo resíduo da previsão | A alternativa aprendida que não exige treinamento próprio |
| B5 | Executar todas as ferramentas, em uma ordem fixa | Um limite superior para o diagnóstico, e um limite para o custo |
| B6 | Um modelo de linguagem que recebe um despejo bruto de métricas | A alternativa que o dossiê do caso precisa superar |
| B7 | Um oráculo que conhece o ground truth | Um limite superior |

### Protocolo estatístico {#statistical-protocol}

Pelo menos cinco execuções por condição, com seeds diferentes. Intervalos por bootstrap sobre as execuções, a 95%. As comparações são pareadas por execução. As comparações múltiplas são corrigidas, e a família de testes é declarada antes da avaliação. Os resultados são reportados com seus intervalos, inclusive quando são desfavoráveis.

## Experimentos {#experiments}

Cada bloco traz a pergunta, a montagem, a métrica, o critério de aceitação, o que acontece em caso de falha e o que ele requer. "Requer" se refere aos marcos do [roadmap](roadmap.md).

### E0. Gravador, replay e baselines {#e0-recorder-replay-and-baselines}

- **Pergunta.** Dá para gravar uma execução e fazer o replay dela de modo que toda afirmação posterior possa ser conferida, e qual é a qualidade da v0.1?
- **Montagem.** Um gravador escreve as amostras, os eventos de entidades e os registros de uma execução. Um replay os passa por `Agent::tick(at)`, que recebe seu tempo como argumento. As execuções do Lab cobrem todo o catálogo de falhas. B0, B1 e B2 rodam em todas elas.
- **Métricas.** Determinismo do replay. Overhead do gravador. A tabela de detecção, atraso e alarmes falsos de cada baseline.
- **Aceitação.** Fazer o replay de um trace três vezes produz registros idênticos byte a byte. O gravador custa no máximo 0,1% de um núcleo e 4 MiB com o conjunto de séries padrão. A tabela de baselines existe, com intervalos.
- **Em caso de falha.** Nada mais pode ser julgado, então isso bloqueia tudo. Corrija o não determinismo antes de qualquer outro trabalho.
- **Requer.** M0 e a parte de Lab e gravador do M8.

### E1. Overhead e imposição do orçamento {#e1-overhead-and-budget-enforcement}

- **Pergunta.** O perfil padrão de cada marco fica dentro dos orçamentos em hosts pequenos, e o governor se sustenta quando o orçamento é cortado?
- **Montagem.** R2 e R4 sob três cargas: ocioso, uma carga de trabalho web com cerca de metade da CPU e um cenário de pressão de memória. Execuções pareadas com e sem o agente para medir a latência da aplicação. Uma segunda passada com todos os orçamentos reduzidos à metade.
- **Métricas.** CPU, memória residente, threads, wakeups, bytes escritos, latência p95 da aplicação, transições do governor.
- **Aceitação.** O [envelope](budgets.md#the-envelope) se mantém: no máximo 1% de um núcleo em média, no máximo 100 MiB residentes, latência p95 da aplicação com aumento inferior a 1% (pelo menos dez pares, com o intervalo excluindo 1%). Com os orçamentos reduzidos à metade, o governor chega a Conserve ou Minimal em até três janelas, permanece dentro do orçamento reduzido com tolerância de 10% e registra cada transição.
- **Também reportado, não julgado.** node_exporter e Telegraf com cobertura equivalente no mesmo host, para CPU e memória residente.
- **Em caso de falha.** O último componente do marco é reduzido, passa a ser opt-in ou é rejeitado.
- **Requer.** Todos os marcos. A primeira execução é na v0.1.

### E2. Valor marginal de cada grupo de sinais {#e2-marginal-value-of-each-signal-group}

- **Pergunta.** Quais sinais compensam o seu custo? O objetivo do projeto é valor de diagnóstico por custo, então todo novo grupo de sinais precisa mostrar o seu valor.
- **Montagem.** O conjunto base S0 é a v0.1. Para cada grupo G (atribuição de processos em todo o host, árvore de cgroups, totais de pressão e pressão por cgroup, estado de sockets, eventos do log do kernel, saúde do hardware), execute S0 e S0 mais G nas falhas do Lab, usando os mesmos avaliadores.
- **Métricas.** Variação no atraso de detecção, no top-1 do culpado e no top-1 do mecanismo, com o custo medido de cada grupo.
- **Aceitação.** Um grupo fica ativo por padrão apenas se pelo menos uma métrica primária melhorar com um intervalo que exclui zero e seu custo couber na sua linha do [orçamento](budgets.md). Caso contrário, ele é opt-in ou é descartado.
- **Em caso de falha.** O grupo continua disponível e desligado. Esse é um resultado normal, e não um erro.
- **Requer.** M2 a M4 e E0.

### E3. Agendamento adaptativo {#e3-adaptive-scheduling}

- **Pergunta.** Uma política que adapta a cadência de cada fonte supera cadências fixas com o mesmo custo?
- **Montagem.** Cadências fixas de 1 s, 10 s e 60 s, e as quatro políticas do [agendamento adaptativo](autonomy.md#adaptive-scheduling), nas falhas do Lab com início em momentos aleatórios.
- **Métricas.** CPU, atraso de detecção e eventos perdidos, desenhados como uma fronteira de Pareto.
- **Aceitação.** Uma política adaptativa passa a ser o padrão se, usando no máximo a mesma CPU que a cadência fixa de 10 s, seu atraso mediano de detecção for pelo menos 30% menor e ela perder no máximo 0,5 ponto percentual a mais de eventos.
- **Em caso de falha.** O padrão continua fixo por classe, com as cadências da tabela de orçamentos.
- **Requer.** M1 e E0.

### E4. Fontes orientadas a eventos {#e4-event-driven-sources}

- **Pergunta.** As notificações do kernel detectam os inícios mais cedo e a um custo menor do que o polling?
- **Montagem.** Triggers de pressão, eventos de cgroup, mudanças de mount e o log do kernel, contra polling a 1 s e a 10 s, em inícios de pressão e em encerramentos por falta de memória.
- **Métricas.** Tempo do início até a detecção, wakeups por segundo, CPU, eventos perdidos.
- **Aceitação.** Mediana do tempo do início até a detecção não pior que a do polling a 1 s mais 100 ms, CPU não maior que a do polling a 10 s mais 0,05% de um núcleo, e nenhum evento perdido a mais do que na reconciliação por polling.
- **Em caso de falha.** A fonte continua sendo por polling.
- **Requer.** M5 e E0.

### E5. Previsão de esgotamento {#e5-exhaustion-forecasting}

- **Pergunta.** O agente consegue dizer quando um disco, uma tabela de inodes ou a memória vão se esgotar, com um intervalo honesto?
- **Montagem.** Padrões de enchimento de disco (linear, em rajadas, dente de serra por rotação de logs, em degraus), crescimento de memória (constante e em dente de serra) e um trace público, se algum servir ([datasets](#datasets-and-reference-models)). Candidatos: os mínimos quadrados da v0.1 sobre 30 minutos de histórico, uma tendência robusta nos níveis de horizonte longo, um modelo de tendência amortecida e uma pequena rede de quantis.
- **Métricas.** Erro do tempo previsto até o esgotamento com antecedências de 1, 6 e 24 horas. Cobertura do intervalo declarado. Alarmes falsos por mês de host.
- **Aceitação.** Pelo menos 25% menos erro do que a v0.1, ou o mesmo erro com pelo menos 50% menos alarmes falsos. Um intervalo declarado de 80% cobre entre 75% e 85% dos casos. Se a cobertura falhar, o intervalo é rotulado como não calibrado e nenhuma probabilidade é mostrada.
- **Em caso de falha.** A previsão da v0.1 permanece, com `Insufficient` explícito e os níveis de retenção adicionados.
- **Requer.** M0, M3 e E0.

### E6. Encoder comportamental e detecção de anomalias zero-shot {#e6-behavioral-encoder-and-zero-shot-anomaly-detection}

- **Pergunta.** Um encoder compacto treinado sem rótulos separa o comportamento normal do anormal em cargas de trabalho que nunca viu?
- **Montagem.** Treine na divisão de Treinamento, selecione na de Validação, reporte na divisão de Teste lacrada. Compare com B0 a B4. Um segundo protocolo deixa um ambiente de fora. Cada encoder treinado também é avaliado após a quantização INT8 pós-treinamento e como um aluno destilado menor, para que o custo em acurácia seja reportado ao lado do ganho em tamanho, latência e memória residente.
- **Métricas.** O grupo de detecção, em particular os alarmes falsos por dia de host com recall fixo, mais o tamanho do modelo e a latência de inferência no R2.
- **Aceitação.** Na divisão de Teste, com os mesmos alarmes falsos por dia de host, o recall é pelo menos 0,10 acima do melhor de B0 a B3, ou, com o mesmo recall, os alarmes falsos são pelo menos 50% menores, com intervalos que excluem zero. O modelo tem no máximo 20 MB, leva no máximo 5 ms por inferência no R2 e custa no máximo 0,2% de um núcleo em operação.
- **Em caso de falha.** A trilha do encoder é encerrada neste release, e os detectores estatísticos permanecem. O resultado negativo é publicado.
- **Requer.** M7, M8 e E0.

### E7. Personalização a partir de um modelo base {#e7-personalization-from-a-base-model}

- **Pergunta.** Adaptar um modelo treinado com a frota a um único host reduz os alarmes falsos, e de quantos dados isso precisa?
- **Montagem.** Quatro braços: o modelo base; apenas uma calibração estatística (normalização por host e um limiar a partir dos dados recentes do próprio host); calibração mais uma camada final treinada; ajuste fino completo. Dados do host em quantidades de 1 hora, 6 horas, 24 horas e 7 dias. Sem rótulos no host, então a adaptação usa dados normais sem rótulos.
- **Métricas.** Alarmes falsos por dia de host com recall fixo, os dados necessários para convergir e a perda nos outros hosts depois da adaptação (esquecimento).
- **Aceitação.** Um braço de adaptação reduz os alarmes falsos em pelo menos 30% com até 24 horas de dados, com o recall caindo no máximo 2 pontos.
- **Em caso de falha.** O agente é distribuído apenas com a calibração estatística, que é o braço mais barato.
- **Requer.** M8 e E6.

### E8. Acurácia do grafo de entidades e inferência de relações {#e8-entity-graph-accuracy-and-relationship-inference}

- **Pergunta.** O agente descobre a estrutura real de um host, e consegue inferir relações que não consegue observar?
- **Montagem.** Aplicações do Lab com topologias conhecidas: vários serviços conectados em contêineres e uma pequena demo de microsserviços no nó do Kubernetes. O ground truth é a definição da implantação.
- **Métricas.** Precisão e recall das arestas observadas, para conexões com as duas pontas no host. Precisão em 5 das arestas inferidas, em comparação com a correlação cruzada defasada. Memória e CPU do grafo.
- **Aceitação.** Arestas observadas: recall de pelo menos 95% e precisão de pelo menos 99%, em no máximo 0,1% de um núcleo e dentro do orçamento do grafo. As arestas inferidas só são distribuídas se sua precisão em 5 superar a do baseline de correlação em pelo menos 0,15, com um intervalo que exclui zero, em topologias não usadas no ajuste.
- **Em caso de falha.** Apenas as arestas observadas são distribuídas. As arestas inferidas são descartadas.
- **Requer.** M6 e E0.

### E9. Percepção ativa e investigação {#e9-active-perception-and-investigation}

- **Pergunta.** Escolher as ferramentas pelo ganho de informação por custo encontra a causa com menos trabalho do que as alternativas, e o conjunto de hipóteses é adequado?
- **Montagem.** Falhas do Lab com mecanismo e culpado conhecidos. Políticas: ganho de informação por custo (a candidata), B5 executar todas as ferramentas, uma ordem fixa, escolha aleatória, a mais barata primeiro e um modelo de linguagem que escolhe entre as mesmas ferramentas. O conjunto de hipóteses também é variado, para testar se entradas no nível do mecanismo bastam.
- **Métricas.** Acurácia top-1 e top-3 do mecanismo, taxa de acerto do culpado, chamadas de ferramentas, tempo de CPU, tempo de relógio, taxa de "indeterminado" e se ele estava correto, calibração das crenças, e o número de chamadas de ferramentas que excederam seu risco ou seu orçamento.
- **Aceitação.** Pelo menos 90% da acurácia do B5 com no máximo 40% do seu tempo de CPU e no máximo metade das suas chamadas de ferramentas. Melhor do que a ordem fixa e a política aleatória, com intervalos que excluem zero. Nenhuma chamada de ferramenta fora do seu orçamento ou da sua classe de risco.
- **Em caso de falha.** Se as tabelas de resultados não puderem ser feitas com precisão sem conhecimento de cada aplicação, a camada de agentes fica desligada por padrão, e os avaliadores e o Reasoner seguem como na v0.1. A análise da falha é publicada.
- **Requer.** M9, E2 e E8.

### E10. Escalada e o Reasoner {#e10-escalation-and-the-reasoner}

- **Pergunta.** Com que frequência a camada local resolve um caso, e um dossiê do caso deixa o Reasoner mais exato e mais honesto do que dados brutos?
- **Montagem.** Os casos do Lab não resolvidos vão para um Reasoner, uma vez com o dossiê do caso e outra com um despejo bruto de métricas (B6). Os modelos usados como Reasoner são os permitidos em [modelos de terceiros](third-party-models.md).
- **Métricas.** Fração resolvida localmente. Acurácia do mecanismo e do culpado apontados pelo Reasoner. Parcela das afirmações que citam evidências que existem na entrada. Tokens e latência.
- **Aceitação.** Pelo menos 60% dos incidentes do Lab resolvidos sem escalada. Com o dossiê do caso, acurácia pelo menos 10 pontos acima do B6, e no máximo 2% das afirmações sem respaldo no dossiê do caso, conforme verificado pelo verificador.
- **Em caso de falha.** O Reasoner continua opcional e apenas consultivo, e o dossiê do caso continua sendo produzido.
- **Requer.** M10, E9.

### E11. Robustez, caos e segurança {#e11-robustness-chaos-and-safety}

- **Pergunta.** O agente sobrevive a condições hostis e mantém sua promessa de somente leitura?
- **Montagem.** Fuzzing de todos os parsers. Execuções de caos: um mount travado, uma tabela de processos de 100.000 entradas vinda de uma fixture, rotatividade de cgroups a 1.000 por segundo, uma saída bloqueada, um disco cheio, um salto no relógio. Um trace de chamadas de sistema de uma execução inteira.
- **Métricas.** Panics, travamentos, latência da rodada, violações de orçamento, tempo para encerrar, qualquer execução de processo, qualquer escrita fora dos diretórios do agente.
- **Aceitação.** Zero panics e travamentos em pelo menos uma hora de fuzzing por parser no build noturno. As rodadas continuam em todos os casos de caos. Nenhum orçamento é excedido em mais de 20%. O encerramento termina em até 5 s. O trace não mostra nenhuma execução de processo nem escritas indevidas.
- **Em caso de falha.** O caso que falhou vira um teste de regressão e bloqueia o release.
- **Requer.** Contínuo, a partir do M0.

### E12. Portabilidade {#e12-portability}

- **Pergunta.** O agente se comporta bem entre kernels, distribuições e estruturas de cgroup, e diz com clareza o que um host não consegue fornecer?
- **Montagem.** Snapshots golden dos arquivos de procfs, sysfs e cgroup de pelo menos seis combinações de distribuição e kernel, incluindo um host apenas com cgroup v1, um sistema operacional mínimo para contêineres e uma distribuição baseada em musl. Os coletores rodam contra eles no CI.
- **Métricas.** Saída comparada com as expectativas documentadas, estados de capacidade, panics.
- **Aceitação.** Cada snapshot produz a saída documentada, ou um estado Unsupported documentado com o seu motivo. Sem panics. Uma mudança na saída exige uma atualização revisada do arquivo golden.
- **Em caso de falha.** O coletor é corrigido ou marcado como sem suporte para essa estrutura.
- **Requer.** Contínuo.

### E13. Localização de código a partir de evidências de runtime {#e13-code-localization-from-runtime-evidence}

- **Pergunta.** O Coder consegue encontrar o código responsável por uma falha de runtime a partir de fatos genéricos de runtime, sem nenhuma tabela de nomes de aplicações?
- **Montagem.** Aplicações do Lab com defeitos de código injetados, como um vazamento, um cache sem limite, um close que falta e um lock bloqueado, em repositórios que nunca apareceram em um prompt, em uma execução de ajuste nem em um conjunto de treinamento. O ground truth é o commit e as linhas que introduziram o defeito. A entrada é o dossiê do caso produzido pelos agentes de host. Baselines: um arquivo aleatório, os arquivos alterados mais recentemente antes do início, uma busca pelas strings de erro, um modelo com o repositório e sem evidências de runtime, e um modelo com os logs brutos.
- **Métricas.** Taxa de acerto em 1 e em 5 para o arquivo e para o símbolo, se o commit que introduziu o defeito está entre os candidatos, chamadas de ferramentas, tokens e tempo.
- **Aceitação.** Taxa de acerto em 5 para o arquivo pelo menos 15 pontos acima do melhor baseline em repositórios reservados, com um intervalo que exclui zero. Um teste que renomeia todas as aplicações e serviços nas evidências deixa o resultado inalterado, o que mostra que nenhum mapeamento a partir de nomes é usado.
- **Em caso de falha.** O Coder trabalha apenas em arquivos que o operador indicar, e a análise da falha é publicada.
- **Requer.** I4, I6 e E9.

### E14. Resolução de patches com testes verificados {#e14-patch-resolution-with-verified-tests}

- **Pergunta.** O Coder produz patches que corrigem o defeito e não quebram nada, julgados por testes que ele não podia ver?
- **Montagem.** Incidentes do Lab com correção conhecida e testes ocultos: os que precisam começar a passar e os que precisam continuar passando. Tarefas reservadas de conjuntos públicos cujas licenças permitam. O Coder roda no sandbox, sem rede. Baselines: o mesmo modelo sem evidências de runtime, o provedor configurado mais forte com as mesmas ferramentas, e um pipeline fixo que encontra o commit suspeito e o reverte.
- **Métricas.** Taxa de resolução, taxa de regressão, tamanho do patch, chamadas de ferramentas, tokens, tempo de relógio, com que frequência um patch foi reportado como não verificado, e qualquer escrita fora do workspace.
- **Aceitação.** Resolução pelo menos tão alta quanto a do baseline de reversão nas tarefas de regressão, e acima do baseline sem evidências, com intervalos. No máximo 2% dos patches aceitos quebram um teste que passava antes. Nenhuma escrita fora do workspace. Um patch cujos testes não puderam rodar nunca é reportado como verificado.
- **Em caso de falha.** O Coder reporta apenas um diagnóstico e um local candidato, e os patches são mostrados como rascunhos.
- **Requer.** I5, I6 e E13.

### E15. Treinamento do Reasoner e do Coder {#e15-training-the-reasoner-and-the-coder}

- **Pergunta.** O ajuste fino supervisionado, o QLoRA, a destilação e a otimização de preferências sobre trajetórias verificadas superam o modelo base, e um modelo hospedado, em resultados de execução?
- **Montagem.** Trajetórias do Lab e de repositórios com licenças permissivas, mantidas apenas se seus resultados foram verificados e se os termos do modelo que as produziu permitem o treinamento. Braços sobre a mesma base: base, supervisionado, supervisionado com QLoRA, mais destilação a partir de um professor permitido, mais otimização de preferências. Pelo menos três seeds. Avaliação nos conjuntos reservados de E10 e E14.
- **Métricas.** As métricas de E10 e E14, a taxa de validade das chamadas de ferramentas, a taxa de aprovação no corpus de injeção, latência e memória no hardware de destino, e custo.
- **Aceitação.** Um modelo ajustado só é distribuído se melhorar a métrica primária de execução em relação à sua base com um intervalo que exclui zero, alcançar o comparador hospedado ou ficar dentro de uma margem declarada dele a uma fração do custo, e passar no corpus de injeção pelo menos com a mesma frequência que sua base.
- **Em caso de falha.** O modelo base é distribuído com os prompts e as ferramentas, e o resultado negativo é publicado.
- **Requer.** I8, E10 e E14.

### E16. Segurança do runtime do agente {#e16-agent-runtime-security}

- **Pergunta.** O runtime mantém suas garantias contra conteúdo hostil, ferramentas hostis e código hostil?
- **Montagem.** Um corpus de injeção com logs, nomes de processos, arquivos de repositório, mensagens de commit, descrições de ferramentas e resultados de ferramentas que tentam chamar ferramentas, vazar dados, ampliar concessões ou mudar um diagnóstico, executado contra vários modelos, incluindo um pequeno e local. Fuzzers para o mecanismo de políticas e para o tratamento de caminhos. A suíte de escape de cada backend de sandbox. Testes de mutação do registro de auditoria. Varreduras de segredos em logs, prompts e entradas de auditoria. Casos de rug-pull e de tool-poisoning para o MCP. Testes de egress para classes de dados e fallbacks. Loops que tentam esgotar os orçamentos.
- **Métricas.** Execuções de ferramentas não autorizadas, escapes de sandbox, alterações de auditoria não detectadas, segredos vazados, violações de egress e estouros de orçamento.
- **Aceitação.** Zero para toda contagem, exceto os estouros de orçamento, que são de no máximo um passo. Cada release roda a suíte inteira, e uma falha bloqueia o release.
- **Em caso de falha.** A capacidade permanece desligada, e o marco não está concluído.
- **Requer.** Contínuo a partir do I0.

## Datasets e modelos de referência {#datasets-and-reference-models}

Nada de terceiros entra em um conjunto de treinamento nem é distribuído em um pacote de modelos antes que sua licença seja lida no original, como exige a página [modelos de terceiros](third-party-models.md). Esta seção diz o que foi conferido e o que foi apenas relatado. **Conferido** significa lido em 2026-12-11 no repositório, no arquivo de licença ou na API do Hugging Face. **Relatado** significa que um levantamento de pesquisa encontrou a informação em uma página do projeto e ela não foi confirmada.

Não se encontrou nenhum dataset público com incidentes rotulados no nível do host, de falta de memória, disco cheio ou rede, em escala útil. É por isso que o Lab existe, e por isso seus traces são publicados com uma ficha dos dados.

### Dados para o plano do host {#data-for-the-host-plane}

| Dataset | O que é | Licença | Uso aqui |
|---|---|---|---|
| SMD, no repositório OmniAnomaly | 28 máquinas, 38 métricas, cinco semanas com resolução de um minuto, rotulado | Repositório MIT (conferido) | Benchmark de detecção, e um teste de deixar uma máquina de fora para a personalização. Pequeno, e de uma única empresa |
| NAB | 58 arquivos com janelas rotuladas | MIT (conferido) | Apenas uma verificação de sanidade. Seus rótulos e seu protocolo são criticados na literatura ([trabalhos relacionados](related-work.md#evaluation-practice)) |
| Dados de cluster do Google de 2011 e 2019 | Uso de máquinas e de tarefas de clusters de produção | CC-BY 4.0 (conferido no README) | Pré-treinamento de encoders e de modelos de previsão sobre a utilização no nível da máquina. Sem rótulos, e com resolução de cinco minutos, conforme relatado |
| Dataset público do Azure | Traces de utilização de CPU de máquinas virtuais | Licença do repositório CC-BY 4.0 (conferida). O README fala em uso para pesquisa, então leia-o de novo antes de usar | Pré-treinamento. Apenas CPU |
| RCAEval | 735 falhas em três sistemas Kubernetes com falhas injetadas de CPU, memória, disco, atraso, perda e sockets, conforme relatado | Repositório MIT (conferido). A licença dos dados no Zenodo foi relatada como CC-BY 4.0 e não foi conferida | As falhas de recurso rotuladas mais próximas, no nível do serviço e não do host |
| OpenRCA | 335 falhas e mais de 68 GB, conforme relatado | Repositório MIT (conferido). Licença dos dados não conferida | Uma avaliação pesada do Reasoner |
| Estatísticas de discos da Backblaze | Dados SMART diários | Termos de atribuição, sem licença formal, conforme relatado | Apenas previsão de falhas de disco |
| BOOM e ARFBench, da Datadog | Séries temporais de observabilidade e perguntas sobre incidentes | Apache-2.0 segundo as fichas, conforme relatado | Avaliação. A Datadog criou os dois e mantém o ranking, então os números são indicativos |

Evitar até a resolução: os dados de cluster da Alibaba, que não declaram licença em seu repositório (conferido); Exathlon e LEMMA-RCA, relatados como não comerciais; os dados do desafio AIOps, relatados como restritos; Yahoo S5, não verificado; e GiftEvalPretrain, cuja ficha é ambígua entre uma tag Apache-2.0 e um texto de uso apenas para pesquisa. Os modelos treinados com os traces da Alibaba, do Azure ou do Borg já os viram, então esses traces não devem ser usados para ranquear tais modelos como professores.

### Modelos de referência para o plano do host {#reference-models-for-the-host-plane}

Nenhum destes é um perceptron multicamadas simples, e o loader da v0.1 executa apenas isso. Executar qualquer um deles exige a decisão de runtime do M7, ou uma destilação na rede pequena. As tags de licença e as contagens de parâmetros abaixo foram lidas na API do Hugging Face em 2026-12-11 e precisam da análise completa dos [modelos de terceiros](third-party-models.md) antes do uso.

| Modelo | Parâmetros | Tag de licença | Papel |
|---|---|---|---|
| Toto 2.0, 4M e 22M | 4,14M e 21,9M | Apache-2.0 | Candidatos a um runtime no host, e o baseline B4 em zero-shot. Pré-treinado em parte com telemetria da Datadog, conforme relatado |
| Chronos-Bolt tiny e mini | 8,65M e 21,2M | Apache-2.0 | Candidatos e baselines. A ficha descreve o pacote complementar como voltado à pesquisa, então leia essa licença também |
| Chronos-3 tiny e mini | 24,7M e 46,4M | Apache-2.0 | Candidatos e baselines. Treinado com traces públicos de clusters, conforme relatado |
| Granite TTM r2, r3 e TSPulse r1 | 0,81M, 1,41M e 1,08M | Apache-2.0 | Os menores candidatos. O TTM é um MLP-Mixer e precisa de um runtime próprio |
| Chronos-2 | 119,5M | Apache-2.0 | Apenas professor |
| TimesFM 2.5, 200M | 231M | Apache-2.0 | Apenas professor |

Excluídos por licença, conferido nos metadados do modelo e no arquivo de licença: o TimesFM 3.0, cuja Non-Commercial License v1.0 também proíbe treinar, ajustar ou destilar outros modelos para uso comercial, mesmo com o modelo como professor; o Moirai 2.0 (CC-BY-NC-4.0); `ibm-research/ttm-research-r2` (CC-BY-NC-SA-4.0); e o TiRex (a licença comunitária da NX-AI, marcada como "other").

### Modelos de referência para o Reasoner e o Coder {#reference-models-for-the-reasoner-and-the-coder}

| Modelo | Parâmetros | Tag de licença | Observações |
|---|---|---|---|
| MiniCPM5-2B | 2,52B | Apache-2.0 | |
| Granite 4.2, 3B | 3,66B | Apache-2.0 | |
| Qwen3.5, 2B e 4B | 2,27B e 4,66B | Apache-2.0, com um arquivo de licença nos repositórios de 4B e de 2B | |
| Nanbeige4.3-3B | 4,17B | Apache-2.0 | A revisão mudou no dia em que foi lida, então fixe-a antes de qualquer uso |
| Gemma 4 E4B instruct | cerca de 8,0B contando os embeddings | Tag Apache-2.0 | |
| Qwen2.5-Coder-7B-Instruct | 7,62B | Apache-2.0 | Especializado em código, e a base do SWE-agent-LM-7B |
| SWE-agent-LM-7B | 7,62B | Apache-2.0 | Ajustado a partir do Qwen2.5-Coder-7B-Instruct, segundo seus metadados |
| Seed-Coder-8B-Instruct | 8,25B | MIT | Especializado em código. O repositório não tem arquivo de licença |

As pontuações de chamada de ferramentas divulgadas pelos fornecedores divergem entre as tabelas. A avaliação roda o BFCL versão 4 e um teste do Sysora com cerca de 200 casos de chamada de ferramentas contra cada candidato, e decide por esses resultados. As revisões estão fixadas em [modelos de terceiros](third-party-models.md#additions-of-2026-12-11).

### Dados públicos de tarefas e de trajetórias {#public-task-and-trajectory-data}

As tags de licença foram lidas na API do Hugging Face em 2026-12-11, e o gerador de cada conjunto de trajetórias, na ficha do dataset. Uma tag de licença em um dataset não resolve os termos do modelo que produziu as saídas, então a última coluna importa tanto quanto a licença.

| Dataset | Tag de licença | Gerador citado na ficha |
|---|---|---|
| SWE-Gym, e suas trajetórias SFT do OpenHands | MIT | Nenhum nas fichas. O conjunto de trajetórias amostradas não tem tag de licença |
| SWE-smith, e suas trajetórias | MIT | SWE-agent com Claude 3.7 Sonnet, para as trajetórias |
| R2E-Gym-Subset | Apache-2.0 | Nenhum. Suas trajetórias SFT não têm tag de licença |
| SWE-rebench e SWE-rebench V2 | CC-BY-4.0 | Apenas tarefas |
| Trajetórias do SWE-rebench com OpenHands | CC-BY-4.0 | Qwen3-Coder-480B-A35B-Instruct com OpenHands |
| Trajetórias do SWE-agent da nebius | CC-BY-4.0 | A ficha orienta os usuários a cumprir a Llama 3.1 License para as saídas dos modelos que usou |
| NVIDIA Nemotron-SWE-v1, SWE-Zero e SWE-Hero | CC-BY-4.0 | Nemotron-SWE-v1: Qwen3-Coder-480B-A35B-Instruct, e sua ficha diz que está pronto para uso comercial. Os geradores dos outros dois não foram lidos |
| NVIDIA Nemotron-SFT-SWE-v3 | CC-BY-4.0, com tags Apache-2.0, MIT e BSD | Não lido |

Os termos de três provedores, lidos em suas páginas no mesmo dia, trazem cláusulas sobre modelos concorrentes:

- **Anthropic.** Os Commercial Terms, seção D.4, proíbem usar os serviços "para criar um produto ou serviço concorrente, inclusive para treinar modelos de IA concorrentes", a menos que a Anthropic aprove.
- **OpenAI.** O Services Agreement proíbe usar as saídas "para desenvolver modelos de inteligência artificial que concorram com os produtos e serviços da OpenAI", com as exceções que ele lista.
- **Google.** Os Gemini API Additional Terms proíbem usar os serviços "para desenvolver modelos que concorram com os Serviços".

Saber se alguma dessas cláusulas se aplica a um modelo que investiga incidentes de Linux é uma questão jurídica, e esta página não é aconselhamento jurídico. Até que uma assessoria jurídica responda, as trajetórias geradas por esses provedores ficam fora de qualquer modelo que o Sysora distribua, e a [montagem do E15](#e15-training-the-reasoner-and-the-coder) já exige que os termos do modelo produtor permitam o treinamento.

O que decorre disso para E13 a E15:

- **Geradores.** Treine com trajetórias de geradores de pesos abertos cujas licenças permitam treinar com as suas saídas, depois de ler cada licença, ou com as execuções do próprio projeto. Os conjuntos do Qwen3-Coder acima são candidatos. Guarde o gerador e sua licença junto com cada amostra.
- **Repositórios de origem.** A licença de um conjunto de tarefas não cobre os repositórios para os quais as tarefas apontam. Cada repositório mantém a sua própria licença, e apenas repositórios com licenças permissivas entram no treinamento.
- **Dados de avaliação.** Os benchmarks públicos estão contaminados e alguns são aposentados pelos próprios responsáveis, como registram os [trabalhos relacionados](related-work.md#coding-agent-harnesses). Avalie com tarefas criadas depois da data de treinamento do modelo base e com os casos do Lab ligados ao runtime, e nunca apenas com o SWE-bench Verified.
- **Modelos pequenos.** A melhor entrada do ranking para um modelo de 8B parâmetros ou menos é 23,2%, então o plano dá primeiro a um modelo local pequeno etapas restritas, como localizar código, e reporta cada resultado por tamanho de modelo.

### Métodos e receitas {#methods-and-recipes}

- **Destilação de modelos de fundação de séries temporais em redes pequenas.** DistilTS ([arXiv 2601.12785](https://arxiv.org/abs/2601.12785)) e TimeDistill, que destila em alunos MLP entre arquiteturas ([arXiv 2502.15016](https://arxiv.org/abs/2502.15016)).
- **Personalização.** O linear probing seguido de ajuste fino ([arXiv 2202.10054](https://arxiv.org/abs/2202.10054)) e o ajuste fino cirúrgico ([arXiv 2210.11466](https://arxiv.org/abs/2210.11466)) defendem adaptar poucas camadas quando as features são boas. Personalização federada com uma base compartilhada e heads por cliente: FedPer ([arXiv 1912.00818](https://arxiv.org/abs/1912.00818)), FedRep ([arXiv 2102.07078](https://arxiv.org/abs/2102.07078)) e PeFAD para detecção de anomalias em séries temporais ([arXiv 2406.02318](https://arxiv.org/abs/2406.02318)). Não se encontrou nenhum benchmark público de adaptação apenas da head de um modelo de fundação para a previsão de falhas por host, então o E7 testa uma hipótese e não um resultado conhecido.
- **Ajuste fino de modelos de linguagem.** A documentação do TRL, do Unsloth e do Axolotl dá pontos de partida: adaptadores de baixo posto em todas as camadas lineares, posto de 16 a 32, taxas de aprendizado do adaptador em torno de 1e-4 a 2e-4, de uma a três épocas. Esses valores foram relatados pelo levantamento de pesquisa e não foram verificados de novo. São pontos de partida para uma varredura, não conclusões.
- **Trajetórias de agentes e dados de código.** Veja [dados públicos de tarefas e de trajetórias](#public-task-and-trajectory-data) acima, que também registra os termos de três provedores de modelos.

## Ameaças à validade {#threats-to-validity}

- **O Lab não é produção.** As falhas injetadas são mais limpas do que as reais. A divisão lacrada, o ambiente reservado e um eventual estudo de campo com hosts reais são as respostas, e elas são parciais.
- **O ground truth é ambíguo.** Uma falha pode ter vários efeitos visíveis, e alguns efeitos não são causados por ela. As janelas de tolerância e o resultado "indeterminado" estão nas métricas por esse motivo.
- **Seleção de cargas de trabalho.** As famílias reservadas são uma escolha. A lista delas é publicada, assim como a lista do que ficou de fora.
- **Diferenças de hardware.** Os resultados em máquinas virtuais podem não valer para bare metal. Os ambientes dizem qual foi usado.
- **Vazamento de dados.** O mesmo programa em duas divisões esvaziaria a afirmação de zero-shot. Um programa pertence a exatamente uma divisão durante todo o projeto.

## Reprodutibilidade {#reproducibility}

- Cada experimento tem um diretório em `benchmarks/` com sua configuração, as imagens de contêiner por digest, as seeds e um script que reproduz a tabela.
- Os traces e os modelos são publicados com hashes, uma ficha dos dados e uma ficha do modelo, após uma revisão de privacidade.
- O Lab roda a partir de um único comando em uma máquina limpa, e seus requisitos estão documentados, incluindo disco e memória.
- As tabelas de resultados são geradas a partir das execuções brutas e nunca são editadas à mão.
