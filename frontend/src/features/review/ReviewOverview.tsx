import {
  BookOpen,
  Check,
  ChevronDown,
  CircleAlert,
  Download,
  Eye,
  FolderOpen,
  FileText,
  ListChecks,
  MessageSquare,
  Pencil,
  Wrench,
} from "lucide-react";
import { api, post, type Case, type Doc } from "../../api";
import type { WorkspaceState } from "../../app/useWorkspace";
import { Badge } from "../../components/Badge";
import { Empty } from "../../components/Empty";
import { findingMaterialConfirmation } from "./materialActions";
import { findingIsHandled } from "./reviewProgress";

const requirementKindLabels: Record<string, string> = {
  material_presence: "材料存在性",
  required_field: "字段核对",
  field_consistency: "字段一致性",
  date_constraint: "日期核对",
  format_constraint: "格式核对",
  semantic_requirement: "内容核对",
  manual_review: "人工核对",
  group: "要求组",
};
type Props = Pick<
  WorkspaceState,
  | "requirements"
  | "setTab"
  | "findingMap"
  | "confirmed"
  | "act"
  | "openEvidence"
  | "setManual"
  | "setManualNote"
  | "setModal"
  | "percentage"
  | "doneCount"
  | "openFacts"
  | "refresh"
  | "setNotice"
> & { item: Case };
export function ReviewOverview({
  requirements,
  item,
  setTab,
  findingMap,
  confirmed,
  act,
  openEvidence,
  setManual,
  setManualNote,
  setModal,
  percentage,
  doneCount,
  openFacts,
  refresh,
  setNotice,
}: Props) {
  return (
    <div className="overview-grid">
      <section className="panel checklist-panel">
        <div className="panel-header">
          <div>
            <h2>材料准备清单</h2>
            <p>逐项核对要求，点击依据查看原文</p>
          </div>
          <span className="count-label">
            {requirements.length} 项要求 · 已处理 {doneCount}/
            {requirements.length} ·{" "}
            {item.checklist.stale
              ? "历史结果仅供参考"
              : item.checklist.coverage.evaluated_count + " 项已有有效结果"}
          </span>
        </div>
        {!!requirements.length && (
          <div className="review-action-bar">
            <button
              className="secondary"
              onClick={() => setTab("documents")}
            >
              <FolderOpen size={15} />
              材料与确认
            </button>
            <button className="secondary" onClick={() => setTab("issues")}>
              <Wrench size={15} />
              去处理问题
            </button>
            <button className="secondary" onClick={() => setTab("rules")}>
              调整要求
            </button>
            <span>
              人工操作会记录状态，但不会覆盖机器检查结论。
            </span>
          </div>
        )}
        {!requirements.length ? (
          <Empty
            icon={<ListChecks size={28} />}
            title="先把要求整理清楚"
            text="导入申请通知，提取并审阅要求后，开始核对材料。"
            action={
              <button className="primary" onClick={() => setTab("rules")}>
                整理申请要求
              </button>
            }
          />
        ) : (
          <div className="findings-list">
            {requirements.map((r) => {
              const f = findingMap.get(r.id);
              const good = findingIsHandled(
                f,
                confirmed,
                item.checklist.stale,
              );
              const materials = findingMaterialConfirmation(item, f);
              const primaryTab =
                f?.verdict === "missing"
                  ? "documents"
                  : f?.verdict === "conflict"
                    ? "matching"
                    : f?.field_coverage?.length
                      ? "parsing"
                      : "issues";
              const primaryLabel =
                f?.verdict === "missing"
                  ? "去补材料"
                  : f?.verdict === "conflict"
                    ? "核对归属"
                    : f?.field_coverage?.length
                      ? "核对原文"
                      : "去处理";
              const kindLabel =
                requirementKindLabels[r.kind] || r.kind || "其他要求";
              const manualRule = r.kind === "manual_review";
              const coverageDocumentCount = new Set(
                (f?.field_coverage || []).map(
                  (coverage) => coverage.document_id,
                ),
              ).size;
              const materialStateLabel = materials.total
                ? materials.allConfirmed
                  ? "已确认"
                  : "待确认"
                : coverageDocumentCount
                  ? "字段材料已读取"
                  : f?.verdict === "missing"
                    ? "尚无匹配材料"
                    : "无需独立材料";
              const materialTone = materials.total
                ? materials.allConfirmed
                  ? "confirmed"
                  : "pending"
                : coverageDocumentCount
                  ? "read"
                  : f?.verdict === "missing"
                    ? "missing"
                    : "neutral";
              return (
                <div
                  className={
                    "finding " +
                    (good ? "good " : "") +
                    (materials.allConfirmed ? "materials-confirmed" : "")
                  }
                  key={r.id}
                >
                  <span
                    className={
                      "finding-icon " +
                      (good ? "pass" : f?.verdict || "unknown")
                    }
                  >
                    {good ? (
                      <Check size={18} />
                    ) : f?.verdict === "conflict" ? (
                      <CircleAlert size={18} />
                    ) : (
                      <FileText size={18} />
                    )}
                  </span>
                  <div className="finding-content">
                    <div className="finding-heading">
                      <div className="finding-title-group">
                        <h3>{r.title}</h3>
                        <div className="finding-title-meta">
                          {r.kind === "group" && (
                            <small className="advisory-label">要求组</small>
                          )}
                          {requirements.some(
                            (g) =>
                              Array.isArray(g.parameters.children) &&
                              g.parameters.children.includes(r.id),
                          ) && (
                            <small className="advisory-label">组内子项</small>
                          )}
                          {r.parameters.severity === "warning" && (
                            <small className="advisory-label">提醒项</small>
                          )}
                          {!r.required && (
                            <small className="advisory-label">建议项</small>
                          )}
                        </div>
                        <span className="finding-kind-chip">{kindLabel}</span>
                      </div>
                      <div className="finding-statuses">
                        {materials.total > 0 && (
                          <small
                            className={
                              "material-confirm-label " +
                              (materials.allConfirmed
                                ? "confirmed"
                                : "pending")
                            }
                          >
                            材料已确认 {materials.confirmed.length}/
                            {materials.total}
                          </small>
                        )}
                        <Badge
                          status={
                            item.checklist.stale
                              ? "stale"
                              : good
                                ? "pass"
                                : f?.verdict || "unknown"
                          }
                        >
                          {item.checklist.stale
                            ? "历史结果"
                            : f?.evaluation_state === "not_evaluated"
                              ? "尚未检查"
                              : f?.evaluation_state === "invalid"
                                ? "需重查"
                                : f?.applicability === "not_applicable"
                                  ? "不适用"
                                  : confirmed.has(r.id)
                                    ? "本人已确认"
                                    : undefined}
                        </Badge>
                      </div>
                    </div>
                    <div className="finding-summary-grid">
                      <section className="finding-summary-item">
                        <span className="finding-block-label">当前结论</span>
                        <p>{f?.reason || r.explanation || "等待执行检查"}</p>
                        {f?.next_action && !good && (
                          <div className="finding-next-step">
                            <strong>下一步</strong>
                            <span>{f.next_action}</span>
                          </div>
                        )}
                      </section>
                      <section className="finding-summary-item">
                        <div className="finding-summary-label">
                          <span className="finding-block-label">材料核对</span>
                          <small
                            className={
                              "finding-material-state " + materialTone
                            }
                          >
                            {materialStateLabel}
                          </small>
                        </div>
                        <p>
                          {materials.total
                            ? `当前要求匹配 ${materials.total} 份材料，已本人确认 ${materials.confirmed.length} 份。`
                            : coverageDocumentCount
                              ? `已从 ${coverageDocumentCount} 份材料读取本项字段；字段正确性和归属仍需查看依据。`
                              : manualRule
                                ? `请先补充${r.document_type || "对应材料"}并完成检查，再到原件上核对签署、盖章等内容。`
                                : f?.verdict === "missing"
                                  ? `尚未找到可匹配的${r.document_type || "材料"}，补充后才能继续核对。`
                                  : "当前结果未返回独立材料匹配，可展开依据查看检查来源。"}
                        </p>
                      </section>
                    </div>
                    <div className="finding-compact-actions">
                      <span className="finding-block-label">人工处理</span>
                      {confirmed.has(r.id) && (
                        <button
                          className="text-action"
                          onClick={() =>
                            act(async () => {
                              await api(
                                `/cases/${item.id}/attestations/${encodeURIComponent(r.id)}`,
                                {
                                  method: "DELETE",
                                  body: JSON.stringify({
                                    revision: item.revision,
                                  }),
                                },
                              );
                              await refresh();
                              setNotice(
                                "已撤销本项人工确认，问题与流程状态将重新核对。",
                              );
                            })
                          }
                        >
                          撤销人工确认
                        </button>
                      )}
                      {!good && (
                        <button
                          className="secondary"
                          onClick={() => setTab(primaryTab)}
                        >
                          {primaryLabel}
                        </button>
                      )}
                      {materials.pending.some(
                        (document) => document.parse_status !== "queued",
                      ) && (
                        <button
                          className="secondary"
                          onClick={() =>
                            act(async () => {
                              const pending = materials.pending.filter(
                                (document) =>
                                  document.parse_status !== "queued",
                              );
                              await Promise.all(
                                pending.map((document) =>
                                  post<Doc>(
                                    `/documents/${document.id}/confirmation`,
                                    {
                                      revision: item.revision,
                                      parse_revision_id:
                                        document.parse_revision_id,
                                      confirmed: true,
                                    },
                                  ),
                                ),
                              );
                              await refresh();
                              setNotice(
                                `已确认 ${pending.length} 份匹配材料，检查概览和材料包状态已同步。`,
                              );
                            })
                          }
                        >
                          确认匹配材料（{materials.pending.length}）
                        </button>
                      )}
                      {materials.confirmed.length > 0 && (
                        <button
                          className="text-action"
                          onClick={() =>
                            act(async () => {
                              await Promise.all(
                                materials.confirmed.map((document) =>
                                  post<Doc>(
                                    `/documents/${document.id}/confirmation`,
                                    {
                                      revision: item.revision,
                                      parse_revision_id:
                                        document.parse_revision_id,
                                      confirmed: false,
                                    },
                                  ),
                                ),
                              );
                              await refresh();
                              setNotice(
                                `已撤销 ${materials.confirmed.length} 份匹配材料确认。`,
                              );
                            })
                          }
                        >
                          撤销材料确认（{materials.confirmed.length}）
                        </button>
                      )}
                      {f?.method === "manual" &&
                        f.applicability === "applicable" &&
                        !confirmed.has(r.id) &&
                        item.checklist.can_export && (
                          <button
                            className="secondary"
                            onClick={() => {
                              setManual(r.id);
                              setManualNote("");
                              setModal("manual");
                            }}
                          >
                            <Eye size={14} />
                            人工确认本项
                          </button>
                        )}
                      {!good && (
                        <button
                          className="text-action"
                          onClick={() => setTab("issues")}
                        >
                          查看补件记录
                        </button>
                      )}
                      {manualRule &&
                        (!item.checklist.can_export ||
                          f?.method !== "manual") && (
                          <span className="finding-requirement-hint">
                            需先补齐对应材料并完成当前检查，之后才能进行本人确认。
                          </span>
                        )}
                    </div>
                    <details className="finding-details">
                      <summary>
                        <span>
                          <BookOpen size={14} />
                          依据与明细
                        </span>
                        <small>要求来源、字段覆盖、候选材料与原文</small>
                        <ChevronDown size={15} />
                      </summary>
                      <div className="finding-details-content">
                        {f?.semantic_coverage?.map((c) => (
                          <details
                            className="review-coverage finding-detail-item"
                            key={c.criterion}
                          >
                            <summary>
                              {c.criterion} · {c.verdict}
                            </summary>
                            <p>{c.reason}</p>
                            {c.evidence.map((e, i) => (
                              <button
                                key={i}
                                className="text-action"
                                onClick={() => act(() => openEvidence(e))}
                              >
                                查看支持片段：{e.quote.slice(0, 60)}
                              </button>
                            ))}
                          </details>
                        ))}
                        {!!f?.field_coverage?.length && (
                          <details className="review-coverage finding-detail-item">
                            <summary>逐材料字段覆盖</summary>
                            {f.field_coverage.map((c, i) => (
                              <div key={c.document_id + ":" + i}>
                                <strong>
                                  {item.documents?.find(
                                    (d) => d.id === c.document_id,
                                  )?.title || "历史材料"}{" "}
                                  · {c.field}
                                </strong>
                                <span>
                                  {(
                                    {
                                      covered: "已唯一读取",
                                      missing: "未读取到字段",
                                      unreadable: "材料未完整读取",
                                      ambiguous: "多个值，需确认主体",
                                      invalid: "格式尚未确认",
                                    } as Record<string, string>
                                  )[c.status] || c.status}
                                </span>
                                {c.values.length > 0 && (
                                  <p>{c.values.join(" / ")}</p>
                                )}
                                {c.evidence[0] && (
                                  <button
                                    className="text-action"
                                    onClick={() =>
                                      act(() => openEvidence(c.evidence[0]))
                                    }
                                  >
                                    查看字段原文
                                  </button>
                                )}
                              </div>
                            ))}
                          </details>
                        )}
                        {!!f?.material_matches?.length && (
                          <details className="review-coverage finding-detail-item">
                            <summary>候选材料的核对依据</summary>
                            {f.material_matches.map((m, i) => (
                              <div key={m.document_id + ":" + i}>
                                <strong>
                                  {item.documents?.find(
                                    (d) => d.id === m.document_id,
                                  )?.title || "历史材料"}
                                </strong>
                                <span>{m.reason}</span>
                                {m.evidence[0] && (
                                  <button
                                    className="text-action"
                                    onClick={() =>
                                      act(() => openEvidence(m.evidence[0]))
                                    }
                                  >
                                    查看材料原文
                                  </button>
                                )}
                              </div>
                            ))}
                          </details>
                        )}
                        <div className="finding-evidence-links">
                          <span className="finding-block-label">原文依据</span>
                          <div className="evidence-actions">
                            {r.source_evidence.map((e, i) => (
                              <button
                                key={"s" + i}
                                onClick={() => act(() => openEvidence(e))}
                              >
                                <BookOpen size={13} />
                                要求依据
                              </button>
                            ))}
                            {f?.evidence.slice(0, 3).map((e, i) => (
                              <button
                                key={"m" + i}
                                onClick={() => act(() => openEvidence(e))}
                              >
                                <FileText size={13} />
                                材料证据 {i + 1}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </details>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <aside className="overview-side">
        <section className="panel progress-panel">
          <h3>这份申请，准备到哪了？</h3>
          <div
            className="progress-ring"
            style={
              {
                "--progress": percentage + "%",
              } as React.CSSProperties
            }
          >
            <div>
              <strong>
                {item.checklist.stale ? "—" : doneCount}
                <small> / {requirements.length}</small>
              </strong>
              <span>已处理的要求</span>
            </div>
          </div>
          <p>
            {item.checklist.status === "ready"
              ? "所有当前要求已处理，可以进行最终复核。"
              : "从一个小问题开始，让准备更进一步。"}
          </p>
          <button className="secondary full" onClick={() => setTab("chat")}>
            <MessageSquare size={16} />
            和齐备一起梳理
          </button>
        </section>
        <section className="panel small-panel">
          <div className="mini-heading">
            <h3>申请背景</h3>
            <button
              aria-label="编辑申请背景"
              className="icon-button"
              onClick={() => openFacts()}
            >
              <Pencil size={15} />
            </button>
          </div>
          {Object.entries(item.facts).map(([k, v]) => (
            <div className="fact-line" key={k}>
              <span>{k}</span>
              <strong>{String(v)}</strong>
            </div>
          ))}
          {!Object.keys(item.facts).length && (
            <p>补充申请类别等背景，让条件检查更准确。</p>
          )}
          <button className="text-action" onClick={() => openFacts()}>
            补充或修改背景
          </button>
        </section>
        <section className="export-card">
          <Download size={21} />
          <h3>带着清单，继续准备</h3>
          <p>导出当前检查结果，保留依据与待办。</p>
          {item.checklist.can_export ? (
            <div>
              <a
                className="text-action"
                href={"/api/v1/cases/" + item.id + "/export?format=html"}
              >
                下载 HTML
              </a>
              <a
                className="text-action"
                href={"/api/v1/cases/" + item.id + "/export?format=md"}
              >
                Markdown
              </a>
            </div>
          ) : (
            <span className="muted">完成当前版本检查后可导出</span>
          )}
        </section>
      </aside>
    </div>
  );
}
