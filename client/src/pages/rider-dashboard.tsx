import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Navbar } from "@/components/navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  Package, 
  MapPin, 
  Phone, 
  CheckCircle, 
  TruckIcon,
  Navigation
} from "lucide-react";
import type { Order } from "@shared/schema";
import { format } from "date-fns";

export default function RiderDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: orders, isLoading } = useQuery<Order[]>({
    queryKey: ["/api/orders/my-deliveries"],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: string }) => {
      return await apiRequest<Order>("PATCH", `/api/orders/${orderId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/my-deliveries"] });
      toast({
        title: "Status updated",
        description: "Delivery status has been updated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update status",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const formatCurrency = (amount: number) => {
    return `₦${amount.toLocaleString()}`;
  };

  const formatPhone = (phone: string) => {
    if (phone.length === 11 && phone.startsWith("0")) {
      return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`;
    }
    return phone;
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "delivered": return "default";
      case "in_transit": return "secondary";
      case "assigned": return "outline";
      default: return "outline";
    }
  };

  const getStatusLabel = (status: string) => {
    return status.split("_").map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(" ");
  };

  const getNextStatus = (currentStatus: string) => {
    switch (currentStatus) {
      case "assigned": return "in_transit";
      case "in_transit": return "delivered";
      default: return null;
    }
  };

  const getNextStatusLabel = (currentStatus: string) => {
    const nextStatus = getNextStatus(currentStatus);
    if (!nextStatus) return null;
    return getStatusLabel(nextStatus);
  };

  const canUpdateStatus = (status: string) => {
    return status === "assigned" || status === "in_transit";
  };

  const assignedOrders = orders?.filter(o => o.status === "assigned" || o.status === "in_transit") || [];
  const completedOrders = orders?.filter(o => o.status === "delivered") || [];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container-fluid px-4 md:px-6 lg:px-8 py-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-foreground">My Deliveries</h1>
          <p className="text-muted-foreground mt-1">Welcome back, {user?.name}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TruckIcon className="h-4 w-4" />
                Active
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-active-deliveries">
                {assignedOrders.length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">deliveries</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Completed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600" data-testid="text-completed-deliveries">
                {completedOrders.length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">today</p>
            </CardContent>
          </Card>
        </div>

        {/* Active Deliveries */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <TruckIcon className="h-5 w-5" />
            Active Deliveries
          </h2>
          
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <Skeleton className="h-32 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : assignedOrders.length > 0 ? (
            <div className="space-y-3">
              {assignedOrders.map((order) => (
                <Card key={order.id} className="border-l-4 border-l-accent" data-testid={`card-delivery-${order.id}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-semibold">{order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(order.createdAt), "MMM dd, yyyy • HH:mm")}
                        </p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(order.status)}>
                        {getStatusLabel(order.status)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Customer Info */}
                    <div className="p-3 bg-muted/50 rounded-md">
                      <p className="font-medium mb-1">{order.customerName}</p>
                      <a 
                        href={`tel:${order.customerPhone}`} 
                        className="text-sm text-primary flex items-center gap-1 hover:underline"
                      >
                        <Phone className="h-3 w-3" />
                        {formatPhone(order.customerPhone)}
                      </a>
                    </div>

                    {/* Addresses */}
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-muted-foreground mb-0.5">PICKUP</p>
                          <p className="text-sm">{order.pickupAddress}</p>
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <Navigation className="h-4 w-4 text-accent shrink-0 mt-1" />
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-muted-foreground mb-0.5">DROP-OFF</p>
                          <p className="text-sm">{order.dropoffAddress}</p>
                        </div>
                      </div>
                    </div>

                    {/* Package & Fee */}
                    <div className="flex items-center justify-between pt-3 border-t">
                      <div>
                        <p className="text-xs text-muted-foreground">Package</p>
                        <p className="text-sm font-medium">{order.packageDescription}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Fee</p>
                        <p className="text-lg font-bold text-primary">{formatCurrency(order.deliveryFee)}</p>
                      </div>
                    </div>

                    {/* Action Button */}
                    {canUpdateStatus(order.status) && (
                      <Button 
                        className="w-full"
                        onClick={() => {
                          const nextStatus = getNextStatus(order.status);
                          if (nextStatus) {
                            updateStatusMutation.mutate({
                              orderId: order.id,
                              status: nextStatus,
                            });
                          }
                        }}
                        disabled={updateStatusMutation.isPending}
                        data-testid={`button-update-status-${order.id}`}
                      >
                        {updateStatusMutation.isPending 
                          ? "Updating..." 
                          : `Mark as ${getNextStatusLabel(order.status)}`
                        }
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="text-center py-12 text-muted-foreground">
                <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No active deliveries</p>
                <p className="text-sm mt-1">New orders will appear here</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Completed Deliveries */}
        <div>
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <CheckCircle className="h-5 w-5" />
            Completed Today
          </h2>
          
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <Skeleton className="h-24 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : completedOrders.length > 0 ? (
            <div className="space-y-3">
              {completedOrders.map((order) => (
                <Card key={order.id} className="opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-mono text-sm font-semibold">{order.orderNumber}</p>
                          <Badge variant="default" className="gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Delivered
                          </Badge>
                        </div>
                        <p className="text-sm">{order.customerName}</p>
                        <p className="text-xs text-muted-foreground">
                          {order.dropoffAddress.split(",")[0]}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary">{formatCurrency(order.deliveryFee)}</p>
                        <p className="text-xs text-muted-foreground">
                          {order.deliveredAt && format(new Date(order.deliveredAt), "HH:mm")}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="text-center py-8 text-muted-foreground">
                <p className="text-sm">No completed deliveries today</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
