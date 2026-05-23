import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  User, ArrowLeft, ShoppingCart, CreditCard, Plus, CheckCircle, Circle,
  AlertCircle, Clock, Store, LayoutDashboard, TrendingUp, Bell, ChevronDown, ChevronUp, Wallet,
} from "lucide-react";
import { useAcessoCliente, useGetClientePedidos, useListProdutos, useCreatePedido, getGetClientePedidosQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDate, getParcelaStatus } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

type Cliente = { id: number; nome: string; celular: string; endereco: string; codigoAcesso: string; observacoes?: string | null; criadoEm: string };
type Parcela = { id: number; numeroParcela: number; valor: number; vencimento: string; pago: boolean; pedidoId: number };
type Pedido = { id: number; tipoPagamento: string; status: string; criadoEm: string; valorTotal: number; valorTotalManual?: number | null; observacao?: string | null; parcelas: Parcela[] };

type Tab = "inicio" | "pedidos" | "parcelas";

function parcelaStatusInfo(vencimento: string, pago: boolean) {
  const s = getParcelaStatus(vencimento, pago);
  if (s === "pago") return { label: "Pago", icon: <CheckCircle size={14} className="text-green-500" />, cls: "bg-green-50 text-green-700 border-green-100" };
  if (s === "atrasado") return { label: "Atrasado", icon: <AlertCircle size={14} className="text-red-500" />, cls: "bg-red-50 text-red-700 border-red-100" };
  if (s === "hoje") return { label: "Vence Hoje", icon: <Clock size={14} className="text-yellow-500" />, cls: "bg-yellow-50 text-yellow-700 border-yellow-100" };
  return { label: "Pendente", icon: <Circle size={14} className="text-gray-400" />, cls: "bg-gray-50 text-gray-600 border-gray-100" };
}

const statusConfig: Record<string, { label: string; cls: string }> = {
  pendente: { label: "Pendente", cls: "bg-gray-100 text-gray-600" },
  pago_parcialmente: { label: "Parcialmente Pago", cls: "bg-blue-100 text-blue-700" },
  pago: { label: "Pago", cls: "bg-green-100 text-green-700" },
  aguardando_aprovacao: { label: "Aguardando Aprovação", cls: "bg-yellow-100 text-yellow-700" },
};

function StatCard({ icon, label, value, sub, color, onClick }: { icon: React.ReactNode; label: string; value: string; sub?: string; color: string; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-left w-full transition-all active:scale-95 ${onClick ? "hover:shadow-md cursor-pointer" : "cursor-default"}`}
    >
      <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-2 ${color}`}>{icon}</div>
      <p className="text-xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-blue-500 mt-1 font-medium">{sub}</p>}
    </button>
  );
}

function PedidoCard({ pedido }: { pedido: Pedido }) {
  const [expanded, setExpanded] = useState(false);
  const sc = statusConfig[pedido.status] ?? statusConfig.pendente;
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <button onClick={() => setExpanded(v => !v)} className="w-full p-4 text-left">
        <div className="flex items-center justify-between mb-1">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${sc.cls}`}>{sc.label}</span>
          <div className="flex items-center gap-2">
            <p className="font-bold text-gray-900">{formatCurrency(pedido.valorTotal)}</p>
            {expanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
          </div>
        </div>
        <p className="text-sm text-gray-500">
          {formatDate(pedido.criadoEm)} • {pedido.tipoPagamento === "avista" ? "À Vista" : "Crediário"}
        </p>
        {pedido.parcelas?.length > 0 && !expanded && (
          <p className="text-xs text-gray-400 mt-1">{pedido.parcelas.length} parcela{pedido.parcelas.length > 1 ? "s" : ""}</p>
        )}
      </button>

      {expanded && (
        <div className="border-t border-gray-100 px-4 pb-4 pt-3 space-y-2">
          {pedido.observacao && (
            <p className="text-sm text-gray-500 italic">"{pedido.observacao}"</p>
          )}
          {pedido.parcelas?.length > 0 ? (
            <>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Parcelas</p>
              {pedido.parcelas.map(p => {
                const info = parcelaStatusInfo(p.vencimento, p.pago);
                return (
                  <div key={p.id} className={`flex items-center justify-between rounded-lg p-2.5 border ${info.cls}`}>
                    <div className="flex items-center gap-2">
                      {info.icon}
                      <div>
                        <p className="text-sm font-medium">Parcela {p.numeroParcela}</p>
                        <p className="text-xs opacity-70">Vence {formatDate(p.vencimento)}</p>
                      </div>
                    </div>
                    <p className="font-bold text-sm">{formatCurrency(p.valor)}</p>
                  </div>
                );
              })}
            </>
          ) : (
            <p className="text-sm text-gray-400 text-center py-2">Sem parcelas registradas</p>
          )}
        </div>
      )}
    </div>
  );
}

interface ItemForm { produtoId: number; quantidade: number; precoUnit: number; nomeProduto: string }

function AreaLogada({ cliente }: { cliente: Cliente }) {
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("inicio");
  const { data: pedidosRaw, isLoading } = useGetClientePedidos(cliente.id, { query: { queryKey: getGetClientePedidosQueryKey(cliente.id) } });
  const { data: produtos } = useListProdutos();
  const createPedido = useCreatePedido();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [openNovoPedido, setOpenNovoPedido] = useState(false);
  const [itens, setItens] = useState<ItemForm[]>([]);

  const pedidos = (pedidosRaw ?? []) as unknown as Pedido[];
  const totalItens = itens.reduce((s, i) => s + i.quantidade * i.precoUnit, 0);

  const hoje = new Date();
  const em7Dias = new Date(hoje); em7Dias.setDate(hoje.getDate() + 7);
  const mesAtual = hoje.getMonth(); const anoAtual = hoje.getFullYear();

  const stats = useMemo(() => {
    const todasParcelas = pedidos.flatMap(p => (p.parcelas ?? []).map(parc => ({ ...parc, pedidoId: p.id })));
    const totalEmAberto = todasParcelas.filter(p => !p.pago).reduce((s, p) => s + p.valor, 0);
    const emAtraso = todasParcelas.filter(p => !p.pago && getParcelaStatus(p.vencimento, p.pago) === "atrasado");
    const vencendo7d = todasParcelas.filter(p => {
      if (p.pago) return false;
      const s = getParcelaStatus(p.vencimento, p.pago);
      return s === "futuro" || s === "hoje";
    }).filter(p => {
      const v = new Date(p.vencimento + "T00:00:00");
      return v <= em7Dias;
    });
    const pedidosMes = pedidos.filter(p => {
      const d = new Date(p.criadoEm);
      return d.getMonth() === mesAtual && d.getFullYear() === anoAtual;
    });
    const comprasMes = pedidosMes.reduce((s, p) => s + p.valorTotal, 0);
    return { totalEmAberto, emAtraso, vencendo7d, pedidosMes, comprasMes, todasParcelas };
  }, [pedidos]);

  function addProduto(prodId: string) {
    if (!prodId) return;
    const prod = produtos?.find(p => p.id === parseInt(prodId));
    if (!prod) return;
    const existente = itens.find(i => i.produtoId === prod.id);
    if (existente) {
      setItens(itens.map(i => i.produtoId === prod.id ? { ...i, quantidade: i.quantidade + 1 } : i));
    } else {
      setItens([...itens, { produtoId: prod.id, quantidade: 1, precoUnit: prod.preco, nomeProduto: prod.nome }]);
    }
  }

  function enviarPedido() {
    if (!itens.length) { toast({ title: "Adicione pelo menos um produto", variant: "destructive" }); return; }
    createPedido.mutate({
      data: {
        clienteId: cliente.id,
        tipoPagamento: "avista",
        status: "aguardando_aprovacao",
        itens: itens.map(i => ({ produtoId: i.produtoId, quantidade: i.quantidade, precoUnit: i.precoUnit })),
        parcelas: [{ numeroParcela: 1, valor: totalItens, vencimento: new Date().toISOString().split("T")[0] }],
      },
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetClientePedidosQueryKey(cliente.id) });
        toast({ title: "Pedido enviado para aprovação" });
        setItens([]);
        setOpenNovoPedido(false);
      },
      onError: () => toast({ title: "Erro ao enviar pedido", variant: "destructive" }),
    });
  }

  const todasParcelasOrdenadas = useMemo(() =>
    stats.todasParcelas.sort((a, b) => new Date(a.vencimento).getTime() - new Date(b.vencimento).getTime()),
    [stats.todasParcelas]
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-blue-600 text-white px-4 py-3 flex items-center gap-3 sticky top-0 z-10 shadow-md">
        <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
          <User size={18} />
        </div>
        <div className="flex-1">
          <p className="font-bold text-base leading-tight">{cliente.nome}</p>
          <p className="text-xs text-white/70">{cliente.celular}</p>
        </div>
        <button onClick={() => setLocation("/vendedor")} className="flex items-center gap-1.5 text-white/80 hover:text-white transition-colors text-xs font-medium bg-white/10 hover:bg-white/20 rounded-lg px-2.5 py-1.5">
          <Store size={14} />
          <span>Vendedor</span>
        </button>
      </header>

      {/* Content */}
      <main className="flex-1 p-4 pb-24 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        ) : (
          <>
            {/* ── INÍCIO ── */}
            {tab === "inicio" && (
              <div className="space-y-5">
                {/* Cards de resumo */}
                <div>
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Resumo</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <StatCard
                      icon={<Wallet size={18} className="text-white" />}
                      label="Total em Aberto"
                      value={formatCurrency(stats.totalEmAberto)}
                      color="bg-indigo-500"
                      onClick={() => setTab("parcelas")}
                      sub={stats.totalEmAberto > 0 ? "Ver parcelas →" : undefined}
                    />
                    <StatCard
                      icon={<TrendingUp size={18} className="text-white" />}
                      label="Compras do Mês"
                      value={formatCurrency(stats.comprasMes)}
                      color="bg-green-500"
                      onClick={() => setTab("pedidos")}
                      sub={`${stats.pedidosMes.length} pedido${stats.pedidosMes.length !== 1 ? "s" : ""}`}
                    />
                    <StatCard
                      icon={<Bell size={18} className="text-white" />}
                      label="Vencem em 7 dias"
                      value={String(stats.vencendo7d.length)}
                      color={stats.vencendo7d.length > 0 ? "bg-yellow-400" : "bg-gray-300"}
                      onClick={stats.vencendo7d.length > 0 ? () => setTab("parcelas") : undefined}
                      sub={stats.vencendo7d.length > 0 ? "Ver parcelas →" : undefined}
                    />
                    <StatCard
                      icon={<AlertCircle size={18} className="text-white" />}
                      label="Em Atraso"
                      value={String(stats.emAtraso.length)}
                      color={stats.emAtraso.length > 0 ? "bg-red-500" : "bg-gray-300"}
                      onClick={stats.emAtraso.length > 0 ? () => setTab("parcelas") : undefined}
                      sub={stats.emAtraso.length > 0 ? "Ver parcelas →" : undefined}
                    />
                  </div>
                </div>

                {/* Alertas de parcelas vencendo */}
                {(stats.vencendo7d.length > 0 || stats.emAtraso.length > 0) && (
                  <div>
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                      {stats.emAtraso.length > 0 ? "⚠️ Atenção" : "🔔 Próximos Vencimentos"}
                    </h2>
                    <div className="space-y-2">
                      {[...stats.emAtraso, ...stats.vencendo7d.filter(p => getParcelaStatus(p.vencimento, p.pago) !== "atrasado")]
                        .slice(0, 5)
                        .map(p => {
                          const info = parcelaStatusInfo(p.vencimento, p.pago);
                          return (
                            <div key={p.id} className={`flex items-center justify-between rounded-xl p-3 border ${info.cls}`}>
                              <div className="flex items-center gap-2">
                                {info.icon}
                                <div>
                                  <p className="text-sm font-semibold">Parcela {p.numeroParcela}</p>
                                  <p className="text-xs opacity-70">Vence {formatDate(p.vencimento)}</p>
                                </div>
                              </div>
                              <p className="font-bold text-sm">{formatCurrency(p.valor)}</p>
                            </div>
                          );
                        })}
                      {(stats.vencendo7d.length + stats.emAtraso.length) > 5 && (
                        <button onClick={() => setTab("parcelas")} className="w-full text-center text-sm text-blue-600 font-medium py-2">
                          Ver todas as parcelas →
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Pedidos recentes */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Pedidos Recentes</h2>
                    {pedidos.length > 3 && (
                      <button onClick={() => setTab("pedidos")} className="text-sm text-blue-600 font-medium">Ver todos →</button>
                    )}
                  </div>
                  {pedidos.length === 0 ? (
                    <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
                      <ShoppingCart size={32} className="mx-auto mb-2 opacity-40" />
                      <p className="text-sm">Nenhum pedido ainda</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {[...pedidos].reverse().slice(0, 3).map(pedido => (
                        <PedidoCard key={pedido.id} pedido={pedido} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── PEDIDOS ── */}
            {tab === "pedidos" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-gray-800 text-lg">Meus Pedidos</h2>
                  <button
                    onClick={() => { setItens([]); setOpenNovoPedido(true); }}
                    className="bg-blue-600 text-white px-3 py-2 rounded-xl flex items-center gap-1.5 text-sm font-medium hover:bg-blue-700 active:scale-95 transition-all"
                  >
                    <Plus size={15} /> Novo
                  </button>
                </div>

                {pedidos.length === 0 ? (
                  <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
                    <ShoppingCart size={36} className="mx-auto mb-2 opacity-40" />
                    <p>Nenhum pedido encontrado</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[...pedidos].reverse().map(pedido => (
                      <PedidoCard key={pedido.id} pedido={pedido} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── PARCELAS ── */}
            {tab === "parcelas" && (
              <div className="space-y-4">
                <h2 className="font-bold text-gray-800 text-lg">Minhas Parcelas</h2>

                {/* Resumo rápido */}
                {stats.totalEmAberto > 0 && (
                  <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-indigo-700">Total ainda a pagar</p>
                      <p className="text-xs text-indigo-500 mt-0.5">{todasParcelasOrdenadas.filter(p => !p.pago).length} parcela(s) em aberto</p>
                    </div>
                    <p className="text-2xl font-bold text-indigo-700">{formatCurrency(stats.totalEmAberto)}</p>
                  </div>
                )}

                {todasParcelasOrdenadas.length === 0 ? (
                  <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
                    <CreditCard size={36} className="mx-auto mb-2 opacity-40" />
                    <p>Nenhuma parcela registrada</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {todasParcelasOrdenadas.map(p => {
                      const info = parcelaStatusInfo(p.vencimento, p.pago);
                      return (
                        <div key={p.id} className={`flex items-center justify-between rounded-xl p-3.5 border bg-white shadow-sm`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center border ${info.cls}`}>
                              {info.icon}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-gray-900">Parcela {p.numeroParcela}</p>
                              <p className="text-xs text-gray-400">Vence {formatDate(p.vencimento)}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-gray-900">{formatCurrency(p.valor)}</p>
                            <span className={`text-xs px-1.5 py-0.5 rounded-full border font-medium ${info.cls}`}>{info.label}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex z-10">
        {([
          { id: "inicio" as Tab, label: "Início", icon: LayoutDashboard },
          { id: "pedidos" as Tab, label: "Pedidos", icon: ShoppingCart },
          { id: "parcelas" as Tab, label: "Parcelas", icon: CreditCard },
        ]).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex flex-col items-center py-2 text-xs font-medium transition-colors ${tab === id ? "text-blue-600" : "text-gray-500 hover:text-gray-700"}`}
          >
            <Icon size={22} className={tab === id ? "text-blue-600" : "text-gray-400"} />
            <span className="mt-1">{label}</span>
            {id === "parcelas" && (stats.emAtraso.length > 0 || stats.vencendo7d.length > 0) && (
              <span className="absolute mt-0 ml-4 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </button>
        ))}
      </nav>

      {/* Dialog novo pedido */}
      <Dialog open={openNovoPedido} onOpenChange={setOpenNovoPedido}>
        <DialogContent>
          <DialogHeader><DialogTitle>Novo Pedido</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Adicionar Produto</Label>
              <Select onValueChange={addProduto} value="">
                <SelectTrigger data-testid="select-produto-cliente">
                  <SelectValue placeholder="Selecionar produto" />
                </SelectTrigger>
                <SelectContent>
                  {produtos?.filter(p => p.ativo).map(p => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.nome} — {formatCurrency(p.preco)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {itens.map(item => (
              <div key={item.produtoId} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                <p className="flex-1 text-sm font-medium text-gray-800">{item.nomeProduto}</p>
                <button onClick={() => setItens(itens.map(i => i.produtoId === item.produtoId ? { ...i, quantidade: Math.max(1, i.quantidade - 1) } : i))} className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center font-bold">-</button>
                <span className="w-5 text-center font-bold text-sm">{item.quantidade}</span>
                <button onClick={() => setItens(itens.map(i => i.produtoId === item.produtoId ? { ...i, quantidade: i.quantidade + 1 } : i))} className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">+</button>
              </div>
            ))}
            {totalItens > 0 && (
              <div className="flex justify-between border-t pt-2">
                <p className="font-semibold text-gray-700">Total</p>
                <p className="font-bold text-blue-600">{formatCurrency(totalItens)}</p>
              </div>
            )}
            <p className="text-xs text-gray-500 bg-yellow-50 p-2 rounded-lg">O pedido será enviado para aprovação do vendedor.</p>
            <Button data-testid="button-enviar-pedido" onClick={enviarPedido} className="w-full bg-blue-600 hover:bg-blue-700" disabled={createPedido.isPending}>
              {createPedido.isPending ? "Enviando..." : "Enviar Pedido"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ClienteArea() {
  const [, setLocation] = useLocation();
  const [codigo, setCodigo] = useState("");
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const acessoCliente = useAcessoCliente();

  function entrar() {
    if (!codigo.trim()) { setErro("Digite o código de acesso"); return; }
    setLoading(true);
    setErro("");
    acessoCliente.mutate({ data: { codigoAcesso: codigo.trim() } }, {
      onSuccess: (data) => { setCliente(data as unknown as Cliente); setLoading(false); },
      onError: () => { setErro("Código de acesso inválido. Tente novamente."); setLoading(false); },
    });
  }

  if (cliente) return <AreaLogada cliente={cliente} />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex flex-col">
      <div className="p-4 flex items-center justify-between">
        <button onClick={() => setLocation("/")} className="text-white/80 flex items-center gap-1 hover:text-white transition-colors">
          <ArrowLeft size={18} /> Voltar
        </button>
        <button onClick={() => setLocation("/vendedor")} className="flex items-center gap-1.5 text-white/80 hover:text-white transition-colors text-sm font-medium bg-white/10 hover:bg-white/20 rounded-lg px-3 py-1.5">
          <Store size={16} />
          <span>Painel do Vendedor</span>
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <User size={32} className="text-blue-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Área do Cliente</h2>
            <p className="text-gray-500 text-sm mt-1">Digite seu código de acesso para entrar</p>
          </div>
          <div className="space-y-4">
            <div>
              <Label>Código de Acesso</Label>
              <Input
                data-testid="input-codigo-acesso"
                value={codigo}
                onChange={e => { setCodigo(e.target.value); setErro(""); }}
                onKeyDown={e => e.key === "Enter" && entrar()}
                placeholder="Ex: 0001"
                className="text-center text-2xl font-mono tracking-widest h-14 mt-1"
                maxLength={10}
                autoFocus
              />
            </div>
            {erro && (
              <p data-testid="erro-acesso" className="text-red-600 text-sm text-center bg-red-50 p-2 rounded-lg">{erro}</p>
            )}
            <Button
              data-testid="button-entrar-cliente"
              onClick={entrar}
              className="w-full bg-blue-600 hover:bg-blue-700 py-6 text-base font-bold"
              disabled={loading}
            >
              {loading ? "Verificando..." : "Entrar"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
