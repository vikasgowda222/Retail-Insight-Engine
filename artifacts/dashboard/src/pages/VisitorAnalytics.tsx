import { useParams } from "wouter";
import { useGetStoreVisitors, getGetStoreVisitorsQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { formatNumber, formatMs } from "@/lib/formatters";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Users, UserPlus, Clock } from "lucide-react";

export default function VisitorAnalytics() {
  const { storeId } = useParams();

  const { data, isLoading } = useGetStoreVisitors(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreVisitorsQueryKey(storeId!) }
  });

  if (isLoading) {
    return (
      <Layout title={`Visitor Analytics`}>
        <div className="animate-pulse space-y-6">
          <div className="grid grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <div key={i} className="h-32 bg-gray-200 border-2 border-black" />)}
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="h-[300px] bg-gray-200 border-2 border-black" />
            <div className="h-[300px] bg-gray-200 border-2 border-black" />
          </div>
          <div className="h-[400px] bg-gray-200 border-2 border-black" />
        </div>
      </Layout>
    );
  }

  const genderData = data?.demographics?.gender_distribution ? 
    Object.entries(data.demographics.gender_distribution).map(([name, value]) => ({ name, value: Number(value) })) : [];

  const ageData = data?.demographics?.age_distribution ? 
    Object.entries(data.demographics.age_distribution).map(([name, value]) => ({ name, value: Number(value) })) : [];

  return (
    <Layout title={`Visitor Analytics: ${storeId}`}>
      <div className="space-y-6">
        
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Users className="w-4 h-4" /> Total Visitors
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(data?.total_visitors)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <UserPlus className="w-4 h-4" /> Returning Visitors
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(data?.returning_visitors)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Clock className="w-4 h-4" /> Avg Session Dwell
            </div>
            <div className="text-4xl font-black tabular-nums">{formatMs(data?.avg_dwell_ms)}</div>
          </NeoCard>
        </div>

        {/* Demographics Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <NeoCard>
            <NeoCardHeader title="Gender Distribution" />
            <div className="h-[250px] mt-4">
              {genderData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={genderData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ccc" vertical={false} />
                    <XAxis dataKey="name" stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                    <YAxis stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                    <Tooltip cursor={{fill: '#f5f5f0'}} contentStyle={{ borderRadius: 0, border: '2px solid black', boxShadow: '4px 4px 0px black' }} />
                    <Bar dataKey="value" fill="#1a1a1a" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500 font-bold">No data available</div>
              )}
            </div>
          </NeoCard>
          
          <NeoCard>
            <NeoCardHeader title="Age Distribution" />
            <div className="h-[250px] mt-4">
              {ageData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ageData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ccc" vertical={false} />
                    <XAxis dataKey="name" stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                    <YAxis stroke="#000" tick={{fill: '#000', fontWeight: 'bold'}} />
                    <Tooltip cursor={{fill: '#f5f5f0'}} contentStyle={{ borderRadius: 0, border: '2px solid black', boxShadow: '4px 4px 0px black' }} />
                    <Bar dataKey="value" fill="#2563EB" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500 font-bold">No data available</div>
              )}
            </div>
          </NeoCard>
        </div>

        {/* Sessions Table */}
        <NeoCard noPadding>
          <div className="p-4 border-b-2 border-black bg-black text-white flex justify-between items-center">
            <h2 className="text-lg font-bold uppercase tracking-widest">Recent Sessions</h2>
          </div>
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-[#F5F5F0] z-10 border-b-2 border-black">
                <tr className="text-sm uppercase tracking-wider">
                  <th className="p-4 font-bold border-r-2 border-black">Visitor ID</th>
                  <th className="p-4 font-bold border-r-2 border-black">Entry Time</th>
                  <th className="p-4 font-bold border-r-2 border-black text-right">Dwell</th>
                  <th className="p-4 font-bold border-r-2 border-black text-center">Converted</th>
                  <th className="p-4 font-bold border-r-2 border-black">Demographics</th>
                  <th className="p-4 font-bold">Zones Visited</th>
                </tr>
              </thead>
              <tbody>
                {data?.sessions && data.sessions.length > 0 ? data.sessions.map((session, i) => (
                  <tr key={`${session.visitor_id}-${i}`} className="border-b-2 border-black last:border-b-0 hover:bg-gray-50">
                    <td className="p-4 border-r-2 border-black font-mono text-xs">{session.visitor_id.slice(0, 8)}...</td>
                    <td className="p-4 border-r-2 border-black whitespace-nowrap text-sm">
                      {new Date(session.entry_time).toLocaleTimeString()}
                    </td>
                    <td className="p-4 border-r-2 border-black text-right tabular-nums">{formatMs(session.dwell_ms)}</td>
                    <td className="p-4 border-r-2 border-black text-center">
                      {session.is_converted ? (
                        <span className="inline-block w-4 h-4 bg-green-500 border-2 border-black rounded-full" title="Converted"></span>
                      ) : (
                        <span className="inline-block w-4 h-4 bg-gray-200 border-2 border-black rounded-full" title="Not Converted"></span>
                      )}
                    </td>
                    <td className="p-4 border-r-2 border-black text-xs uppercase">
                      {session.gender_pred || "?"} / {session.age_bucket || "?"}
                    </td>
                    <td className="p-4 text-xs font-bold text-gray-600 truncate max-w-xs">
                      {session.zones_visited?.join(" → ")}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={6} className="p-8 text-center font-bold text-gray-500 uppercase tracking-widest">
                      No session data available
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
