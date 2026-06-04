import { useState } from "react";
import { useParams } from "wouter";
import { useGetStoreAnomalies, getGetStoreAnomaliesQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard } from "@/components/NeoCard";
import { formatPercent } from "@/lib/formatters";
import {
  AlertOctagon, CheckCircle, ChevronDown, ChevronUp,
  Video, Camera, Clock, FileVideo, Loader2, ExternalLink,
} from "lucide-react";

interface EvidenceEvent {
  event_id: string;
  event_type: string;
  camera_id: string;
  timestamp: string;
  confidence: number;
  metadata?: {
    source_video?: string;
    source_frame?: number;
    source_timestamp?: string;
    bbox?: number[];
  };
}

interface EvidenceData {
  events: EvidenceEvent[];
  sources: string[];
  cameras: string[];
  loading?: boolean;
}

export default function AnomalyCenter() {
  const { storeId } = useParams();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [evidence, setEvidence] = useState<Record<number, EvidenceData>>({});

  const { data, isLoading } = useGetStoreAnomalies(storeId!, undefined, {
    query: { enabled: !!storeId, queryKey: getGetStoreAnomaliesQueryKey(storeId!) }
  });

  const loadEvidence = async (anomalyId: number, cameraId: string | null | undefined) => {
    if (evidence[anomalyId]?.events) return;
    setEvidence(prev => ({ ...prev, [anomalyId]: { events: [], sources: [], cameras: [], loading: true } }));
    try {
      const params = new URLSearchParams({ store_id: storeId!, limit: "15" });
      if (cameraId) params.set("camera_id", cameraId);
      const r = await fetch(`/api/events/evidence?${params}`);
      const d = await r.json();
      setEvidence(prev => ({ ...prev, [anomalyId]: { ...d, loading: false } }));
    } catch {
      setEvidence(prev => ({ ...prev, [anomalyId]: { events: [], sources: [], cameras: [], loading: false } }));
    }
  };

  const toggleEvidence = (anomalyId: number, cameraId: string | null | undefined) => {
    if (expandedId === anomalyId) {
      setExpandedId(null);
    } else {
      setExpandedId(anomalyId);
      loadEvidence(anomalyId, cameraId);
    }
  };

  if (isLoading) {
    return (
      <Layout title="Anomaly Center">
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

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="font-bold text-xl uppercase tracking-widest">Active Alerts</div>
          <div className="flex items-center gap-3">
            <div className="font-mono text-sm bg-white border-2 border-black px-4 py-2 font-bold flex items-center gap-2">
              Detected: <span className="text-red-600 text-lg">{data?.total || 0}</span>
            </div>
            <div className="text-xs font-mono bg-yellow-50 border-2 border-black px-3 py-2 text-gray-700">
              Click <strong>VIEW EVIDENCE</strong> → source camera + video + frame
            </div>
          </div>
        </div>

        {anomalies.length > 0 ? (
          <div className="grid gap-6">
            {anomalies.map((anomaly) => {
              const severityColor =
                anomaly.severity === "CRITICAL" ? "bg-red-600 text-white" :
                anomaly.severity === "HIGH"     ? "bg-amber-500 text-black" :
                                                  "bg-blue-600 text-white";
              const isExpanded = expandedId === anomaly.id;
              const ev = evidence[anomaly.id];

              return (
                <NeoCard key={anomaly.id} className={anomaly.severity === "CRITICAL" ? "border-red-600 border-4" : ""} noPadding>
                  <div className="p-5">
                    <div className="flex flex-col md:flex-row gap-6 items-start">

                      {/* Left meta */}
                      <div className="w-full md:w-44 shrink-0 flex flex-col gap-3">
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
                        {anomaly.camera_id && (
                          <div className="text-xs font-mono bg-blue-50 p-2 border-2 border-black">
                            <div className="font-bold text-blue-700 mb-1 border-b border-blue-200 pb-1 flex items-center gap-1">
                              <Camera className="w-3 h-3" /> SOURCE_CAMERA
                            </div>
                            <span className="text-blue-900 font-bold break-all">{anomaly.camera_id}</span>
                          </div>
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 space-y-4">
                        <div>
                          <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-1">
                            {anomaly.anomaly_type}
                          </div>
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
                          <div className="text-sm border-l-4 border-black pl-3 py-1">
                            <span className="font-bold uppercase tracking-wider mr-2 text-xs">Impact:</span>
                            {anomaly.impact}
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="w-full md:w-auto shrink-0 flex md:flex-col gap-2">
                        {!anomaly.resolved_at && (
                          <button className="neo-btn-primary w-full whitespace-nowrap">Acknowledge</button>
                        )}
                        <button
                          onClick={() => toggleEvidence(anomaly.id, anomaly.camera_id)}
                          className={`flex items-center gap-2 justify-center w-full px-3 py-2 font-bold text-sm uppercase border-2 border-black transition-all whitespace-nowrap ${
                            isExpanded ? "bg-black text-white" : "bg-white hover:bg-gray-50"
                          }`}
                        >
                          <Video className="w-4 h-4" />
                          {isExpanded ? "Hide" : "View"} Evidence
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Evidence panel */}
                  {isExpanded && (
                    <div className="border-t-2 border-black bg-gray-950 p-4">
                      <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <FileVideo className="w-4 h-4 text-green-400" />
                        <span className="text-green-400">Data Provenance — Source Evidence</span>
                      </div>

                      {ev?.loading ? (
                        <div className="flex items-center gap-2 text-gray-400 text-sm py-4">
                          <Loader2 className="w-4 h-4 animate-spin" /> Loading evidence from database…
                        </div>
                      ) : ev?.events?.length ? (
                        <>
                          {/* Source video chips */}
                          <div className="flex flex-wrap gap-2 mb-4">
                            {ev.sources.map(src => (
                              <div key={src} className="flex items-center gap-1.5 bg-blue-900 text-blue-100 text-xs font-mono px-2 py-1 border border-blue-700">
                                <Video className="w-3 h-3" />
                                <span>{src}</span>
                              </div>
                            ))}
                            {ev.cameras.map(cam => (
                              <div key={cam} className="flex items-center gap-1.5 bg-purple-900 text-purple-100 text-xs font-mono px-2 py-1 border border-purple-700">
                                <Camera className="w-3 h-3" />
                                <span>{cam}</span>
                              </div>
                            ))}
                          </div>

                          {/* Events table */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs font-mono text-gray-300 border-collapse">
                              <thead>
                                <tr className="border-b border-gray-700 text-gray-500 uppercase tracking-wider">
                                  <th className="text-left py-1 pr-4">Event Type</th>
                                  <th className="text-left py-1 pr-4">Camera</th>
                                  <th className="text-left py-1 pr-4">Source Video</th>
                                  <th className="text-left py-1 pr-4">Frame</th>
                                  <th className="text-left py-1 pr-4">Timestamp</th>
                                  <th className="text-left py-1">Conf</th>
                                </tr>
                              </thead>
                              <tbody>
                                {ev.events.slice(0, 10).map(e => (
                                  <tr key={e.event_id} className="border-b border-gray-800 hover:bg-gray-900">
                                    <td className="py-1 pr-4">
                                      <span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                        e.event_type.includes("BILLING") ? "bg-orange-900 text-orange-200" :
                                        e.event_type === "ENTRY" ? "bg-blue-900 text-blue-200" :
                                        e.event_type.includes("ZONE") ? "bg-purple-900 text-purple-200" :
                                        "bg-gray-800 text-gray-300"
                                      }`}>{e.event_type}</span>
                                    </td>
                                    <td className="py-1 pr-4 text-cyan-400">{e.camera_id}</td>
                                    <td className="py-1 pr-4 text-yellow-400 truncate max-w-[180px]" title={e.metadata?.source_video}>
                                      {e.metadata?.source_video?.replace(/_\d{13}\.mp4$/, ".mp4") || "—"}
                                    </td>
                                    <td className="py-1 pr-4 text-green-400">#{e.metadata?.source_frame ?? "—"}</td>
                                    <td className="py-1 pr-4 text-gray-400">
                                      {e.metadata?.source_timestamp
                                        ? new Date(e.metadata.source_timestamp).toLocaleTimeString()
                                        : new Date(e.timestamp).toLocaleTimeString()}
                                    </td>
                                    <td className="py-1 text-emerald-400">
                                      {e.confidence ? `${(e.confidence * 100).toFixed(0)}%` : "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <p className="text-xs text-gray-600 mt-3 font-mono">
                            Showing {Math.min(ev.events.length, 10)}/{ev.events.length} events ·
                            Each row links to a specific video frame · confidence = detection probability
                          </p>
                        </>
                      ) : (
                        <div className="text-gray-500 text-sm py-4 font-mono">
                          No source evidence found for camera {anomaly.camera_id || "(any)"}.
                          Run the pipeline to generate evidence-tagged events.
                        </div>
                      )}
                    </div>
                  )}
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
