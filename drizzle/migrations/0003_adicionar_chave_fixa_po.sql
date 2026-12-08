ALTER TABLE public.documentos_po ADD COLUMN chave_po text;

CREATE UNIQUE INDEX documentos_po_chave_po_uidx ON public.documentos_po (chave_po);