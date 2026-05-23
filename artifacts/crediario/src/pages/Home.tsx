import { useLocation } from "wouter";
import { ShoppingBag, User } from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-blue-800 flex flex-col items-center justify-center p-6">
      <div className="mb-12 text-center">
        <div className="flex items-center justify-center mb-4">
          <ShoppingBag className="text-white mr-3" size={40} />
          <h1 className="text-4xl font-bold text-white">Crediário</h1>
        </div>
        <p className="text-blue-100 text-lg">Controle de vendas e cobranças</p>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <button
          data-testid="button-vendedor"
          onClick={() => setLocation("/vendedor")}
          className="w-full bg-white text-blue-700 font-bold text-xl py-6 rounded-2xl shadow-lg flex items-center justify-center gap-3 hover:bg-blue-50 active:scale-95 transition-all"
        >
          <ShoppingBag size={28} />
          Entrar como Vendedor
        </button>

        <button
          data-testid="button-cliente"
          onClick={() => setLocation("/cliente")}
          className="w-full bg-blue-500 border-2 border-white/30 text-white font-bold text-xl py-6 rounded-2xl shadow-lg flex items-center justify-center gap-3 hover:bg-blue-400 active:scale-95 transition-all"
        >
          <User size={28} />
          Entrar como Cliente
        </button>
      </div>

      <p className="mt-12 text-blue-200 text-sm text-center">
        Sistema de controle de crediário para vendedores ambulantes
      </p>
    </div>
  );
}
