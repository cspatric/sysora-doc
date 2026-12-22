# sysora-prompt {#sysora-prompt}

Prompts interativos de terminal para a linha de comando do Sysora: uma escolha única, várias escolhas, uma pergunta de sim ou não e uma linha de texto, com cores, um spinner e um banner animado.

O crate não adiciona nenhuma biblioteca de terminal ao build. Ele coloca o terminal em um modo sem eco com `rustix`, decodifica as teclas por conta própria e desenha com sequências de escape ANSI. Todo prompt conversa com o trait `Terminal`, e `testing::ScriptedTerminal` reproduz teclas e desenha as sequências de escape em uma tela virtual. Os fluxos interativos são, portanto, testados sem um terminal, e os testes leem o que o usuário veria.

```rust
use sysora_prompt::testing::ScriptedTerminal;
use sysora_prompt::{Choice, Key, Prompter, Select};

let terminal = ScriptedTerminal::new([Key::Down, Key::Enter]);
let mut prompter = Prompter::new(terminal);
let choices = [Choice::new("every 2 seconds"), Choice::new("every 10 seconds")];
let picked = prompter.select(Select::new("How often?", &choices)).unwrap();
assert_eq!(picked, 1);
assert_eq!(
    prompter.terminal().screen().lines(),
    ["o  How often?", "|  every 10 seconds", "|"]
);
```

## O que ela oferece {#what-it-offers}

| Peça | Finalidade |
| --- | --- |
| `Prompter` | Desenha a sessão: `intro`, `outro`, `cancelled`, as mensagens `info`, `success`, `warning` e `failure`, a `note` em caixa, os prompts e `task`. |
| `Select`, `MultiSelect`, `Confirm`, `Input` | Os prompts. `Input` recebe um validador que pode recusar o texto e dizer por quê. |
| `Prompter::task` | Executa uma closure em uma thread de trabalho enquanto um spinner gira, e retorna o seu resultado. |
| `Prompter::banner` | O logotipo, revelado linha por linha com uma luz que o percorre. Pressionar uma tecla pula a animação. |
| `SystemTerminal` | O terminal real, na entrada e na saída padrão. |
| `testing::ScriptedTerminal`, `testing::Screen` | Um terminal para testes. |

Um prompt que o usuário cancela com Esc ou Ctrl-C retorna `PromptError::Cancelled`, e nada foi decidido. Uma entrada fechada retorna `PromptError::EndOfInput`. O crate não instala nenhum handler de sinais: uma aplicação que quer que `SIGTERM` ou `SIGHUP` encerrem um prompt registra a sua própria flag e a entrega a `SystemTerminal::with_interrupt`, e o prompt então retorna `PromptError::Interrupted`. Em cada caso, o terminal é restaurado quando o `SystemTerminal` é descartado.

## Teclas {#keys}

| Prompt | Teclas |
| --- | --- |
| Seleção | Seta para cima e seta para baixo, `k` e `j`, Tab, Home e End, `g` e `G`, os dígitos `1` a `9`, Enter |
| Seleção múltipla | O mesmo movimento, Espaço para marcar ou desmarcar, `a` para todos ou nenhum, Enter |
| Confirmação | `y`, `n`, seta esquerda, seta direita e Tab para alternar, Enter |
| Entrada | Seta esquerda, seta direita, Home, End, Backspace, Delete, Ctrl-A, Ctrl-E, Ctrl-B, Ctrl-F, Ctrl-U, Ctrl-K, Ctrl-W, Enter |

## O que o terminal consegue mostrar {#what-the-terminal-can-show}

`Capabilities::detect` lê o ambiente uma vez.

| Opção | Como é decidida |
| --- | --- |
| Cor | Nenhuma quando a saída não é um terminal, quando `TERM` está ausente ou é `dumb`, ou quando `NO_COLOR` está definida e não vazia. Caso contrário, true color quando `COLORTERM` diz `truecolor` ou `24bit`, 256 cores quando `TERM` cita `256color`, e 16 cores em todos os outros casos. As cores são reduzidas à paleta que está disponível. |
| Símbolos | Caracteres de desenho de caixas do Unicode quando `LC_ALL`, `LC_CTYPE` ou `LANG` cita UTF-8, nessa ordem de precedência, e ASCII nos outros casos. |
| Animação | Desligada quando a saída não é um terminal, quando `TERM` é `dumb`, quando `CI` ou `SYSORA_NO_ANIMATION` está definida, e quando quem chama a desliga. |

## Limites {#limits}

- Apenas Linux. O crate usa `termios` e `poll` por meio do `rustix` e não contém nenhum código `unsafe`.
- As larguras dos caracteres vêm de uma tabela curta de faixas de caracteres largos e combinantes, e não do banco de dados Unicode completo. Um símbolo raro pode ser avaliado errado por uma coluna.
- O tamanho do terminal é lido a cada redesenho, então um redimensionamento aparece na próxima tecla ou no próximo quadro. Não há suporte a mouse nem a bracketed paste.
- Um prompt é desenhado dentro da altura da janela. Uma lista mais longa que a janela rola, e as linhas acima e abaixo são contadas.
