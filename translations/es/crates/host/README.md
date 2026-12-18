# sysora-host {#sysora-host}

`HostPaths` le dice a cada componente de Sysora dónde están el `/proc`, el `/sys` y el directorio raíz del host.

En un host normal, los valores por defecto son las rutas reales. En un contenedor, monta los directorios del host en otro lugar y apunta Sysora hacia ellos, para que el agente observe el nodo en lugar de su propio sandbox. El mismo tipo permite que las pruebas se ejecuten contra un árbol de directorios falso.

```rust
use sysora_host::HostPaths;

let system = HostPaths::system();
assert_eq!(system.proc_path("meminfo").to_str(), Some("/proc/meminfo"));

let mounted = HostPaths::under("/host");
assert_eq!(mounted.proc_path("meminfo").to_str(), Some("/host/proc/meminfo"));
assert_eq!(mounted.host_path("/var/lib").to_str(), Some("/host/var/lib"));
assert_eq!(mounted.cgroup_root().to_str(), Some("/host/sys/fs/cgroup"));
```

## Configuración {#configuration}

```toml
root = "/host/root"
proc = "/host/proc"
sys = "/host/sys"
```

Toda clave es opcional y por defecto toma la ruta real. Las claves desconocidas se rechazan.
