# ADR 0012 — Retenção como revisão, purge explícito

- Status: Aceito para NCL-09A

Retenção indefinida é a preferência inicial. Oferecer também 7, 15, 30 dias e prazo personalizado inteiro positivo a partir da conclusão verificada em quarentena. Usar intervalos de 24 horas baseados em instantes persistidos. Relógio incoerente ou prazo inválido gera estado desconhecido. O usuário pode revisar um item vencido ou mantê-lo.

Purge exige intenção específica para o item, aviso, confirmação, revalidação, checkpoint durável, auditoria e verificação da ausência. A alternativa de purge agendado poderia reduzir uso de disco, mas fragiliza recuperação durante falha, relógio incorreto ou política mal compreendida. Nenhum prazo ou pressão de espaço habilita purge.
