# sysora-host {#sysora-host}

`HostPaths` diz a cada componente do Sysora onde ficam o `/proc`, o `/sys` e o diretório raiz do host.

Em um host comum, os padrões são os caminhos reais. Em um contêiner, monte os diretórios do host em outro lugar e aponte o Sysora para eles, para que o agente observe o nó em vez do seu próprio sandbox. O mesmo tipo permite que os testes rodem contra uma árvore de diretórios falsa.

```rust
use sysora_host::HostPaths;

let system = HostPaths::system();
assert_eq!(system.proc_path("meminfo").to_str(), Some("/proc/meminfo"));

let mounted = HostPaths::under("/host");
assert_eq!(mounted.proc_path("meminfo").to_str(), Some("/host/proc/meminfo"));
assert_eq!(mounted.host_path("/var/lib").to_str(), Some("/host/var/lib"));
assert_eq!(mounted.cgroup_root().to_str(), Some("/host/sys/fs/cgroup"));
```

## Configuração {#configuration}

```toml
root = "/host/root"
proc = "/host/proc"
sys = "/host/sys"
```

Toda chave é opcional e, por padrão, usa o caminho real. Chaves desconhecidas são rejeitadas.
