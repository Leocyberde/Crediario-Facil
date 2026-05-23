import { useLocation, Link } from "wouter";
import { LayoutDashboard, Users, Package, ShoppingCart, CreditCard, ArrowLeft, UserCircle } from "lucide-react";

interface VendedorLayoutProps {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
}

const navItems = [
  { href: "/vendedor", label: "Painel", icon: LayoutDashboard },
  { href: "/vendedor/clientes", label: "Clientes", icon: Users },
  { href: "/vendedor/produtos", label: "Produtos", icon: Package },
  { href: "/vendedor/pedidos", label: "Pedidos", icon: ShoppingCart },
  { href: "/vendedor/cobrancas", label: "Cobranças", icon: CreditCard },
];

export default function VendedorLayout({ children, title, showBack }: VendedorLayoutProps) {
  const [location, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-blue-600 text-white px-4 py-3 flex items-center gap-3 sticky top-0 z-10 shadow-md">
        {showBack && (
          <button onClick={() => window.history.back()} className="p-1 rounded-full hover:bg-blue-500 transition-colors">
            <ArrowLeft size={22} />
          </button>
        )}
        <h1 className="font-bold text-lg flex-1">{title ?? "Sistema de Crediário"}</h1>
        <Link href="/cliente" className="flex items-center gap-1.5 text-white/80 hover:text-white transition-colors text-sm font-medium bg-white/10 hover:bg-white/20 rounded-lg px-3 py-1.5">
          <UserCircle size={16} />
          <span>Área do Cliente</span>
        </Link>
      </header>

      <main className="flex-1 p-4 pb-24">
        {children}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex z-10">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = location === href || (href !== "/vendedor" && location.startsWith(href));
          return (
            <Link key={href} href={href} className={`flex-1 flex flex-col items-center py-2 text-xs font-medium transition-colors ${active ? "text-blue-600" : "text-gray-500 hover:text-gray-700"}`}>
              <Icon size={22} className={active ? "text-blue-600" : "text-gray-400"} />
              <span className="mt-1">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
