import Chat from "@/components/Chat";

export default function ChatPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Pregúntale a los datos de disponibilidad</h1>
      <Chat />
    </main>
  );
}
