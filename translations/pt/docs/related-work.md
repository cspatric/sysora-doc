# Trabalhos relacionados {#related-work}

Esta página registra o que fazem os projetos próximos, o que o Sysora adota deles, onde ele se diferencia de propósito e quais das suas afirmações ainda precisam ser provadas. Ela existe para que o design seja discutido frente a alternativas reais e não no vácuo.

## Como ler esta página {#how-to-read-this-page}

- **Com data.** Tudo foi lido em 2026-12-11 na documentação dos projetos, em repositórios, em notas de release e nos rastreadores de issues. Versões e números mudam.
- **Números do fornecedor são identificados.** Um número de consumo de recursos ou de acurácia que um projeto publica sobre si mesmo é marcado como *do fornecedor*. Esses números raramente são comparáveis, porque o hardware, a carga de trabalho e o método são diferentes. Os números do próprio Sysora estão nas páginas de [orçamentos](budgets.md) e de [observabilidade](observability.md#first-measurement) e são medidos com um método publicado.
- **Regra de licença.** O Sysora é Apache-2.0. Código sob GPL, AGPL ou licenças semelhantes não é copiado, e os designs são tomados apenas da documentação. Uma licença permissiva ainda exige que os seus avisos sejam mantidos quando o código é reutilizado.
- **Não é um ranking.** Os projetos abaixo resolvem problemas diferentes. Uma lacuna em um deles não é uma crítica a ele.
- **Como foi levantado.** Uma rodada de pesquisa leu as fontes primárias listadas sob cada projeto. Os números de modelos, datasets e artigos desta página e de [modelos de terceiros](third-party-models.md) foram reconferidos contra as APIs do Hugging Face e do GitHub e contra o arXiv. As afirmações sobre produtos não foram verificadas uma a uma de forma independente, então trate-as como pistas que uma decisão de design precisa confirmar.

## Onde o Sysora se encaixa {#where-sysora-sits}

| Grupo | Exemplos | O que fazem | Posição do Sysora |
|---|---|---|---|
| Coletores de métricas de host | node_exporter, Telegraf, Datadog Agent, métricas de host do OpenTelemetry, Vector, Fluent Bit | Coletam e enviam. O julgamento acontece em um backend | Coleta, julga e agrupa incidentes no host, sem scraper nem conta |
| Produtos de monitoramento com agente | Netdata, Beszel, Glances, Zabbix, Checkmk, Elastic Agent, cAdvisor | Coleta, dashboards e regras de alerta, às vezes com aprendizado de máquina no host | Um escopo menor, com qualidade de dados explícita, investigação e um caminho tipado até a ação |
| Ferramentas eBPF e nativas do Kubernetes | Pixie, Coroot, Beyla, Falco, Inspektor Gadget, Parca, Kepler | Visibilidade profunda do kernel e das aplicações, geralmente com privilégios | Primeiro procfs, sysfs e cgroups, e eBPF como um pacote opcional |
| Ferramentas de operações com IA | k8sgpt, HolmesGPT, Robusta, kagent, Coroot, assistentes de fornecedores | Um modelo de linguagem lê dados de um backend ou de um cluster e explica ou age | O modelo é o último passo. Os componentes locais investigam primeiro e o modelo recebe um dossiê do caso |
| Agentes de código | Veja [o ecossistema de runtimes de agentes](#agent-runtimes-and-coding-agents) | Um modelo edita código por meio de ferramentas | O Coder parte de evidências de runtime e trabalha em um workspace isolado |

## Coletores de métricas de host {#host-metric-collectors}

### O que eles coletam {#what-they-collect}

| Projeto | Licença, linguagem | Estado em 2026-12-11 | Padrões |
|---|---|---|---|
| node_exporter | Apache-2.0, Go | 1.13.1 | 52 coletores ativados por padrão nas tabelas do README, 48 deles no Linux, e 30 desativados por padrão. Os caros ou de alta cardinalidade ficam desativados: `cgroups`, `systemd`, `interrupts`, `slabinfo`, `tcpstat` |
| Telegraf | MIT, Go | 1.40.4 | Executa apenas os inputs listados. O diretório lista 244 inputs e 68 outputs. Os agregadores são apenas estatísticas |
| Datadog Agent | Apache-2.0, Go (programas de kernel GPL-2.0) | 7.86.1 | O check `system` tem 90 métricas e `container.*` tem 48. A detecção de anomalias, a previsão e um investigador de IA ficam no backend pago |
| Métricas de host do OpenTelemetry | Apache-2.0, Go | contrib 0.167.0 | Nenhum scraper vem ativado por padrão. Doze scrapers. As convenções semânticas para métricas de host ainda estão marcadas como em desenvolvimento |
| Grafana Alloy | Apache-2.0, Go | 1.22.1 | Incorpora os coletores do node_exporter e acrescenta um recarregamento que mantém a última configuração válida |
| Vector | MPL-2.0, Rust | 0.63.0 | Dez coletores padrão, cerca de 59 métricas documentadas, CPU e memória por processo, memória de cgroup, bytes de fila TCP |
| Fluent Bit | Apache-2.0, C | 5.x | Um subconjunto do node_exporter com 22 coletores, mais `kmsg` (log do kernel) e eBPF em estado experimental |

### O que falta ao Sysora diante deles {#what-sysora-lacks-against-them}

Ordenados por valor diagnóstico por custo, que é o critério do [roadmap](roadmap.md), e não por quantidade. A coluna "Onde" diz qual marco assume o item.

| Sinal | Visto em | Onde |
|---|---|---|
| Contadores de erros de rede: estouros e descartes de listen do TCP, contadores de retransmissão e de timeout, erros de buffer UDP, descartes de softnet, estados de socket, estatísticas de conntrack | Padrões do node_exporter, Datadog, Telegraf | M4 |
| Memória além de usada e disponível: contabilização de commit, slab e slab não recuperável, dirty e writeback, contadores de reclaim e de thrashing | Telegraf `mem`, Datadog, Vector | M3, M4 |
| Maiores consumidores e crescimento por processo | Vector, Telegraf `procstat`, Datadog | M2 |
| Descoberta automática de cgroups com `memory.events`, `io.stat` e `pids` | Vector, Datadog, estatísticas do kubelet do OpenTelemetry | M2 |
| Log do kernel: nome da vítima do OOM, erros de I/O e de sistema de arquivos | Fluent Bit `kmsg`, Datadog (eBPF) | M4, M5 |
| Saúde do sistema de arquivos: detecção de somente leitura, inclusive `emergency_ro` | Correções do node_exporter após relatos de bugs | M3 |
| Units com falha do systemd | Fluent Bit, node_exporter (desativado por padrão) | M4 |
| Visão por CPU e a divisão em softirq, nice e steal | Telegraf, Datadog | M3 |
| Saúde do hardware em bare metal: temperaturas, thermal throttle, ECC, SMART e NVMe | node_exporter, Telegraf | M4 |
| Limites de rede da nuvem, como os contadores do ENA | Datadog, documentação da AWS | M4 |

### O que eles ensinam {#what-they-teach}

- **Leituras do kernel que travam são a causa recorrente de interrupções.** O travamento do `cpufreq` do node_exporter no arm64 (issue 3791) terminou em HTTP 503, um mount NFS bloqueado paralisou o coletor de sistema de arquivos dele (issue 578), e o README do OpenTelemetry avisa que um mount NFS hard bloqueia todos os scrapers. Os coletores do Sysora rodam em sequência, com `nfs` e `cifs` na lista padrão de sistemas de arquivos e sem prazo de leitura. Esse é o primeiro item da [análise de lacunas](gap-analysis.md#scheduling-and-resource-control).
- **O custo determina os padrões.** Tudo o que é caro fica desativado por padrão ou precisa ser listado. As [classes de custo](budgets.md#cost-classes-of-a-source) do Sysora transformam isso em regra.
- **Os bugs de detecção se escondem nos detalhes.** Uma detecção de somente leitura que ignorou as opções do superbloco, gauges de memória que ficaram 2,3% abaixo porque kilobytes foram lidos como 1000 bytes (issue 19726 do Vector). Cada métrica precisa de uma fórmula documentada e de um teste contra a documentação do kernel, que foi o que a [auditoria de correção](gap-analysis.md#metric-correctness) fez.
- **Buffers sem limite falham devagar.** O buffer em disco do Telegraf fez a memória residente crescer de 140 MB para 17,8 GB enquanto um output rejeitava pontos (issue 17946). Toda fila no Sysora tem um limite e uma política de descarte.
- **Um recarregamento não deve trocar disponibilidade por atualidade.** O Alloy mantém a última configuração válida quando um recarregamento falha.
- **A cardinalidade cobra o preço tarde.** O Fluent Bit continuou reportando interfaces de rede que já tinham sumido até a versão 5.1.2. O Sysora já remove séries obsoletas e limita o número delas, e os [orçamentos](budgets.md#the-governor) acrescentam cotas.

## Produtos de monitoramento com agente {#monitoring-products-with-an-agent}

| Projeto | Licença | O que importa para o Sysora |
|---|---|---|
| Netdata | Agente sob GPL-3.0 ou posterior, dashboards sob uma licença que proíbe modificações, Cloud fechado | Coleta por segundo com descoberta automática. Aprendizado de máquina por métrica com k-means (k=2), 18 modelos, cada um treinado ao longo de 6 horas, com um modelo novo a cada 3 horas. O bit de anomalia só é marcado se todos os modelos concordarem, é armazenado com cada amostra, e as taxas de anomalia alimentam um evento no nível do nó. Segundo a própria documentação do projeto, o aprendizado de máquina não muda as transições de alerta. As afirmações de custo são números do fornecedor (cerca de 18 KB por métrica, uns poucos por cento de um núcleo com 10.000 métricas), e os usuários relatam mais |
| Beszel | MIT | Um hub e um pequeno agente em Go, com um comando para inscrever. Doze tipos de alerta de host. O agente não usa buffer, então surgem lacunas quando o hub fica inalcançável. Identificadores de máquina compartilhados causaram colisões de fingerprint |
| Glances | LGPL-3.0 | Python, cerca de 19 estatísticas monitoradas. Um relatório de modelo de linguagem opt-in, com limite de taxa e instruído a não recomendar ações. Um servidor MCP somente leitura que fica aberto, sem senha, e avisos de segurança repetidos em 2026 |
| Elastic Agent e Beats | Beats sob Apache-2.0 fora do x-pack, Agent sob Elastic License 2.0 | O módulo system do Metricbeat tem 19 metricsets. Os agentes se conectam a um servidor fleet com uma chave de inscrição. Números de teste do fornecedor de 220 a 280 MB residentes |
| Zabbix | AGPL-3.0 desde a 7.0 | Um template de Linux com cerca de 25 triggers e de 68 a 76 itens, com limiares como macros. Sem criptografia por padrão. A versão 8.0 adiciona um servidor MCP com tokens por usuário e ferramentas sensíveis negadas por padrão |
| Checkmk | GPL-2.0 | A descoberta decide o que é monitorado e as regras decidem os limiares, com os estados "undecided" e "vanished". Texto claro na porta do agente até que um host seja registrado |
| cAdvisor | Apache-2.0 | 100 métricas para contêineres e máquinas. Housekeeping de 1 segundo por padrão, e os usuários relatam de 7 a 13% de CPU |

O que isso significa para o design:

- **Os pacotes de alertas só de host são pequenos.** Cerca de 25 triggers no Zabbix, cerca de 19 no Glances, 12 no Beszel. As 47 regras padrão do Sysora já superam isso, e a lacuna está nas regras que dependem de serviços e contêineres descobertos, que o design de [autonomia](autonomy.md) trata por meio de entidades e não de pacotes por aplicação.
- **A ideia de consenso do Netdata é o antecedente mais próximo** da detecção de anomalias no host: vários modelos de memória curta, uma anomalia somente se todos concordarem, e um ML que nunca alerta sozinho. Os [observadores](observers.md) do Sysora seguem a mesma postura de segurança, com histerese explícita, uma comparação com o baseline e um orçamento declarado de falsos positivos. O código é GPL e não é reutilizado.
- **Os padrões de transporte são fracos em toda a área.** Texto claro por padrão (Zabbix, Checkmk antes do registro), verificação de certificado ignorada (streaming do Netdata), SSH sem verificação da chave do host (Beszel), senhas sobre HTTP (Glances). O canal do Hub no [ADR 0003](adr/0003-self-contained-observability-stack.md) é TLS com autenticação mútua, de saída a partir do host, com credenciais revogáveis por host, e uma identidade que não vem apenas de `/etc/machine-id`.
- **As afirmações sobre consumo de recursos têm uma diferença de 10x** entre os números do fornecedor e os relatos de usuários. O Sysora publica o método e as execuções brutas ([experimento E1](research-plan.md#e1-overhead-and-budget-enforcement)).

## Ferramentas eBPF e nativas do Kubernetes {#ebpf-and-kubernetes-native-tools}

| Projeto | Licença, linguagem | O que importa para o Sysora |
|---|---|---|
| Pixie | Apache-2.0, C++ | Agente eBPF por nó com armazenamento dentro do cluster. Privilegiado, mínimo de 1 GiB por nó, sem suporte em tipos de nó serverless. Uma falha de inicialização do BPF em um kernel recente do GKE (issue 2344) |
| Coroot | Apache-2.0, Go | Análise de causa raiz determinística sobre um grafo de dependências, e o modelo de linguagem vê apenas achados, não a telemetria bruta. Obtém PSI, throttling e delay accounting do procfs e dos cgroups, sem eBPF. Limita os rótulos de FQDN a 50 e agrupa o restante em um bucket `~other` |
| Beyla (instrumentação eBPF do OpenTelemetry) | Apache-2.0, Go | Métricas de aplicação e spans sem mudanças de código. Capacidades ausentes geram um aviso e o agente continua. Números do fornecedor de cerca de 75 MB e 0,05% de CPU no baseline |
| Falco | Apache-2.0, C++, graduado pela CNCF | Um mecanismo de regras sobre syscalls. Documenta que eventos descartados são normais em taxas altas e trata os contadores de descarte como sinais de saúde |
| Inspektor Gadget | Apache-2.0 | Cerca de 46 gadgets como artefatos OCI, um gadget de autocontabilização para os próprios programas, um modo somente leitura para o servidor MCP. Uma auditoria de segurança em 2026 descobriu que uma inundação podia encher um buffer circular fixo e descartar eventos de outros contêineres |
| Parca Agent | Apache-2.0, Go | Profiling de CPU sempre ativo. Falha ao carregar quando `kptr_restrict=2`, e um kernel panic em uma distribuição foi relatado |
| kube-state-metrics | Apache-2.0 | Estado de objetos obtido do servidor de API. Os rótulos ficam desativados a menos que estejam na lista de permissão, e as métricas carregam tags de estabilidade |
| Kepler | Apache-2.0, CNCF Sandbox | Migrou do eBPF para `/proc` e `/sys` em somente leitura por causa de privilégios, complexidade e processos de vida curta que passavam despercebidos |

O que isso significa para o design:

- **Os privilégios são amplos e os clusters gerenciados resistem.** Os agentes eBPF acima são privilegiados ou pedem várias capacidades, e os tipos de nó serverless do Kubernetes rejeitam cargas de trabalho privilegiadas. O padrão do Sysora continua sem privilégios e lê procfs, sysfs e cgroups. O eBPF é um pacote opcional atrás de uma feature, condicionado à versão do kernel, ao BTF e às capacidades, como o `autonomy.md` já afirma.
- **A variação entre versões do kernel é a fonte recorrente de bugs.** Vários desses projetos tiveram issues que só aparecem em kernels novos específicos. Um pacote eBPF precisa de uma matriz de kernels no CI e de um relatório de capacidades que diga com clareza quando ele não consegue carregar.
- **O recuo para o procfs é real.** O Kepler abandonou o eBPF, e o Coroot tira boa parte do seu sinal do procfs e dos cgroups. Isso apoia a escolha de começar pelas interfaces baratas e medir o que o eBPF acrescentaria antes de pagar por ele ([experimento E2](research-plan.md#e2-marginal-value-of-each-signal-group)).
- **A identidade de um pod não precisa do servidor de API.** O Parca e o Kepler a derivam dos caminhos de cgroup ou do kubelet local. A identidade de entidades do Sysora faz o mesmo, sem credenciais de cluster.
- **A cardinalidade é limitada com um bucket de excedente nomeado.** O Coroot, o Kepler e o kube-state-metrics limitam e dizem isso. As cotas do Sysora fazem o mesmo, e o status informa o que foi agrupado.

## Ferramentas de operações com IA {#ai-operations-tools}

| Projeto | Licença | Design que importa |
|---|---|---|
| k8sgpt | Apache-2.0, CNCF Sandbox | 14 analisadores determinísticos, e o modelo só é chamado com uma opção de explicação. Uma opção de anonimização mascara apenas alguns tipos de recurso. Na autorremediação alfa do seu operator, o modelo nunca recebe autoridade de escrita: o operator calcula o patch, faz um dry-run dele e rejeita os obsoletos. Uma revisão de terceiros de uma versão inicial constatou que as recomendações mudavam entre execuções e que erros intermitentes passavam despercebidos |
| HolmesGPT | Apache-2.0, CNCF Sandbox | Um loop de agente sobre dados ao vivo do Prometheus, do Loki e do Kubernetes, de 40 a 50 toolsets e ferramentas personalizadas, runbooks como "skills" escolhidos pela descrição. O toolset de shell usa prefixos de permissão e de bloqueio mais aprovação, e a própria documentação observa que um prefixo não é um controle de egress. Existem avaliações públicas. Um estudo de caso da CNCF relata que um modelo local de 7B não conseguiu emitir chamadas de ferramentas válidas |
| Robusta | MIT | Enriquecimento e roteamento baseados em regras |
| kagent | Apache-2.0, CNCF Sandbox | A aprovação pode ser exigida para as ferramentas MCP listadas, e as que não estão listadas rodam imediatamente |
| Keep | MIT fora do diretório enterprise | A correlação com IA está nos planos pagos |
| mcp-grafana | Apache-2.0 | Uma opção desativa todas as ferramentas de escrita, categorias podem ser desligadas, e as consultas têm salvaguardas de tamanho |
| Datadog Watchdog e Bits AI SRE, Dynatrace, Elastic ML, AWS | Fechados | A detecção de anomalias precisa de histórico sazonal (o Datadog documenta três vezes o período sazonal). A análise de causa raiz do Dynatrace é determinística sobre um modelo de topologia, com uma camada agêntica por cima |

O que isso significa para o design:

- **Primeiro o determinístico, o modelo por último.** O k8sgpt, o Coroot e o Dynatrace fazem o trabalho sem um modelo e usam o modelo para explicar. O [ADR 0010](adr/0010-principles-for-autonomous-operation.md) transforma isso em princípio, e o [experimento de escalada](research-plan.md#e10-escalation-and-the-reasoner) o mede.
- **O modelo nunca deve segurar a caneta.** O único design que evita o problema da lista de prefixos é o operator do k8sgpt, em que o código constrói a mudança e o modelo propõe. O [ADR 0014](adr/0014-reasoning-separate-from-execution.md) segue esse caminho.
- **Modelos locais pequenos ainda não são confiáveis na chamada de ferramentas.** Evidência vinda do próprio estudo de caso do HolmesGPT. Por isso o [runtime de agentes](agent-runtime.md#model-providers) declara a chamada de ferramentas como uma capacidade, suporta decodificação restrita onde um servidor a oferece, e a avaliação inclui um modelo local.
- **O modelo recebe achados, não dados brutos.** O Coroot faz isso. O dossiê do caso do [design de autonomia](autonomy.md#escalation-to-the-reasoner) faz o mesmo, com as classes de dados do [ADR 0015](adr/0015-model-providers-data-classes-and-egress.md).
- **Os padrões do MCP vão do cuidadoso ao aberto.** Um modo somente leitura e a autenticação por token são o extremo cuidadoso. O servidor MCP do Sysora começa somente leitura, autenticado e sem ferramentas de escrita.
- **Não foi encontrada nenhuma previsão no host.** Os recursos de anomalia e de previsão dos produtos comerciais ficam nos seus backends. O Netdata é a exceção para a detecção de anomalias. Esse é o nicho do Sysora, e também a afirmação que precisa de prova.

## Prática de avaliação {#evaluation-practice}

A literatura de detecção é direta sobre como os resultados ficam inflados, e o [plano de pesquisa](research-plan.md#principles) foi escrito com isso em mente.

- Wu e Keogh argumentam que os benchmarks comuns de detecção de anomalias são falhos e criam uma ilusão de progresso ([arXiv 2009.13807](https://arxiv.org/abs/2009.13807)).
- Kim e colegas mostram que o protocolo de avaliação point-adjust infla as pontuações, a ponto de até pontuações aleatórias poderem parecer boas ([arXiv 2109.05257](https://arxiv.org/abs/2109.05257)).
- Van den Burg e Williams constatam que nenhum método de detecção de pontos de mudança superou o padrão de "nenhuma mudança" em todo o seu benchmark ([arXiv 2003.06222](https://arxiv.org/abs/2003.06222)).
- Uma metanálise de detectores de anomalia online compara métodos de streaming sob um protocolo comum ([arXiv 2209.05899](https://arxiv.org/abs/2209.05899)).
- Grandes estudos de benchmark, como o TimeEval e o TSB-AD, relatam que métodos estatísticos simples costumam ser competitivos. Isso foi relatado pela rodada de pesquisa e não foi reconferido aqui.

Para a análise de causa raiz e para agentes, existem benchmarks públicos: RCAEval ([arXiv 2412.17015](https://arxiv.org/abs/2412.17015)), SREGym ([arXiv 2605.07161](https://arxiv.org/abs/2605.07161)), e OpenRCA, AIOpsLab e ITBench, cujos melhores resultados publicados eram baixos quando apareceram (o melhor do OpenRCA foi 11,34% em seu artigo). Nenhum deles mira falhas de recursos no nível do host, e é por isso que o Lab existe.

## Padrões em toda a área {#patterns-across-the-field}

1. **A inteligência fica no backend.** A coleta é local e o julgamento é centralizado. As exceções são pequenas.
2. **O privilégio é o preço da profundidade.** Quanto mais profunda a visibilidade, mais capacidades o agente pede, e as plataformas gerenciadas recusam algumas delas.
3. **As afirmações de overhead são feitas pelo fornecedor e são sintéticas.** O custo acompanha a taxa de eventos, e os buffers estouram em vez de aplicar contrapressão.
4. **As interfaces do kernel falham em campo.** Leituras travadas, versões novas do kernel e mounts incomuns causam a maior parte dos bugs relatados.
5. **A segurança do transporte costuma ficar para depois.** Vários produtos usam texto claro por padrão ou pulam a verificação.
6. **O acesso do modelo às ferramentas é protegido por listas.** Listas de permissão por prefixo e aprovação só para as ferramentas listadas são comuns, e ambas deixam lacunas que os próprios projetistas documentam.
7. **A prática de cadeia de suprimentos varia.** Imagens assinadas e checksums são comuns, pacotes assinados nem tanto, e poucos publicam uma lista de materiais de software.

## O que o Sysora adota e o que evita {#what-sysora-takes-and-what-it-avoids}

| Adota | De | Onde entra |
|---|---|---|
| Duração e sucesso por coletor como saúde de primeira classe | node_exporter, Falco, Inspektor Gadget | O status dos coletores existe. Prazos de leitura e contadores de descarte são do M1 |
| Fontes caras desativadas ou sob demanda | node_exporter, Telegraf | Classes de custo em [orçamentos](budgets.md#cost-classes-of-a-source) |
| Um conjunto de rótulos com limite e um bucket de excedente nomeado | Coroot, Kepler, kube-state-metrics | Cotas no store ([ADR 0011](adr/0011-explicit-data-quality-and-capability-registry.md)) |
| Avisar e continuar diante de uma capacidade ausente, nunca falhar em silêncio | Beyla | O registro de capacidades |
| Manter a última configuração válida quando um recarregamento falha | Alloy | Recarregamento de configuração, item em aberto da v0.1 |
| Tags de estabilidade nos nomes das métricas | kube-state-metrics, Alloy | O catálogo de métricas |
| O modelo recebe achados, não amostras brutas | Coroot | O dossiê do caso |
| O código constrói a mudança, o modelo a propõe | operator do k8sgpt | [ADR 0014](adr/0014-reasoning-separate-from-execution.md) |
| Servidores de ferramentas somente leitura por padrão | Inspektor Gadget, mcp-grafana, Netdata | O servidor MCP |
| Identidade de pod a partir de caminhos de cgroup | Parca, Kepler | Entidades |
| Um replay de fixtures para detectores | O comando de teste do Vector | O gravador e o harness de replay, M8 |
| Releases assinados, com proveniência e uma lista de materiais | OpenTelemetry, Fluent Bit, Inspektor Gadget | Distribuição, M10 e o release |

| Evita | Visto em |
|---|---|
| Transporte em texto claro ou sem verificação por padrão | Zabbix, Checkmk, streaming do Netdata, Beszel |
| Privilegiado por padrão | Pixie, vários DaemonSets de eBPF |
| Um buffer sem limite em um output que rejeita | Telegraf |
| Listas de prefixos de comando como controle de segurança | O toolset de shell do HolmesGPT |
| Ferramentas de escrita em um servidor de ferramentas ativado por padrão | O servidor MCP do Coroot inclui ferramentas de escrita, o servidor do Glances é aberto |
| Um buffer de eventos fixo que uma única carga de trabalho pode inundar | Auditoria do Inspektor Gadget |

## O que o Sysora precisa provar {#what-sysora-has-to-prove}

São as afirmações para as quais a área não oferece evidência, e cada uma corresponde a um experimento.

| Afirmação | Por que está em aberto | Experimento |
|---|---|---|
| Um agente de 5 MiB com julgamento no host supera o monitoramento só com limiares em falhas reais | Não foi encontrado nenhum benchmark público no nível do host com incidentes de recursos rotulados | E0, E2 |
| Prever o esgotamento no host dá uma antecedência útil | A previsão comercial é feita no lado do servidor | E5 |
| Um encoder compacto generaliza para cargas de trabalho que nunca viu | A literatura sobre a personalização por host da previsão de falhas é escassa | E6, E7 |
| Escolher evidências pelo ganho de informação por custo resolve casos de forma mais barata que um playbook fixo | Nenhum sistema comparável no nível do host foi encontrado | E9 |
| Uma abordagem local-first reduz o uso do modelo sem perder diagnósticos | Apenas afirmações de fornecedores | E10 |
| Um agente de código pequeno consegue corrigir defeitos ligados ao runtime com testes verificados | Veja abaixo | E13 a E15 |

## Runtimes de agentes e agentes de código {#agent-runtimes-and-coding-agents}

Este levantamento embasa três questões em aberto do [runtime de agentes](agent-runtime.md#open-questions): como alcançar muitos provedores de modelos, como isolar o código que o Coder executa e como expressar a política. Ele não decide nenhuma delas.

As versões, licenças, o estado dos repositórios, os registros de CVE, os títulos de artigos e as licenças de datasets foram relidos em 2026-12-11 no crates.io, no GitHub, na National Vulnerability Database, no arXiv e na API do Hugging Face. O que um harness ou um sandbox faz vem da sua documentação, e cada afirmação desse tipo é uma pista a confirmar antes que um design dependa dela.

### Bibliotecas de provedores em Rust {#provider-libraries-in-rust}

| Biblioteca | Licença | Alcança | Lido em 2026-12-11 |
|---|---|---|---|
| `genai` | MIT OR Apache-2.0 | OpenAI, Anthropic, Gemini, Ollama, Bedrock e mais | 0.7.7, e 0.8.0-alpha.1 em 2026-12-03 |
| `rig-core` | MIT | Muitos provedores, com vector stores e uma camada de agentes | 0.47.2 em 2026-12-02 |
| `async-openai` | MIT | OpenAI e servidores com uma interface compatível | 0.43.0 em 2026-11-01 |
| `ollama-rs` | MIT no repositório, um campo de licença fora do padrão no crates.io | Ollama | 0.3.7 em 2026-11-28 |
| `aws-sdk-bedrockruntime` | Apache-2.0 | Bedrock, inclusive a Converse API | 1.160.0 em 2026-12-09 |
| `async-anthropic` | MIT | Anthropic, mantida pela comunidade | 0.7.0 em 2026-11-30 |

- **Ainda não há um crate oficial da Anthropic.** A documentação da Claude Platform lista SDKs de cliente para Python, TypeScript, C#, Go, Java, PHP e Ruby. O nome de crate `anthropic` foi transferido para a Anthropic: o release 0.0.9, de 2026-12-03, apenas marca o antigo SDK não oficial como obsoleto e diz que as versões futuras serão publicadas pela Anthropic. Isso pode mudar a qualquer momento, então será verificado de novo quando o adaptador for escrito.
- **O mesmo peso em toda parte.** Os manifestos de `genai`, `async-openai` e `ollama-rs` listam todos `tokio`, `reqwest` e `rustls`. As bibliotecas diferem em abrangência e não em peso, então o tamanho não decide a questão.
- **Evolui rápido.** O `genai` publicou 0.7.6, 0.7.7 e 0.8.0-alpha.1 entre 2026-11-28 e 2026-12-03. Um adaptador sobre um formato de transmissão é pequeno e muda quando o fornecedor muda o formato. Adotar uma biblioteca transfere esse trabalho para o cronograma de releases de outra pessoa.
- **A auditoria precisa do que vai pela rede.** O registro de auditoria guarda o que foi enviado e recebido ([proveniência e auditoria](agent-runtime.md#provenance-and-audit)), e bibliotecas que normalizam todos os provedores podem esconder parte disso. Isso é uma consideração de design e não foi medido.

A evidência aponta para adaptadores finos atrás do trait de provedor, sobre um único cliente HTTP, para as interfaces compatíveis com a OpenAI e para a da Anthropic, e para o AWS SDK do Bedrock atrás de uma feature opcional, porque não vale a pena reimplementar a assinatura de requisições. O `genai` é a alternativa de reserva se o cronograma forçar a adoção, e continuaria atrás do mesmo trait. O `rig-core` se sobrepõe ao harness que o Sysora constrói, então não se encaixa bem como dependência. O ADR sobre adaptadores de provedores toma a decisão.

### O Model Context Protocol {#the-model-context-protocol}

- **O SDK oficial em Rust.** O `rmcp`, em `modelcontextprotocol/rust-sdk`, está na 3.13.0 (2026-12-09). O README dele declara suporte à revisão estável 2026-07-28 da especificação e compatibilidade com a 2025-11-25 e anteriores, com os transportes stdio e streamable HTTP e suporte a OAuth. O crates.io lista Apache-2.0. O arquivo de licença descreve uma transição de MIT para Apache-2.0: as novas contribuições são Apache-2.0, e as contribuições cujos autores não concordaram em relicenciar continuam MIT. Ambas são compatíveis com Apache-2.0, e ambas exigem que seus avisos sejam mantidos.
- **A revisão 2026-07-28.** O changelog dela remove as sessões no nível do protocolo e o cabeçalho `Mcp-Session-Id`, de modo que o protocolo não tem estado, e remove `ping`, `logging/setLevel` e `notifications/roots/list_changed`. Um cliente escrito para a 2025-11-25 precisa de mudanças.
- **O que a especificação diz sobre confiança.** Os clientes devem tratar as anotações de ferramentas como não confiáveis, a menos que venham de servidores confiáveis, e um servidor deve verificar se um token de acesso foi emitido para ele como audiência (RFC 8707).

O registro público de ataques a clientes e servidores MCP, com cada entrada relida na sua fonte:

| Classe | Registro |
|---|---|
| Um servidor envenena a descrição de uma ferramenta, ou a muda depois da aprovação | Notificação da Invariant Labs de 2025-04-01 |
| Uma configuração confiável muda depois da aprovação | CVE-2025-54136, Cursor: execução persistente de código por meio de um arquivo de configuração em um repositório compartilhado. CVSS 7,2 segundo o aviso, 8,8 no NVD |
| Um servidor malicioso ataca seu cliente | CVE-2025-6514, `mcp-remote`: injeção de comandos a partir da URL do endpoint de autorização. CVSS 9,6 |
| Uma ferramenta de desenvolvedor sem autenticação | CVE-2025-49596, MCP Inspector antes da 0.14.1: execução remota de código porque o cliente e o proxy não se autenticavam. CVSS 9,4 (v4.0) |
| Um servidor de referência que sai do seu diretório | CVE-2025-53109, servidor Filesystem: acesso a arquivos não pretendidos por meio de symlinks. CVSS 7,3 (v4.0) |
| Levantamento | [arXiv 2603.22489](https://arxiv.org/abs/2603.22489) (2026-03-23), modelagem de ameaças da injeção de prompt com envenenamento de ferramentas |

Os insumos de design para um provedor de ferramentas decorrem desse registro. Calcule o hash do nome, da descrição, do schema e das anotações da ferramenta quando um servidor for aprovado, e coloque o servidor em quarentena quando qualquer um deles mudar. Nunca aprove automaticamente, e mostre o comando exato de um servidor stdio. Trate anotações, descrições e resultados como dados não confiáveis. Execute os servidores stdio em um sandbox, dê a cada servidor suas próprias credenciais e nunca repasse um token a outro serviço. Limite o tempo e o tamanho da saída, e audite cada chamada. A proposta é usar o `rmcp` atrás de um trait do Sysora que aplique essas regras, e não expor nenhum servidor MCP por HTTP, a menos que um caso de uso exija.

### Harnesses de agentes de código {#coding-agent-harnesses}

| Harness | Licença, linguagem | O que a documentação descreve | Adotado |
|---|---|---|---|
| Codex CLI | Apache-2.0, Rust | Modos de sandbox (read-only, workspace-write, danger-full-access) separados da política de aprovação. No Linux, um programa auxiliar usa o bubblewrap para o isolamento do sistema de arquivos e dos namespaces e o seccomp para as chamadas de sistema, define `no_new_privs` e bloqueia `io_uring` e `AF_VSOCK`. As regras de comando são escritas em Starlark, decidem entre permitir, perguntar ou proibir, e vale a correspondência mais restritiva | O sandbox separado das aprovações, regras como dados, vale a correspondência mais restritiva |
| mini-swe-agent | MIT, Python | `bash` é a única ferramenta, cada ação é uma chamada de subprocesso, e o histórico é uma lista linear de mensagens que também é a trajetória. O README afirma mais de 74% no SWE-bench Verified, um número do fornecedor | Um loop mínimo e uma transcrição que admite replay |
| OpenHands | MIT, Python e TypeScript | Conversas persistidas e um condensador de contexto que resume os turnos mais antigos | Um log de eventos e um condensador |
| Goose | Apache-2.0, Rust | Modos de aprovação autônomo, manual e inteligente, e compactação automática em 80% do limite de tokens ou em 225.000 tokens, o que vier primeiro | Componentes em Rust |
| Aider | Apache-2.0, Python | Um mapa do repositório e um commit do git para cada mudança. Último push em 2026-05-22 | O mapa do repositório e a facilidade de desfazer |
| Claude Code | Proprietário | Regras de permissão avaliadas na ordem negar, perguntar, permitir, hooks que rodam em volta das chamadas de ferramentas, e um sandbox opcional para comandos de shell no Linux, construído sobre o bubblewrap | Precedência de negar primeiro |

OpenCode (MIT) e Cline (Apache-2.0), ambos em TypeScript, estão ativos e não foram estudados além de suas licenças e atividade. O Roo Code foi arquivado em 2026-05-15 e não é uma fonte de design.

Os benchmarks exigem cuidado:

- **SWE-bench Verified.** Os dados do leaderboard listam 180 entradas. A melhor tem 79,2%, e a entrada mais recente é de 2026-02-26. A OpenAI parou de avaliá-lo: uma auditoria de um subconjunto de 27,6% dos problemas que os modelos muitas vezes não conseguiam resolver encontrou pelo menos 59,4% com testes defeituosos que rejeitam soluções corretas, e o conjunto está, nas palavras dela, cada vez mais contaminado. Um artigo pergunta se o benchmark mede a capacidade do agente ou a memória do modelo ([arXiv 2512.10218](https://arxiv.org/abs/2512.10218)).
- **Modelos pequenos.** Entre as entradas cujos nomes de modelo trazem um tamanho de 8B ou menos, a melhor tem 23,2% (MCTS-Refine-7B, não verificada pelos mantenedores). As entradas construídas sobre o Qwen3-Coder-30B-A3B-Instruct, um modelo mixture-of-experts com 30B de parâmetros no total, pontuam entre 51,6% e 60,4%, e nenhuma das três é verificada pelos mantenedores. Procurar tamanhos nos nomes é uma heurística.
- **Tarefas novas.** O SWE-rebench e o SWE-bench-Live publicam tarefas mais novas e estão menos expostos à memorização. As pontuações deles não são copiadas aqui porque mudam.

O plano, portanto, não presume que um modelo local pequeno consiga reparar um repositório de ponta a ponta. O modelo do Coder é escolhido pela configuração do provedor, e um modelo local pequeno é útil primeiro para etapas restritas, como localizar código ([E13](research-plan.md#e13-code-localization-from-runtime-evidence)). O E14 e o E15 relatam resultados por tamanho de modelo e comparam com um modelo hospedado, e os critérios de aceitação deles já dizem isso.

### Isolando o código que o Coder executa {#isolating-the-code-that-the-coder-runs}

| Mecanismo | O que limita | Precisa de | Lido em 2026-12-11 |
|---|---|---|---|
| Landlock | O acesso ao sistema de arquivos e, a partir da ABI 4, o TCP. Não filtra chamadas de sistema | Um processo sem privilégios. A versão da ABI depende do kernel, então o processo detecta o que o kernel em execução oferece. O Landlock foi introduzido no Linux 5.13 | O crate `landlock` 0.4.8 de 2026-11-20, MIT OR Apache-2.0 |
| seccomp | Chamadas de sistema | Um processo sem privilégios que definiu `no_new_privs` | `seccompiler` 0.5.0 de 2025-03-07, Apache-2.0 OR BSD-3-Clause |
| bubblewrap | Namespaces de mount, de PID, de rede e de IPC | Namespaces de usuário sem privilégios | Um programa LGPL-2.1 que o Sysora executaria e não vincularia. O README dele diz que não é um sandbox completo e pronto para uso. Aviso de segurança GHSA-pxhw-h44j-8pfx (CVE-2026-87766, CVSS 8,8, 2026-08-26): um symlink traversal enquanto o sandbox estava sendo preparado permitia escritas fora dele, corrigido na 0.12.0. Um segundo aviso de 2026-04-23 cobre o modo setuid |
| Namespaces de usuário sem privilégios no Ubuntu | Não é um limite, e sim um pré-requisito das linhas acima | O Ubuntu 24.04 os restringe por padrão por meio do AppArmor, então um perfil é necessário | A Qualys relatou três bypasses em 2025-03-27 e nove vulnerabilidades do AppArmor (CrackArmor) em 2026-03-12 |
| gVisor | Um kernel em espaço de usuário entre a carga de trabalho e o kernel do host | `runsc` | Um relato técnico de 2026-12-08 descreve quatro falhas encadeadas que permitiam a uma imagem de contêiner hostil executar código como root do host. As notas de release do projeto dizem qual release as corrigiu |
| Firecracker, Cloud Hypervisor | Convidados virtualizados por hardware que não compartilham o kernel do host | KVM | Ambos publicaram avisos de segurança de alta gravidade: dois para o Firecracker e três para o Cloud Hypervisor, todos em 2026 |

Os limites de recursos pertencem ao cgroups v2, que pode ser delegado a um serviço sem privilégios. Valores de `rlimit` por processo não bastam: `RLIMIT_NPROC` conta por usuário real e não é aplicado a processos privilegiados, então `pids.max` é o controle para a contagem de processos.

Uma proposta de níveis, a ser decidida no ADR sobre backends de sandbox:

| Nível | Trabalho | Isolamento |
|---|---|---|
| 0 | Análise somente leitura | Landlock com regras somente leitura, seccomp, `no_new_privs`, limites vindos de um scope de serviço, sem rede e sem privilégio |
| 1 | Testes de um repositório não confiável | bubblewrap ou Podman rootless com namespaces de usuário, de PID e de rede, uma raiz somente leitura, apenas um workspace com permissão de escrita, seccomp, limites de cgroup e egress por meio de um proxy com lista de permissão. Onde os namespaces de usuário estão bloqueados, Landlock e seccomp, e o relatório informa isso |
| 2 | Binários hostis | Uma microVM com uma imagem descartável e sem mounts do host. Um contêiner que dependa apenas de namespaces de usuário não é suficiente |

O Sysora detecta a ABI do Landlock e a disponibilidade de namespaces de usuário na inicialização, e recusa trabalho que precise de mais isolamento do que encontra.

### Mecanismos de política e defesas contra injeção {#policy-engines-and-defenses-against-injection}

- **Linguagens de política.** O `cedar-policy` 4.15.0 (Apache-2.0) nega por padrão, e uma política de proibição anula qualquer permissão (segundo a documentação). O artigo dos autores ([arXiv 2403.04651](https://arxiv.org/abs/2403.04651), 2024-03-07) descreve uma linguagem projetada para ser ergonômica, rápida, segura e analisável, e relata benchmarks que são medições do fornecedor de uma versão mais antiga. O OPA é escrito em Go, e o `regorus` 0.15.0, da Microsoft, é um avaliador em Rust para a linguagem dele. O `starlark` 0.14.3 (Apache-2.0) é a linguagem das regras de comando do Codex, e o `cel` 0.16.1 (MIT) implementa a Common Expression Language. Enums tipados do Rust não precisam de dependência, e as entradas de decisão do executor são poucas: a ferramenta, o caminho, a rede e os rótulos dos dados envolvidos.
- **Defesas contra injeção.**

| Ideia | Fonte | Uso no Sysora |
|---|---|---|
| Nunca combinar dados privados, conteúdo não confiável e uma forma de se comunicar com o exterior | Willison, "The lethal trifecta" (2025-06-16) | Uma barreira determinística que recusa ou pergunta quando uma sessão passaria a reunir os três |
| No máximo duas entre: entrada não confiável, acesso a sistemas sensíveis ou a dados privados, e a capacidade de mudar o estado ou de se comunicar com o exterior | Meta, "Agents Rule of Two" (2025) | A mesma barreira. Ela precisa de rótulos de proveniência nos itens de contexto |
| Padrões de design que impedem que uma entrada não confiável dispare ações com consequências, como planejar e depois executar | Beurer-Kellner et al., [arXiv 2506.08837](https://arxiv.org/abs/2506.08837) (2025-06-10) | Planejar e depois executar nas investigações: o plano é fixado antes de a evidência não confiável ser lida |
| Rastrear o fluxo de dados e aplicar a política nas chamadas de ferramentas | CaMeL, [arXiv 2503.18813](https://arxiv.org/abs/2503.18813): 77% das tarefas do AgentDojo resolvidas com segurança comprovável, contra 84% de um sistema sem defesa | Um insumo de design: rótulos e política no ponto da chamada. O design completo, em que um modelo escreve um programa que um interpretador executa, é um sistema de pesquisa |
| Detectar texto injetado | OWASP LLM01:2025: não está claro se existem métodos de prevenção à prova de falhas | Apenas telemetria, nunca uma barreira |
| Limitar funcionalidade, permissões e autonomia | OWASP LLM06:2025, Agência Excessiva | Ferramentas tipadas e concessões, como no [mecanismo de ferramentas](agent-runtime.md#tool-engine) |

A evidência aponta primeiro para regras tipadas em Rust, com regras de prefixo de comando em um arquivo de dados no estilo do Codex, e para uma linguagem existente, como o Cedar, apenas se os operadores precisarem escrever e analisar as políticas eles mesmos. Aponta também para rótulos de proveniência, uma barreira para a trifeta e para a Regra dos Dois, e planejar e depois executar nas investigações. O CaMeL embasa o design e não é uma dependência. O ADR sobre a linguagem de política toma a decisão.

### O que esta seção adota, evita e deixa sem verificar {#what-this-section-takes-avoids-and-leaves-unverified}

- **Adotado.** Um sandbox separado das aprovações, regras como dados em que vale a correspondência mais restritiva, uma transcrição que admite replay como trajetória, um condensador e um log de eventos, precedência de negar primeiro e rótulos de proveniência com uma barreira determinística.
- **Evitado.** Uma pontuação de risco atribuída por um modelo ou um detector de injeção como única barreira, um servidor de ferramentas ativado por padrão, prompts de aprovação como único controle, um framework de agentes como dependência do harness, e a assinatura de requisições reimplementada.
- **Não verificado.** Se alguma cláusula de provedor se aplica ao Sysora. O comportamento das bibliotecas, que foi lido em READMEs e manifestos e não executado. As pontuações no Multi-SWE-bench, no SWE-rebench e no SWE-bench-Live. As vulnerabilidades do Landlock no lado do kernel. As licenças por arquivo do Cloud Hypervisor. A operação rootless do Firecracker e do Cloud Hypervisor. A numeração da lista OWASP de 2026.
