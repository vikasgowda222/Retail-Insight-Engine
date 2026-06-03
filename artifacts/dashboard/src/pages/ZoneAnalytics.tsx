import { useParams } from "wouter";
import { useGetStoreZones, getGetStoreZonesQueryKey, useGetStoreHeatmap, getGetStoreHeatmapQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { formatNumber, formatPercent, formatMs } from "@/lib/formatters";

export default function ZoneAnalytics() {
  const { storeId } = useParams();

  const { data: zonesData, isLoading: loadingZones } = useGetStoreZones(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreZonesQueryKey(storeId!) }
  });

  const { data: heatmapData, isLoading: loadingHeatmap } = useGetStoreHeatmap(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreHeatmapQueryKey(storeId!) }
  });

  const isLoading = loadingZones || loadingHeatmap;

  if (isLoading) {
    return (
      <Layout title={`Zone Analytics`}>
        <div className="animate-pulse space-y-6">
          <div className="h-[400px] bg-gray-200 border-2 border-black" />
          <div className="h-[400px] bg-gray-200 border-2 border-black" />
        </div>
      </Layout>
    );
  }

  const zones = zonesData?.zones || [];

  return (
    <Layout title={`Zones: ${storeId}`}>
      <div className="space-y-6">
        
        {/* Heatmap Overlay */}
        <NeoCard>
          <NeoCardHeader title="Zone Heatmap" />
          <div className="relative w-full aspect-video border-2 border-black bg-[#F5F5F0] overflow-hidden">
            {heatmapData?.cells ? (
              heatmapData.cells.map((cell, idx) => (
                <div
                  key={`${cell.zone_id}-${idx}`}
                  className="absolute border border-black/10 flex items-center justify-center font-bold text-xs"
                  style={{
                    left: `${(cell.x * 100).toFixed(1)}%`,
                    top: `${(cell.y * 100).toFixed(1)}%`,
                    width: `${((cell.width || 0.1) * 100).toFixed(1)}%`,
                    height: `${((cell.height || 0.1) * 100).toFixed(1)}%`,
                    backgroundColor: `rgba(220, 38, 38, ${cell.normalized})`, // Red heatmap
                  }}
                  title={`${cell.zone_name}: ${cell.value}`}
                >
                  {cell.normalized > 0.5 && cell.zone_name.slice(0, 3).toUpperCase()}
                </div>
              ))
            ) : (
               <div className="absolute inset-0 flex items-center justify-center text-gray-500 font-bold uppercase tracking-widest">
                 No heatmap data available
               </div>
            )}
          </div>
        </NeoCard>

        {/* Zone Table */}
        <NeoCard noPadding>
          <div className="p-4 border-b-2 border-black bg-black text-white flex justify-between items-center">
            <h2 className="text-lg font-bold uppercase tracking-widest">Zone Performance</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black bg-[#F5F5F0] text-sm uppercase tracking-wider">
                  <th className="p-4 font-bold border-r-2 border-black">Zone</th>
                  <th className="p-4 font-bold border-r-2 border-black">Type</th>
                  <th className="p-4 font-bold border-r-2 border-black text-right">Visitors</th>
                  <th className="p-4 font-bold border-r-2 border-black text-right">Dwell Time</th>
                  <th className="p-4 font-bold border-r-2 border-black text-right">Conversion</th>
                  <th className="p-4 font-bold text-right">Prod. Score</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((zone) => (
                  <tr key={zone.zone_id} className="border-b-2 border-black last:border-b-0 hover:bg-gray-50">
                    <td className="p-4 border-r-2 border-black font-bold flex items-center gap-2">
                      {zone.is_revenue_zone && <span className="w-2 h-2 bg-green-500 rounded-full border border-black inline-block" title="Revenue Zone" />}
                      {zone.zone_name}
                    </td>
                    <td className="p-4 border-r-2 border-black text-sm">{zone.zone_type}</td>
                    <td className="p-4 border-r-2 border-black text-right tabular-nums">{formatNumber(zone.visitor_count)}</td>
                    <td className="p-4 border-r-2 border-black text-right tabular-nums">{formatMs(zone.avg_dwell_ms)}</td>
                    <td className="p-4 border-r-2 border-black text-right tabular-nums">{formatPercent(zone.conversion_rate)}</td>
                    <td className="p-4 text-right tabular-nums font-bold text-blue-600">{formatNumber(zone.productivity_score)}</td>
                  </tr>
                ))}
                {zones.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center font-bold text-gray-500 uppercase tracking-widest">
                      No zone data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </NeoCard>

      </div>
    </Layout>
  );
}
