export type CampoBuscaPO = "chave_po" | "identificador";

export type BuscaAtualizacaoPO = {
  campo: CampoBuscaPO;
  valor: string;
};

export function textoCampoPO(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/** Ordem de localização da PO, sem repetir buscas com o mesmo valor. */
export function planoBuscaAtualizacao({
  chavePo,
  identificadorAnterior,
  identificador,
}: {
  chavePo: string;
  identificadorAnterior: string;
  identificador: string;
}): BuscaAtualizacaoPO[] {
  const plano: BuscaAtualizacaoPO[] = [];
  const adicionar = (campo: CampoBuscaPO, valor: string) => {
    if (valor && !plano.some((busca) => busca.campo === campo && busca.valor === valor)) {
      plano.push({ campo, valor });
    }
  };

  adicionar("chave_po", chavePo);
  adicionar("identificador", identificadorAnterior);
  adicionar("identificador", identificador);
  return plano;
}

/** Uma chave já gravada nunca pode ser substituída por outra. */
export function podeVincularChavePO(chaveAtual: string | null, chaveRecebida: string): boolean {
  return !chaveAtual || chaveAtual === chaveRecebida;
}

export function corpoNotificacaoAprovada({
  identificador,
  chavePo,
}: {
  identificador: string;
  chavePo?: string | null;
}) {
  return {
    identificador,
    chave_po: chavePo ?? "",
    status: "aprovado" as const,
  };
}
