-- OPCIONAL e ainda NÃO usado pelo aplicativo.
--
-- O app continua lendo e gravando a tabela public.docs (um JSON por bloco).
-- A sincronização segura desta versão combina os itens DENTRO desse JSON,
-- pelo id, antes do upsert. Não é preciso rodar este arquivo para o app funcionar.
--
-- Este script só deixa preparado um modelo futuro, uma linha por lançamento,
-- compra, conta e bem. Não copia dados, não apaga public.docs e não muda o app.
-- Quando uma versão futura passar a usar estas tabelas, a cópia será um passo
-- explícito, com conferência de totais.

create table if not exists public.lancamentos (
  id text primary key,
  user_email text not null default '',
  data date,
  data_pag date,
  descricao text,
  categoria text,
  subcategoria text,
  valor numeric,
  pago boolean,
  ext text,
  updated_at timestamptz not null default now()
);

create table if not exists public.compras_cartao (
  id text primary key,
  cartao_id text,
  data date,
  descricao text,
  categoria text,
  subcategoria text,
  valor numeric,
  parcelas integer,
  ext text,
  updated_at timestamptz not null default now()
);

create table if not exists public.contas_vencimento (
  id text primary key,
  descricao text,
  categoria text,
  subcategoria text,
  valor numeric,
  tipo text,
  dia integer,
  data date,
  updated_at timestamptz not null default now()
);

create table if not exists public.patrimonio_itens (
  id text primary key,
  nome text,
  tipo text,
  classe text,
  valor numeric,
  liquidez text,
  parcela numeric,
  updated_at timestamptz not null default now()
);

alter table public.lancamentos enable row level security;
alter table public.compras_cartao enable row level security;
alter table public.contas_vencimento enable row level security;
alter table public.patrimonio_itens enable row level security;

-- Sem políticas de verdade ainda: com RLS ligada e nenhuma policy,
-- o cliente (anon e authenticated) não lê estas tabelas.
-- Assim elas não vazam nada enquanto o app não migrar de fato.
revoke all on public.lancamentos, public.compras_cartao, public.contas_vencimento, public.patrimonio_itens from anon, authenticated;
