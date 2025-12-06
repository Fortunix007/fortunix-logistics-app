import { useState, useMemo } from "react";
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
  Filter,
  X,
  Search,
  Clock,
  AlertCircle,
} from "lucide-react";
import {
  type Order,
  type Rider,
  type User as UserType,
  type DeliveryStatus,
  STATUS_DISPLAY_NAMES,
  VALID_STATUS_TRANSITIONS,
} from "@shared/schema";
import { format } from "date-fns";

interface CreateOrderFormData {
  pickupContactName: string;
  pickupContactPhone: string;
  pickupAddress: string;
  dropoffContactName: string;
  dropoffContactPhone: string;
  dropoffAddress: string;
  packageDescription: string;
  packageSize: string;
  serviceType: string;
  paymentMethod: string;
  riderId: string | null;
}

export default function Orders() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DeliveryStatus>("all");
  const [riderFilter, setRiderFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "cash" | "transfer" | "pos">("all");

  const [formData, setFormData] = useState<CreateOrderFormData>({
    pickupContactName: "",
    pickupContactPhone: "",
    pickupAddress: "",
    dropoffContactName: "",
    dropoffContactPhone: "",
    dropoffAddress: "",
    packageDescription: "",
    packageSize: "small",
    serviceType: "standard",
    paymentMethod: "cash",
    riderId: null,
  });

  const { data: orders, isLoading: ordersLoading } = useQuery<Order[]>({
    queryKey: ["/api/orders"],
  });

  const { data: riders } = useQuery<(Rider & { user: UserType })[]>({
    queryKey: ["/api/riders"],
  });

  const createOrderMutation = useMutation({
    mutationFn: async (data: CreateOrderFormData) => {
      const payload = {
        pickupContact: {
          name: data.pickupContactName,
          phone: data.pickupContactPhone,
        },
        pickupAddress: data.pickupAddress,
        dropoffContact: {
          name: data.dropoffContactName,
          phone: data.dropoffContactPhone,
        },
        dropoffAddress: data.dropoffAddress,
        packageDescription: data.packageDescription,
        packageSize: data.packageSize,
        serviceType: data.serviceType,
        paymentMethod: data.paymentMethod,
        riderId: data.riderId,
      };
      return await apiRequest<Order>("POST", "/api/orders", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activity"] });
      toast({
        title: "Order created",
        description: "Delivery order has been created successfully",
      });
      setCreateDialogOpen(false);
      resetForm();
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
    mutationFn: async ({ id, data }: { id: string; data: { status?: string; riderId?: string | null } }) => {
      return await apiRequest<Order>("PATCH", `/api/orders/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activity"] });
      toast({
        title: "Order updated",
        description: "Order has been updated",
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
      return await apiRequest<{ success: boolean; message?: string }>("DELETE", `/api/orders/${id}`);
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

  const resetForm = () => {
    setFormData({
      pickupContactName: "",
      pickupContactPhone: "",
      pickupAddress: "",
      dropoffContactName: "",
      dropoffContactPhone: "",
      dropoffAddress: "",
      packageDescription: "",
      packageSize: "small",
      serviceType: "standard",
      paymentMethod: "cash",
      riderId: null,
    });
  };

  const handleDeleteOrder = (order: Order) => {
    const confirmed = window.confirm(`Are you sure you want to delete order ${order.orderNumber}?`);
    if (!confirmed) return;
    deleteOrderMutation.mutate(order.id);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.pickupContactName || !formData.pickupContactPhone || !formData.pickupAddress ||
        !formData.dropoffContactName || !formData.dropoffContactPhone || !formData.dropoffAddress ||
        !formData.packageDescription) {
      toast({
        title: "Missing fields",
        description: "Please fill all required fields",
        variant: "destructive",
      });
      return;
    }
    createOrderMutation.mutate(formData);
  };

  const getStatusBadgeVariant = (status: DeliveryStatus): "default" | "secondary" | "outline" | "destructive" => {
    switch (status) {
      case "delivered": return "default";
      case "in_transit":
      case "near_destination": return "secondary";
      case "cancelled": return "destructive";
      case "pending_assignment":
      case "on_hold": return "outline";
      default: return "outline";
    }
  };

  const formatCurrency = (amount: number) => `₦${amount.toLocaleString()}`;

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

  const getValidNextStatuses = (currentStatus: DeliveryStatus): DeliveryStatus[] => {
    return VALID_STATUS_TRANSITIONS[currentStatus] || [];
  };

  const isAdmin = user?.role === "admin";

  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    const term = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (term) {
        const riderName = getRiderName(order.riderId);
        const haystack = (
          order.pickupContact.name + " " +
          order.pickupContact.phone + " " +
          order.dropoffContact.name + " " +
          order.dropoffContact.phone + " " +
          order.pickupAddress + " " +
          order.dropoffAddress + " " +
          order.orderNumber + " " +
          riderName
        ).toLowerCase().trim();
        if (!haystack.includes(term)) return false;
      }
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (paymentFilter !== "all" && order.paymentMethod !== paymentFilter) return false;
      if (riderFilter === "unassigned" && order.riderId !== null) return false;
      if (riderFilter !== "all" && riderFilter !== "unassigned" && order.riderId !== riderFilter) return false;
      return true;
    });
  }, [orders, searchTerm, statusFilter, riderFilter, paymentFilter, riders]);

  const pendingAssignmentOrders = orders?.filter(o => o.status === "pending_assignment" || o.status === "on_hold") || [];
  const totalOrders = orders?.length ?? 0;
  const visibleOrders = filteredOrders.length;

  return (
    <div className="min-h-screen bg-[#001F4D] text-white">
      <Navbar />
      <div className="container mx-auto px-4 py-6 md:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight">Orders</h1>
            <p className="text-blue-200 mt-1">
              Manage delivery orders
              {totalOrders > 0 && (
                <span className="ml-2 text-xs rounded-full bg-blue-900/60 px-2 py-0.5">
                  Showing {visibleOrders}/{totalOrders}
                </span>
              )}
            </p>
          </div>

          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-[#003B95] hover:bg-[#002F75] text-white px-5 py-2 rounded-lg shadow-md" data-testid="button-new-order">
                <Plus className="h-4 w-4" />
                New Order
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-[#1F2A5C] text-white border border-blue-900">
              <DialogHeader>
                <DialogTitle>Create Delivery Order</DialogTitle>
                <DialogDescription className="text-blue-200">
                  Enter the delivery details below
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-4">
                    <h3 className="font-semibold text-sm text-blue-200 flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Pickup Details
                    </h3>
                    <div>
                      <Label className="text-blue-200">Pickup Name *</Label>
                      <Input
                        value={formData.pickupContactName}
                        onChange={(e) => setFormData({...formData, pickupContactName: e.target.value})}
                        className="bg-[#0E1A39] border-blue-900 text-white mt-1"
                        data-testid="input-pickup-name"
                      />
                    </div>
                    <div>
                      <Label className="text-blue-200">Pickup Phone *</Label>
                      <Input
                        placeholder="0803 XXX XXXX"
                        value={formData.pickupContactPhone}
                        onChange={(e) => setFormData({...formData, pickupContactPhone: e.target.value})}
                        className="bg-[#0E1A39] border-blue-900 text-white mt-1"
                        data-testid="input-pickup-phone"
                      />
                    </div>
                    <div>
                      <Label className="text-blue-200">Pickup Address *</Label>
                      <Textarea
                        placeholder="Full pickup address in Lagos"
                        value={formData.pickupAddress}
                        onChange={(e) => setFormData({...formData, pickupAddress: e.target.value})}
                        className="min-h-20 bg-[#0E1A39] border-blue-900 text-white mt-1"
                        data-testid="input-pickup-address"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="font-semibold text-sm text-blue-200 flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Dropoff Details
                    </h3>
                    <div>
                      <Label className="text-blue-200">Dropoff Name *</Label>
                      <Input
                        value={formData.dropoffContactName}
                        onChange={(e) => setFormData({...formData, dropoffContactName: e.target.value})}
                        className="bg-[#0E1A39] border-blue-900 text-white mt-1"
                        data-testid="input-dropoff-name"
                      />
                    </div>
                    <div>
                      <Label className="text-blue-200">Dropoff Phone *</Label>
                      <Input
                        placeholder="0803 XXX XXXX"
                        value={formData.dropoffContactPhone}
                        onChange={(e) => setFormData({...formData, dropoffContactPhone: e.target.value})}
                        className="bg-[#0E1A39] border-blue-900 text-white mt-1"
                        data-testid="input-dropoff-phone"
                      />
                    </div>
                    <div>
                      <Label className="text-blue-200">Dropoff Address *</Label>
                      <Textarea
                        placeholder="Full delivery address in Lagos"
                        value={formData.dropoffAddress}
                        onChange={(e) => setFormData({...formData, dropoffAddress: e.target.value})}
                        className="min-h-20 bg-[#0E1A39] border-blue-900 text-white mt-1"
                        data-testid="input-dropoff-address"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-blue-900">
                  <div>
                    <Label className="text-blue-200">Package Description *</Label>
                    <Input
                      placeholder="e.g., Documents, Electronics"
                      value={formData.packageDescription}
                      onChange={(e) => setFormData({...formData, packageDescription: e.target.value})}
                      className="bg-[#0E1A39] border-blue-900 text-white mt-1"
                      data-testid="input-package-description"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-blue-200">Package Size</Label>
                      <Select value={formData.packageSize} onValueChange={(v) => setFormData({...formData, packageSize: v})}>
                        <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white mt-1" data-testid="select-package-size">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                          <SelectItem value="small">Small</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="large">Large</SelectItem>
                          <SelectItem value="extra_large">Extra Large</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-blue-200">Service Type</Label>
                      <Select value={formData.serviceType} onValueChange={(v) => setFormData({...formData, serviceType: v})}>
                        <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white mt-1" data-testid="select-service-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                          <SelectItem value="standard">Standard</SelectItem>
                          <SelectItem value="express">Express</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-blue-200">Payment Method</Label>
                    <Select value={formData.paymentMethod} onValueChange={(v) => setFormData({...formData, paymentMethod: v})}>
                      <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white mt-1" data-testid="select-payment-method">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="transfer">Transfer</SelectItem>
                        <SelectItem value="pos">POS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-blue-200">Assign Rider</Label>
                    <Select 
                      value={formData.riderId || "unassigned"} 
                      onValueChange={(v) => setFormData({...formData, riderId: v === "unassigned" ? null : v})}
                    >
                      <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white mt-1" data-testid="select-rider">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {riders?.filter((r) => r.isActive).map((rider) => (
                          <SelectItem key={rider.id} value={rider.id}>
                            {rider.user.name} ({rider.bikePlate})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="submit"
                    disabled={createOrderMutation.isPending}
                    className="bg-[#003B95] hover:bg-[#002F75] text-white px-6"
                    data-testid="button-submit-order"
                  >
                    {createOrderMutation.isPending ? "Creating..." : "Create Order"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {pendingAssignmentOrders.length > 0 && (
          <Card className="bg-[#FF8B00]/10 border-[#FF8B00] mb-6" data-testid="banner-assignment-queue">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-5 w-5 text-[#FF8B00]" />
                <div>
                  <p className="font-semibold text-[#FF8B00]" data-testid="text-pending-count">
                    {pendingAssignmentOrders.length} order{pendingAssignmentOrders.length > 1 ? 's' : ''} awaiting assignment
                  </p>
                  <p className="text-sm text-blue-200">
                    Click on an order to assign a rider
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mb-6 space-y-3">
          <div className="flex flex-col md:flex-row gap-3 md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-300" />
              <Input
                placeholder="Search by name, phone, route, rider or order #"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-[#0E1A39] border-blue-900 text-white placeholder:text-blue-300/70"
                data-testid="input-search"
              />
            </div>
            {(searchTerm || statusFilter !== "all" || riderFilter !== "all" || paymentFilter !== "all") && (
              <Button
                variant="outline"
                size="sm"
                className="border-blue-900 text-blue-200 hover:bg-blue-900/40"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                  setRiderFilter("all");
                  setPaymentFilter("all");
                }}
              >
                <X className="h-4 w-4 mr-1" />
                Clear filters
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs text-blue-200 flex items-center gap-1 mb-1">
                <Filter className="h-3 w-3" />
                Status
              </Label>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
                <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white h-9" data-testid="select-status-filter">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending_assignment">Pending Assignment</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="driver_assigned">Driver Assigned</SelectItem>
                  <SelectItem value="en_route_pickup">En Route to Pickup</SelectItem>
                  <SelectItem value="collected">Collected</SelectItem>
                  <SelectItem value="in_transit">In Transit</SelectItem>
                  <SelectItem value="near_destination">Near Destination</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-blue-200 flex items-center gap-1 mb-1">
                <User className="h-3 w-3" />
                Rider
              </Label>
              <Select value={riderFilter} onValueChange={(v) => setRiderFilter(v)}>
                <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white h-9" data-testid="select-rider-filter">
                  <SelectValue placeholder="All riders" />
                </SelectTrigger>
                <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {riders?.map((rider) => (
                    <SelectItem key={rider.id} value={rider.id}>
                      {rider.user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-blue-200 flex items-center gap-1 mb-1">
                <Package className="h-3 w-3" />
                Payment
              </Label>
              <Select value={paymentFilter} onValueChange={(v) => setPaymentFilter(v as typeof paymentFilter)}>
                <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white h-9" data-testid="select-payment-filter">
                  <SelectValue placeholder="All payments" />
                </SelectTrigger>
                <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="transfer">Transfer</SelectItem>
                  <SelectItem value="pos">POS</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <Card className="hidden md:block bg-[#1F2A5C] border border-blue-900 text-white shadow-lg">
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-[#0E1A39] text-blue-200">
                <TableRow>
                  <TableHead className="w-24">Order #</TableHead>
                  <TableHead className="w-32">Date/Time</TableHead>
                  <TableHead>Pickup</TableHead>
                  <TableHead>Dropoff</TableHead>
                  <TableHead>Rider</TableHead>
                  <TableHead className="w-24">Fee</TableHead>
                  <TableHead className="w-32">Status</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordersLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8}>
                        <Skeleton className="h-12 w-full bg-blue-900" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredOrders.length > 0 ? (
                  filteredOrders.map((order) => (
                    <TableRow
                      key={order.id}
                      className="hover:bg-blue-900/40 cursor-pointer transition"
                      onClick={() => {
                        setSelectedOrder(order);
                        setDetailsDialogOpen(true);
                      }}
                      data-testid={`row-order-${order.id}`}
                    >
                      <TableCell className="font-mono text-sm text-blue-100">{order.orderNumber}</TableCell>
                      <TableCell className="text-sm text-blue-200">
                        {format(new Date(order.createdAt), "MMM dd, HH:mm")}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm text-white">{order.pickupContact.name}</p>
                          <p className="text-xs text-blue-300">{order.pickupAddress.split(",")[0]}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm text-white">{order.dropoffContact.name}</p>
                          <p className="text-xs text-blue-300">{order.dropoffAddress.split(",")[0]}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-white">{getRiderName(order.riderId)}</TableCell>
                      <TableCell className="font-semibold text-sm text-blue-100">{formatCurrency(order.deliveryFee)}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadgeVariant(order.status)}>
                          {STATUS_DISPLAY_NAMES[order.status]}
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
                            className="text-blue-200 hover:text-white"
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
                              className="text-red-400 hover:text-red-200"
                              data-testid={`button-delete-${order.id}`}
                            >
                              <Trash className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-blue-200">
                      <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No orders match your filters.</p>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="md:hidden space-y-3">
          {ordersLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="bg-[#1F2A5C] border-blue-900">
                <CardContent className="p-4">
                  <Skeleton className="h-24 w-full bg-blue-900" />
                </CardContent>
              </Card>
            ))
          ) : filteredOrders.length > 0 ? (
            filteredOrders.map((order) => (
              <Card
                key={order.id}
                className="bg-[#1F2A5C] border-blue-900 shadow-md hover:bg-blue-900/30 cursor-pointer transition"
                onClick={() => {
                  setSelectedOrder(order);
                  setDetailsDialogOpen(true);
                }}
                data-testid={`card-order-${order.id}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-semibold text-blue-100">{order.orderNumber}</p>
                      <p className="text-xs text-blue-300">
                        {format(new Date(order.createdAt), "MMM dd, yyyy • HH:mm")}
                      </p>
                    </div>
                    <Badge variant={getStatusBadgeVariant(order.status)}>
                      {STATUS_DISPLAY_NAMES[order.status]}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-xs text-blue-400">Pickup</p>
                      <p className="font-medium text-white">{order.pickupContact.name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-blue-400">Dropoff</p>
                      <p className="font-medium text-white">{order.dropoffContact.name}</p>
                    </div>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div className="flex gap-2">
                      <MapPin className="h-4 w-4 text-blue-300 shrink-0 mt-0.5" />
                      <span className="text-blue-100">{order.pickupAddress}</span>
                    </div>
                    <div className="flex gap-2">
                      <ArrowRight className="h-4 w-4 text-[#FF8B00] shrink-0 mt-0.5" />
                      <span className="text-blue-100">{order.dropoffAddress}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-blue-900">
                    <div className="flex items-center gap-2 text-sm text-blue-200">
                      <User className="h-4 w-4" />
                      {getRiderName(order.riderId)}
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-blue-100">{formatCurrency(order.deliveryFee)}</p>
                      {isAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-500 text-red-300 hover:bg-red-500/20"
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
            <Card className="bg-[#1F2A5C] border-blue-900">
              <CardContent className="text-center py-12 text-blue-200">
                <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No orders match your filters.</p>
              </CardContent>
            </Card>
          )}
        </div>

        {selectedOrder && (
          <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
            <DialogContent className="max-w-2xl bg-[#1F2A5C] text-white border border-blue-900">
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2 flex-wrap">
                  <span>Order {selectedOrder.orderNumber}</span>
                  <Badge variant={getStatusBadgeVariant(selectedOrder.status)}>
                    {STATUS_DISPLAY_NAMES[selectedOrder.status]}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-blue-200">
                  Created {format(new Date(selectedOrder.createdAt), "PPp")}
                  {selectedOrder.trackingCode && (
                    <span className="ml-2">• Tracking: {selectedOrder.trackingCode}</span>
                  )}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="p-3 bg-[#0E1A39] rounded-md">
                      <p className="text-sm font-semibold text-blue-200 mb-1">Pickup Contact</p>
                      <p className="font-medium">{selectedOrder.pickupContact.name}</p>
                      <a href={`tel:${selectedOrder.pickupContact.phone}`} className="text-sm text-[#FF8B00] flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {formatPhone(selectedOrder.pickupContact.phone)}
                      </a>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-blue-200 mb-1">Pickup Address</p>
                      <p className="text-sm">{selectedOrder.pickupAddress}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3 bg-[#0E1A39] rounded-md">
                      <p className="text-sm font-semibold text-blue-200 mb-1">Dropoff Contact</p>
                      <p className="font-medium">{selectedOrder.dropoffContact.name}</p>
                      <a href={`tel:${selectedOrder.dropoffContact.phone}`} className="text-sm text-[#FF8B00] flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {formatPhone(selectedOrder.dropoffContact.phone)}
                      </a>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-blue-200 mb-1">Dropoff Address</p>
                      <p className="text-sm">{selectedOrder.dropoffAddress}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-blue-900">
                  <div>
                    <p className="text-sm font-semibold text-blue-200 mb-1">Package</p>
                    <p className="text-sm">{selectedOrder.packageDescription}</p>
                    <p className="text-xs text-blue-300 capitalize">{selectedOrder.packageSize} • {selectedOrder.serviceType}</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-blue-200 mb-1">Fee</p>
                    <p className="text-lg font-bold text-[#FF8B00]">{formatCurrency(selectedOrder.deliveryFee)}</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-blue-200 mb-1">Payment</p>
                    <p className="text-sm capitalize">{selectedOrder.paymentMethod}</p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-blue-200 mb-1">Rider</p>
                    <p className="text-sm">{getRiderName(selectedOrder.riderId)}</p>
                  </div>
                </div>

                {selectedOrder.deliveryProof && (
                  <div className="pt-2 border-t border-blue-900">
                    <p className="text-sm font-semibold text-blue-200 mb-2">Delivery Proof</p>
                    <div className="p-3 bg-green-900/20 border border-green-700 rounded-md">
                      <p className="text-sm text-green-300">
                        Received by: {selectedOrder.deliveryProof.recipientName}
                      </p>
                      {selectedOrder.deliveryProof.notes && (
                        <p className="text-xs text-blue-300 mt-1">{selectedOrder.deliveryProof.notes}</p>
                      )}
                      <p className="text-xs text-blue-400 mt-1 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(selectedOrder.deliveryProof.capturedAt), "PPp")}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-blue-900">
                  <div>
                    <Label className="text-blue-200">Update Status</Label>
                    <Select
                      value={selectedOrder.status}
                      onValueChange={(value) => {
                        updateOrderMutation.mutate({
                          id: selectedOrder.id,
                          data: { status: value },
                        });
                      }}
                    >
                      <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white mt-1" data-testid="select-update-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                        <SelectItem value={selectedOrder.status}>
                          {STATUS_DISPLAY_NAMES[selectedOrder.status]} (current)
                        </SelectItem>
                        {getValidNextStatuses(selectedOrder.status).map((status) => (
                          <SelectItem key={status} value={status}>
                            {STATUS_DISPLAY_NAMES[status]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-blue-200">Reassign Rider</Label>
                    <Select
                      value={selectedOrder.riderId || "unassigned"}
                      onValueChange={(value) => {
                        updateOrderMutation.mutate({
                          id: selectedOrder.id,
                          data: { riderId: value === "unassigned" ? null : value },
                        });
                      }}
                    >
                      <SelectTrigger className="bg-[#0E1A39] border-blue-900 text-white mt-1" data-testid="select-reassign-rider">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1F2A5C] text-white border-blue-900">
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {riders?.filter((r) => r.isActive).map((rider) => (
                          <SelectItem key={rider.id} value={rider.id}>
                            {rider.user.name} ({rider.bikePlate})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {isAdmin && (
                  <div className="pt-4 border-t border-blue-900 flex justify-end">
                    <Button
                      variant="destructive"
                      onClick={() => handleDeleteOrder(selectedOrder)}
                      className="bg-red-600 hover:bg-red-700"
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
