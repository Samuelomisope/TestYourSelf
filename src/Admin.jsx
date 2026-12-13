import Button from "./ui/Button";
import { useModal } from "./ui/useModal.js";
import FeatureUsageTab from "./admin/FeatureUsageTab.jsx";
import AiCostTab from "./admin/AiCostTab.jsx";
import BannersTab from "./admin/BannersTab.jsx";
import { notify } from "./ui/feedbackContext.js";
import { getAccessToken } from "./token";
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBook, faUsers, faShoppingBag, faGraduationCap,
  faFlag, faBan, faCheckCircle, faChartBar, faStore, faStar,
  faChevronLeft, faComment, faBullhorn, faBookOpen, faCartShopping, faTriangleExclamation,
  faNewspaper, faChartLine,
} from "@fortawesome/free-solid-svg-icons";
import { API } from "./config";
import NeedsReviewPanel from "./NeedsReviewPanel";

const ADMIN_EMAILS = ["omisope34@gmail.com"];

async function apiFetch(path, options = {}) {
  const token = getAccessToken();
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function isActive(lastActiveAt) {
  if (!lastActiveAt) return false;
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  return new Date(lastActiveAt) > sevenDaysAgo;
}

// ── Shared styles ──────────────────────────────────────────────────
const inputCls = "w-full bg-black/40 border border-ink/10 rounded-xl px-4 py-2.5 text-sm text-ink placeholder:text-muted outline-none focus:border-violet-500/40 transition";
const thCls = "px-4 py-3 text-left text-xs font-semibold text-ink/30 uppercase tracking-wider";
const tdCls = "px-4 py-3 text-sm text-ink/60";

function StatCard({ label, value, icon, accent = "violet" }) {
  const colors = {
    violet: "border-violet-500/40 bg-violet-500/5",
    purple: "border-purple-500/40 bg-purple-500/5",
    pink:   "border-pink-500/40 bg-pink-500/5",
    green:  "border-emerald-500/40 bg-emerald-500/5",
    red:    "border-pink-500/40 bg-pink-500/5",
  };
  const iconColors = { violet:"text-violet-400", purple:"text-purple-400", pink:"text-pink-400", green:"text-emerald-400", red:"text-pink-400" };
  return (
    <div className={`rounded-2xl p-5 border-l-4 ${colors[accent]} border border-ink/10 flex items-center gap-4`}>
      <div className={`text-2xl ${iconColors[accent]}`}>{icon}</div>
      <div>
        <p className="text-2xl font-bold text-ink">{value ?? "—"}</p>
        <p className="text-xs text-ink/30 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

function ConfirmModal({ message, onConfirm, onCancel, confirmLabel = "Delete", confirmColor = "pink" }) {
  const modalRef = useModal(onCancel);
  const colorCls = {
    pink: "bg-pink-500/80 hover:bg-pink-500",
    yellow: "bg-yellow-500/80 hover:bg-yellow-500",
    emerald: "bg-emerald-500/80 hover:bg-emerald-500",
  };
  return (
    <div ref={modalRef} role="dialog" aria-modal="true" aria-label="Confirm action" tabIndex={-1} className="fixed inset-0 bg-black/60  z-50 flex items-center justify-center p-4">
      <div className="bg-bg-elevated border border-ink/10 rounded-2xl p-6 max-w-sm w-full shadow-xl">
        <p className="text-ink/60 text-sm mb-5">{message}</p>
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onCancel}>Cancel</Button>
          <button onClick={onConfirm} className={`flex-1 py-2 rounded-xl text-white text-sm transition ${colorCls[confirmColor] || colorCls.pink}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

function Pagination({ page, totalPages, setPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2 mt-4">
      <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 rounded-lg border border-ink/10 text-sm text-ink/40 hover:border-violet-500/30 disabled:opacity-30 transition">Previous</button>
      <span className="text-sm text-ink/30">Page {page} of {totalPages}</span>
      <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1.5 rounded-lg border border-ink/10 text-sm text-ink/40 hover:border-violet-500/30 disabled:opacity-30 transition">Next</button>
    </div>
  );
}

// ── Announcements Tab ──────────────────────────────────────────────
const CLASSROOM_EMAIL_SUBJECT = "Meet your new AI tutor";
// Sent alongside template:"classroom" so a server that does not know the template yet
// still sends a readable email instead of an empty one.
const CLASSROOM_EMAIL_FALLBACK = "Learn any topic, one step at a time with your personal AI classroom. Open UniLib and tap AI Classroom to start: https://unilib.com.ng/classroom";

function AnnouncementsTab() {
  const [mode, setMode] = useState("all"); // "all" | "one"
  const [template, setTemplate] = useState("custom"); // "custom" | "classroom"
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null); // { type: "success"|"error", message }
  const [history, setHistory] = useState([]);

  const reset = () => { setTitle(""); setDescription(""); setEmail(""); };

  const send = async () => {
    setStatus(null);
    const classroom = template === "classroom";
    if (!classroom && (!title.trim() || !description.trim())) {
      setStatus({ type: "error", message: "Please fill in both the subject line and message body." });
      return;
    }
    if (mode === "one" && !email.trim()) {
      setStatus({ type: "error", message: "Please enter a user email." });
      return;
    }
    const subject = classroom ? CLASSROOM_EMAIL_SUBJECT : title;
    if (mode === "all" && !window.confirm(`Send "${subject}" to ALL users? This cannot be undone.`)) return;
    const extra = classroom ? { template: "classroom" } : {};
    const sendTitle = classroom ? CLASSROOM_EMAIL_SUBJECT : title;
    const sendBody = classroom ? CLASSROOM_EMAIL_FALLBACK : description;

    setSending(true);
    try {
      if (mode === "all") {
        const data = await apiFetch("/admin/broadcast", {
          method: "POST",
          body: JSON.stringify({ title: sendTitle, description: sendBody, ...extra }),
        });
        setStatus({ type: "success", message: `Sent to ${data.sent} user${data.sent !== 1 ? "s" : ""} successfully.` });
        setHistory(h => [{ type: "all", title: subject, description: classroom ? "AI Classroom launch email" : description, sent: data.sent, time: new Date().toLocaleString() }, ...h]);
      } else {
        await apiFetch("/admin/broadcast/single", {
          method: "POST",
          body: JSON.stringify({ email, title: sendTitle, description: sendBody, ...extra }),
        });
        setStatus({ type: "success", message: `Email sent to ${email} successfully.` });
        setHistory(h => [{ type: "one", title: subject, description: classroom ? "AI Classroom launch email" : description, email, time: new Date().toLocaleString() }, ...h]);
      }
      reset();
    } catch (err) {
      setStatus({ type: "error", message: err.message || "Something went wrong." });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compose card */}
      <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5 space-y-4">
        <p className="text-xs font-semibold text-ink/30 uppercase tracking-wider">New announcement</p>

        {/* Mode toggle */}
        <div className="flex gap-1 p-1 bg-black/30 rounded-xl w-fit">
          <button
            onClick={() => { setMode("all"); setStatus(null); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${mode === "all" ? "bg-violet-500 text-white" : "text-ink/40 hover:text-ink/60"}`}
          >
            All users
          </button>
          <button
            onClick={() => { setMode("one"); setStatus(null); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${mode === "one" ? "bg-violet-500 text-white" : "text-ink/40 hover:text-ink/60"}`}
          >
            Specific user
          </button>
        </div>

        <div>
          <label htmlFor="announce-template" className="text-xs text-ink/30 mb-1.5 block">Email template</label>
          <select id="announce-template" value={template} onChange={e => { setTemplate(e.target.value); setStatus(null); }} className={inputCls}>
            <option value="custom">Custom message (your own subject and text)</option>
            <option value="classroom">AI Classroom launch</option>
          </select>
          {template === "classroom" && (
            <p className="mt-2 text-xs text-ink/50">Sends the ready-made email with the subject "{CLASSROOM_EMAIL_SUBJECT}": how AI Classroom works, the new calculator and the Premium benefits. The subject and message boxes are not used.</p>
          )}
        </div>

        {/* Email field (specific user only) */}
        {mode === "one" && (
          <div>
            <label className="text-xs text-ink/30 mb-1.5 block">User email</label>
            <input aria-label="user@example.com"
              type="email"
              placeholder="user@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className={inputCls}
            />
          </div>
        )}

        {template === "custom" && (<>
        <div>
          <label className="text-xs text-ink/30 mb-1.5 block">Subject line</label>
          <input aria-label="Subject line"
            type="text"
            placeholder="e.g. Study Material Page Updated"
            value={title}
            onChange={e => setTitle(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className="text-xs text-ink/30 mb-1.5 block">Message body</label>
          <textarea aria-label="Describe the update — what changed and why users should care"
            placeholder="Describe the update — what changed and why users should care..."
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={4}
            className={`${inputCls} resize-none`}
          />
        </div>
        </>)}

        {/* Status feedback */}
        {status && (
          <div className={`rounded-xl px-4 py-2.5 text-sm ${status.type === "success" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-pink-500/10 text-pink-400 border border-pink-500/20"}`}>
            {status.message}
          </div>
        )}

        <Button onClick={send} disabled={sending}>
          <FontAwesomeIcon icon={faBullhorn} />
          {sending ? "Sending..." : mode === "all" ? "Send to all users" : "Send to this user"}
        </Button>
      </div>

      {/* History */}
      <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold text-ink/30 uppercase tracking-wider">Sent announcements</p>
          {history.length > 0 && (
            <span className="px-2 py-0.5 bg-violet-500/15 text-violet-400 rounded-full text-xs font-semibold">{history.length}</span>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-ink/20 text-sm text-center py-6">No announcements sent yet.</p>
        ) : (
          <div className="divide-y divide-white/5">
            {history.map((h, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm font-medium text-ink">{h.title}</p>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${h.type === "all" ? "bg-violet-500/15 text-violet-400" : "bg-emerald-500/15 text-emerald-400"}`}>
                    {h.type === "all" ? `${h.sent} users` : h.email}
                  </span>
                </div>
                <p className="text-xs text-ink/30">{h.time}</p>
                <p className="text-xs text-ink/40 mt-1 truncate">{h.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── News Tab ───────────────────────────────────────────────────────
const emptyNewsForm = {
  title: "", excerpt: "", body: "", coverImageUrl: "", sourceUrl: "", status: "PUBLISHED", publishedAt: "",
};

function NewsTab() {
  const [universities, setUniversities] = useState([]);
  const [universityId, setUniversityId] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);
  const [editingId, setEditingId] = useState(null); // null = closed, "new" = creating, else editing that id
  const [form, setForm] = useState(emptyNewsForm);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formStatus, setFormStatus] = useState(null);

  useEffect(() => {
    apiFetch("/universities")
      .then((data) => {
        setUniversities(data);
        if (data.length > 0) setUniversityId(data[0].id);
      })
      .catch(console.error);
  }, []);

  const loadNews = useCallback(() => {
    if (!universityId) return;
    setLoading(true);
    apiFetch(`/universities/${universityId}/news/admin`)
      .then(setItems)
      .catch((err) => { console.error(err); setItems([]); })
      .finally(() => setLoading(false));
  }, [universityId]);

  useEffect(() => { loadNews(); }, [loadNews]);

  const openCreate = () => { setForm(emptyNewsForm); setEditingId("new"); setFormStatus(null); };

  const openEdit = (item) => {
    setForm({
      title: item.title || "",
      excerpt: item.excerpt || "",
      body: item.body || "",
      coverImageUrl: item.coverImageUrl || "",
      sourceUrl: item.sourceUrl || "",
      status: item.status || "PUBLISHED",
      publishedAt: item.publishedAt ? item.publishedAt.slice(0, 10) : "",
    });
    setEditingId(item.id);
    setFormStatus(null);
  };

  const closeForm = () => { setEditingId(null); setForm(emptyNewsForm); setFormStatus(null); };

  const handleCoverImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const token = getAccessToken();
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API}/upload/single?folder=university-news`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      setForm((f) => ({ ...f, coverImageUrl: data.url }));
    } catch (err) {
      console.error(err);
      setFormStatus({ type: "error", message: "Cover image upload failed." });
    } finally {
      setUploadingImage(false);
    }
  };

  const save = async () => {
    if (!form.title.trim() || !form.excerpt.trim() || !form.body.trim()) {
      setFormStatus({ type: "error", message: "Title, excerpt, and body are required." });
      return;
    }
    setSaving(true);
    setFormStatus(null);
    const payload = {
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      body: form.body.trim(),
      coverImageUrl: form.coverImageUrl || undefined,
      sourceUrl: form.sourceUrl.trim() || undefined,
      status: form.status,
      publishedAt: form.publishedAt || undefined,
    };
    try {
      if (editingId === "new") {
        await apiFetch(`/universities/${universityId}/news`, { method: "POST", body: JSON.stringify(payload) });
      } else {
        await apiFetch(`/universities/${universityId}/news/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
      }
      closeForm();
      loadNews();
    } catch (err) {
      console.error(err);
      setFormStatus({ type: "error", message: "Failed to save. Check the console for details." });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (item) => {
    try {
      await apiFetch(`/universities/${universityId}/news/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: item.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }),
      });
      loadNews();
    } catch (err) { console.error(err); }
  };

  const deleteNews = async (id) => {
    try {
      await apiFetch(`/universities/${universityId}/news/${id}`, { method: "DELETE" });
      setItems((n) => n.filter((x) => x.id !== id));
    } catch (err) { console.error(err); }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select aria-label="University"
          value={universityId}
          onChange={(e) => setUniversityId(e.target.value)}
          className={`${inputCls} max-w-xs`}
        >
          {universities.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <Button className="whitespace-nowrap" onClick={openCreate}>
          + New post
        </Button>
      </div>

      {editingId && (
        <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5 space-y-4 mb-5">
          <p className="text-xs font-semibold text-ink/30 uppercase tracking-wider">
            {editingId === "new" ? "New news item" : "Edit news item"}
          </p>
          <input aria-label="Title"
            type="text"
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className={inputCls}
          />
          <textarea aria-label="Excerpt — short teaser shown in the news list"
            placeholder="Excerpt — short teaser shown in the news list"
            rows={2}
            value={form.excerpt}
            onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
            className={`${inputCls} resize-none`}
          />
          <textarea aria-label="Full body"
            placeholder="Full body"
            rows={5}
            value={form.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            className={`${inputCls} resize-none`}
          />
          <div>
            <label className="text-xs text-ink/30 mb-1.5 block">Cover image (optional)</label>
            <input type="file" accept="image/*" onChange={handleCoverImageUpload} className="text-sm text-ink/60" />
            {uploadingImage && <span className="text-xs text-ink/30 ml-2">Uploading…</span>}
            {form.coverImageUrl && (
              <img src={form.coverImageUrl} alt="Cover preview" className="mt-2 h-20 w-20 rounded-xl object-cover" />
            )}
          </div>
          <input aria-label="Source link"
            type="url"
            placeholder="Source link (optional)"
            value={form.sourceUrl}
            onChange={(e) => setForm((f) => ({ ...f, sourceUrl: e.target.value }))}
            className={inputCls}
          />
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs text-ink/30 mb-1.5 block">Publish date (optional)</label>
              <input aria-label="Publish date"
                type="date"
                value={form.publishedAt}
                onChange={(e) => setForm((f) => ({ ...f, publishedAt: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="flex-1">
              <label className="text-xs text-ink/30 mb-1.5 block">Status</label>
              <select aria-label="Status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className={inputCls}
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </div>
          </div>
          {formStatus && (
            <div className={`rounded-xl px-4 py-2.5 text-sm ${formStatus.type === "error" ? "bg-pink-500/10 text-pink-400 border border-pink-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
              {formStatus.message}
            </div>
          )}
          <div className="flex gap-3">
            <Button onClick={save} disabled={saving || uploadingImage}>
              {saving ? "Saving…" : "Save"}
            </Button>
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border border-ink/10">
          <table className="w-full">
            <thead className="bg-white/[0.03]"><tr><th className={thCls}>Title</th><th className={thCls}>Status</th><th className={thCls}>Published</th><th className={thCls}>Action</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-white/[0.02] transition">
                  <td className="px-4 py-3 font-medium text-ink text-sm max-w-[240px] truncate">{item.title}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${item.status === "PUBLISHED" ? "bg-emerald-500/15 text-emerald-400" : "bg-white/5 text-ink/30"}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink/30">
                    {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 flex items-center gap-3 whitespace-nowrap">
                    <button onClick={() => toggleStatus(item)} className="text-violet-400 hover:text-violet-300 text-xs font-medium transition">
                      {item.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </button>
                    <button onClick={() => openEdit(item)} className="text-ink/40 hover:text-ink/70 text-xs font-medium transition">Edit</button>
                    <button onClick={() => setConfirm({ id: item.id, name: item.title })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No news items for this university yet.</p>}
        </div>
      )}
      {confirm && (
        <ConfirmModal
          message={`Delete "${confirm.name}"? This cannot be undone.`}
          onConfirm={() => { deleteNews(confirm.id); setConfirm(null); }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

// ── Users Tab ──────────────────────────────────────────────────────
function UsersTab() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;
  const [banConfirm, setBanConfirm] = useState(null);

const toggleBan = async (id) => {
  try {
    const updated = await apiFetch(`/admin/users/${id}/ban`, { method: "PATCH" });
    setUsers(prev => prev.map(x => x.id === id ? { ...x, isBanned: updated.isBanned } : x));
  } catch (err) {
    console.error(err);
    notify.error("Failed to update ban status — please try again.");
  }
};

  useEffect(() => { apiFetch("/admin/users").then(setUsers).catch(console.error).finally(() => setLoading(false)); }, []);

  const deleteUser = async (id) => {
    try { await apiFetch(`/admin/users/${id}`, { method: "DELETE" }); setUsers(u => u.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  const filtered = users.filter(u => u.displayName?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <input aria-label="Search users" type="text" placeholder="Search users..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className={`${inputCls} mb-4`} />
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-ink/10">
            <table className="w-full">
              <thead className="bg-white/[0.03]"><tr><th className={thCls}>User</th><th className={thCls}>Email</th><th className={thCls}>University</th><th className={thCls}>Joined</th><th className={thCls}>Action</th><th className={thCls}>Last Active</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {paginated.map(u => (
                  <tr key={u.id} className="hover:bg-white/[0.02] transition">
                    <td className="px-4 py-3 flex items-center gap-2">
                      <img src={u.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${u.displayName}`} className="w-7 h-7 rounded-full object-cover border border-ink/10" alt="" />
                      <span className="font-medium text-ink text-sm">{u.displayName || "—"}</span>
                      {u.isBanned && <span className="px-1.5 py-0.5 bg-pink-500/15 text-pink-400 rounded text-xs">Banned</span>}
                      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${isActive(u.lastActiveAt) ? "bg-emerald-500/15 text-emerald-400" : "bg-white/5 text-ink/30"}`}>
                        {isActive(u.lastActiveAt) ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className={tdCls}>{u.email}</td>
                    <td className={tdCls}>{u.university?.shortName || "—"}</td>
                    <td className="px-4 py-3 text-xs text-ink/30">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3 text-xs text-ink/30">{u.lastActive ? new Date(u.lastActive).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3 flex items-center gap-3 whitespace-nowrap min-w-[180px]">
                     <button
  onClick={() => setBanConfirm({ id: u.id, name: u.displayName, isBanned: u.isBanned })}
  className={`text-xs font-medium transition ${u.isBanned ? "text-emerald-400 hover:text-emerald-300" : "text-yellow-400 hover:text-yellow-300"}`}
>
  {u.isBanned ? "Unban" : "Ban"}
</button>
                      <button onClick={() => setConfirm({ id: u.id, name: u.displayName })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button>
                      <button
                        onClick={() => {
                          const subject = prompt('Email subject:');
                          const message = prompt('Your message:');
                          if (!subject || !message) return;
                          apiFetch('/admin/send-message', {
                            method: 'POST',
                            body: JSON.stringify({ userId: u.id, subject, message }),
                          })
                            .then(() => notify.success(`Message sent to ${u.displayName}.`))
                            .catch(() => notify.error('Failed to send message'));
                        }}
                        className="text-violet-400 hover:text-violet-300 text-xs font-medium transition"
                      >
                        Message
                      </button>
                      {banConfirm && (
  <ConfirmModal
    message={`${banConfirm.isBanned ? "Unban" : "Ban"} user "${banConfirm.name}"?`}
    confirmLabel={banConfirm.isBanned ? "Unban" : "Ban"}
    confirmColor={banConfirm.isBanned ? "emerald" : "yellow"}
    onConfirm={() => { toggleBan(banConfirm.id); setBanConfirm(null); }}
    onCancel={() => setBanConfirm(null)}
  />
)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No users found.</p>}
          </div>
          <Pagination page={page} totalPages={Math.ceil(filtered.length / PAGE_SIZE)} setPage={setPage} />
        </>
      )}
      {confirm && <ConfirmModal message={`Delete user "${confirm.name}"? This cannot be undone.`} onConfirm={() => { deleteUser(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}

// ── Materials Tab ──────────────────────────────────────────────────
  function MaterialsTab() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const [selectedIds, setSelectedIds] = useState(new Set());
  const [missingOnly, setMissingOnly] = useState(false); // quick filter for the "mix of both" cleanup
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  useEffect(() => { apiFetch("/admin/materials").then(setMaterials).catch(console.error).finally(() => setLoading(false)); }, []);

  const deleteMaterial = async (id) => {
    try { await apiFetch(`/admin/materials/${id}`, { method: "DELETE" }); setMaterials(m => m.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  const restoreDuplicate = async (id) => {
    try {
      await apiFetch(`/admin/materials/${id}/restore-duplicate`, { method: "PATCH" });
      setMaterials(items => items.map(item => item.id === id ? {
        ...item,
        classificationStatus: item.courseId ? "AUTO_ORGANIZED" : "NEEDS_REVIEW",
        duplicateOfId: null,
        needsReview: !item.courseId,
      } : item));
    } catch (err) { console.error(err); }
  };

  const filtered = materials.filter(m => {
    if ((m.classificationStatus === "DUPLICATE") !== showDuplicates) return false;
    const matchesSearch = m.title?.toLowerCase().includes(search.toLowerCase()) || m.faculty?.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (missingOnly) return !m.faculty || !m.department || !m.course || !m.level || !m.semester;
    return true;
  });
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const pageIds = paginated.map(m => m.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id));

  const toggleSelect = (id) => setSelectedIds(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const toggleSelectPage = () => setSelectedIds(prev => {
    if (allPageSelected) {
      const next = new Set(prev);
      pageIds.forEach(id => next.delete(id));
      return next;
    }
    return new Set([...prev, ...pageIds]);
  });

  const applyBulkEdit = async (data) => {
    if (selectedIds.size === 0) return;
    setBulkSaving(true);
    try {
      await apiFetch("/admin/materials/bulk", { method: "PATCH", body: JSON.stringify({ ids: [...selectedIds], data }) });
      setMaterials(prev => prev.map(m => selectedIds.has(m.id) ? { ...m, ...data } : m));
      setSelectedIds(new Set());
    } catch (err) { console.error(err); }
    setBulkSaving(false);
  };

  return (
    <div>
<div className="flex items-center gap-3 mb-4">
        <input aria-label="Search materials" type="text" placeholder="Search materials..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className={`${inputCls} flex-1`} />
        <button
          onClick={() => { setMissingOnly(m => !m); setPage(1); }}
          className={`px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${missingOnly ? "bg-violet-500 text-white" : "bg-white/5 text-ink/40 hover:text-violet-400"}`}
        >
          Missing metadata only
        </button>
        <button
          onClick={() => { setShowDuplicates(value => !value); setMissingOnly(false); setSelectedIds(new Set()); setPage(1); }}
          className={`px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap transition ${showDuplicates ? "bg-amber-500 text-white" : "bg-white/5 text-ink/40 hover:text-amber-400"}`}
        >
          {showDuplicates ? "Showing confirmed duplicates" : "Confirmed duplicates"}
        </button>
      </div>
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-ink/10">
            <table className="w-full">
            <thead className="bg-white/[0.03]"><tr>
                <th className={thCls}><input type="checkbox" checked={allPageSelected} onChange={toggleSelectPage} /></th>
                <th className={thCls}>Title</th><th className={thCls}>Uploaded By</th><th className={thCls}>Faculty</th><th className={thCls}>Visibility</th><th className={thCls}>Date</th><th className={thCls}>Action</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {paginated.map(m => (
                  <tr key={m.id} className={`hover:bg-white/[0.02] transition ${selectedIds.has(m.id) ? "bg-violet-500/[0.05]" : ""}`}>
                    <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.has(m.id)} onChange={() => toggleSelect(m.id)} /></td>
                    <td className="px-4 py-3 font-medium text-ink text-sm max-w-[220px] truncate">
                      {m.title}
                      {m.classificationStatus === "DUPLICATE" && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Duplicate</span>}
                    </td>
                    <td className={tdCls}>{m.user?.displayName || "—"}</td>
                    <td className={tdCls}>{m.faculty || "—"}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${m.isPublic ? "bg-emerald-500/15 text-emerald-400" : "bg-white/5 text-ink/30"}`}>{m.isPublic ? "Public" : "Private"}</span></td>
                    <td className="px-4 py-3 text-xs text-ink/30">{new Date(m.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {m.classificationStatus === "DUPLICATE" && <button onClick={() => restoreDuplicate(m.id)} className="mr-3 text-violet-300 hover:text-violet-200 text-xs font-medium transition">Restore</button>}
                      <button onClick={() => setConfirm({ id: m.id, name: m.title })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No materials found.</p>}
          </div>
          <Pagination page={page} totalPages={Math.ceil(filtered.length / PAGE_SIZE)} setPage={setPage} />
        </>
      )}
      {confirm && <ConfirmModal message={`Delete "${confirm.name}"? This cannot be undone.`} onConfirm={() => { deleteMaterial(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}

      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-bg-elevated shadow-xl rounded-2xl px-5 py-3 flex items-center gap-2 z-50 flex-wrap justify-center max-w-[90vw]">
          <span className="text-sm text-ink/60 mr-1">{selectedIds.size} selected</span>
          <input aria-label="Faculty" placeholder="Faculty" onKeyDown={e => e.key === "Enter" && applyBulkEdit({ faculty: e.target.value })} className="w-32 bg-white/5 border border-ink/10 rounded-lg px-2 py-1.5 text-xs text-ink outline-none focus:border-violet-500/40" />
          <input aria-label="Department" placeholder="Department" onKeyDown={e => e.key === "Enter" && applyBulkEdit({ department: e.target.value })} className="w-32 bg-white/5 border border-ink/10 rounded-lg px-2 py-1.5 text-xs text-ink outline-none focus:border-violet-500/40" />
          <select aria-label="Level" onChange={e => e.target.value && applyBulkEdit({ level: e.target.value })} defaultValue="" className="bg-white/5 border border-ink/10 rounded-lg px-2 py-1.5 text-xs text-ink/70 outline-none">
            <option value="" disabled>Level</option>
            {["100","200","300","400","500"].map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <select aria-label="Semester" onChange={e => e.target.value && applyBulkEdit({ semester: e.target.value })} defaultValue="" className="bg-white/5 border border-ink/10 rounded-lg px-2 py-1.5 text-xs text-ink/70 outline-none">
            <option value="" disabled>Semester</option>
            <option value="first">1st</option>
            <option value="second">2nd</option>
          </select>
          <input aria-label="Course code" placeholder="Course code" onKeyDown={e => e.key === "Enter" && applyBulkEdit({ course: e.target.value })} className="w-28 bg-white/5 border border-ink/10 rounded-lg px-2 py-1.5 text-xs text-ink outline-none focus:border-violet-500/40" />
          {bulkSaving && <span className="text-xs text-violet-400">Saving…</span>}
          <button onClick={() => setSelectedIds(new Set())} className="text-xs text-ink/40 hover:text-ink/70 ml-1">Clear</button>
        </div>
      )}
    </div>
  );
}

// ── Products Tab ───────────────────────────────────────────────────
function ProductsTab() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => { apiFetch("/admin/products").then(setProducts).catch(console.error).finally(() => setLoading(false)); }, []);

  const deleteProduct = async (id) => {
    try { await apiFetch(`/admin/products/${id}`, { method: "DELETE" }); setProducts(p => p.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  const filtered = products.filter(p => p.title?.toLowerCase().includes(search.toLowerCase()));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <input aria-label="Search products" type="text" placeholder="Search products..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className={`${inputCls} mb-4`} />
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-ink/10">
            <table className="w-full">
              <thead className="bg-white/[0.03]"><tr><th className={thCls}>Title</th><th className={thCls}>Seller</th><th className={thCls}>Price</th><th className={thCls}>Status</th><th className={thCls}>Date</th><th className={thCls}>Action</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {paginated.map(p => (
                  <tr key={p.id} className="hover:bg-white/[0.02] transition">
                    <td className="px-4 py-3 font-medium text-ink text-sm max-w-[180px] truncate">{p.title}</td>
                    <td className={tdCls}>{p.user?.displayName || "—"}</td>
                    <td className="px-4 py-3 text-sm text-violet-400 font-semibold">₦{p.price?.toLocaleString()}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "ACTIVE" ? "bg-emerald-500/15 text-emerald-400" : p.status === "SOLD" ? "bg-pink-500/15 text-pink-400" : "bg-white/5 text-ink/30"}`}>{p.status || "ACTIVE"}</span></td>
                    <td className="px-4 py-3 text-xs text-ink/30">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3"><button onClick={() => setConfirm({ id: p.id, name: p.title })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No products found.</p>}
          </div>
          <Pagination page={page} totalPages={Math.ceil(filtered.length / PAGE_SIZE)} setPage={setPage} />
        </>
      )}
      {confirm && <ConfirmModal message={`Delete "${confirm.name}"? This cannot be undone.`} onConfirm={() => { deleteProduct(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}

// ── Universities Tab ───────────────────────────────────────────────
function UniversitiesTab() {
  const [universities, setUniversities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newShort, setNewShort] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => { apiFetch("/universities").then(setUniversities).catch(console.error).finally(() => setLoading(false)); }, []);

  const addUniversity = async () => {
    if (!newName.trim()) return;
    setAdding(true);
    try { const created = await apiFetch("/universities", { method: "POST", body: JSON.stringify({ name: newName, shortName: newShort }) }); setUniversities(u => [...u, created]); setNewName(""); setNewShort(""); }
    catch (err) { console.error(err); }
    setAdding(false);
  };

  const deleteUniversity = async (id) => {
    try { await apiFetch(`/admin/universities/${id}`, { method: "DELETE" }); setUniversities(u => u.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  return (
    <div>
      <div className="flex gap-2 mb-4">
        <input aria-label="University full name *" type="text" placeholder="University full name *" value={newName} onChange={e => setNewName(e.target.value)} className={`flex-1 ${inputCls}`} />
        <input aria-label="Short name" type="text" placeholder="Short name e.g. UNILAG" value={newShort} onChange={e => setNewShort(e.target.value)} className="w-36 bg-black/40 border border-ink/10 rounded-xl px-4 py-2.5 text-sm text-ink placeholder:text-muted outline-none focus:border-violet-500/40 transition" />
        <Button onClick={addUniversity} disabled={adding}>Add</Button>
      </div>
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border border-ink/10">
          <table className="w-full">
            <thead className="bg-white/[0.03]"><tr><th className={thCls}>Name</th><th className={thCls}>Short</th><th className={thCls}>Country</th><th className={thCls}>Verified</th><th className={thCls}>Action</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {universities.map(u => (
                <tr key={u.id} className="hover:bg-white/[0.02] transition">
                  <td className="px-4 py-3 font-medium text-ink text-sm">{u.name}</td>
                  <td className={tdCls}>{u.shortName || "—"}</td>
                  <td className={tdCls}>{u.country || "—"}</td>
                  <td className="px-4 py-3">
  <button
    onClick={async () => {
      try {
        const updated = await apiFetch(`/universities/${u.id}`, {
          method: "PATCH",
          body: JSON.stringify({ isVerified: !u.isVerified }),
        });
        setUniversities(prev => prev.map(x => x.id === u.id ? { ...x, isVerified: updated.isVerified } : x));
      } catch (err) {
        console.error(err);
        notify.error("Failed to update verification status — please try again.");
      }
    }}
    className={`px-3 py-1 rounded-full text-xs font-medium transition flex items-center gap-1 ${u.isVerified ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25" : "bg-white/5 text-ink/30 hover:bg-white/10"}`}
  >
    {u.isVerified ? <><FontAwesomeIcon icon={faCheckCircle} /> Verified</> : "Verify"}
  </button>
</td>
                  <td className="px-4 py-3"><button onClick={() => setConfirm({ id: u.id, name: u.name })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {universities.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No universities found.</p>}
        </div>
      )}
      {confirm && <ConfirmModal message={`Delete "${confirm.name}"? This cannot be undone.`} onConfirm={() => { deleteUniversity(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}

// ── Reports Tab ────────────────────────────────────────────────────
function ReportsTab() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { apiFetch("/admin/reports").then(setReports).catch(() => setReports([])).finally(() => setLoading(false)); }, []);

  const resolve = async (id) => {
    try { await apiFetch(`/admin/reports/${id}/resolve`, { method: "PATCH" }); setReports(r => r.map(x => x.id === id ? { ...x, resolved: true } : x)); }
    catch (err) { console.error(err); }
  };

  return (
    <div>
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : reports.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-4xl mb-3 text-emerald-400/50"><FontAwesomeIcon icon={faCheckCircle} /></p>
          <p className="text-ink/40 font-medium">No reports yet</p>
          <p className="text-ink/20 text-sm mt-1">Everything looks clean!</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map(r => (
            <div key={r.id} className={`bg-white/[0.03] border border-ink/10 rounded-2xl p-4 ${r.status === "RESOLVED" ? "opacity-40" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-ink">{r.reason}</p>
                  <p className="text-xs text-ink/30 mt-1">Reported by: {r.reporter?.displayName || "Unknown"}</p>
                  <p className="text-xs text-ink/30">Target: {r.targetType} — {r.targetId}</p>
                  <p className="text-xs text-ink/20">{new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
                {!r.resolved
                  ? <button onClick={() => resolve(r.id)} className="shrink-0 px-3 py-1.5 bg-emerald-500/15 text-emerald-400 rounded-full text-xs font-medium hover:bg-emerald-500/25 transition">Resolve</button>
                  : <span className="shrink-0 px-3 py-1.5 bg-white/5 text-ink/30 rounded-full text-xs font-medium">Resolved</span>
                }
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Buyers Tab_________________________________________
function BuyersTab() {
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => { apiFetch("/admin/buyers").then(setBuyers).catch(console.error).finally(() => setLoading(false)); }, []);

  const deleteBuyer = async (id) => {
    try { await apiFetch(`/admin/buyers/${id}`, { method: "DELETE" }); setBuyers(b => b.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  return (
    <div>
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border border-ink/10">
          <table className="w-full">
            <thead className="bg-white/[0.03]"><tr><th className={thCls}>Buyer</th><th className={thCls}>Email</th><th className={thCls}>University</th><th className={thCls}>Joined</th><th className={thCls}>Action</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {buyers.map(b => (
                <tr key={b.id} className="hover:bg-white/[0.02] transition">
                  <td className="px-4 py-3 flex items-center gap-2">
                    <img src={b.user?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${b.user?.displayName}`} className="w-7 h-7 rounded-full object-cover border border-ink/10" alt="" />
                    <span className="font-medium text-ink text-sm">{b.user?.displayName || "—"}</span>
                  </td>
                  <td className={tdCls}>{b.user?.email || "—"}</td>
                  <td className={tdCls}>{b.user?.university?.shortName || "—"}</td>
                  <td className="px-4 py-3 text-xs text-ink/30">{new Date(b.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3"><button onClick={() => setConfirm({ id: b.id, name: b.user?.displayName })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {buyers.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No buyers found.</p>}
        </div>
      )}
      {confirm && <ConfirmModal message={`Remove buyer "${confirm.name}"? This cannot be undone.`} onConfirm={() => { deleteBuyer(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}
// ── Sellers Tab ────────────────────────────────────────────────────
function SellersTab() {
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => { apiFetch("/admin/sellers").then(setSellers).catch(console.error).finally(() => setLoading(false)); }, []);

  const deleteSeller = async (id) => {
    try { await apiFetch(`/admin/sellers/${id}`, { method: "DELETE" }); setSellers(s => s.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  return (
    <div>
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border border-ink/10">
          <table className="w-full">
            <thead className="bg-white/[0.03]"><tr><th className={thCls}>Seller</th><th className={thCls}>Email</th><th className={thCls}>ChatSnap</th><th className={thCls}>WhatsApp</th><th className={thCls}>Rating</th><th className={thCls}>Sales</th><th className={thCls}>Action</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {sellers.map(s => (
                <tr key={s.id} className="hover:bg-white/[0.02] transition">
                  <td className="px-4 py-3 flex items-center gap-2">
                    <img src={s.user?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${s.user?.displayName}`} className="w-7 h-7 rounded-full object-cover border border-ink/10" alt="" />
                    <span className="font-medium text-ink text-sm">{s.user?.displayName || "—"}</span>
                  </td>
                  <td className={tdCls}>{s.user?.email || "—"}</td>
                  <td className={tdCls}>{s.chatSnapUsername || "—"}</td>
                  <td className={tdCls}>{s.whatsapp || "—"}</td>
                  <td className="px-4 py-3 text-yellow-400 flex items-center gap-1 text-sm"><FontAwesomeIcon icon={faStar} />{s.rating > 0 ? s.rating.toFixed(1) : "—"}</td>
                  <td className={tdCls}>{s.totalSales}</td>
                  <td className="px-4 py-3"><button onClick={() => setConfirm({ id: s.id, name: s.user?.displayName })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {sellers.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No sellers found.</p>}
        </div>
      )}
      {confirm && <ConfirmModal message={`Remove seller "${confirm.name}"? This cannot be undone.`} onConfirm={() => { deleteSeller(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}


// ── Novels Tab ───────────────────────────────────────────────
function NovelsTab() {
  const [novels, setNovels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

 const load = useCallback(async () => {
  setLoading(true);
  try {
    const data = await apiFetch("/admin/novels");
    setNovels(data);
  } catch (err) {
    console.error(err);
  } finally {
    setLoading(false);
  }
}, []);

useEffect(() => {
  load();
}, [load]);

const deleteNovel = async (id) => {
  try {
    await apiFetch(`/admin/novels/${id}`, { method: "DELETE" });
    setNovels((n) => n.filter((x) => x.id !== id));
  } catch (err) {
    console.error(err);
  }
};

  const toggleHidden = async (id) => {
    try {
      const updated = await apiFetch(`/admin/novels/${id}/toggle-hidden`, { method: "PATCH" });
      setNovels(n => n.map(x => x.id === id ? { ...x, isHidden: updated.isHidden } : x));
    } catch (err) { console.error(err); }
  };

  const filtered = novels.filter(n =>
    n.title?.toLowerCase().includes(search.toLowerCase()) ||
    n.author?.penName?.toLowerCase().includes(search.toLowerCase()) ||
    n.author?.displayName?.toLowerCase().includes(search.toLowerCase())
  );
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <input aria-label="Search novels or authors" type="text" placeholder="Search novels or authors..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className={`${inputCls} mb-4`} />
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-ink/10">
            <table className="w-full">
              <thead className="bg-white/[0.03]"><tr><th className={thCls}>Title</th><th className={thCls}>Pen Name</th><th className={thCls}>Real Name</th><th className={thCls}>Genre</th><th className={thCls}>Episodes</th><th className={thCls}>Reviews</th><th className={thCls}>Status</th><th className={thCls}>Action</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {paginated.map(n => (
                  <tr key={n.id} className="hover:bg-white/[0.02] transition">
                    <td className="px-4 py-3 font-medium text-ink text-sm max-w-[180px] truncate">{n.title}</td>
                    <td className={tdCls}>{n.author?.penName || "—"}</td>
                    <td className={tdCls}>{n.author?.displayName || "—"}</td>
                    <td className={tdCls}>{n.genre}</td>
                    <td className={tdCls}>{n._count?.episodes ?? 0}</td>
                    <td className={tdCls}>{n._count?.reviews ?? 0}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${n.isHidden ? "bg-white/5 text-ink/30" : "bg-emerald-500/15 text-emerald-400"}`}>
                        {n.isHidden ? "Hidden" : "Visible"}
                      </span>
                    </td>
                    <td className="px-4 py-3 flex items-center gap-3">
                      <button onClick={() => toggleHidden(n.id)} className="text-violet-400 hover:text-violet-300 text-xs font-medium transition">
                        {n.isHidden ? "Unhide" : "Hide"}
                      </button>
                      <button onClick={() => setConfirm({ id: n.id, name: n.title })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No novels found.</p>}
          </div>
          <Pagination page={page} totalPages={Math.ceil(filtered.length / PAGE_SIZE)} setPage={setPage} />
        </>
      )}
      {confirm && <ConfirmModal message={`Delete "${confirm.name}"? This also deletes all its episodes and reviews. This cannot be undone.`} onConfirm={() => { deleteNovel(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}
// ── Reviews Tab ────────────────────────────────────────────────────
function ReviewsTab() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => { apiFetch("/admin/reviews").then(setReviews).catch(console.error).finally(() => setLoading(false)); }, []);

  const deleteReview = async (id) => {
    try { await apiFetch(`/admin/reviews/${id}`, { method: "DELETE" }); setReviews(r => r.filter(x => x.id !== id)); }
    catch (err) { console.error(err); }
  };

  return (
    <div>
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border border-ink/10">
          <table className="w-full">
            <thead className="bg-white/[0.03]"><tr><th className={thCls}>Reviewer</th><th className={thCls}>Item</th><th className={thCls}>Rating</th><th className={thCls}>Comment</th><th className={thCls}>Date</th><th className={thCls}>Action</th></tr></thead>
            <tbody className="divide-y divide-white/5">
              {reviews.map(r => (
                <tr key={r.id} className="hover:bg-white/[0.02] transition">
                  <td className="px-4 py-3 font-medium text-ink text-sm">{r.user?.displayName || "—"}</td>
                  <td className="px-4 py-3 text-ink/50 text-sm max-w-[150px] truncate">{r.item?.title || "—"}</td>
                  <td className="px-4 py-3 text-yellow-400 flex items-center gap-1 text-sm"><FontAwesomeIcon icon={faStar} /> {r.rating}</td>
                  <td className="px-4 py-3 text-ink/40 text-sm max-w-[200px] truncate">{r.comment || "—"}</td>
                  <td className="px-4 py-3 text-xs text-ink/30">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3"><button onClick={() => setConfirm({ id: r.id })} className="text-pink-400 hover:text-pink-300 text-xs font-medium transition">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {reviews.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No reviews found.</p>}
        </div>
      )}
      {confirm && <ConfirmModal message="Delete this review? This cannot be undone." onConfirm={() => { deleteReview(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />}
    </div>
  );
}

// ── Feedback Tab ───────────────────────────────────────────────────
function FeedbackTab() {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => { apiFetch("/feedback").then(setFeedbacks).catch(console.error).finally(() => setLoading(false)); }, []);

  const filtered = feedbacks.filter(f =>
    f.message?.toLowerCase().includes(search.toLowerCase()) ||
    f.category?.toLowerCase().includes(search.toLowerCase()) ||
    f.user?.displayName?.toLowerCase().includes(search.toLowerCase())
  );
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const categoryColors = {
    Bug: "bg-pink-500/15 text-pink-400",
    Suggestion: "bg-violet-500/15 text-violet-400",
    General: "bg-white/10 text-ink/40",
  };

  return (
    <div>
      <input aria-label="Search feedback" type="text" placeholder="Search feedback..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className={`${inputCls} mb-4`} />
      {loading ? <p className="text-ink/20 text-sm text-center py-10">Loading...</p> : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-ink/10">
            <table className="w-full">
              <thead className="bg-white/[0.03]">
                <tr>
                  <th className={thCls}>User</th>
                  <th className={thCls}>Category</th>
                  <th className={thCls}>Rating</th>
                  <th className={thCls}>Message</th>
                  <th className={thCls}>Page</th>
                  <th className={thCls}>Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {paginated.map(f => (
                  <tr key={f.id} className="hover:bg-white/[0.02] transition">
                    <td className="px-4 py-3 text-sm text-ink font-medium">{f.user?.displayName || "Anonymous"}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${categoryColors[f.category] || "bg-white/5 text-ink/30"}`}>
                        {f.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-yellow-400 text-sm flex items-center gap-1">
                      <FontAwesomeIcon icon={faStar} /> {f.rating}
                    </td>
                    <td className="px-4 py-3 text-ink/50 text-sm max-w-[260px] truncate">{f.message}</td>
                    <td className={tdCls}>{f.page || "—"}</td>
                    <td className="px-4 py-3 text-xs text-ink/30">{new Date(f.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <p className="text-center text-ink/20 py-8 text-sm">No feedback yet.</p>}
          </div>
          <Pagination page={page} totalPages={Math.ceil(filtered.length / PAGE_SIZE)} setPage={setPage} />
        </>
      )}
    </div>
  );
}

// ── Analytics Tab ──────────────────────────────────────────────────
function MiniBarChart({ data, colorClass = "bg-violet-500" }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="flex items-end gap-1 h-24">
      {data.map((d) => (
        <div key={d.date} className="flex-1 group relative flex flex-col justify-end h-full">
          <div
            className={`${colorClass} rounded-t-sm w-full transition-all`}
            style={{ height: `${Math.max(2, (d.count / max) * 100)}%` }}
            title={`${d.date}: ${d.count}`}
          />
        </div>
      ))}
    </div>
  );
}

function AnalyticsTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    apiFetch("/admin/analytics")
      .then(setData)
      .catch((err) => { console.error(err); setError(true); })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-ink/20 text-sm text-center py-10">Loading...</p>;
  if (error || !data) {
    return (
      <p className="text-center text-ink/20 py-8 text-sm">
        Analytics data unavailable — make sure the <code>/admin/analytics</code> backend endpoint has been added.
      </p>
    );
  }

  const totalSignups = data.signups.reduce((a, b) => a + b.count, 0);
  const totalMaterials = data.materialUploads.reduce((a, b) => a + b.count, 0);
  const totalListings = data.listings.reduce((a, b) => a + b.count, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Daily active users" value={data.activity.dau} icon={<FontAwesomeIcon icon={faUsers} />} accent="violet" />
        <StatCard label="Weekly active users" value={data.activity.wau} icon={<FontAwesomeIcon icon={faUsers} />} accent="purple" />
        <StatCard label="Monthly active users" value={data.activity.mau} icon={<FontAwesomeIcon icon={faUsers} />} accent="green" />
      </div>

      <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-ink/30 uppercase tracking-wider">New signups — last 30 days</p>
          <span className="text-sm text-ink font-semibold">{totalSignups}</span>
        </div>
        <MiniBarChart data={data.signups} colorClass="bg-violet-500" />
      </div>

      <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-ink/30 uppercase tracking-wider">Materials uploaded — last 30 days</p>
          <span className="text-sm text-ink font-semibold">{totalMaterials}</span>
        </div>
        <MiniBarChart data={data.materialUploads} colorClass="bg-purple-500" />
      </div>

      <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold text-ink/30 uppercase tracking-wider">Marketplace listings — last 30 days</p>
          <span className="text-sm text-ink font-semibold">{totalListings}</span>
        </div>
        <MiniBarChart data={data.listings} colorClass="bg-pink-500" />
      </div>
    </div>
  );
}

// ── Main Admin ─────────────────────────────────────────────────────
function Admin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [stats, setStats] = useState(null);

  useEffect(() => { apiFetch("/admin/stats").then(setStats).catch(console.error); }, []);

  if (user && !ADMIN_EMAILS.includes(user.email)) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-center">
          <p className="text-5xl mb-4 text-ink/10"><FontAwesomeIcon icon={faBan} /></p>
          <p className="text-ink font-semibold">Access Denied</p>
          <p className="text-ink/30 text-sm mt-1">You don't have permission to view this page.</p>
          <button onClick={() => navigate("/home")} className="mt-4 px-5 py-2 bg-violet-500 hover:bg-violet-400 text-white rounded-full text-sm transition">Go Home</button>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "overview",       label: "Overview",       icon: <FontAwesomeIcon icon={faChartBar} /> },
    { id: "analytics",      label: "Analytics",      icon: <FontAwesomeIcon icon={faChartLine} /> },
    { id: "usage",          label: "Feature usage",  icon: <FontAwesomeIcon icon={faChartBar} /> },
    { id: "aicost",         label: "AI cost",        icon: <FontAwesomeIcon icon={faChartBar} /> },
    { id: "users",          label: "Users",          icon: <FontAwesomeIcon icon={faUsers} /> },
    { id: "materials",      label: "Materials",      icon: <FontAwesomeIcon icon={faBook} /> },
    { id: "products",       label: "Products",       icon: <FontAwesomeIcon icon={faShoppingBag} /> },
    { id: "buyers",         label: "Buyers",         icon: <FontAwesomeIcon icon={faCartShopping} /> },
    { id: "sellers",        label: "Sellers",        icon: <FontAwesomeIcon icon={faStore} /> },
    { id: "novels", label: "Novels", icon: <FontAwesomeIcon icon={faBookOpen} /> },
    { id: "reviews",        label: "Reviews",        icon: <FontAwesomeIcon icon={faStar} /> },
    { id: "universities",   label: "Universities",   icon: <FontAwesomeIcon icon={faGraduationCap} /> },
    { id: "news",           label: "News",           icon: <FontAwesomeIcon icon={faNewspaper} /> },
    { id: "reports",        label: "Reports",        icon: <FontAwesomeIcon icon={faFlag} /> },
    { id: "feedback",       label: "Feedback",       icon: <FontAwesomeIcon icon={faComment} /> },
    { id: "announcements",  label: "Announcements",  icon: <FontAwesomeIcon icon={faBullhorn} /> },
    { id: "banners",        label: "Banners",        icon: <FontAwesomeIcon icon={faBullhorn} /> },
    { id: "needs-review", label: "Needs Review", icon: <FontAwesomeIcon icon={faTriangleExclamation} /> },
  ];

  return (
    <div className="min-h-screen bg-bg text-ink">

      {/* Header */}
      <header className="bg-bg border-b border-ink/5 px-6 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button aria-label="Back" onClick={() => navigate("/home")} className="text-ink/40 hover:text-violet-400 transition">
            <FontAwesomeIcon icon={faChevronLeft} />
          </button>
          <h1 className="text-lg font-black tracking-tight">
            UNI<span className="text-violet-400">LIB</span>
            <span className="ml-2 text-xs font-semibold bg-pink-500/15 text-pink-400 border border-pink-500/20 px-2 py-0.5 rounded-full align-middle">Admin</span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <img src={user?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.displayName}`} className="w-8 h-8 rounded-full object-cover border border-ink/10" alt="" />
          <span className="text-sm text-ink/50 hidden sm:block">{user?.displayName}</span>
          <span className="px-2 py-0.5 bg-violet-500/15 text-violet-400 border border-violet-500/20 rounded-full text-xs font-semibold">Admin</span>
        </div>
      </header>

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition border ${activeTab === tab.id ? "bg-violet-500 text-white border-violet-500" : "bg-white/[0.03] border-ink/10 text-ink/50 hover:border-violet-500/30 hover:text-violet-400"}`}>
              <span>{tab.icon}</span> {tab.label}
            </button>
          ))}
        </div>

        {/* Overview */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <h2 className="text-base font-bold text-ink/70">Platform Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total Users"      value={stats?.users}       icon={<FontAwesomeIcon icon={faUsers} />}        accent="violet" />
              <StatCard label="Study Materials"  value={stats?.materials}   icon={<FontAwesomeIcon icon={faBook} />}         accent="purple" />
              <StatCard label="Products Listed"  value={stats?.products}    icon={<FontAwesomeIcon icon={faShoppingBag} />}  accent="pink" />
              <StatCard label="Universities"     value={stats?.universities} icon={<FontAwesomeIcon icon={faGraduationCap} />} accent="green" />
              <StatCard label="Pending Reports"  value={stats?.pendingReports} icon={<FontAwesomeIcon icon={faFlag} />}      accent="red" />
            </div>

            {stats?.marketplace && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total Sellers"   value={stats.marketplace.sellers}        icon={<FontAwesomeIcon icon={faStore} />}        accent="violet" />
                <StatCard label="Total Buyers"    value={stats.marketplace.buyers}         icon={<FontAwesomeIcon icon={faUsers} />}        accent="purple" />
                <StatCard label="Active Listings" value={stats.marketplace.activeListings} icon={<FontAwesomeIcon icon={faShoppingBag} />}  accent="green" />
                <StatCard label="Sold Items"      value={stats.marketplace.soldListings}   icon={<FontAwesomeIcon icon={faCheckCircle} />}  accent="pink" />
              </div>
            )}

            <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5">
              <p className="text-sm font-semibold text-ink/50 mb-1">Logged in as</p>
              <p className="text-ink">{user?.email}</p>
              <p className="text-xs text-ink/30 mt-1">You have full admin access to this platform.</p>
            </div>

            {stats?.topUniversities?.length > 0 && (
              <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5">
                <p className="text-sm font-semibold text-ink/50 mb-3 flex items-center gap-2">
                  <FontAwesomeIcon icon={faChartBar} className="text-violet-400" /> Top Universities by Users
                </p>
                {stats.topUniversities.map(u => (
                  <div key={u.id} className="flex items-center justify-between py-2 border-b border-ink/5 last:border-0">
                    <p className="text-sm text-ink/70">{u.shortName || u.name}</p>
                    <div className="flex gap-4 text-xs text-ink/30">
                      <span className="flex items-center gap-1"><FontAwesomeIcon icon={faUsers} className="text-violet-400/60" />{u._count.users}</span>
                      <span className="flex items-center gap-1"><FontAwesomeIcon icon={faBook} className="text-violet-400/60" />{u._count.studyMaterials}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white/[0.03] border border-ink/10 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-ink/50">Inactive Users</p>
                <p className="text-xs text-ink/30 mt-1">Send a re-engagement email to users inactive for 7+ days</p>
              </div>
              <Button className="shrink-0" onClick={async () => { try { const res = await apiFetch('/admin/notify-inactive', { method: 'POST' }); notify.success(`Sent emails to ${res.sent} inactive users.`); } catch { notify.error("Failed to send emails"); } }}>
                Notify Inactive Users
              </Button>
            </div>
          </div>
        )}

        {activeTab === "analytics"      && <AnalyticsTab />}
        {activeTab === "usage"          && <FeatureUsageTab />}
        {activeTab === "aicost"         && <AiCostTab />}
        {activeTab === "users"          && <UsersTab />}
        {activeTab === "materials"      && <MaterialsTab />}
        {activeTab === "products"       && <ProductsTab />}
        {activeTab === "universities"   && <UniversitiesTab />}
        {activeTab === "news"           && <NewsTab />}
        {activeTab === "reports"        && <ReportsTab />}
        {activeTab === "sellers"        && <SellersTab />}
        {activeTab === "buyers"         && <BuyersTab />}
        {activeTab === "reviews"        && <ReviewsTab />}
        {activeTab === "feedback"       && <FeedbackTab />}
        {activeTab === "announcements"  && <AnnouncementsTab />}
        {activeTab === "banners"        && <BannersTab />}
        {activeTab === "novels"         && <NovelsTab />}
        {activeTab === "needs-review"   && <NeedsReviewPanel />}
      </div>
    </div>
  );
}

export default Admin;
