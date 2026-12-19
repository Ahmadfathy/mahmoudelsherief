
import { motion, useReducedMotion, type TargetAndTransition } from "framer-motion";
import { Phone, MessageCircle, Mail, Facebook, Instagram, ArrowLeft } from "lucide-react";
import { contactContent } from "@/lib/content";
import { config } from "@/lib/config";
import { Reveal } from "@/components/ui/Reveal";

const iconMap = {
  Phone,
  MessageCircle,
  Mail,
};

// Per-icon hover personality — triggered by hovering/focusing anywhere on the card
const iconHover: Record<string, TargetAndTransition> = {
  Phone: { rotate: [0, -15, 15, -10, 10, 0], transition: { duration: 0.6, ease: "easeInOut" } },
  MessageCircle: { scale: [1, 1.2, 1], transition: { duration: 0.4, ease: "easeInOut" } },
  Mail: { y: [0, -3, 0], rotate: [0, -5, 0], transition: { duration: 0.4, ease: "easeInOut" } },
};

function TikTokIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

/** Phone number / email inside Arabic text: reads left-to-right, and wraps (email before the "@") instead of overflowing. */
function LtrValue({ value }: { value: string }) {
  const at = value.indexOf("@");
  return (
    <span dir="ltr" className="inline-block max-w-full text-right [overflow-wrap:anywhere]">
      {at === -1 ? value : <>{value.slice(0, at)}<wbr />{value.slice(at)}</>}
    </span>
  );
}

export function Contact() {
  const reduceMotion = useReducedMotion();
  const buttonHrefs: Record<string, string> = {
    phone: config.tel,
    whatsapp: config.whatsappContact,
    email: config.mailto,
  };

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="relative py-24 md:py-32 overflow-hidden bg-[var(--color-subtle)]"
    >
      {/* Subtle yellow glow */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at center, color-mix(in srgb, var(--color-primary) 15%, transparent) 0%, transparent 60%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-5 md:px-8">
        {/* Section number */}
        <div
          aria-hidden
          className="section-number text-[10rem] md:text-[14rem] absolute -top-12 md:-top-20 -end-2 md:-end-4 select-none pointer-events-none leading-none"
        >
          10
        </div>

        {/* Heading — centered */}
        <div className="relative max-w-3xl mx-auto mb-12 md:mb-16 text-center">
          <Reveal>
            <div className="inline-flex items-center gap-3 text-sm font-medium uppercase tracking-[0.2em] text-[var(--color-muted)] mb-5">
              <span className="h-px w-8 bg-[var(--color-fg)]" />
              <span>{contactContent.eyebrow}</span>
              <span className="h-px w-8 bg-[var(--color-fg)]" />
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <h2
              id="contact-heading"
              className="text-display-md text-[var(--color-fg)] mb-6"
            >
              {contactContent.title.before}{" "}
              <span className="marker-yellow">
                {contactContent.title.highlight}
              </span>{" "}
              {contactContent.title.after}
            </h2>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="text-lg text-[var(--color-muted)] leading-relaxed">
              {contactContent.brief}
            </p>
          </Reveal>
        </div>

        {/* Contact cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-7 mb-16 mx-auto">
          {contactContent.buttons.map((btn, i) => {
            const Icon = iconMap[btn.icon as keyof typeof iconMap];
            const href = buttonHrefs[btn.type];
            return (
              <Reveal key={i} delay={i * 0.08}>
                <motion.a
                  href={href}
                  target={btn.type !== "phone" ? "_blank" : undefined}
                  rel={btn.type !== "phone" ? "noopener noreferrer" : undefined}
                  whileHover="hover"
                  whileFocus="hover"
                  className="group relative block h-full bg-[var(--color-card)] border border-[var(--color-border)] rounded-3xl p-6 md:p-7 transition-all duration-300 hover:border-[var(--color-secondary)]/40 hover:-translate-y-1 hover:shadow-[0_10px_40px_-10px_rgba(0,0,0,0.08)]"
                >
                  <div className="flex items-center gap-4">
                    <div className="shrink-0 grid place-items-center w-14 h-14 rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] group-hover:bg-[var(--color-primary)] group-hover:text-[var(--color-on-primary)] transition-colors duration-300">
                      <motion.span
                        className="inline-flex"
                        variants={reduceMotion ? undefined : { hover: iconHover[btn.icon] }}
                        initial={{ scale: 0.8, opacity: 0 }}
                        whileInView={{
                          scale: 1,
                          opacity: 1,
                          rotate: 0,
                          y: 0,
                          transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1], rotate: { duration: 0 } },
                        }}
                        viewport={{ once: true, margin: "-50px" }}
                      >
                        {Icon && <Icon size={24} strokeWidth={1.75} />}
                      </motion.span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs uppercase tracking-widest text-[var(--color-muted)] mb-1">
                        {btn.label}
                      </div>
                      <div
                        className="text-base font-semibold text-[var(--color-fg)] text-start"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {btn.type === "whatsapp" ? btn.value : <LtrValue value={btn.value} />}
                      </div>
                    </div>
                  </div>

                  {/* Action indicator */}
                  <div className="mt-5 flex items-center justify-between text-xs uppercase tracking-widest text-[var(--color-muted)]">
                    <span>اضغط للتواصل</span>
                    <ArrowLeft
                      size={14}
                      strokeWidth={2}
                      className="text-[var(--color-primary)] group-hover:-translate-x-1 transition-transform duration-300"
                    />
                  </div>
                </motion.a>
              </Reveal>
            );
          })}
        </div>

        {/* Social media */}
        <Reveal>
          <div className="text-center">
            <p className="text-sm uppercase tracking-[0.25em] text-[var(--color-muted)] mb-5">
              {contactContent.socialHeading}
            </p>
            <div className="flex items-center justify-center gap-4">
              <a
                href={config.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="فيسبوك"
                className="grid place-items-center w-12 h-12 rounded-full border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] transition-all duration-300"
              >
                <Facebook size={20} strokeWidth={1.75} />
              </a>
              <a
                href={config.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="إنستجرام"
                className="grid place-items-center w-12 h-12 rounded-full border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] transition-all duration-300"
              >
                <Instagram size={20} strokeWidth={1.75} />
              </a>
              <a
                href={config.social.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="تيك توك"
                className="grid place-items-center w-12 h-12 rounded-full border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)] transition-all duration-300"
              >
                <TikTokIcon size={20} />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
