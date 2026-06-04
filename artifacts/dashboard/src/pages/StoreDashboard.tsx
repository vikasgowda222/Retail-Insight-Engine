import { useState, useEffect } from "react";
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
import { Users, Activity, Clock, LogIn, Camera, FileVideo, Database, ChevronDown, ChevronUp } from "lucide-react";
import { Link } from "wouter";

interface DataSource {
  source_video: string;
  camera_id: string;
  event_count: number;
  visitor_count: number;
  last_seen: string;
}

export default function StoreDashboard() {
  const { storeId } = useParams();
  const [showSources, setShowSources] = useState(false);
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [pipelineStatus, setPipelineStatus] = useState<any>(null);

  const { data: metrics, isLoading: loadingMetrics } = useGetStoreMetrics(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreMetricsQueryKey(storeId!) }
  });
  const { data: timeline, isLoading: loadingTimeline } = useGetStoreTimeline(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreTimelineQueryKey(storeId!) }
  });
  const { data: funnel, isLoading: loadingFunnel } = useGetStoreFunnel(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreFunnelQueryKey(storeId!) }
  });

  useEffect(() => {
    if (!storeId) return;
    fetch("/api/pipeline/status").then(r => r.json()).then(setPipelineStatus).catch(() => {});
    fetch(`/api/events/sources?store_id=${storeId}`).then(r => r.json())
      .then(d => setDataSources(d.sources || [])).catch(() => {});
  }, [storeId]);

  const isLoading = loadingMetrics || loadingTimeline || loadingFunnel;

  if (isLoading) {
    return (
      <Layout title="Store Dashboard">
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

  const totalEventCount = dataSources.reduce((s, d) => s + d.event_count, 0);
  const totalCameras    = new Set(dataSources.map(d => d.camera_id)).size;
  const totalVideos     = new Set(dataSources.map(d => d.source_video)).size;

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
            <div className="text-xs text-gray-400 mt-2 font-mono">from entry camera events</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Activity className="w-4 h-4" /> Conversion Rate
            </div>
            <div className="text-4xl font-black tabular-nums">{formatPercent(metrics?.conversion_rate)}</div>
            <div className="text-xs text-gray-400 mt-2 font-mono">billing ÷ total visitors</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Clock className="w-4 h-4" /> Avg Dwell Time
            </div>
            <div className="text-4xl font-black tabular-nums">{formatMs(metrics?.avg_dwell_ms)}</div>
            <div className="text-xs text-gray-400 mt-2 font-mono">from zone exit events</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <LogIn className="w-4 h-4" /> Active Visitors
            </div>
            <div className="text-4xl font-black tabular-nums">{formatNumber(metrics?.active_visitors)}</div>
            <div className="text-xs text-gray-400 mt-2 font-mono">entry − exit events</div>
          </NeoCard>
        </div>

        {/* Data provenance bar */}
        {(totalEventCount > 0 || pipelineStatus) && (
          <div
            onClick={() => setShowSources(s => !s)}
            className="cursor-pointer border-2 border-black bg-gray-950 text-white p-3 flex items-center justify-between gap-4 hover:bg-gray-900 transition-colors"
          >
            <div className="flex items-center gap-6 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1">
                <Database className="w-3.5 h-3.5" /> Data Provenance
              </span>
              {totalVideos > 0 && (
                <span className="flex items-center gap-1.5 text-xs font-mono">
                  <FileVideo className="w-3.5 h-3.5 text-yellow-400" />
                  <span className="text-white font-bold">{totalVideos}</span>
                  <span className="text-gray-500">source videos</span>
                </span>
              )}
              {totalCameras > 0 && (
                <span className="flex items-center gap-1.5 text-xs font-mono">
                  <Camera className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-white font-bold">{totalCameras}</span>
                  <span className="text-gray-500">cameras</span>
                </span>
              )}
              {totalEventCount > 0 && (
                <span className="flex items-center gap-1.5 text-xs font-mono">
                  <Activity className="w-3.5 h-3.5 text-green-400" />
                  <span className="text-white font-bold">{formatNumber(totalEventCount)}</span>
                  <span className="text-gray-500">traced events</span>
                </span>
              )}
              {pipelineStatus?.last_run_at && (
                <span className="text-xs font-mono text-gray-500">
                  Last pipeline: {new Date(pipelineStatus.last_run_at).toLocaleTimeString()}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400 flex-shrink-0">
              {showSources ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span className="font-mono hidden sm:block">{showSources ? "Hide" : "Show"} sources</span>
            </div>
          </div>
        )}

        {/* Expanded source table */}
        {showSources && dataSources.length > 0 && (
          <div className="border-2 border-black overflow-x-auto -mt-4">
            <table className="w-full text-xs font-mono border-collapse">
              <thead>
                <tr className="bg-gray-100 border-b-2 border-black">
                  <th className="text-left px-3 py-2 font-bold uppercase tracking-wider">Source Video</th>
                  <th className="text-left px-3 py-2 font-bold uppercase tracking-wider">Camera ID</th>
                  <th className="text-right px-3 py-2 font-bold uppercase tracking-wider">Events</th>
                  <th className="text-right px-3 py-2 font-bold uppercase tracking-wider">Visitors</th>
                  <th className="text-left px-3 py-2 font-bold uppercase tracking-wider">Last Seen</th>
                </tr>
              </thead>
              <tbody>
                {dataSources.map((src, i) => (
                  <tr key={i} className="border-b border-gray-200 hover:bg-gray-50">
                    <td className="px-3 py-2 text-blue-700 font-bold truncate max-w-[220px]"
                        title={src.source_video}>
                      {src.source_video?.replace(/_\d{13}\.mp4$/, ".mp4") || "—"}
                    </td>
                    <td className="px-3 py-2 text-purple-700">{src.camera_id}</td>
                    <td className="px-3 py-2 text-right font-bold">{formatNumber(src.event_count)}</td>
                    <td className="px-3 py-2 text-right">{formatNumber(src.visitor_count)}</td>
                    <td className="px-3 py-2 text-gray-500">
                      {src.last_seen ? new Date(src.last_seen).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
              <p className="text-xs text-gray-500 font-mono">
                Every metric above is derived from these {dataSources.length} video source entries
              </p>
              <Link href="/pipeline">
                <button className="text-xs font-bold uppercase border-2 border-black px-3 py-1 hover:bg-black hover:text-white transition-colors">
                  Processing Center →
                </button>
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Timeline Chart */}
          <NeoCard className="lg:col-span-2">
            <NeoCardHeader title="Hourly Traffic & Conversions" />
            <div className="h-[300px] mt-4">
              {timeline?.points && timeline.points.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={timeline.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
                    <XAxis dataKey="hour" stroke="#000" tick={{ fill: "#000", fontWeight: "bold" }} />
                    <YAxis stroke="#000" tick={{ fill: "#000", fontWeight: "bold" }} />
                    <Tooltip contentStyle={{ borderRadius: 0, border: "2px solid black", boxShadow: "4px 4px 0px black" }} />
                    <Line type="monotone" dataKey="visitors" stroke="#1a1a1a" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} name="Visitors" />
                    <Line type="monotone" dataKey="conversions" stroke="#16A34A" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: "#fff" }} name="Conversions" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500 font-bold">No timeline data available</div>
              )}
            </div>
          </NeoCard>

          {/* Conversion Funnel */}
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
                <div className="flex items-center justify-center h-32 text-gray-500 font-bold">
                  No funnel data available
                </div>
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
