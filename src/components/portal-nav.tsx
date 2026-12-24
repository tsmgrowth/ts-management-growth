import { signOutClient } from "@/app/portal/actions";
import { LogoMark } from "./logo";
import { InstallPrompt } from "./install-prompt";

export function PortalNav({ name }: { name: string }) {
  return (
    <>
    <div className="border-b border-line bg-navy-900 text-white">
      <div className="container-x flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
        <span className="flex items-center gap-3">
          <LogoMark light />
          <strong className="text-base font-semibold text-white/70">Client portal</strong>
        </span>
        <span className="ml-auto flex items-center gap-4">
          <span className="text-xs text-white/60">{name}</span>
          <form action={signOutClient} className="flex items-center">
            <button className="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">Sign out</button>
          </form>
        </span>
      </div>
    </div>
    <InstallPrompt />
    </>
  );
}
