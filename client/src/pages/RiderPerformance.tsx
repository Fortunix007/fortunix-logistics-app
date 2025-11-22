// client/src/pages/RiderPerformance.tsx
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/navbar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, TrendingUp, CheckCircle2, XCircle, Bike } from "lucide-react";
import type { Order, Rider, User as UserType } from "@shared/schema";
import { format } from "date-fns";

type RiderWithUser = Rider & { user: UserType | null };

type RiderPerformanceRow = {
  riderId: string;
  name: string;
  bikePlate: string;
  phone: string;
  online: boolean;
  totalOrders: number;
  delivered: number;
  inProgress: number;
  cancelled: number;
  pending: number;
  revenue: number;
  lastDeliveryAt: string | null;
};

export default function RiderPerformance() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isOps = user?.role === "ops_manager";

  // Protect route visually (router already does this, but just in case)
  if (!user || (!isAdmin && !isOps)) {
    return null;
  }

  const { data: riders, isLoading: ridersLoading } = useQuery<RiderWithUser[]>({
    queryKey: ["/api/riders"],
  });

  const { data: orders, isLoading: ordersLoading } = useQuery<Order[]>({
    queryKey: ["/api/orders"],
  });

  const loading = ridersLoading || ordersLoading;

  const performance: RiderPerformanceRow[] = useMemo(() => {
    if (!riders || !orders) return [];

    return riders.map((rider) => {
      const riderOrders = orders.filter((o) => o.riderId === rider.id);

      const deliveredOrders = riderOrders.filter(
        (o) => o.status === "delivered",
      );
      const inProgressOrders = riderOrders.filter(
        (o) => o.status === "assigned" || o.status === "in_transit",
      );
      const cancelledOrders = riderOrders.filter(
        (o) => o.status === "cancelled",
      );
      const pendingOrders = riderOrders.filter((o) => o.status === "pending");

      const revenue = deliveredOrders.reduce(
        (sum, o) => sum + o.deliveryFee,
        0,
      );

      const lastDeliveredOrder = deliveredOrders
        .slice()
        .sort(
          (a, b) =>
            new Date(b.deliveredAt ?? b.updatedAt).getTime() -
            new Date(a.deliveredAt ?? a.updatedAt).getTime(),
        )[0];

      return {
        riderId: rider.id,
        name: rider.user?.name ?? "Unknown Rider",
        bikePlate: rider.bikePlate,
        phone: rider.phone,
        online:
          rider.isActive &&
          (rider.status === "online" || rider.status === "on_delivery"),
        totalOrders: riderOrders.length,
        delivered: deliveredOrders.length,
        inProgress: inProgressOrders.length,
        cancelled: cancelledOrders.length,
        pending: pendingOrders.length,
        revenue,
        lastDeliveryAt: lastDeliveredOrder
          ? (lastDeliveredOrder.deliveredAt ?? lastDeliveredOrder.updatedAt)
          : null,
      };
    });
  }, [riders, orders]);

  const hasData = performance.length > 0;

  const totals = useMemo(() => {
    const rows = performance ?? [];

    const totalDelivered = rows.reduce((a, r) => a + r.delivered, 0);
    const totalInProgress = rows.reduce((a, r) => a + r.inProgress, 0);
    const totalCancelled = rows.reduce((a, r) => a + r.cancelled, 0);
    const totalRevenue = rows.reduce((a, r) => a + r.revenue, 0);
    const totalOrders = rows.reduce((a, r) => a + r.totalOrders, 0);

    // Determine top performer by delivered count
    const topPerformer =
      rows.slice().sort((a, b) => b.delivered - a.delivered)[0] ?? null;

    return {
      totalDelivered,
      totalInProgress,
      totalCancelled,
      totalRevenue,
      totalOrders,
      topPerformer,
    };
  }, [performance]);

  return (
    <div className="min-h-screen bg-[#001F4D] text-white">
      <Navbar />

      <div className="container mx-auto px-4 py-6 md:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              Rider Performance
            </h1>
            <p className="mt-1 text-blue-200">
              Track daily productivity and earnings of your riders
            </p>
          </div>

          {hasData && totals.topPerformer && (
            <div className="inline-flex items-center gap-3 rounded-xl bg-blue-900/60 px-4 py-2 text-sm shadow-md">
              <TrendingUp className="h-4 w-4 text-emerald-300" />
              <div>
                <p className="text-xs text-blue-200">Top Performer</p>
                <p className="text-sm font-semibold text-white">
                  {totals.topPerformer.name} • {totals.topPerformer.delivered}{" "}
                  delivered
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Summary Cards */}
        <div className="mb-6 grid gap-4 md:grid-cols-4">
          <SummaryCard
            title="Total Deliveries"
            icon={Package}
            value={totals.totalOrders}
            subtitle="all riders"
            loading={loading}
          />
          <SummaryCard
            title="Delivered"
            icon={CheckCircle2}
            value={totals.totalDelivered}
            subtitle={`${totals.totalInProgress} in progress`}
            loading={loading}
          />
          <SummaryCard
            title="Cancelled"
            icon={XCircle}
            value={totals.totalCancelled}
            subtitle="failed or cancelled"
            loading={loading}
          />
          <SummaryCard
            title="Total Revenue"
            icon={TrendingUp}
            value={
              totals.totalRevenue > 0
                ? `₦${totals.totalRevenue.toLocaleString()}`
                : "₦0"
            }
            subtitle="delivered only"
            loading={loading}
          />
        </div>

        {/* Main Table */}
        <Card className="bg-[#1F2A5C] border-blue-900 text-white shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bike className="h-5 w-5 text-blue-200" />
              Riders breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full bg-blue-900" />
                ))}
              </div>
            ) : hasData ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-blue-900">
                      <TableHead className="text-blue-200">Rider</TableHead>
                      <TableHead className="text-blue-200">Bike</TableHead>
                      <TableHead className="text-blue-200 text-center">
                        Total
                      </TableHead>
                      <TableHead className="text-blue-200 text-center">
                        Delivered
                      </TableHead>
                      <TableHead className="text-blue-200 text-center">
                        In Progress
                      </TableHead>
                      <TableHead className="text-blue-200 text-center">
                        Pending
                      </TableHead>
                      <TableHead className="text-blue-200 text-center">
                        Cancelled
                      </TableHead>
                      <TableHead className="text-blue-200 text-right">
                        Revenue
                      </TableHead>
                      <TableHead className="text-blue-200 text-right">
                        Last Delivery
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {performance
                      .slice()
                      .sort((a, b) => b.delivered - a.delivered)
                      .map((row) => (
                        <TableRow
                          key={row.riderId}
                          className="border-blue-900 hover:bg-blue-900/40"
                        >
                          <TableCell>
                            <div className="space-y-0.5">
                              <p className="text-sm font-semibold text-white">
                                {row.name}
                              </p>
                              <p className="text-xs text-blue-200">
                                {row.phone}
                              </p>
                              <Badge
                                variant={row.online ? "default" : "outline"}
                                className={`mt-1 text-[0.65rem] ${
                                  row.online
                                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-500/60"
                                    : "bg-blue-950 text-blue-200 border-blue-700"
                                }`}
                              >
                                {row.online ? "Online" : "Offline"}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-blue-100">
                            {row.bikePlate}
                          </TableCell>
                          <TableCell className="text-center text-sm">
                            {row.totalOrders}
                          </TableCell>
                          <TableCell className="text-center text-sm text-emerald-200">
                            {row.delivered}
                          </TableCell>
                          <TableCell className="text-center text-sm text-yellow-200">
                            {row.inProgress}
                          </TableCell>
                          <TableCell className="text-center text-sm text-blue-100">
                            {row.pending}
                          </TableCell>
                          <TableCell className="text-center text-sm text-red-200">
                            {row.cancelled}
                          </TableCell>
                          <TableCell className="text-right text-sm font-semibold text-blue-100">
                            {row.revenue > 0
                              ? `₦${row.revenue.toLocaleString()}`
                              : "₦0"}
                          </TableCell>
                          <TableCell className="text-right text-xs text-blue-200">
                            {row.lastDeliveryAt
                              ? format(
                                  new Date(row.lastDeliveryAt),
                                  "MMM dd, HH:mm",
                                )
                              : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="py-10 text-center text-blue-200">
                <Package className="mx-auto mb-3 h-10 w-10 opacity-60" />
                <p>No rider performance data yet</p>
                <p className="mt-1 text-sm">
                  Create and complete some orders to see analytics here.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/**
 * Small reusable summary card
 */
function SummaryCard({
  title,
  subtitle,
  value,
  icon: Icon,
  loading,
}: {
  title: string;
  subtitle?: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  loading: boolean;
}) {
  return (
    <Card className="bg-[#1F2A5C] border-blue-900 text-white shadow-md">
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <p className="text-sm font-medium text-blue-100">{title}</p>
          {loading ? (
            <Skeleton className="mt-2 h-6 w-20 bg-blue-900" />
          ) : (
            <p className="mt-2 text-2xl font-extrabold tracking-tight">
              {value}
            </p>
          )}
          {subtitle && <p className="mt-1 text-xs text-blue-200">{subtitle}</p>}
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-900/70">
          <Icon className="h-5 w-5 text-blue-200" />
        </div>
      </CardContent>
    </Card>
  );
}
