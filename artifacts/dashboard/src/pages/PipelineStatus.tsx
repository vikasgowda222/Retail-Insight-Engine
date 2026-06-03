import { useGetPipelineStatus, getGetPipelineStatusQueryKey, useRunPipeline } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { formatNumber } from "@/lib/formatters";
import { Play, Database, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function PipelineStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useGetPipelineStatus({
    query: { queryKey: getGetPipelineStatusQueryKey() }
  });

  const runPipeline = useRunPipeline();

  const handleRun = () => {
    runPipeline.mutate(
      { data: { store_ids: null, force_reprocess: false } },
      {
        onSuccess: () => {
          toast({
            title: "Pipeline Triggered",
            description: "Event detection pipeline has started successfully.",
            variant: "default",
          });
          queryClient.invalidateQueries({ queryKey: getGetPipelineStatusQueryKey() });
        },
        onError: () => {
          toast({
            title: "Pipeline Failed",
            description: "Failed to trigger the pipeline.",
            variant: "destructive",
          });
        }
      }
    );
  };

  if (isLoading) {
    return (
      <Layout title="Pipeline Status">
        <div className="animate-pulse space-y-6">
          <div className="h-64 bg-gray-200 border-2 border-black" />
          <div className="h-40 bg-gray-200 border-2 border-black" />
        </div>
      </Layout>
    );
  }

  const isRunning = data?.status === "RUNNING";
  const hasErrors = data?.errors && data.errors.length > 0;

  return (
    <Layout title="Pipeline Status">
      <div className="space-y-6 max-w-4xl mx-auto">
        
        <NeoCard className="border-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 shrink-0 border-4 border-black flex flex-col items-center justify-center bg-[#F5F5F0]">
                {isRunning ? (
                  <div className="w-8 h-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
                ) : hasErrors ? (
                  <AlertCircle className="w-12 h-12 text-red-600" />
                ) : (
                  <CheckCircle2 className="w-12 h-12 text-green-600" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-1">Current Status</div>
                <div className={`text-4xl font-black uppercase ${isRunning ? 'text-blue-600' : hasErrors ? 'text-red-600' : 'text-green-600'}`}>
                  {data?.status || "UNKNOWN"}
                </div>
                <div className="text-sm font-mono mt-2 bg-gray-100 px-2 py-1 inline-block border border-black">
                  LAST_RUN: {data?.last_run_at ? new Date(data.last_run_at).toLocaleString() : "NEVER"}
                </div>
              </div>
            </div>
            
            <button 
              onClick={handleRun}
              disabled={isRunning || runPipeline.isPending}
              className={`neo-btn-primary h-16 px-8 text-lg ${isRunning ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Play className="w-6 h-6 mr-2" fill="currentColor" />
              {isRunning ? "Running..." : "Trigger Pipeline"}
            </button>
          </div>
        </NeoCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <FileText className="w-4 h-4" /> Processed Files
            </div>
            <div className="text-5xl font-black tabular-nums">{formatNumber(data?.processed_files)}</div>
          </NeoCard>
          <NeoCard>
            <div className="flex items-center gap-3 mb-2 text-gray-600 font-bold uppercase text-xs tracking-wider">
              <Database className="w-4 h-4" /> Total Events Ingested
            </div>
            <div className="text-5xl font-black tabular-nums">{formatNumber(data?.total_events)}</div>
          </NeoCard>
        </div>

        {hasErrors && (
          <NeoCard className="bg-red-50 border-red-600 border-2">
            <NeoCardHeader title="Pipeline Errors" />
            <div className="space-y-2 mt-4 font-mono text-sm text-red-900 bg-white p-4 border-2 border-red-600 max-h-[300px] overflow-y-auto">
              {data.errors?.map((err, i) => (
                <div key={i} className="pb-2 border-b border-red-200 last:border-0 last:pb-0">
                  {err}
                </div>
              ))}
            </div>
          </NeoCard>
        )}

      </div>
    </Layout>
  );
}
