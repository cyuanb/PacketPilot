import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { post, type Case, type Doc } from "../../api";
import { Badge } from "../../components/Badge";

export function MaterialReviewControl({
  item,
  document,
  changed,
  notify,
}: {
  item: Case;
  document: Doc;
  changed: (document: Doc) => Promise<void>;
  notify?: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState<Doc | null>(null),
    [feedback, setFeedback] = useState("");
  const view = saved || document;
  const state = view.confirmation?.state || "pending";
  const current = item.documents?.some(
    (d) =>
      d.id === view.id && d.parse_revision_id === view.parse_revision_id,
  );
  const confirmed = state === "confirmed";
  useEffect(() => {
    setSaved(null);
    setFeedback("");
  }, [document.id, document.parse_revision_id]);
  return (
    <div className="material-review-control">
      <Badge status={confirmed && current ? "pass" : "unknown"}>
        {!current
          ? "历史版本"
          : (
              {
                confirmed: "已人工确认",
                stale: "变更后待确认",
                excluded: "已排除",
                pending: "待人工确认",
              } as Record<string, string>
            )[state]}
      </Badge>
      <button
        className={confirmed ? "text-action" : "secondary"}
        disabled={
          busy ||
          !current ||
          view.parse_status === "queued" ||
          state === "excluded"
        }
        title="记录本人已核对当前原件与归属信息；不会替代读取、规则检查或签名等逐项确认"
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const next = await post<Doc>(
              `/documents/${view.id}/confirmation`,
              {
                revision: item.revision,
                parse_revision_id: view.parse_revision_id,
                confirmed: !confirmed,
              },
            );
            setSaved(next);
            const nextConfirmed =
              next.confirmation?.state === "confirmed";
            setFeedback(nextConfirmed ? "确认已保存" : "确认已撤销");
            await changed(next);
            notify?.(
              nextConfirmed
                ? "已保存本人材料确认；材料包会记录此状态，规则结论仍需以检查结果为准。"
                : "已撤销本人材料确认；材料包会重新提示核对当前版本。",
            );
          } catch (e) {
            setError(e instanceof Error ? e.message : "确认失败");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "正在保存…" : confirmed ? "撤销确认" : "确认本版材料"}
      </button>
      {confirmed && view.confirmation?.confirmed_at && (
        <small className="confirmation-time">
          确认于 {new Date(view.confirmation.confirmed_at).toLocaleString("zh-CN")}
        </small>
      )}
      {feedback && (
        <span className="confirmation-feedback" role="status">
          <CheckCircle2 size={14} />
          {feedback}
        </span>
      )}
      {error && (
        <span role="alert" className="error-text">
          {error}
        </span>
      )}
    </div>
  );
}
