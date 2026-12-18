import type { Locale } from './locales'

export interface Messages {
  language: string
  skipToContent: string
  brandLabel: string
  openNavigation: string
  closeNavigation: string
  navigationLabel: string
  navPrimary: string
  searchButton: string
  searchPlaceholder: string
  searchQuery: string
  searchClose: string
  searchPreparing: string
  searchHint: string
  searchNone: string
  searchCount: (count: number) => string
  keyMove: string
  keyOpen: string
  keyClose: string
  toc: string
  editPage: string
  permalink: string
  previous: string
  next: string
  lightMode: string
  darkMode: string
  copyCode: string
  loading: string
  loadFailed: string
  notFoundTitle: string
  notFoundText: string
  notFoundHome: string
  notFoundSearch: string
  untranslated: string
  diagramDrawing: string
  diagramFailed: string
  diagramPlanes: [string, string, string]
  diagramRound: [string, string, string]
  heroTitle: string
  heroAccent: string
  heroLead: string
  versionLabel: string
  quickStart: string
  commandReference: string
  source: string
  videoTitle: string
  videoPlay: string
  videoFrameTitle: string
  videoUnsupported: string
  vizAria: string
  vizAgent: string
  vizDomains: string[]
  vizStep: string
  docsCue: string
  connectTitle: string
  connectLead: string
  connectClients: string
  connectTransport: string
  connectRemote: string
  connectLocal: string
  connectOther: string
  connectClone: string
  connectCopy: string
  connectCopied: string
  connectNoteRemote: string
  connectNoteLocal: string
  connectMore: string
  connectSettings: string
  noticeMore: string
  noticeLess: string
  sections: Record<string, string>
  pages: Record<string, string>
}

const en: Messages = {
  language: 'Language',
  skipToContent: 'Skip to content',
  brandLabel: 'Sysora documentation home',
  openNavigation: 'Open navigation',
  closeNavigation: 'Close navigation',
  navigationLabel: 'Documentation navigation',
  navPrimary: 'Primary',
  searchButton: 'Search',
  searchPlaceholder: 'Search the documentation',
  searchQuery: 'Search query',
  searchClose: 'Close search',
  searchPreparing: 'Preparing the search index…',
  searchHint: 'Type at least two characters to search.',
  searchNone: 'No matching documents.',
  searchCount: (count) => `${count} result${count === 1 ? '' : 's'}`,
  keyMove: 'to move',
  keyOpen: 'to open',
  keyClose: 'to close',
  toc: 'On this page',
  editPage: 'Edit this page on GitHub',
  permalink: 'Permanent link to this heading',
  previous: 'Previous',
  next: 'Next',
  lightMode: 'Switch to light mode',
  darkMode: 'Switch to dark mode',
  copyCode: 'Copy to clipboard',
  loading: 'Loading…',
  loadFailed: 'This document could not be loaded.',
  notFoundTitle: 'Page not found',
  notFoundText: 'There is no page at',
  notFoundHome: 'Back to the overview',
  notFoundSearch: 'or press / to search.',
  untranslated: 'This page has not been translated yet. The original English version is shown below.',
  diagramDrawing: 'Drawing diagram…',
  diagramFailed: 'The diagram could not be drawn:',
  diagramPlanes: ['Host plane', 'Intelligence plane', 'Execution plane'],
  diagramRound: ['Collect', 'Track and publish', 'Close the round'],
  heroTitle: 'Autonomous infrastructure intelligence',
  heroAccent: 'for Linux servers.',
  heroLead: 'A local-first observer agent that reads the host, detects problems early and says why. Written in Rust, with small models that act as observers.',
  versionLabel: 'version',
  quickStart: 'Quick start',
  commandReference: 'Command reference',
  source: 'Source',
  videoTitle: 'Presentation video',
  videoPlay: 'Play the presentation video',
  videoFrameTitle: 'Sysora presentation video',
  videoUnsupported: 'Your browser cannot play this video.',
  vizAria: 'Animated three-dimensional map of a loss landscape with three basins, seen from a slowly swaying camera. Small spiders, the micro-agents, walk down the gradient and gather around three labeled agents, each one watching one signal, and then the run starts again. Moving the pointer over the map shows the gradient and the path downhill from that point.',
  vizAgent: 'agent',
  vizDomains: ['memory', 'disk', 'network'],
  vizStep: 'step',
  docsCue: 'Documentation',
  connectTitle: 'Connect your AI agent',
  connectLead: 'Let Claude, Cursor or any MCP client read these docs, so it installs and uses Sysora from the real pages instead of guessing.',
  connectClients: 'AI client',
  connectTransport: 'Connection',
  connectRemote: 'Remote URL',
  connectLocal: 'Local process',
  connectOther: 'Any client',
  connectClone: 'Get the server',
  connectCopy: 'Copy',
  connectCopied: 'Copied',
  connectNoteRemote: 'Read only, no login.',
  connectNoteLocal: 'Runs on your machine from a clone of this repository and needs Node 22.18 or newer.',
  connectMore: 'How the MCP server works',
  connectSettings: 'Server settings',
  noticeMore: 'Show more',
  noticeLess: 'Show less',
  sections: {},
  pages: {},
}

const pt: Messages = {
  language: 'Idioma',
  skipToContent: 'Ir para o conteúdo',
  brandLabel: 'Página inicial da documentação do Sysora',
  openNavigation: 'Abrir navegação',
  closeNavigation: 'Fechar navegação',
  navigationLabel: 'Navegação da documentação',
  navPrimary: 'Principal',
  searchButton: 'Buscar',
  searchPlaceholder: 'Buscar na documentação',
  searchQuery: 'Termo de busca',
  searchClose: 'Fechar busca',
  searchPreparing: 'Preparando o índice de busca…',
  searchHint: 'Digite pelo menos dois caracteres para buscar.',
  searchNone: 'Nenhum documento encontrado.',
  searchCount: (count) => `${count} resultado${count === 1 ? '' : 's'}`,
  keyMove: 'para mover',
  keyOpen: 'para abrir',
  keyClose: 'para fechar',
  toc: 'Nesta página',
  editPage: 'Editar esta página no GitHub',
  permalink: 'Link permanente para este título',
  previous: 'Anterior',
  next: 'Próxima',
  lightMode: 'Mudar para o tema claro',
  darkMode: 'Mudar para o tema escuro',
  copyCode: 'Copiar para a área de transferência',
  loading: 'Carregando…',
  loadFailed: 'Não foi possível carregar este documento.',
  notFoundTitle: 'Página não encontrada',
  notFoundText: 'Não existe página em',
  notFoundHome: 'Voltar para a visão geral',
  notFoundSearch: 'ou pressione / para buscar.',
  untranslated: 'Esta página ainda não foi traduzida. A versão original em inglês é exibida abaixo.',
  diagramDrawing: 'Desenhando o diagrama…',
  diagramFailed: 'Não foi possível desenhar o diagrama:',
  diagramPlanes: ['Plano do host', 'Plano de inteligência', 'Plano de execução'],
  diagramRound: ['Coletar', 'Acompanhar e publicar', 'Encerrar a rodada'],
  heroTitle: 'Inteligência autônoma de infraestrutura',
  heroAccent: 'para servidores Linux.',
  heroLead: 'Um agente observador local-first que lê o host, detecta problemas cedo e explica o porquê. Escrito em Rust, com modelos pequenos que atuam como observadores.',
  versionLabel: 'versão',
  quickStart: 'Início rápido',
  commandReference: 'Referência de comandos',
  source: 'Código-fonte',
  videoTitle: 'Vídeo de apresentação',
  videoPlay: 'Reproduzir o vídeo de apresentação',
  videoFrameTitle: 'Vídeo de apresentação do Sysora',
  videoUnsupported: 'Seu navegador não consegue reproduzir este vídeo.',
  vizAria: 'Mapa tridimensional animado de uma paisagem de perda com três bacias, visto por uma câmera que balança devagar. Pequenas aranhas, os microagentes, descem o gradiente e se reúnem em torno de três agentes rotulados, cada um observando um sinal, e depois a execução recomeça. Mover o ponteiro sobre o mapa mostra o gradiente e o caminho morro abaixo a partir daquele ponto.',
  vizAgent: 'agente',
  vizDomains: ['memória', 'disco', 'rede'],
  vizStep: 'passo',
  docsCue: 'Documentação',
  connectTitle: 'Conecte seu agente de IA',
  connectLead: 'Deixe o Claude, o Cursor ou qualquer cliente MCP ler esta documentação, para instalar e usar o Sysora a partir das páginas reais, sem adivinhar.',
  connectClients: 'Cliente de IA',
  connectTransport: 'Conexão',
  connectRemote: 'URL remota',
  connectLocal: 'Processo local',
  connectOther: 'Outro cliente',
  connectClone: 'Baixe o servidor',
  connectCopy: 'Copiar',
  connectCopied: 'Copiado',
  connectNoteRemote: 'Somente leitura, sem login.',
  connectNoteLocal: 'Roda na sua máquina a partir de um clone deste repositório e precisa do Node 22.18 ou mais novo.',
  connectMore: 'Como funciona o servidor MCP',
  connectSettings: 'Configuração do servidor',
  noticeMore: 'Mostrar mais',
  noticeLess: 'Mostrar menos',
  sections: {
    Introduction: 'Introdução',
    Concepts: 'Conceitos',
    'Running the agent': 'Executando o agente',
    'Security and delivery': 'Segurança e entrega',
    Proposals: 'Propostas',
    Crates: 'Crates',
    Packages: 'Pacotes',
    Decisions: 'Decisões',
    Project: 'Projeto',
    More: 'Mais',
  },
  pages: {
    'README.md': 'Visão geral',
    'docs/README.md': 'Guia da documentação',
    'docs/vision.md': 'Visão',
    'docs/architecture.md': 'Arquitetura',
    'docs/observability.md': 'Observabilidade',
    'docs/observers.md': 'Observadores',
    'docs/models.md': 'Modelos',
    'docs/third-party-models.md': 'Modelos de terceiros',
    'docs/configuration.md': 'Configuração',
    'docs/cli.md': 'Linha de comando',
    'docs/deployment.md': 'Implantação',
    'docs/security.md': 'Segurança e remediação',
    'docs/distribution.md': 'Distribuição',
    'docs/roadmap.md': 'Roadmap',
    'docs/recording.md': 'Gravação e replay',
    'docs/evaluation.md': 'Avaliação de detectores',
    'docs/training.md': 'Treinamento de modelos',
    'models/sysora-trained/README.md': 'Pacote de modelos treinado',
    'docs/model-training-plan.md': 'Plano de treinamento de modelos',
    'docs/threat-model.md': 'Modelo de ameaças',
    'docs/releasing.md': 'Publicação de versões',
    'docs/gap-analysis.md': 'Análise de lacunas',
    'docs/autonomy.md': 'Arquitetura de autonomia',
    'docs/budgets.md': 'Orçamentos',
    'docs/agent-runtime.md': 'Runtime de agentes',
    'docs/modules.md': 'Módulos',
    'docs/research-plan.md': 'Plano de pesquisa',
    'docs/related-work.md': 'Trabalhos relacionados',
    'docs/naming.md': 'Nome do projeto',
    'packages/npm/README.md': 'Pacotes npm',
    'packages/npm/sysora/README.md': 'Launcher npm',
    'docs/adr/README.md': 'Registros de decisão',
    'docs/adr/0001-record-architecture-decisions.md': '0001. Registrar as decisões de arquitetura',
    'docs/adr/0002-rust-as-primary-runtime-language.md': '0002. Rust para o runtime, Python para IA e modelos',
    'docs/adr/0003-self-contained-observability-stack.md': '0003. Stack de observabilidade autocontida',
    'docs/adr/0004-host-model-memory-budget.md': '0004. Orçamento de memória de 100 MB para os modelos no host',
    'docs/adr/0005-single-monorepo-under-apache-2-0.md': '0005. Um monorepo, licenciado sob Apache-2.0',
    'docs/adr/0006-ship-small-models-with-the-install.md': '0006. Entregar os modelos pequenos com a instalação; conectar apenas o Reasoner',
    'docs/adr/0007-models-and-detectors-as-observers.md': '0007. Modelos e detectores estatísticos são observadores',
    'docs/adr/0008-cloud-native-agent-contract.md': '0008. Contrato do agente nativo de nuvem: stdout, arquivo de status, detecção offline, caminhos do host',
    'docs/adr/0009-toml-configuration.md': '0009. Configuração em TOML com chaves estritas e padrões por chave',
    'docs/adr/0010-principles-for-autonomous-operation.md': '0010. Princípios para a operação autônoma',
    'docs/adr/0011-explicit-data-quality-and-capability-registry.md': '0011. Qualidade de dados explícita e um registro de capacidades',
    'docs/adr/0012-agents-separate-from-sensing.md': '0012. Agentes são separados do sensoriamento e da avaliação',
    'docs/adr/0013-host-and-intelligence-planes.md': '0013. Plano do host, plano de inteligência e plano de execução',
    'docs/adr/0014-reasoning-separate-from-execution.md': '0014. O raciocínio é separado da execução, com um mecanismo de políticas independente',
    'docs/adr/0015-model-providers-data-classes-and-egress.md': '0015. Provedores de modelos, classes de dados e controle de egress',
    'docs/adr/0016-traces-as-the-input-of-the-analysis.md': '0016. Traces como entrada da análise',
    'docs/adr/0017-container-names-from-the-runtime-socket.md': '0017. Nomes de contêineres a partir do socket do runtime, desativado por padrão',
    'docs/adr/0018-operator-authority-in-a-policy-file.md': '0018. A autoridade do operador é escrita em um arquivo de política que o agente não pode escrever',
    'docs/adr/0019-interactive-setup-in-the-cli.md': '0019. A configuração guiada é um comando do binário, não um script de instalação',
    'docs/adr/0020-process-control-through-the-status-file.md': '0020. Controle do processo pelo arquivo de status',
    'docs/adr/0021-model-pack-next-to-the-binary.md': '0021. O pacote de modelos é entregue como arquivos ao lado do binário',
    'docs/adr/template.md': 'Modelo',
    'CHANGELOG.md': 'Histórico de mudanças',
    'CONTRIBUTING.md': 'Contribuindo',
    'SECURITY.md': 'Política de segurança',
  },
}

const es: Messages = {
  language: 'Idioma',
  skipToContent: 'Ir al contenido',
  brandLabel: 'Página de inicio de la documentación de Sysora',
  openNavigation: 'Abrir navegación',
  closeNavigation: 'Cerrar navegación',
  navigationLabel: 'Navegación de la documentación',
  navPrimary: 'Principal',
  searchButton: 'Buscar',
  searchPlaceholder: 'Buscar en la documentación',
  searchQuery: 'Término de búsqueda',
  searchClose: 'Cerrar búsqueda',
  searchPreparing: 'Preparando el índice de búsqueda…',
  searchHint: 'Escribe al menos dos caracteres para buscar.',
  searchNone: 'No se encontraron documentos.',
  searchCount: (count) => `${count} resultado${count === 1 ? '' : 's'}`,
  keyMove: 'para moverte',
  keyOpen: 'para abrir',
  keyClose: 'para cerrar',
  toc: 'En esta página',
  editPage: 'Editar esta página en GitHub',
  permalink: 'Enlace permanente a este título',
  previous: 'Anterior',
  next: 'Siguiente',
  lightMode: 'Cambiar al tema claro',
  darkMode: 'Cambiar al tema oscuro',
  copyCode: 'Copiar al portapapeles',
  loading: 'Cargando…',
  loadFailed: 'No se pudo cargar este documento.',
  notFoundTitle: 'Página no encontrada',
  notFoundText: 'No existe ninguna página en',
  notFoundHome: 'Volver a la visión general',
  notFoundSearch: 'o pulsa / para buscar.',
  untranslated: 'Esta página todavía no está traducida. Se muestra la versión original en inglés.',
  diagramDrawing: 'Dibujando el diagrama…',
  diagramFailed: 'No se pudo dibujar el diagrama:',
  diagramPlanes: ['Plano del host', 'Plano de inteligencia', 'Plano de ejecución'],
  diagramRound: ['Recolectar', 'Seguir y publicar', 'Cerrar la ronda'],
  heroTitle: 'Inteligencia autónoma de infraestructura',
  heroAccent: 'para servidores Linux.',
  heroLead: 'Un agente observador local-first que lee el host, detecta problemas a tiempo y explica el porqué. Escrito en Rust, con modelos pequeños que actúan como observadores.',
  versionLabel: 'versión',
  quickStart: 'Inicio rápido',
  commandReference: 'Referencia de comandos',
  source: 'Código fuente',
  videoTitle: 'Vídeo de presentación',
  videoPlay: 'Reproducir el vídeo de presentación',
  videoFrameTitle: 'Vídeo de presentación de Sysora',
  videoUnsupported: 'Tu navegador no puede reproducir este vídeo.',
  vizAria: 'Mapa tridimensional animado de un paisaje de pérdida con tres cuencas, visto desde una cámara que se balancea despacio. Pequeñas arañas, los microagentes, bajan por el gradiente y se reúnen alrededor de tres agentes etiquetados, cada uno observando una señal, y después la ejecución empieza de nuevo. Mover el puntero sobre el mapa muestra el gradiente y el camino cuesta abajo desde ese punto.',
  vizAgent: 'agente',
  vizDomains: ['memoria', 'disco', 'red'],
  vizStep: 'paso',
  docsCue: 'Documentación',
  connectTitle: 'Conecta tu agente de IA',
  connectLead: 'Deja que Claude, Cursor o cualquier cliente MCP lea esta documentación, para instalar y usar Sysora desde las páginas reales, sin adivinar.',
  connectClients: 'Cliente de IA',
  connectTransport: 'Conexión',
  connectRemote: 'URL remota',
  connectLocal: 'Proceso local',
  connectOther: 'Otro cliente',
  connectClone: 'Obtén el servidor',
  connectCopy: 'Copiar',
  connectCopied: 'Copiado',
  connectNoteRemote: 'Solo lectura, sin inicio de sesión.',
  connectNoteLocal: 'Se ejecuta en tu máquina desde un clon de este repositorio y necesita Node 22.18 o posterior.',
  connectMore: 'Cómo funciona el servidor MCP',
  connectSettings: 'Configuración del servidor',
  noticeMore: 'Mostrar más',
  noticeLess: 'Mostrar menos',
  sections: {
    Introduction: 'Introducción',
    Concepts: 'Conceptos',
    'Running the agent': 'Ejecutar el agente',
    'Security and delivery': 'Seguridad y entrega',
    Proposals: 'Propuestas',
    Crates: 'Crates',
    Packages: 'Paquetes',
    Decisions: 'Decisiones',
    Project: 'Proyecto',
    More: 'Más',
  },
  pages: {
    'README.md': 'Visión general',
    'docs/README.md': 'Guía de la documentación',
    'docs/vision.md': 'Visión',
    'docs/architecture.md': 'Arquitectura',
    'docs/observability.md': 'Observabilidad',
    'docs/observers.md': 'Observadores',
    'docs/models.md': 'Modelos',
    'docs/third-party-models.md': 'Modelos de terceros',
    'docs/configuration.md': 'Configuración',
    'docs/cli.md': 'Línea de comandos',
    'docs/deployment.md': 'Despliegue',
    'docs/security.md': 'Seguridad y remediación',
    'docs/distribution.md': 'Distribución',
    'docs/roadmap.md': 'Hoja de ruta',
    'docs/recording.md': 'Grabación y replay',
    'docs/evaluation.md': 'Evaluación de detectores',
    'docs/training.md': 'Entrenamiento de modelos',
    'models/sysora-trained/README.md': 'Paquete de modelos entrenado',
    'docs/model-training-plan.md': 'Plan de entrenamiento de modelos',
    'docs/threat-model.md': 'Modelo de amenazas',
    'docs/releasing.md': 'Publicación de versiones',
    'docs/gap-analysis.md': 'Análisis de brechas',
    'docs/autonomy.md': 'Arquitectura de autonomía',
    'docs/budgets.md': 'Presupuestos',
    'docs/agent-runtime.md': 'Runtime de agentes',
    'docs/modules.md': 'Módulos',
    'docs/research-plan.md': 'Plan de investigación',
    'docs/related-work.md': 'Trabajos relacionados',
    'docs/naming.md': 'Nombre del proyecto',
    'packages/npm/README.md': 'Paquetes npm',
    'packages/npm/sysora/README.md': 'Launcher npm',
    'docs/adr/README.md': 'Registros de decisión',
    'docs/adr/0001-record-architecture-decisions.md': '0001. Registrar las decisiones de arquitectura',
    'docs/adr/0002-rust-as-primary-runtime-language.md': '0002. Rust para el runtime, Python para la IA y los modelos',
    'docs/adr/0003-self-contained-observability-stack.md': '0003. Stack de observabilidad autocontenido',
    'docs/adr/0004-host-model-memory-budget.md': '0004. Presupuesto de memoria de 100 MB para los modelos en el host',
    'docs/adr/0005-single-monorepo-under-apache-2-0.md': '0005. Un monorepo, con licencia Apache-2.0',
    'docs/adr/0006-ship-small-models-with-the-install.md': '0006. Entregar los modelos pequeños con la instalación; conectar solo el Reasoner',
    'docs/adr/0007-models-and-detectors-as-observers.md': '0007. Los modelos y los detectores estadísticos son observadores',
    'docs/adr/0008-cloud-native-agent-contract.md': '0008. Contrato del agente nativo de la nube: stdout, archivo de estado, detección sin conexión, rutas del host',
    'docs/adr/0009-toml-configuration.md': '0009. Configuración en TOML con claves estrictas y valores por defecto por clave',
    'docs/adr/0010-principles-for-autonomous-operation.md': '0010. Principios para la operación autónoma',
    'docs/adr/0011-explicit-data-quality-and-capability-registry.md': '0011. Calidad de datos explícita y un registro de capacidades',
    'docs/adr/0012-agents-separate-from-sensing.md': '0012. Los agentes están separados de la sensorización y de la evaluación',
    'docs/adr/0013-host-and-intelligence-planes.md': '0013. Plano del host, plano de inteligencia y plano de ejecución',
    'docs/adr/0014-reasoning-separate-from-execution.md': '0014. El razonamiento está separado de la ejecución, con un motor de políticas independiente',
    'docs/adr/0015-model-providers-data-classes-and-egress.md': '0015. Proveedores de modelos, clases de datos y control de egress',
    'docs/adr/0016-traces-as-the-input-of-the-analysis.md': '0016. Traces como entrada del análisis',
    'docs/adr/0017-container-names-from-the-runtime-socket.md': '0017. Nombres de contenedores a partir del socket del runtime, desactivado por defecto',
    'docs/adr/0018-operator-authority-in-a-policy-file.md': '0018. La autoridad del operador se escribe en un archivo de política que el agente no puede escribir',
    'docs/adr/0019-interactive-setup-in-the-cli.md': '0019. La configuración guiada es un comando del binario, no un script de instalación',
    'docs/adr/0020-process-control-through-the-status-file.md': '0020. Control del proceso mediante el archivo de estado',
    'docs/adr/0021-model-pack-next-to-the-binary.md': '0021. El paquete de modelos se entrega como archivos junto al binario',
    'docs/adr/template.md': 'Plantilla',
    'CHANGELOG.md': 'Historial de cambios',
    'CONTRIBUTING.md': 'Cómo contribuir',
    'SECURITY.md': 'Política de seguridad',
  },
}

export const MESSAGES: Record<Locale, Messages> = { en, pt, es }
