import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus,
  Eye,
  MapPin,
  Phone,
  Package,
  User,
  ArrowRight,
  Trash,
} from "lucide-react";
import {
  insertOrderSchema,
  type Order,
  type Rider,
  type User as UserType,
  type InsertOrder,
} from "@shared/schema";
import { format } from "date-fns";

export default function Orders() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const { data: orders, isLoading: ordersLoading } = useQuery<Order[]>({
    queryKey: ["/api/orders"],
  });

  const { data: riders } = useQuery<(Rider & { user: UserType })[]>({
    queryKey: ["/api/riders"],
  });

  const { data: settings } = useQuery<{ defaultDeliveryFee: number }>({
    queryKey: ["/api/settings"],
  });

  const form = useForm<InsertOrder>({
    resolver: zodResolver(insertOrderSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      pickupAddress: "",
      dropoffAddress: "",
      packageDescription: "",
      deliveryFee: settings?.defaultDeliveryFee || 4250,
      paymentMethod: "cash",
      status: "pending",
      riderId: null,
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: async (data: InsertOrder) => {
      return await apiRequest<Order>("POST", "/api/orders", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Order created",
        description: "Delivery order has been created successfully",
      });
      setCreateDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create order",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: { status?: string; riderId?: string | null };
    }) => {
      return await apiRequest<Order>("PATCH", `/api/orders/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activity"] });
      toast({
        title: "Order updated",
        description: "Order status has been updated",
      });
      setDetailsDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update order",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteOrderMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest<{ success: boolean; message?: string }>(
        "DELETE",
        `/api/orders/${id}`,
      );
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activity"] });

      if (selectedOrder && selectedOrder.id === id) {
        setDetailsDialogOpen(false);
        setSelectedOrder(null);
      }

      toast({
        title: "Order deleted",
        description: "The order has been removed successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete order",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleDeleteOrder = (order: Order) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete order ${order.orderNumber}?`,
    );
    if (!confirmed) return;
    deleteOrderMutation.mutate(order.id);
  };

  const onSubmit = (data: InsertOrder) => {
    createOrderMutation.mutate(data);
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "delivered":
        return "default";
      case "in_transit":
        return "secondary";
      case "assigned":
        return "outline";
      case "cancelled":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getStatusLabel = (status: string) => {
    return status
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const formatCurrency = (amount: number) => {
    return `₦${amount.toLocaleString()}`;
  };

  const formatPhone = (phone: string) => {
    if (phone.length === 11 && phone.startsWith("0")) {
      return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`;
    }
    return phone;
  };

  const getRiderName = (riderId: string | null) => {
    if (!riderId || !riders) return "Unassigned";
    const rider = riders.find((r) => r.id === riderId);
    return rider?.user.name || "Unassigned";
  };

  const isAdmin = user?.role === "admin";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Same container as Navbar & Dashboard */}
      <div className="container mx-auto px-4 py-6 md:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Orders</h1>
            <p className="text-muted-foreground mt-1">Manage delivery orders</p>
          </div>

          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-new-order">
                <Plus className="h-4 w-4" />
                New Order
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Delivery Order</DialogTitle>
                <DialogDescription>
                  Enter the delivery details below
                </DialogDescription>
              </DialogHeader>

              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Customer Details */}
                    <div className="space-y-4">
                      <h3 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
                        <User className="h-4 w-4" />
                        Customer Details
                      </h3>

                      <FormField
                        control={form.control}
                        name="customerName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Customer Name *</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                data-testid="input-customer-name"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="customerPhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="0803 XXX XXXX"
                                {...field}
                                data-testid="input-customer-phone"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="pickupAddress"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Pickup Address *</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Full pickup address in Lagos"
                                className="min-h-20"
                                {...field}
                                data-testid="input-pickup-address"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Delivery Details */}
                    <div className="space-y-4">
                      <h3 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
                        <Package className="h-4 w-4" />
                        Delivery Details
                      </h3>

                      <FormField
                        control={form.control}
                        name="dropoffAddress"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Drop-off Address *</FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Full delivery address in Lagos"
                                className="min-h-20"
                                {...field}
                                data-testid="input-dropoff-address"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="packageDescription"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Package Description *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g., Documents, Electronics"
                                {...field}
                                data-testid="input-package-description"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="grid grid-cols-2 gap-3">
                        <FormField
                          control={form.control}
                          name="deliveryFee"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Delivery Fee (₦) *</FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  {...field}
                                  onChange={(e) =>
                                    field.onChange(Number(e.target.value))
                                  }
                                  data-testid="input-delivery-fee"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="paymentMethod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Payment *</FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                defaultValue={field.value}
                              >
                                <FormControl>
                                  <SelectTrigger data-testid="select-payment-method">
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="cash">Cash</SelectItem>
                                  <SelectItem value="transfer">
                                    Transfer
                                  </SelectItem>
                                  <SelectItem value="pos">POS</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={form.control}
                        name="riderId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Assign Rider</FormLabel>
                            <Select
                              onValueChange={(value) =>
                                field.onChange(
                                  value === "unassigned" ? null : value,
                                )
                              }
                              defaultValue={field.value || "unassigned"}
                            >
                              <FormControl>
                                <SelectTrigger data-testid="select-rider">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="unassigned">
                                  Unassigned
                                </SelectItem>
                                {riders
                                  ?.filter((r) => r.isActive)
                                  .map((rider) => (
                                    <SelectItem key={rider.id} value={rider.id}>
                                      {rider.user.name} ({rider.bikePlate})
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  <DialogFooter>
                    <Button
                      type="submit"
                      disabled={createOrderMutation.isPending}
                      data-testid="button-submit-order"
                    >
                      {createOrderMutation.isPending
                        ? "Creating..."
                        : "Create Order"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Orders Table - Desktop */}
        <Card className="hidden md:block">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Order #</TableHead>
                  <TableHead className="w-32">Date/Time</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Route</TableHead>
                  <TableHead>Rider</TableHead>
                  <TableHead className="w-24">Fee</TableHead>
                  <TableHead className="w-28">Status</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordersLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8}>
                        <Skeleton className="h-12 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : orders && orders.length > 0 ? (
                  orders.map((order) => (
                    <TableRow
                      key={order.id}
                      className="hover-elevate cursor-pointer"
                      onClick={() => {
                        setSelectedOrder(order);
                        setDetailsDialogOpen(true);
                      }}
                      data-testid={`row-order-${order.id}`}
                    >
                      <TableCell className="font-mono text-sm">
                        {order.orderNumber}
                      </TableCell>
                      <TableCell className="text-sm">
                        {format(new Date(order.createdAt), "MMM dd, HH:mm")}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatPhone(order.customerPhone)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm max-w-xs">
                        <div className="flex items-start gap-1">
                          <span className="truncate">
                            {order.pickupAddress.split(",")[0]}
                          </span>
                          <ArrowRight className="h-3 w-3 mt-1 shrink-0" />
                          <span className="truncate">
                            {order.dropoffAddress.split(",")[0]}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {getRiderName(order.riderId)}
                      </TableCell>
                      <TableCell className="font-semibold text-sm">
                        {formatCurrency(order.deliveryFee)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(order.status)}>
                          {getStatusLabel(order.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                              setDetailsDialogOpen(true);
                            }}
                            data-testid={`button-view-${order.id}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteOrder(order);
                              }}
                              data-testid={`button-delete-${order.id}`}
                            >
                              <Trash className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center py-12 text-muted-foreground"
                    >
                      <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No orders yet. Create your first delivery order!</p>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Orders Cards - Mobile */}
        <div className="md:hidden space-y-3">
          {ordersLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-24 w-full" />
                </CardContent>
              </Card>
            ))
          ) : orders && orders.length > 0 ? (
            orders.map((order) => (
              <Card
                key={order.id}
                className="hover-elevate cursor-pointer"
                onClick={() => {
                  setSelectedOrder(order);
                  setDetailsDialogOpen(true);
                }}
                data-testid={`card-order-${order.id}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-semibold">
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(
                          new Date(order.createdAt),
                          "MMM dd, yyyy • HH:mm",
                        )}
                      </p>
                    </div>
                    <Badge variant={getStatusBadgeVariant(order.status)}>
                      {getStatusLabel(order.status)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <div>
                    <p className="font-medium">{order.customerName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatPhone(order.customerPhone)}
                    </p>
                  </div>

                  <div className="space-y-1 text-sm">
                    <div className="flex gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">
                        {order.pickupAddress}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <MapPin className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                      <span className="text-muted-foreground">
                        {order.dropoffAddress}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <User className="h-4 w-4" />
                      {getRiderName(order.riderId)}
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-primary">
                        {formatCurrency(order.deliveryFee)}
                      </p>
                      {isAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteOrder(order);
                          }}
                          data-testid={`button-delete-mobile-${order.id}`}
                        >
                          <Trash className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="text-center py-12 text-muted-foreground">
                <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No orders yet</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Order Details Dialog */}
        {selectedOrder && (
          <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between">
                  <span>Order {selectedOrder.orderNumber}</span>
                  <Badge variant={getStatusBadgeVariant(selectedOrder.status)}>
                    {getStatusLabel(selectedOrder.status)}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  Created {format(new Date(selectedOrder.createdAt), "PPp")}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-muted-foreground mb-1">
                        Customer
                      </p>
                      <p className="font-medium">
                        {selectedOrder.customerName}
                      </p>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {formatPhone(selectedOrder.customerPhone)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-muted-foreground mb-1">
                        Pickup Address
                      </p>
                      <p className="text-sm">{selectedOrder.pickupAddress}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-muted-foreground mb-1">
                        Package
                      </p>
                      <p className="text-sm">
                        {selectedOrder.packageDescription}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-muted-foreground mb-1">
                        Drop-off Address
                      </p>
                      <p className="text-sm">{selectedOrder.dropoffAddress}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t">
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground mb-1">
                      Delivery Fee
                    </p>
                    <p className="text-lg font-bold text-primary">
                      {formatCurrency(selectedOrder.deliveryFee)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground mb-1">
                      Payment Method
                    </p>
                    <p className="text-sm capitalize">
                      {selectedOrder.paymentMethod}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t">
                  <div>
                    <Label>Update Status</Label>
                    <Select
                      defaultValue={selectedOrder.status}
                      onValueChange={(value) => {
                        updateOrderMutation.mutate({
                          id: selectedOrder.id,
                          data: { status: value },
                        });
                      }}
                    >
                      <SelectTrigger data-testid="select-update-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="assigned">Assigned</SelectItem>
                        <SelectItem value="in_transit">In Transit</SelectItem>
                        <SelectItem value="delivered">Delivered</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Reassign Rider</Label>
                    <Select
                      defaultValue={selectedOrder.riderId || "unassigned"}
                      onValueChange={(value) => {
                        updateOrderMutation.mutate({
                          id: selectedOrder.id,
                          data: {
                            riderId: value === "unassigned" ? null : value,
                          },
                        });
                      }}
                    >
                      <SelectTrigger data-testid="select-reassign-rider">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {riders
                          ?.filter((r) => r.isActive)
                          .map((rider) => (
                            <SelectItem key={rider.id} value={rider.id}>
                              {rider.user.name} ({rider.bikePlate})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {isAdmin && (
                  <div className="pt-4 border-t flex justify-end">
                    <Button
                      variant="destructive"
                      onClick={() => handleDeleteOrder(selectedOrder)}
                      data-testid="button-delete-from-dialog"
                    >
                      <Trash className="h-4 w-4 mr-2" />
                      Delete Order
                    </Button>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}
