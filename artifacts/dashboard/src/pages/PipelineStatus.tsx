import { useState, useEffect, useRef, useCallback } from "react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import {
  Upload, Play, CheckCircle2, Loader2, AlertTriangle,
  Video, Scan, Navigation, Users, Map, Zap, BarChart2, Lightbulb,
  ChevronRight, Activity, FileVideo, Eye, ExternalLink,
} from "lucide-react";
import { Link } from "wouter";
import { formatNumber } from "@/lib/formatters";

// ─── Types ────────────────────────────────────────────────────────────────────
interface VideoFile {
  filename: string;
  size_mb: number;
  camera_type: "entry" | "zone" | "billing" | "unknown";
  camera_label: string;
  last_modified: string;
}

interface JobStatus {
  job_id: string;
  status: "pending" | "running" | "completed" | "failed" | "unknown";
  stage: string;
  stages_completed: string[];
  frames_processed: number;
  events_generated: number;
  visitors_detected: number;
  confidence: number;
  logs: string[];
  files: string[];
  current_file: string;
  processed_files: number;
  total_events: number;
  last_run_at: string | null;
}

// ─── Pipeline stage config ────────────────────────────────────────────────────
const PIPELINE_STAGES = [
  { id: "VIDEO_DECODE",        label: "Video\nDecode",         icon: Video      },
  { id: "DETECTION",           label: "Person\nDetection",     icon: Scan       },
  { id: "TRACKING",            label: "Visitor\nTracking",     icon: Navigation },
  { id: "IDENTITY_RESOLUTION", label: "Identity\nResolution",  icon: Users      },
  { id: "ZONE_MAPPING",        label: "Zone\nMapping",         icon: Map        },
  { id: "EVENT_GENERATION",    label: "Event\nGeneration",     icon: Zap        },
  { id: "ANALYTICS",           label: "Analytics",             icon: BarChart2  },
  { id: "INSIGHTS",            label: "AI\nInsights",          icon: Lightbulb  },
];

const CAM_COLORS: Record<string, string> = {
  entry:   "bg-blue-600 text-white",
  zone:    "bg-violet-600 text-white",
  billing: "bg-orange-500 text-white",
  unknown: "bg-gray-400 text-white",
};

// ─── Main component ───────────────────────────────────────────────────────────
export default function PipelineStatus() {
  const [videos, setVideos]             = useState<VideoFile[]>([]);
  const [selectedStore, setSelectedStore] = useState("store_1076");
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [currentJob, setCurrentJob]     = useState<JobStatus | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploading, setUploading]       = useState(false);
  const [uploadMsg, setUploadMsg]       = useState("");
  const logsRef  = useRef<HTMLDivElement>(null);
  const pollRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileRef  = useRef<HTMLInputElement>(null);

  // Load video library
const loadVideos = useCallback(async () => {
  try {
    const r = await fetch("/api/pipeline/videos");

    console.log("VIDEO STATUS:", r.status);

    const d = await r.json();

    console.log("VIDEO RESPONSE:", d);
    console.log("VIDEO COUNT:", d?.videos?.length);

    setVideos(d.videos || []);
  } catch (e) {
    console.error("VIDEO ERROR:", e);
  }
}, []);

  useEffect(() => {
    loadVideos();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [loadVideos]);

  // Auto-scroll logs
  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [currentJob?.logs?.length]);

  // Poll progress
  const startPolling = useCallback((jobId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const r  = await fetch(`/api/pipeline/jobs/${jobId}`);
        const d: JobStatus = await r.json();
        setCurrentJob(d);
        if (d.status === "completed" || d.status === "failed") {
          clearInterval(pollRef.current!);
          setIsProcessing(false);
          loadVideos();
        }
      } catch { /* ignore */ }
    }, 1500);
  }, [loadVideos]);

  // Trigger pipeline
  const handleProcess = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    const files = selectedFiles.size > 0 ? Array.from(selectedFiles) : videos.map(v => v.filename);
    try {
      const r = await fetch("/api/pipeline/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store_id: selectedStore, files }),
      });
      const d = await r.json();
      setCurrentJob({
        job_id: d.job_id, status: "running", stage: "VIDEO_DECODE",
        stages_completed: [], frames_processed: 0, events_generated: 0,
        visitors_detected: 0, confidence: 0,
        logs: [`[${new Date().toLocaleTimeString()}] Pipeline ${d.job_id.slice(0,8)} started → ${files.length} file(s)`],
        files, current_file: "", processed_files: 0, total_events: 0,
        last_run_at: new Date().toISOString(),
      });
      startPolling(d.job_id);
    } catch { setIsProcessing(false); }
  };

  // Upload video
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg(`Uploading ${file.name}…`);
    const fd = new FormData();
    fd.append("video", file);
    try {
      const r = await fetch("/api/pipeline/upload", { method: "POST", body: fd });
      const d = await r.json();
      setUploadMsg(`✓ ${d.filename} (${d.size_mb}MB · ${d.camera_label})`);
      await loadVideos();
    } catch { setUploadMsg("Upload failed"); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  const toggleFile = (f: string) =>
    setSelectedFiles(prev => { const n = new Set(prev); n.has(f) ? n.delete(f) : n.add(f); return n; });

  const stageStatus = (id: string): "done" | "active" | "pending" => {
    if (!currentJob) return "pending";
    if (currentJob.stages_completed?.includes(id)) return "done";
    if (currentJob.stage === id) return "active";
    return "pending";
  };

  const progressPct = currentJob
    ? Math.round(((currentJob.stages_completed?.length ?? 0) / PIPELINE_STAGES.length) * 100)
    : 0;

  return (
    <Layout title="Processing Center">
      <div className="space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-widest text-gray-500">
            Upload Videos → Process → Watch Pipeline → Explore Analytics
          </p>
          {currentJob?.status === "completed" && (
            <Link href={`/store/${selectedStore}`}>
              <button className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white font-black text-sm uppercase border-2 border-black shadow-[4px_4px_0px_black] hover:shadow-[2px_2px_0px_black] hover:translate-x-0.5 hover:translate-y-0.5 transition-all">
                View Dashboard <ExternalLink className="w-4 h-4" />
              </button>
            </Link>
          )}
        </div>

        {/* Video Library */}
        <NeoCard noPadding>
          <div className="p-4 border-b-2 border-black bg-black text-white flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-lg font-bold uppercase tracking-widest flex items-center gap-2">
              <FileVideo className="w-5 h-5" /> Video Library
              <span className="text-xs font-normal bg-white text-black px-2 py-0.5 ml-1">{videos.length} FILES</span>
            </h2>
            <div className="flex items-center gap-3">
              {uploadMsg && <span className="text-xs text-green-300 font-mono max-w-xs truncate">{uploadMsg}</span>}
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-2 px-3 py-1.5 bg-white text-black font-bold border-2 border-white text-sm uppercase hover:bg-gray-100"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Upload Video
              </button>
              <input ref={fileRef} type="file" accept="video/*,.mp4,.mov,.avi" onChange={handleUpload} className="hidden" />
            </div>
          </div>

          {videos.length === 0 ? (
            <div className="p-12 text-center">
              <FileVideo className="w-12 h-12 mx-auto text-gray-300 mb-3" />
              <p className="font-bold text-gray-500 uppercase tracking-widest text-sm">No video files found</p>
              <p className="text-xs text-gray-400 mt-1">Upload MP4 files to begin processing</p>
            </div>
          ) : (
            <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
              {videos.map(v => {
                const isSel = selectedFiles.has(v.filename);
                const isCur = currentJob?.current_file === v.filename;
                return (
                  <div
                    key={v.filename}
                    onClick={() => toggleFile(v.filename)}
                    className={`border-2 p-3 cursor-pointer transition-all select-none ${
                      isSel ? "border-black bg-black text-white shadow-[4px_4px_0px_black]" :
                      isCur ? "border-green-500 bg-green-50" :
                      "border-gray-300 hover:border-black bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <span className={`text-[9px] font-black px-1.5 py-0.5 uppercase ${CAM_COLORS[v.camera_type]}`}>
                        {v.camera_type}
                      </span>
                      {isSel && <CheckCircle2 className="w-4 h-4 text-white flex-shrink-0" />}
                      {isCur && <Loader2 className="w-4 h-4 text-green-600 animate-spin flex-shrink-0" />}
                    </div>
                    <Video className={`w-7 h-7 mb-2 ${isSel ? "text-gray-400" : "text-gray-300"}`} />
                    <p className={`text-[10px] font-bold truncate ${isSel ? "text-white" : "text-gray-700"}`}
                       title={v.filename}>
                      {v.filename.replace(/\.[^.]+$/, "").replace(/_\d{13}$/, "").slice(0, 18)}
                    </p>
                    <p className={`text-[10px] mt-0.5 ${isSel ? "text-gray-400" : "text-gray-500"}`}>{v.size_mb}MB</p>
                  </div>
                );
              })}
            </div>
          )}
          {selectedFiles.size > 0 && (
            <p className="px-4 pb-3 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              {selectedFiles.size} selected · click to deselect · leave all unselected to process everything
            </p>
          )}
        </NeoCard>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-1">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1">Target Store</label>
            <select
              value={selectedStore}
              onChange={e => setSelectedStore(e.target.value)}
              className="w-full border-2 border-black p-2.5 font-bold bg-white focus:outline-none shadow-[3px_3px_0px_black] text-sm"
            >
              <option value="store_1076">Purplle Mumbai 1076</option>
              <option value="ST1008">Purplle Store 1008</option>
              <option value="store_1076_alt">Purplle Mumbai 1076 (Alt)</option>
            </select>
          </div>
          <button
            onClick={handleProcess}
            disabled={isProcessing || videos.length === 0}
            className={`flex items-center gap-3 px-10 py-3.5 font-black text-lg uppercase border-2 border-black transition-all whitespace-nowrap ${
              isProcessing
                ? "bg-gray-200 text-gray-500 cursor-not-allowed shadow-none"
                : "bg-black text-white shadow-[6px_6px_0px_#16a34a] hover:shadow-[3px_3px_0px_#16a34a] hover:translate-x-0.5 hover:translate-y-0.5"
            }`}
          >
            {isProcessing
              ? <><Loader2 className="w-5 h-5 animate-spin" /> Processing…</>
              : <><Play className="w-5 h-5" /> Process Store</>
            }
          </button>
        </div>

        {/* Pipeline visualization */}
        {currentJob && (
          <NeoCard>
            <div className="flex items-center justify-between mb-3">
              <NeoCardHeader title="Pipeline Status" />
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] text-gray-500">{currentJob.job_id.slice(0, 12)}…</span>
                <span className={`px-2 py-0.5 text-xs font-black uppercase border-2 border-black ${
                  currentJob.status === "completed" ? "bg-green-100 text-green-800" :
                  currentJob.status === "failed"    ? "bg-red-100 text-red-800" :
                                                      "bg-yellow-100 text-yellow-800"
                }`}>{currentJob.status}</span>
              </div>
            </div>

            {/* Overall progress bar */}
            <div className="h-2.5 bg-gray-200 border border-black mb-5">
              <div className="h-full bg-black transition-all duration-700" style={{ width: `${progressPct}%` }} />
            </div>

            {/* Stage boxes */}
            <div className="flex items-stretch overflow-x-auto gap-0 pb-1">
              {PIPELINE_STAGES.map((s, idx) => {
                const st = stageStatus(s.id);
                const Icon = s.icon;
                return (
                  <div key={s.id} className="flex items-center min-w-0">
                    <div className={`flex flex-col items-center justify-center px-2 py-2 border-2 border-black min-w-[72px] flex-1 transition-all duration-300 ${
                      st === "done"   ? "bg-green-100" :
                      st === "active" ? "bg-yellow-100 shadow-[3px_3px_0px_black] -translate-y-0.5" :
                                        "bg-white"
                    }`}>
                      <div className={`w-7 h-7 border-2 border-black flex items-center justify-center mb-1 ${
                        st === "done"   ? "bg-green-500" :
                        st === "active" ? "bg-yellow-400" :
                                          "bg-gray-100"
                      }`}>
                        {st === "done"   ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> :
                         st === "active" ? <Loader2 className="w-3.5 h-3.5 text-black animate-spin" /> :
                                           <Icon className="w-3.5 h-3.5 text-gray-400" />}
                      </div>
                      <span className="text-[8px] font-black uppercase text-center leading-tight tracking-wide whitespace-pre-line">
                        {s.label}
                      </span>
                    </div>
                    {idx < PIPELINE_STAGES.length - 1 && (
                      <ChevronRight className={`w-4 h-4 flex-shrink-0 ${st === "done" ? "text-green-500" : "text-gray-300"}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </NeoCard>
        )}

        {/* Live stats */}
        {currentJob && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Frames Processed",  val: formatNumber(currentJob.frames_processed),  icon: Activity,  color: "text-blue-600"   },
              { label: "Events Generated",  val: formatNumber(currentJob.events_generated),  icon: Zap,       color: "text-orange-600" },
              { label: "Visitors Detected", val: formatNumber(currentJob.visitors_detected), icon: Users,     color: "text-violet-600" },
              { label: "Avg Confidence",    val: currentJob.confidence ? `${(currentJob.confidence * 100).toFixed(1)}%` : "—", icon: Eye, color: "text-green-600" },
            ].map(({ label, val, icon: Icon, color }) => (
              <NeoCard key={label} className="flex items-center gap-3">
                <Icon className={`w-8 h-8 flex-shrink-0 ${color}`} />
                <div>
                  <div className={`text-2xl font-black tabular-nums ${color}`}>{val}</div>
                  <div className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">{label}</div>
                </div>
              </NeoCard>
            ))}
          </div>
        )}

        {/* Processing log */}
        {currentJob && currentJob.logs.length > 0 && (
          <NeoCard noPadding>
            <div className="p-3 border-b-2 border-black bg-black text-white flex items-center justify-between">
              <span className="text-sm font-bold uppercase tracking-widest font-mono flex items-center gap-2">
                <Activity className="w-4 h-4" /> Processing Log
              </span>
              <span className="text-xs text-gray-400 font-mono">{currentJob.logs.length} lines</span>
            </div>
            <div ref={logsRef} className="h-72 overflow-y-auto bg-gray-950 p-4 font-mono text-xs leading-5">
              {currentJob.logs.map((line, i) => (
                <div key={i} className={
                  line.includes("[DONE]")    ? "text-green-400 font-bold mb-0.5" :
                  line.includes("[ERROR]")   ? "text-red-400 mb-0.5" :
                  line.includes("[DETECT]")  ? "text-cyan-300 mb-0.5" :
                  line.includes("[DECODE]")  ? "text-blue-300 mb-0.5" :
                  line.includes("[TRACK]")   ? "text-yellow-300 mb-0.5" :
                  line.includes("[ID_RES]")  ? "text-pink-300 mb-0.5" :
                  line.includes("[ZONE]")    ? "text-purple-300 mb-0.5" :
                  line.includes("[EVENTS]")  ? "text-orange-300 mb-0.5" :
                  line.includes("[ANALYTICS]") || line.includes("[INSIGHTS]") ? "text-green-300 mb-0.5" :
                  "text-gray-400 mb-0.5"
                }>{line}</div>
              ))}
              {isProcessing && <div className="text-green-400 animate-pulse mt-1">▌</div>}
            </div>
          </NeoCard>
        )}

        {/* Completion panel */}
        {currentJob?.status === "completed" && (
          <NeoCard className="bg-green-50 border-green-500">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-12 h-12 text-green-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="text-xl font-black uppercase text-green-800">Pipeline Complete ✓</h3>
                <p className="text-sm text-green-700 mt-1">
                  {currentJob.processed_files || currentJob.files?.length || 0} video(s) processed →{" "}
                  <strong>{formatNumber(currentJob.events_generated)}</strong> events ingested →{" "}
                  <strong>{formatNumber(currentJob.visitors_detected)}</strong> visitors detected
                </p>
                <p className="text-xs text-green-600 mt-2 font-mono">
                  All events tagged with: source_video · source_frame · timestamp · camera_id · confidence · bounding_box
                </p>
              </div>
              <div className="flex flex-col gap-2 flex-shrink-0">
                <Link href={`/store/${selectedStore}`}>
                  <button className="flex items-center gap-2 px-4 py-2 bg-black text-white font-bold border-2 border-black shadow-[4px_4px_0px_#16a34a] hover:shadow-[2px_2px_0px_#16a34a] transition-all text-sm uppercase w-full">
                    Dashboard <ExternalLink className="w-4 h-4" />
                  </button>
                </Link>
                <Link href={`/store/${selectedStore}/anomalies`}>
                  <button className="flex items-center gap-2 px-4 py-2 bg-white text-black font-bold border-2 border-black text-sm uppercase hover:bg-gray-50 w-full">
                    Anomalies <AlertTriangle className="w-4 h-4" />
                  </button>
                </Link>
              </div>
            </div>
          </NeoCard>
        )}

        {/* Data provenance info (idle state) */}
        {!currentJob && (
          <NeoCard>
            <NeoCardHeader title="Data Provenance — How It Works" />
            <p className="text-sm text-gray-600 mt-3 mb-4">
              Every metric is traceable to its source video frame. Click <strong>Process Store</strong> above to run the full pipeline on the uploaded videos.
            </p>
            <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
              {["Upload Videos","→","Person Detection","→","Visitor Tracking","→","Zone Mapping","→",
                "Event Generation","→","Session Building","→","Anomaly Detection","→","AI Insights","→","Dashboard"].map((step, i) => (
                <span key={i} className={step === "→" ? "text-gray-400 mx-0.5" :
                  "px-2 py-1 bg-black text-white font-bold border border-black text-[10px] uppercase"}>
                  {step}
                </span>
              ))}
            </div>
            <div className="mt-4 p-3 bg-gray-50 border-2 border-gray-300 font-mono text-xs text-gray-600">
              <div className="font-bold text-black mb-1 uppercase text-[10px] tracking-widest">Each event stores:</div>
              source_video · source_frame · camera_id · timestamp · bounding_box[x1,y1,x2,y2] · confidence · visitor_id · zone_id
            </div>
          </NeoCard>
        )}

      </div>
    </Layout>
  );
}
