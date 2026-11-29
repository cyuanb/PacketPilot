import {
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  FlaskConical,
  FolderOpen,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  Trophy,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import type { Scenario } from "../workflow/types";
import { api, post, type Case } from "../../api";
import type { WorkspaceState } from "../../app/useWorkspace";
import { Dialog } from "../../components/Dialog";
import { kinds } from "./constants";

const scenarioFamilies: Record<
  string,
  { label: string; icon: LucideIcon }
> = {
  education: { label: "教育", icon: GraduationCap },
  employment: { label: "职业", icon: Briefcase },
  business: { label: "企业", icon: Building2 },
  research: { label: "科研", icon: FlaskConical },
  creative: { label: "竞赛", icon: Trophy },
  professional: { label: "专业资格", icon: BadgeCheck },
  community: { label: "公益", icon: HeartHandshake },
};

const CUSTOM_SCENARIO_ID = "custom";

type CustomScenarioDraft = {
  title: string;
  description: string;
  primary_subject_kind: "person" | "organization";
  materials: string;
  facts: string;
};

const emptyCustomScenario: CustomScenarioDraft = {
  title: "",
  description: "",
  primary_subject_kind: "person",
  materials: "",
  facts: "",
};

function splitSuggestions(value: string) {
  return Array.from(
    new Set(
      value
        .split(/[,，;；\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ).slice(0, 20);
}

type Props = Pick<
  WorkspaceState,
  | "modal"
  | "error"
  | "setModal"
  | "act"
  | "item"
  | "draftCase"
  | "setDraftCase"
  | "loadCases"
  | "openCase"
  | "setItem"
  | "busy"
>;

export function CaseEditor({
  modal,
  error,
  setModal,
  act,
  item,
  draftCase,
  setDraftCase,
  loadCases,
  openCase,
  setItem,
  busy,
}: Props) {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [scenarioId, setScenarioId] = useState("");
  const [scenarioError, setScenarioError] = useState("");
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [customScenario, setCustomScenario] =
    useState<CustomScenarioDraft>(emptyCustomScenario);

  useEffect(() => {
    if (modal !== "new") {
      setScenarioLoading(false);
      return;
    }
    setScenarioId("");
    setDraftCase({ title: "", institution: "", kind: "other", deadline: "" });
    setCustomScenario(emptyCustomScenario);
    setScenarioError("");
    setScenarioLoading(true);
    const controller = new AbortController();
    api<Scenario[]>("/scenarios", { signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) setScenarios(value);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setScenarioError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setScenarioLoading(false);
      });
    return () => controller.abort();
  }, [modal]);

  const scenario = scenarios.find((value) => value.id === scenarioId);
  const customSelected = scenarioId === CUSTOM_SCENARIO_ID;
  const family = customSelected
    ? { label: "自定义", icon: Sparkles }
    : scenario
    ? scenarioFamilies[scenario.family] || {
        label: "场景",
        icon: FolderOpen,
      }
    : { label: "通用", icon: FolderOpen };
  const ScenarioIcon = family.icon;
  const canCreate =
    draftCase.title.trim().length > 0 &&
    (!customSelected || customScenario.title.trim().length > 0);

  const selectScenario = (nextId: string) => {
    setScenarioId(nextId);
    const config = scenarios.find((value) => value.id === nextId);
    setDraftCase({
      ...draftCase,
      kind: config?.kind || "other",
    });
  };

  return (
    <>
      {(modal === "new" || modal === "edit") && (
        <Dialog
          busy={busy}
          error={error}
          title={modal === "edit" ? "编辑申请信息" : "创建一份新的申请"}
          close={() => setModal("")}
          wide={modal === "new"}
          className={modal === "new" ? "case-create-dialog" : "case-edit-dialog"}
        >
          <form
            className={
              "case-editor-form " +
              (modal === "new" ? "case-create-form" : "case-edit-form")
            }
            onSubmit={(e) => {
              e.preventDefault();
              if (modal === "new" && !canCreate) return;
              act(async () => {
                const c =
                  modal === "edit" && item
                    ? await api<Case>("/cases/" + item.id, {
                        method: "PATCH",
                        body: JSON.stringify({
                          ...draftCase,
                          revision: item.revision,
                          archived: item.archived,
                        }),
                      })
                    : await post<Case>("/cases", {
                        ...draftCase,
                        scenario_id:
                          customSelected || !scenarioId ? null : scenarioId,
                        custom_scenario: customSelected
                          ? {
                              title: customScenario.title.trim(),
                              description:
                                customScenario.description.trim(),
                              kind: draftCase.kind,
                              primary_subject_kind:
                                customScenario.primary_subject_kind,
                              materials: splitSuggestions(
                                customScenario.materials,
                              ),
                              facts: splitSuggestions(customScenario.facts),
                            }
                          : null,
                      });
                setModal("");
                setDraftCase({
                  title: "",
                  institution: "",
                  kind: "other",
                  deadline: "",
                });
                await loadCases();
                openCase(c.id);
                setItem(c);
              });
            }}
          >
            {modal === "new" ? (
              <div className="case-create-layout">
                <section className="case-create-pane case-create-scenario-pane">
                  <div className="case-create-section-heading">
                    <span className="case-create-step">01</span>
                    <div>
                      <h3>从什么场景开始？</h3>
                      <p>
                        场景提供角色和材料建议。具体检查要求仍以你导入的通知为准。
                      </p>
                    </div>
                  </div>

                  {scenarioLoading ? (
                    <div className="scenario-loading" aria-live="polite">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <span key={index} />
                      ))}
                      <small>正在读取场景建议…</small>
                    </div>
                  ) : (
                    <div
                      className="scenario-choice-grid"
                      aria-label="选择申请场景"
                    >
                      <button
                        type="button"
                        autoFocus
                        className={
                          "scenario-choice" +
                          (!scenarioId ? " selected" : "")
                        }
                        aria-pressed={!scenarioId}
                        onClick={() => selectScenario("")}
                      >
                        <span className="scenario-choice-icon general">
                          <FolderOpen size={18} />
                        </span>
                        <span className="scenario-choice-copy">
                          <strong>通用材料事项</strong>
                          <small>空白起步，自行选择申请类型</small>
                        </span>
                        {!scenarioId && <Check size={15} />}
                      </button>

                      <button
                        type="button"
                        className={
                          "scenario-choice" +
                          (customSelected ? " selected" : "")
                        }
                        aria-pressed={customSelected}
                        onClick={() => selectScenario(CUSTOM_SCENARIO_ID)}
                      >
                        <span className="scenario-choice-icon custom">
                          <Sparkles size={18} />
                        </span>
                        <span className="scenario-choice-copy">
                          <strong>自定义场景</strong>
                          <small>自行定义主体、材料与背景</small>
                        </span>
                        {customSelected && <Check size={15} />}
                      </button>

                      {scenarios.map((config) => {
                        const meta = scenarioFamilies[config.family] || {
                          label: "场景",
                          icon: FolderOpen,
                        };
                        const Icon = meta.icon;
                        const selected = config.id === scenarioId;
                        return (
                          <button
                            type="button"
                            className={
                              "scenario-choice" +
                              (selected ? " selected" : "")
                            }
                            aria-pressed={selected}
                            title={config.description}
                            key={config.id}
                            onClick={() => selectScenario(config.id)}
                          >
                            <span className="scenario-choice-icon">
                              <Icon size={18} />
                            </span>
                            <span className="scenario-choice-copy">
                              <strong>{config.title}</strong>
                              <small>
                                {meta.label} ·{" "}
                                {config.primary_subject_kind === "organization"
                                  ? "组织主体"
                                  : "个人主体"}
                              </small>
                            </span>
                            {selected && <Check size={15} />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {scenarioError && (
                    <p role="alert" className="scenario-load-error">
                      场景建议暂未读取：{scenarioError}。你仍可创建通用事项。
                    </p>
                  )}

                  <div
                    aria-live="polite"
                    className={
                      "scenario-selection-summary" +
                      (scenario || customSelected ? " has-scenario" : "")
                    }
                  >
                    <div className="scenario-selection-title">
                      <span>
                        <ScenarioIcon size={18} />
                      </span>
                      <div>
                        <strong>
                          {customSelected
                            ? customScenario.title.trim() || "自定义场景"
                            : scenario?.title || "通用材料事项"}
                        </strong>
                        <small>
                          {customSelected
                            ? "定义一个只属于本次申请的起步场景。"
                            : scenario?.description ||
                              "不套用预设，创建后自行选择申请类型并导入通知。"}
                        </small>
                      </div>
                    </div>
                    {customSelected && (
                      <div className="custom-scenario-builder">
                        <label>
                          <span className="case-field-label">
                            场景名称
                            <small className="case-field-required">
                              必填
                            </small>
                          </span>
                          <input
                            required
                            maxLength={80}
                            placeholder="例如：社团项目申报"
                            value={customScenario.title}
                            onChange={(e) =>
                              setCustomScenario({
                                ...customScenario,
                                title: e.target.value,
                              })
                            }
                          />
                        </label>
                        <fieldset className="custom-subject-choice">
                          <legend>申请主体</legend>
                          <div>
                            <button
                              type="button"
                              className={
                                customScenario.primary_subject_kind === "person"
                                  ? "selected"
                                  : ""
                              }
                              aria-pressed={
                                customScenario.primary_subject_kind === "person"
                              }
                              onClick={() =>
                                setCustomScenario({
                                  ...customScenario,
                                  primary_subject_kind: "person",
                                })
                              }
                            >
                              个人
                            </button>
                            <button
                              type="button"
                              className={
                                customScenario.primary_subject_kind ===
                                "organization"
                                  ? "selected"
                                  : ""
                              }
                              aria-pressed={
                                customScenario.primary_subject_kind ===
                                "organization"
                              }
                              onClick={() =>
                                setCustomScenario({
                                  ...customScenario,
                                  primary_subject_kind: "organization",
                                })
                              }
                            >
                              组织
                            </button>
                          </div>
                        </fieldset>
                        <details className="custom-scenario-options">
                          <summary>补充说明、材料与背景建议</summary>
                          <label>
                            <span>场景说明</span>
                            <textarea
                              rows={2}
                              maxLength={500}
                              placeholder="这类申请主要准备什么？"
                              value={customScenario.description}
                              onChange={(e) =>
                                setCustomScenario({
                                  ...customScenario,
                                  description: e.target.value,
                                })
                              }
                            />
                          </label>
                          <label>
                            <span>建议材料</span>
                            <input
                              maxLength={600}
                              placeholder="项目说明、预算表、授权书"
                              value={customScenario.materials}
                              onChange={(e) =>
                                setCustomScenario({
                                  ...customScenario,
                                  materials: e.target.value,
                                })
                              }
                            />
                            <small>用逗号分隔，最多 20 项。</small>
                          </label>
                          <label>
                            <span>背景字段</span>
                            <input
                              maxLength={600}
                              placeholder="项目名称、申报批次、活动期间"
                              value={customScenario.facts}
                              onChange={(e) =>
                                setCustomScenario({
                                  ...customScenario,
                                  facts: e.target.value,
                                })
                              }
                            />
                          </label>
                        </details>
                        <p className="custom-role-preview">
                          <UsersRound size={14} />
                          将提供角色建议：
                          {customScenario.primary_subject_kind === "organization"
                            ? "申请组织、经办人、接收方"
                            : "申请人、接收方"}
                        </p>
                      </div>
                    )}
                    {scenario && (
                      <>
                        <div className="scenario-facts">
                          <span>
                            <UserRound size={14} />
                            {scenario.primary_subject_kind === "organization"
                              ? "申请主体：组织"
                              : "申请主体：个人"}
                          </span>
                          <span>
                            <UsersRound size={14} />
                            {scenario.roles.length} 个建议角色
                          </span>
                          <span>
                            <FolderOpen size={14} />
                            {scenario.materials.length} 类材料建议
                          </span>
                        </div>
                        <div className="scenario-material-chips">
                          {scenario.materials.map((material) => (
                            <span key={material}>{material}</span>
                          ))}
                        </div>
                        <p className="scenario-fact-hint">
                          稍后可在事项背景中补充：
                          {scenario.facts.join("、")}
                        </p>
                        <p className="scenario-notice">
                          {scenario.notice}
                        </p>
                      </>
                    )}
                  </div>
                </section>

                <section className="case-create-pane case-create-details-pane">
                  <div className="case-create-section-heading">
                    <span className="case-create-step">02</span>
                    <div>
                      <h3>填写申请信息</h3>
                      <p>名称用于区分事项，其余信息之后仍可修改。</p>
                    </div>
                  </div>

                  <div className="case-create-fields">
                    <label>
                      <span className="case-field-label">
                        申请名称
                        <small className="case-field-required">必填</small>
                      </span>
                      <input
                        required
                        autoComplete="off"
                        maxLength={200}
                        placeholder={
                          scenario
                            ? `例如：${scenario.title} · 本次目标`
                            : customSelected
                              ? `例如：${
                                  customScenario.title.trim() || "自定义场景"
                                } · 本次目标`
                            : "例如：项目申请、入职或客户准入材料"
                        }
                        value={draftCase.title}
                        onChange={(e) =>
                          setDraftCase({
                            ...draftCase,
                            title: e.target.value,
                          })
                        }
                      />
                      <small className="case-field-help">
                        建议同时写明项目或批次，便于后续查找。
                      </small>
                    </label>

                    <label>
                      <span className="case-field-label">
                        接收方 / 机构
                        <small>可选</small>
                      </span>
                      <input
                        autoComplete="organization"
                        maxLength={200}
                        placeholder="学校、单位、客户或平台名称"
                        value={draftCase.institution}
                        onChange={(e) =>
                          setDraftCase({
                            ...draftCase,
                            institution: e.target.value,
                          })
                        }
                      />
                    </label>

                    <div className="case-create-field-row">
                      {scenario ? (
                        <div className="case-static-field">
                          <span className="case-field-label">申请类型</span>
                          <strong>
                            {kinds[scenario.kind] || scenario.kind}
                          </strong>
                          <small>由所选场景确定</small>
                        </div>
                      ) : (
                        <label>
                          <span className="case-field-label">申请类型</span>
                          <select
                            value={draftCase.kind}
                            onChange={(e) =>
                              setDraftCase({
                                ...draftCase,
                                kind: e.target.value,
                              })
                            }
                          >
                            {Object.entries(kinds).map(([key, value]) => (
                              <option value={key} key={key}>
                                {value}
                              </option>
                            ))}
                          </select>
                          {customSelected && (
                            <small className="case-field-help">
                              自定义场景不限定申请类型。
                            </small>
                          )}
                        </label>
                      )}
                      <label>
                        <span className="case-field-label">
                          截止日期
                          <small>可选</small>
                        </span>
                        <input
                          type="date"
                          value={draftCase.deadline}
                          onChange={(e) =>
                            setDraftCase({
                              ...draftCase,
                              deadline: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>

                  <div className="case-create-next-note">
                    <Sparkles size={17} />
                    <div>
                      <strong>创建后从通知开始</strong>
                      <span>
                        进入申请后导入接收方通知，再整理要求、材料和补件。
                      </span>
                    </div>
                  </div>
                </section>

                <div className="dialog-actions case-create-actions">
                  <span className="case-create-action-note">
                    <CheckCircle2 size={15} />
                    创建后会立即打开这份申请
                  </span>
                  <button
                    disabled={busy}
                    type="button"
                    className="secondary"
                    onClick={() => setModal("")}
                  >
                    取消
                  </button>
                  <button
                    className="primary"
                    disabled={busy || !canCreate}
                  >
                    {busy ? "正在创建…" : "创建并开始准备"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="dialog-intro">
                  修改后会提示重新核对，确保检查与当前申请信息一致。
                </p>
                {item?.scenario && (
                  <p className="hint">
                    场景：{item.scenario.title} · 起步配置 v
                    {item.scenario.version}（场景快照保持原样）
                  </p>
                )}
                <label>
                  申请名称
                  <input
                    required
                    autoFocus
                    maxLength={200}
                    value={draftCase.title}
                    onChange={(e) =>
                      setDraftCase({ ...draftCase, title: e.target.value })
                    }
                  />
                </label>
                <label>
                  接收方/机构
                  <input
                    maxLength={200}
                    placeholder="学校、单位、客户或平台名称"
                    value={draftCase.institution}
                    onChange={(e) =>
                      setDraftCase({
                        ...draftCase,
                        institution: e.target.value,
                      })
                    }
                  />
                </label>
                <div className="form-row">
                  <label>
                    申请类型
                    <select
                      disabled={!!item?.scenario}
                      value={draftCase.kind}
                      onChange={(e) =>
                        setDraftCase({ ...draftCase, kind: e.target.value })
                      }
                    >
                      {Object.entries(kinds).map(([key, value]) => (
                        <option value={key} key={key}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    截止日期（可选）
                    <input
                      type="date"
                      value={draftCase.deadline}
                      onChange={(e) =>
                        setDraftCase({
                          ...draftCase,
                          deadline: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="dialog-actions">
                  <button
                    disabled={busy}
                    type="button"
                    className="secondary"
                    onClick={() => setModal("")}
                  >
                    取消
                  </button>
                  <button
                    className="primary"
                    disabled={busy || !canCreate}
                  >
                    {busy ? "正在保存…" : "保存修改"}
                  </button>
                </div>
              </>
            )}
          </form>
        </Dialog>
      )}
    </>
  );
}
