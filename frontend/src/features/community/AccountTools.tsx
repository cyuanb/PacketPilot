import { useEffect, useState } from "react";
import { api, post } from "../../api";
import { SharedPortal } from "./CollaborationPanel";

export function AccountEntry() {
  const [mode, setMode] = useState(""),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [token, setToken] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <details className="account-entry">
      <summary>接受邀请 / 使用恢复码重置密码</summary>
      <label>
        操作
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="">选择操作</option>
          <option value="invite">接受邀请（新账号或现有账号）</option>
          <option value="recover">使用离线恢复码</option>
        </select>
      </label>
      {mode && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await post(
                mode === "invite" ? "/invitations/accept" : "/account/recover",
                mode === "invite"
                  ? { username, password, token }
                  : { username, new_password: password, recovery_code: token },
              );
              setMessage("操作完成，请使用上述账号密码登录。");
              setToken("");
              setPassword("");
            } catch (e) {
              setMessage(e instanceof Error ? e.message : "失败");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            账号
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label>
            {mode === "invite" ? "现有密码或新账号密码" : "新密码"}
            <input
              type="password"
              minLength={12}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label>
            {mode === "invite" ? "邀请码" : "离线恢复码"}
            <input
              required
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>
          <button disabled={busy}>确认</button>
          <p role="status">{message}</p>
        </form>
      )}
    </details>
  );
}

type Job = {
  id: string;
  case_id: string;
  kind: string;
  status: string;
  attempt: number;
  error: string;
};
const jobStates: Record<string, string> = {
  queued: "排队中",
  running: "进行中",
  completed: "已完成",
  waiting_for_input: "等待输入",
  failed: "失败",
  cancelled: "已取消",
};
export function AccountTools() {
  const [sessions, setSessions] = useState<
      { id: string; current: boolean; expires_at: string }[]
    >([]),
    [jobs, setJobs] = useState<Job[]>([]),
    [reminders, setReminders] = useState<
      { id: string; case_id: string; title: string; overdue: boolean }[]
    >([]),
    [message, setMessage] = useState(""),
    [code, setCode] = useState(""),
    [password, setPassword] = useState(""),
    [backup, setBackup] = useState<File | null>(null),
    [preview, setPreview] = useState(false),
    [busy, setBusy] = useState(false);
  const load = async () => {
    setSessions(await api("/account/sessions"));
    setJobs((await api<{ jobs: Job[] }>("/diagnostics")).jobs);
    setReminders(await api("/reminders"));
  };
  useEffect(() => {
    load().catch((e) => setMessage(e.message));
  }, []);
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try {
      await fn();
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  };
  const currentSession = sessions.find((session) => session.current);
  const otherSessions = sessions.filter((session) => !session.current);
  const failedJobs = jobs.filter((job) =>
    ["failed", "cancelled"].includes(job.status),
  );
  const healthyJobs = jobs.filter(
    (job) => !["failed", "cancelled"].includes(job.status),
  );
  const sessionRow = (session: {
    id: string;
    current: boolean;
    expires_at: string;
  }) => (
    <p key={session.id}>
      {session.current ? "当前会话" : "其他会话"} · 到期{" "}
      {new Date(session.expires_at).toLocaleString()}
      <button
        disabled={busy}
        onClick={() =>
          act(async () => {
            await api(`/account/sessions/${session.id}`, {
              method: "DELETE",
            });
            if (session.current) location.reload();
          })
        }
      >
        撤销
      </button>
    </p>
  );
  const jobRow = (job: Job) => (
    <div className="work-card" key={job.id}>
      <strong>
        {job.kind === "check"
          ? "材料检查"
          : job.kind === "extract"
            ? "要求提取"
            : "对话任务"}{" "}
        · {jobStates[job.status] || job.status}
      </strong>
      <p>{job.error || "没有记录错误摘要。"}</p>
      <small>尝试 {job.attempt} 次</small>
      {["failed", "cancelled"].includes(job.status) && (
        <button
          disabled={busy}
          onClick={() =>
            act(async () => {
              await post(`/runs/${job.id}/retry`);
              setMessage("已按当前输入创建重试任务");
            })
          }
        >
          按当前输入重试
        </button>
      )}
    </div>
  );
  return (
    <div className="community-hub">
      <div className="page-heading community-heading">
        <div>
          <div className="eyebrow">WORKSPACE &amp; DATA</div>
          <h1>协作、账号与数据</h1>
          <p>集中处理收到的授权、会话安全和本机数据恢复。</p>
        </div>
      </div>
      <div className="community-summary" aria-label="账号与协作摘要">
        <div>
          <strong>{sessions.length}</strong>
          <span>有效登录会话</span>
        </div>
        <div>
          <strong>{reminders.length}</strong>
          <span>进入提醒期的待办</span>
        </div>
        <div>
          <strong>{failedJobs.length}</strong>
          <span>可重试的失败任务</span>
        </div>
        <div>
          <strong>{busy ? "处理中" : "本机可用"}</strong>
          <span>便携备份与独立副本恢复</span>
        </div>
      </div>
      <SharedPortal />
      <section className="panel community-panel">
        <h2>站内待办提醒</h2>
        {reminders.length ? (
          reminders.map((r) => (
            <p key={r.id}>
              <a href={`#/cases/${r.case_id}/work`}>{r.title}</a> ·{" "}
              {r.overdue ? "已逾期" : "临近期限"}
            </p>
          ))
        ) : (
          <p>没有进入提醒期的任务。</p>
        )}
      </section>
      <section className="panel community-panel">
        <h2>账号与会话</h2>
        <p className="hint">
          当前会话用于这次登录；撤销其他会话不会删除事项或材料。
        </p>
        {currentSession && sessionRow(currentSession)}
        {otherSessions.length > 0 && (
          <details className="community-disclosure">
            <summary>管理其他会话（{otherSessions.length}）</summary>
            {otherSessions.map(sessionRow)}
          </details>
        )}
        <label>
          确认当前密码
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button
          disabled={busy || !password}
          onClick={() =>
            act(async () => {
              const r = await post<{ recovery_code: string }>(
                "/account/recovery-code",
                { password },
              );
              setPassword("");
              setCode(r.recovery_code);
            })
          }
        >
          生成新的离线恢复码
        </button>
        {code && (
          <div>
            <p>只显示一次，请离线保管；新码会替换旧码。</p>
            <code>{code}</code>
            <button onClick={() => setCode("")}>已保存，隐藏</button>
          </div>
        )}
      </section>
      <section className="panel community-panel">
        <h2>数据备份与恢复</h2>
        <p>
          备份包含当前空间的事项、资料原件与冻结包，不含密码、会话或外部授权。文件包含个人资料，请自行保管。恢复创建独立副本，不覆盖当前数据。
        </p>
        <a href="/api/v1/data/backup">下载完整数据备份</a>
        <label>
          选择数据备份
          <input
            type="file"
            accept=".zip"
            onChange={(e) => {
              setBackup(e.target.files?.[0] || null);
              setPreview(false);
            }}
          />
        </label>
        <button
          disabled={busy || !backup}
          onClick={() =>
            act(async () => {
              const body = new FormData();
              body.append("file", backup!);
              const r = await api<{ cases: number; files: number }>(
                "/data/restore-preview",
                { method: "POST", body },
              );
              setMessage(`校验通过：${r.cases} 个事项，${r.files} 个原件。`);
              setPreview(true);
            })
          }
        >
          校验并预览
        </button>
        <button
          disabled={busy || !backup || !preview}
          onClick={() =>
            act(async () => {
              const body = new FormData();
              body.append("file", backup!);
              const r = await api<{ notice: string }>("/data/restore", {
                method: "POST",
                body,
              });
              setMessage(r.notice);
              setPreview(false);
            })
          }
        >
          确认恢复为独立副本
        </button>
      </section>
      <section className="panel community-panel">
        <h2>任务诊断与恢复</h2>
        <p>
          只列任务状态与错误摘要，不展示材料正文。模型任务有步骤和时间上限；失败可按当前输入重试。
        </p>
        <button onClick={() => load()}>刷新</button>
        {failedJobs.length > 0 && (
          <>
            <h3>需要处理</h3>
            {failedJobs.map(jobRow)}
          </>
        )}
        {healthyJobs.length > 0 && (
          <details className="community-disclosure">
            <summary>
              查看已完成和进行中的任务（{healthyJobs.length}）
            </summary>
            {healthyJobs.map(jobRow)}
          </details>
        )}
        {!jobs.length && (
          <p className="community-empty">
            暂无后台任务记录。提取通知、预检材料或使用助手后，可在这里查看执行状态。
          </p>
        )}
      </section>
      {message && (
        <p role="status" className="packet-preview">
          {message}
        </p>
      )}
    </div>
  );
}
