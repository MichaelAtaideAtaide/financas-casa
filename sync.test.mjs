import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { mergeDoc } = require('./sync.js');

const cat = (nome, orcado, extra = {}) => ({ nome, tipo: 'despesa', grupo: 'Essencial', orcado, subs: [], ...extra });

test('dois aparelhos incluindo lançamentos diferentes ficam os dois', () => {
  const base = { itens: [{ id: 'a', desc: 'Aluguel', valor: 100 }] };
  const local = { itens: [{ id: 'a', desc: 'Aluguel', valor: 100 }, { id: 'b', desc: 'Mercado', valor: 40 }] };
  const server = { itens: [{ id: 'a', desc: 'Aluguel', valor: 100 }, { id: 'c', desc: 'Uber', valor: 22 }] };
  const r = mergeDoc('lancamentos', base, local, server);
  assert.equal(r.conflicts.length, 0);
  assert.deepEqual(r.data.itens.map(x => x.id).sort(), ['a', 'b', 'c']);
});

test('o mesmo lançamento com campos diferentes é juntado', () => {
  const base = { itens: [{ id: 'a', desc: 'Aluguel', valor: 100, cat: 'Moradia' }] };
  const local = { itens: [{ id: 'a', desc: 'Aluguel apto', valor: 100, cat: 'Moradia' }] };
  const server = { itens: [{ id: 'a', desc: 'Aluguel', valor: 110, cat: 'Moradia' }] };
  const r = mergeDoc('lancamentos', base, local, server);
  assert.equal(r.conflicts.length, 0);
  assert.equal(r.data.itens[0].desc, 'Aluguel apto');
  assert.equal(r.data.itens[0].valor, 110);
});

test('o mesmo campo nos dois aparelhos vira conflito, sem apagar o resto', () => {
  const base = { itens: [{ id: 'a', desc: 'Aluguel', valor: 100 }, { id: 'b', desc: 'Luz', valor: 80 }] };
  const local = { itens: [{ id: 'a', desc: 'Aluguel', valor: 120 }, { id: 'b', desc: 'Luz', valor: 80 }] };
  const server = { itens: [{ id: 'a', desc: 'Aluguel', valor: 130 }, { id: 'b', desc: 'Luz', valor: 90 }] };
  const r = mergeDoc('lancamentos', base, local, server);
  assert.equal(r.conflicts.length, 1);
  assert.equal(r.conflicts[0].id, 'a');
  assert.equal(r.data.itens.find(x => x.id === 'b').valor, 90);
  assert.equal(r.data.itens.find(x => x.id === 'a').valor, 120);
});

test('apagar aqui e editar lá é conflito', () => {
  const base = { itens: [{ id: 'a', desc: 'Pix', valor: 10 }] };
  const local = { itens: [] };
  const server = { itens: [{ id: 'a', desc: 'Pix mãe', valor: 10 }] };
  const r = mergeDoc('lancamentos', base, local, server);
  assert.equal(r.conflicts.length, 1);
  assert.equal(r.data.itens[0].desc, 'Pix mãe');
});

test('config.banco antigo entra como a primeira conta, com o mesmo id nos dois lados', () => {
  const base = { categorias: [cat('Moradia', 1000)], banco: { saldo: -200, data: '2026-10-31', conta: '123', agencia: '0001', limite: 2000 } };
  const local = { categorias: [cat('Moradia', 1000)], bancos: [{ id: 'conta-0001-123', nome: 'Conta corrente', saldo: -180, data: '2026-10-31', conta: '123', agencia: '0001', limite: 2000 }] };
  const server = { categorias: [cat('Moradia', 1000), cat('Pets', 100)], banco: { saldo: -200, data: '2026-10-31', conta: '123', agencia: '0001', limite: 2500 } };
  const r = mergeDoc('config', base, local, server);
  assert.equal(r.conflicts.length, 0);
  assert.equal(r.data.bancos.length, 1);
  assert.equal(r.data.bancos[0].saldo, -180);
  assert.equal(r.data.bancos[0].limite, 2500);
  assert.equal(r.data.banco.saldo, -180);
  assert.equal(r.data.categorias.length, 2);
});

test('orçamento do mês não mistura com o de outro mês', () => {
  const base = { categorias: [cat('Moradia', 1000)], orcHist: {} };
  const local = { categorias: [cat('Moradia', 1000)], orcHist: { '2026-12': { Moradia: 1500 } } };
  const server = { categorias: [cat('Moradia', 1000)], orcHist: { '2026-11': { Moradia: 900 } } };
  const r = mergeDoc('config', base, local, server);
  assert.equal(r.conflicts.length, 0);
  assert.equal(r.data.orcHist['2026-12'].Moradia, 1500);
  assert.equal(r.data.orcHist['2026-11'].Moradia, 900);
});

test('compras de cartão criadas nos dois aparelhos se somam', () => {
  const base = { itens: [{ id: 'k', nome: 'Nubank' }], compras: [], pagas: {} };
  const local = { itens: [{ id: 'k', nome: 'Nubank' }], compras: [{ id: 'c1', desc: 'Farmácia', valor: 40 }], pagas: {} };
  const server = { itens: [{ id: 'k', nome: 'Nubank' }], compras: [{ id: 'c2', desc: 'Mercado', valor: 80 }], pagas: { 'k|2026-12': '2026-12-10' } };
  const r = mergeDoc('cartoes', base, local, server);
  assert.equal(r.conflicts.length, 0);
  assert.equal(r.data.compras.length, 2);
  assert.equal(r.data.pagas['k|2026-12'], '2026-12-10');
});

test('ocultar gastos repetidos em aparelhos diferentes fica com os dois', () => {
  const base = { categorias: [cat('Moradia', 0)], assinaturas: {} };
  const local = { categorias: [cat('Moradia', 0)], assinaturas: { netflix: { oculto: true } } };
  const server = { categorias: [cat('Moradia', 0)], assinaturas: { spotify: { oculto: true } } };
  const r = mergeDoc('config', base, local, server);
  assert.equal(r.conflicts.length, 0);
  assert.equal(r.data.assinaturas.netflix.oculto, true);
  assert.equal(r.data.assinaturas.spotify.oculto, true);
});
