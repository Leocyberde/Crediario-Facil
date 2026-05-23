import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Plus, Trash2, ShoppingCart, Percent, Info, Zap, List } from "lucide-react";
import VendedorLayout from "@/components/VendedorLayout";
import { useListClientes, useListProdutos, useCreatePedido, getListPedidosQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";

interface ItemForm { produtoId: number; quantidade: number; precoUnit: number; nomeProduto: string }
interface ParcelaForm { numeroParcela: number; valor: number; vencimento: string }
type TipoAcrescimo = "sobre_total" | "por_parcela";
type ModoEntrada = "rapido" | "detalhado";

function calcularAcrescimo(subtotal: number, porcentagem: number, tipo: TipoAcrescimo, numParcelas: number): number {
  if (!porcentagem || porcentagem <= 0) return 0;
  if (tipo === "sobre_total") return parseFloat(((subtotal * porcentagem) / 100).toFixed(2));
  return parseFloat(((subtotal * porcentagem * numParcelas) / 100).toFixed(2));
}

export default function NovoPedido() {
  const [, setLocation] = useLocation();
  const { data: clientes } = useListClientes();
  const { data: produtos } = useListProdutos();
  const createPedido = useCreatePedido();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [clienteId, setClienteId] = useState("");
  const [tipoPagamento, setTipoPagamento] = useState("avista");
  const [observacao, setObservacao] = useState("");
  const [modoEntrada, setModoEntrada] = useState<ModoEntrada>("rapido");

  // Modo rápido
  const [valorRapido, setValorRapido] = useState("");

  // Modo detalhado
  const [itens, setItens] = useState<ItemForm[]>([]);

  // Parcelas
  const [parcelas, setParcelas] = useState<ParcelaForm[]>([{ numeroParcela: 1, valor: 0, vencimento: "" }]);
  const [numParcelas, setNumParcelas] = useState(1);

  // À vista
  const [dataVencimentoAvista, setDataVencimentoAvista] = useState(new Date().toISOString().split("T")[0]);

  // Acréscimo (compartilhado entre à vista e crediário)
  const [tipoAcrescimo, setTipoAcrescimo] = useState<TipoAcrescimo>("sobre_total");
  const [porcentagemAcrescimo, setPorcentagemAcrescimo] = useState("");
  const [infoAberto, setInfoAberto] = useState<"sobre_total" | "por_parcela" | null>(null);

  const subtotal = modoEntrada === "rapido"
    ? (parseFloat(valorRapido) || 0)
    : itens.reduce((s, i) => s + i.quantidade * i.precoUnit, 0);

  const pct = parseFloat(porcentagemAcrescimo) || 0;
  const nParcelasEfetivo = tipoPagamento === "avista" ? 1 : numParcelas;
  const valorAcrescimo = calcularAcrescimo(subtotal, pct, tipoPagamento === "avista" ? "sobre_total" : tipoAcrescimo, nParcelasEfetivo);
  const totalComAcrescimo = subtotal + valorAcrescimo;

  // Recalcula parcelas sempre que total ou número muda
  useEffect(() => {
    if (tipoPagamento !== "crediario") return;
    if (numParcelas < 1 || totalComAcrescimo <= 0) return;
    const valorParcela = parseFloat((totalComAcrescimo / numParcelas).toFixed(2));
    const hoje = new Date();
    setParcelas(Array.from({ length: numParcelas }, (_, idx) => {
      const venc = new Date(hoje);
      venc.setMonth(venc.getMonth() + idx + 1);
      return { numeroParcela: idx + 1, valor: valorParcela, vencimento: venc.toISOString().split("T")[0] };
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalComAcrescimo, numParcelas, tipoPagamento]);

  function addItem(prodId: string) {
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
  function removeItem(prodId: number) { setItens(itens.filter(i => i.produtoId !== prodId)); }
  function updateQtd(prodId: number, qtd: number) {
    if (qtd < 1) { removeItem(prodId); return; }
    setItens(itens.map(i => i.produtoId === prodId ? { ...i, quantidade: qtd } : i));
  }
  function updateParcela(idx: number, field: keyof ParcelaForm, value: string | number) {
    setParcelas(parcelas.map((p, i) => i === idx ? { ...p, [field]: value } : p));
  }

  function salvar() {
    if (!clienteId) { toast({ title: "Selecione um cliente", variant: "destructive" }); return; }
    if (modoEntrada === "rapido" && (!valorRapido || parseFloat(valorRapido) <= 0)) {
      toast({ title: "Digite o valor total da venda", variant: "destructive" }); return;
    }
    if (modoEntrada === "detalhado" && !itens.length) {
      toast({ title: "Adicione pelo menos um item", variant: "destructive" }); return;
    }
    if (tipoPagamento === "avista" && !dataVencimentoAvista) {
      toast({ title: "Informe a data de pagamento", variant: "destructive" }); return;
    }
    if (tipoPagamento === "crediario" && parcelas.some(p => !p.vencimento)) {
      toast({ title: "Preencha as datas de vencimento das parcelas", variant: "destructive" }); return;
    }

    const temAcrescimo = pct > 0;
    const valorFinal = totalComAcrescimo;

    const data: Record<string, unknown> = {
      clienteId: parseInt(clienteId),
      tipoPagamento,
      observacao: observacao || undefined,
      acrescimoPorcentagem: temAcrescimo ? pct : undefined,
      tipoAcrescimo: temAcrescimo ? (tipoPagamento === "avista" ? "sobre_total" : tipoAcrescimo) : undefined,
      valorAcrescimo: temAcrescimo ? valorAcrescimo : undefined,
      parcelas: tipoPagamento === "crediario" ? parcelas : [{
        numeroParcela: 1,
        valor: valorFinal,
        vencimento: dataVencimentoAvista,
      }],
    };

    if (modoEntrada === "rapido") {
      data.valorTotalManual = valorFinal;
      data.itens = [];
    } else {
      data.itens = itens.map(i => ({ produtoId: i.produtoId, quantidade: i.quantidade, precoUnit: i.precoUnit }));
    }

    createPedido.mutate({ data: data as unknown as Parameters<typeof createPedido.mutate>[0]["data"] }, {
      onSuccess: (pedido) => {
        queryClient.invalidateQueries({ queryKey: getListPedidosQueryKey() });
        toast({ title: "Pedido criado com sucesso" });
        setLocation(`/vendedor/pedidos/${pedido.id}`);
      },
      onError: () => toast({ title: "Erro ao criar pedido", variant: "destructive" }),
    });
  }

  const acrescimoLabel = tipoAcrescimo === "sobre_total"
    ? `${pct}% sobre o total`
    : `${pct}% por parcela (${numParcelas}x)`;

  return (
    <VendedorLayout title="Novo Pedido" showBack>
      <div className="space-y-5">

        {/* Dados do pedido */}
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm space-y-3">
          <h3 className="font-semibold text-gray-800">Dados do Pedido</h3>
          <div>
            <Label>Cliente *</Label>
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger data-testid="select-cliente">
                <SelectValue placeholder="Selecionar cliente" />
              </SelectTrigger>
              <SelectContent>
                {clientes?.map(c => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Tipo de Pagamento *</Label>
            <Select value={tipoPagamento} onValueChange={setTipoPagamento}>
              <SelectTrigger data-testid="select-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="avista">À Vista</SelectItem>
                <SelectItem value="crediario">Crediário (Parcelado)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Observação</Label>
            <Textarea data-testid="input-observacao" value={observacao} onChange={e => setObservacao(e.target.value)} rows={2} placeholder="Opcional..." />
          </div>
        </div>

        {/* Toggle modo de entrada */}
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm space-y-3">
          <h3 className="font-semibold text-gray-800">Itens da Venda</h3>

          <div className="grid grid-cols-2 gap-2">
            <button
              data-testid="modo-rapido"
              onClick={() => setModoEntrada("rapido")}
              className={`p-3 rounded-xl border-2 text-left transition-colors ${modoEntrada === "rapido" ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Zap size={16} className={modoEntrada === "rapido" ? "text-blue-600" : "text-gray-400"} />
                <p className={`font-semibold text-sm ${modoEntrada === "rapido" ? "text-blue-700" : "text-gray-700"}`}>Valor direto</p>
              </div>
              <p className="text-xs text-gray-500">Digite só o total da venda</p>
            </button>
            <button
              data-testid="modo-detalhado"
              onClick={() => setModoEntrada("detalhado")}
              className={`p-3 rounded-xl border-2 text-left transition-colors ${modoEntrada === "detalhado" ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <List size={16} className={modoEntrada === "detalhado" ? "text-blue-600" : "text-gray-400"} />
                <p className={`font-semibold text-sm ${modoEntrada === "detalhado" ? "text-blue-700" : "text-gray-700"}`}>Selecionar itens</p>
              </div>
              <p className="text-xs text-gray-500">Escolha produto a produto</p>
            </button>
          </div>

          {/* Modo rápido */}
          {modoEntrada === "rapido" && (
            <div className="space-y-2">
              <Label>Valor total da venda *</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium text-sm">R$</span>
                <Input
                  data-testid="input-valor-rapido"
                  type="number"
                  min="0"
                  step="0.01"
                  value={valorRapido}
                  onChange={e => setValorRapido(e.target.value)}
                  placeholder="0,00"
                  className="pl-10 text-xl font-bold h-14"
                  autoFocus
                />
              </div>
              {subtotal > 0 && tipoPagamento !== "crediario" && (
                <p className="text-sm text-gray-500 text-right">Total: <span className="font-bold text-blue-600">{formatCurrency(subtotal)}</span></p>
              )}
            </div>
          )}

          {/* Modo detalhado */}
          {modoEntrada === "detalhado" && (
            <div className="space-y-3">
              <div>
                <Label>Adicionar Produto</Label>
                <Select onValueChange={addItem} value="">
                  <SelectTrigger data-testid="select-produto">
                    <SelectValue placeholder="Selecionar produto para adicionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {produtos?.filter(p => p.ativo).map(p => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.nome} — {formatCurrency(p.preco)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {itens.length > 0 ? (
                <div className="space-y-2">
                  {itens.map(item => (
                    <div key={item.produtoId} data-testid={`item-${item.produtoId}`} className="flex items-center gap-2 bg-gray-50 rounded-lg p-3">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">{item.nomeProduto}</p>
                        <p className="text-xs text-gray-500">{formatCurrency(item.precoUnit)} cada</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => updateQtd(item.produtoId, item.quantidade - 1)} className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-gray-700 hover:bg-gray-300 font-bold">-</button>
                        <span className="w-6 text-center font-bold">{item.quantidade}</span>
                        <button onClick={() => updateQtd(item.produtoId, item.quantidade + 1)} className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 hover:bg-blue-200 font-bold">+</button>
                        <button onClick={() => removeItem(item.produtoId)} className="p-1 text-red-400 hover:text-red-600"><Trash2 size={15} /></button>
                      </div>
                      <p className="font-bold text-gray-900 text-sm min-w-[60px] text-right">{formatCurrency(item.quantidade * item.precoUnit)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-gray-400 py-4">
                  <ShoppingCart size={28} className="mx-auto mb-1 opacity-40" />
                  <p className="text-sm">Nenhum item adicionado</p>
                </div>
              )}
            </div>
          )}

          {/* Resumo financeiro */}
          {subtotal > 0 && (
            <div className="pt-2 border-t border-gray-100 space-y-1">
              {valorAcrescimo > 0 ? (
                <>
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-orange-600">
                    <span>Acréscimo ({pct}%)</span>
                    <span>+ {formatCurrency(valorAcrescimo)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-gray-900 text-base pt-1 border-t border-gray-100">
                    <span>Total</span>
                    <span className="text-blue-600">{formatCurrency(totalComAcrescimo)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between items-center">
                  <p className="font-semibold text-gray-700">Total</p>
                  <p className="text-xl font-bold text-blue-600">{formatCurrency(subtotal)}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Seção de À Vista: data de pagamento + acréscimo opcional */}
        {tipoPagamento === "avista" && (
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm space-y-4">
            <h3 className="font-semibold text-gray-800">Pagamento À Vista</h3>

            <div>
              <Label>Data de pagamento *</Label>
              <Input
                data-testid="input-data-avista"
                type="date"
                value={dataVencimentoAvista}
                onChange={e => setDataVencimentoAvista(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="border-t border-gray-100 pt-3 space-y-3">
              <div className="flex items-center gap-2">
                <Percent size={16} className="text-orange-500" />
                <p className="font-medium text-gray-700 text-sm">Acréscimo</p>
                <span className="text-xs text-gray-400">(opcional)</span>
              </div>
              <div className="relative">
                <Input
                  data-testid="input-porcentagem-avista"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={porcentagemAcrescimo}
                  onChange={e => setPorcentagemAcrescimo(e.target.value)}
                  placeholder="0"
                  className="pr-8"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">%</span>
              </div>
              {pct > 0 && subtotal > 0 && (
                <div className="bg-orange-50 border border-orange-100 rounded-lg p-3 space-y-1 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span><span>{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-orange-600 font-medium">
                    <span>+ Acréscimo ({pct}%)</span><span>+ {formatCurrency(valorAcrescimo)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-orange-200">
                    <span>Total a pagar</span><span className="text-orange-600">{formatCurrency(totalComAcrescimo)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Seção de crediário: acréscimo + parcelas */}
        {tipoPagamento === "crediario" && (
          <>
            {/* Dialogs de informação */}
            <Dialog open={infoAberto === "sobre_total"} onOpenChange={v => setInfoAberto(v ? "sobre_total" : null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-blue-600">
                    <Info size={18} /> Acréscimo sobre o total
                  </DialogTitle>
                </DialogHeader>
                <div className="text-sm text-gray-700 space-y-3">
                  <p>A porcentagem é aplicada uma única vez sobre o valor total da compra, independente do número de parcelas.</p>
                  <div className="bg-blue-50 rounded-xl p-3 space-y-1">
                    <p className="font-semibold text-gray-800 mb-1">Exemplo:</p>
                    <p>• Compra: <span className="font-bold">R$ 100,00</span></p>
                    <p>• Acréscimo: <span className="font-bold">20%</span></p>
                    <p>• Valor adicionado: <span className="font-bold text-orange-600">R$ 20,00</span></p>
                    <p>• Total a pagar: <span className="font-bold text-blue-600">R$ 120,00</span></p>
                  </div>
                  <p className="text-gray-600">✅ <span className="font-medium">Ideal para:</span> quando você quer cobrar um valor fixo pelo parcelamento, não importa em quantas vezes.</p>
                </div>
                <Button onClick={() => setInfoAberto(null)} className="w-full bg-blue-600 hover:bg-blue-700 mt-2">Entendi</Button>
              </DialogContent>
            </Dialog>

            <Dialog open={infoAberto === "por_parcela"} onOpenChange={v => setInfoAberto(v ? "por_parcela" : null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-blue-600">
                    <Info size={18} /> Acréscimo por parcela
                  </DialogTitle>
                </DialogHeader>
                <div className="text-sm text-gray-700 space-y-3">
                  <p>A porcentagem é aplicada em cima de cada parcela — quanto mais parcelas, maior o acréscimo total.</p>
                  <div className="bg-blue-50 rounded-xl p-3 space-y-1">
                    <p className="font-semibold text-gray-800 mb-1">Exemplo com 3x:</p>
                    <p>• Compra: <span className="font-bold">R$ 100,00</span></p>
                    <p>• Acréscimo: <span className="font-bold">20% × 3 parcelas = 60%</span></p>
                    <p>• Valor adicionado: <span className="font-bold text-orange-600">R$ 60,00</span></p>
                    <p>• Total: <span className="font-bold text-blue-600">R$ 160,00</span> (3x de R$ 53,33)</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3 space-y-1">
                    <p className="font-semibold text-gray-800 mb-1">Exemplo com 5x:</p>
                    <p>• Compra: <span className="font-bold">R$ 100,00</span></p>
                    <p>• Acréscimo: <span className="font-bold">20% × 5 parcelas = 100%</span></p>
                    <p>• Valor adicionado: <span className="font-bold text-orange-600">R$ 100,00</span></p>
                    <p>• Total: <span className="font-bold text-blue-600">R$ 200,00</span> (5x de R$ 40,00)</p>
                  </div>
                  <p className="text-gray-600">✅ <span className="font-medium">Ideal para:</span> quando você quer compensar o tempo de espera — quem parcela mais, paga mais.</p>
                </div>
                <Button onClick={() => setInfoAberto(null)} className="w-full bg-blue-600 hover:bg-blue-700 mt-2">Entendi</Button>
              </DialogContent>
            </Dialog>

            {/* Acréscimo */}
            <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <Percent size={18} className="text-orange-500" />
                <h3 className="font-semibold text-gray-800">Acréscimo</h3>
                <span className="text-xs text-gray-400">(opcional)</span>
              </div>

              <div>
                <Label>Modo de acréscimo</Label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    data-testid="modo-sobre-total"
                    onClick={() => setTipoAcrescimo("sobre_total")}
                    className={`p-3 rounded-xl border-2 text-sm font-medium text-left transition-colors ${tipoAcrescimo === "sobre_total" ? "border-orange-400 bg-orange-50 text-orange-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">% sobre o total</p>
                      <button type="button" data-testid="info-sobre-total" onClick={e => { e.stopPropagation(); setInfoAberto("sobre_total"); }} className="text-gray-400 hover:text-blue-500 transition-colors ml-1 flex-shrink-0">
                        <Info size={14} />
                      </button>
                    </div>
                    <p className="text-xs opacity-70 mt-0.5">Aplicado uma vez</p>
                  </button>
                  <button
                    data-testid="modo-por-parcela"
                    onClick={() => setTipoAcrescimo("por_parcela")}
                    className={`p-3 rounded-xl border-2 text-sm font-medium text-left transition-colors ${tipoAcrescimo === "por_parcela" ? "border-orange-400 bg-orange-50 text-orange-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">% por parcela</p>
                      <button type="button" data-testid="info-por-parcela" onClick={e => { e.stopPropagation(); setInfoAberto("por_parcela"); }} className="text-gray-400 hover:text-blue-500 transition-colors ml-1 flex-shrink-0">
                        <Info size={14} />
                      </button>
                    </div>
                    <p className="text-xs opacity-70 mt-0.5">Multiplica pelas parcelas</p>
                  </button>
                </div>
              </div>

              <div>
                <Label>{tipoAcrescimo === "sobre_total" ? "% sobre o total da compra" : "% por parcela"}</Label>
                <div className="relative mt-1">
                  <Input
                    data-testid="input-porcentagem"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={porcentagemAcrescimo}
                    onChange={e => setPorcentagemAcrescimo(e.target.value)}
                    placeholder="0"
                    className="pr-8"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">%</span>
                </div>
              </div>

              {pct > 0 && subtotal > 0 && (
                <div className="bg-orange-50 border border-orange-100 rounded-lg p-3 space-y-1">
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-orange-600 font-medium">
                    <span>+ Acréscimo ({acrescimoLabel})</span>
                    <span>+ {formatCurrency(valorAcrescimo)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-orange-200">
                    <span>Total final</span>
                    <span className="text-orange-600">{formatCurrency(totalComAcrescimo)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Parcelas */}
            <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm space-y-3">
              <h3 className="font-semibold text-gray-800">Parcelas</h3>
              <div>
                <Label>Número de Parcelas</Label>
                <div className="flex gap-2 flex-wrap mt-1">
                  {[1, 2, 3, 4, 5, 6, 10, 12].map(n => (
                    <button
                      key={n}
                      data-testid={`parcelas-${n}`}
                      onClick={() => setNumParcelas(n)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${numParcelas === n ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                    >
                      {n}x
                    </button>
                  ))}
                </div>
                {numParcelas > 0 && totalComAcrescimo > 0 && (
                  <p className="text-xs text-gray-500 mt-2">
                    {numParcelas}x de {formatCurrency(totalComAcrescimo / numParcelas)}
                    {valorAcrescimo > 0 && " (já com acréscimo)"}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                {parcelas.map((p, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <span className="text-sm text-gray-500 w-16 flex-shrink-0">Parcela {p.numeroParcela}</span>
                    <Input
                      data-testid={`parcela-valor-${idx}`}
                      type="number"
                      step="0.01"
                      value={p.valor || ""}
                      onChange={e => updateParcela(idx, "valor", parseFloat(e.target.value) || 0)}
                      placeholder="Valor"
                      className="w-32"
                    />
                    <Input
                      data-testid={`parcela-venc-${idx}`}
                      type="date"
                      value={p.vencimento}
                      onChange={e => updateParcela(idx, "vencimento", e.target.value)}
                      className="flex-1"
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <Button
          data-testid="button-criar-pedido"
          onClick={salvar}
          className="w-full bg-blue-600 hover:bg-blue-700 py-6 text-base font-bold"
          disabled={createPedido.isPending}
        >
          {createPedido.isPending ? "Criando..." : "Criar Pedido"}
        </Button>
      </div>
    </VendedorLayout>
  );
}
