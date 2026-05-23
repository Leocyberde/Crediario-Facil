import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import VendedorDashboard from "@/pages/vendedor/Dashboard";
import Clientes from "@/pages/vendedor/Clientes";
import Produtos from "@/pages/vendedor/Produtos";
import Pedidos from "@/pages/vendedor/Pedidos";
import NovoPedido from "@/pages/vendedor/NovoPedido";
import PedidoDetalhe from "@/pages/vendedor/PedidoDetalhe";
import Cobrancas from "@/pages/vendedor/Cobrancas";
import ClienteArea from "@/pages/cliente/ClienteArea";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000 },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/vendedor" component={VendedorDashboard} />
      <Route path="/vendedor/clientes" component={Clientes} />
      <Route path="/vendedor/produtos" component={Produtos} />
      <Route path="/vendedor/pedidos/novo" component={NovoPedido} />
      <Route path="/vendedor/pedidos/:id">
        {(params) => <PedidoDetalhe id={parseInt(params.id)} />}
      </Route>
      <Route path="/vendedor/pedidos" component={Pedidos} />
      <Route path="/vendedor/cobrancas" component={Cobrancas} />
      <Route path="/cliente" component={ClienteArea} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
