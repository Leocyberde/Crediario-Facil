import { useState } from "react";
import { MessageCircle, CreditCard, CheckCircle } from "lucide-react";
import VendedorLayout from "@/components/VendedorLayout";
import { useListParcelas, usePagarParcela, getListParcelasQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate, getParcelaStatus } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

type Filtro = "todas" | "atrasadas" | "hoje" | "futuras" | "pagas";

const filtroOpts: { value: Filtro; label: string }[] = [
  { value: "todas", label: "Todas" },
  { value: "atrasadas", label: "Em Atraso" },
  { value: "hoje", label: "Hoje" },
  { value: "futuras", label: "Futuras" },
  { value: "pagas", label: "Pagas" },
];

export default function Cobrancas() {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const { data: parcelas, isLoading } = useListParcelas(
    { status: filtro !== "todas" ? filtro : undefined },
    { query: { queryKey: getListParcelasQueryKey({ status: filtro !== "todas" ? filtro : undefined }) } }
  );
  const pagarParcela = usePagarParcela();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  function pagar(id: number) {
    pagarParcela.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListParcelasQueryKey() });
        toast({ title: "Parcela marcada como paga" });
      },
      onError: () => toast({ title: "Erro ao marcar parcela", variant: "destructive" }),
    });
  }

  function whatsapp(nome: string, celular: string, valor: number, vencimento: string) {
    const data = formatDate(vencimento);
    const msg = `Olá ${nome}, tudo bem? Passando para lembrar que sua parcela de ${formatCurrency(valor)} vence em ${data}. Qualquer dúvida estou à disposição!`;
    window.open(`https://wa.me/55${celular.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank");
  }

  function getRowClass(vencimento: string, pago: boolean): string {
    const status = getParcelaStatus(vencimento, pago);
    if (status === "pago") return "bg-green-50 border-green-100";
    if (status === "atrasado") return "bg-red-50 border-red-100";
    if (status === "hoje") return "bg-yellow-50 border-yellow-100";
    return "bg-white border-gray-100";
  }

  function getBadge(vencimento: string, pago: boolean) {
    const status = getParcelaStatus(vencimento, pago);
    if (status === "pago") return <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Pago</span>;
    if (status === "atrasado") return <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">Em Atraso</span>;
    if (status === "hoje") return <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">Vence Hoje</span>;
    return <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">Futuro</span>;
  }

  return (
    <VendedorLayout title="Cobranças">
      <div className="space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filtroOpts.map(f => (
            <button
              key={f.value}
              data-testid={`filtro-${f.value}`}
              onClick={() => setFiltro(f.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${filtro === f.value ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
        ) : !parcelas?.length ? (
          <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
            <CreditCard size={36} className="mx-auto mb-2 opacity-40" />
            <p>Nenhuma cobrança encontrada</p>
          </div>
        ) : (
          <div className="space-y-2">
            {parcelas.map(p => (
              <div key={p.id} data-testid={`cobranca-${p.id}`} className={`rounded-xl p-4 border shadow-sm ${getRowClass(p.vencimento, p.pago)}`}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold text-gray-900">{p.cliente?.nome ?? "Cliente"}</p>
                    <p className="text-xs text-gray-500">Parcela {p.numeroParcela} • Vence: {formatDate(p.vencimento)}</p>
                  </div>
                  {getBadge(p.vencimento, p.pago)}
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(p.valor)}</p>
                  <div className="flex gap-2">
                    {!p.pago && p.cliente && (
                      <button
                        data-testid={`button-whatsapp-${p.id}`}
                        onClick={() => whatsapp(p.cliente!.nome, p.cliente!.celular, p.valor, p.vencimento)}
                        className="flex items-center gap-1 text-xs bg-green-500 text-white px-3 py-1.5 rounded-lg hover:bg-green-600 transition-colors"
                      >
                        <MessageCircle size={13} /> WhatsApp
                      </button>
                    )}
                    {!p.pago && (
                      <button
                        data-testid={`button-pagar-${p.id}`}
                        onClick={() => pagar(p.id)}
                        disabled={pagarParcela.isPending}
                        className="flex items-center gap-1 text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        <CheckCircle size={13} /> Pagar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </VendedorLayout>
  );
}
