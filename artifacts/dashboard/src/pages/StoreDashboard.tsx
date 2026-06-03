import { useParams } from "wouter";
import { 
  useGetStoreMetrics, getGetStoreMetricsQueryKey,
  useGetStoreTimeline, getGetStoreTimelineQueryKey,
  useGetStoreFunnel, getGetStoreFunnelQueryKey
} from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { formatNumber, formatPercent, formatMs } from "@/lib/formatters";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Users, Activity, Clock, LogIn } from "lucide-react";

export default function StoreDashboard() {
  const { storeId } = useParams();
  
  const { data: metrics, isLoading: loadingMetrics } = useGetStoreMetrics(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreMetricsQueryKey(storeId!) }
  });

  const { data: timeline, isLoading: loadingTimeline } = useGetStoreTimeline(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreTimelineQueryKey(storeId!) }
  });

  const { data: funnel, isLoading: loadingFunnel } = useGetStoreFunnel(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreFunnelQueryKey(storeId!) }
  });

  const isLoading = loadingMetrics || loadingTimeline || loadingFunnel;

  if (isLoading) {
    return (
      <Layout title={`Store Dashboard`}>
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-gray-200 border-2 border-black" />)}
          </div>
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2 h-[400px] bg-gray-200 border-2 border-black" />
            <div className="col-span-1 h-[400px] bg-gray-200 border-2 border-black" />
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={`Dashboard: ${storeId}`}>
      <div className="space-y-6">
        
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Users className="w-4 h-4" /> Unique Visitors
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(metrics?.unique_visitors)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Activity className="w-4 h-4" /> Conversion
            </div>
            <div className="text-4xl font-black tabular-nums">{formatPercent(metrics?.conversion_rate)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Clock className="w-4 h-4" /> Avg Dwell Time
            </div>
            <div className="text-4xl font-black tabular-nums">{formatMs(metrics?.avg_dwell_ms)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <LogIn className="w-4 h-4" /> Active Visitors
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(metrics?.active_visitors)}</div>
          </NeoCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timeline Chart */}
          <NeoCard className="lg:col-span-2">
            <NeoCardHeader title="Hourly Traffic & Conversions" />
            <div className="h-[300px] mt-4">
              {timeline?.points && timeline.points.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timeline.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
                    <XAxis dataKey="hour" stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                    <YAxis stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                    <Tooltip contentStyle={{ borderRadius: 0, border: '2px solid black', boxShadow: '4px 4px 0px black' }} />
                    <Line type="monotone" dataKey="visitors" stroke="#1a1a1a" strokeWidth={3} dot={{r: 4, strokeWidth: 2, fill: '#fff'}} />
                    <Line type="monotone" dataKey="conversions" stroke="#16A34A" strokeWidth={3} dot={{r: 4, strokeWidth: 2, fill: '#fff'}} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500 font-bold">No timeline data available</div>
              )}
            </div>
          </NeoCard>

          {/* Funnel */}
          <NeoCard>
            <NeoCardHeader title="Conversion Funnel" />
            <div className="space-y-4 mt-4">
              {funnel?.stages && funnel.stages.length > 0 ? funnel.stages.map((stage, i) => (
                <div key={stage.stage} className="relative">
                  <div className="flex justify-between text-sm font-bold uppercase mb-1">
                    <span>{stage.label}</span>
                    <span>{formatNumber(stage.count)}</span>
                  </div>
                  <div className="h-6 w-full bg-gray-200 border-2 border-black relative">
                    <div 
                      className="h-full bg-black" 
                      style={{ width: `${Math.min(100, stage.pct_of_entry)}%` }}
                    />
                  </div>
                  {i < funnel.stages.length - 1 && stage.drop_off_pct > 0 && (
                    <div className="text-right text-xs text-red-600 font-bold mt-1">
                      -{stage.drop_off_pct.toFixed(1)}% drop
                    </div>
                  )}
                </div>
              )) : (
                <div className="flex items-center justify-center h-32 text-gray-500 font-bold">No funnel data available</div>
              )}
              
              {funnel && (
                <div className="mt-6 pt-4 border-t-2 border-black flex justify-between items-center">
                  <div className="font-bold uppercase text-sm">Overall Conv.</div>
                  <div className="text-xl font-black">{formatPercent(funnel.conversion_rate)}</div>
                </div>
              )}
            </div>
          </NeoCard>
        </div>
      </div>
    </Layout>
  );
}
