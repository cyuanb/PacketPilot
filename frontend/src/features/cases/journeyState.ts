/** Derives the shared five-step journey shown across every case tab. */
import type { Case } from "../../api/types";
import type { Tab } from "../../app/routes";

export type JourneyStatus = "done" | "current" | "attention" | "pending";
export type JourneyTarget = Tab | "subject";

export type JourneyStep = {
  id: "subject" | "requirements" | "materials" | "review" | "delivery";
  label: string;
  summary: string;
  tab: JourneyTarget;
  status: JourneyStatus;
};

export type CaseJourney = {
  steps: JourneyStep[];
  currentIndex: number;
  stage: string;
  completion: number;
  complete: boolean;
  nextAction: {
    label: string;
    reason: string;
    target: JourneyTarget;
  };
};

const deliveryLabels: Record<string, string> = {
  not_recorded: "尚未记录提交",
  submitted: "已记录提交，等待回执",
  received: "已记录收到",
  returned: "材料包被退回",
};

export function deriveCaseJourney(item: Case): CaseJourney {
  const workflow = item.workflow;
  const subjectDone = !item.scenario || workflow.subject_valid;
  const sourceDone = workflow.readable_source_count > 0;
  const rulesDone = workflow.rules_current;
  const materialsPrepared =
    workflow.material_count > 0 &&
    workflow.unreadable_material_count === 0;
  const checkComplete =
    item.checklist.can_export && item.checklist.status === "ready";
  const checkHasProblems =
    item.checklist.can_export &&
    (workflow.problem_count > 0 || item.checklist.status !== "ready");
  const delivery = workflow.latest_packet?.delivery_status || "not_recorded";

  const subjectStatus: JourneyStatus = subjectDone ? "done" : "current";
  const requirementsStatus: JourneyStatus = rulesDone
    ? "done"
    : sourceDone
      ? "attention"
      : "pending";
  const materialsStatus: JourneyStatus = materialsPrepared
    ? "done"
    : workflow.material_count > 0
      ? "attention"
      : rulesDone
        ? "current"
        : "pending";
  const reviewStatus: JourneyStatus = checkComplete
    ? "done"
    : item.checklist.stale ||
        checkHasProblems ||
        item.checklist.run_id ||
        workflow.unreadable_material_count > 0
      ? "attention"
      : rulesDone && materialsPrepared
        ? "current"
        : "pending";
  const deliveryStatus: JourneyStatus = delivery === "received"
    ? "done"
    : delivery === "returned"
      ? "attention"
      : workflow.packet_count > 0
        ? "current"
        : checkComplete
          ? "current"
          : "pending";

  const steps: JourneyStep[] = [
    {
      id: "subject",
      label: "申请主体",
      summary: subjectDone
        ? item.scenario
          ? `${workflow.applicant_count} 个有效申请主体`
          : "通用事项，主体按需关联"
        : "尚未关联有效的申请主体",
      tab: "subject",
      status: subjectStatus,
    },
    {
      id: "requirements",
      label: "通知与要求",
      summary: rulesDone
        ? `${workflow.requirement_count} 项要求已启用`
        : sourceDone
          ? "通知已读取，要求待确认"
          : "尚未导入可读取的通知",
      tab: "rules",
      status: requirementsStatus,
    },
    {
      id: "materials",
      label: "材料准备",
      summary: workflow.material_count
        ? `${workflow.material_count} 份材料 · ${workflow.confirmed_material_count} 份已确认${
            workflow.unreadable_material_count
              ? ` · ${workflow.unreadable_material_count} 份待核对`
              : ""
          }`
        : "尚未上传或引用材料",
      tab: "documents",
      status: materialsStatus,
    },
    {
      id: "review",
      label: "检查与补件",
      summary: checkComplete
        ? "当前检查已完成，可以交付"
        : item.checklist.stale
          ? "输入已变化，需要重新预检"
          : item.checklist.can_export
            ? `${workflow.problem_count} 个阻塞问题待处理${
                workflow.issue_counts.requested
                  ? ` · ${workflow.issue_counts.requested} 已索取`
                  : workflow.issue_counts.submitted
                    ? ` · ${workflow.issue_counts.submitted} 待复检`
                    : ""
              }`
            : "需要运行一次完整检查",
      tab: checkComplete ? "packets" : "issues",
      status: reviewStatus,
    },
    {
      id: "delivery",
      label: "打包与交付",
      summary: workflow.packet_count
        ? deliveryLabels[delivery] || delivery
        : "尚未生成冻结材料包",
      tab: "packets",
      status: deliveryStatus,
    },
  ];

  let currentIndex = steps.findIndex((step) => step.status !== "done");
  if (currentIndex === -1) currentIndex = steps.length - 1;
  const doneCount = steps.filter((step) => step.status === "done").length;

  let nextAction: CaseJourney["nextAction"];
  if (!subjectDone) {
    nextAction = {
      label: "关联申请主体",
      reason: "先在事项中指定有效申请人，后续检查才能引用正确主体。",
      target: "subject",
    };
  } else if (!sourceDone) {
    nextAction = {
      label: "导入申请通知",
      reason: "上传或粘贴接收方通知，作为材料要求的原文依据。",
      target: "rules",
    };
  } else if (!rulesDone) {
    nextAction = {
      label: "审阅并启用要求",
      reason: "确认通知要求及其引用，检查将按照当前启用版本执行。",
      target: "rules",
    };
  } else if (!workflow.material_count) {
    nextAction = {
      label: "准备申请材料",
      reason: "上传或从资料中心固定版本引用材料。",
      target: "documents",
    };
  } else if (workflow.unreadable_material_count > 0) {
    nextAction = {
      label: "核对材料读取结果",
      reason: `${workflow.unreadable_material_count} 份材料仍需校订或确认。`,
      target: "documents",
    };
  } else if (item.checklist.stale) {
    nextAction = {
      label: "重新预检当前材料",
      reason:
        item.checklist.stale_reason ||
        "主体、要求或材料已经变化，需要生成与当前版本一致的结果。",
      target: "overview",
    };
  } else if (!item.checklist.can_export) {
    nextAction = {
      label: "运行完整预检",
      reason: "生成与当前主体、要求、材料版本一致的检查结果。",
      target: "overview",
    };
  } else if (workflow.problem_count > 0) {
    nextAction = {
      label: `处理 ${workflow.problem_count} 个阻塞问题`,
      reason: "查看证据和补件建议，补充完成后重新预检。",
      target: "issues",
    };
  } else if (
    !workflow.packet_count &&
    workflow.pending_confirmation_count > 0
  ) {
    nextAction = {
      label: `核对确认 ${workflow.pending_confirmation_count} 份材料`,
      reason: "确认当前原件与归属信息，减少材料包冻结前的待确认提示。",
      target: "documents",
    };
  } else if (!workflow.packet_count) {
    nextAction = {
      label: "生成冻结材料包",
      reason: "选择实际提交版本，预览目录、警告和 SHA256 后再冻结。",
      target: "packets",
    };
  } else if (delivery === "not_recorded") {
    nextAction = {
      label: "记录材料提交",
      reason: "下载和冻结不会自动记录提交；提交后继续记录回执。",
      target: "packets",
    };
  } else if (delivery === "submitted") {
    nextAction = {
      label: "记录提交回执",
      reason: "收到回执后补充渠道、编号或说明，完成交付闭环。",
      target: "packets",
    };
  } else if (delivery === "returned") {
    nextAction = {
      label: "处理退回并重新准备",
      reason: "查看退回说明，更新材料后重新打包并检查。",
      target: "packets",
    };
  } else {
    nextAction = {
      label: "查看完成记录与清单",
      reason: "当前流程已记录收到；可回到检查概览导出清单或继续维护。",
      target: "overview",
    };
  }

  return {
    steps,
    currentIndex,
    stage: steps[currentIndex].label,
    completion: Math.round((doneCount / steps.length) * 100),
    complete: delivery === "received" && checkComplete,
    nextAction,
  };
}
