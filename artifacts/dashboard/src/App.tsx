import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Overview from "@/pages/Overview";
import StoreDashboard from "@/pages/StoreDashboard";
import ZoneAnalytics from "@/pages/ZoneAnalytics";
import QueueAnalytics from "@/pages/QueueAnalytics";
import VisitorAnalytics from "@/pages/VisitorAnalytics";
import AnomalyCenter from "@/pages/AnomalyCenter";
import Insights from "@/pages/Insights";
import Cameras from "@/pages/Cameras";
import PipelineStatus from "@/pages/PipelineStatus";
import ReviewerCenter from "@/pages/ReviewerCenter";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchInterval: 30000, // auto-refresh every 30s as requested
      retry: false,
    }
  }
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Overview} />
      <Route path="/store/:storeId" component={StoreDashboard} />
      <Route path="/store/:storeId/zones" component={ZoneAnalytics} />
      <Route path="/store/:storeId/queue" component={QueueAnalytics} />
      <Route path="/store/:storeId/visitors" component={VisitorAnalytics} />
      <Route path="/store/:storeId/anomalies" component={AnomalyCenter} />
      <Route path="/store/:storeId/insights" component={Insights} />
      <Route path="/store/:storeId/cameras" component={Cameras} />
      <Route path="/pipeline" component={PipelineStatus} />
      <Route path="/reviewer" component={ReviewerCenter} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
