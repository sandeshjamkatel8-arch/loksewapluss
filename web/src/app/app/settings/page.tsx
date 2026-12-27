"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ChevronRight, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useChangePassword, useCurrentProfile, useUpdateDailyReminder, useUpdateProfile, useUploadAvatar } from "@/lib/queries/profile";
import { useMfaFactors, useUnenrollMfa } from "@/lib/queries/mfa";
import { useTheme, type FontScale, type ThemeChoice } from "@/lib/theme-context";
import { CategoryPreferencesDialog } from "@/components/dashboard/category-preferences-dialog";
import { DownloadedSetsCard } from "@/components/settings/downloaded-sets-card";
import { cn } from "@/lib/utils";

function Row({ label, right, onClick, disabled, disabledHint }: { label: string; right?: React.ReactNode; onClick?: () => void; disabled?: boolean; disabledHint?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? disabledHint : undefined}
      className={cn(
        "flex w-full items-center justify-between border-b border-border px-4 py-3.5 text-left last:border-0",
        disabled ? "cursor-not-allowed opacity-50" : "hover:bg-muted/50",
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {right}
        <ChevronRight className="size-4" />
      </div>
    </button>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { profile, user, isLoading, signOut, refreshProfile } = useCurrentProfile();
  const { theme, setTheme, fontScale, setFontScale, readingMode, setReadingMode } = useTheme();
  const { uploadAvatar } = useUploadAvatar();
  const updateDailyReminder = useUpdateDailyReminder();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: mfaFactors } = useMfaFactors();
  const unenrollMfa = useUnenrollMfa();
  const verifiedFactor = mfaFactors?.find((f) => f.status === "verified");

  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [editOpen, setEditOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const [pwOpen, setPwOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const displayName = profile
    ? [profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Student"
    : "";

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose an image file.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadError("Image must be under 2MB.");
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      await uploadAvatar(user.id, file);
      await refreshProfile();
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function openEditDialog() {
    setFirstName(profile?.first_name ?? "");
    setLastName(profile?.last_name ?? "");
    setEditError(null);
    setEditOpen(true);
  }

  async function handleSaveProfile() {
    if (!user) return;
    setEditError(null);
    try {
      await updateProfile.mutateAsync({ userId: user.id, firstName: firstName.trim(), lastName: lastName.trim() });
      setEditOpen(false);
    } catch (e) {
      setEditError((e as Error).message);
    }
  }

  async function handleChangePassword() {
    setPwError(null);
    setPwSuccess(false);
    if (newPassword.length < 8) {
      setPwError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Passwords don't match.");
      return;
    }
    try {
      await changePassword.mutateAsync(newPassword);
      setPwSuccess(true);
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setPwError((e as Error).message);
    }
  }

  async function handleDeleteAccount() {
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete account");
      await signOut();
      router.push("/");
    } catch (e) {
      setDeleteError((e as Error).message);
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-headline text-2xl font-semibold sm:text-3xl">Settings</h1>

      <div className="flex flex-col items-center gap-2 py-4 text-center">
        {isLoading ? (
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        ) : (
          <>
            <div className="relative">
              <Avatar className="size-20">
                {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt={displayName} />}
                <AvatarFallback className="text-2xl">
                  {(displayName || user?.email || "?").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border-2 border-background bg-ink text-paper disabled:opacity-50"
                aria-label="Change profile picture"
              >
                {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
            {uploadError && <p className="text-xs text-wrong-fg">{uploadError}</p>}
            <p className="font-headline text-lg font-semibold">{displayName || user?.email}</p>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
            <div className="flex items-center gap-2">
              <Badge className="uppercase">{profile?.role ?? "student"}</Badge>
              <span className="text-sm font-semibold">
                {(profile?.xp ?? 0).toLocaleString()} XP
              </span>
            </div>
          </>
        )}
      </div>

      <Card className="overflow-hidden p-0">
        <p className="bg-muted px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Account
        </p>
        <Row label="Edit profile" onClick={openEditDialog} />
        <Row label="Study focus" onClick={() => setFocusOpen(true)} />
        <Row label="Change password" onClick={() => { setPwError(null); setPwSuccess(false); setPwOpen(true); }} />
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5 last:border-0">
          <span className="text-sm font-medium">Two-factor authentication</span>
          {verifiedFactor ? (
            <div className="flex items-center gap-2">
              <Badge variant="success">Enabled</Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => unenrollMfa.mutate(verifiedFactor.id)}
                disabled={unenrollMfa.isPending}
              >
                {unenrollMfa.isPending && <Loader2 className="size-3.5 animate-spin" />} Disable
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => router.push("/mfa")}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Badge variant="outline">Not enabled</Badge>
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>
        <Row label="Active sessions" onClick={() => router.push("/app/settings/devices")} />
      </Card>

      <Card className="overflow-hidden p-0">
        <p className="bg-muted px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Preferences
        </p>
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-sm font-medium">Theme</span>
          <div className="flex gap-1 rounded-full border border-border p-0.5 text-xs">
            {(["light", "dark", "system"] as ThemeChoice[]).map((t) => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={cn(
                  "rounded-full px-2.5 py-1 capitalize",
                  theme === t ? "bg-ink text-paper" : "text-muted-foreground",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between px-4 py-3.5">
          <span className="text-sm font-medium">Text size</span>
          <div className="flex items-center gap-1 rounded-full border border-border p-0.5" role="group" aria-label="Text size">
            {([["normal", "A", "text-xs"], ["large", "A", "text-sm"], ["xlarge", "A", "text-base"]] as [FontScale, string, string][]).map(
              ([f, label, size]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFontScale(f)}
                  aria-label={f === "normal" ? "Normal text size" : f === "large" ? "Large text size" : "Extra large text size"}
                  aria-pressed={fontScale === f}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full font-semibold",
                    size,
                    fontScale === f ? "bg-ink text-paper" : "text-muted-foreground",
                  )}
                >
                  {label}
                </button>
              ),
            )}
          </div>
        </div>
        <div className="flex items-center justify-between px-4 py-3.5">
          <div>
            <span className="text-sm font-medium">Reading mode</span>
            <p className="text-xs text-muted-foreground">
              Warmer, serif styling for passages and long reading material. Independent of theme.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={readingMode}
            onClick={() => setReadingMode(!readingMode)}
            className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", readingMode ? "bg-ink" : "bg-muted")}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-paper shadow transition-transform",
                readingMode ? "translate-x-[22px]" : "translate-x-0.5",
              )}
            />
          </button>
        </div>
        <div className="flex items-center justify-between px-4 py-3.5">
          <div>
            <span className="text-sm font-medium">Daily study reminder</span>
            <p className="text-xs text-muted-foreground">
              An in-app notification if you haven&apos;t practiced yet today.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile?.daily_reminder_enabled ?? true}
            disabled={!user || updateDailyReminder.isPending}
            onClick={() =>
              user &&
              updateDailyReminder.mutate({ userId: user.id, enabled: !(profile?.daily_reminder_enabled ?? true) })
            }
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
              (profile?.daily_reminder_enabled ?? true) ? "bg-ink" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-paper shadow transition-transform",
                (profile?.daily_reminder_enabled ?? true) ? "translate-x-[22px]" : "translate-x-0.5",
              )}
            />
          </button>
        </div>
      </Card>

      <DownloadedSetsCard />

      <Button variant="secondary" className="w-full" onClick={handleSignOut}>
        Sign out
      </Button>
      <Button variant="destructive" className="w-full" onClick={() => { setDeleteError(null); setDeleteConfirmText(""); setDeleteOpen(true); }}>
        Delete account
      </Button>

      {/* Edit profile */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {editError && <p className="text-sm text-wrong-fg">{editError}</p>}
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">First name</p>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Last name</p>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <Button className="w-full" onClick={handleSaveProfile} disabled={updateProfile.isPending}>
              {updateProfile.isPending && <Loader2 className="size-4 animate-spin" />} Save changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change password */}
      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change password</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {pwError && <p className="text-sm text-wrong-fg">{pwError}</p>}
            {pwSuccess && <p className="text-sm text-correct-fg">Password updated.</p>}
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">New password</p>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Confirm new password</p>
              <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
            <Button className="w-full" onClick={handleChangePassword} disabled={changePassword.isPending}>
              {changePassword.isPending && <Loader2 className="size-4 animate-spin" />} Update password
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete account */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete account</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              This permanently deletes your account and all your data. This can&apos;t be undone. Type{" "}
              <span className="font-semibold text-foreground">DELETE</span> to confirm.
            </p>
            {deleteError && <p className="text-sm text-wrong-fg">{deleteError}</p>}
            <Input value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder="DELETE" />
            <Button
              variant="destructive"
              className="w-full"
              disabled={deleteConfirmText !== "DELETE" || deleting}
              onClick={handleDeleteAccount}
            >
              {deleting && <Loader2 className="size-4 animate-spin" />} Permanently delete my account
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {focusOpen && user && (
        <CategoryPreferencesDialog
          userId={user.id}
          initialCategoryIds={profile?.preferred_category_ids ?? null}
          onClose={() => setFocusOpen(false)}
        />
      )}
    </div>
  );
}
