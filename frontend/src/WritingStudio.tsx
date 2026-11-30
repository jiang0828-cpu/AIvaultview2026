import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, Check, ChevronDown, Clipboard, FilePlus2, FileText, Lightbulb, MessageCircle, Pencil, Save, Search, X } from "lucide-react";
import { api } from "./api";
import { ContentBody, ErrorMessage } from "./components";
import { flatten, type Content, type Role } from "./types";
import { buildWritingPrompt, visibleWritingText, writingDocuments, studioInstructions, writingModes, writingPayload, type WritingMode } from "./writingStudioModel";
import "./writingStudio.css";

const trialTask = "写一个县城修鞋匠准备退休的短篇，约2000字，第三人称。围绕一双始终无人来取的鞋展开。写出他的手艺、牵挂和选择，结尾克制。";

export function WritingStudio({ project, role, onSaved, folderId, variant = "realist" }: {
  project: Content; role: Role; onSaved: () => Promise<void>; folderId?: number; variant?: "realist" | "romantic";
}) {
  const romantic = variant === "romantic";
  const displayTitle = romantic ? "浪漫主义写作室" : "现实主义写作室";
  const displayName = romantic ? "闻潮" : "沈远";
  const eyebrow = romantic ? "兴趣爱好 · 公版经典研习" : "兴趣爱好 · 长期写作";
  const trial = romantic ? "以‘一座城市在暴雨前等待一封迟到的信’为题，写一篇约2500字的浪漫主义短篇。使用宏阔环境与具体人物并置，保留一个现实选择，结尾不靠奇迹解决。" : trialTask;
  const instructionMarker = romantic ? "ROMANTIC_INSTRUCTIONS" : "SHENYUAN_INSTRUCTIONS";
  const [params, setParams] = useSearchParams();
  const documents = writingDocuments(project, folderId);
  const folders = flatten(project.children || []).filter(item => item.type === "folder");
  const document = documents.find(item => item.id === Number(params.get("studioDoc"))) || documents[0];
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [composer, setComposer] = useState(false);
  const [mode, setMode] = useState<WritingMode>("original");
  const [request, setRequest] = useState("");
  const [reference, setReference] = useState("");
  const [boundaries, setBoundaries] = useState("");
  const [prompt, setPrompt] = useState("");
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [destination, setDestination] = useState(folders[0]?.id || project.id);
  const editorVersion = useRef("");
  const editorId = useRef<number>();
  const pendingNewId = useRef<number>();
  const dirty = editing && !!document && (title !== document.title || body !== visibleWritingText(document.description));
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => { if (dirty || newTitle || request || reference || boundaries) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty, newTitle, request, reference, boundaries]);
  useEffect(() => {
    if (pendingNewId.current && documents.some(item => item.id === pendingNewId.current)) {
      const next = new URLSearchParams(params); next.set("studioDoc", String(pendingNewId.current));
      pendingNewId.current = undefined; setParams(next);
    }
  }, [documents, params, setParams]);
  const canLeave = () => !dirty || window.confirm("放弃尚未保存的文稿修改？");
  function selectDocument(id: number) {
    if (!canLeave()) return;
    setEditing(false); setError(""); setNotice("");
    const next = new URLSearchParams(params); next.set("studioDoc", String(id)); setParams(next);
  }
  function edit() {
    if (!document) return;
    setTitle(document.title); setBody(visibleWritingText(document.description));
    editorVersion.current = document.updatedAt; editorId.current = document.id;
    setEditing(true); setPreview(false); setError(""); setNotice("");
  }
  async function save() {
    if (!document || busy || editorId.current !== document.id) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const latest = await api<Content>(`/contents/${document.id}`);
      if (latest.updatedAt !== editorVersion.current) throw new Error("文稿已在其他页面更新。请先导出当前文字，再刷新核对，避免覆盖。");
      await api(`/contents/${document.id}`, { method: "PUT", body: JSON.stringify(writingPayload(latest, title, body)) });
      setEditing(false); await onSaved(); setNotice("文稿已保存。");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "保存失败，文字仍保留在编辑区。"); }
    finally { setBusy(false); }
  }
  async function createDocument() {
    if (!newTitle.trim() || busy || !canLeave()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const created = await api<Content>("/contents", { method: "POST", body: JSON.stringify({
        title: newTitle.trim(), type: "text", scene: project.scene, parentId: destination, topics: ["writing", "literature"],
        sortOrder: Math.max(0, ...flatten(project.children || []).filter(item => item.parentId === destination).map(item => item.sortOrder)) + 1,
        description: `# ${newTitle.trim()}\n\n## 正文\n\n\n\n## 修订与交流记录\n`,
      }) });
      pendingNewId.current = created.id; setCreating(false); setNewTitle(""); setEditing(false);
      const next = new URLSearchParams(params); next.delete("folder"); next.set("studioDoc", String(created.id)); setParams(next);
      await onSaved(); setNotice("已新增文档，可点击“编辑”开始写作。");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "新建失败，请重试。"); }
    finally { setBusy(false); }
  }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setNotice("已复制。"); }
    catch { setNotice("当前浏览器无法自动复制，请在展开的文本框中选择文字复制。"); setPrompt(value); }
  }
  function preparePrompt() {
    try {
      const instructions = studioInstructions(project, instructionMarker);
      if (!instructions) throw new Error("项目指令文档缺失，请先补建写作约定。");
      const value = buildWritingPrompt(instructions.description, mode, request, reference, boundaries);
      setPrompt(value); setError(""); return value;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "请检查本次任务。"); return ""; }
  }
  function exportDocument() {
    if (!document) return;
    const blob = new Blob([editing ? body : visibleWritingText(document.description)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement("a"); anchor.href = url;
    anchor.download = `${(editing ? title : document.title).replace(/[<>:"/\\|?*]/g, "_")}.md`;
    anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const shown = documents.filter(item => `${item.title}\n${visibleWritingText(item.description)}`.toLowerCase().includes(filter.toLowerCase()));
  return <section className="writing-studio" aria-label={romantic ? project.title : "现实主义写作室"}>
    <header className="writing-heading">
      <div className="writing-identity"><img className="writing-books" src="/images/writing-library.jpg" alt="书架上的文学书籍" /><div><p className="eyebrow">{eyebrow}</p><h1>{displayName}<span>{displayTitle}</span></h1><p>{romantic ? "在人的命运与时代风暴之间，寻找可以落地的句子。" : "留住日常观察，也留住自己的声音。"}</p></div></div>
      <div className="writing-heading-actions">
      <button className="button primary" onClick={() => setComposer(value => !value)} aria-expanded={composer}><Pencil size={16} />准备写作任务<ChevronDown size={15} /></button>
        {role === "admin" && <button className="button" disabled={busy} onClick={() => { setCreating(value => !value); setError(""); }} aria-expanded={creating}><FilePlus2 size={16} />新建文稿</button>}
      </div>
    </header>
    <ErrorMessage message={error} />
    {notice && <p className="writing-notice" role="status"><Check size={16} />{notice}</p>}
    {creating && <form className="writing-create" onSubmit={event => { event.preventDefault(); void createDocument(); }}>
      <label>文稿标题<input required maxLength={160} autoFocus value={newTitle} disabled={busy} onChange={event => setNewTitle(event.target.value)} /></label>
      <label>归档栏目<select aria-label="归档栏目" value={destination} disabled={busy} onChange={event => setDestination(Number(event.target.value))}>{folders.map(folder => <option key={folder.id} value={folder.id}>{folder.title}</option>)}</select></label>
      <button className="button primary" disabled={busy || !newTitle.trim()} type="submit"><FilePlus2 size={15} />{busy ? "正在建立…" : "建立文稿"}</button>
      <button className="button" type="button" disabled={busy} onClick={() => { if (!newTitle || window.confirm("放弃尚未建立的文稿标题？")) { setNewTitle(""); setCreating(false); } }}><X size={15} />取消</button>
    </form>}
    {composer && <section className="writing-composer" aria-label="写作任务准备">
      <div className="writing-mode-list" role="group" aria-label="任务类型">{writingModes.map(item => <button key={item.id} className={mode === item.id ? "active" : ""} aria-pressed={mode === item.id} onClick={() => { setMode(item.id); setPrompt(""); }}><span>{item.id === "conversation" ? <MessageCircle size={17} /> : item.id === "outline" ? <Lightbulb size={17} /> : <Pencil size={17} />}{item.label}</span><small>{item.brief}</small></button>)}</div>
      <form onSubmit={event => { event.preventDefault(); preparePrompt(); }}>
        <div className="writing-task-grid"><label>本次任务或想聊的话题<textarea required maxLength={20000} rows={5} value={request} onChange={event => { setRequest(event.target.value); setPrompt(""); }} /></label>
          <label>保留事项与改动边界<textarea maxLength={10000} rows={5} value={boundaries} onChange={event => { setBoundaries(event.target.value); setPrompt(""); }} /></label></div>
        <label>参考原文与档案<textarea maxLength={100000} rows={5} value={reference} onChange={event => { setReference(event.target.value); setPrompt(""); }} /></label>
        <div className="writing-task-actions">
          <button className="button primary" type="submit"><FileText size={15} />整理本次任务</button>
          {document && <button className="button" type="button" onClick={() => { if (!reference || window.confirm("用当前文稿替换参考原文？")) { setReference(editing ? body : visibleWritingText(document.description)); setPrompt(""); } }}><BookOpen size={15} />引用当前文稿</button>}
          {mode === "continue" && <button className="button" type="button" onClick={() => {
            if (reference && !window.confirm("用当前长篇档案替换参考原文？")) return;
            const archive = folders.find(folder => folder.description.includes("<!-- SHENYUAN_NOVEL -->") || folder.title === "长篇档案");
            const records = archive ? writingDocuments(project, archive.id) : [];
            if (!records.length) { setError("长篇档案尚未建立，请先补充人物、时间线、伏笔和交接卡。"); return; }
            setReference(records.map(item => `## ${item.title}\n\n${visibleWritingText(item.description)}`).join("\n\n---\n\n")); setPrompt("");
          }}><BookOpen size={15} />引用长篇档案</button>}
          <button className="button" type="button" onClick={() => { if (!request || window.confirm("用试写任务替换当前任务？")) { setMode("original"); setRequest(trial); setPrompt(""); } }}>{romantic ? "载入浪漫主义试写题" : "载入修鞋匠试写题"}</button>
        </div>
      </form>
      <p className="writing-service-note">尚未接入自动 AI 对话。任务可复制到你的 AI 会话；获得回复后，可由管理员保存在文稿或日常交流记录中。</p>
    </section>}
    {prompt && <section className="writing-prompt" aria-label="完整任务指令"><div className="writing-bar"><h2>完整任务指令</h2><button className="button" onClick={() => void copy(prompt)}><Clipboard size={15} />复制完整指令</button><button className="button" title="关闭指令" aria-label="关闭指令" onClick={() => setPrompt("")}><X size={16} /></button></div><textarea aria-label="可复制的完整指令" readOnly rows={12} value={prompt} onFocus={event => event.target.select()} /></section>}
    <div className="writing-layout">
      <aside className="writing-library" aria-label="写作档案">
        <div className="writing-library-heading"><BookOpen size={18} /><h2>文稿与档案</h2><span>{documents.length}</span></div>
        {folderId && <button className="back-link" onClick={() => { if (canLeave()) { setEditing(false); const next = new URLSearchParams(params); next.delete("folder"); setParams(next); } }}>全部栏目</button>}
        <label className="writing-search"><Search size={16} /><input aria-label="搜索写作文稿" placeholder="搜索文稿与档案" value={filter} onChange={event => setFilter(event.target.value)} /></label>
        {folders.map(folder => { const children = shown.filter(item => item.parentId === folder.id); return !!children.length && <details key={folder.id} open><summary>{folder.title}<span>{children.length}</span></summary><div>{children.map(item => <button key={item.id} disabled={busy} aria-current={item.id === document?.id ? "page" : undefined} onClick={() => selectDocument(item.id)}><FileText size={15} /><span>{item.title}</span></button>)}</div></details>; })}
        {shown.filter(item => item.parentId === project.id).map(item => <button className="button" key={item.id} onClick={() => selectDocument(item.id)}>{item.title}</button>)}
        {!shown.length && <p className="muted">未找到匹配的文稿。</p>}
      </aside>
      <section className="writing-manuscript" aria-label="文稿阅读与编辑">
        {document ? <>
          <div className="writing-document-heading"><div><p className="eyebrow">{folders.find(folder => folder.id === document.parentId)?.title || "文稿"}</p><h2>{document.title}</h2><p className="muted">{visibleWritingText(editing ? body : document.description).replace(/\s/g, "").length.toLocaleString()} 字符 · 更新于 {new Date(document.updatedAt).toLocaleDateString("zh-CN")}</p></div>
            <div className="writing-document-actions"><button className="button" onClick={exportDocument}><FileText size={15} />导出 Markdown</button>{role === "admin" && !editing && <button className="button" onClick={edit}><Pencil size={15} />编辑</button>}</div></div>
          {editing ? <form onSubmit={event => { event.preventDefault(); void save(); }}>
            <label>文稿标题<input aria-label="文稿标题" required maxLength={160} value={title} disabled={busy} onChange={event => setTitle(event.target.value)} /></label>
            <label>文稿正文<textarea aria-label="文稿正文" className="writing-editor" required maxLength={99000} rows={24} value={body} disabled={busy} onChange={event => setBody(event.target.value)} /></label>
            <div className="writing-editor-actions"><button className="button primary" type="submit" disabled={busy || !title.trim() || !body.trim()}><Save size={15} />{busy ? "正在保存…" : "保存文稿"}</button><button className="button" type="button" onClick={() => setPreview(value => !value)}>{preview ? "收起预览" : "预览"}</button><button className="button" disabled={busy} type="button" onClick={() => { if (canLeave()) setEditing(false); }}>取消</button>{dirty && <span className="muted">尚未保存</span>}</div>
            {preview && <article className="writing-reading"><ContentBody content={{ ...document, description: body }} /></article>}
          </form> : <article className="writing-reading"><ContentBody content={{ ...document, description: visibleWritingText(document.description) }} /></article>}
        </> : <p>还没有文稿。管理员可新建文稿，或运行写作室初始化。</p>}
      </section>
    </div>
  </section>;
}
