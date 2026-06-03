import { useParams } from "wouter";
import { useGetStoreCameras, getGetStoreCamerasQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { NeoCard, NeoCardHeader } from "@/components/NeoCard";
import { getStatusColor, formatNumber, formatPercent } from "@/lib/formatters";
import { Video, Activity, Clock, ServerCrash } from "lucide-react";

export default function Cameras() {
  const { storeId } = useParams();

  const { data, isLoading } = useGetStoreCameras(storeId!, {
    query: { enabled: !!storeId, queryKey: getGetStoreCamerasQueryKey(storeId!) }
  });

  if (isLoading) {
    return (
      <Layout title={`Camera Health`}>
        <div className="animate-pulse grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-64 bg-gray-200 border-2 border-black" />)}
        </div>
      </Layout>
    );
  }

  const cameras = data?.cameras || [];

  return (
    <Layout title={`Cameras: ${storeId}`}>
      <div className="space-y-6">
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cameras.map(camera => {
            const isOffline = camera.status.toLowerCase() === "offline";
            
            return (
              <NeoCard key={camera.camera_id} className={isOffline ? "border-red-600 bg-red-50" : ""}>
                <div className="flex justify-between items-start mb-4 border-b-2 border-black pb-4">
                  <div className="flex items-center gap-2">
                    <Video className="w-6 h-6" />
                    <div>
                      <h3 className="font-bold text-lg leading-tight uppercase">{camera.camera_id}</h3>
                      <div className="text-xs font-bold text-gray-500 uppercase tracking-widest">{camera.camera_type || "UNKNOWN"}</div>
                    </div>
                  </div>
                  <div className={`px-2 py-1 text-xs font-bold uppercase tracking-wider border-2 border-black bg-white ${getStatusColor(camera.status)}`}>
                    {camera.status}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center bg-white p-2 border-2 border-black">
                    <div className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Last Event
                    </div>
                    <div className="text-sm font-mono font-bold">
                      {camera.last_event_at ? new Date(camera.last_event_at).toLocaleTimeString() : "NEVER"}
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center bg-white p-2 border-2 border-black">
                    <div className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                      <Activity className="w-3 h-3" /> Event Count
                    </div>
                    <div className="text-sm font-mono font-bold">
                      {formatNumber(camera.event_count)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <div className="p-2 border-2 border-black bg-gray-100 text-center">
                      <div className="text-[10px] font-bold text-gray-500 uppercase mb-1">FPS Est.</div>
                      <div className="font-black font-mono">{camera.fps_estimate || "0"}</div>
                    </div>
                    <div className="p-2 border-2 border-black bg-gray-100 text-center">
                      <div className="text-[10px] font-bold text-gray-500 uppercase mb-1">Uptime</div>
                      <div className={`font-black font-mono ${camera.uptime_pct && camera.uptime_pct < 99 ? 'text-red-600' : 'text-green-600'}`}>
                        {formatPercent((camera.uptime_pct || 0) / 100)}
                      </div>
                    </div>
                  </div>

                  {isOffline && (
                    <div className="mt-4 flex items-center justify-center gap-2 text-red-600 font-bold bg-white p-2 border-2 border-red-600">
                      <ServerCrash className="w-4 h-4" /> RESTART REQUIRED
                    </div>
                  )}
                </div>
              </NeoCard>
            );
          })}
        </div>

        {cameras.length === 0 && (
          <NeoCard className="py-12 flex flex-col items-center justify-center text-center">
            <Video className="w-16 h-16 text-gray-300 mb-4" />
            <h3 className="text-xl font-bold uppercase tracking-widest">No Cameras Found</h3>
            <p className="text-gray-500 mt-2 font-medium">No cameras are currently provisioned for this store.</p>
          </NeoCard>
        )}

      </div>
    </Layout>
  );
}
