import { useState } from "react";
import { Plus, Pencil, Trash2, Search, Package } from "lucide-react";
import VendedorLayout from "@/components/VendedorLayout";
import { useListProdutos, useCreateProduto, useUpdateProduto, useDeleteProduto, getListProdutosQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";

type ProdForm = { nome: string; preco: string; categoria: string; descricao: string; ativo: boolean };
const empty: ProdForm = { nome: "", preco: "", categoria: "", descricao: "", ativo: true };

export default function Produtos() {
  const { data: produtos, isLoading } = useListProdutos();
  const createProduto = useCreateProduto();
  const updateProduto = useUpdateProduto();
  const deleteProduto = useDeleteProduto();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState<ProdForm>(empty);

  const invalidar = () => queryClient.invalidateQueries({ queryKey: getListProdutosQueryKey() });

  const filtered = (produtos ?? []).filter(p =>
    p.nome.toLowerCase().includes(search.toLowerCase()) || p.categoria.toLowerCase().includes(search.toLowerCase())
  );

  function openNew() { setForm(empty); setEditing(null); setOpen(true); }
  function openEdit(p: NonNullable<typeof produtos>[0]) {
    setForm({ nome: p.nome, preco: String(p.preco), categoria: p.categoria, descricao: p.descricao ?? "", ativo: p.ativo });
    setEditing(p.id);
    setOpen(true);
  }

  function salvar() {
    if (!form.nome || !form.preco || !form.categoria) {
      toast({ title: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }
    const data = { nome: form.nome, preco: parseFloat(form.preco), categoria: form.categoria, descricao: form.descricao || undefined, ativo: form.ativo };
    if (editing) {
      updateProduto.mutate({ id: editing, data }, {
        onSuccess: () => { invalidar(); setOpen(false); toast({ title: "Produto atualizado" }); },
        onError: () => toast({ title: "Erro ao atualizar produto", variant: "destructive" }),
      });
    } else {
      createProduto.mutate({ data }, {
        onSuccess: () => { invalidar(); setOpen(false); toast({ title: "Produto cadastrado" }); },
        onError: () => toast({ title: "Erro ao cadastrar produto", variant: "destructive" }),
      });
    }
  }

  function excluir(id: number) {
    if (!confirm("Excluir este produto?")) return;
    deleteProduto.mutate({ id }, { onSuccess: () => { invalidar(); toast({ title: "Produto excluído" }); } });
  }

  return (
    <VendedorLayout title="Produtos">
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input data-testid="input-search-produto" placeholder="Buscar produto..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Button data-testid="button-novo-produto" onClick={openNew} className="bg-blue-600 hover:bg-blue-700">
            <Plus size={18} />
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
        ) : !filtered.length ? (
          <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
            <Package size={36} className="mx-auto mb-2 opacity-40" />
            <p>{search ? "Nenhum produto encontrado" : "Nenhum produto cadastrado ainda"}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(p => (
              <div key={p.id} data-testid={`card-produto-${p.id}`} className={`bg-white rounded-xl p-4 border shadow-sm ${p.ativo ? "border-gray-100" : "border-gray-200 opacity-60"}`}>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-gray-900">{p.nome}</p>
                      {!p.ativo && <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Inativo</span>}
                    </div>
                    <p className="text-sm text-gray-500">{p.categoria}</p>
                    <p className="text-lg font-bold text-blue-600 mt-1">{formatCurrency(p.preco)}</p>
                  </div>
                  <div className="flex gap-2 ml-2">
                    <button data-testid={`button-edit-produto-${p.id}`} onClick={() => openEdit(p)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                      <Pencil size={16} />
                    </button>
                    <button data-testid={`button-delete-produto-${p.id}`} onClick={() => excluir(p.id)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Editar Produto" : "Novo Produto"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nome *</Label><Input data-testid="input-prod-nome" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} /></div>
            <div><Label>Preço *</Label><Input data-testid="input-prod-preco" type="number" step="0.01" value={form.preco} onChange={e => setForm(f => ({ ...f, preco: e.target.value }))} /></div>
            <div><Label>Categoria *</Label><Input data-testid="input-prod-categoria" value={form.categoria} onChange={e => setForm(f => ({ ...f, categoria: e.target.value }))} /></div>
            <div><Label>Descrição</Label><Textarea data-testid="input-prod-desc" value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} rows={2} /></div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="ativo" data-testid="checkbox-ativo" checked={form.ativo} onChange={e => setForm(f => ({ ...f, ativo: e.target.checked }))} className="w-4 h-4 accent-blue-600" />
              <Label htmlFor="ativo">Produto ativo</Label>
            </div>
            <Button data-testid="button-salvar-produto" onClick={salvar} className="w-full bg-blue-600 hover:bg-blue-700" disabled={createProduto.isPending || updateProduto.isPending}>
              {(createProduto.isPending || updateProduto.isPending) ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </VendedorLayout>
  );
}
