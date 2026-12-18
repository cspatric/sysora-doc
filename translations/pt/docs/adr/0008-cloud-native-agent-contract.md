# 0008. Contrato do agente nativo de nuvem: stdout, arquivo de status, detecção offline, caminhos do host {#0008-cloud-native-agent-contract-stdout-status-file-offline-detection-host-paths}

- **Status:** Aceito
- **Data:** 2026-12-11
- **Decisores:** Dono do projeto

## Contexto {#context}

O agente precisa rodar em três lugares com o mesmo binário e o mesmo modelo de configuração: um host bare metal ou uma VM sob o systemd, um contêiner e um DaemonSet do Kubernetes que observa o nó em que roda. Cada lugar tem as próprias convenções:

- os contêineres escrevem seus logs no stdout e no stderr e deixam a plataforma coletá-los;
- os orquestradores decidem se um contêiner está vivo por meio de probes, e um probe não pode exigir uma porta que alguém precise abrir e proteger;
- clusters reforçados executam contêineres como um usuário não root, com um sistema de arquivos raiz somente leitura e sem capacidades, e muitas vezes bloqueiam o endereço de metadados da nuvem e o egress dos pods de monitoramento;
- um pod enxerga os próprios namespaces, então observar o nó exige mounts explícitos.

O [ADR 0003](0003-self-contained-observability-stack.md) já descarta uma stack externa obrigatória, e o [ADR 0006](0006-ship-small-models-with-the-install.md) exige que o agente funcione offline desde a primeira inicialização. Esses dois dão a base. Este ADR define o restante do contrato entre o agente e a plataforma em que ele roda.

## Decisão {#decision}

O agente segue este contrato. Cada ponto está implementado na v0.1 e testado.

1. **Registros no stdout, logs no stderr.** Os achados e as mudanças de incidentes são escritos como linhas JSON no stdout pelo sink `stdout`, que é o padrão. Os logs do próprio agente vão para o stderr, como texto ou JSON, e nunca se misturam com os registros. Existe um sink de arquivo com rotação para os hosts que preferem arquivos.
2. **Saúde por um arquivo de status e um probe exec, não por uma porta.** A cada rodada, o agente grava `status.path` de forma atômica (um arquivo temporário e, depois, uma renomeação). O `sysora health` o lê. Ele não imprime nada e termina com 0 quando o agente está em execução e o arquivo tem menos de três intervalos de idade. Caso contrário, imprime uma linha no stderr e termina com 1. O agente não abre nenhuma porta de escuta.
3. **Detecção offline do ambiente.** O `sysora-cloud` identifica o provedor, o orquestrador, o runtime de contêineres e a virtualização apenas a partir de evidências locais: arquivos DMI, a flag `hypervisor` em `/proc/cpuinfo`, o texto dos cgroups, arquivos marcadores e variáveis de ambiente. Ele não faz nenhuma chamada a um serviço de metadados de instância nem à API do Kubernetes e não inicia nenhum subprocesso. Um probe que falha é informado como desconhecido, nunca como erro. Os nomes do pod, do namespace e do nó vêm de variáveis de ambiente que o operador define com a downward API.
4. **`HostPaths` para a observação do nó.** Todo coletor lê por meio de `paths.root`, `paths.proc` e `paths.sys`, e nunca por um caminho fixo no código. Um pod que tem o `/` e o `/sys` do nó montados, além de `hostPID` e `hostNetwork`, observa o próprio nó apenas por configuração. A mesma indireção permite que os testes executem o agente contra uma raiz simulada.
5. **Apenas acesso de leitura.** O agente roda como um usuário sem privilégios e sem nenhuma capacidade do Linux. Ele lê arquivos e chama `statvfs`. Grava apenas o arquivo de status e os sinks que o operador configura. Não faz nenhuma chamada de rede e não abre nenhuma porta.
6. **Memória limitada.** O armazenamento de séries tem limites fixos (`capacity_per_series` pontos por série e `max_series` séries, com 360 e 4096 como padrões). Os modelos são carregados dentro de um orçamento de memória ([ADR 0004](0004-host-model-memory-budget.md)). Uma amostra ou um modelo rejeitado é contado e informado, não armazenado.

[configuration.md](../configuration.md) lista todas as chaves envolvidas. [deployment.md](../deployment.md) aplica o contrato ao systemd, ao Docker e ao Kubernetes.

## Alternativas consideradas {#alternatives-considered}

- **Um endpoint HTTP de saúde (`/healthz`, `/readyz`)** — a convenção mais comum, e barata para o kubelet chamar. Exige um socket de escuta e um servidor HTTP em um agente que tem um único loop síncrono e nenhum runtime assíncrono. Com `hostNetwork`, a porta pertence ao nó e pode colidir com outros serviços. A porta também precisa ser protegida por firewall e auditada. Um probe exec não precisa de nada disso e funciona em uma imagem distroless, porque o probe é o próprio binário do agente. O custo é iniciar um processo a cada probe.
- **Chamar os serviços de metadados de instância** — AWS, GCP e Azure expõem ali região, zona, tipo de instância e tags, o que daria rótulos melhores. Os endereços variam de uma nuvem para outra, a AWS tem duas versões do protocolo, clusters reforçados muitas vezes os bloqueiam a partir dos pods, e a chamada é uma dependência de rede que contradiz a inicialização offline. Uma falsificação de requisição do lado do servidor em qualquer componente que alcance o endereço expõe credenciais. Preferimos não carregar esse risco em um agente de monitoramento.
- **Um exportador sidecar** — um segundo contêiner por pod que lê o estado do agente e o serve por HTTP. Ele acrescenta um contêiner, uma porta e modos de falha próprios para resolver um problema que um arquivo e o stdout já resolvem. Os registros são linhas JSON simples, então um operador que queira um sidecar ainda pode adicionar um.
- **Detectar a nuvem com um subprocesso como o `dmidecode`** — exige root e um binário na imagem. Ler `/sys/class/dmi/id` não exige nenhum dos dois.
- **Executar o agente como root, ou com `CAP_SYS_PTRACE` ou `CAP_DAC_READ_SEARCH`, para enxergar mais** — o agente lê arquivos de todo o sistema que usuários sem privilégios conseguem ler. Um privilégio extra só aumentaria o dano de um bug.

## Consequências {#consequences}

- **Positivo:**
  - Um binário e um modelo de configuração para systemd, Docker e Kubernetes.
  - Nada a expor nem a proteger na rede. O agente não faz nenhuma conexão de saída, então funciona em um host air-gapped e com uma política de egress restritiva.
  - Funcionam um sistema de arquivos raiz somente leitura, um usuário não root, capacidades removidas e uma imagem distroless. O único caminho gravável é o diretório de status, que pode ser um volume em memória.
  - Todo comportamento pode ser testado sem privilégios, usando um diretório temporário como raiz.
- **Negativo:**
  - **Observar um nó exige mounts do host, e eles são uma exposição deliberada.** O `/` do nó é montado como somente leitura para que o agente possa chamar `statvfs` nos pontos de montagem do nó, o `/sys` do nó é montado para os cgroups e os dispositivos de bloco, e `hostPID` e `hostNetwork` dão ao pod as visões de processos e de rede do nó. O agente lê apenas os arquivos que seus coletores nomeiam, mas um agente comprometido poderia ler todo arquivo do nó que o usuário 65532 consegue ler e poderia listar os processos do nó. Um mount somente leitura impede escritas, não leituras. [deployment.md](../deployment.md#security-trade-offs-of-host-mounts) lista o que limitar, e [SECURITY.md](../../SECURITY.md) descreve como reportar um problema.
  - Sem esses mounts o agente continua rodando, mas enxerga menos. [deployment.md](../deployment.md#what-a-container-cannot-see) traz a lista.
  - A detecção se limita ao que o sistema convidado consegue ler. Ela não consegue informar uma região, uma zona nem um tipo de instância. O id da instância na AWS só aparece quando a plataforma o expõe no DMI. Um hypervisor que esconde o DMI é informado como desconhecido. As arquiteturas que não têm uma linha `flags` em `/proc/cpuinfo` (ARM) não dão nenhuma resposta sobre virtualização.
  - O probe exec inicia um processo a cada período de probe. O arquivo de status prova que o loop rodou recentemente, não que os sinks entregaram os registros. As falhas de entrega são informadas no arquivo de status e como `agent.sink_errors_total`; portanto, crie alertas para elas também.
  - O diretório de status precisa ser gravável. Um contêiner totalmente somente leitura precisa de um volume em memória ali.
  - A coleta funciona apenas no Linux e lê o cgroup v2. Em um host que usa o cgroup v1, o coletor de cgroup se declara indisponível e os outros coletores continuam.
- **Desdobramentos:**
  - Fornecer perfis seccomp e AppArmor para o agente (Conceptual).
  - Decidir se se aceitam rótulos de recurso opt-in vindos da configuração, para valores que a detecção não consegue conhecer, como região e zona.
  - Um transporte remoto (gRPC com mTLS até o Hub) será a primeira conexão de saída e precisa do próprio ADR. Até lá, as afirmações acima sobre a ausência de conexão de saída continuam valendo.
  - Reconsiderar um endpoint de loopback limitado somente se surgir uma plataforma em que os probes exec não estejam disponíveis.
