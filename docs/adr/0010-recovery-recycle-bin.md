# ADR 0010 — Adaptador Windows para Lixeira

- Status: Aceito para avaliação. Operação desabilitada.

Investigar `IFileOperation` com `FOFX_RECYCLEONDELETE` e observação de `PostDeleteItem`, abortos e resultado por item. O callback pode fornecer `IShellItem` quando há reciclagem, mas só chega após a ação. Um recibo ausente não prova preservação nem protege contra fallback anterior. Homologar a capacidade de impedir exclusão permanente antes de usar. Flags e UI do Shell por si só exigem validação. `FOFX_ADDUNDORECORD` corresponde ao Undo do Shell e é insuficiente para o histórico NCL.

O recibo local liga operação, item e volume a uma referência opaca do Shell. Testar estabilidade após reinício e lookup exato. Nome original e horário não bastam para identificar um item. Restore exige lookup comprovado e publicação sem sobrescrita. Quando a associação, a capacidade ou o comportamento de restore não for verificável, encaminhar para revisão.

`shell.trashItem` do Electron simplifica envio, mas retorna apenas sucesso ou falha, sem associação para restore. Excluir volumes removíveis e de rede do escopo inicial. Mesmo em volumes fixos, configuração, quota, tamanho, esvaziamento, políticas do Windows ou Storage Sense podem tornar o método indisponível. Se a plataforma não puder garantir não destruir, esse método permanece indisponível. Sem fallback permanente. [Microsoft Learn — SetOperationFlags](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-ifileoperation-setoperationflags) · [Microsoft Learn — PostDeleteItem](https://learn.microsoft.com/en-us/windows/win32/api/shobjidl_core/nf-shobjidl_core-ifileoperationprogresssink-postdeleteitem) · [Electron — shell](https://www.electronjs.org/docs/latest/api/shell)
