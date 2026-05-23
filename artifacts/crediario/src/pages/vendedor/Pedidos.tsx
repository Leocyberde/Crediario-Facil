import { useState } from "react";
import { Plus, ShoppingCart, ChevronRight } from "lucide-react";
import { useLocation } from "wouter";
import VendedorLayout from "@/components/VendedorLayout";
import { useListPedidos } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate } from "@/lib/format";

const statusConfig: Record<string, { label: string; className: string }> = {
  pendente: { label: "Pendente", className: "bg-gray-100 text-gray-600" },
  pago_parcialmente: { label: "Pago Parcialmente", className: "bg-blue-100 text-blue-700" },
  pago: { label: "Pago", className: "bg-green-100 text-green-700" },
  aguardando_aprovacao: { label: "Aguardando Aprovação", className: "bg-yellow-100 text-yellow-700" },
};

export default function Pedidos() {
  const [statusFiltro, setStatusFiltro] = useState("");
  const { data: pedidos, isLoading } = useListPedidos({ status: statusFiltro || undefined });
  const [, setLocation] = useLocation();

  const filtros = ["", "pendente", "pago_parcialmente", "pago", "aguardando_aprovacao"];
  const filtroLabels: Record<string, string> = {
    "": "Todos",
    pendente: "Pendente",
    pago_parcialmente: "Parcial",
    pago: "Pago",
    aguardando_aprovacao: "Aguardando",
  };

  return (
    <VendedorLayout title="Pedidos">
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div />
          <button data-testid="button-novo-pedido" onClick={() => setLocation("/vendedor/pedidos/novo")} className="bg-blue-600 text-white px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-blue-700 active:scale-95 transition-all text-sm font-medium">
            <Plus size={16} /> Novo Pedido
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {filtros.map(f => (
            <button
              key={f}
              data-testid={`filtro-${f || "todos"}`}
              onClick={() => setStatusFiltro(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${statusFiltro === f ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {filtroLabels[f]}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
        ) : !pedidos?.length ? (
          <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
            <ShoppingCart size={36} className="mx-auto mb-2 opacity-40" />
            <p>Nenhum pedido encontrado</p>
          </div>
        ) : (
          <div className="space-y-2">
            {pedidos.map(p => {
              const sc = statusConfig[p.status] ?? statusConfig.pendente;
              return (
                <div
                  key={p.id}
                  data-testid={`card-pedido-${p.id}`}
                  onClick={() => setLocation(`/vendedor/pedidos/${p.id}`)}
                  className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm flex items-center justify-between cursor-pointer hover:bg-gray-50 active:scale-95 transition-all"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${sc.className}`}>{sc.label}</span>
                      <span className="text-xs text-gray-400">#{p.id}</span>
                    </div>
                    <p className="font-semibold text-gray-900 truncate">{p.cliente?.nome ?? `Cliente #${p.clienteId}`}</p>
                    <p className="text-sm text-gray-500">{formatDate(p.criadoEm)} • {p.tipoPagamento === "avista" ? "À Vista" : "Crediário"}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-2">
                    <p className="font-bold text-gray-900">{formatCurrency(p.valorTotal)}</p>
                    <ChevronRight size={16} className="text-gray-400" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </VendedorLayout>
  );
}
