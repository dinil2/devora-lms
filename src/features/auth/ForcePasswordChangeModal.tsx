import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LockKey } from '@phosphor-icons/react';
import { Modal } from '@/shared/ui/Modal';
import { Input } from '@/shared/ui/Input';
import { Button } from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/Toast';
import { supabase } from '@/shared/lib/supabase';
import { useAuth } from './AuthContext';

export function ForcePasswordChangeModal() {
  const { t } = useTranslation();
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const open = Boolean(profile?.must_change_password);
  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError(t('auth.passwordMin'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setSaving(true);
    try {
      const { error: authErr } = await supabase.auth.updateUser({ password: newPassword });
      if (authErr) throw authErr;

      const { error: profErr } = await supabase
        .from('profiles')
        .update({ must_change_password: false })
        .eq('id', profile!.id);
      if (profErr) throw profErr;

      await refreshProfile();
      toast.success('Password updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      dismissible={false}
      title={t('auth.forcePasswordTitle')}
      description={t('auth.forcePasswordDesc')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          type="password"
          label={t('auth.newPassword')}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
        />
        <Input
          type="password"
          label={t('auth.confirmPassword')}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
          error={error}
        />
        <Button
          type="submit"
          loading={saving}
          leftIcon={<LockKey className="w-4 h-4" />}
          className="w-full"
        >
          {t('auth.updatePassword')}
        </Button>
      </form>
    </Modal>
  );
}
