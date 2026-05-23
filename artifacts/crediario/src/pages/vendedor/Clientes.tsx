import { useState } from "react";
import { Plus, Pencil, Trash2, Search, User } from "lucide-react";
import VendedorLayout from "@/components/VendedorLayout";
import { useListClientes, useCreateCliente, useUpdateCliente, useDeleteCliente, getListClientesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

type ClienteForm = { nome: string; celular: string; endereco: string; codigoAcesso: string; observacoes: string };
const empty: ClienteForm = { nome: "", celular: "", endereco: "", codigoAcesso: "", observacoes: "" };

export default function Clientes() {
  const { data: clientes, isLoading } = useListClientes();
  const createCliente = useCreateCliente();
  const updateCliente = useUpdateCliente();
  const deleteCliente = useDeleteCliente();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState<ClienteForm>(empty);

  const invalidar = () => queryClient.invalidateQueries({ queryKey: getListClientesQueryKey() });

  const filtered = (clientes ?? []).filter(c =>
    c.nome.toLowerCase().includes(search.toLowerCase()) ||
    c.celular.includes(search) ||
    c.codigoAcesso.includes(search)
  );

  function openNew() { setForm(empty); setEditing(null); setOpen(true); }
  function openEdit(c: typeof clientes extends (infer T)[] | undefined ? T : never) {
    setForm({ nome: c!.nome, celular: c!.celular, endereco: c!.endereco, codigoAcesso: c!.codigoAcesso, observacoes: c!.observacoes ?? "" });
    setEditing(c!.id);
    setOpen(true);
  }

  function salvar() {
    if (!form.nome || !form.celular || !form.endereco || !form.codigoAcesso) {
      toast({ title: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }
    const data = { ...form, observacoes: form.observacoes || undefined };
    if (editing) {
      updateCliente.mutate({ id: editing, data }, {
        onSuccess: () => { invalidar(); setOpen(false); toast({ title: "Cliente atualizado" }); },
        onError: () => toast({ title: "Erro ao atualizar cliente", variant: "destructive" }),
      });
    } else {
      createCliente.mutate({ data }, {
        onSuccess: () => { invalidar(); setOpen(false); toast({ title: "Cliente cadastrado" }); },
        onError: () => toast({ title: "Erro ao cadastrar cliente", variant: "destructive" }),
      });
    }
  }

  function excluir(id: number) {
    if (!confirm("Excluir este cliente?")) return;
    deleteCliente.mutate({ id }, { onSuccess: () => { invalidar(); toast({ title: "Cliente excluído" }); } });
  }

  return (
    <VendedorLayout title="Clientes">
      <div className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input data-testid="input-search-cliente" placeholder="Buscar cliente..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Button data-testid="button-novo-cliente" onClick={openNew} className="bg-blue-600 hover:bg-blue-700">
            <Plus size={18} />
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
        ) : !filtered.length ? (
          <div className="bg-white rounded-xl p-8 text-center text-gray-400 border border-gray-100">
            <User size={36} className="mx-auto mb-2 opacity-40" />
            <p>{search ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado ainda"}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(c => (
              <div key={c.id} data-testid={`card-cliente-${c.id}`} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900">{c.nome}</p>
                    <p className="text-sm text-gray-500">{c.celular} • Código: <span className="font-mono font-bold text-blue-600">{c.codigoAcesso}</span></p>
                    <p className="text-xs text-gray-400 mt-1 truncate">{c.endereco}</p>
                  </div>
                  <div className="flex gap-2 ml-2">
                    <button data-testid={`button-edit-cliente-${c.id}`} onClick={() => openEdit(c)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                      <Pencil size={16} />
                    </button>
                    <button data-testid={`button-delete-cliente-${c.id}`} onClick={() => excluir(c.id)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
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
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Cliente" : "Novo Cliente"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label>Nome *</Label><Input data-testid="input-nome" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} /></div>
            <div><Label>Celular *</Label><Input data-testid="input-celular" value={form.celular} onChange={e => setForm(f => ({ ...f, celular: e.target.value }))} /></div>
            <div><Label>Endereço *</Label><Input data-testid="input-endereco" value={form.endereco} onChange={e => setForm(f => ({ ...f, endereco: e.target.value }))} /></div>
            <div><Label>Código de Acesso *</Label><Input data-testid="input-codigo" value={form.codigoAcesso} onChange={e => setForm(f => ({ ...f, codigoAcesso: e.target.value }))} /></div>
            <div><Label>Observações</Label><Textarea data-testid="input-obs" value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} rows={2} /></div>
            <Button data-testid="button-salvar-cliente" onClick={salvar} className="w-full bg-blue-600 hover:bg-blue-700" disabled={createCliente.isPending || updateCliente.isPending}>
              {(createCliente.isPending || updateCliente.isPending) ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </VendedorLayout>
  );
}
