# sysora-cli {#sysora-cli}

A linha de comando `sysora`. É uma camada fina sobre o [`sysora-agent`](../agent): a maioria dos comandos carrega uma configuração, chama a biblioteca e imprime o resultado, então tudo o que eles fazem também pode ser feito a partir de Rust. A configuração guiada, `init`, desenha as suas perguntas com o [`sysora-prompt`](../prompt).

```rust
use sysora_cli::{Cli, Command, ConfigCommand};
use clap::Parser;

let cli = Cli::try_parse_from(["sysora", "--config", "/etc/sysora/sysora.toml", "config", "check"])?;
assert!(matches!(cli.command, Command::Config { command: ConfigCommand::Check }));
# Ok::<(), clap::Error>(())
```

| Comando | O que faz |
| --- | --- |
| `init` | Cria um arquivo de configuração com uma configuração guiada, ou, com `--non-interactive`, a partir dos valores padrão e das opções. Pergunta apenas sobre as configurações que o agente lê hoje e não carrega a configuração atual. |
| `agent start` | Inicia o agente em segundo plano, com a saída dele em um arquivo de log no diretório de estado, e espera até ele reportar o seu status. Exige `[status] enabled = true`. |
| `agent stop`, `stop` | Pede ao agente que pare com SIGTERM e espera até ele parar. O agente é encontrado pelo id do processo no arquivo de status, e um processo que não é o agente nunca recebe um sinal. `stop` é o nome curto de `agent stop`. Exige `[status] enabled = true`. |
| `run` | Executa o agente até SIGINT ou SIGTERM. Os registros vão para os sinks configurados, os logs vão para o stderr. |
| `snapshot` | Coleta duas vezes e imprime o que os coletores enxergam agora, como texto ou linhas JSON. |
| `status` | Imprime o arquivo de status que um agente em execução mantém atualizado. |
| `incidents` | Lista os incidentes que o agente abriu, a partir dos arquivos de registros dos seus sinks de arquivo e do arquivo de status, ou mostra um em detalhe, com seus membros, linha do tempo e evidências. |
| `diagnose` | Executa uma verificação curta, limitada e somente de leitura: um agente em memória roda algumas rodadas e o comando imprime o que os observadores encontraram. Não escreve nada. |
| `health` | Sai com 0 quando o agente está rodando e o seu status está atualizado. Feito para probes de contêiner e de Kubernetes, não abre nenhuma porta. |
| `doctor` | Verifica a configuração, o ambiente, cada coletor, o pacote de modelos e o arquivo de status. Sem um arquivo de configuração, informa que os padrões embutidos se aplicam e aponta para `init`. |
| `config check`, `config show` | Valida a configuração, ou imprime a configuração efetiva como TOML. |
| `models list`, `models verify` | Inspeciona o pacote de modelos instalado e verifica o digest de cada arquivo de modelo. |
| `models install` | Verifica um pacote de modelos em um diretório e o copia para o diretório de modelos, guardando um backup do pacote que ele substitui. |
| `replay` | Executa a análise de novo sobre um trace que o gravador escreveu, e imprime os achados e os eventos de incidente que ela produz. |
| `trace` | Resume um trace: o seu cabeçalho e o número de rodadas, séries, valores e interrupções. |
| `completions` | Imprime o script de autocompletar de um shell. |
| `version` | Imprime a versão e a plataforma. |

`--config <PATH>`, ou a variável de ambiente `SYSORA_CONFIG`, seleciona o arquivo de configuração. Sem nenhum dos dois, é usado o primeiro destes arquivos que existir: o arquivo do usuário, `$XDG_CONFIG_HOME/sysora/sysora.toml` ou `~/.config/sysora/sysora.toml` (o root nunca o lê), e depois `/etc/sysora/sysora.toml`. Sem nenhum deles, os padrões embutidos se aplicam. Quando `models.dir` é deixado no seu padrão e esse diretório não existe, todo comando usa `share/sysora/models` sob o prefixo do seu próprio executável, se esse diretório tiver um `manifest.toml`, que é onde um pacote npm coloca o seu pacote de modelos ([ADR 0021](../../docs/adr/0021-model-pack-next-to-the-binary.md)). Um caminho que é informado mas não pode ser lido ou interpretado é um erro, nunca substituído em silêncio pelos padrões, e um arquivo que a busca encontra e que é inválido também é um erro: a busca não segue para o próximo arquivo.

`sysora` sem argumento imprime a ajuda e sai com 2, exceto na primeira execução: com a entrada e a saída padrão em terminais, `SYSORA_CONFIG` não definida e nenhum arquivo de configuração em nenhum dos lugares da busca, ele abre um menu que oferece a configuração, uma verificação do host e a lista de comandos. Esc ou Ctrl-C sai dele.

Os códigos de saída são `0` para sucesso, `1` para uma verificação que falhou, um agente não saudável ou um erro, `2` para um erro de uso e `130` quando a configuração do `init` ou o menu foi cancelado, por Esc, Ctrl-C, SIGINT, SIGTERM ou SIGHUP, sem que nada seja escrito. O `diagnose` também sai com `130` quando SIGINT ou SIGTERM o interrompe antes do fim, depois de imprimir o relatório das rodadas que rodaram. Um pipe fechado, como em `sysora incidents --format json | head`, não é um erro e sai com 0.

A [referência de comandos](../../docs/cli.md) descreve cada comando, as suas opções e a sua saída. [`init`](../../docs/cli.md#init) também cobre o arquivo que ele escreve, e [`agent stop` e `stop`](../../docs/cli.md#agent-stop-and-stop) cobre como o agente é encontrado.

## Saída {#output}

- Os resultados dos comandos vão para o stdout. Os diagnósticos e os erros vão para o stderr, com o prefixo `error:`.
- `snapshot`, `status`, `incidents`, `diagnose`, `replay` e `trace` aceitam `--format json` e imprimem uma saída legível por máquina. `snapshot` imprime um objeto por amostra e `replay` os registros de um sink como linhas JSON, com o seu resumo no stderr. `status`, `diagnose` e `trace` imprimem um objeto, e `incidents` imprime um array de incidentes, ou um objeto quando recebe um id.
- `run` escreve registros como linhas JSON nos sinks configurados e logs no stderr, no formato escolhido por `[logging]`.
