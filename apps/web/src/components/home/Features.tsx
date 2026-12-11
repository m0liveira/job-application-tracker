import { BellRing, ChartColumn, MousePointerClick, PencilLine, Sheet, ShieldCheck, type LucideIcon } from 'lucide-react';
import { HomeSection } from './HomeSection';

const FEATURES: { Icon: LucideIcon; title: string; text: string }[] = [
  {
    Icon: MousePointerClick,
    title: 'Save from the job page',
    text: 'Click the extension on a posting. Company, role, location and salary are filled in for you to check, and it warns you before saving the same job twice.',
  },
  {
    Icon: BellRing,
    title: 'See what needs you',
    text: "Follow-ups that are due, applications waiting on a reply and saved jobs you haven't applied to yet, all on one screen.",
  },
  {
    Icon: ChartColumn,
    title: 'Statistics that mean something',
    text: 'Response rate, median time to reply, ghosted applications, applications per week, your pipeline and which sources get replies.',
  },
  {
    Icon: PencilLine,
    title: 'Small edits without the sheet',
    text: 'Record a reply, change a status, set a follow-up date or add notes from the website. Changes go straight to your sheet.',
  },
  {
    Icon: Sheet,
    title: 'Works with your sheet',
    text: 'Bring your existing rows. Add your own columns and formulas next to the tracker’s; it never touches them.',
  },
  {
    Icon: ShieldCheck,
    title: 'No account, no tracking',
    text: "There's no sign-up and no analytics. The website and extension only talk to the script in your own sheet.",
  },
];

export function Features() {
  return (
    <HomeSection
      id="features"
      title="Less copying, more applying"
      intro="Keeping a spreadsheet up to date by hand is tedious, and a wall of rows doesn't tell you much. The tracker does the typing and shows you what matters."
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {FEATURES.map(({ Icon, title, text }) => (
          <li key={title} className="rounded-lg border border-border bg-surface p-(--card-padding) shadow-card">
            <span className="inline-flex size-9 items-center justify-center rounded-md bg-primary-soft text-primary-soft-foreground">
              <Icon size={18} strokeWidth={1.75} aria-hidden />
            </span>
            <h3 className="mt-4 text-md font-semibold tracking-tight">{title}</h3>
            <p className="mt-2 text-base text-pretty text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
