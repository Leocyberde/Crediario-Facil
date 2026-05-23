import { useLocation } from "wouter";
import { Users, TrendingUp, DollarSign, AlertCircle, Plus, UserPlus, Clock } from "lucide-react";
import VendedorLayout from "@/components/VendedorLayout";
import { useGetDashboard } from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";

function StatCard({ icon: Icon, label, value, color, onClick }: { icon: typeof Users; label: string; value: string; color: string; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-left w-full transition-all active:scale-95 ${onClick ? "hover:shadow-md hover:border-gray-200 cursor-pointer" : ""}`}
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500 mt-1">{label}</p>
      {onClick && <p className="text-xs text-blue-500 mt-2 font-medium">Ver detalhes →</p>}
    </button>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboard();
  const [, setLocation] = useLocation();

  return (
    <VendedorLayout title="Painel do Vendedor">
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-800 mb-3">Resumo</h2>
          {isLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <StatCard icon={Users} label="Total de Clientes" value={String(stats?.totalClientes ?? 0)} color="bg-blue-500" onClick={() => setLocation("/vendedor/clientes")} />
              <StatCard icon={TrendingUp} label="Vendas do Mês" value={formatCurrency(stats?.vendasMes ?? 0)} color="bg-green-500" onClick={() => setLocation("/vendedor/pedidos")} />
              <StatCard icon={DollarSign} label="Total a Receber" value={formatCurrency(stats?.totalAReceber ?? 0)} color="bg-indigo-500" onClick={() => setLocation("/vendedor/cobrancas")} />
              <StatCard icon={AlertCircle} label="Em Atraso" value={String(stats?.cobrancasAtrasadas ?? 0)} color="bg-red-500" onClick={() => setLocation("/vendedor/cobrancas")} />
            </div>
          )}
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-800 mb-3">Atalhos Rápidos</h2>
          <div className="grid grid-cols-3 gap-3">
            <button data-testid="button-novo-pedido" onClick={() => setLocation("/vendedor/pedidos/novo")} className="bg-blue-600 text-white rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-blue-700 active:scale-95 transition-all">
              <Plus size={22} />
              <span className="text-xs font-medium text-center">Novo Pedido</span>
            </button>
            <button data-testid="button-novo-cliente" onClick={() => setLocation("/vendedor/clientes")} className="bg-white border border-gray-200 text-gray-700 rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-gray-50 active:scale-95 transition-all">
              <UserPlus size={22} />
              <span className="text-xs font-medium text-center">Novo Cliente</span>
            </button>
            <button data-testid="button-ver-atrasos" onClick={() => setLocation("/vendedor/cobrancas")} className="bg-red-50 border border-red-100 text-red-600 rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-red-100 active:scale-95 transition-all">
              <Clock size={22} />
              <span className="text-xs font-medium text-center">Ver Atrasos</span>
            </button>
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-800 mb-3">Próximas Cobranças (7 dias)</h2>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
            </div>
          ) : !stats?.proximasParcelas?.length ? (
            <div className="bg-white rounded-xl p-6 text-center text-gray-400 border border-gray-100">
              <Clock size={32} className="mx-auto mb-2 opacity-40" />
              <p>Nenhuma cobrança nos próximos 7 dias</p>
            </div>
          ) : (
            <div className="space-y-2">
              {stats.proximasParcelas.map((parcela) => (
                <div key={parcela.id} data-testid={`parcela-proxima-${parcela.id}`} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{parcela.cliente?.nome ?? "—"}</p>
                    <p className="text-sm text-gray-500">Parcela {parcela.numeroParcela} • vence {formatDate(parcela.vencimento)}</p>
                  </div>
                  <p className="font-bold text-blue-600">{formatCurrency(parcela.valor)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </VendedorLayout>
  );
}
