import { Switch, Route, Redirect } from "wouter";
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
import RiderPerformance from "@/pages/RiderPerformance";
import NotFound from "@/pages/not-found";

type Role = "admin" | "ops_manager" | "rider";

function ProtectedRoute({
  component: Component,
  allowedRoles,
}: {
  component: () => JSX.Element;
  allowedRoles?: Role[];
}) {
  const { isAuthenticated, user } = useAuth();

  // Not logged in → send to login
  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  // Logged in but role not allowed → smart redirect
  if (allowedRoles && user && !allowedRoles.includes(user.role as Role)) {
    return user.role === "rider" ? (
      <Redirect to="/rider-dashboard" />
    ) : (
      <Redirect to="/dashboard" />
    );
  }

  // All good → render page
  return <Component />;
}

function Router() {
  const { isAuthenticated, user } = useAuth();

  return (
    <Switch>
      {/* Login */}
      <Route path="/login">
        {isAuthenticated ? (
          user?.role === "rider" ? (
            <Redirect to="/rider-dashboard" />
          ) : (
            <Redirect to="/dashboard" />
          )
        ) : (
          <Login />
        )}
      </Route>

      {/* Root redirect */}
      <Route path="/">
        {isAuthenticated ? (
          user?.role === "rider" ? (
            <Redirect to="/rider-dashboard" />
          ) : (
            <Redirect to="/dashboard" />
          )
        ) : (
          <Redirect to="/login" />
        )}
      </Route>

      {/* Admin / Ops routes */}
      <Route path="/dashboard">
        <ProtectedRoute
          component={Dashboard}
          allowedRoles={["admin", "ops_manager"]}
        />
      </Route>

      <Route path="/orders">
        <ProtectedRoute
          component={Orders}
          allowedRoles={["admin", "ops_manager"]}
        />
      </Route>

      <Route path="/activity">
        <ProtectedRoute
          component={Activity}
          allowedRoles={["admin", "ops_manager"]}
        />
      </Route>

      <Route path="/performance">
        <ProtectedRoute
          component={RiderPerformance}
          allowedRoles={["admin", "ops_manager"]}
        />
      </Route>

      <Route path="/settings">
        <ProtectedRoute component={Settings} allowedRoles={["admin"]} />
      </Route>

      {/* Rider route */}
      <Route path="/rider-dashboard">
        <ProtectedRoute component={RiderDashboard} allowedRoles={["rider"]} />
      </Route>

      {/* 404 */}
      <Route>
        <NotFound />
      </Route>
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
