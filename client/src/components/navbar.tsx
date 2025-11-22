import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard,
  Package,
  Activity,
  Settings as SettingsIcon,
  LogOut,
  BarChart3,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";

export function Navbar() {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const isRider = user.role === "rider";
  const isAdmin = user.role === "admin";

  const navigation = isRider
    ? [{ name: "My Deliveries", href: "/rider-dashboard", icon: Package }]
    : [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { name: "Orders", href: "/orders", icon: Package },
        { name: "Activity", href: "/activity", icon: Activity },
        { name: "Performance", href: "/performance", icon: BarChart3 },
        ...(isAdmin
          ? [{ name: "Settings", href: "/settings", icon: SettingsIcon }]
          : []),
      ];

  const getRoleBadgeVariant = () => {
    switch (user.role) {
      case "admin":
        return "default";
      case "ops_manager":
        return "secondary";
      case "rider":
        return "outline";
    }
  };

  const getRoleLabel = () => {
    switch (user.role) {
      case "admin":
        return "Admin";
      case "ops_manager":
        return "Operations Manager";
      case "rider":
        return "Rider";
    }
  };

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  return (
    <nav className="bg-[#001F4D] border-b border-blue-900 shadow-lg">
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <div className="flex h-16 items-center justify-between">
          {/* LOGO / BRAND */}
          <div className="flex items-center gap-3">
            {/* New full logo (icon + text) */}
            <div className="flex items-center">
              <svg
                className="h-8 w-auto text-white"
                viewBox="0 0 260 64"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="Fortunix Logistics"
                role="img"
              >
                {/* Wing icon */}
                <g fill="currentColor">
                  <polygon points="0,38 52,38 34,52 0,52" />
                  <polygon points="0,26 72,26 54,36 0,36" />
                  <polygon points="0,14 92,14 74,24 0,24" />
                  <polygon points="0,2 112,2 94,12 0,12" />
                </g>

                {/* Text block */}
                <g fill="currentColor">
                  <text
                    x="130"
                    y="26"
                    fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                    fontSize="20"
                    fontWeight="700"
                  >
                    FORTUNIX
                  </text>
                  <text
                    x="130"
                    y="44"
                    fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                    fontSize="12"
                    fontWeight="500"
                    letterSpacing="3"
                  >
                    LOGISTICS
                  </text>
                </g>
              </svg>
            </div>

            <div className="hidden sm:block leading-tight">
              <p className="text-xs text-blue-200 uppercase tracking-wide"></p>

              <p className="text-[11px] text-blue-300"></p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`gap-2 text-blue-200 hover:text-white hover:bg-blue-900/40 ${
                      isActive ? "bg-blue-900/60 text-white" : ""
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.name}
                  </Button>
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            {/* User Info */}
            <div className="hidden sm:flex items-center gap-2">
              <div className="hidden lg:block text-right leading-tight">
                <p className="text-sm font-medium text-white truncate max-w-[160px]">
                  {user.name}
                </p>
                <p className="text-xs text-blue-200 truncate max-w-[180px]">
                  {user.email}
                </p>
              </div>
              <Badge
                variant={getRoleBadgeVariant()}
                className="bg-blue-900 border-blue-700 text-blue-100"
              >
                {getRoleLabel()}
              </Badge>
            </div>

            {/* Logout */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="gap-2 border-blue-500 text-blue-200 hover:bg-blue-900/50 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>

            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden text-blue-100"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </Button>
          </div>
        </div>

        {/* Mobile navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 pt-2 space-y-2 bg-[#001F4D] border-t border-blue-900">
            {/* Mobile user */}
            <div className="flex items-center gap-2 pb-3 mb-3 border-b border-blue-900">
              <div className="flex-1">
                <p className="text-sm font-medium text-white truncate">
                  {user.name}
                </p>
                <p className="text-xs text-blue-200 truncate">{user.email}</p>
              </div>
              <Badge
                variant={getRoleBadgeVariant()}
                className="bg-blue-900 border-blue-700 text-blue-100"
              >
                {getRoleLabel()}
              </Badge>
            </div>

            {/* Mobile Nav Links */}
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.href;

              return (
                <Link key={item.href} href={item.href}>
                  <Button
                    variant="ghost"
                    className={`w-full justify-start gap-2 text-blue-200 hover:bg-blue-900/40 hover:text-white ${
                      isActive ? "bg-blue-900/60 text-white" : ""
                    }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Icon className="h-4 w-4" />
                    {item.name}
                  </Button>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </nav>
  );
}
