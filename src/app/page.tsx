import { LandingFilm } from "@/components/landing/LandingFilm";
import { ThemeAttribute } from "@/components/ThemeAttribute";

export default function Home() {
  return (
    <div data-theme="landing" className="min-h-full bg-paper text-ink">
      <ThemeAttribute theme="landing" />
      <LandingFilm />
    </div>
  );
}
