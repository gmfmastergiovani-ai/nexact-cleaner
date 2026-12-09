# ADR 0009 — Evidências de integridade por método

- Status: Aceito para NCL-09A

Comprimento lógico é sinal inicial. No mesmo volume, exigir identidade estável, metadados e características verificadas antes de reconhecer o rename. Entre volumes, exigir SHA-256 de origem e destino calculados separadamente sobre leitura estável, tamanho, preservação dos metadados requeridos e evidência de restauração. Se existir fingerprint de inspeção, compará-lo com a leitura de origem. Persistir algoritmo, digest, identidade/volume, estado, timestamps e prova de transferência. Hash puro não autentica o journal.

Validar timestamps, atributos, ACL/security descriptor e perfil. No primeiro perfil, bloquear arquivos em uso sem handle estável, arquivos alterados durante cópia, esparsos, comprimidos, EFS, ADS, hardlinks e permissões especiais sem prova de preservação. Só ampliar perfis após validar cópia e restore por característica, incluindo streams e distribuição física quando pertinente.

Hash apenas no destino, tamanho igual ou mtime idêntico não bastam. Usar SHA-256 em streaming evita carregar conteúdo inteiro. A fundação aceita somente evidência fictícia e não lê conteúdo real.
