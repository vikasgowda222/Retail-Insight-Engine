import { useParams } from "wouter";
import { useGetStoreAnomalies, getGetStoreAnomaliesQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard } from "@/components/NeoCard";
import { formatPercent } from "@/lib/formatters";
import { AlertOctagon, CheckCircle } from "lucide-react";

export default function AnomalyCenter() {
  const { storeId } = useParams();

  const { data, isLoading } = useGetStoreAnomalies(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreAnomaliesQueryKey(storeId!) }
  });

  if (isLoading) {
    return (
      <Layout title={`Anomaly Center`}>
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-48 bg-gray-200 border-2 border-black" />)}
        </div>
      </Layout>
    );
  }

  const anomalies = data?.anomalies || [];

  return (
    <Layout title={`Anomalies: ${storeId}`}>
      <div className="space-y-6">
        
        <div className="flex items-center justify-between">
          <div className="font-bold text-xl uppercase tracking-widest">Active Alerts</div>
          <div className="font-mono text-sm bg-white border-2 border-black px-4 py-2 font-bold flex items-center gap-2">
            Total Detected: <span className="text-red-600 text-lg">{data?.total || 0}</span>
          </div>
        </div>

        {anomalies.length > 0 ? (
          <div className="grid gap-6">
            {anomalies.map((anomaly) => {
              const severityColor = 
                anomaly.severity === "CRITICAL" ? "bg-red-600 text-white" :
                anomaly.severity === "HIGH" ? "bg-amber-500 text-black" :
                "bg-blue-600 text-white";

              return (
                <NeoCard key={anomaly.id} className={`${anomaly.severity === "CRITICAL" ? "border-red-600 border-4" : ""}`}>
                  <div className="flex flex-col md:flex-row gap-6 items-start">
                    
                    {/* Left Meta */}
                    <div className="w-full md:w-48 shrink-0 flex flex-col gap-3">
                      <div className={`px-3 py-1 font-bold text-sm tracking-wider uppercase border-2 border-black text-center ${severityColor}`}>
                        {anomaly.severity}
                      </div>
                      <div className="text-xs font-mono bg-gray-100 p-2 border-2 border-black">
                        <div className="font-bold text-gray-500 mb-1 border-b border-gray-300 pb-1">DETECTED_AT</div>
                        {new Date(anomaly.detected_at).toLocaleString()}
                      </div>
                      <div className="text-xs font-mono bg-gray-100 p-2 border-2 border-black">
                        <div className="font-bold text-gray-500 mb-1 border-b border-gray-300 pb-1">CONFIDENCE</div>
                        {formatPercent(anomaly.confidence)}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 space-y-4">
                      <div>
                        <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-1">{anomaly.anomaly_type}</div>
                        <h3 className="text-xl font-bold">{anomaly.description}</h3>
                      </div>
                      
                      <div className="grid md:grid-cols-2 gap-4">
                        {anomaly.root_cause && (
                          <div className="bg-red-50 border-2 border-black p-3">
                            <div className="text-xs font-bold text-red-800 uppercase tracking-wider mb-1 flex items-center gap-1">
                              <AlertOctagon className="w-3 h-3" /> Root Cause
                            </div>
                            <div className="text-sm text-red-900">{anomaly.root_cause}</div>
                          </div>
                        )}
                        {anomaly.suggested_action && (
                          <div className="bg-green-50 border-2 border-black p-3">
                            <div className="text-xs font-bold text-green-800 uppercase tracking-wider mb-1 flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" /> Suggested Action
                            </div>
                            <div className="text-sm text-green-900">{anomaly.suggested_action}</div>
                          </div>
                        )}
                      </div>
                      
                      {anomaly.impact && (
                        <div className="text-sm border-l-4 border-black pl-3 py-1 mt-2">
                          <span className="font-bold uppercase tracking-wider mr-2 text-xs">Impact:</span>
                          {anomaly.impact}
                        </div>
                      )}
                    </div>
                    
                    {/* Action */}
                    <div className="w-full md:w-auto shrink-0 flex md:flex-col gap-2 justify-end h-full">
                      {!anomaly.resolved_at && (
                        <button className="neo-btn-primary w-full whitespace-nowrap">
                          Acknowledge
                        </button>
                      )}
                      <button className="neo-btn w-full whitespace-nowrap">
                        View Cameras
                      </button>
                    </div>

                  </div>
                </NeoCard>
              );
            })}
          </div>
        ) : (
          <NeoCard className="py-12 flex flex-col items-center justify-center text-center">
            <CheckCircle className="w-16 h-16 text-green-600 mb-4" />
            <h3 className="text-xl font-bold uppercase tracking-widest">No Active Anomalies</h3>
            <p className="text-gray-500 mt-2 font-medium">All systems normal and operating within thresholds.</p>
          </NeoCard>
        )}
      </div>
    </Layout>
  );
}
