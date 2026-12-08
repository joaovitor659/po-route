// Atualiza uma PO JÁ APROVADA, substituindo o PDF por uma versão corrigida.
// Não cria documento novo, não volta para a fila de aprovação e NÃO dispara
// nenhum webhook/notificação de aprovação. Protegido pelo header "x-po-secret".
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { planoBuscaAtualizacao, podeVincularChavePO } from "@/lib/chave-po";
import type { DocumentoPO } from "@/lib/po";

const atualizacaoPoSchema = z
  .object({
    chave_po: z.string().trim().min(1),
    identificador_anterior: z.string().trim().optional().default(""),
    identificador: z.string().trim().min(1),
    cliente: z.string().trim().min(1).optional(),
    exportador: z.string().trim().min(1).optional(),
    pdf_url: z.string().trim().min(1).optional(),
    pdf_base64: z.string().trim().min(1).optional(),
  })
  .refine((dados) => dados.pdf_url || dados.pdf_base64);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/public/atualizar-po")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secretEsperado = process.env["PO_INGEST_SECRET"];
        const secretRecebido = request.headers.get("x-po-secret");
        if (!secretEsperado || secretRecebido !== secretEsperado) {
          return json({ error: "Não autorizado" }, 401);
        }

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ error: "JSON inválido" }, 400);
        }

        const resultado = atualizacaoPoSchema.safeParse(body);
        if (!resultado.success) {
          return json(
            {
              error: "Campos obrigatórios: chave_po, identificador e pdf_url ou pdf_base64",
            },
            400,
          );
        }
        const {
          chave_po: chavePo,
          identificador_anterior: identificadorAnterior,
          identificador: identificadorAtual,
          cliente,
          exportador,
          pdf_url,
          pdf_base64,
        } = resultado.data;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let existente: DocumentoPO | null = null;
        const buscas = planoBuscaAtualizacao({
          chavePo,
          identificadorAnterior,
          identificador: identificadorAtual,
        });
        for (const busca of buscas) {
          const { data, error } = await supabaseAdmin
            .from("documentos_po")
            .select("*")
            .eq(busca.campo, busca.valor)
            .order("criado_em", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (error) return json({ error: error.message }, 500);
          if (data) {
            existente = data;
            break;
          }
        }

        if (!existente) {
          return json({ error: "Nenhuma PO encontrada com esse identificador" }, 404);
        }

        const jaAprovada = existente.status === "aprovado" || existente.status === "enviado";
        if (!jaAprovada) {
          return json(
            {
              error:
                "Esta PO ainda não foi aprovada. Use /api/public/criar-po-pendente ou aguarde a aprovação.",
              status_atual: existente.status,
            },
            409,
          );
        }

        if (!podeVincularChavePO(existente.chave_po, chavePo)) {
          return json({ error: "Esta PO já está vinculada a outra chave_po" }, 409);
        }

        let urlFinal = pdf_url ?? existente.pdf_url;

        if (pdf_base64) {
          const limpo = pdf_base64.replace(/^data:[^;]*;base64,/, "").replace(/\s/g, "");
          let bytes: Uint8Array;
          try {
            const bin = atob(limpo);
            bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          } catch {
            return json({ error: "pdf_base64 inválido" }, 400);
          }

          const caminho = `${identificadorAtual}.pdf`;
          const { error: uploadError } = await supabaseAdmin.storage
            .from("po-pdfs")
            .upload(caminho, bytes, { contentType: "application/pdf", upsert: true });
          if (uploadError) return json({ error: uploadError.message }, 500);

          const { data: signed, error: signedError } = await supabaseAdmin.storage
            .from("po-pdfs")
            .createSignedUrl(caminho, 60 * 60 * 24 * 365 * 10);
          if (signedError || !signed?.signedUrl) {
            return json({ error: signedError?.message ?? "Falha ao gerar URL do PDF" }, 500);
          }
          urlFinal = signed.signedUrl;
        }

        const agora = new Date().toISOString();
        const { data, error } = await supabaseAdmin
          .from("documentos_po")
          .update({
            chave_po: existente.chave_po ?? chavePo,
            identificador: identificadorAtual,
            pdf_url: urlFinal,
            atualizado_em: agora,
            ...(cliente ? { cliente } : {}),
            ...(exportador ? { exportador } : {}),
          })
          .eq("id", existente.id)
          .select()
          .single();

        if (error) return json({ error: error.message }, 500);

        return json({ ok: true, documento: data });
      },
    },
  },
});
