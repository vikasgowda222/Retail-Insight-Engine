import { useParams } from "wouter";
import { useGetStoreQueue, getGetStoreQueueQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { formatNumber, formatPercent, formatMs, getHealthColor } from "@/lib/formatters";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Users, Clock, AlertTriangle, Activity } from "lucide-react";

export default function QueueAnalytics() {
  const { storeId } = useParams();

  const { data, isLoading } = useGetStoreQueue(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreQueueQueryKey(storeId!) }
  });

  if (isLoading) {
    return (
      <Layout title={`Queue Analytics`}>
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-gray-200 border-2 border-black" />)}
          </div>
          <div className="h-[400px] bg-gray-200 border-2 border-black" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={`Queue Analytics: ${storeId}`}>
      <div className="space-y-6">
        
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Users className="w-4 h-4" /> Avg Queue Depth
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(data?.avg_queue_length)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Clock className="w-4 h-4" /> Avg Wait Time
            </div>
            <div className="text-4xl font-black tabular-nums">{formatMs(data?.avg_wait_ms)}</div>
          </NeoCard>
          <NeoCard className={data?.abandonment_rate && data.abandonment_rate > 0.1 ? "bg-red-50" : ""}>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <AlertTriangle className="w-4 h-4" /> Abandonment Rate
            </div>
            <div className="text-4xl font-black tabular-nums">{formatPercent(data?.abandonment_rate)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Activity className="w-4 h-4" /> Queue Health
            </div>
            <div className={`text-4xl font-black tabular-nums ${getHealthColor(data?.queue_health_score ?? data?.queue_efficiency)}`}>
              {Math.round(data?.queue_health_score ??data?.queue_efficiency ??0)}
            </div>
          </NeoCard>
        </div>

        {/* Timeline Chart */}
        <NeoCard>
          <NeoCardHeader title="Queue Depth Over Time" />
          <div className="h-[400px] mt-4">
            {data?.timeline && data.timeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.timeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
                  <XAxis dataKey="timestamp" stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} tickFormatter={(val) => {
                    const d = new Date(val);
                    return `${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`;
                  }} />
                  <YAxis stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                  <Tooltip 
                    contentStyle={{ borderRadius: 0, border: '2px solid black', boxShadow: '4px 4px 0px black' }}
                    labelFormatter={(val) => new Date(val).toLocaleTimeString()}
                  />
                  <Line type="step" dataKey="queue_depth" stroke="#D97706" strokeWidth={3} dot={{r: 0}} activeDot={{r: 6, strokeWidth: 2, fill: '#fff'}} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500 font-bold">No timeline data available</div>
            )}
          </div>
        </NeoCard>

      </div>
    </Layout>
  );
}
