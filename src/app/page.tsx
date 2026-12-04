"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { STYLES, type StyleId } from "@/lib/types";

const Preview = dynamic(() => import("@/components/Preview"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-neutral-400">
      Loading preview…
    </div>
  ),
});

export default function Home() {
  const [styleId, setStyleId] = useState<StyleId>("demo");

  return (
    <main className="flex min-h-screen flex-col bg-neutral-950 text-neutral-100">
      <header className="flex items-center justify-between gap-6 border-b border-white/10 px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Kinetic</h1>
          <p className="text-sm text-neutral-400">
            Each word plays the move it names.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => setStyleId(style.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                styleId === style.id
                  ? "bg-white text-neutral-950"
                  : "bg-white/10 text-neutral-200"
              }`}
            >
              {style.label}
            </button>
          ))}
        </div>
      </header>
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="aspect-[9/16] h-[min(80vh,860px)] overflow-hidden rounded-2xl bg-neutral-950 shadow-2xl">
          <Preview styleId={styleId} />
        </div>
      </div>
    </main>
  );
}
