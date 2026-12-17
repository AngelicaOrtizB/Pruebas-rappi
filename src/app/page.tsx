import ChatPanel from "@/components/ChatPanel";
import Dashboard from "@/components/Dashboard";
import { getSerie, getSummary } from "@/lib/availability";

export default function Page() {
  const s = getSummary();
  return (
    <>
      <Dashboard serie={getSerie()} anomalias={s.caidas_anomalas} puntos10s={s.puntos_10s} />
      <ChatPanel />
    </>
  );
}
