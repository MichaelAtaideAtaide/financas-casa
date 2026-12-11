import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { planoGastos, projetarCaixa, detectarAssinaturas } = require('./casa.js');
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

test('plano usa a receita lançada e separa conta ainda aberta', () => {
  const p = planoGastos({ rendaRealizada: 8000, rendaPrevista: 9000, despesas: 2900, contasAbertas: 1200, hoje: '2026-12-11', mes: '2026-12' });
  assert.equal(p.prevista, false);
  assert.equal(p.renda, 8000);
  assert.equal(p.livre, 3900);
  assert.equal(p.dias, 21);
  assert.equal(p.porDia, 185.71);
});

test('sem receita lançada, o plano usa o orçado e avisa', () => {
  const p = planoGastos({ rendaRealizada: 0, rendaPrevista: 5000, despesas: 1000, contasAbertas: 0, hoje: '2026-11-30', mes: '2026-11' });
  assert.equal(p.prevista, true);
  assert.equal(p.renda, 5000);
  assert.equal(p.livre, 4000);
  assert.equal(p.dias, 1);
});

test('mês que não é o atual não inventa valor por dia', () => {
  const p = planoGastos({ rendaRealizada: 1000, rendaPrevista: 0, despesas: 400, contasAbertas: 0, hoje: '2026-12-11', mes: '2026-11' });
  assert.equal(p.porDia, null);
  assert.equal(p.livre, 600);
});

test('projeção de caixa acumula e mostra o saldo depois de cada movimento', () => {
  const r = projetarCaixa(1000, [
    { data: '2026-12-12', nome: 'Aluguel', valor: -800 },
    { data: '2026-12-15', nome: 'Salário', valor: 500 }
  ]);
  assert.deepEqual(r.map(x => x.depois), [200, 700]);
});

test('gasto repetido com valor parecido vira assinatura; mercado irregular não', () => {
  const lista = detectarAssinaturas([
    { desc: 'Netflix', data: '2026-10-05', valor: 55.9 },
    { desc: 'NETFLIX', data: '2026-11-05', valor: 55.9 },
    { desc: 'Netflix.com', data: '2026-12-05', valor: 59.9 },
    { desc: 'Feira', data: '2026-10-02', valor: 80 },
    { desc: 'Feira', data: '2026-11-02', valor: 420 }
  ], norm);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].chave, 'netflix');
  assert.equal(lista[0].meses, 3);
  assert.equal(lista[0].tipico, 55.9);
});

test('uma compra isolada não vira gasto fixo', () => {
  const lista = detectarAssinaturas([{ desc: 'Geladeira', data: '2026-12-01', valor: 3600 }], norm);
  assert.equal(lista.length, 0);
});
