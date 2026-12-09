# ADR 0011 — Restauração sem sobrescrita e Undo por item

- Status: Aceito para NCL-09A

Oferecer caminho original quando íntegro, seguro, válido e disponível. Em conflito, conservar ambos e oferecer outro diretório ou nome escolhido. `SKIP_CONFLICT` registra conflito. Caminho, parentes e semântica de comparação devem vir de evidência canônica local. Diretório ausente e volume indisponível requerem nova escolha. A implementação deve publicar sem substituir mesmo se outro processo criar o arquivo após a prévia.

Verificar o payload antes de restaurar e reler o resultado. Conservar a quarentena inicialmente. Restauração completa exige evidência pós-operação e destino correspondente à intenção registrada. A alternativa de sobrescrever automaticamente aumenta o risco de perda e fica excluída.

Undo da operação agrega Restore por item, com conflito e indisponibilidade identificáveis e resultados auditáveis. Sucesso parcial não implica restauração integral.
