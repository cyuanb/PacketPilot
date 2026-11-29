import {
  ArrowRight,
  Check,
  Circle,
  CircleAlert,
  LoaderCircle,
} from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import type { Case } from "../../api/types";
import type { Tab } from "../../app/routes";
import { deriveCaseJourney, type JourneyTarget } from "./journeyState";

const icons = {
  done: Check,
  current: LoaderCircle,
  attention: CircleAlert,
  pending: Circle,
};

export function CaseJourney({
  item,
  setTab,
  openSubjects,
}: {
  item: Case;
  setTab: (tab: Tab) => void;
  openSubjects: () => void;
}) {
  const journey = item.workflow ? deriveCaseJourney(item) : null;
  const stepsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = stepsRef.current;
    const current = container?.querySelector<HTMLElement>(
      '[aria-current="step"]',
    );
    if (!container || !current || container.scrollWidth <= container.clientWidth)
      return;
    container.scrollTo({
      left: Math.max(0, current.offsetLeft - 16),
      behavior: "smooth",
    });
  }, [journey?.currentIndex]);
  if (!journey) return null;
  const go = (target: JourneyTarget) => {
    if (target === "subject") openSubjects();
    else setTab(target);
  };
  return (
    <section
      className={
        "case-journey " + (journey.complete ? "journey-complete" : "")
      }
      aria-label="申请办理进度"
      style={
        {
          "--journey-progress": journey.completion + "%",
        } as CSSProperties
      }
    >
      <div className="journey-heading">
        <div>
          <span className="journey-kicker">
            办理进度 <b>{journey.completion}%</b>
          </span>
          <strong>
            {journey.complete
              ? "当前流程已完成"
              : `第 ${journey.currentIndex + 1} / ${journey.steps.length} 步 · ${journey.stage}`}
          </strong>
          <p className="journey-next-preview">
            <em>{journey.complete ? "流程结果" : "下一步"}</em>
            {journey.nextAction.label}
            <span>{journey.nextAction.reason}</span>
          </p>
        </div>
        <button
          className="primary journey-cta"
          onClick={() => go(journey.nextAction.target)}
        >
          {journey.complete ? "查看检查概览" : journey.nextAction.label}
          <ArrowRight size={15} />
        </button>
      </div>
      <div className="journey-steps" ref={stepsRef}>
        {journey.steps.map((step, index) => {
          const Icon = icons[step.status];
          return (
            <button
              key={step.id}
              className={
                "journey-step " +
                step.status +
                (index === journey.currentIndex ? " current-step" : "")
              }
              aria-current={
                index === journey.currentIndex ? "step" : undefined
              }
              onClick={() => go(step.tab)}
            >
              <span className="journey-step-number">
                {step.status === "done" ? <Icon size={15} /> : index + 1}
              </span>
              <span>
                <strong>{step.label}</strong>
                <small>{step.summary}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="journey-signals">
        <span>
          材料确认 {item.workflow.confirmed_material_count}/
          {item.workflow.material_count}
        </span>
        {item.workflow.open_work_count > 0 && (
          <span>
            待办 {item.workflow.open_work_count}
            {item.workflow.overdue_work_count > 0
              ? ` · ${item.workflow.overdue_work_count} 逾期`
              : ""}
          </span>
        )}
        {item.workflow.active_grant_count > 0 && (
          <span>协作授权 {item.workflow.active_grant_count}</span>
        )}
        {item.workflow.pending_submission_count > 0 && (
          <span>待处理收集 {item.workflow.pending_submission_count}</span>
        )}
      </div>
    </section>
  );
}
