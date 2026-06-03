import { useLocation, Link } from "wouter";
import { 
  LayoutDashboard, 
  Activity, 
  Map, 
  Users, 
  AlertTriangle, 
  Lightbulb, 
  Video, 
  GitMerge, 
  TerminalSquare,
  BarChart3
} from "lucide-react";
import { StoreSelector } from "./StoreSelector";

const navItems = [
  { path: "/", label: "Overview", icon: LayoutDashboard, exact: true },
  { path: "/store/:storeId", label: "Dashboard", icon: Activity, requiresStore: true, exact: true },
  { path: "/store/:storeId/zones", label: "Zones", icon: Map, requiresStore: true },
  { path: "/store/:storeId/queue", label: "Queue", icon: Users, requiresStore: true },
  { path: "/store/:storeId/visitors", label: "Visitors", icon: BarChart3, requiresStore: true },
  { path: "/store/:storeId/anomalies", label: "Anomalies", icon: AlertTriangle, requiresStore: true },
  { path: "/store/:storeId/insights", label: "Insights", icon: Lightbulb, requiresStore: true },
  { path: "/store/:storeId/cameras", label: "Cameras", icon: Video, requiresStore: true },
  { path: "/pipeline", label: "Pipeline", icon: GitMerge },
  { path: "/reviewer", label: "Reviewer", icon: TerminalSquare },
];

export function Sidebar() {
  const [location] = useLocation();

  // Extract storeId from current path if it exists
  const match = location.match(/\/store\/([^/]+)/);
  const storeId = match ? match[1] : null;

  return (
    <div className="w-[240px] h-screen fixed left-0 top-0 bg-white border-r-2 border-black flex flex-col z-50">
      <div className="p-4 border-b-2 border-black flex items-center gap-2 bg-[#1a1a1a] text-white">
        <div className="w-8 h-8 bg-white text-black font-bold flex items-center justify-center border-2 border-black">
          P
        </div>
        <div className="font-bold tracking-wider uppercase text-sm leading-tight">
          Store<br />Intelligence
        </div>
      </div>

      <div className="p-4 border-b-2 border-black bg-[#F5F5F0]">
        <StoreSelector currentStoreId={storeId} />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Navigation</div>
        
        {navItems.map((item) => {
          if (item.requiresStore && !storeId) return null;
          
          let href = item.path;
          if (item.requiresStore && storeId) {
            href = item.path.replace(":storeId", storeId);
          }

          const isActive = item.exact 
            ? location === href
            : location.startsWith(href);

          return (
            <Link 
              key={item.label} 
              href={href}
              className={`flex items-center gap-3 px-3 py-2 border-2 border-black font-semibold transition-all ${
                isActive 
                  ? "bg-[#1a1a1a] text-white translate-x-1" 
                  : "bg-white hover:bg-[#F5F5F0] hover:translate-x-1"
              }`}
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t-2 border-black text-xs font-mono font-bold">
        SYSTEM: ONLINE
      </div>
    </div>
  );
}
