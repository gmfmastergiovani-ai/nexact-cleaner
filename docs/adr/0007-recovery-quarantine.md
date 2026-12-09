# ADR 0007 — Quarentena por volume

- Status: Aceito para NCL-09A

Preferir uma raiz gerenciada em cada volume local fixo homologado, provisionada com ACL da conta autorizada, acesso sem elevação, identidade registrada e fora de diretórios sincronizados. Dentro da raiz, objetos e arquivos de staging usam IDs opacos sem nomes originais. O NCL nunca abre nem executa payloads como programas. Excluir raízes e aliases da limpeza comum antes de qualquer ativação.

Quando não houver raiz segura no volume de origem, avaliar destino explícito em outro volume fixo com reserva, journal e verificação intervolume. Uma raiz global sob o perfil é mais simples, mas transformaria movimentos em cópias entre volumes e pode coincidir com perfis redirecionados. OneDrive e Google Drive ficam excluídos. Se permissões, identidade, volume ou cadeia de diretórios não puderem ser demonstrados, usar `SKIP`.

Homologar NTFS local primeiro. A atomicidade potencial de rename no namespace não abrange journal, confirmação física após falha de energia ou volumes diferentes. Validar ACL de objetos, exclusão da análise, identificação de raízes e resistência à troca de junctions por handles antes de ativar. [Microsoft Learn — FILE_RENAME_INFO](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_rename_info)
