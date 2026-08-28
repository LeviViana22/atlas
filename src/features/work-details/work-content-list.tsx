import { Check, Circle, CircleDot } from "lucide-react";
import type { WorkContents } from "../../domain/work";
import "./work-content-list.css";

interface WorkContentListProps {
  contents: WorkContents;
}

const stateLabels = {
  completed: "Completed",
  current: "Current",
  upcoming: "Not started",
} as const;

export function WorkContentList({ contents }: WorkContentListProps) {
  return (
    <section className="work-contents" aria-labelledby="work-contents-title">
      <header className="work-section-heading">
        <div>
          <span className="eyebrow">Contents</span>
          <h2 id="work-contents-title">{contents.heading}</h2>
        </div>
        <span>{contents.summary}</span>
      </header>

      <ol className="work-contents__list" aria-label={contents.heading}>
        {contents.items.map((item) => {
          const StateIcon =
            item.state === "completed" ? Check : item.state === "current" ? CircleDot : Circle;

          return (
            <li className="work-contents__item" data-state={item.state} key={item.id}>
              <span className="work-contents__index">{item.index}</span>
              <div className="work-contents__title">
                <strong>{item.title}</strong>
                <span>{item.length}</span>
              </div>
              <span className="work-contents__state">
                <StateIcon aria-hidden="true" size={15} strokeWidth={1.8} />
                {stateLabels[item.state]}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
