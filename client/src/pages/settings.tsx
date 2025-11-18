import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Users, Plus, Edit, Bike } from "lucide-react";
import type { Settings, Rider, User as UserType, InsertRider } from "@shared/schema";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [addRiderDialogOpen, setAddRiderDialogOpen] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);

  const { data: settings, isLoading: settingsLoading } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const { data: riders, isLoading: ridersLoading } = useQuery<(Rider & { user: UserType })[]>({
    queryKey: ["/api/riders"],
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<Settings>) => {
      return await apiRequest<Settings>("PATCH", "/api/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Settings updated",
        description: "Company settings have been saved",
      });
      setEditingSettings(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const toggleRiderStatusMutation = useMutation({
    mutationFn: async ({ riderId, isActive }: { riderId: string; isActive: boolean }) => {
      return await apiRequest<Rider>("PATCH", `/api/riders/${riderId}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/riders"] });
      toast({
        title: "Rider status updated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update rider",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const [settingsForm, setSettingsForm] = useState({
    companyName: settings?.companyName || "",
    baseLocation: settings?.baseLocation || "",
    defaultDeliveryFee: settings?.defaultDeliveryFee || 0,
  });

  const handleSettingsSave = () => {
    updateSettingsMutation.mutate(settingsForm);
  };

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container-fluid px-4 md:px-6 lg:px-8 py-6">
          <Card>
            <CardContent className="text-center py-12 text-muted-foreground">
              <p>Access denied. Admin privileges required.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container-fluid px-4 md:px-6 lg:px-8 py-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage company settings and riders</p>
        </div>

        <Tabs defaultValue="company" className="space-y-6">
          <TabsList>
            <TabsTrigger value="company" className="gap-2" data-testid="tab-company">
              <Building2 className="h-4 w-4" />
              Company Info
            </TabsTrigger>
            <TabsTrigger value="riders" className="gap-2" data-testid="tab-riders">
              <Users className="h-4 w-4" />
              Riders Management
            </TabsTrigger>
          </TabsList>

          {/* Company Info Tab */}
          <TabsContent value="company">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Company Information</CardTitle>
                    <CardDescription>Update your company details and default settings</CardDescription>
                  </div>
                  {!editingSettings && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setEditingSettings(true)}
                      data-testid="button-edit-settings"
                    >
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {settingsLoading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="companyName">Company Name</Label>
                      <Input
                        id="companyName"
                        value={settingsForm.companyName}
                        onChange={(e) => setSettingsForm({ ...settingsForm, companyName: e.target.value })}
                        disabled={!editingSettings}
                        data-testid="input-company-name"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="baseLocation">Base Location</Label>
                      <Input
                        id="baseLocation"
                        value={settingsForm.baseLocation}
                        onChange={(e) => setSettingsForm({ ...settingsForm, baseLocation: e.target.value })}
                        disabled={!editingSettings}
                        data-testid="input-base-location"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="defaultFee">Default Delivery Fee (₦)</Label>
                      <Input
                        id="defaultFee"
                        type="number"
                        value={settingsForm.defaultDeliveryFee}
                        onChange={(e) => setSettingsForm({ ...settingsForm, defaultDeliveryFee: Number(e.target.value) })}
                        disabled={!editingSettings}
                        data-testid="input-default-fee"
                      />
                      <p className="text-xs text-muted-foreground">
                        Suggested fee when creating new orders
                      </p>
                    </div>

                    {editingSettings && (
                      <div className="flex gap-2 pt-2">
                        <Button 
                          onClick={handleSettingsSave}
                          disabled={updateSettingsMutation.isPending}
                          data-testid="button-save-settings"
                        >
                          {updateSettingsMutation.isPending ? "Saving..." : "Save Changes"}
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={() => {
                            setEditingSettings(false);
                            setSettingsForm({
                              companyName: settings?.companyName || "",
                              baseLocation: settings?.baseLocation || "",
                              defaultDeliveryFee: settings?.defaultDeliveryFee || 0,
                            });
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Riders Management Tab */}
          <TabsContent value="riders">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Riders Management</CardTitle>
                    <CardDescription>Manage your delivery riders and their status</CardDescription>
                  </div>
                  <Dialog open={addRiderDialogOpen} onOpenChange={setAddRiderDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="gap-2" data-testid="button-add-rider">
                        <Plus className="h-4 w-4" />
                        Add Rider
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New Rider</DialogTitle>
                        <DialogDescription>
                          Create a new rider account
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                          Rider account creation is managed through the backend. Contact system administrator.
                        </p>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {ridersLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Bike Plate</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Active</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {riders && riders.length > 0 ? (
                        riders.map((rider) => (
                          <TableRow key={rider.id} data-testid={`row-rider-${rider.id}`}>
                            <TableCell className="font-medium">{rider.user.name}</TableCell>
                            <TableCell>{rider.phone}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="gap-1 font-mono">
                                <Bike className="h-3 w-3" />
                                {rider.bikePlate}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={rider.status === "online" ? "default" : "outline"}>
                                {rider.status.replace("_", " ")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Switch
                                checked={rider.isActive}
                                onCheckedChange={(checked) => {
                                  toggleRiderStatusMutation.mutate({
                                    riderId: rider.id,
                                    isActive: checked,
                                  });
                                }}
                                data-testid={`switch-rider-active-${rider.id}`}
                              />
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No riders yet
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
