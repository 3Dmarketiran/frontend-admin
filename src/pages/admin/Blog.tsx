import React, { useEffect, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { PageHeader } from "../../components/Layout";
import { EmptyState, Spinner, fmtDate } from "../../components/ui";
import { useToast } from "../../lib/toast";
import { useAuth } from "../../lib/auth";

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  status: "DRAFT" | "PUBLISHED";
  readMinutes: number;
  publishedAt: string | null;
  updatedAt: string;
  content?: string;
};

type Draft = { id?: string; title: string; slug: string; excerpt: string; coverUrl: string; content: string; status: "DRAFT" | "PUBLISHED" };

const EMPTY: Draft = { title: "", slug: "", excerpt: "", coverUrl: "", content: "", status: "DRAFT" };

export default function AdminBlog() {
  const { user } = useAuth();
  const { push } = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const isSuper = user?.role === "SUPER_ADMIN";

  async function load() {
    setLoading(true);
    try {
      const r = await api.get<{ posts: Post[] }>("/api/admin/blog");
      setPosts(r.posts ?? []);
    } catch (err) {
      push(err instanceof ApiError ? err.message : "بارگذاری مقاله‌ها ناموفق بود.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { if (isSuper) void load(); else setLoading(false); }, [isSuper]);

  if (!isSuper) {
    return (
      <>
        <PageHeader title="بلاگ" />
        <EmptyState title="دسترسی محدود" description="نوشتن بلاگ فقط برای مدیر ارشد فعال است." />
      </>
    );
  }

  async function edit(id: string) {
    try {
      const r = await api.get<{ post: Post }>(`/api/admin/blog/${id}`);
      const p = r.post;
      setDraft({ id: p.id, title: p.title, slug: p.slug, excerpt: p.excerpt ?? "", coverUrl: p.coverUrl ?? "", content: p.content ?? "", status: p.status });
    } catch (err) {
      push(err instanceof ApiError ? err.message : "باز کردن مقاله ناموفق بود.", "error");
    }
  }

  async function save(status: "DRAFT" | "PUBLISHED") {
    if (!draft) return;
    if (draft.title.trim().length < 3) { push("عنوان مقاله حداقل ۳ حرف باشد.", "error"); return; }
    if (!draft.content.trim()) { push("متن مقاله خالی است.", "error"); return; }
    setSaving(true);
    const body = {
      title: draft.title.trim(),
      ...(draft.slug.trim() ? { slug: draft.slug.trim() } : {}),
      excerpt: draft.excerpt.trim() || null,
      coverUrl: draft.coverUrl.trim() || null,
      content: draft.content,
      status,
    };
    try {
      const res = (draft.id ? await api.put(`/api/admin/blog/${draft.id}`, body) : await api.post("/api/admin/blog", body)) as { siteRebuild?: { ok: boolean } | null } | undefined;
      if (res?.siteRebuild && !res.siteRebuild.ok) push("مقاله ذخیره شد اما ارسال به سایت اصلی ناموفق بود (تنظیمات GitHub را بررسی کنید).", "error");
      else push(status === "PUBLISHED" ? "مقاله منتشر شد؛ ساخت صفحهٔ سئو در سایت اصلی چند دقیقه طول می‌کشد." : "پیش‌نویس ذخیره شد.", "success");
      setDraft(null);
      await load();
    } catch (err) {
      push(err instanceof ApiError ? err.message : "ذخیره ناموفق بود.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Post) {
    if (!window.confirm(`مقاله «${p.title}» حذف شود؟`)) return;
    try {
      await api.delete(`/api/admin/blog/${p.id}`);
      push("مقاله حذف شد.", "success");
      await load();
    } catch (err) {
      push(err instanceof ApiError ? err.message : "حذف ناموفق بود.", "error");
    }
  }

  async function toggle(p: Post) {
    try {
      await api.put(`/api/admin/blog/${p.id}`, { status: p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" });
      await load();
    } catch (err) {
      push(err instanceof ApiError ? err.message : "تغییر وضعیت ناموفق بود.", "error");
    }
  }

  if (draft) {
    return (
      <>
        <PageHeader title={draft.id ? "ویرایش مقاله" : "مقاله جدید"} description="برای تیتر بخش‌ها از ## در ابتدای خط استفاده کنید؛ پاراگراف‌ها را با یک خط خالی جدا کنید. برای سئو: عنوان شامل عبارت اصلی، حداقل ۶۰۰ کلمه، چند تیتر ## و پاسخ مستقیم به سؤال کاربر در پاراگراف اول." />
        <div className="card">
          <div className="form-group"><label>عنوان</label><input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={200} /></div>
          <div className="form-row">
            <div className="form-group"><label>نامک (slug) — بهتر است انگلیسی و کوتاه باشد</label><input dir="ltr" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="my-first-post" /></div>
            <div className="form-group"><label>آدرس تصویر کاور — اختیاری</label><input dir="ltr" value={draft.coverUrl} onChange={(e) => setDraft({ ...draft, coverUrl: e.target.value })} placeholder="https://…" /></div>
          </div>
          <div className="form-group"><label>خلاصه (توضیح متای گوگل) — ۱۲۰ تا ۱۶۰ نویسه</label><textarea value={draft.excerpt} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} maxLength={400} rows={2} /><div className="form-help" style={{ color: draft.excerpt.length >= 120 && draft.excerpt.length <= 160 ? "#0B7A5A" : undefined }}>{draft.excerpt.length} نویسه</div></div>
          <div className="form-group"><label>متن مقاله</label><textarea value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} rows={18} style={{ lineHeight: 1.9 }} placeholder={"## تیتر بخش اول\n\nپاراگراف اول…\n\n## تیتر بخش دوم\n\nپاراگراف دوم…"} /></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => save("PUBLISHED")}>{saving ? "در حال ذخیره…" : "انتشار"}</button>
            <button type="button" className="btn btn-outline" disabled={saving} onClick={() => save("DRAFT")}>ذخیره پیش‌نویس</button>
            <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setDraft(null)}>انصراف</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="بلاگ" description="مقاله‌های منتشرشده در بلاگ سایت اصلی از اینجا مدیریت می‌شوند." />
      <div style={{ marginBottom: 16 }}><button type="button" className="btn btn-primary" onClick={() => setDraft({ ...EMPTY })}>+ مقاله جدید</button></div>
      {loading ? <Spinner /> : posts.length === 0 ? (
        <EmptyState title="هنوز مقاله‌ای ننوشته‌اید" description="با دکمه «مقاله جدید» اولین مطلب را بنویسید." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>عنوان</th><th>وضعیت</th><th>مطالعه</th><th>آخرین ویرایش</th><th /></tr></thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.title}</strong><div className="form-help" dir="ltr" style={{ textAlign: "right" }}>/blog/{p.slug}/</div></td>
                  <td><span className={`badge ${p.status === "PUBLISHED" ? "badge-success" : "badge-warning"}`}>{p.status === "PUBLISHED" ? "منتشرشده" : "پیش‌نویس"}</span></td>
                  <td>{p.readMinutes} دقیقه</td>
                  <td>{fmtDate(p.updatedAt)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => edit(p.id)}>ویرایش</button>{" "}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => toggle(p)}>{p.status === "PUBLISHED" ? "لغو انتشار" : "انتشار"}</button>{" "}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => remove(p)}>حذف</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
