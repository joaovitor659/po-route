# Chave fixa das POs

- [x] Adicionar `chave_po` ao banco com índice único, mantendo POs antigas sem chave.
- [x] Exigir e salvar `chave_po` na criação de POs pendentes.
- [x] Atualizar por chave, identificador anterior ou identificador atual, migrando a chave quando necessário.
- [x] Enviar `chave_po` no webhook de aprovação, vazio para POs antigas.
- [x] Manter o identificador atual na lista e no detalhe.
- [x] Testar as regras da integração e validar o build.
- [x] Aplicar a atualização de segurança obrigatória dos pacotes.
