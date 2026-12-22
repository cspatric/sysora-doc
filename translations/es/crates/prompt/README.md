# sysora-prompt {#sysora-prompt}

Prompts interactivos de terminal para la línea de comandos de Sysora: una elección única, varias elecciones, una pregunta de sí o no y una línea de texto, con colores, un spinner y un banner animado.

El crate no añade ninguna biblioteca de terminal al build. Pone la terminal en un modo sin eco con `rustix`, decodifica las teclas por sí mismo y dibuja con secuencias de escape ANSI. Cada prompt habla con el trait `Terminal`, y `testing::ScriptedTerminal` reproduce teclas y dibuja las secuencias de escape en una pantalla virtual. Por eso los flujos interactivos se prueban sin una terminal, y las pruebas leen lo que vería el usuario.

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

## Qué ofrece {#what-it-offers}

| Pieza | Propósito |
| --- | --- |
| `Prompter` | Dibuja la sesión: `intro`, `outro`, `cancelled`, los mensajes `info`, `success`, `warning` y `failure`, la `note` enmarcada, los prompts y `task`. |
| `Select`, `MultiSelect`, `Confirm`, `Input` | Los prompts. `Input` recibe un validador que puede rechazar el texto y decir por qué. |
| `Prompter::task` | Ejecuta una closure en un hilo de trabajo mientras gira un spinner, y devuelve su resultado. |
| `Prompter::banner` | El logotipo, revelado fila a fila con una luz que lo recorre. Presionar una tecla omite la animación. |
| `SystemTerminal` | La terminal real, en la entrada y la salida estándar. |
| `testing::ScriptedTerminal`, `testing::Screen` | Una terminal para pruebas. |

Un prompt que el usuario cancela con Esc o Ctrl-C devuelve `PromptError::Cancelled`, y no se ha decidido nada. Una entrada cerrada devuelve `PromptError::EndOfInput`. El crate no instala ningún manejador de señales: una aplicación que quiere que `SIGTERM` o `SIGHUP` terminen un prompt registra su propia flag y se la da a `SystemTerminal::with_interrupt`, y entonces el prompt devuelve `PromptError::Interrupted`. En cada caso la terminal se restaura cuando se descarta el `SystemTerminal`.

## Teclas {#keys}

| Prompt | Teclas |
| --- | --- |
| Selección | Flecha arriba y flecha abajo, `k` y `j`, Tab, Home y End, `g` y `G`, los dígitos `1` a `9`, Enter |
| Selección múltiple | El mismo movimiento, Espacio para alternar, `a` para todos o ninguno, Enter |
| Confirmación | `y`, `n`, flecha izquierda, flecha derecha y Tab para alternar, Enter |
| Entrada | Flecha izquierda, flecha derecha, Home, End, Backspace, Delete, Ctrl-A, Ctrl-E, Ctrl-B, Ctrl-F, Ctrl-U, Ctrl-K, Ctrl-W, Enter |

## Qué puede mostrar la terminal {#what-the-terminal-can-show}

`Capabilities::detect` lee el entorno una sola vez.

| Ajuste | Cómo se decide |
| --- | --- |
| Color | Ninguno cuando la salida no es una terminal, cuando `TERM` falta o es `dumb`, o cuando `NO_COLOR` está definida y no vacía. En caso contrario, true color cuando `COLORTERM` dice `truecolor` o `24bit`, 256 colores cuando `TERM` nombra `256color`, y 16 colores en cualquier otro caso. Los colores se reducen a la paleta que está disponible. |
| Símbolos | Caracteres de dibujo de cajas de Unicode cuando `LC_ALL`, `LC_CTYPE` o `LANG` nombra UTF-8, en ese orden de precedencia, y ASCII en caso contrario. |
| Animación | Desactivada cuando la salida no es una terminal, cuando `TERM` es `dumb`, cuando `CI` o `SYSORA_NO_ANIMATION` está definida, y cuando quien llama la desactiva. |

## Límites {#limits}

- Solo Linux. El crate usa `termios` y `poll` a través de `rustix` y no contiene ningún código `unsafe`.
- Los anchos de los caracteres salen de una tabla corta de rangos anchos y combinantes, y no de la base de datos completa de Unicode. Un símbolo raro puede medirse mal en una columna.
- El tamaño de la terminal se lee en cada redibujado, así que un cambio de tamaño aparece con la siguiente tecla o el siguiente cuadro. No hay compatibilidad con el mouse ni con bracketed paste.
- Un prompt se dibuja dentro de la altura de la ventana. Una lista más larga que la ventana se desplaza, y se cuentan las líneas de arriba y de abajo.
