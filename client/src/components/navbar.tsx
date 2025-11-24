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
          {/* LOGO / BRAND - New Professional Geometric F Logo */}
          <div className="flex items-center gap-3">
            <div className="flex items-center">
              <svg
                className="h-10 w-auto"
                viewBox="0 0 240 60"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="Fortunix Logistics"
                role="img"
              >
                <defs>
                  <linearGradient id="dashGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" style={{stopColor:"#4C9AFF",stopOpacity:1}} />
                    <stop offset="100%" style={{stopColor:"#82B1FF",stopOpacity:1}} />
                  </linearGradient>
                </defs>
                
                {/* Modern Geometric F Icon with speed stripes */}
                <g transform="translate(0, 10)">
                  <rect x="0" y="0" width="50" height="8" rx="4" fill="url(#dashGradient)"/>
                  <rect x="0" y="16" width="38" height="8" rx="4" fill="#FF8B00"/>
                  <rect x="0" y="32" width="26" height="8" rx="4" fill="url(#dashGradient)"/>
                </g>
                
                {/* Company Name */}
                <text x="60" y="28" fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" 
                      fontSize="22" fontWeight="800" fill="#FFFFFF" letterSpacing="-0.5">
                  FORTUNIX
                </text>
                <text x="60" y="46" fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" 
                      fontSize="11" fontWeight="600" fill="#82B1FF" letterSpacing="2">
                  LOGISTICS
                </text>
              </svg>
            </div>

            <div className="hidden lg:block leading-tight">
              <p className="text-xs text-blue-300 tracking-wide">We Ride With Pride</p>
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
