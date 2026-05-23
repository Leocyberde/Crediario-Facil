import { CheckCircle, Circle, ShoppingCart } from "lucide-react";
import VendedorLayout from "@/components/VendedorLayout";
import { useGetPedido, usePagarParcela, useAprovarPedido, getGetPedidoQueryKey, getListPedidosQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

const statusConfig: Record<string, { label: string; className: string }> = {
  pendente: { label: "Pendente", className: "bg-gray-100 text-gray-600" },
  pago_parcialmente: { label: "Pago Parcialmente", className: "bg-blue-100 text-blue-700" },
  pago: { label: "Pago", className: "bg-green-100 text-green-700" },
  aguardando_aprovacao: { label: "Aguardando Aprovação", className: "bg-yellow-100 text-yellow-700" },
};

interface Props { id: number }

export default function PedidoDetalhe({ id }: Props) {
  const { data: pedido, isLoading } = useGetPedido(id, { query: { enabled: !!id, queryKey: getGetPedidoQueryKey(id) } });
  const pagarParcela = usePagarParcela();
  const aprovarPedido = useAprovarPedido();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  function pagar(parcelaId: number) {
    pagarParcela.mutate({ id: parcelaId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPedidoQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListPedidosQueryKey() });
        toast({ title: "Parcela marcada como paga" });
      },
      onError: () => toast({ title: "Erro ao marcar parcela como paga", variant: "destructive" }),
    });
  }

  function aprovar() {
    aprovarPedido.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPedidoQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListPedidosQueryKey() });
        toast({ title: "Pedido aprovado" });
      },
    });
  }

  if (isLoading) return (
    <VendedorLayout title="Detalhe do Pedido" showBack>
      <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
    </VendedorLayout>
  );

  if (!pedido) return (
    <VendedorLayout title="Pedido não encontrado" showBack>
      <div className="text-center text-gray-400 py-12"><ShoppingCart size={40} className="mx-auto mb-2 opacity-40" /><p>Pedido não encontrado</p></div>
    </VendedorLayout>
  );

  const sc = statusConfig[pedido.status] ?? statusConfig.pendente;
  const subtotal = (pedido.itens ?? []).reduce((s, i) => s + i.precoUnit * i.quantidade, 0);
  const temAcrescimo = !!pedido.valorAcrescimo && pedido.valorAcrescimo > 0;

  function acrescimoLabel(tipo: string | null | undefined, pct: number | null | undefined): string {
    if (!tipo || !pct) return "Acréscimo";
    if (tipo === "sobre_total") return `Acréscimo (${pct}% sobre o total)`;
    return `Acréscimo (${pct}% por parcela)`;
  }

  return (
    <VendedorLayout title={`Pedido #${pedido.id}`} showBack>
      <div className="space-y-4">
        {/* Cabeçalho */}
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className={`text-sm px-3 py-1 rounded-full font-medium ${sc.className}`}>{sc.label}</span>
            {pedido.status === "aguardando_aprovacao" && (
              <Button data-testid="button-aprovar" onClick={aprovar} size="sm" className="bg-green-600 hover:bg-green-700" disabled={aprovarPedido.isPending}>
                Aprovar
              </Button>
            )}
          </div>
          <p className="text-xl font-bold text-gray-900">{pedido.cliente?.nome ?? `Cliente #${pedido.clienteId}`}</p>
          <p className="text-sm text-gray-500 mt-1">{formatDate(pedido.criadoEm)} • {pedido.tipoPagamento === "avista" ? "À Vista" : "Crediário"}</p>
          {pedido.observacao && <p className="text-sm text-gray-600 mt-2 bg-gray-50 rounded-lg p-2">{pedido.observacao}</p>}
        </div>

        {/* Itens do pedido */}
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <h3 className="font-semibold text-gray-800 mb-3">Itens do Pedido</h3>
          <div className="space-y-2">
            {pedido.itens?.map(item => (
              <div key={item.id} data-testid={`item-pedido-${item.id}`} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                <div>
                  <p className="font-medium text-gray-900">{item.produto?.nome ?? `Produto #${item.produtoId}`}</p>
                  <p className="text-sm text-gray-500">{item.quantidade}x {formatCurrency(item.precoUnit)}</p>
                </div>
                <p className="font-bold text-gray-900">{formatCurrency(item.quantidade * item.precoUnit)}</p>
              </div>
            ))}
          </div>

          {/* Resumo financeiro */}
          <div className="pt-3 border-t border-gray-100 mt-2 space-y-1">
            {temAcrescimo ? (
              <>
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm text-orange-600 font-medium">
                  <span>{acrescimoLabel(pedido.tipoAcrescimo, pedido.acrescimoPorcentagem)}</span>
                  <span>+ {formatCurrency(pedido.valorAcrescimo ?? 0)}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-gray-100">
                  <p className="font-bold text-gray-700">Total final</p>
                  <p className="text-xl font-bold text-blue-600">{formatCurrency(pedido.valorTotal)}</p>
                </div>
              </>
            ) : (
              <div className="flex justify-between items-center">
                <p className="font-bold text-gray-700">Total</p>
                <p className="text-xl font-bold text-blue-600">{formatCurrency(pedido.valorTotal)}</p>
              </div>
            )}
          </div>
        </div>

        {/* Parcelas */}
        {(pedido.parcelas?.length ?? 0) > 0 && (
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-3">Parcelas</h3>
            <div className="space-y-2">
              {pedido.parcelas?.map(p => (
                <div key={p.id} data-testid={`parcela-${p.id}`} className={`flex items-center justify-between py-3 border-b border-gray-50 last:border-0 ${p.pago ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-3">
                    {p.pago
                      ? <CheckCircle size={20} className="text-green-500 flex-shrink-0" />
                      : <Circle size={20} className="text-gray-300 flex-shrink-0" />}
                    <div>
                      <p className="font-medium text-gray-900">Parcela {p.numeroParcela}</p>
                      <p className="text-xs text-gray-500">
                        Vence: {formatDate(p.vencimento)}
                        {p.pago && p.pagoEm && ` • Pago em: ${formatDate(p.pagoEm)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-gray-900">{formatCurrency(p.valor)}</p>
                    {!p.pago && (
                      <button
                        data-testid={`button-pagar-parcela-${p.id}`}
                        onClick={() => pagar(p.id)}
                        disabled={pagarParcela.isPending}
                        className="text-xs bg-blue-600 text-white px-2 py-1 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        Pagar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </VendedorLayout>
  );
}
