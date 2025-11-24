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
  Loader2,
  Plus,
  Users,
  Download,
  Clock,
  ArrowRight,
  Activity,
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
        return "bg-primary";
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

  const activeRidersCount = riders?.filter(
    (r) => r.status === "online" || r.status === "on_delivery"
  ).length || 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="container mx-auto px-4 md:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-1">
                Dashboard Overview
              </h1>
              <p className="text-muted-foreground">
                Welcome back, <span className="font-medium text-foreground">{user?.name}</span>
              </p>
            </div>
            <Link href="/orders" data-testid="link-new-delivery">
              <Button size="lg" className="gap-2" data-testid="button-new-delivery">
                <Plus className="h-4 w-4" />
                New Delivery
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Today Total */}
          <Card className="hover-elevate" data-testid="card-today-total">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Today's Orders
              </CardTitle>
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Package className="h-5 w-5 text-primary" />
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-10 w-20" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-foreground">
                    {stats?.todayTotal || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Total deliveries today
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* In Progress */}
          <Card className="hover-elevate" data-testid="card-in-progress">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                In Progress
              </CardTitle>
              <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Loader2 className="h-5 w-5 text-accent" />
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-10 w-20" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-foreground">
                    {stats?.inProgress || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Active deliveries
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Completed */}
          <Card className="hover-elevate" data-testid="card-completed">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Completed
              </CardTitle>
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-10 w-20" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-foreground">
                    {stats?.completed || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Delivered today
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Revenue */}
          <Card className="hover-elevate" data-testid="card-revenue">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Revenue
              </CardTitle>
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-10 w-32" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-foreground">
                    {formatCurrency(stats?.todayRevenue || 0)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Today's earnings
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions & Riders */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Actions */}
          <div className="lg:col-span-1">
            <Card data-testid="card-quick-actions">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/orders" data-testid="link-view-orders">
                  <Button variant="outline" className="w-full justify-between group" data-testid="button-view-orders">
                    <span className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      View All Orders
                    </span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>

                <Button
                  variant="outline"
                  className="w-full justify-between group"
                  onClick={handleExportCsv}
                  data-testid="button-export-csv"
                >
                  <span className="flex items-center gap-2">
                    <Download className="h-4 w-4" />
                    Export Orders CSV
                  </span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>

                <Link href="/performance" data-testid="link-rider-performance">
                  <Button variant="outline" className="w-full justify-between group" data-testid="button-rider-performance">
                    <span className="flex items-center gap-2">
                      <Activity className="h-4 w-4" />
                      Rider Performance
                    </span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>

                <Link href="/activity" data-testid="link-activity-log">
                  <Button variant="outline" className="w-full justify-between group" data-testid="button-activity-log">
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Activity Log
                    </span>
                    <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Active Riders */}
          <div className="lg:col-span-2">
            <Card data-testid="card-active-riders">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-semibold">
                      Active Riders
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {activeRidersCount} rider{activeRidersCount !== 1 ? "s" : ""} online
                    </p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                {ridersLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-4">
                        <Skeleton className="h-12 w-12 rounded-full" />
                        <div className="flex-1">
                          <Skeleton className="h-4 w-32 mb-2" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                        <Skeleton className="h-6 w-16" />
                      </div>
                    ))}
                  </div>
                ) : riders && riders.length > 0 ? (
                  <div className="space-y-4">
                    {riders.map((rider) => (
                      <div
                        key={rider.id}
                        className="flex items-center gap-4 p-3 rounded-lg hover-elevate"
                        data-testid={`rider-${rider.id}`}
                      >
                        <Avatar className="h-12 w-12">
                          <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                            {rider.user.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {rider.user.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {rider.bikePlate} • {rider.phone}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <Badge
                            variant={rider.status === "online" ? "default" : "secondary"}
                            className={
                              rider.status === "online"
                                ? "bg-green-500 hover:bg-green-600"
                                : rider.status === "on_delivery"
                                ? "bg-primary hover:bg-primary"
                                : ""
                            }
                            data-testid={`badge-status-${rider.id}`}
                          >
                            {getRiderStatusText(rider.status)}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {rider.currentOrderCount}{" "}
                            {rider.currentOrderCount === 1 ? "order" : "orders"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="h-16 w-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
                      <Users className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <p className="text-muted-foreground">No riders available</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
