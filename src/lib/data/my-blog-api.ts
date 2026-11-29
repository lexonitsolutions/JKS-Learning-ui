import { apiFetch, ApiError } from "@/lib/api/base-url";
import type { BlogArticle } from "./blog-api";

/** Student writing, blog links and the admin approval actions. */

export interface LinkPreview {
  url: string;
  siteName: string;
  title: string;
  description: string | null;
  image: string | null;
  author: string | null;
}

export interface StudentArticleInput {
  title: string;
  excerpt?: string;
  content?: string;
  coverImageUrl?: string;
  categoryId?: string;
  tags?: string[];
}

export interface LinkInput {
  url: string;
  title?: string;
  excerpt?: string;
  categoryId?: string;
}

export interface BlogPermissions {
  articles: Pick<
    BlogArticle,
    | "id"
    | "title"
    | "slug"
    | "kind"
    | "status"
    | "authorId"
    | "authorName"
    | "submittedAt"
    | "approvedAt"
    | "reviewedAt"
    | "reviewedByName"
    | "rejectionReason"
  >[];
  history: {
    id: string;
    articleId: string;
    articleTitle: string;
    kind: string;
    authorName: string | null;
    action: string;
    actorName: string | null;
    reason: string | null;
    createdAt: string;
  }[];
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const res = await apiFetch(path, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    let message = "";
    try {
      const body = await res.json();
      message = Array.isArray(body?.message) ? body.message.join(" ") : (body?.message ?? "");
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message || `Request failed (${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

const post = <T>(path: string, body?: unknown, method = "POST") =>
  request<T>(path, { method, body: JSON.stringify(body ?? {}) });

export const fetchMyBlogs = () => request<BlogArticle[]>("/my-blog/articles");
export const saveMyBlog = (id: string | null, input: StudentArticleInput) =>
  post<BlogArticle>(id ? `/my-blog/articles/${id}` : "/my-blog/articles", input, id ? "PUT" : "POST");
export const saveMyBlogLink = (id: string | null, input: LinkInput) =>
  post<BlogArticle>(id ? `/my-blog/links/${id}` : "/my-blog/links", input, id ? "PUT" : "POST");
export const previewMyBlogLink = (url: string) => post<LinkPreview>("/my-blog/link-preview", { url });
export const submitMyBlog = (id: string) => post<BlogArticle>(`/my-blog/articles/${id}/submit`);
export const withdrawMyBlog = (id: string) => post<BlogArticle>(`/my-blog/articles/${id}/withdraw`);
export const deleteMyBlog = (id: string) => request<{ deleted: boolean }>(`/my-blog/articles/${id}`, { method: "DELETE" });

export const approveBlog = (id: string, publish = true) =>
  post<BlogArticle>(`/admin/blog/articles/${id}/approve`, { publish });
export const rejectBlog = (id: string, reason: string) =>
  post<BlogArticle>(`/admin/blog/articles/${id}/reject`, { reason });
export const adminPreviewBlogLink = (url: string) => post<LinkPreview>("/admin/blog/link-preview", { url });
export const adminCreateBlogLink = (input: LinkInput) => post<BlogArticle>("/admin/blog/links", input);
export const fetchBlogPermissions = () => request<BlogPermissions>("/admin/blog/permissions");
