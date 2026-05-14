import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@workspace/replit-auth-web";
import {
  useGetProfile,
  useUpdateProfile,
  getGetProfileQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Pencil, Check, X } from "lucide-react";

export default function Profile() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: profile, isLoading } = useGetProfile({
    query: { queryKey: getGetProfileQueryKey(), enabled: !!user },
  });

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", bio: "" });

  useEffect(() => {
    if (profile) {
      setForm({
        firstName: profile.firstName ?? "",
        lastName: profile.lastName ?? "",
        email: profile.email ?? "",
        bio: profile.bio ?? "",
      });
    }
  }, [profile]);

  const mutation = useUpdateProfile({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        setEditing(false);
      },
    },
  });

  function handleSave() {
    mutation.mutate({
      data: {
        firstName: form.firstName || undefined,
        lastName: form.lastName || undefined,
        email: form.email || undefined,
        bio: form.bio || undefined,
      },
    });
  }

  function handleCancel() {
    if (profile) {
      setForm({
        firstName: profile.firstName ?? "",
        lastName: profile.lastName ?? "",
        email: profile.email ?? "",
        bio: profile.bio ?? "",
      });
    }
    setEditing(false);
  }

  function set(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }));
  }

  const displayName = profile
    ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") || profile.email || "User"
    : null;

  const joinedDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long" })
    : null;

  return (
    <AppLayout>
      <div className="max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Profile</h1>
            <p className="text-sm text-muted-foreground">Manage your personal information</p>
          </div>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors border border-border"
            >
              <Pencil size={14} />
              Edit
            </button>
          )}
        </div>

        <div className="glass-card rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-4">
            {isLoading ? (
              <Skeleton className="w-16 h-16 rounded-full" />
            ) : profile?.profileImageUrl ? (
              <img
                src={profile.profileImageUrl}
                alt="avatar"
                className="w-16 h-16 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center border border-border">
                <span className="text-2xl font-bold text-primary">
                  {(form.firstName?.[0] ?? form.email?.[0] ?? "U").toUpperCase()}
                </span>
              </div>
            )}
            <div>
              {isLoading ? (
                <>
                  <Skeleton className="h-5 w-36 mb-1" />
                  <Skeleton className="h-4 w-48" />
                </>
              ) : (
                <>
                  <p className="font-semibold text-foreground text-lg leading-tight">{displayName}</p>
                  {joinedDate && (
                    <p className="text-sm text-muted-foreground">Member since {joinedDate}</p>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  First name
                </label>
                {editing ? (
                  <input
                    value={form.firstName}
                    onChange={set("firstName")}
                    className="w-full px-3 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                ) : (
                  <p className="text-sm text-foreground">{profile?.firstName || "—"}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Last name
                </label>
                {editing ? (
                  <input
                    value={form.lastName}
                    onChange={set("lastName")}
                    className="w-full px-3 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                ) : (
                  <p className="text-sm text-foreground">{profile?.lastName || "—"}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Email
              </label>
              {editing ? (
                <input
                  type="email"
                  value={form.email}
                  onChange={set("email")}
                  className="w-full px-3 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                />
              ) : (
                <p className="text-sm text-foreground">{profile?.email || "—"}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Bio
              </label>
              {editing ? (
                <textarea
                  value={form.bio}
                  onChange={set("bio")}
                  rows={3}
                  placeholder="Tell us about yourself..."
                  className="w-full px-3 py-2 text-sm bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              ) : (
                <p className="text-sm text-foreground">{profile?.bio || "No bio added yet."}</p>
              )}
            </div>
          </div>

          {editing && (
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleSave}
                disabled={mutation.isPending}
                className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <Check size={14} />
                {mutation.isPending ? "Saving..." : "Save changes"}
              </button>
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 px-5 py-2 bg-secondary text-secondary-foreground text-sm font-medium rounded-lg hover:bg-secondary/80 transition-colors border border-border"
              >
                <X size={14} />
                Cancel
              </button>
            </div>
          )}

          {mutation.isError && (
            <p className="text-xs text-destructive">Failed to update profile. Please try again.</p>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
