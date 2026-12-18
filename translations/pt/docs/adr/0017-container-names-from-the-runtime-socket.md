# 0017. Nomes de contêineres a partir do socket do runtime, desativado por padrão {#0017-container-names-from-the-runtime-socket-off-by-default}

- **Status:** Proposto
- **Data:** 2026-12-14
- **Decisores:** Dono do projeto

## Contexto {#context}

O coletor de cgroup rotula as séries de um contêiner com o caminho do seu scope, como `system.slice/docker-<64 hexadecimal digits>.scope`. Um achado sobre esse scope nomeia um identificador, e quem lê precisa traduzi-lo com as ferramentas do próprio runtime. O identificador também muda cada vez que o contêiner é criado de novo, então uma lista de caminhos escrita à mão fica desatualizada depois da próxima implantação. O coletor aceita `*` em um componente do caminho, o que encontra os novos scopes, e deixa os nomes em aberto.

O nome de um contêiner só é conhecido pelo runtime. O caminho do cgroup e o `/proc` carregam o identificador. Os arquivos que o runtime mantém em seu diretório de dados também carregam o nome, mas o layout deles pertence ao runtime e à sua versão, e por padrão só o root pode lê-los.

O [ADR 0008](0008-cloud-native-agent-contract.md), ponto 5, diz que o agente lê arquivos e chama `statvfs`, não faz nenhuma chamada de rede e não abre nenhuma porta. O [CONTRIBUTING.md](../../CONTRIBUTING.md) pede um ADR antes de uma mudança que abra uma conexão de rede. Uma requisição por um socket Unix não é uma chamada de rede, mas é uma requisição a outro processo, respondida com a autoridade do socket. No Docker, a permissão para abrir o socket equivale a ser root no host.

## Decisão {#decision}

Vamos adicionar uma consulta opcional, `collectors.cgroup.names`, e deixá-la desativada por padrão. Quando ela está ligada, o coletor de cgroup envia uma única requisição fixa, `GET /containers/json`, pelo socket Unix indicado por `socket` (`/var/run/docker.sock` por padrão), e guarda da resposta apenas o identificador e os nomes. O rótulo `container` é acrescentado às séries de um scope que o runtime nomeia. O rótulo `cgroup` permanece.

A consulta é limitada e não pode interromper a rodada:

- A requisição é uma constante. Nenhum valor do host chega a ela, e nenhum outro verbo ou caminho é enviado.
- A troca inteira tem um prazo (`timeout`, 500 ms por padrão), e a resposta é limitada a 4 MiB.
- Um nome só é aceito se corresponder a `[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`. Qualquer outra coisa é ignorada, porque a resposta é entrada não confiável.
- Ela roda em uma única thread, e uma consulta que ainda não retornou nunca é iniciada duas vezes.
- Os nomes ficam em cache, e um contêiner que o runtime não listou só é consultado de novo depois de `retry` (30 s por padrão).
- Uma falha deixa as séries sem nome e aparece como uma nota no coletor, com o motivo: o socket não existe, não pode ser aberto, não respondeu a tempo ou respondeu outra coisa.

Esta é uma exceção ao ponto 5 do ADR 0008 e a nada mais nele. O agente continua sem abrir porta alguma, sem fazer chamadas de rede e sem escrever nada de novo.

## Alternativas consideradas {#alternatives-considered}

- **Ler os arquivos do runtime em disco.** O layout é privado de cada runtime e versão, as instalações rootless o mantêm em outro lugar, e lê-lo exige o mesmo privilégio que o socket, sem uma interface que o runtime prometa manter.
- **Uma tabela de identificadores e nomes na configuração.** Precisa de um operador para mantê-la e fica desatualizada depois da próxima implantação. É também o tipo de mapeamento predefinido que o projeto evita.
- **Executar o cliente de linha de comando do runtime.** O ADR 0008 mantém subprocessos fora do agente, a imagem precisaria do cliente, e a permissão do socket é necessária de qualquer forma.
- **A interface de runtime de contêineres ou a API do Kubernetes.** Ambas precisam de credenciais e de uma conexão com um servidor. No Kubernetes, os nomes do pod, do namespace e do nó já vêm da downward API, como o ADR 0008 decidiu. Os scopes no formato `cri-containerd-<id>.scope` deliberadamente não são consultados.
- **Um proxy de filtragem na frente do socket.** Ele limita o que o agente poderia pedir, e o guia de implantação recomenda um onde o socket não é aceitável. O agente não distribui um.
- **Deixar todos os scopes sem nome.** Isso continua sendo o padrão, e o operador traduz à mão.

## Consequências {#consequences}

- **Positivo:**
  - Achados e séries sobre um contêiner trazem o nome dele, sem um mapeamento para manter.
  - Um host que não liga a opção permanece inalterado.
- **Negativo:**
  - **Ligar a opção amplia o que um agente comprometido pode fazer.** O agente normalmente roda sem privilégios, sem nenhuma capacidade, e pode ler o que o seu usuário pode ler. Com acesso ao socket do Docker, ele pode pedir qualquer coisa ao runtime e, enquanto a opção estiver ligada, o dano de um bug no agente é root no host. A documentação diz isso e recomenda um proxy de filtragem somente leitura onde isso não for aceitável.
  - A lista que o runtime devolve também contém o comando e os rótulos de cada contêiner. O agente lê essa resposta para a memória, guarda o identificador e os nomes e descarta o resto. Não grava o resto em log nem em registros.
  - A série de um contêiner muda de identidade uma vez, quando o seu nome passa a ser conhecido, e a nova série começa sem o histórico da antiga.
  - Os nomes de contêineres podem ser sensíveis. Os registros os carregam, e não há mascaramento.
  - Existe mais uma thread enquanto a opção está ligada. Um connect em um socket cujo backlog está cheio não tem timeout próprio: a rodada deixa de esperar no prazo, e a thread pode continuar bloqueada. Isso decorre do código e não foi testado.
- **Desdobramentos:**
  - Verificar e, até lá, manter marcados como Verify: a API compatível do Podman em um host real (só um servidor falso a cobre), o Podman rootless, o driver `cgroupfs` com um runtime real, o containerd e o CRI-O.
  - Verificar a opção sob a unit systemd reforçada, com `SupplementaryGroups=` e `DynamicUser=yes`. Só foi testado um usuário comum no grupo `docker`, sem a unit.
  - Decidir se uma receita para um proxy de filtragem somente leitura deve ser publicada.
  - O dono do projeto decide se este ADR é aceito. Até lá, a opção continua desativada por padrão, e a consulta pode ser removida sem mexer no resto do coletor.
