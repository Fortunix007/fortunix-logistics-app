import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/navbar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, Edit, Plus, UserCheck, XCircle, CheckCircle } from "lucide-react";
import type { ActivityLog } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

export default function Activity() {
  const { user } = useAuth();

  const { data: activities, isLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity"],
  });

  const getActionIcon = (action: string) => {
    if (action.includes("Created")) return Plus;
    if (action.includes("Updated status")) return Edit;
    if (action.includes("Assigned") || action.includes("Reassigned")) return UserCheck;
    if (action.includes("Cancelled")) return XCircle;
    if (action.includes("Delivered")) return CheckCircle;
    return Package;
  };

  const getActionColor = (action: string) => {
    if (action.includes("Created")) return "text-primary";
    if (action.includes("Delivered")) return "text-green-500";
    if (action.includes("Cancelled")) return "text-destructive";
    return "text-muted-foreground";
  };

  const groupByDate = (activities: ActivityLog[]) => {
    const groups: { [key: string]: ActivityLog[] } = {};
    
    activities.forEach(activity => {
      const date = new Date(activity.timestamp).toLocaleDateString();
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(activity);
    });
    
    return groups;
  };

  const isToday = (dateString: string) => {
    return dateString === new Date().toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container-fluid px-4 md:px-6 lg:px-8 py-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-foreground">Activity Log</h1>
          <p className="text-muted-foreground mt-1">Track all order changes and system events</p>
        </div>

        {/* Activity Timeline */}
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="flex gap-3">
                    <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : activities && activities.length > 0 ? (
          <div className="space-y-6">
            {Object.entries(groupByDate(activities)).map(([date, dateActivities]) => (
              <div key={date}>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="font-semibold text-foreground">
                    {isToday(date) ? "Today" : date}
                  </h2>
                  <div className="flex-1 h-px bg-border" />
                </div>
                
                <div className="space-y-3 relative before:absolute before:left-5 before:top-2 before:bottom-2 before:w-px before:bg-border">
                  {dateActivities.map((activity, index) => {
                    const Icon = getActionIcon(activity.action);
                    const iconColor = getActionColor(activity.action);
                    
                    return (
                      <Card 
                        key={activity.id} 
                        className="relative hover-elevate"
                        data-testid={`card-activity-${activity.id}`}
                      >
                        <CardContent className="p-4">
                          <div className="flex gap-3">
                            <Avatar className="shrink-0 relative z-10 bg-background">
                              <AvatarFallback className={`${iconColor} bg-background border-2 border-border`}>
                                <Icon className="h-4 w-4" />
                              </AvatarFallback>
                            </Avatar>
                            
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-foreground">
                                    {activity.action}
                                  </p>
                                  <p className="text-sm text-muted-foreground mt-1">
                                    by {activity.userName}
                                  </p>
                                </div>
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                                </span>
                              </div>
                              
                              {activity.details && (
                                <p className="text-sm text-muted-foreground mt-2 bg-muted/50 p-2 rounded">
                                  {activity.details}
                                </p>
                              )}
                              
                              {activity.orderNumber && (
                                <div className="mt-2">
                                  <Badge variant="outline" className="font-mono text-xs">
                                    {activity.orderNumber}
                                  </Badge>
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No activity yet</p>
              <p className="text-sm mt-1">System events will appear here</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
