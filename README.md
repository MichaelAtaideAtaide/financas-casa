# Finanças da Casa

Planilha de organização financeira da casa: orçamento, lançamentos, cartões, contas a vencer, DRE, patrimônio e metas. Funciona no navegador e pode ser instalada no iPhone (Safari → Compartilhar → Adicionar à Tela de Início) e no computador (Chrome ou Edge → Instalar app).

O site é estático (GitHub Pages). Não há etapa de build. A planilha fica no Supabase, na tabela `docs`, um JSON por bloco: `config`, `lancamentos`, `cartoes`, `contas`, `patrimonio` e `metas`. A chave em `config.js` é a chave pública (anon). Quem protege os dados é o login e as regras de acesso do banco.

## O que esta versão acrescenta, sem trocar o banco

- Várias contas correntes. O saldo antigo em `config.banco` vira a primeira conta em `config.bancos` na primeira abertura. O campo `banco` continua sendo gravado como espelho da primeira conta, para um aparelho desatualizado ainda enxergar o saldo.
- Orçamento por mês em `config.orcHist`. Mudar o valor no mês aberto não reescreve os meses anteriores. Mês sem valor próprio herda o mês anterior e, se não houver, o padrão da categoria (`orcado`).
- Antes de gravar, o app lê a versão do servidor (`updated_at`) e junta os itens pelo id. Inclusões feitas ao mesmo tempo no celular e no computador convivem. Se os dois aparelhos mudarem o mesmo campo, o app avisa e não sobrescreve sozinho.
- Importar extrato de conta (lançamentos) ou fatura de cartão (compras). Pagamento de fatura começa desmarcado.
- Colar planilha preserva o sinal. Categoria nova só é criada depois de uma confirmação, com o tipo certo.
- Desfazer a última alteração deste aparelho, backup JSON e restauração, além do Excel.
- A cópia offline fica no aparelho e sobe quando a rede volta. O service worker (`financas-v14`) também guarda o leitor de PDF e a exportação, para a primeira leitura offline não quebrar.
- No Painel: quanto ainda pode gastar por dia, revisão da semana, caixa dos próximos 30 dias e gastos que se repetem (assinaturas e contas fixas). Esconder um item grava só `config.assinaturas`, sem apagar lançamento.

## Backup

No canto da tela: **Backup** baixa um JSON com tudo. **Restaurar** pede confirmação e só então substitui a planilha e envia à nuvem. Faça um backup antes de rodar SQL no Supabase.

## Regras de acesso

O arquivo `supabase/rls_and_schema.sql` descreve as políticas recomendadas: sem login ninguém lê; membro autenticado lê; só quem tem papel `editor` grava. Rode no SQL Editor, com backup feito e a lista de `membros` conferida. O app não executa esse SQL sozinho.

`supabase/migracao_normalizada.sql` é opcional e **ainda não é usado pelo app**. Ele só cria tabelas vazias para um modelo futuro de uma linha por lançamento. Não copie dados e não apague `docs`.
