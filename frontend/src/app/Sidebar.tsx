import {
  Archive,
  UsersRound,
  FileCheck2,
  FileText,
  FolderOpen,
  Inbox,
  LayoutGrid,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { api, post } from "../api";
import type { WorkspaceState } from "./useWorkspace";
import type { WorkspaceInfo } from "../features/subjects/types";
type Props = Pick<
  WorkspaceState,
  | "setSelected"
  | "selected"
  | "archive"
  | "cases"
  | "setModal"
  | "openCase"
  | "act"
  | "setCapabilities"
  | "user"
  | "setUser"
  | "goHome"
> & {
  showSubjects: boolean;
  goSubjects: () => void;
  workspace?: WorkspaceInfo;
  library?: "all" | "inbox";
  community: boolean;
  goLibrary: (inbox?: boolean) => void;
};
export function Sidebar({
  setSelected,
  selected,
  archive,
  cases,
  setModal,
  openCase,
  act,
  setCapabilities,
  user,
  setUser,
  goHome,
  showSubjects,
  goSubjects,
  workspace,
  library,
  community,
  goLibrary,
}: Props) {
  return (
    <aside className="sidebar">
      <button
        className="brand"
        onClick={() => {
          goHome(false);
        }}
      >
        <span className="brand-icon">
          <FileCheck2 size={25} />
        </span>
        <strong>
          齐备<small>PacketPilot</small>
        </strong>
      </button>
      <div className="workspace-label">{workspace?.name || "个人工作空间"}</div>
      <nav>
        <button
          className={
            !selected && !archive && !showSubjects && !library && !community
              ? "active"
              : ""
          }
          onClick={() => {
            goHome(false);
          }}
        >
          <LayoutGrid size={19} />
          我的申请<span>{cases.filter((c) => !c.archived).length}</span>
        </button>
        <button
          className={!selected && archive ? "active" : ""}
          onClick={() => {
            goHome(true);
          }}
        >
          <Archive size={19} />
          已归档
        </button>
        <button
          className={showSubjects ? "active" : ""}
          onClick={goSubjects}
          aria-label="主体档案"
        >
          <UsersRound size={19} />
          主体档案
        </button>
        <button
          className={library === "all" ? "active" : ""}
          onClick={() => goLibrary()}
          aria-label="资料中心"
        >
          <FolderOpen size={19} />
          资料中心
        </button>
        <button
          className={library === "inbox" ? "active" : ""}
          onClick={() => goLibrary(true)}
          aria-label="收集箱"
        >
          <Inbox size={19} />
          收集箱
        </button>
        <button
          className={community ? "active" : ""}
          aria-current={community ? "page" : undefined}
          onClick={() => {
            window.location.hash = "#/community";
          }}
        >
          <ShieldCheck size={19} />
          协作、账号与数据
        </button>
      </nav>
      <div className="sidebar-section">
        <span>最近申请</span>
        <button
          className="icon-button"
          aria-label="新建申请"
          onClick={() => setModal("new")}
        >
          <Plus size={16} />
        </button>
      </div>
      <div className="recent-list">
        {cases
          .filter((c) => !c.archived)
          .slice(0, 5)
          .map((c) => (
            <button
              key={c.id}
              className={selected === c.id ? "selected" : ""}
              onClick={() => openCase(c.id)}
            >
              <span className={"small-case-icon " + c.kind}>
                <FileText size={15} />
              </span>
              <span>{c.title}</span>
            </button>
          ))}
        {!cases.length && <p>新建申请后，会显示在这里</p>}
      </div>
      <div className="sidebar-bottom">
        <div className="quiet-card">
          <ShieldCheck size={20} />
          <strong>每个结论，都能追溯</strong>
          <p>
            保留材料与要求的版本，
            <br />
            让每次补件有迹可循。
          </p>
        </div>
        <button
          className="settings-link"
          onClick={() =>
            act(async () => {
              setCapabilities(await api("/capabilities"));
              setModal("settings");
            })
          }
        >
          <Settings size={18} />
          设置与连接
        </button>
        <div className="account">
          <span className="avatar">{user.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{user}</strong>
            <small>本地工作空间</small>
          </div>
          <button
            className="icon-button"
            aria-label="退出登录"
            onClick={() =>
              act(async () => {
                await post("/auth/logout");
                setUser(null);
                setSelected(null);
              })
            }
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
