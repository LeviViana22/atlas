import { ArrowLeft } from "lucide-react";
import "./work-details-screen.css";

interface WorkNotFoundScreenProps {
  onBack: () => void;
}

export function WorkNotFoundScreen({ onBack }: WorkNotFoundScreenProps) {
  return (
    <main className="work-details-screen">
      <div className="work-details__not-found">
        <span className="eyebrow">Item unavailable</span>
        <h1>This work is not in the library</h1>
        <button className="button button--primary" onClick={onBack} type="button">
          <ArrowLeft aria-hidden="true" size={16} />
          Return to library
        </button>
      </div>
    </main>
  );
}
