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
        return "bg-blue-600";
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
    <div className="min-h-screen bg-[#001F4D] text-white">
      <Navbar />

      {/* Page container */}
      <div className="container mx-auto px-4 md:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="fortunix-header mb-8">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight">
              Fortunix Dashboard
            </h1>
            <p className="text-blue-200 mt-1">Welcome back, {user?.name}</p>
          </div>
          <Link href="/orders">
            <Button className="bg-[#003B95] hover:bg-[#002F75] text-white px-5 py-2 gap-2">
              <Plus className="h-4 w-4" />
              New Delivery
            </Button>
          </Link>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Today Total */}
          <Card className="fortunix-card">
            <CardHeader className="fortunix-stat">
              <CardTitle>Today’s Total</CardTitle>
              <Package className="h-5 w-5 text-blue-300" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16 bg-blue-900" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-white">
                    {stats?.todayTotal || 0}
                  </div>
                  <p className="text-sm text-blue-200 mt-1">deliveries</p>
                </>
              )}
            </CardContent>
          </Card>

          {/* In Progress */}
          <Card className="fortunix-card">
            <CardHeader className="fortunix-stat">
              <CardTitle>In Progress</CardTitle>
              <Loader className="h-5 w-5 text-yellow-300" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16 bg-blue-900" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-yellow-400">
                    {stats?.inProgress || 0}
                  </div>
                  <p className="text-sm text-blue-200 mt-1">active orders</p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Completed */}
          <Card className="fortunix-card">
            <CardHeader className="fortunix-stat">
              <CardTitle>Completed Today</CardTitle>
              <CheckCircle className="h-5 w-5 text-green-400" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-16 bg-blue-900" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-green-400">
                    {stats?.completed || 0}
                  </div>
                  <p className="text-sm text-blue-200 mt-1">delivered</p>
                </>
              )}
            </CardContent>
          </Card>

          {/* Revenue */}
          <Card className="fortunix-card">
            <CardHeader className="fortunix-stat">
              <CardTitle>Today’s Revenue</CardTitle>
              <TrendingUp className="h-5 w-5 text-pink-300" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-24 bg-blue-900" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-pink-300">
                    {formatCurrency(stats?.todayRevenue || 0)}
                  </div>
                  <p className="text-sm text-blue-200 mt-1">total earnings</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 mb-8">
          <Link href="/orders">
            <Button className="bg-transparent border border-blue-300 text-blue-200 hover:bg-blue-800/30 gap-2">
              <Package className="h-4 w-4" />
              View All Orders
            </Button>
          </Link>

          <Button
            onClick={handleExportCsv}
            className="bg-transparent border border-blue-300 text-blue-200 hover:bg-blue-800/30 gap-2"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Active Riders */}
        <Card className="fortunix-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl">Active Riders</CardTitle>
                <p className="text-blue-200 text-sm mt-1">
                  {stats?.activeRiders || 0} riders online
                </p>
              </div>
              <Users className="h-7 w-7 text-blue-300" />
            </div>
          </CardHeader>

          <CardContent>
            {ridersLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 bg-blue-900 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-32 bg-blue-900 mb-2" />
                      <Skeleton className="h-3 w-24 bg-blue-900" />
                    </div>
                  </div>
                ))}
              </div>
            ) : riders && riders.length > 0 ? (
              <div className="space-y-3">
                {riders.map((rider) => (
                  <div key={rider.id} className="fortunix-rider">
                    <Avatar>
                      <AvatarFallback className="bg-[#003B95] text-white">
                        {rider.user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">
                        {rider.user.name}
                      </p>
                      <p className="text-blue-200 text-sm">
                        {rider.bikePlate} • {rider.phone}
                      </p>
                    </div>

                    <div className="text-right">
                      <Badge
                        variant="outline"
                        className="border-blue-300 text-blue-300"
                      >
                        {getRiderStatusText(rider.status)}
                      </Badge>
                      <p className="text-xs text-blue-200 mt-1">
                        {rider.currentOrderCount}{" "}
                        {rider.currentOrderCount === 1 ? "order" : "orders"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-blue-200">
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
