import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Package,
  TrendingUp,
  CheckCircle,
  Loader,
  Plus,
  Users,
  Download,
} from "lucide-react";
import { Link } from "wouter";
import type { DashboardStats, Rider, User } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function Dashboard() {
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: riders, isLoading: ridersLoading } = useQuery<
    (Rider & { user: User })[]
  >({
    queryKey: ["/api/riders"],
  });

  const getRiderStatusColor = (status: string) => {
    switch (status) {
      case "online":
        return "bg-green-500";
      case "on_delivery":
        return "bg-accent";
      case "offline":
        return "bg-muted-foreground";
      default:
        return "bg-muted-foreground";
    }
  };

  const getRiderStatusText = (status: string) => {
    switch (status) {
      case "online":
        return "Online";
      case "on_delivery":
        return "On Delivery";
      case "offline":
        return "Offline";
      default:
        return "Unknown";
    }
  };

  const formatCurrency = (amount: number) => {
    return `₦${amount.toLocaleString()}`;
  };

  const handleExportCsv = async () => {
    try {
      const result = await apiRequest<{ csv: string }>(
        "GET",
        "/api/orders/export",
      );

      const blob = new Blob([result.csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.setAttribute("download", `fortunix-orders-${today}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: "Export complete",
        description: "Orders CSV has been downloaded.",
      });
    } catch (error: any) {
      console.error("Export CSV error:", error);
      toast({
        title: "Failed to export",
        description: error?.message || "Could not export orders CSV.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Match Navbar & Orders for perfect horizontal alignment */}
      <div className="container mx-auto px-4 md:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              Welcome back, {user?.name}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/orders">
              <Button className="gap-2" data-testid="button-create-delivery">
                <Plus className="h-4 w-4" />
                New Delivery
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Today&apos;s Total
              </CardTitle>
              <Package className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div
                    className="text-2xl font-bold"
                    data-testid="text-today-total"
                  >
                    {stats?.todayTotal || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    deliveries
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                In Progress
              </CardTitle>
              <Loader className="h-5 w-5 text-accent" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div
                    className="text-2xl font-bold text-accent"
                    data-testid="text-in-progress"
                  >
                    {stats?.inProgress || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    active orders
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Completed Today
              </CardTitle>
              <CheckCircle className="h-5 w-5 text-green-500" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <div
                    className="text-2xl font-bold text-green-600"
                    data-testid="text-completed"
                  >
                    {stats?.completed || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    delivered
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Today&apos;s Revenue
              </CardTitle>
              <TrendingUp className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <>
                  <div
                    className="text-2xl font-bold text-primary"
                    data-testid="text-revenue"
                  >
                    {formatCurrency(stats?.todayRevenue || 0)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    total earnings
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2 mb-6">
          <Link href="/orders">
            <Button variant="outline" className="gap-2">
              <Package className="h-4 w-4" />
              View All Orders
            </Button>
          </Link>
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportCsv}
            data-testid="button-export-csv"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Active Riders Panel */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl">Active Riders</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {stats?.activeRiders || 0} riders online
                </p>
              </div>
              <Users className="h-6 w-6 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            {ridersLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : riders && riders.length > 0 ? (
              <div className="space-y-3">
                {riders.map((rider) => (
                  <div
                    key={rider.id}
                    className="flex items-center gap-3 p-3 rounded-md hover-elevate border"
                    data-testid={`card-rider-${rider.id}`}
                  >
                    <Avatar>
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {rider.user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground truncate">
                          {rider.user.name}
                        </p>
                        <div
                          className={`w-2 h-2 rounded-full ${getRiderStatusColor(
                            rider.status,
                          )}`}
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {rider.bikePlate} • {rider.phone}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="whitespace-nowrap">
                        {getRiderStatusText(rider.status)}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        {rider.currentOrderCount}{" "}
                        {rider.currentOrderCount === 1 ? "order" : "orders"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No riders available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
