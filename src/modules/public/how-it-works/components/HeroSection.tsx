// src/modules/public/how-it-works/components/HeroSection.tsx
import { Layers, GraduationCap, UserCheck, Building2, ArrowRight } from "lucide-react";
import { DEFAULT_PAGE_SECTIONS } from "@/modules/public/landing-content/defaults";

export interface EcosystemFlowNode {
  step: string;
  role: string;
  title: string;
  desc: string;
}

interface HeroSectionProps {
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  ecosystemFlow?: EcosystemFlowNode[];
}

const FLOW_STYLES = [
  { icon: GraduationCap, accent: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  { icon: UserCheck, accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  { icon: Building2, accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
];

export function HeroSection({
  badgeText,
  title,
  subtitle,
  ecosystemFlow,
}: HeroSectionProps) {
  const defaultHero = DEFAULT_PAGE_SECTIONS["how-it-works"].hero;
  const fallbackFlow = Array.isArray(defaultHero.content_json.ecosystemFlow)
    ? (defaultHero.content_json.ecosystemFlow as EcosystemFlowNode[])
    : [];
  const flowNodes =
    Array.isArray(ecosystemFlow) && ecosystemFlow.length > 0 ? ecosystemFlow : fallbackFlow;

  return (
    <header className="border-b border-border/60 pt-6 max-md:pt-16 pb-10 md:pt-10 md:pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
          <Layers className="h-3.5 w-3.5" />
          {badgeText || defaultHero.badge_text}
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-foreground tracking-tight leading-tight wrap-anywhere">
          {title || defaultHero.title}
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed wrap-anywhere">
          {subtitle || defaultHero.subtitle}
        </p>

        {/* How the 3 Roles Connect Flow */}
        {flowNodes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-6 text-left">
            {flowNodes.slice(0, 3).map((node, idx) => {
              const style = FLOW_STYLES[idx % FLOW_STYLES.length]!;
              const Icon = style.icon;
              return (
                <div
                  key={node.step || idx}
                  className="relative bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] wrap-anywhere"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center ${style.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {node.step} • {node.role}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-foreground mb-1">{node.title}</h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">{node.desc}</p>
                  {idx < 2 && (
                    <ArrowRight className="hidden md:block w-4 h-4 text-muted-foreground/60 absolute -right-3 top-1/2 -translate-y-1/2 z-10" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
