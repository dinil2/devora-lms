import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { UploadSimple, Copy, Check } from '@phosphor-icons/react';
import { supabase } from '@/shared/lib/supabase';
import { useAuth } from '@/features/auth/AuthContext';
import { Card } from '@/shared/ui/Card';
import { Input, Textarea } from '@/shared/ui/Input';
import { Button } from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/Toast';
import { compressImageFile } from '@/shared/lib/imageCompress';

export function AdminBrandingPage() {
  const { tenant, refreshProfile } = useAuth();
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState(tenant?.name ?? '');
  const [tagline, setTagline] = useState(tenant?.tagline ?? '');
  const [bio, setBio] = useState(tenant?.bio ?? '');
  const [accentColor, setAccentColor] = useState(tenant?.accent_color ?? '#1F4D3A');
  const [whatsapp, setWhatsapp] = useState(tenant?.whatsapp_number ?? '');
  const [subjects, setSubjects] = useState((tenant?.subjects ?? []).join(', '));
  const [logoUrl, setLogoUrl] = useState(tenant?.logo_url ?? '');

  // Bank details
  const [bankName, setBankName] = useState(tenant?.bank_details?.bank_name ?? '');
  const [branch, setBranch] = useState(tenant?.bank_details?.branch ?? '');
  const [accountName, setAccountName] = useState(tenant?.bank_details?.account_name ?? '');
  const [accountNumber, setAccountNumber] = useState(tenant?.bank_details?.account_number ?? '');

  // Classroom settings
  const [feeLock, setFeeLock] = useState(Boolean(tenant?.settings?.fee_lock_enabled));
  const [pauseOnBlur, setPauseOnBlur] = useState(tenant?.settings?.pause_on_tab_blur !== false);
  const [leaderboardEnabled, setLeaderboardEnabled] = useState(
    tenant?.settings?.leaderboard_enabled !== false
  );

  useEffect(() => {
    if (!tenant) return;
    setName(tenant.name);
    setTagline(tenant.tagline ?? '');
    setBio(tenant.bio ?? '');
    setAccentColor(tenant.accent_color);
    setWhatsapp(tenant.whatsapp_number ?? '');
    setSubjects((tenant.subjects ?? []).join(', '));
    setLogoUrl(tenant.logo_url ?? '');
    setBankName(tenant.bank_details?.bank_name ?? '');
    setBranch(tenant.bank_details?.branch ?? '');
    setAccountName(tenant.bank_details?.account_name ?? '');
    setAccountNumber(tenant.bank_details?.account_number ?? '');
    setFeeLock(Boolean(tenant.settings?.fee_lock_enabled));
    setPauseOnBlur(tenant.settings?.pause_on_tab_blur !== false);
    setLeaderboardEnabled(tenant.settings?.leaderboard_enabled !== false);
  }, [tenant]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !tenant) return;
    try {
      const compressed = await compressImageFile(file, 512, 0.85);
      const path = `${tenant.id}/logo-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('tenant-assets')
        .upload(path, compressed, { upsert: true });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('tenant-assets').getPublicUrl(path);
      setLogoUrl(pub.publicUrl);
      toast.success('Logo uploaded! Click Save to apply.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Logo upload failed');
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!tenant) return;
      const { error } = await supabase
        .from('tenants')
        .update({
          name: name.trim(),
          tagline: tagline.trim(),
          bio: bio.trim(),
          accent_color: /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#1F4D3A',
          whatsapp_number: whatsapp.trim() || null,
          logo_url: logoUrl || null,
          subjects: subjects
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          bank_details: {
            bank_name: bankName.trim(),
            branch: branch.trim(),
            account_name: accountName.trim(),
            account_number: accountNumber.trim(),
          },
          settings: {
            ...tenant.settings,
            fee_lock_enabled: feeLock,
            pause_on_tab_blur: pauseOnBlur,
            leaderboard_enabled: leaderboardEnabled,
          },
        })
        .eq('id', tenant.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refreshProfile();
      toast.success('Classroom branding & settings saved.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to save settings'),
  });

  const loginLink = tenant ? `${window.location.origin}/t/${tenant.slug}/login` : '';

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">Classroom Branding & Settings</h1>
        <p className="text-sm text-muted mt-1">
          Customize your classroom identity, bank deposit details, and player/fee controls.
        </p>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 bg-surface-alt/40">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wider text-muted font-medium">
            Portfolio "Login to Portal" Link
          </p>
          <p className="text-sm font-mono truncate mt-0.5">{loginLink}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          onClick={() => {
            navigator.clipboard.writeText(loginLink);
            setCopied(true);
            toast.info('Login URL copied.');
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? 'Copied' : 'Copy Link'}
        </Button>
      </Card>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-6"
      >
        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold">Identity & Logo</h2>
          <div className="flex items-center gap-4">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={name}
                className="w-16 h-16 rounded-control object-cover border border-hairline"
              />
            ) : (
              <div
                className="w-16 h-16 rounded-control flex items-center justify-center text-[#FFFBF2] font-display text-2xl font-bold"
                style={{ backgroundColor: accentColor }}
              >
                {name.charAt(0).toUpperCase() || 'D'}
              </div>
            )}
            <label className="min-h-[44px] px-4 rounded-control border border-hairline bg-surface hover:bg-surface-alt inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
              <UploadSimple className="w-4 h-4" />
              <span>Upload Logo</span>
              <input type="file" accept="image/*" className="sr-only" onChange={handleLogoUpload} />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Classroom Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium">Accent Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-12 h-11 rounded-control border border-hairline bg-surface p-1 cursor-pointer"
                />
                <Input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
              </div>
            </div>
          </div>

          <Input label="Tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          <Textarea label="Teacher Bio" value={bio} onChange={(e) => setBio(e.target.value)} />
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="WhatsApp Number"
              placeholder="0771234567"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
            />
            <Input
              label="Subjects (comma separated)"
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold">Bank Deposit Details (Shown to Students)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Bank Name" placeholder="Commercial Bank / BOC" value={bankName} onChange={(e) => setBankName(e.target.value)} />
            <Input label="Branch" placeholder="Nugegoda / Kandy" value={branch} onChange={(e) => setBranch(e.target.value)} />
            <Input label="Account Holder Name" value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            <Input label="Account Number" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-display text-xl font-semibold">Security & Classroom Controls</h2>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={feeLock}
              onChange={(e) => setFeeLock(e.target.checked)}
              className="mt-1 w-4 h-4 accent-tea"
            />
            <div>
              <p className="text-sm font-medium">Lock monthly lessons for unpaid students</p>
              <p className="text-xs text-muted">
                Students must have an Approved or Free Card fee status for a month before watching that month's lessons.
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={pauseOnBlur}
              onChange={(e) => setPauseOnBlur(e.target.checked)}
              className="mt-1 w-4 h-4 accent-tea"
            />
            <div>
              <p className="text-sm font-medium">Auto-pause video when student switches tabs</p>
              <p className="text-xs text-muted">
                Deters background recording and keeps students focused on the lesson.
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={leaderboardEnabled}
              onChange={(e) => setLeaderboardEnabled(e.target.checked)}
              className="mt-1 w-4 h-4 accent-tea"
            />
            <div>
              <p className="text-sm font-medium">Show MCQ quiz class leaderboards</p>
              <p className="text-xs text-muted">
                Turn off to keep quiz scores private between you and each student.
              </p>
            </div>
          </label>
        </Card>

        <Button type="submit" size="lg" loading={saveMutation.isPending}>
          Save Branding & Settings
        </Button>
      </form>
    </div>
  );
}
