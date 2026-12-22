# Política de segurança {#security-policy}

## Versões suportadas {#supported-versions}

O Sysora ainda não chegou à versão 1.0. Até lá, apenas o commit mais recente do branch `main` é suportado. Não é feito backport das correções para commits, tags ou releases mais antigos.

| Versão | Suportada |
| --- | --- |
| `main` mais recente | Sim |
| Qualquer outra | Não |

## O que o Sysora faz hoje {#what-sysora-does-today}

Estes fatos definem a superfície de ataque segundo a qual um relato é avaliado.

- O agente é somente leitura. Ele lê `/proc`, `/sys` e a hierarquia do cgroup v2, e escreve apenas seus próprios registros (no stdout e, opcionalmente, em um arquivo rotativo), seus logs e seu arquivo de status.
- Ele não abre nenhuma porta e não faz nenhuma chamada de rede.
- Ele não precisa de nenhuma capacidade e roda como um usuário sem privilégios.
- Uma configuração opcional, `collectors.cgroup.names`, vem desligada por padrão. Quando ligada, o agente envia uma requisição de leitura ao socket Unix do runtime de contêineres. Isso não abre nenhuma porta nem faz nenhuma chamada de rede, mas a permissão para abrir um socket do Docker equivale a ter root no host.
- Não existem funcionalidades de remediação. O Sysora não consegue reiniciar um serviço, alterar uma configuração nem executar um comando em um host.
- Os componentes que a documentação descreve como propostas, como o Hub, o transporte autenticado e o Reasoner, não estão implementados.

## Como reportar uma vulnerabilidade {#reporting-a-vulnerability}

Não abra uma issue, um pull request ou uma discussão públicos para uma suspeita de vulnerabilidade.

Reporte-a de forma privada pelo recurso de relato privado de vulnerabilidades do GitHub:

1. Abra a aba Security do repositório em https://github.com/cspatric/sysora/security.
2. Escolha **Report a vulnerability**.
3. Descreva o problema e envie o formulário.

Detalhes que ajudam:

- a versão ou o commit (`sysora version`) e como ele roda: pacote npm, binário de release, serviço systemd, contêiner ou DaemonSet do Kubernetes
- os passos ou a prova de conceito que reproduzem o problema
- o impacto, como você o entende, e uma sugestão de correção, se você tiver uma

Se o formulário não estiver disponível para você, abra uma issue pública que diga apenas que você precisa de um canal privado para um relato de segurança, sem nenhum detalhe técnico, e um mantenedor responderá ali.

## Escopo {#scope}

Dentro do escopo:

- o binário `sysora` e os crates deste repositório: agente, coletores, observadores, mecanismo de eventos, modelos, detecção de nuvem e de host, e a linha de comando
- as verificações de integridade do pacote de modelos: qualquer forma de carregar um arquivo de modelo que falhe na verificação do digest SHA-256, de contornar o orçamento de memória ou de fazer o parser de um manifesto ou de um arquivo de pesos se comportar de forma incorreta
- o launcher do npm e os scripts que preparam e publicam os pacotes npm
- a imagem de contêiner, os manifestos do Kubernetes e a unit do systemd, incluindo o reforço de segurança que não surte efeito ou configurações que concedem mais acesso do que o necessário
- os workflows em `.github`, por exemplo injeção de script, permissões de token amplas demais ou qualquer coisa que possa adulterar um artefato de release

O DaemonSet compartilha os namespaces de PID e de rede do nó e monta o sistema de arquivos do nó somente para leitura, para poder observá-lo. Isso é intencional: um relato deve mostrar um acesso além desse.

Fora do escopo:

- funcionalidades que ainda não existem, incluindo o Hub, o transporte autenticado, a remediação e o Reasoner
- vulnerabilidades em dependências de terceiros que o Sysora não alcança: reporte-as ao projeto de origem e avise-nos se um release distribuir uma versão afetada
- problemas que exigem um atacante que já seja root no host, ou que já possa alterar o arquivo de configuração, o pacote de modelos junto com seu manifesto ou o arquivo da unit
- negação de serviço causada por uma configuração que o administrador escreveu
- relatos de scanners automatizados sem impacto demonstrado, engenharia social e ataques físicos

## Integridade dos releases {#release-integrity}

Os pré-lançamentos são publicados no GitHub, no `ghcr.io` e no npm. O workflow de release publica cada arquivo compactado com um arquivo SHA-256 e não assina nada, então o checksum detectaria um download corrompido, mas não provaria quem publicou o arquivo.

## Metas de resposta {#response-targets}

Estas são metas, não promessas. O Sysora é um projeto pequeno e os tempos de resposta podem atrasar.

| Etapa | Meta |
| --- | --- |
| Confirmar o recebimento do relato | 5 dias úteis |
| Confirmar ou recusar o relato e avaliar sua gravidade | 10 dias úteis |
| Corrigir ou mitigar um problema confirmado | 90 dias, prazo menor para problemas graves |

Manteremos você a par do andamento, daremos crédito a você no aviso de segurança, a menos que prefira não ter seu nome divulgado, e publicaremos o aviso assim que houver uma correção disponível. Pedimos que você mantenha os detalhes em sigilo até lá, e por no máximo 90 dias após o relato. Se uma correção precisar de mais tempo, avisaremos e combinaremos uma data com você.

## Porto seguro {#safe-harbor}

Consideramos autorizada a pesquisa feita de boa-fé e dentro desta política, e não moveremos nem apoiaremos ação judicial contra ela. Boa-fé significa:

- você testa apenas sistemas que são seus ou que você tem permissão para testar
- você acessa apenas os dados necessários para demonstrar o problema e não modifica, apaga nem compartilha dados que não são seus
- você não degrada o serviço de terceiros e não usa engenharia social
- você reporta com rapidez e mantém os detalhes em sigilo até que o aviso de segurança seja publicado

Esta é uma declaração de intenção dos mantenedores, não um contrato. Ela cobre apenas este projeto: não autoriza testes no GitHub, em registries de contêineres, em provedores de nuvem nem em qualquer outro terceiro, e não os vincula.
