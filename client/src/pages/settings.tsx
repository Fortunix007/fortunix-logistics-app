import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, Users, Plus, Edit, Bike } from "lucide-react";
import type { Settings, Rider, User as UserType } from "@shared/schema";
import { useForm } from "react-hook-form";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [addRiderDialogOpen, setAddRiderDialogOpen] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);

  const { data: settings, isLoading: settingsLoading } = useQuery<Settings>({
    queryKey: ["/api/settings"],
  });

  const { data: riders, isLoading: ridersLoading } = useQuery<
    (Rider & { user: UserType })[]
  >({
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
    mutationFn: async ({
      riderId,
      isActive,
    }: {
      riderId: string;
      isActive: boolean;
    }) => {
      return await apiRequest<Rider>("PATCH", `/api/riders/${riderId}`, {
        isActive,
      });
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
    companyName: "",
    baseLocation: "",
    defaultDeliveryFee: 0,
  });

  // keep local form in sync when settings load
  useEffect(() => {
    if (settings) {
      setSettingsForm({
        companyName: settings.companyName || "",
        baseLocation: settings.baseLocation || "",
        defaultDeliveryFee: settings.defaultDeliveryFee || 0,
      });
    }
  }, [settings]);

  const handleSettingsSave = () => {
    updateSettingsMutation.mutate(settingsForm);
  };

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#001F4D] text-white">
        <Navbar />
        <div className="px-4 md:px-6 lg:px-8 py-6 max-w-3xl mx-auto">
          <Card className="bg-[#1F2A5C] border border-blue-900">
            <CardContent className="text-center py-12 text-blue-200">
              <p>Access denied. Admin privileges required.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#001F4D] text-white">
      <Navbar />

      <div className="px-4 md:px-6 lg:px-8 py-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-extrabold tracking-tight">Settings</h1>
          <p className="text-blue-200 mt-1">
            Manage company details and riders.
          </p>
        </div>

        <Tabs defaultValue="company" className="space-y-6">
          <TabsList className="bg-[#0E1A39] border border-blue-900">
            <TabsTrigger
              value="company"
              className="gap-2 data-[state=active]:bg-[#003B95] data-[state=active]:text-white"
              data-testid="tab-company"
            >
              <Building2 className="h-4 w-4" />
              Company Info
            </TabsTrigger>
            <TabsTrigger
              value="riders"
              className="gap-2 data-[state=active]:bg-[#003B95] data-[state=active]:text-white"
              data-testid="tab-riders"
            >
              <Users className="h-4 w-4" />
              Riders Management
            </TabsTrigger>
          </TabsList>

          {/* Company Info Tab */}
          <TabsContent value="company">
            <Card className="bg-[#1F2A5C] border border-blue-900 shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">
                      Company Information
                    </CardTitle>
                    <CardDescription className="text-blue-200">
                      Update your company details and default settings.
                    </CardDescription>
                  </div>
                  {!editingSettings && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingSettings(true)}
                      data-testid="button-edit-settings"
                      className="border-blue-500 text-blue-100 hover:bg-blue-900/40"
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
                    <Skeleton className="h-10 w-full bg-blue-900" />
                    <Skeleton className="h-10 w-full bg-blue-900" />
                    <Skeleton className="h-10 w-full bg-blue-900" />
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="companyName" className="text-blue-100">
                        Company Name
                      </Label>
                      <Input
                        id="companyName"
                        value={settingsForm.companyName}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            companyName: e.target.value,
                          })
                        }
                        disabled={!editingSettings}
                        data-testid="input-company-name"
                        className="bg-[#0E1A39] border-blue-900 text-white disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="baseLocation" className="text-blue-100">
                        Base Location
                      </Label>
                      <Input
                        id="baseLocation"
                        value={settingsForm.baseLocation}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            baseLocation: e.target.value,
                          })
                        }
                        disabled={!editingSettings}
                        data-testid="input-base-location"
                        className="bg-[#0E1A39] border-blue-900 text-white disabled:opacity-70"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="defaultFee" className="text-blue-100">
                        Default Delivery Fee (₦)
                      </Label>
                      <Input
                        id="defaultFee"
                        type="number"
                        value={settingsForm.defaultDeliveryFee}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            defaultDeliveryFee: Number(e.target.value),
                          })
                        }
                        disabled={!editingSettings}
                        data-testid="input-default-fee"
                        className="bg-[#0E1A39] border-blue-900 text-white disabled:opacity-70"
                      />
                      <p className="text-xs text-blue-300">
                        Suggested fee when creating new orders.
                      </p>
                    </div>

                    {editingSettings && (
                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={handleSettingsSave}
                          disabled={updateSettingsMutation.isPending}
                          data-testid="button-save-settings"
                          className="bg-[#003B95] hover:bg-[#002F75] text-white"
                        >
                          {updateSettingsMutation.isPending
                            ? "Saving..."
                            : "Save Changes"}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setEditingSettings(false);
                            if (settings) {
                              setSettingsForm({
                                companyName: settings.companyName || "",
                                baseLocation: settings.baseLocation || "",
                                defaultDeliveryFee:
                                  settings.defaultDeliveryFee || 0,
                              });
                            }
                          }}
                          className="border-blue-500 text-blue-100 hover:bg-blue-900/40"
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
            <Card className="bg-[#1F2A5C] border border-blue-900 shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-white">
                      Riders Management
                    </CardTitle>
                    <CardDescription className="text-blue-200">
                      Manage your delivery riders and their status.
                    </CardDescription>
                  </div>
                  <Dialog
                    open={addRiderDialogOpen}
                    onOpenChange={setAddRiderDialogOpen}
                  >
                    <DialogTrigger asChild>
                      <Button
                        className="gap-2 bg-[#003B95] hover:bg-[#002F75] text-white"
                        data-testid="button-add-rider"
                      >
                        <Plus className="h-4 w-4" />
                        Add Rider
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-[#1F2A5C] border border-blue-900 text-white">
                      <DialogHeader>
                        <DialogTitle>Add New Rider</DialogTitle>
                        <DialogDescription className="text-blue-200">
                          Create a new rider account.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <p className="text-sm text-blue-200">
                          Rider account creation is currently managed through
                          the backend. Please contact the system administrator
                          to add a new rider.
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
                      <Skeleton key={i} className="h-16 w-full bg-blue-900" />
                    ))}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-blue-900">
                        <TableHead className="text-blue-200">Name</TableHead>
                        <TableHead className="text-blue-200">Phone</TableHead>
                        <TableHead className="text-blue-200">
                          Bike Plate
                        </TableHead>
                        <TableHead className="text-blue-200">Status</TableHead>
                        <TableHead className="text-right text-blue-200">
                          Active
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {riders && riders.length > 0 ? (
                        riders.map((rider) => (
                          <TableRow
                            key={rider.id}
                            data-testid={`row-rider-${rider.id}`}
                            className="border-blue-900"
                          >
                            <TableCell className="font-medium text-white">
                              {rider.user.name}
                            </TableCell>
                            <TableCell className="text-blue-100">
                              {rider.phone}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className="gap-1 font-mono border-blue-400 text-blue-100"
                              >
                                <Bike className="h-3 w-3" />
                                {rider.bikePlate}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  rider.status === "online"
                                    ? "default"
                                    : "outline"
                                }
                                className={
                                  rider.status === "online"
                                    ? "bg-green-600 text-white"
                                    : "border-blue-400 text-blue-100"
                                }
                              >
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
                          <TableCell
                            colSpan={5}
                            className="text-center py-8 text-blue-200"
                          >
                            No riders yet.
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
