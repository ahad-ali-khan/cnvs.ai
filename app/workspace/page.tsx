
import { Suspense } from "react";
import WorkspaceClient from "./WorkspaceClient";

export default function WorkspacePage() {
    return (
        <Suspense fallback={<div className="bg-[#e5e5e5] h-screen w-screen flex items-center justify-center text-[#a3a3a3] font-vt323 text-xl tracking-widest uppercase">Loading CNVS AI...</div>}>
            <WorkspaceClient />
        </Suspense>
    );
}
