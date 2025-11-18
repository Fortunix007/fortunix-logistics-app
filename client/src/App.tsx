import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Orders from "@/pages/orders";
import Activity from "@/pages/activity";
import Settings from "@/pages/settings";
import RiderDashboard from "@/pages/rider-dashboard";
import NotFound from "@/pages/not-found";

function ProtectedRoute({ 
  component: Component, 
  allowedRoles 
}: { 
  component: () => JSX.Element;
  allowedRoles?: string[];
}) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return user.role === "rider" ? <Redirect to="/rider-dashboard" /> : <Redirect to="/dashboard" />;
  }

  return <Component />;
}

function Router() {
  const { isAuthenticated, user } = useAuth();

  return (
    <Switch>
      <Route path="/login">
        {isAuthenticated ? (
          user?.role === "rider" ? <Redirect to="/rider-dashboard" /> : <Redirect to="/dashboard" />
        ) : (
          <Login />
        )}
      </Route>
      
      <Route path="/">
        {isAuthenticated ? (
          user?.role === "rider" ? <Redirect to="/rider-dashboard" /> : <Redirect to="/dashboard" />
        ) : (
          <Redirect to="/login" />
        )}
      </Route>

      <Route path="/dashboard">
        <ProtectedRoute component={Dashboard} allowedRoles={["admin", "ops_manager"]} />
      </Route>

      <Route path="/orders">
        <ProtectedRoute component={Orders} allowedRoles={["admin", "ops_manager"]} />
      </Route>

      <Route path="/activity">
        <ProtectedRoute component={Activity} allowedRoles={["admin", "ops_manager"]} />
      </Route>

      <Route path="/settings">
        <ProtectedRoute component={Settings} allowedRoles={["admin"]} />
      </Route>

      <Route path="/rider-dashboard">
        <ProtectedRoute component={RiderDashboard} allowedRoles={["rider"]} />
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
