# Linha de comando {#command-line}

O binário `sysora` vem do crate `sysora-cli`. É uma camada fina sobre a biblioteca `sysora-agent`: a maioria dos comandos carrega a configuração, chama a biblioteca e imprime o resultado. Esta página é a referência dos comandos. As chaves de configuração estão em [configuration.md](configuration.md).

A versão é `0.1.0-alpha.3`, um pré-lançamento. Instale-o com `npm install -g sysora@next`, ou baixe um binário estático do [release](https://github.com/cspatric/sysora/releases/tag/v0.1.0-alpha.3), ou compile um a partir do código-fonte com `cargo build --release -p sysora-cli`, ou execute-o com `cargo run -p sysora-cli -- <command>`. [Implantação](deployment.md) cobre as outras formas de instalá-lo.

Esta página descreve o repositório. Estes chegaram na `0.1.0-alpha.2`, e os binários da `0.1.0-alpha.1` não os têm: os comandos `init`, `agent start`, `agent stop`, `stop`, `incidents`, `diagnose`, `models install` e `completions`, o menu da primeira execução, o arquivo de configuração do usuário, o código de saída 130, o campo `pid` do arquivo de status e a linha `[info]` que o `doctor` imprime quando não existe arquivo de configuração.

## Convenções {#conventions}

```text
sysora [--config <PATH>] <COMMAND>
```

- `--config <PATH>` é global, então também pode vir depois do comando. A variável de ambiente `SYSORA_CONFIG` faz o mesmo. Sem nenhum dos dois, vale o primeiro arquivo que existir nesta ordem: o arquivo do usuário, `$XDG_CONFIG_HOME/sysora/sysora.toml` ou `~/.config/sysora/sysora.toml` (o root nunca o lê), depois `/etc/sysora/sysora.toml`. Quando nenhum existe, valem os padrões embutidos. Um caminho explícito que não pode ser lido ou interpretado é um erro. O mesmo vale para um arquivo que a busca encontra e que é inválido: a busca não passa para o arquivo seguinte.
- O agente escreve **registros** (achados e mudanças de incidentes) no stdout como linhas JSON, e seus próprios **logs** no stderr. O nível e o formato dos logs, `text` ou `json`, vêm de `[logging]`. Só o `run` produz logs.
- Um comando que falha imprime `error: <message>` no stderr.
- Um comando cuja saída é cortada por um pipe fechado, como `sysora snapshot | head` ou `sysora incidents --format json | head`, sai com 0.
- `sysora` sem comando imprime a ajuda e sai com 2. A exceção é uma primeira execução em um terminal, em que ele abre [um menu](#the-welcome-menu) no lugar da ajuda.

| Código de saída | Significado |
| --- | --- |
| `0` | Sucesso. |
| `1` | Falha: uma verificação que falhou, um agente não saudável, uma configuração inválida, um arquivo de status ilegível, um assistente que não conseguiu escrever seu arquivo, um agente que não pôde ser iniciado ou parado, um incidente que não existe, um pacote de modelos que não pôde ser instalado. |
| `2` | Erro de uso: uma flag desconhecida, um valor inválido ou nenhum comando. |
| `130` | Interrompido: o assistente do `init`, ou o menu de boas-vindas, foi cancelado com Esc ou Ctrl-C, ou encerrado por SIGINT, SIGTERM ou SIGHUP. Nada foi escrito. [`diagnose`](#diagnose) também sai com 130 quando SIGINT ou SIGTERM o interrompe antes do fim, depois de imprimir o relatório das rodadas que foram executadas. |

## Comandos {#commands}

| Comando | O que faz |
| --- | --- |
| [`init`](#init) | Cria um arquivo de configuração por meio de um assistente guiado. |
| [`agent start`](#agent-start) | Inicia o agente em segundo plano e espera até que ele reporte. |
| [`agent stop`](#agent-stop-and-stop) | Pede ao agente que pare e espera até que ele tenha parado. |
| [`stop`](#agent-stop-and-stop) | O mesmo que `agent stop`. |
| [`incidents`](#incidents) | Lista os incidentes que o agente abriu, ou mostra um em detalhe. |
| [`diagnose`](#diagnose) | Executa uma verificação curta deste host e imprime o que os observadores encontram. |
| [`run`](#run) | Executa o agente até receber SIGINT ou SIGTERM. |
| [`snapshot`](#snapshot) | Coleta duas vezes e imprime o que os coletores veem. |
| [`status`](#status) | Imprime o arquivo de status de um agente em execução. |
| [`health`](#health) | Probe para contêineres e Kubernetes. |
| [`doctor`](#doctor) | Verifica a configuração, o host e o pacote de modelos. |
| [`config check`](#config-check-and-config-show) | Valida a configuração. |
| [`config show`](#config-check-and-config-show) | Imprime a configuração efetiva como TOML. |
| [`models list`](#models-list-models-verify-and-models-install) | Lista os modelos do pacote instalado. |
| [`models verify`](#models-list-models-verify-and-models-install) | Verifica o digest SHA-256 de cada arquivo de modelo. |
| [`models install`](#models-install) | Verifica um pacote e o copia para o diretório de modelos. |
| [`replay`](#replay-and-trace) | Executa a análise de novo sobre um trace gravado. |
| [`trace`](#replay-and-trace) | Resume um trace gravado. |
| [`completions`](#completions) | Imprime o script de autocompletar de um shell. |
| [`version`](#version) | Imprime a versão e o alvo do build. |

## `init` {#init}

```console
$ sysora init [--output <PATH>] [--dry-run] [--force] [--no-animation]
$ sysora init --non-interactive [--output <PATH>] [--dry-run] [--force] [<answer options>]
```

Cria um arquivo de configuração por meio de um assistente guiado. Em um terminal, mostra um banner, inspeciona o host enquanto um spinner gira, faz algumas perguntas com listas para escolher, mostra o arquivo que está prestes a escrever e só o escreve depois de uma confirmação. Com `--non-interactive`, não pergunta nada e monta o arquivo a partir dos padrões e das opções de resposta, de modo que um script possa executá-lo.

Ele pergunta apenas sobre as configurações que o agente lê hoje: o intervalo, os coletores, os grupos de contêineres, os sinks, o arquivo de status, o gravador, os logs e a memória para modelos. Provedores, credenciais, um modelo de linguagem, remediação e autoridade do operador não são oferecidos, porque nada os lê ainda. São Conceptual e aguardam o [marco I0](roadmap.md#i0-providers-credentials-and-sysora-init) e o [ADR 0018](adr/0018-operator-authority-in-a-policy-file.md). O [ADR 0019](adr/0019-interactive-setup-in-the-cli.md) registra por que o assistente é um comando do binário e não um script de instalação.

O `init` não carrega a configuração atual, então funciona mesmo quando o arquivo existente está quebrado. Para inspecionar o host, ele executa cada coletor uma vez, detecta o ambiente, procura o pacote de modelos e confere se o socket do Docker existe, tudo com os caminhos embutidos. Como os outros comandos, usa o pacote de modelos que está ao lado do seu próprio executável quando o diretório de modelos embutido não existe ([ADR 0021](adr/0021-model-pack-next-to-the-binary.md)). Não faz nenhuma chamada de rede e nunca abre o socket.

### Opções {#options}

| Opção | Significado |
| --- | --- |
| `--output <PATH>` | Onde escrever o arquivo. Sem ela, decide o `--config` global ou o `SYSORA_CONFIG`, e depois o [lugar padrão](#where-it-writes). |
| `--non-interactive` | Não pergunta nada: usa os padrões e as opções de resposta. |
| `--dry-run` | Não escreve nada. Com `--non-interactive`, imprime o arquivo. No assistente interativo, pergunta tudo, mostra o arquivo e termina sem salvar. |
| `--force` | Substitui um arquivo existente, mantendo um backup dele. No assistente interativo, pula a pergunta sobre substituir o arquivo. |
| `--no-animation` | Desliga as animações. Elas também ficam desligadas quando `CI` ou `SYSORA_NO_ANIMATION` está definida ou `TERM` é `dumb`. Veja [o que o terminal consegue mostrar](../crates/prompt/README.md#what-the-terminal-can-show). |

As opções de resposta exigem `--non-interactive`. Sem ele, são um erro de uso, porque o assistente interativo faz todas as perguntas por conta própria e, de outro modo, as ignoraria:

| Opção | Padrão | Significado |
| --- | --- | --- |
| `--interval <DURATION>` | `10s` | Tempo entre duas rodadas de coleta. |
| `--collectors <LIST>` | todos | Coletores a habilitar, separados por vírgulas. Um nome desconhecido é um erro de uso que lista os válidos. |
| `--sink <SINK>` | `stdout` | Para onde vão os registros: `stdout`, `file` ou `both`. |
| `--sink-path <PATH>` | o arquivo de registros | Arquivo para `--sink file` e `--sink both`. É um erro com `stdout`. |
| `--status-path <PATH>` | o arquivo de status | Onde o agente escreve seu status. |
| `--no-status` | desligado | Não escreve um arquivo de status. Conflita com `--status-path`. |
| `--record` | desligado | Grava cada rodada em um arquivo de trace. |
| `--record-path <PATH>` | o arquivo de trace | Arquivo de trace para `--record`. Exige `--record`. |
| `--log-level <LEVEL>` | `info` | `error`, `warn`, `info`, `debug` ou `trace`. |
| `--log-format <FORMAT>` | `text` | `text` ou `json`. |

O arquivo de registros, o arquivo de status e o arquivo de trace dependem de quem executa o comando, veja [Onde ele escreve](#where-it-writes). Um caminho dado a uma opção deve ser absoluto, e um caminho relativo é um erro que cita a opção. Os grupos de contêineres, os nomes dos contêineres e a memória para modelos só são perguntados no assistente interativo e mantêm seus padrões com `--non-interactive`.

### O que ele pergunta {#what-it-asks}

As perguntas vêm nesta ordem, e uma pergunta que não se aplica é pulada.

1. **Este host.** Uma nota com o que a inspeção encontrou: o ambiente, quantos coletores podem rodar aqui e quais não podem, o estado do pacote de modelos e se a configuração é para o root ou para o seu usuário. Não pergunta nada.
2. **Intervalo.** A cada 2 segundos, a cada 10 segundos (recomendado e padrão), a cada 30 segundos, a cada minuto, ou outro valor de pelo menos 1 segundo, digitado como `45s`, `5m` ou `1h`.
3. **Coletores.** Uma lista de todos os coletores. Os que podem rodar aqui vêm marcados, e o que não pode vem desmarcado, com o motivo. Pelo menos um deve continuar marcado.
4. **Contêineres.** Só quando o coletor `cgroup` está marcado e a inspeção encontrou grupos de contêineres: Docker com cgroups do systemd, Docker com cgroupfs ou Podman. Cada grupo deixado marcado vira um padrão em `collectors.cgroup.paths`. Quando mais contêineres correspondem do que `max_cgroups` permite, ele informa isso. Quando um grupo do Docker é escolhido e o socket do Docker existe, avisa que o acesso ao socket equivale ao de root e pergunta se deve mostrar nomes de contêineres em vez de ids, com não como resposta padrão.
5. **Registros.** A tela, um arquivo ou ambos, e o caminho do arquivo.
6. **Arquivo de status.** O lugar recomendado para este usuário, outro lugar, ou nenhum arquivo de status, o que impede `sysora status`, `sysora health`, `sysora agent start` e `sysora stop` de funcionar.
7. **Gravador.** Se deve gravar cada rodada em um [trace](recording.md), com uma estimativa do disco que isso ocupa por dia no intervalo escolhido, a partir de cerca de 2,2 quilobytes por rodada, como medido em um host real, e o caminho do trace. O padrão é não.
8. **Configurações avançadas.** Se deve alterar o nível de log, o formato do log e a memória para modelos, em megabytes. O padrão é não.
9. **Onde salvar.** Só quando `--output`, `--config` e `SYSORA_CONFIG` não definem, e nunca com `--dry-run`: o lugar padrão para este usuário, ou um caminho digitado. Um caminho digitado pode começar com `~/`, caso contrário deve ser absoluto, e não pode ser um diretório. Quando o arquivo existe, pergunta `Replace it? A backup of the old file is kept.` e pede outro caminho quando a resposta é não. `--force` pula a pergunta.
10. **Revisão.** O arquivo que ele escreveria é mostrado. As escolhas são salvá-lo, recomeçar ou cancelar. Com `--dry-run`, a primeira escolha é terminar sem salvar.

Depois de salvar, ele imprime o caminho, o backup quando há um e os próximos passos: [`sysora doctor`](#doctor), [`sysora diagnose`](#diagnose), [`sysora agent start`](#agent-start), `sysora status` e `sysora stop`. Avisa quando o arquivo fica em um lugar que os comandos não procuram, porque `--config` ou `SYSORA_CONFIG` passa a ser necessário para usá-lo. Também informa quando existe um arquivo para todo o sistema e o arquivo do usuário tem precedência sobre ele.

As setas para cima e para baixo movem a seleção, Enter escolhe, Espaço marca ou desmarca um item em uma lista com várias escolhas, e Esc cancela. [O crate prompt](../crates/prompt/README.md#keys) lista todas as teclas.

### O que ele escreve {#what-it-writes}

O arquivo lista apenas as configurações que diferem dos padrões embutidos. Um cabeçalho de três linhas de comentário vem primeiro: ele diz que `sysora init` escreveu o arquivo, que só as configurações que diferem dos padrões estão listadas e que `sysora config show` imprime todas elas. As seções vêm em seguida, em uma ordem fixa, e as chaves de cada seção são ordenadas por nome. Como root, `--non-interactive` sem opções de resposta escreve só o cabeçalho, que é uma configuração válida.

Este é o arquivo de um usuário comum que executa `sysora init --non-interactive --interval 5m --collectors memory,load,cpu --log-level debug --log-format json`, sem o cabeçalho:

```toml
[agent]
interval = "5m"

[store]
stale_after = "30m"

[collectors]
enabled = [
    "memory",
    "load",
    "cpu",
]

[status]
path = "/run/user/1000/sysora/status.json"

[logging]
format = "json"
level = "debug"
```

`store.stale_after` está no arquivo porque o intervalo o exige: ele deve valer pelo menos três intervalos, e o assistente o eleva a seis intervalos quando isso é mais do que o seu padrão de 10 minutos. `status.path` está no arquivo porque o padrão, `/run/sysora/status.json`, é um caminho de sistema que um usuário comum normalmente não consegue criar, então um arquivo escrito para um usuário comum o define, a menos que o arquivo de status esteja desligado.

Antes de tocar no disco, o `init` interpreta o texto que produziu com o leitor que o agente usa e compara o resultado com a configuração que foi escolhida. Se forem diferentes, ele para com `the configuration did not read back as intended, so nothing was written`. Também para quando o agente recusaria a configuração. A escrita é atômica: o texto vai para um arquivo temporário no mesmo diretório, que é sincronizado e renomeado sobre o destino, e os diretórios que faltam são criados. Um arquivo existente só é substituído com `--force`, ou depois da pergunta no assistente interativo, e antes disso uma cópia dele é mantida como `<file>.bak-YYYYMMDD-HHMMSS`, em UTC.

### Onde ele escreve {#where-it-writes}

O arquivo vai para `--output`. Sem ele, vai para o caminho do `--config` global ou de `SYSORA_CONFIG`. Sem esses, vai para o padrão de quem executa o comando. Uma variável de ambiente só conta quando contém um caminho absoluto.

| | Usuário comum | Root |
| --- | --- | --- |
| Configuração | `$XDG_CONFIG_HOME/sysora/sysora.toml`, ou `~/.config/sysora/sysora.toml` | `/etc/sysora/sysora.toml` |
| Arquivo de status | `$XDG_RUNTIME_DIR/sysora/status.json`, ou `status.json` no diretório de estado | `/run/sysora/status.json` |
| Arquivo de registros e trace | `records.jsonl` e `trace.jsonl` no diretório de estado, que é `$XDG_STATE_HOME/sysora` ou `~/.local/state/sysora` | `records.jsonl` e `trace.jsonl` em `/var/lib/sysora` |

Um arquivo salvo fora dos lugares da [busca](#conventions) não é encontrado pelos outros comandos, a menos que `--config` ou `SYSORA_CONFIG` aponte para ele, e o assistente avisa isso.

### Cancelamento {#cancelling}

Esc e Ctrl-C em qualquer pergunta cancelam o assistente, e SIGINT, SIGTERM e SIGHUP também. Nada é escrito, o terminal é restaurado, o assistente imprime `Cancelled. Nothing was written.` e o código de saída é 130. Uma entrada padrão que termina antes de as perguntas serem respondidas é uma falha com saída 1, não um cancelamento.

Os sinais são tratados só enquanto as perguntas estão na tela. Quando o assistente ou o menu termina, eles voltam ao efeito padrão, então Ctrl-C encerra a verificação do host que o menu inicia.

### Não interativo {#non-interactive}

Sem um terminal e sem `--non-interactive`, o `init` se recusa a adivinhar:

```console
$ sysora init < /dev/null
error: sysora init asks questions and needs a terminal, pass --non-interactive to use the defaults and the options instead
```

Com `--non-interactive`, ele monta o arquivo a partir dos padrões e das opções de resposta, interpreta o texto de volta e o compara antes de escrever, como faz o assistente interativo, e imprime `Wrote <path>`. O primeiro comando abaixo escreve o arquivo que vem depois deles. O segundo o lê de volta, o terceiro mostra que um arquivo existente não é substituído sem `--force`, e o quarto o substitui e mantém um backup:

```console
$ sysora init --non-interactive --output /home/me/sysora.toml --interval 30s --sink file --sink-path /home/me/records.jsonl --no-status
Wrote /home/me/sysora.toml
$ sysora config check --config /home/me/sysora.toml
configuration is valid (/home/me/sysora.toml)
$ sysora init --non-interactive --output /home/me/sysora.toml
error: /home/me/sysora.toml already exists, pass --force to replace it (a backup is kept)
$ sysora init --non-interactive --output /home/me/sysora.toml --force
Wrote /home/me/sysora.toml
Kept the previous file as /home/me/sysora.toml.bak-20261214-165000
```

```toml
[agent]
interval = "30s"

[[sinks]]
keep = 3
kind = "file"
max_bytes = 67108864
path = "/home/me/records.jsonl"

[status]
enabled = false
```

`--dry-run` imprime o arquivo no stdout e não escreve nada. Um valor inválido de uma opção de resposta é recusado antes que algo seja escrito. Um coletor desconhecido, um nível ou formato de log que não está na lista, `--no-status` com `--status-path` e `--record-path` sem `--record` são erros de uso com saída 2. `--sink-path` sem um sink de arquivo, um caminho relativo e um intervalo abaixo de 1 segundo saem com 1 e uma mensagem que cita a causa.

O `init` sai com 0 quando escreveu o arquivo ou terminou um dry run, e com 1 quando não conseguiu: um arquivo existente sem `--force`, nenhum terminal, um valor recusado, um caminho em que não pode escrever ou uma entrada que terminou antes da hora. Sai com 2 em um erro de uso e com 130 quando foi cancelado.

### O menu de boas-vindas {#the-welcome-menu}

`sysora` sem argumentos abre um menu em vez de imprimir a ajuda quando todas estas condições são verdadeiras: a entrada padrão e a saída padrão são ambas terminais, `SYSORA_CONFIG` não está definida e não existe arquivo de configuração em nenhum lugar da [busca](#conventions). Isso é uma primeira execução. É o que o `sysora` faz na primeira vez depois de `npm install -g sysora@next`, porque o npm não executa nenhum script ao instalar o pacote. O menu oferece:

| Escolha | O que faz |
| --- | --- |
| Configurar o Sysora | O assistente descrito acima, que também pergunta onde salvar o arquivo. |
| Verificar este host | Executa [`sysora doctor`](#doctor) e sai com o código dele. |
| Mostrar os comandos | Imprime a ajuda que `sysora --help` imprime e sai com 0. |
| Sair | Imprime `Run sysora again whenever you want to set it up` e sai com 0. |

Esc e Ctrl-C saem do menu com 130. O menu só abre para `sysora` sozinho, então qualquer argumento o pula. Em um script ou em um pipe, com `SYSORA_CONFIG` definida, ou assim que existe um arquivo de configuração, `sysora` sem comando imprime a ajuda e sai com 2.

**Verify.** O assistente interativo e o menu são testados com terminais controlados por script e com um pseudoterminal real, no qual o binário roda com `TERM` definido como `xterm-256color` ou como `dumb`. Esses testes enviam SIGTERM, SIGINT e SIGHUP ao assistente e SIGINT ao menu. O assistente e o menu não foram verificados em outros terminais, no tmux ou no screen, nem em nenhum sistema além do Linux.

## `agent start` {#agent-start}

```console
$ sysora agent start
```

Inicia o agente em segundo plano e retorna quando o agente reportou seu status. Executa este mesmo binário de novo como [`sysora run`](#run), com o mesmo arquivo de configuração. Use-o para executar o agente como o usuário atual, sem um gerenciador de serviços. [Implantação](deployment.md#without-root-access) mostra como fazer o mesmo à mão, e [a unit](deployment.md#bare-metal-or-vm-with-systemd) mostra o caso do systemd.

O comando não tem opções próprias. `--config` e `SYSORA_CONFIG` escolhem a configuração, como em todos os comandos. Ele segue esta ordem, e um passo que falha o encerra com saída 1:

1. **O arquivo de status está ligado.** `[status] enabled` deve ser `true`, que é o padrão. O Sysora encontra o agente de novo pelo arquivo de status, então um agente iniciado sem ele rodaria onde `sysora stop`, `sysora status` e `sysora health` não conseguem vê-lo. Nada é criado nesse caso.
2. **Ainda não há agente rodando.** Lê o arquivo de status em `status.path` e procura o processo que o escreveu, como faz o [`stop`](#how-the-agent-is-found). Não inicia um segundo agente ao lado de um que está rodando, e não inicia quando não consegue saber se há um rodando.
3. **O arquivo de status pode ser escrito.** Cria o diretório de `status.path` quando ele falta, como faz o agente, cria nele um arquivo de probe chamado `.sysora-probe-<pid>`, com o pid do comando, e remove o arquivo em seguida. Se qualquer parte disso falhar, o comando termina aqui: não imprime nada no stdout, não cria log e não inicia nenhum agente. O agente escreve o arquivo de status nesse diretório a cada rodada, então um agente que não pudesse fazê-lo rodaria onde nada consegue encontrá-lo.
4. **O log.** Abre o arquivo de log, veja [O log](#the-log).
5. **O processo.** Inicia `sysora run`, com `--config <file>` quando a configuração veio de um arquivo. O novo processo não lê nada do terminal, porque sua entrada padrão é `/dev/null`, e escreve sua saída no log. Ele fica em um grupo de processos próprio, então um Ctrl-C no terminal não é enviado a ele.
6. **A espera.** Espera até 10 segundos para que o arquivo de status diga `running` e nomeie o novo processo em `pid`, verificando a cada 100 milissegundos.

Sai com 0 quando iniciou o agente, e com 1 quando não iniciou. Os casos de saída 1 incluem uma configuração inválida, um arquivo de status que não pode ser lido, um diretório de status em que não se pode escrever e um log que não pode ser aberto.

### O que ele imprime {#what-it-prints}

Quando o agente reporta, o comando imprime o id do processo e três linhas:

```console
$ sysora agent start --config /home/me/sysora.toml
Started the agent (pid 1520644).
  config  /home/me/sysora.toml
  log     /home/me/.local/state/sysora/agent.log
  next    sysora status, then sysora stop when you are done
```

`config` é o arquivo que foi carregado, como foi informado, ou `built-in defaults` quando nenhum arquivo foi encontrado. `log` é o arquivo em que esta inicialização escreve. Uma segunda inicialização ao lado de um agente em execução é recusada:

```console
$ sysora agent start --config /home/me/sysora.toml
error: an agent is already running (pid 1520644), stop it first with `sysora stop`
```

Um arquivo de status em que o usuário não pode escrever também é recusado, antes de o log ser aberto. A mensagem cita o caminho, o erro do sistema operacional e a solução:

```console
$ sysora agent start --config /home/me/sysora.toml
error: cannot write the status file /home/me/ro/status.json: Permission denied (os error 13). `sysora agent start` finds the agent again through that file, so it has to be somewhere you can write: `sysora init` sets that up for your user, or change `path` in [status]
```

Quando o agente termina antes de reportar, o comando mostra o final do log: no máximo as últimas 8 linhas que esta inicialização escreveu. Um sink de arquivo em um diretório em que o usuário não pode escrever é uma das causas:

```console
$ sysora agent start --config /home/me/sysora.toml
error: the agent exited right after it started (exit status: 1)
the end of /home/me/.local/state/sysora/agent.log:
  2026-12-14T21:35:29.854896Z  INFO no model pack found, running with the statistical observers only dir=/usr/share/sysora/models
  error: cannot write to /home/me/ro/records.jsonl: Permission denied (os error 13)
```

Quando o agente roda mas não reportou depois de 10 segundos, o comando ainda assim sai com 0. A primeira linha avisa isso, e as três linhas seguintes são as mesmas de cima:

```text
Started the agent (pid 1538249), but it has not reported its status after 10s.
```

Nesse ponto já se pode escrever no diretório do arquivo de status, porque o passo 3 o verificou, e o agente escreve seu primeiro status antes da primeira rodada. Então isto é uma inicialização lenta e não uma configuração errada. O agente continua rodando. Execute [`sysora status`](#status) um pouco depois: assim que o agente tiver reportado, o `stop` também o encontra. Até lá, nada consegue encontrá-lo pelo arquivo de status, então `sysora stop` diz que não há agente para parar, e outro `agent start` inicia um segundo agente. Se ele nunca reportar, pare-o com `kill <pid>`, usando o pid que foi impresso, e leia o log.

O padrão embutido de `status.path`, `/run/sysora/status.json`, fica em um diretório que um usuário comum não pode criar, porque `/run` pertence ao root. Um usuário comum sem arquivo de configuração recebe a recusa acima. Execute [`sysora init`](#init), que escreve um caminho que o usuário pode usar, antes da primeira inicialização, ou defina `path` em `[status]`.

**Verify.** Sem arquivo de configuração, `agent start` foi executado uma vez à mão como usuário comum, em um diretório home vazio, em um build que tem a verificação do diretório de status. Ele saiu com 1 e mostrou a recusa acima, não escreveu nada no stdout e não criou nada no diretório home. Os testes cobrem a recusa com um diretório de status que não pode ser criado, tanto para a verificação quanto para o binário. Nenhum teste nem execução deste build chegou ao caso dos 10 segundos, que exige um agente que leve mais do que isso para reportar. A linha de exemplo vem de um build anterior, no caso que agora é recusado.

### O log {#the-log}

A saída do agente vai para `agent.log` no diretório de estado. Para um usuário comum, o diretório de estado é `$XDG_STATE_HOME/sysora` ou `~/.local/state/sysora`, e para o root, e quando não há diretório home, é `/var/lib/sysora`. O diretório é criado quando falta. O arquivo é criado com o modo 0600 e novas linhas são acrescentadas ao final, então as linhas de execuções anteriores permanecem.

Ele guarda o que o `run` escreve no stderr, que são os logs, no nível e no formato de `[logging]`. Guarda também o que o `run` escreve no stdout, que são os registros de um sink `stdout`. Esse sink é o padrão, então, sem `[[sinks]]`, cada registro de achado e de incidente é uma linha JSON neste arquivo. Adicione um sink de arquivo para manter os registros separados e para que o [`incidents`](#incidents) possa ler os incidentes que foram resolvidos.

Uma inicialização que encontra o log maior que 16 MiB primeiro o move para `agent.log.1` e substitui um `agent.log.1` mais antigo. Nada rotaciona o log enquanto o agente roda.

### O que ele não faz {#what-it-does-not-do}

- Não escreve nenhum arquivo de pid e não se torna um daemon com um fork duplo. O agente é um processo comum do mesmo binário, e o arquivo de status é o que o nomeia.
- Não reinicia o agente depois de uma falha, de um logout ou de um reboot. Um gerenciador de serviços faz isso, veja [Implantação](deployment.md#bare-metal-or-vm-with-systemd).
- Não define prioridade nem limite. Os comandos em [Sem acesso root](deployment.md#without-root-access) iniciam o agente com `nice`, `ionice` e `ulimit`.
- Não para nem substitui um agente que está rodando. Execute `sysora stop` antes.

**Verify.** Uma verificação à mão, em um host, mostrou que fechar o terminal não para o agente. Um shell interativo em um pseudoterminal executou `sysora agent start` e foi fechado. O agente continuou rodando, `sysora status` ainda o mostrava, e `sysora stop` o parou. Nenhum teste cobre isso e não é uma garantia. Não foi verificado em um host em que o systemd-logind tem `KillUserProcesses=yes`, o que pode encerrar o agente quando o usuário faz logout, nem quando um gerenciador de serviços inicia `sysora agent start`. O comando também não foi executado pelo launcher do npm: o launcher inicia o binário da plataforma, e esse binário inicia o `run` a partir do seu próprio caminho.

## `agent stop` e `stop` {#agent-stop-and-stop}

```console
$ sysora agent stop [--timeout <DURATION>]
$ sysora stop [--timeout <DURATION>]
```

Pede ao agente que pare e espera até que ele tenha parado. `stop` é um nome mais curto para `agent stop`: os dois são o mesmo comando e aceitam a mesma opção. Ele para o agente que o [`agent start`](#agent-start) iniciou, e qualquer outro agente que escreva o arquivo de status da configuração, como um que o `run` iniciou em outro terminal, desde que o processo pertença ao seu usuário ou você seja root.

| Opção | Padrão | Significado |
| --- | --- | --- |
| `--timeout <DURATION>` | `10s` | Quanto esperar para o processo terminar depois do sinal, como `500ms`, `5s` ou `1m`. Um valor que não é uma duração é um erro de uso. |

### Como o agente é encontrado {#how-the-agent-is-found}

Não há arquivo de pid. O agente registra seu id de processo no arquivo de status, em `pid`, e o `stop` o lê ali, a partir de `status.path`. Por isso ele precisa de `[status] enabled = true` e da mesma configuração do agente. Estes são os primeiros campos do arquivo:

```console
$ sysora status --format json --config /home/me/sysora.toml | head -8
{
  "version": "0.1.0-alpha.3",
  "running": true,
  "pid": 1550857,
  "started_at": 1797285069164,
  "updated_at": 1797285069165,
  "interval": "2s",
  "ticks": 1,
```

`stop` lê `running`, `pid`, `started_at`, `updated_at` e `interval`. Só confia no pid depois de examinar o processo:

- `/proc/<pid>/stat` deve existir, e o processo não pode ser um zumbi.
- `/proc/<pid>/comm` deve dizer `sysora`.
- O processo deve ter iniciado dentro de 60 segundos de `started_at` no arquivo de status. O horário de início do processo vem do seu `stat` e do horário do boot em `/proc/stat`. Um processo que recebeu o número de um agente que não existe mais falha nesta verificação.

O que o `stop` faz depende do arquivo de status e dessas verificações. Um arquivo de status está atualizado quando não é mais antigo que três intervalos, o limite que o [`health`](#health) usa.

| O arquivo de status | O processo | O que o `stop` imprime | Saída |
| --- | --- | --- | --- |
| não existe | | `There is no status file at <path>, so there is no agent to stop here.` | `0` |
| diz que o agente parou | | `The agent is not running, it stopped <age> ago.` | `0` |
| diz que ele roda | é o agente | Envia SIGTERM, espera e depois imprime `Stopped the agent (pid <pid>).` | `0` |
| diz que ele roda | terminou antes de o sinal chegar | `The agent (pid <pid>) had already exited.` | `0` |
| diz que ele roda e não está atualizado | não existe, ou não é o agente | `The agent is not running: process <pid> is gone and the status file is stale.` | `0` |
| diz que ele roda e está atualizado | não existe | `error: cannot tell whether the agent that updates <path> is running here: no process <pid> exists here, but the status was updated <age> ago, so the agent may run in another pid namespace such as a container` | `1` |
| diz que ele roda e está atualizado | não é o agente | `error: cannot tell whether the agent that updates <path> is running here: process <pid> cannot be the agent: <reason>` | `1` |
| diz que ele roda e não tem `pid` | | `error: cannot tell whether the agent that updates <path> is running here: the status file does not name the process, it was written by an older version` | `1` |
| não pode ser lido, ou não é válido | | `error: cannot read <path>: <cause>`, ou `error: <path> is not a valid status file: <cause>` | `1` |

O motivo de um processo que não é o agente é ``the process is `sleep`, not `sysora` ``, com o nome do outro programa, ou `the process started at <time>, but the agent that wrote the status started at <time>`. Quando o arquivo de status está atualizado e o processo não corresponde, o `stop` se recusa a adivinhar: o agente pode estar vivo onde este comando não consegue vê-lo. Ele nunca envia sinal a um processo que não é o agente. Um processo que passa nas verificações é parado seja qual for a idade do arquivo, então um agente travado que parou de atualizá-lo também pode ser parado.

### O que ele envia {#what-it-sends}

Envia SIGTERM a esse único processo, não ao seu grupo, e nunca SIGKILL. O agente para como o [`run`](#run) descreve: faz flush dos sinks, escreve um status final com `running` definido como false e sai com 0. O arquivo de status permanece, então um `stop` posterior o encontra e diz que o agente não está rodando.

Depois, o `stop` espera o processo desaparecer, verificando a cada 100 milissegundos. Um processo desapareceu quando sua entrada em `/proc` sumiu ou é um zumbi, ou quando o número dele pertence a um processo que iniciou depois. Esta é uma parada que funcionou, e uma segunda logo em seguida:

```console
$ sysora stop --config /home/me/sysora.toml
Stopped the agent (pid 1520644).
$ sysora stop --config /home/me/sysora.toml
The agent is not running, it stopped 11s ago.
```

Quando o processo ainda está lá depois de `--timeout`, o comando sai com 1 e deixa o agente rodando:

```console
$ sysora stop --timeout 2s --config /home/me/sysora.toml
error: the agent (pid 1521173) was asked to stop and still runs after 2s, it was not killed
```

### Casos extremos {#edge-cases}

- **Repetir é seguro.** Sem agente, o `stop` avisa isso e sai com 0, então um script pode executá-lo sem uma verificação prévia.
- **Processo de outro usuário.** Quando o sinal é recusado porque o processo pertence a outro usuário, o `stop` sai com 1 e a mensagem `error: not allowed to stop process <pid>: it belongs to another user, run this command as that user or as root`. **Verify.** A recusa é derivada do erro que o `kill` devolve. Nenhum teste nem execução à mão enviou um sinal a um processo de outro usuário.
- **O arquivo de status está desligado.** Com `[status] enabled = false`, o `stop` sai com 1 e a mensagem `error: the status file is turned off in the configuration, so a running agent cannot be found: stop it with its service manager or with kill`.
- **Um gerenciador de serviços.** A unit de [Implantação](deployment.md#bare-metal-or-vm-with-systemd) executa o agente com `DynamicUser=yes`, então o processo pertence a outro usuário que não o seu, e um usuário comum não consegue enviar sinais a ele. Pare esse agente com `systemctl stop sysora`. **Verify.** O `stop` não foi executado contra um serviço do systemd.
- **Outro caminho de status.** O `stop` lê `status.path` da sua própria configuração. Passe o mesmo `--config` do agente, ou ele olhará outro arquivo.

### O que ele não faz {#what-it-does-not-do-1}

- Não mata um agente que não termina, e não envia nenhum sinal além de SIGTERM.
- Não procura processos chamados `sysora`, como o `pkill` faria. O agente que o arquivo de status nomeia é o único que ele pode parar.
- Não apaga o arquivo de status nem o log.

## `incidents` {#incidents}

```console
$ sysora incidents [ID] [--all] [--since <DURATION>] [--records <PATH>]... [--limit <COUNT>] [--format text|json]
```

Lista os incidentes que o agente abriu ou, quando recebe um id, mostra esse incidente com seus membros, sua linha do tempo e os achados por trás dele. Um [incidente](observers.md#incidents-and-cooldown) agrupa os achados de um domínio. O comando não coleta nada e não inicia nenhum agente. Ele lê o que o agente escreveu.

Ele lê dois tipos de fonte:

- **Arquivos de registros.** Os arquivos dos sinks de arquivo em `[[sinks]]`, ou os arquivos que `--records` nomeia, que os substituem. Cada arquivo é lido junto com os arquivos rotacionados a partir dele, `<path>.1`, `<path>.2` e assim por diante, do mais antigo ao mais novo, até faltar um número, com limite de 64. Só os registros `incident` e `finding` são usados. Uma linha que não pode ser lida, que é maior que 4 MiB ou que tem um esquema mais novo do que este build lê é pulada e contada.
- **O arquivo de status.** Quando `[status] enabled` é `true` e o arquivo existe, os incidentes abertos nele são acrescentados. Sem sink de arquivo, ele é a única fonte.

Um incidente tem o estado do seu evento mais recente, então um que abriu em um arquivo de registros e foi resolvido depois é `resolved`. Quando o mesmo id está nas duas fontes, vale a atualização mais recente.

| Opção | Padrão | Significado |
| --- | --- | --- |
| `ID` | nenhum | Mostra este incidente em detalhe. Conflita com `--all`, `--since` e `--limit`. |
| `--all` | desligado | Lista também os incidentes resolvidos. Conflita com `ID` e `--since`. |
| `--since <DURATION>` | nenhum | Lista também os incidentes que foram resolvidos dentro deste tempo, como `30m` ou `2h`. Conflita com `ID`. |
| `--records <PATH>` | os sinks de arquivo | Um arquivo de registros a ler. Pode ser dado mais de uma vez. |
| `--limit <COUNT>` | `50` | O máximo de incidentes a listar, pelo menos 1. Conflita com `ID`. |
| `--format <FORMAT>` | `text` | `text` ou `json`. |

Um conflito entre duas opções é um erro de uso com saída 2. Os valores aqui são exemplos.

### A lista {#the-list}

Sem opções, lista os incidentes abertos, do mais novo para o mais antigo. Cada linha tem as colunas abaixo. Com `--all`, ou com `--since` para os resolvidos recentemente, os incidentes resolvidos entram na lista:

```console
$ sysora incidents --config /home/me/sysora.toml
ID                    DOMAIN  SEVERITY  PEAK     STATE  OPENED                LASTED  ACTIVE
memory-1797281689574  memory  warning   warning  open   2026-12-14 20:54:49Z  4s      1
$ sysora incidents --all --config /home/me/sysora.toml
ID                    DOMAIN  SEVERITY  PEAK     STATE     OPENED                LASTED  ACTIVE
memory-1797281689574  memory  warning   warning  resolved  2026-12-14 20:54:49Z  23s     0
```

- **ID.** O domínio e o horário de abertura em milissegundos Unix.
- **SEVERITY e PEAK.** A severidade atual e a mais alta que o incidente atingiu.
- **STATE.** `open` ou `resolved`.
- **OPENED.** O horário de abertura em UTC.
- **LASTED.** Da abertura até a resolução, ou até agora para um incidente aberto.
- **ACTIVE.** Os membros que ainda não foram encerrados.

Sem nada para listar, imprime `No open incidents.`, ou `No incidents.` quando `--all` ou `--since` está definido, e sai com 0. `--limit` corta a lista e diz `note: <N> more not shown, raise --limit to see them` no stderr.

Com `--format json`, a lista é um único array de objetos de incidente, escrito com indentação. Os horários estão em milissegundos Unix, e `resolved_at` é `null` enquanto o incidente está aberto:

```json
[
  {
    "id": "memory-1797281689574",
    "domain": "memory",
    "severity": "warning",
    "peak_severity": "warning",
    "opened_at": 1797281689574,
    "updated_at": 1797281689574,
    "resolved_at": null,
    "members": [
      {
        "finding": "threshold/memory.high_usage/mem.used_percent",
        "rule": "memory.high_usage",
        "metric": "mem.used_percent",
        "labels": {},
        "severity": "warning",
        "summary": "Memory usage is high: mem.used_percent is 95 (above 90)",
        "since": 1797281689574,
        "cleared_at": null,
        "occurrences": 1,
        "last_raised_at": 1797281689574
      }
    ]
  }
]
```

### Um incidente {#one-incident}

Com um id, imprime o incidente em quatro partes:

```console
$ sysora incidents memory-1797281689574 --config /home/me/sysora.toml
incident memory-1797281689574
  domain    memory
  state     resolved at 2026-12-14 20:55:12Z after 23s
  severity  warning now, warning at its worst
  members   1 seen, 0 active

members
  SEVERITY  SINCE                 CLEARED               TIMES  FINDING                                       SUMMARY
  warning   2026-12-14 20:54:49Z  2026-12-14 20:55:02Z  1      threshold/memory.high_usage/mem.used_percent  Memory usage is high: mem.used_percent is 95 (above 90)

timeline
  AT                    EVENT     SEVERITY  ACTIVE
  2026-12-14 20:54:49Z  opened    warning   1
  2026-12-14 20:55:02Z  updated   warning   0
  2026-12-14 20:55:12Z  resolved  warning   0

evidence
  2026-12-14 20:54:49Z  raised   warning   threshold/memory.high_usage/mem.used_percent
      threshold=90, value=95
      window of mem.used_percent from 2026-12-14 20:54:49Z to 2026-12-14 20:54:49Z, 1 points
  2026-12-14 20:55:02Z  cleared  warning   threshold/memory.high_usage/mem.used_percent
      value=40
      window of mem.used_percent from 2026-12-14 20:55:02Z to 2026-12-14 20:55:02Z, 1 points
```

- **O cabeçalho.** O domínio, se o incidente está aberto ou resolvido e desde quando, a severidade atual e a pior que teve, e quantos membros viu e quantos ainda estão ativos.
- **membros.** Cada achado que entrou no incidente, com o horário em que entrou, o horário em que foi encerrado pela última vez (`-` enquanto está ativo), quantas vezes foi disparado (`TIMES`), seu id e seu resumo. Um achado que é encerrado e volta dentro do `cooldown` continua sendo um só membro, e `TIMES` conta os retornos.
- **linha do tempo.** Cada evento `opened`, `updated` e `resolved` que os registros guardam, com a severidade e o número de membros ativos depois dele. Mostra no máximo 1.000 eventos e depois diz `<N> later events are not listed`.
- **evidências.** Os achados dos membros da abertura até a resolução, com os valores que carregam e as janelas de dados em que se basearam. Mostra no máximo 1.000 achados e depois diz `<N> more findings are not listed`.

A linha do tempo e as evidências vêm dos arquivos de registros. Sem eles, o comando imprime o cabeçalho e os membros, que o próprio incidente carrega, e diz `note: no records of this incident were found, so only its current state is shown`.

Com `--format json`, a saída é um único objeto com `incident`, `timeline`, `timeline_dropped`, `findings` e `findings_dropped`. Os dois campos `dropped` contam o que os limites cortaram.

### Notas, erros e códigos de saída {#notes-errors-and-exit-codes}

O comando sai com 0 sempre que a leitura funcionou, com ou sem incidentes, e estejam alguns abertos ou não. Ele não usa o código de saída para dizer que um incidente está aberto. As notas vão para o stderr e começam com `note:`:

| Nota | Quando |
| --- | --- |
| `<N> lines of the records could not be read and were skipped` | Um arquivo de registros tem linhas que não puderam ser usadas. |
| `there is nothing to read incidents from: no status file at <path> and no records file` | Não existe arquivo de registros, e o arquivo de status está desligado ou não existe. |
| `resolved incidents are only kept in a records file, and there is none: add a file sink to the configuration or pass --records PATH` | `--all` ou `--since` foi informado, e nenhum sink de arquivo está configurado. |
| `resolved incidents are only kept in a records file, and there is none: the configured file sink has not been written yet` | `--all` ou `--since` foi informado, e o arquivo do sink ainda não existe. |
| `the agent is not reporting, so the open incidents are the last ones it wrote` | O arquivo de status tem incidentes abertos, mas o agente dele parou ou está desatualizado. |
| `the status file was not used: <error>` | O arquivo de status existe e não pode ser lido. |

Dois casos são erros com saída 1:

- Um id que nenhuma fonte conhece: ``error: no incident has the id <id>, `sysora incidents --all` lists the ones that are known``. A busca inclui os incidentes resolvidos.
- Um arquivo de `--records` que não existe: `error: cannot read <path>: no such file, or not a regular file`. Um sink de arquivo da configuração que ainda não foi escrito não é um erro.

### O que ele não faz {#what-it-does-not-do-2}

- Não sabe que um agente parou enquanto um incidente estava aberto. Nenhum evento fecha esse incidente, e o agente seguinte abre seus próprios incidentes com ids novos, então o antigo continua `open` nos registros e seu `LASTED` continua crescendo. O arquivo de status é a melhor fonte para os incidentes do agente que roda agora, e o [`sysora status`](#status) os lista.
- Lista incidentes e os achados dos seus membros. Um achado que não entrou em nenhum incidente não é mostrado.
- Não fecha, não reconhece e não altera nada. Nunca escreve nos arquivos que lê.

## `diagnose` {#diagnose}

```console
$ sysora diagnose [--rounds <COUNT>] [--interval <DURATION>] [--format text|json]
```

Executa uma verificação curta, limitada e somente de leitura deste host e imprime o que os observadores encontraram. Executa um agente em memória por algumas rodadas, imprime o relatório e sai. Não precisa de um agente em execução, não inicia nenhum processo e não escreve nada: os sinks, o arquivo de status e o gravador da configuração ficam desligados durante a execução, então um sink que não pode ser aberto não a impede. Todo o resto da configuração vale: `[paths]`, `[collectors]`, `[observers]` e `[models]`.

| Opção | Padrão | Significado |
| --- | --- | --- |
| `--rounds <COUNT>` | `6` | Rodadas a executar, de 2 a 3600. O mínimo é 2 porque as taxas precisam de duas leituras. |
| `--interval <DURATION>` | `1s` | Tempo entre duas rodadas, de pelo menos `1s`. |
| `--format <FORMAT>` | `text` | `text` ou `json`. |

Um valor fora da faixa é um erro de uso com saída 2, como em `invalid value '1' for '--rounds <COUNT>': 1 is not in 2..=3600`.

A execução leva `(rounds - 1) × interval`, então os padrões levam 5 segundos. `store.stale_after` é elevado a três intervalos quando é menor, porque a configuração exige pelo menos isso.

### Como ler o relatório {#reading-the-report}

Os valores aqui são exemplos, de um host cujo sistema de arquivos raiz está quase cheio.

```text
sysora diagnose: 6 rounds, 1s apart, 5s in all
environment  bare metal host
collectors   13 healthy, 0 degraded, 0 unavailable
models       no pack at /usr/share/sysora/models

findings active at the end (2)
  SEVERITY  DOMAIN   RULE                     SUMMARY                                                                                                          EVIDENCE
  critical  storage  storage.filesystem_full  Filesystem is nearly full: fs.used_percent{device="/dev/nvme0n1p1",fstype="ext4",mount="/"} is 98.57 (above 95)  threshold=95, value=98.566
  warning   memory   memory.swap_usage        Swap usage is high: swap.used_percent is 50.44 (above 50)                                                        threshold=50, value=50.443

open incidents
  ID                     DOMAIN   SEVERITY  PEAK      OPEN FOR  ACTIVE
  memory-1797281513711   memory   warning   warning   3s        1
  storage-1797281513711  storage  critical  critical  3s        1

where the load is, as of the last round
  memory by cgroup (working set)
       2.4 GiB  self
  cpu by cgroup
    0.06 cores  self
  filesystems by use
       98.567%  /
        0.576%  /boot/efi
  disks by busy time
          0.3%  nvme0n1
            0%  sda
            0%  zram0
  pressure (some, avg10)
         3.29%  cpu
         0.39%  memory
         0.19%  io

not assessed
  SOURCE    STATE        SIGNALS  REASON
  limits    unsupported  1        not_present: fs.file-max is unlimited, so the file table has no fill level
  pressure  unsupported  4        undefined_by_kernel: the kernel documents full cpu pressure as undefined at the system level and prints zeros only for compatibility

observers
  NAME       RUNS  FINDINGS  FAULTS  EVALUATED  INSUFFICIENT  UNAVAILABLE  LAST    STATE
  threshold  6     2         0       241        5             5            226 us  active
  forecast   6     0         0       0          24            0            10 us   active
  anomaly    6     0         0       0          24            5            10 us   active

limits
  This is a bounded run of 6 rounds. Detectors that need a longer history report as insufficient, so a quiet report does not show that the host is healthy.
  It lists what the observers saw and where load sits. It is not a root-cause analysis: no model reasons over the findings yet.
```

- **Cabeçalho.** As rodadas, o intervalo e o tempo da primeira rodada até a última. Esse tempo é arredondado para o segundo mais próximo quando é de um segundo ou mais, então seis rodadas com um segundo de intervalo entre elas mostram `5s`. A saída JSON tem o tempo exato em `elapsed_millis`.
- **ambiente, coletores e modelos.** O que a detecção encontrou, quantos coletores estão `healthy`, `degraded` e `unavailable`, com uma linha para cada um dos que não estão saudáveis, e o pacote de modelos, como em [`status`](#status).
- **achados ativos no final.** Os achados que foram disparados e não foram encerrados quando a última rodada terminou, os mais severos primeiro, com os valores que carregam. Um achado que foi disparado e encerrado durante a execução não é listado. Sem nenhum, diz `none`.
- **incidentes abertos.** Os incidentes que estão abertos no final, com o tempo que cada um está aberto, como em `status`.
- **onde está a carga.** Cinco rankings com até cinco entradas cada: memória por cgroup (o working set), CPU por cgroup, sistemas de arquivos por uso, discos por tempo de ocupação e pressão (`some`, `avg10`). Só contam as séries que a última rodada atualizou. Um ranking sem nenhuma diz `none measured`, que é o que um coletor desabilitado produz. Os cgroups são os que [`collectors.cgroup`](configuration.md#collectorscgroup) mede. Por padrão, isso é apenas o cgroup do próprio processo, `self`, então os dois rankings por cgroup têm uma entrada até que `paths` liste mais.
- **não avaliados.** As fontes e os sinais que não estão `available`, agrupados por fonte, estado e motivo, com quantos sinais cada grupo tem. Diz `every source is available` quando não há nenhum.
- **observadores.** A mesma tabela de `status`.
- **limites.** O que o relatório não consegue dizer. Acrescenta `The run was interrupted after <N> of <M> rounds.` em uma parada antecipada, e `Rates need two rounds, so CPU, disk and network rates are missing.` quando menos de duas rodadas foram executadas.

Com `--format json`, a saída é um único objeto com `run`, `status`, `findings`, `hotspots` e `limits`. `run` tem `requested_rounds`, `completed_rounds`, `interval`, `elapsed_millis` e `interrupted`. `status` é o relatório de status que o agente em memória escreveria, com os campos de `sysora status --format json`. `findings` tem os achados ativos no final, com os campos de um achado nos [registros](observers.md#records), sem o cabeçalho e o `resource`. `hotspots` tem os cinco rankings, cada um uma lista de `subject`, `value` e `quantity`, que é `bytes`, `cores` ou `percent`. `limits` tem as frases do relatório de texto.

```json
{"requested_rounds":6,"completed_rounds":6,"interval":"1s","elapsed_millis":4999,"interrupted":false}
```

### Parada antecipada {#stopping-early}

SIGINT e SIGTERM encerram a espera entre duas rodadas. O `diagnose` então imprime o relatório das rodadas que foram executadas, com `interrupted after <N> of <M> rounds` no cabeçalho e `"interrupted": true` no JSON, e sai com 130. Pelo menos uma rodada sempre é executada.

### Códigos de saída {#exit-codes}

O `diagnose` sai com 0 quando a execução termina, seja qual for o resultado: achados não mudam o código de saída. Sai com 130 quando foi parado antes do fim, com 1 quando a configuração é inválida ou o agente não pode ser construído a partir dela, e com 2 em um erro de uso.

### O que ele não faz {#what-it-does-not-do-3}

- Não encontra uma causa raiz. Nenhum modelo raciocina sobre os achados ainda, e o relatório diz isso.
- Não mostra que um host está saudável. Poucas rodadas não bastam para os detectores que precisam de histórico, que reportam `INSUFFICIENT`, e um relatório silencioso só diz que os observadores não viram nada nesse tempo.
- Não escreve registros, arquivo de status nem trace, e não lê o arquivo de status de um agente em execução.

## `run` {#run}

```console
$ sysora run --config /etc/sysora/sysora.toml
```

Executa o agente: coleta, observa, publica, escreve o arquivo de status e espera a próxima rodada. Para ao receber SIGINT ou SIGTERM. Ao sair, faz flush dos sinks, escreve um status final com `running` definido como false e sai com 0. Uma configuração inválida, ou um sink que não pode ser aberto, o interrompe antes da primeira rodada com saída 1.

Os registros vão para o stdout, ou para os sinks em `[[sinks]]`. Os logs vão para o stderr. Uma inicialização fica assim no formato `text`:

```text
2026-12-11T16:07:40.073266Z  INFO no model pack found, running with the statistical observers only dir=/usr/share/sysora/models
2026-12-11T16:07:40.073520Z  INFO the agent started version="0.1.0-dev" interval=10s environment=bare metal host observers=3 sinks=1
```

Com `format = "json"`, cada log é um objeto com `timestamp`, `level` e `fields`, e a mensagem está em `fields.message`. `observers` conta os observadores do pipeline: 3 com as regras padrão e nenhum modelo carregado, que são limiar, previsão e anomalia. O detector de mudança, quando passa a ter uma regra, cada modelo carregado e cada observador que um programa que incorpora o agente adiciona também contam, e um detector que está desabilitado ou não tem regras não conta. Uma rodada que leva mais tempo que o intervalo é registrada no log, e as rodadas perdidas são puladas em vez de executadas em rajada.

## `snapshot` {#snapshot}

```console
$ sysora snapshot [--wait <DURATION>] [--format text|json] [--match <PREFIX>]
```

Coleta as métricas duas vezes, separadas por `--wait`, e imprime a segunda rodada. A primeira rodada só inicializa os contadores, então a segunda tem as taxas e os percentuais que precisam de duas leituras. Não inicia um agente e não escreve um arquivo de status. Usa os `[paths]` e `[collectors]` da configuração, então também mostra o que um contêiner ou um host restrito daria ao agente.

| Opção | Padrão | Significado |
| --- | --- | --- |
| `--wait <DURATION>` | `1s` | Tempo entre as duas rodadas, como `500ms` ou `5s`. |
| `--format <FORMAT>` | `text` | `text` ou `json`. |
| `--match <PREFIX>` | nenhum | Mantém só as métricas cujo nome começa com o prefixo. Um prefixo que não corresponde a nada não imprime nada e sai com 0. |

O formato de texto imprime uma série por linha, ordenada por nome e rótulos, com o valor e sua unidade. Os valores aqui são exemplos.

```console
$ sysora snapshot --match mem
mem.available_bytes  9.2 GiB
mem.total_bytes      15.6 GiB
mem.used_percent     41.026 %
$ sysora snapshot --match fs.
fs.avail_bytes{device="/dev/vda1",fstype="ext4",mount="/"}   41.3 GiB
fs.size_bytes{device="/dev/vda1",fstype="ext4",mount="/"}    78.7 GiB
fs.used_percent{device="/dev/vda1",fstype="ext4",mount="/"}  47.5 %
```

O formato json imprime um objeto por linha, com o nome da métrica, sua unidade e tipo, os rótulos, o valor e o horário em milissegundos Unix:

```json
{"metric":"load.1m","unit":"count","kind":"gauge","labels":{},"value":0.42,"at":1760000000000}
```

Um coletor que falha é reportado no stderr como `collector <name> failed: <reason>`. Um coletor cuja fonte de dados não existe fica em silêncio aqui, e o `sysora doctor` o lista. Os nomes das métricas estão em [Observabilidade](observability.md#what-the-v01-agent-collects).

## `status` {#status}

```console
$ sysora status [--format text|json]
```

Lê o arquivo de status escrito por um agente em execução, em `status.path`, e o imprime. Um agente escreve o arquivo só quando `[status] enabled` é `true`, que é o padrão. Com `--format json`, imprime o relatório inteiro como JSON, que inclui `pid`, o id de processo do agente que escreveu o arquivo. O [`stop`](#agent-stop-and-stop) o usa para encontrar o agente. O formato de texto não o mostra, e um arquivo escrito por uma versão anterior não o tem. O comando sai com 1 quando o arquivo não existe ou não pode ser lido, com uma mensagem como `error: cannot read /run/sysora/status.json: No such file or directory (os error 2)`, e quando não é um arquivo de status válido, com `error: <path> is not a valid status file: <cause>`.

### Como ler o status {#reading-the-status}

Os valores aqui são exemplos.

```text
sysora 0.1.0-dev, running, updated 4s ago
rounds       412 every 10s (last: 134 samples, 6.358 ms, 0 findings)
environment  aws virtual machine, kubernetes pod sysora-agent-x7k2p in namespace sysora on node ip-10-0-3-17 (containerd)
models       no pack at /usr/share/sysora/models
sinks        stdout ok
recorder     412 rounds, 904.5 KiB written to /var/lib/sysora/trace.jsonl
store        134 series, 0 samples rejected

collectors
  NAME        STATE    RUNS  FAILURES  SAMPLES  LAST      ERROR
  memory      healthy  412   0         6        234 us
  vmstat      healthy  412   0         5        462 us
  pressure    healthy  412   0         18       129 us
  load        healthy  412   0         4        50 us
  uptime      healthy  412   0         1        16 us
  cpu         healthy  412   0         9        148 us
  filesystem  healthy  412   0         14       1.775 ms
  disk        healthy  412   0         22       810 us
  network     healthy  412   0         18       590 us
  tcp         healthy  412   0         5        125 us
  limits      healthy  412   0         4        84 us
  cgroup      healthy  412   0         14       386 us
  process     healthy  412   0         4        178 us

capabilities
  SOURCE    SIGNAL                                   STATE        FOR  REASON
  pressure  pressure.full_avg10{resource="cpu"}     unsupported  1h   undefined_by_kernel: the kernel documents full cpu pressure as undefined at the system level and prints zeros only for compatibility

observers
  NAME       RUNS  FINDINGS  FAULTS  EVALUATED  INSUFFICIENT  UNAVAILABLE  LAST    STATE
  threshold  412   0         0       19364      0             0            587 us  active
  forecast   412   0         0       1236       2472          0            46 us   active
  anomaly    412   0         0       9888       2472          0            43 us   active

open incidents
  none
```

- **Cabeçalho.** A versão e o estado. `running` significa que o arquivo tem menos de três intervalos de idade. `stale` significa que o agente não escreve há mais tempo, e `stopped` significa que ele escreveu um status final ao sair.
- **rodadas.** Quantas rodadas já foram executadas, o intervalo e o que a última rodada produziu: amostras, quanto tempo levou e achados.
- **ambiente.** O que a detecção encontrou, offline. Veja [deployment.md](deployment.md#cloud-notes).
- **modelos.** `disabled`, `no pack at <dir>`, `invalid pack at <dir>: <error>` ou `N loaded, M rejected, X of Y in use`, seguido de uma linha `rejected <id>: <reason>` por modelo rejeitado.
- **sinks.** Cada sink e se sua última entrega funcionou, `ok` ou `failing`.
- **gravador.** Só quando `recorder.enabled` é true: as rodadas escritas, os bytes e o caminho do trace, com `failing` e o número de erros quando não consegue escrever. Veja [Gravação e replay](recording.md).
- **store.** As séries mantidas e as amostras recusadas por causa do limite de séries, de um valor não finito ou de um timestamp fora de ordem.
- **coletores.** `healthy`, `degraded` (falhando e pulado por um número crescente de rodadas, até 32) ou `unavailable` (a fonte de dados não existe ou não pode ser lida, e o coletor nunca funcionou), com o número de execuções e de falhas, as amostras da última execução, quanto tempo levou e o último erro.
- **capacidades.** Cada fonte ou sinal que não está `available`, com seu estado (`degraded`, `unsupported`, `denied`, `disabled` ou `stuck`), há quanto tempo isso se mantém e o código do motivo com seu detalhe. Diz `every source is available` quando não há nada a listar. Um coletor que a configuração deixa de fora fica `disabled`. O relatório JSON tem o registro de capacidades completo.
- **observadores.** As rodadas executadas e os achados produzidos por observador, e se ele está `active` ou `disabled` depois de falhas repetidas. `EVALUATED`, `INSUFFICIENT` e `UNAVAILABLE` contam as avaliações de séries de cada resultado: uma série com histórico curto demais, ou com dados desatualizados, é contada e seu achado é mantido, e não encerrado. Um modelo aparece como `model:<id>`.
- **incidentes abertos.** Cada incidente aberto com seu domínio, sua severidade atual e a máxima, há quanto tempo está aberto e quantos de seus achados ainda estão ativos.

## `health` {#health}

```console
$ sysora health
```

Um probe para contêineres e Kubernetes. Quando o arquivo de status tem menos de três intervalos de idade e o agente está rodando, não imprime nada e sai com 0. Caso contrário, imprime uma linha no stderr e sai com 1. Não abre nenhuma porta e não faz nenhuma chamada de rede.

```text
unhealthy: the status file was last updated 2m ago
```

| Motivo | Mensagem |
| --- | --- |
| o arquivo não pode ser lido | `unhealthy: cannot read <path>: <cause>` |
| o arquivo não é um arquivo de status válido | `unhealthy: <path> is not a valid status file: <cause>` |
| o arquivo está desatualizado | `unhealthy: the status file was last updated <age> ago` |
| o agente parou | `unhealthy: the agent has stopped` |
| o arquivo de status está desabilitado | `unhealthy: the status file is disabled in the configuration, so health cannot be known` |

O probe precisa ler o mesmo `status.path` e a mesma configuração do agente. [deployment.md](deployment.md#health-probes) mostra como usá-lo em um host com systemd, no Docker e no Kubernetes.

## `doctor` {#doctor}

```console
$ sysora doctor
```

Verifica a configuração, detecta o ambiente, executa cada coletor uma vez e examina o pacote de modelos, o arquivo de status e os sinks. Sai com 1 quando uma verificação falha, e com 0 caso contrário, então avisos não o fazem falhar. Não faz nenhuma chamada de rede.

### Como ler o relatório {#reading-the-report-1}

Os valores aqui são exemplos.

```text
[info] configuration         built-in defaults, no file found, `sysora init` creates one
[ ok ] environment           aws virtual machine
[ ok ] collector memory      6 samples
[ ok ] collector vmstat      1 samples
[ ok ] collector pressure    18 samples
[ ok ] collector load        4 samples
[ ok ] collector uptime      1 samples
[ ok ] collector cpu         3 samples
[ ok ] collector filesystem  14 samples
[ ok ] collector disk        ready, rates start on the second round
[ ok ] collector network     2 samples
[ ok ] collector tcp         1 samples
[ ok ] collector limits      4 samples
[ ok ] collector cgroup      13 samples
[ ok ] collector process     3 samples
[info] models                no pack at /usr/share/sysora/models, the agent runs on its statistical observers only
[info] status                no status file at /run/sysora/status.json, the agent is not running
[info] sinks                 stdout

14 passed, 4 informational, 0 warnings, 0 failures
```

| Marcador | Significado |
| --- | --- |
| `[ ok ]` | A verificação passou. |
| `[info]` | Um fato, não um problema. Por exemplo, um coletor cuja fonte de dados não existe aqui, como `cgroup` em um host sem cgroup v2, mostra seu motivo como `info`. O mesmo vale para um pacote de modelos ausente, como em um build feito a partir do código-fonte antes de `models install`: o agente passa então a rodar só com seus observadores estatísticos. O mesmo vale para a linha `configuration` quando não existe arquivo de configuração: o agente passa então a rodar com seus padrões embutidos, e a linha aponta para [`sysora init`](#init). |
| `[warn]` | Algo para examinar: um coletor degradado, um modelo que o carregador rejeitou, um arquivo de status desatualizado ou ilegível, nenhum sink configurado. |
| `[FAIL]` | O agente não consegue fazer seu trabalho: nenhum coletor tem uma fonte de dados (em geral `/proc` não está montado onde `paths.proc` aponta), ou o pacote de modelos está presente, mas seu manifesto é inválido. |

Quando um arquivo de configuração foi encontrado, a primeira linha é `[ ok ]` e o nomeia, como em `valid (/home/me/.config/sysora/sysora.toml)`. Um arquivo que existe e é inválido faz o comando falhar antes do relatório. Os coletores são executados uma vez, então as métricas de taxa ainda não têm valor e `disk` diz isso. A linha `environment` é o que a detecção encontrou. [deployment.md](deployment.md#cloud-notes) a explica para AWS, GCP e Azure.

## `config check` e `config show` {#config-check-and-config-show}

```console
$ sysora config check
configuration is valid (/etc/sysora/sysora.toml)
$ sysora config show
```

`config check` valida a configuração e diz de onde ela veio: um arquivo, ou `built-in defaults`. Sai com 1 e o motivo quando a configuração é inválida. `config show` imprime a configuração efetiva, o arquivo mesclado sobre os padrões, como TOML. Passe a saída de volta para `config check` e ela é válida. Veja [Como o arquivo é carregado](configuration.md#how-the-file-is-loaded).

## `models list`, `models verify` e `models install` {#models-list-models-verify-and-models-install}

```console
$ sysora models list
$ sysora models verify
```

Estes dois leem o pacote em `models.dir`. [`models install`](#models-install) coloca um pacote lá.

`models list` carrega o pacote dentro de `models.memory_budget_mb`, em `agent.interval`, do jeito que o agente faz, e mostra cada modelo com seu nível, domínio, número de parâmetros, memória e estado, `loaded` ou `rejected: <reason>`, e depois quanto do orçamento está em uso. Sai com 0 quando o pacote não existe, dizendo `no model pack at <dir>`, e quando há modelos rejeitados. Sai com 1 quando o próprio manifesto não pode ser lido ou é inválido.

Um modelo cujo `interval_ms` não é `agent.interval` aparece como `rejected: it was trained on readings 1000 ms apart but the agent samples every 10000 ms`. O `sysora doctor` e a tabela que `models install` imprime carregam o pacote do mesmo modo.

`models verify` confere o digest SHA-256 de cada arquivo de modelo com o manifesto e imprime `ok <id>` ou `rejected <id>: <reason>` para cada um. Não avalia o intervalo. Sai com 1 quando algum modelo é rejeitado, e quando o pacote não existe.

Os valores aqui são os do pacote em [`models/sysora-trained`](../models/sysora-trained/README.md), como o `models install` o coloca em `/usr/share/sysora/models`.

```text
sysora-trained 0.1.0 (/usr/share/sysora/models)
ID           TIER  DOMAIN   PARAMETERS  MEMORY    STATE
nano-memory  nano  memory   9985        39.2 KiB  loaded
nano-cpu     nano  cpu      5377        21.2 KiB  loaded
nano-io      nano  storage  2113        8.5 KiB   loaded
69.0 KiB of 100.0 MiB in use
```

Uma instalação pelo npm ou pela imagem de contêiner traz o pacote `sysora-trained` a partir de `0.1.0-alpha.3`, e os dois comandos mostram seus três modelos. Um tarball de release o traz em `share/sysora/models` e um checkout do repositório em `models/sysora-trained`, e até que [`models install`](#models-install) o copie para o diretório de modelos, os dois comandos informam que não há pacote. [observers.md](observers.md#the-model-pack) descreve o formato e os motivos pelos quais um modelo é rejeitado.

### `models install` {#models-install}

```console
$ sysora models install <DIR> [--force]
```

Verifica o pacote de modelos em `<DIR>` e o copia para `models.dir`. Um pacote é um diretório com `manifest.toml` e os arquivos de pesos que o manifesto lista, veja [o pacote de modelos](observers.md#the-model-pack).

| Opção | Significado |
| --- | --- |
| `<DIR>` | O diretório do pacote. É obrigatório, e sua ausência é um erro de uso. |
| `--force` | Substitui um `models.dir` que já contém arquivos. O diretório antigo é mantido como backup. |

O comando segue esta ordem, e um passo que falha o encerra com saída 1 antes de alterar `models.dir`:

1. **Verificar o pacote.** Confere o digest SHA-256 de cada arquivo de modelo com o manifesto. Um pacote que não passa na verificação não é instalado. Um diretório sem `manifest.toml` não é um pacote.
2. **Conferir o destino.** Recusa quando `<DIR>` é o próprio `models.dir`, quando `models.dir` é um arquivo e quando `models.dir` contém arquivos e `--force` não foi dado. Um diretório vazio é preenchido sem `--force`.
3. **Copiar.** Copia `manifest.toml` e os arquivos que o manifesto lista, e nada mais de `<DIR>`, para um diretório de staging ao lado de `models.dir`, chamado `.<name>.installing-<pid>`. Cria o diretório pai quando ele falta. Os arquivos recebem o modo 0644 e o diretório 0755, seja qual for o modo da origem, e cada arquivo é sincronizado.
4. **Verificar a cópia.** Confere os digests de novo, na cópia.
5. **Colocar no lugar.** Renomeia o diretório de staging para `models.dir`. Com `--force` em um diretório que contém arquivos, primeiro renomeia o diretório antigo para `<models.dir>.bak-YYYYMMDD-HHMMSS`, em UTC, como o `init` faz com um arquivo.

Em seguida, imprime o pacote e os modelos na forma de `models list`. O pacote neste exemplo é o pacote de teste do repositório, `ml/tests/fixtures/pack`, que tem pesos sintéticos:

```console
$ sysora models install /home/me/pack --config /home/me/sysora.toml
Installed contract-fixture 0.0.1 (1 model) in /home/me/models
ID             TIER  DOMAIN  PARAMETERS  MEMORY  STATE
nano-contract  nano  memory  78          624 B   loaded
624 B of 100.0 MiB in use
$ sysora models verify --config /home/me/sysora.toml
ok       nano-contract
```

Quando `--force` substituiu um diretório, uma linha `Kept the previous pack as /home/me/models.bak-20261214-212615` segue a primeira linha. Quando `models.enabled` é `false`, a linha `models.enabled is false, so the agent does not load this pack` vem depois dela.

Os erros citam a causa:

```console
$ sysora models install /home/me/pack --config /home/me/sysora.toml
error: /home/me/models already holds files, pass --force to replace them (a backup is kept)
$ sysora models install /home/me/damaged --config /home/me/sysora.toml
error: the pack does not verify, so nothing was installed: nano-contract: the digest does not match: expected b661cba2a3413a4b530420f16e0f633efccea231df939a0c97ea01366273cf66, found 7dc60f0dd26b8aa2db2698277d8ec2d2e7dee5675ad9429498a016d1054e0a1f
```

**Casos extremos.**

- A instalação verifica o pacote e não o carrega. Um modelo que o carregador rejeita, por exemplo porque não cabe em `models.memory_budget_mb`, ainda assim é instalado, e a tabela mostra `rejected: <reason>` para ele.
- Um diretório em que o usuário não pode escrever termina com `error: cannot write in <dir>, run the command as a user who can or set models.dir to a directory you own: <cause>`.
- Uma origem sem manifesto termina com `error: cannot open the model pack: cannot read <DIR>/manifest.toml: No such file or directory (os error 2)`.
- O agente lê o pacote uma vez, quando inicia. Reinicie-o para usar o novo pacote, veja [Instalar um pacote de modelos](deployment.md#installing-a-model-pack).

**O que ele não faz.** Não mostra quem criou um pacote. Os digests estão no manifesto do próprio pacote, então um pacote cujos arquivos e manifesto foram ambos alterados ainda passa na verificação. A verificação encontra uma cópia danificada, e nada é assinado. Não baixa nada: um pacote vem de um diretório que você fornece, e `models pull` não existe. Não reinicia o agente.

## `replay` e `trace` {#replay-and-trace}

```console
$ sysora replay TRACE [--format text|json]
$ sysora trace TRACE [--format text|json]
```

`replay` executa os observadores configurados sobre um trace escrito pelo [gravador](recording.md) e imprime os achados e os eventos de incidente que eles produzem. Com `--format json`, os registros vão para o stdout como as linhas JSON que um sink escreve, e o resumo de rodadas, achados, eventos de incidente e interrupções de séries vai para o stderr, de modo que a saída possa ser passada por um pipe e comparada. O replay usa o intervalo, o recurso e o identificador de boot guardados no trace. Não executa nenhum coletor e não lê nenhum arquivo de métricas. Ainda assim, detecta o ambiente a partir de alguns arquivos locais e variáveis de ambiente, o que não muda sua saída, e carrega o pacote de modelos de `models.dir` quando os modelos estão habilitados. Não escreve nos sinks configurados, no arquivo de status nem em um trace. Use `--config` para refazer o replay do mesmo trace com outras regras ou outro pacote de modelos.

`trace` imprime o cabeçalho de um trace e conta suas rodadas, séries, valores e interrupções. Com `--format json`, imprime o mesmo como um único objeto JSON.

Os dois saem com 1 e `error: <message>`. A mensagem cita o arquivo só quando ele não pode ser lido, como em `cannot read <path>: <cause>`. Um registro danificado, um segundo cabeçalho e uma referência a uma série que o trace nunca declarou são reportados com o número da linha, como em `line 3 is not a valid trace line: <cause>`. Um trace vazio, uma primeira linha que não é um cabeçalho e um esquema que este build não lê são reportados sem o nome do arquivo nem a linha. Uma última linha cortada, que é o que um crash deixa, não é um erro: as rodadas anteriores a ela são usadas e a saída diz isso.

## `completions` {#completions}

```console
$ sysora completions SHELL
```

Imprime no stdout o script de autocompletar de um shell. `SHELL` é `bash`, `elvish`, `fish`, `powershell` ou `zsh`. O script é gerado a partir da mesma árvore de comandos de `--help`, então oferece todos os comandos, subcomandos e flags que o binário tem, os valores das opções que aceitam um conjunto fixo (`--format`, `--sink`, `--log-level`), os shells do próprio `completions`, e nomes de arquivos ou diretórios onde um argumento é um caminho. Não lê a configuração e não escreve nada.

Coloque a saída onde o shell procura os scripts de autocompletar e depois abra um novo shell:

| Shell | Onde as configurações habituais procuram |
| --- | --- |
| `bash` | `~/.local/share/bash-completion/completions/sysora`, ou `source <(sysora completions bash)` em `~/.bashrc` |
| `zsh` | um arquivo chamado `_sysora` em um diretório de `$fpath`, antes de `compinit` ser executado |
| `fish` | `~/.config/fish/completions/sysora.fish` |

```console
$ mkdir -p ~/.local/share/bash-completion/completions
$ sysora completions bash > ~/.local/share/bash-completion/completions/sysora
```

Um `SHELL` desconhecido ou ausente é um erro de uso e sai com 2, com a lista de shells no stderr no caso de um desconhecido. Um pipe fechado, como em `sysora completions bash | head`, sai com 0.

**Verify.** O script do bash foi carregado com source no bash 5.2 e sua função completou nomes de comandos, subcomandos (`agent s` dá `start` e `stop`) e os valores de `--format` e `--sink`. Os testes repetem isso a cada execução quando o `bash` está instalado. Nenhum outro shell foi executado: zsh, fish, elvish e PowerShell não estavam disponíveis, então esses quatro scripts são saída do `clap_complete` que ninguém verificou aqui, e os locais da tabela são os habituais, também não verificados.

## `version` {#version}

```console
$ sysora version
sysora 0.1.0-alpha.3 (x86_64-linux)
```

Imprime a versão e o alvo do build. `sysora --version` imprime só a versão. `version` não lê a configuração.
