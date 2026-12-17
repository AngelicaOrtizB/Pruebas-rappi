"use client";

import { useState } from "react";
import Chat from "./Chat";

// Botón flotante + panel lateral con el chat, para preguntar sin salir del dashboard.
// El panel solo se oculta al cerrarlo, así la conversación se conserva.
export default function ChatPanel() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      {!abierto && (
        <button
          onClick={() => setAbierto(true)}
          className="fixed bottom-6 right-6 z-20 rounded-full bg-[#FF4940] px-5 py-3 font-semibold text-white shadow-lg hover:bg-[#E63E36]"
        >
          Pregúntale a los datos
        </button>
      )}
      <aside
        aria-label="Chat con los datos"
        inert={!abierto}
        className={`fixed bottom-0 right-0 top-[53px] z-20 flex w-full max-w-md flex-col border-l border-stone-200 bg-stone-50 p-4 shadow-2xl transition-transform duration-300 ${
          abierto ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">Pregúntale a los datos</h2>
          <button onClick={() => setAbierto(false)} aria-label="Cerrar chat" className="rounded-lg px-2 py-1 text-xl leading-none text-gray-500 hover:bg-stone-200">×</button>
        </div>
        <Chat compacto />
      </aside>
    </>
  );
}
