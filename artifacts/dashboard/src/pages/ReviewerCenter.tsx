import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { CheckCircle2, Server, Database as DbIcon, Activity } from "lucide-react";

export default function ReviewerCenter() {
  const { data, isLoading } = useHealthCheck({
    query: { queryKey: getHealthCheckQueryKey() }
  });

  return (
    <Layout title="Reviewer Center">
      <div className="space-y-8 max-w-6xl mx-auto">
        
        {/* System Health */}
        <NeoCard className="bg-black text-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold uppercase tracking-widest mb-2 flex items-center gap-2">
                <Activity className="w-6 h-6" /> System Health
              </h2>
              <div className="text-gray-400 font-mono text-sm">
                Version: {data?.version || "0.1.0"} | Uptime: {data?.uptime ? `${Math.floor(data.uptime / 3600)}h ${Math.floor((data.uptime % 3600)/60)}m` : "-"}
              </div>
            </div>
            <div className="flex gap-4">
              <div className="px-4 py-2 border-2 border-white text-center font-bold">
                <div className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">API Status</div>
                {isLoading ? "..." : (
                  <span className={data?.status === "ok" ? "text-green-400" : "text-red-400"}>
                    {data?.status?.toUpperCase() || "UNKNOWN"}
                  </span>
                )}
              </div>
              <div className="px-4 py-2 border-2 border-white text-center font-bold">
                <div className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">DB Status</div>
                {isLoading ? "..." : (
                  <span className={data?.database === "connected" ? "text-green-400" : "text-red-400"}>
                    {data?.database?.toUpperCase() || "UNKNOWN"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </NeoCard>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Architecture Overview */}
          <NeoCard>
            <NeoCardHeader title="Architecture Overview" />
            <div className="mt-6 flex flex-col items-center justify-center p-8 bg-[#F5F5F0] border-2 border-black relative">
              
              <div className="w-full flex justify-between relative z-10">
                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-16 bg-white border-2 border-black flex items-center justify-center font-bold text-xs uppercase shadow-[4px_4px_0_0_black]">
                    Cameras
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-16 bg-white border-2 border-black flex items-center justify-center font-bold text-xs uppercase shadow-[4px_4px_0_0_black]">
                    POS Data
                  </div>
                </div>
              </div>
              
              <div className="h-12 border-l-2 border-dashed border-black w-0 my-2"></div>
              
              <div className="w-64 py-4 bg-primary text-primary-foreground border-2 border-black flex items-center justify-center font-bold text-sm uppercase shadow-[4px_4px_0_0_black] z-10">
                Event Pipeline
              </div>
              
              <div className="h-12 border-l-2 border-dashed border-black w-0 my-2"></div>
              
              <div className="w-48 py-4 bg-white border-2 border-black flex items-center justify-center font-bold text-sm uppercase shadow-[4px_4px_0_0_black] gap-2 z-10">
                <DbIcon className="w-4 h-4" /> PostgreSQL
              </div>
              
              <div className="h-12 border-l-2 border-dashed border-black w-0 my-2"></div>
              
              <div className="w-64 py-4 bg-[#F5F5F0] border-2 border-black flex items-center justify-center font-bold text-sm uppercase shadow-[4px_4px_0_0_black] gap-2 z-10">
                <Server className="w-4 h-4" /> Express API
              </div>
              
            </div>
          </NeoCard>

          {/* Database Schema Summary */}
          <NeoCard>
            <NeoCardHeader title="Database Schema" />
            <div className="mt-4 space-y-3 font-mono text-sm">
              <div className="p-3 bg-white border-2 border-black flex justify-between items-center hover:bg-gray-50 transition-colors">
                <span className="font-bold">Stores</span>
                <span className="text-gray-500 text-xs">store_id, name, city, tz</span>
              </div>
              <div className="p-3 bg-white border-2 border-black flex justify-between items-center hover:bg-gray-50 transition-colors">
                <span className="font-bold">Zones</span>
                <span className="text-gray-500 text-xs">zone_id, store_id, type, is_revenue</span>
              </div>
              <div className="p-3 bg-white border-2 border-black flex justify-between items-center hover:bg-gray-50 transition-colors">
                <span className="font-bold">Cameras</span>
                <span className="text-gray-500 text-xs">camera_id, store_id, zone_id</span>
              </div>
              <div className="p-3 bg-white border-2 border-black flex justify-between items-center hover:bg-gray-50 transition-colors border-l-4 border-l-blue-500">
                <span className="font-bold">Events</span>
                <span className="text-gray-500 text-xs text-right">id, event_type, visitor_id,<br/>timestamp, dwell_ms</span>
              </div>
              <div className="p-3 bg-white border-2 border-black flex justify-between items-center hover:bg-gray-50 transition-colors border-l-4 border-l-red-500">
                <span className="font-bold">Anomalies</span>
                <span className="text-gray-500 text-xs">id, store_id, severity, type</span>
              </div>
            </div>
          </NeoCard>
        </div>

        {/* Endpoints List */}
        <NeoCard noPadding>
          <div className="p-4 border-b-2 border-black bg-[#F5F5F0] flex justify-between items-center">
            <h2 className="text-lg font-bold uppercase tracking-widest">API Endpoints</h2>
            <div className="text-xs font-bold text-gray-500">Auto-generated from OpenAPI spec</div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-sm">
              <tbody>
                {[
                  { method: 'GET', path: '/api/overview', desc: 'Executive KPI overview' },
                  { method: 'GET', path: '/api/stores/:store_id/metrics', desc: 'Real-time store metrics' },
                  { method: 'GET', path: '/api/stores/:store_id/funnel', desc: 'Conversion funnel' },
                  { method: 'GET', path: '/api/stores/:store_id/zones', desc: 'Zone analytics & hotspots' },
                  { method: 'GET', path: '/api/stores/:store_id/heatmap', desc: 'Spatial coordinates for zones' },
                  { method: 'GET', path: '/api/stores/:store_id/queue', desc: 'Queue & wait times' },
                  { method: 'GET', path: '/api/stores/:store_id/visitors', desc: 'Visitor sessions & demographics' },
                  { method: 'GET', path: '/api/stores/:store_id/anomalies', desc: 'Alerts & irregularities' },
                  { method: 'POST', path: '/api/pipeline/run', desc: 'Trigger file processing' },
                  { method: 'POST', path: '/api/events/ingest', desc: 'Live event ingestion hook' },
                ].map((ep, i) => (
                  <tr key={i} className="border-b-2 border-black hover:bg-gray-50 last:border-b-0">
                    <td className="p-3 border-r-2 border-black w-24 text-center">
                      <span className={`px-2 py-1 font-bold text-xs border border-black ${ep.method === 'GET' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}`}>
                        {ep.method}
                      </span>
                    </td>
                    <td className="p-3 border-r-2 border-black font-bold text-gray-800">{ep.path}</td>
                    <td className="p-3 text-gray-500 font-sans">{ep.desc}</td>
                    <td className="p-3 text-center w-16 border-l-2 border-black">
                      <CheckCircle2 className="w-4 h-4 text-green-600 inline-block" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </NeoCard>

      </div>
    </Layout>
  );
}
