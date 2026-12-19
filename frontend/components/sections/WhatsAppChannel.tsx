import { Bell, Camera, GraduationCap, MessageCircle, type LucideIcon } from "lucide-react";
import { whatsappChannelContent as c } from "@/lib/content";
import { config } from "@/lib/config";
import { Reveal } from "@/components/ui/Reveal";
import { trackEvent } from "@/lib/analytics";

const ICONS: Record<string, LucideIcon> = { Camera, Bell, GraduationCap };

export function WhatsAppChannel() {
  return (
    <section id="whatsapp-channel" aria-label={c.heading} className="relative py-16 md:py-24">
      <div className="max-w-4xl mx-auto px-4">
        <Reveal>
          <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--color-primary)]/20 bg-[var(--color-card)] p-6 sm:p-8 md:p-10 transition-colors duration-300 hover:border-[var(--color-primary)]/40"
            style={{ boxShadow: "0 10px 40px -10px color-mix(in oklch, var(--color-primary) 25%, transparent)" }}
          >
            <div className="flex items-center gap-2">
              <MessageCircle size={18} strokeWidth={2.25} className="text-[#25D366]" aria-hidden="true" />
              <span className="text-xs uppercase tracking-widest text-[var(--color-muted)]">
                قناة الواتساب
              </span>
            </div>

            <h2 className="text-2xl md:text-3xl font-black mt-2 text-[var(--color-fg)]">{c.heading}</h2>

            <p className="text-[var(--color-muted)] mt-2 text-sm md:text-base leading-relaxed">
              {c.tagline}
            </p>

            <ul className="mt-6 space-y-3">
              {c.bullets.map((bullet) => {
                const Icon = ICONS[bullet.icon] ?? MessageCircle;
                return (
                  <li key={bullet.text} className="flex items-center gap-3">
                    <span className="h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-[var(--color-subtle)] text-[var(--color-primary)]">
                      <Icon size={18} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="text-sm md:text-base font-medium text-[var(--color-fg)]">
                      {bullet.text}
                    </span>
                  </li>
                );
              })}
            </ul>

            <a
              href={config.whatsappChannel}
              onClick={() => trackEvent("join_whatsapp_channel", { location: "channel_section" })}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex w-full sm:w-auto h-12 px-8 items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#22c55e] text-white font-bold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
            >
              <MessageCircle size={18} strokeWidth={2.25} aria-hidden="true" />
              {c.cta}
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
