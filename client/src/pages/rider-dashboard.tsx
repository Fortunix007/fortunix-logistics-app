import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Navbar } from "@/components/navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useRef } from "react";
import { 
  Package, 
  MapPin, 
  Phone, 
  CheckCircle, 
  TruckIcon,
  Navigation,
  Camera,
  Send,
  MapPinned,
  Clock,
  User
} from "lucide-react";
import type { Order, DeliveryStatus, DeliveryProof } from "@shared/schema";
import { STATUS_DISPLAY_NAMES, VALID_STATUS_TRANSITIONS } from "@shared/schema";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function RiderDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isProofDialogOpen, setIsProofDialogOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [proofNotes, setProofNotes] = useState("");
  const [proofPhoto, setProofPhoto] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLocationUpdating, setIsLocationUpdating] = useState(false);

  const { data: orders, isLoading } = useQuery<Order[]>({
    queryKey: ["/api/orders/my-deliveries"],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: DeliveryStatus }) => {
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

  const submitProofMutation = useMutation({
    mutationFn: async ({ orderId, proof }: { orderId: string; proof: Partial<DeliveryProof> }) => {
      return await apiRequest<Order>("POST", `/api/orders/${orderId}/proof`, proof);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/my-deliveries"] });
      toast({
        title: "Delivery completed",
        description: "Proof of delivery submitted successfully",
      });
      setIsProofDialogOpen(false);
      resetProofForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to submit proof",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateLocationMutation = useMutation({
    mutationFn: async (location: { lat: number; lng: number }) => {
      return await apiRequest("POST", `/api/riders/location`, location);
    },
    onSuccess: () => {
      setIsLocationUpdating(false);
    },
    onError: (error: Error) => {
      setIsLocationUpdating(false);
      toast({
        title: "Location update failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    const updateLocation = () => {
      if (navigator.geolocation) {
        setIsLocationUpdating(true);
        navigator.geolocation.getCurrentPosition(
          (position) => {
            updateLocationMutation.mutate({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            });
          },
          (error) => {
            console.log("Geolocation error:", error.message);
            setIsLocationUpdating(false);
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      }
    };

    updateLocation();
    const interval = setInterval(updateLocation, 60000);
    return () => clearInterval(interval);
  }, []);

  const resetProofForm = () => {
    setRecipientName("");
    setProofNotes("");
    setProofPhoto(null);
    setSelectedOrderId(null);
  };

  const handlePhotoCapture = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitProof = () => {
    if (!selectedOrderId || !recipientName.trim()) {
      toast({
        title: "Missing information",
        description: "Please enter recipient name",
        variant: "destructive",
      });
      return;
    }

    submitProofMutation.mutate({
      orderId: selectedOrderId,
      proof: {
        recipientName: recipientName.trim(),
        photoUrl: proofPhoto,
        notes: proofNotes.trim() || null,
        capturedAt: new Date().toISOString(),
        signatureData: null,
      },
    });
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

  const getStatusBadgeVariant = (status: DeliveryStatus): "default" | "secondary" | "outline" | "destructive" => {
    switch (status) {
      case "delivered": return "default";
      case "in_transit": 
      case "near_destination": return "secondary";
      case "cancelled": return "destructive";
      default: return "outline";
    }
  };

  const getNextStatusForRider = (currentStatus: DeliveryStatus): DeliveryStatus | null => {
    const transitions = VALID_STATUS_TRANSITIONS[currentStatus];
    const riderAllowedStatuses: DeliveryStatus[] = [
      "en_route_pickup", "collected", "in_transit", "near_destination", "delivered"
    ];
    for (const status of transitions) {
      if (riderAllowedStatuses.includes(status)) {
        return status;
      }
    }
    return null;
  };

  const getActionLabel = (currentStatus: DeliveryStatus): string => {
    switch (currentStatus) {
      case "driver_assigned": return "Start Pickup";
      case "en_route_pickup": return "Mark Collected";
      case "collected": return "Start Delivery";
      case "in_transit": return "Near Destination";
      case "near_destination": return "Complete Delivery";
      default: return "";
    }
  };

  const canUpdateStatus = (status: DeliveryStatus) => {
    return ["driver_assigned", "en_route_pickup", "collected", "in_transit", "near_destination"].includes(status);
  };

  const isActiveStatus = (status: DeliveryStatus) => {
    return ["driver_assigned", "en_route_pickup", "collected", "in_transit", "near_destination"].includes(status);
  };

  const handleStatusUpdate = (order: Order) => {
    if (order.status === "near_destination") {
      setSelectedOrderId(order.id);
      setIsProofDialogOpen(true);
    } else {
      const nextStatus = getNextStatusForRider(order.status);
      if (nextStatus) {
        updateStatusMutation.mutate({
          orderId: order.id,
          status: nextStatus,
        });
      }
    }
  };

  const activeOrders = orders?.filter(o => isActiveStatus(o.status)) || [];
  const completedOrders = orders?.filter(o => o.status === "delivered") || [];

  return (
    <div className="min-h-screen bg-[#001F4D] text-white">
      <Navbar />
      
      <div className="container-fluid px-4 md:px-6 lg:px-8 py-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">My Deliveries</h1>
              <p className="text-blue-200 mt-1">Welcome back, {user?.name}</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-blue-300">
              <MapPinned className={`h-4 w-4 ${isLocationUpdating ? 'animate-pulse text-[#FF8B00]' : ''}`} />
              GPS {isLocationUpdating ? 'updating...' : 'active'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <Card className="bg-[#1F2A5C] border-blue-900">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-blue-200 flex items-center gap-2">
                <TruckIcon className="h-4 w-4" />
                Active
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white" data-testid="text-active-deliveries">
                {activeOrders.length}
              </div>
              <p className="text-xs text-blue-200 mt-1">deliveries</p>
            </CardContent>
          </Card>

          <Card className="bg-[#1F2A5C] border-blue-900">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-blue-200 flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Completed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-400" data-testid="text-completed-deliveries">
                {completedOrders.length}
              </div>
              <p className="text-xs text-blue-200 mt-1">today</p>
            </CardContent>
          </Card>
        </div>

        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <TruckIcon className="h-5 w-5" />
            Active Deliveries
          </h2>
          
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Card key={i} className="bg-[#1F2A5C] border-blue-900">
                  <CardContent className="p-4">
                    <Skeleton className="h-32 w-full bg-blue-900" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : activeOrders.length > 0 ? (
            <div className="space-y-3">
              {activeOrders.map((order) => (
                <Card key={order.id} className="bg-[#1F2A5C] border-blue-900 border-l-4 border-l-[#FF8B00]" data-testid={`card-delivery-${order.id}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-semibold text-white">{order.orderNumber}</p>
                        <p className="text-xs text-blue-300">
                          {format(new Date(order.createdAt), "MMM dd, yyyy • HH:mm")}
                        </p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(order.status)}>
                        {STATUS_DISPLAY_NAMES[order.status]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-3 bg-[#0E1A39] rounded-md space-y-2">
                      <div>
                        <p className="text-xs text-blue-300 mb-0.5">Pickup Contact</p>
                        <p className="font-medium text-white">{order.pickupContact.name}</p>
                        <a 
                          href={`tel:${order.pickupContact.phone}`} 
                          className="text-sm text-[#FF8B00] flex items-center gap-1 hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          {formatPhone(order.pickupContact.phone)}
                        </a>
                      </div>
                      <div className="border-t border-blue-800 pt-2">
                        <p className="text-xs text-blue-300 mb-0.5">Dropoff Contact</p>
                        <p className="font-medium text-white">{order.dropoffContact.name}</p>
                        <a 
                          href={`tel:${order.dropoffContact.phone}`} 
                          className="text-sm text-[#FF8B00] flex items-center gap-1 hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          {formatPhone(order.dropoffContact.phone)}
                        </a>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <MapPin className="h-4 w-4 text-blue-300 shrink-0 mt-1" />
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-blue-200 mb-0.5">PICKUP</p>
                          <p className="text-sm text-white">{order.pickupAddress}</p>
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <Navigation className="h-4 w-4 text-[#FF8B00] shrink-0 mt-1" />
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-blue-200 mb-0.5">DROP-OFF</p>
                          <p className="text-sm text-white">{order.dropoffAddress}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-blue-900">
                      <div>
                        <p className="text-xs text-blue-200">Package</p>
                        <p className="text-sm font-medium text-white">{order.packageDescription}</p>
                        <p className="text-xs text-blue-300 capitalize">{order.packageSize} • {order.serviceType}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-blue-200">Fee</p>
                        <p className="text-lg font-bold text-[#FF8B00]">{formatCurrency(order.deliveryFee)}</p>
                      </div>
                    </div>

                    {canUpdateStatus(order.status) && (
                      <Button 
                        className="w-full bg-[#003B95] hover:bg-[#002F75] text-white"
                        onClick={() => handleStatusUpdate(order)}
                        disabled={updateStatusMutation.isPending}
                        data-testid={`button-update-status-${order.id}`}
                      >
                        {updateStatusMutation.isPending ? (
                          "Updating..."
                        ) : order.status === "near_destination" ? (
                          <>
                            <Camera className="h-4 w-4 mr-2" />
                            Complete Delivery
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-2" />
                            {getActionLabel(order.status)}
                          </>
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="bg-[#1F2A5C] border-blue-900">
              <CardContent className="text-center py-12 text-blue-200">
                <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No active deliveries</p>
                <p className="text-sm mt-1">New orders will appear here</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <CheckCircle className="h-5 w-5" />
            Completed Today
          </h2>
          
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Card key={i} className="bg-[#1F2A5C] border-blue-900">
                  <CardContent className="p-4">
                    <Skeleton className="h-24 w-full bg-blue-900" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : completedOrders.length > 0 ? (
            <div className="space-y-3">
              {completedOrders.map((order) => (
                <Card key={order.id} className="bg-[#1F2A5C] border-blue-900 opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <p className="font-mono text-sm font-semibold text-white">{order.orderNumber}</p>
                          <Badge variant="default" className="gap-1 bg-green-600">
                            <CheckCircle className="h-3 w-3" />
                            Delivered
                          </Badge>
                        </div>
                        <p className="text-sm text-white">{order.dropoffContact.name}</p>
                        <p className="text-xs text-blue-300">
                          {order.dropoffAddress.split(",")[0]}
                        </p>
                        {order.deliveryProof && (
                          <div className="flex items-center gap-1 text-xs text-green-400 mt-1">
                            <User className="h-3 w-3" />
                            Received by: {order.deliveryProof.recipientName}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#FF8B00]">{formatCurrency(order.deliveryFee)}</p>
                        <p className="text-xs text-blue-300 flex items-center gap-1 justify-end">
                          <Clock className="h-3 w-3" />
                          {order.deliveredAt && format(new Date(order.deliveredAt), "HH:mm")}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="bg-[#1F2A5C] border-blue-900">
              <CardContent className="text-center py-8 text-blue-200">
                <p className="text-sm">No completed deliveries today</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={isProofDialogOpen} onOpenChange={setIsProofDialogOpen}>
        <DialogContent className="bg-[#1F2A5C] border-blue-900 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Complete Delivery</DialogTitle>
            <DialogDescription className="text-blue-200">
              Capture proof of delivery to complete this order
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 mt-4">
            <div>
              <label className="text-sm font-medium text-blue-200 mb-2 block">
                Recipient Name *
              </label>
              <Input
                placeholder="Name of person receiving package"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="bg-[#0E1A39] border-blue-800 text-white placeholder:text-blue-400"
                data-testid="input-recipient-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-blue-200 mb-2 block">
                Photo Proof (Optional)
              </label>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                ref={fileInputRef}
                onChange={handlePhotoCapture}
                className="hidden"
              />
              {proofPhoto ? (
                <div className="relative">
                  <img 
                    src={proofPhoto} 
                    alt="Delivery proof" 
                    className="w-full h-48 object-cover rounded-md"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute bottom-2 right-2"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Retake
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full h-32 border-dashed border-blue-700 hover:bg-[#0E1A39]"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="button-capture-photo"
                >
                  <Camera className="h-8 w-8 text-blue-400" />
                  <span className="ml-2 text-blue-300">Take Photo</span>
                </Button>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-blue-200 mb-2 block">
                Notes (Optional)
              </label>
              <Input
                placeholder="Any delivery notes..."
                value={proofNotes}
                onChange={(e) => setProofNotes(e.target.value)}
                className="bg-[#0E1A39] border-blue-800 text-white placeholder:text-blue-400"
                data-testid="input-proof-notes"
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setIsProofDialogOpen(false);
                  resetProofForm();
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-green-600 hover:bg-green-700"
                onClick={handleSubmitProof}
                disabled={submitProofMutation.isPending || !recipientName.trim()}
                data-testid="button-submit-proof"
              >
                {submitProofMutation.isPending ? "Submitting..." : "Complete Delivery"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
