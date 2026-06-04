import { useGetOverview, getGetOverviewQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { formatNumber, formatPercent, formatCurrency, getHealthColor, getHealthBg } from "@/lib/formatters";
import { AlertCircle, Users, Activity, DollarSign } from "lucide-react";
import { Link } from "wouter";

export default function Overview() {
  const { data, isLoading, error } = useGetOverview(undefined, {
    query: { queryKey: getGetOverviewQueryKey() },
  });
console.log("OVERVIEW RESPONSE:", data);

  if (isLoading) {
    return (
      <Layout title="Executive Overview">
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-4 gap-6">
            {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-gray-200 border-2 border-black" />)}
          </div>
          <div className="h-[400px] bg-gray-200 border-2 border-black" />
        </div>
      </Layout>
    );
  }

  if (error || !data) {
    return (
      <Layout title="Executive Overview">
        <NeoCard className="bg-red-50 border-red-500">
          <h3 className="font-bold text-red-700">Error loading overview data</h3>
        </NeoCard>
      </Layout>
    );
  }

  return (
    <Layout title="Executive Overview">
      <div className="space-y-8">
        
        {/* KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Users className="w-4 h-4" /> Total Visitors
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(data.total_visitors)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Activity className="w-4 h-4" /> Avg Conversion
            </div>
            <div className="text-4xl font-black tabular-nums">{formatPercent(data.avg_conversion_rate)}</div>
          </NeoCard>
          <NeoCard className={data.active_anomalies && data.active_anomalies > 0 ? "bg-red-50" : ""}>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <AlertCircle className="w-4 h-4" /> Active Anomalies
            </div>
            <div className="text-4xl font-black tabular-nums text-red-600">{data.active_anomalies || 0}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <DollarSign className="w-4 h-4" /> Total Revenue
            </div>
            <div className="text-4xl font-black tabular-nums">{formatCurrency(data.total_revenue || 0)}</div>
          </NeoCard>
        </div>

        {/* Store Grid */}
        <NeoCard noPadding>
          <div className="p-4 border-b-2 border-black bg-black text-white">
            <h2 className="text-lg font-bold uppercase tracking-widest">Multi-Store Health Grid</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black bg-[#F5F5F0] text-sm uppercase tracking-wider">
                  <th className="p-4 font-bold border-r-2 border-black">Store</th>
                  <th className="p-4 font-bold border-r-2 border-black">Visitors</th>
                  <th className="p-4 font-bold border-r-2 border-black">Conversion</th>
                  <th className="p-4 font-bold border-r-2 border-black">Anomalies</th>
                  <th className="p-4 font-bold border-r-2 border-black text-center">Health</th>
                  <th className="p-4 font-bold text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {(data?.stores ?? []).map((store) => (
                  <tr key={store.store_id} className="border-b-2 border-black last:border-b-0 hover:bg-gray-50 transition-colors">
                    <td className="p-4 border-r-2 border-black font-bold">
                      {store.name}
                      {store.store_id === data.top_performing_store && (
                        <span className="ml-2 inline-block px-2 py-0.5 text-[10px] bg-yellow-300 border-2 border-black tracking-widest uppercase">
                          Top Performer
                        </span>
                      )}
                    </td>
                    <td className="p-4 border-r-2 border-black tabular-nums font-medium">{formatNumber(store.unique_visitors)}</td>
                    <td className="p-4 border-r-2 border-black tabular-nums font-medium">{formatPercent(store.conversion_rate)}</td>
                    <td className="p-4 border-r-2 border-black tabular-nums font-medium">
                      {store.anomaly_count ? (
                        <span className="bg-red-600 text-white px-2 py-1 text-xs font-bold border-2 border-black">{store.anomaly_count}</span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </td>
                    <td className="p-4 border-r-2 border-black text-center">
                      <div className={`inline-flex items-center justify-center px-3 py-1 font-bold text-sm border-2 border-black ${getHealthBg(store.health_score)} ${getHealthColor(store.health_score)}`}>
                        {store.health_score}
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <Link href={`/store/${store.store_id}`} className="neo-btn text-sm h-8 px-3">
                        Enter
                      </Link>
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
