import assert from "node:assert/strict";
import test from "node:test";

import {
  corpoNotificacaoAprovada,
  planoBuscaAtualizacao,
  podeVincularChavePO,
} from "./chave-po.ts";

test("atualização busca pela chave, pelo identificador anterior e pelo atual", () => {
  assert.deepEqual(
    planoBuscaAtualizacao({
      chavePo: "PO-K7M2X9QAB4",
      identificadorAnterior: "POR0680V - Produtor",
      identificador: "POR0681V - Produtor",
    }),
    [
      { campo: "chave_po", valor: "PO-K7M2X9QAB4" },
      { campo: "identificador", valor: "POR0680V - Produtor" },
      { campo: "identificador", valor: "POR0681V - Produtor" },
    ],
  );
});

test("identificador anterior vazio não impede a busca pelo identificador atual", () => {
  assert.deepEqual(
    planoBuscaAtualizacao({
      chavePo: "PO-K7M2X9QAB4",
      identificadorAnterior: "",
      identificador: "POR0681V - Produtor",
    }),
    [
      { campo: "chave_po", valor: "PO-K7M2X9QAB4" },
      { campo: "identificador", valor: "POR0681V - Produtor" },
    ],
  );
});

test("PO antiga pode receber uma chave, mas uma chave existente não pode mudar", () => {
  assert.equal(podeVincularChavePO(null, "PO-K7M2X9QAB4"), true);
  assert.equal(podeVincularChavePO("PO-K7M2X9QAB4", "PO-K7M2X9QAB4"), true);
  assert.equal(podeVincularChavePO("PO-ANTIGA", "PO-K7M2X9QAB4"), false);
});

test("webhook envia a chave fixa junto com identificador e status", () => {
  assert.deepEqual(
    corpoNotificacaoAprovada({
      identificador: "POR0681V - Produtor",
      chavePo: "PO-K7M2X9QAB4",
    }),
    {
      identificador: "POR0681V - Produtor",
      chave_po: "PO-K7M2X9QAB4",
      status: "aprovado",
    },
  );
});

test("webhook envia chave vazia para PO antiga sem chave", () => {
  assert.equal(
    corpoNotificacaoAprovada({ identificador: "POR0669 - Maçanita", chavePo: null }).chave_po,
    "",
  );
});
