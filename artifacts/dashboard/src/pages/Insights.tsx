import { useParams } from "wouter";
import { useGetStoreInsights, getGetStoreInsightsQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { getHealthColor, formatNumber } from "@/lib/formatters";
import { TrendingUp, TrendingDown, Minus, Zap, Target, BookOpen } from "lucide-react";

export default function Insights() {
  const { storeId } = useParams();

  const { data, isLoading } = useGetStoreInsights(storeId!, {
    query: { enabled: !!storeId, queryKey: getGetStoreInsightsQueryKey(storeId!) }
  });

  if (isLoading) {
    return (
      <Layout title={`AI Insights`}>
        <div className="animate-pulse space-y-6">
          <div className="h-40 bg-gray-200 border-2 border-black" />
          <div className="grid grid-cols-2 gap-6">
            <div className="h-64 bg-gray-200 border-2 border-black" />
            <div className="h-64 bg-gray-200 border-2 border-black" />
          </div>
          <div className="h-96 bg-gray-200 border-2 border-black" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={`AI Insights: ${storeId}`}>
      <div className="space-y-6">
        
        {/* Executive Summary */}
        <NeoCard className="bg-black text-white p-6 md:p-8">
          <div className="flex flex-col md:flex-row gap-8 items-center">
            <div className="w-32 h-32 shrink-0 border-4 border-white flex flex-col items-center justify-center">
              <div className="text-sm font-bold uppercase tracking-widest text-gray-400">Health</div>
              <div className={`text-5xl font-black ${getHealthColor(data?.store_health_score)}`}>
                {data?.store_health_score || 0}
              </div>
            </div>
            <div className="flex-1 space-y-4">
              <h2 className="text-2xl font-bold uppercase tracking-widest border-b-2 border-gray-800 pb-2">
                Executive Summary
              </h2>
              <p className="text-lg leading-relaxed text-gray-300 font-serif">
                {data?.executive_summary || "No summary available."}
              </p>
            </div>
          </div>
        </NeoCard>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Key Insights */}
          <div className="space-y-6">
            <h3 className="font-bold text-xl uppercase tracking-widest flex items-center gap-2">
              <Zap className="w-5 h-5" /> Key Findings
            </h3>
            {data?.insights?.map(insight => (
              <NeoCard key={insight.id} className="border-l-8 border-l-blue-600">
                <div className="flex justify-between items-start mb-2">
                  <div className="text-xs font-bold text-gray-500 uppercase tracking-widest bg-gray-100 px-2 py-1 border border-black inline-block">
                    {insight.type}
                  </div>
                  {insight.trend && (
                    <div className="flex items-center gap-1 text-sm font-bold">
                      {insight.trend === "up" && <TrendingUp className="w-4 h-4 text-green-600" />}
                      {insight.trend === "down" && <TrendingDown className="w-4 h-4 text-red-600" />}
                      {insight.trend === "flat" && <Minus className="w-4 h-4 text-gray-500" />}
                    </div>
                  )}
                </div>
                <h4 className="text-lg font-bold mb-1">{insight.title}</h4>
                <p className="text-gray-700">{insight.description}</p>
                {insight.metric_value != null && (
                  <div className="mt-3 text-2xl font-black font-mono">
                    {formatNumber(insight.metric_value)} <span className="text-sm text-gray-500 uppercase">{insight.metric_label}</span>
                  </div>
                )}
              </NeoCard>
            ))}
          </div>

          {/* Recommendations */}
          <div className="space-y-6">
            <h3 className="font-bold text-xl uppercase tracking-widest flex items-center gap-2">
              <Target className="w-5 h-5" /> Recommended Actions
            </h3>
            {data?.recommendations?.map(rec => (
              <NeoCard key={rec.id} className="bg-[#F5F5F0]">
                <div className="flex justify-between items-start mb-3">
                  <h4 className="text-lg font-bold flex items-center gap-2">
                    <BookOpen className="w-5 h-5" /> {rec.title}
                  </h4>
                  <div className="flex gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 bg-white border-2 border-black" title="Impact">
                      Impact: {rec.impact}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 bg-white border-2 border-black" title="Effort">
                      Effort: {rec.effort}
                    </span>
                  </div>
                </div>
                <p className="text-gray-800 bg-white p-3 border-2 border-black shadow-[2px_2px_0_0_black]">
                  {rec.description}
                </p>
                <div className="mt-4 flex justify-end">
                  <button className="neo-btn text-sm h-8 px-3">Create Task</button>
                </div>
              </NeoCard>
            ))}
          </div>
        </div>

      </div>
    </Layout>
  );
}
